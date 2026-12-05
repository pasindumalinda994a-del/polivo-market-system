import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

import {
  BACKUP_FORMAT_VERSION,
  backupExternalHeaderSchema,
  backupInternalManifestSchema,
  type BackupExternalHeader,
  type BackupInternalManifest,
} from "@polivo/contracts";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 32;
const DEK_LEN = 32;
const IV_LEN = 12;
const SALT_LEN = 16;

export type RecoveryKeyMaterial = {
  recoveryKeyId: string;
  recoveryKeyVersion: number;
  /** UTF-8 recovery passphrase — never log. */
  passphrase: string;
};

export type EncryptedBackupPackage = {
  artifactBytes: Buffer;
  externalHeader: BackupExternalHeader;
  ciphertextSha256: string;
  ciphertextByteLength: number;
};

function deriveWrappingKey(passphrase: string, salt: Buffer): Buffer {
  return scryptSync(passphrase, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: 64 * 1024 * 1024,
  });
}

function encryptAesGcm(key: Buffer, plaintext: Buffer, aad: Buffer): Buffer {
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(aad);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]);
}

function decryptAesGcm(key: Buffer, blob: Buffer, aad: Buffer): Buffer {
  if (blob.byteLength < IV_LEN + 16) {
    throw new Error("Ciphertext too short.");
  }
  const iv = blob.subarray(0, IV_LEN);
  const tag = blob.subarray(IV_LEN, IV_LEN + 16);
  const encrypted = blob.subarray(IV_LEN + 16);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(aad);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

function buildAad(input: {
  backupId: string;
  tenantId: string;
  stallId: string;
}): Buffer {
  return Buffer.from(
    `${BACKUP_FORMAT_VERSION}|${input.backupId}|${input.tenantId}|${input.stallId}`,
    "utf8",
  );
}

function encodePayload(manifest: BackupInternalManifest, snapshotBytes: Buffer): Buffer {
  const manifestJson = Buffer.from(JSON.stringify(manifest), "utf8");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(manifestJson.byteLength, 0);
  return Buffer.concat([len, manifestJson, snapshotBytes]);
}

function decodePayload(payload: Buffer): {
  manifest: BackupInternalManifest;
  snapshotBytes: Buffer;
} {
  if (payload.byteLength < 4) {
    throw new Error("Payload too short.");
  }
  const manifestLen = payload.readUInt32BE(0);
  const manifestJson = payload.subarray(4, 4 + manifestLen);
  const snapshotBytes = payload.subarray(4 + manifestLen);
  const manifest = backupInternalManifestSchema.parse(
    JSON.parse(manifestJson.toString("utf8")),
  );
  return { manifest, snapshotBytes };
}

/**
 * Build an encrypted polivo-backup-v1 artifact.
 * Layout: magic LF + header JSON LF + salt(16) + wrappedDek + ciphertext
 */
export function sealBackupPackage(input: {
  manifest: BackupInternalManifest;
  snapshotBytes: Buffer;
  recovery: RecoveryKeyMaterial;
}): EncryptedBackupPackage {
  const aad = buildAad({
    backupId: input.manifest.backupId,
    tenantId: input.manifest.tenantId,
    stallId: input.manifest.stallId,
  });
  const dek = randomBytes(DEK_LEN);
  const salt = randomBytes(SALT_LEN);
  const wrappingKey = deriveWrappingKey(input.recovery.passphrase, salt);
  const wrappedDek = encryptAesGcm(wrappingKey, dek, aad);
  const plaintext = encodePayload(input.manifest, input.snapshotBytes);
  const ciphertext = encryptAesGcm(dek, plaintext, aad);
  const ciphertextSha256 = createHash("sha256").update(ciphertext).digest("hex");

  const externalHeader: BackupExternalHeader = backupExternalHeaderSchema.parse({
    formatVersion: BACKUP_FORMAT_VERSION,
    backupId: input.manifest.backupId,
    recoveryKeyId: input.recovery.recoveryKeyId,
    recoveryKeyVersion: input.recovery.recoveryKeyVersion,
    ciphertextSha256,
    ciphertextByteLength: ciphertext.byteLength,
    encryption: "aes-256-gcm",
    kdf: "scrypt",
  });

  const headerJson = Buffer.from(JSON.stringify(externalHeader), "utf8");
  const wrappedLen = Buffer.alloc(4);
  wrappedLen.writeUInt32BE(wrappedDek.byteLength, 0);
  const artifactBytes = Buffer.concat([
    Buffer.from("POLIVO-BACKUP-V1\n", "utf8"),
    headerJson,
    Buffer.from("\n", "utf8"),
    salt,
    wrappedLen,
    wrappedDek,
    ciphertext,
  ]);

  return {
    artifactBytes,
    externalHeader,
    ciphertextSha256,
    ciphertextByteLength: ciphertext.byteLength,
  };
}

export type InspectedBackupPackage = {
  artifactBytes: Buffer;
  externalHeader: BackupExternalHeader;
  salt: Buffer;
  wrappedDek: Buffer;
  /** Inner AES-GCM payload only — not the full on-disk package. */
  ciphertext: Buffer;
  ciphertextSha256: string;
  ciphertextByteLength: number;
};

/**
 * Parse a polivo-backup-v1 on-disk package and verify inner ciphertext bounds
 * against the external header. Does not unwrap the recovery key.
 */
export function inspectBackupPackage(artifactBytes: Buffer): InspectedBackupPackage {
  const magic = Buffer.from("POLIVO-BACKUP-V1\n", "utf8");
  if (!artifactBytes.subarray(0, magic.byteLength).equals(magic)) {
    throw new Error("Unsupported or tampered backup magic.");
  }
  let offset = magic.byteLength;
  const headerEnd = artifactBytes.indexOf(0x0a, offset);
  if (headerEnd < 0) {
    throw new Error("Missing backup header.");
  }
  const externalHeader = backupExternalHeaderSchema.parse(
    JSON.parse(artifactBytes.subarray(offset, headerEnd).toString("utf8")),
  );
  offset = headerEnd + 1;

  if (offset + SALT_LEN + 4 > artifactBytes.byteLength) {
    throw new Error("Backup package truncated before wrapped DEK.");
  }
  const salt = artifactBytes.subarray(offset, offset + SALT_LEN);
  offset += SALT_LEN;
  const wrappedLen = artifactBytes.readUInt32BE(offset);
  offset += 4;
  if (wrappedLen <= 0 || offset + wrappedLen > artifactBytes.byteLength) {
    throw new Error("Backup package truncated or invalid wrapped DEK length.");
  }
  const wrappedDek = artifactBytes.subarray(offset, offset + wrappedLen);
  offset += wrappedLen;
  const ciphertext = artifactBytes.subarray(offset);

  const digest = createHash("sha256").update(ciphertext).digest("hex");
  const expected = Buffer.from(externalHeader.ciphertextSha256, "utf8");
  const actual = Buffer.from(digest, "utf8");
  if (expected.byteLength !== actual.byteLength || !timingSafeEqual(expected, actual)) {
    throw new Error("Ciphertext SHA-256 mismatch.");
  }
  if (ciphertext.byteLength !== externalHeader.ciphertextByteLength) {
    throw new Error("Ciphertext length mismatch.");
  }

  return {
    artifactBytes,
    externalHeader,
    salt,
    wrappedDek,
    ciphertext,
    ciphertextSha256: digest,
    ciphertextByteLength: ciphertext.byteLength,
  };
}

export function openBackupPackage(input: {
  artifactBytes: Buffer;
  recovery: RecoveryKeyMaterial;
  expectedTenantId?: string;
  expectedStallId?: string;
}): {
  externalHeader: BackupExternalHeader;
  manifest: BackupInternalManifest;
  snapshotBytes: Buffer;
} {
  const inspected = inspectBackupPackage(input.artifactBytes);
  const { externalHeader, salt, wrappedDek, ciphertext } = inspected;

  // Manifest AAD needs tenant/stall — provisional decrypt uses header backup id only after
  // we unwrap with passphrase; tenant/stall come from decrypted manifest. Use header fields
  // from a first-pass unwrap that binds backup id; tenant/stall verified after open.
  // We store tenant/stall inside ciphertext; AAD at seal time included them. Caller must
  // supply expected ids when verifying a known backup, or we attempt with placeholder then
  // re-check — for open we require expected ids when provided.
  const provisionalAadIds = {
    backupId: externalHeader.backupId,
    tenantId: input.expectedTenantId ?? "",
    stallId: input.expectedStallId ?? "",
  };

  if (!input.expectedTenantId || !input.expectedStallId) {
    throw new Error("Tenant and stall identifiers are required to open a backup package.");
  }

  const aad = buildAad(provisionalAadIds);
  const wrappingKey = deriveWrappingKey(input.recovery.passphrase, salt);
  const dek = decryptAesGcm(wrappingKey, wrappedDek, aad);
  const plaintext = decryptAesGcm(dek, ciphertext, aad);
  const { manifest, snapshotBytes } = decodePayload(plaintext);

  if (manifest.tenantId !== input.expectedTenantId || manifest.stallId !== input.expectedStallId) {
    throw new Error("Backup scope metadata mismatch.");
  }
  if (manifest.backupId !== externalHeader.backupId) {
    throw new Error("Backup id mismatch between header and manifest.");
  }
  if (externalHeader.recoveryKeyId !== input.recovery.recoveryKeyId) {
    throw new Error("Recovery key id mismatch.");
  }

  return { externalHeader, manifest, snapshotBytes };
}

export function sha256Buffer(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}
