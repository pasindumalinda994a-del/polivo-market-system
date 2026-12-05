import { readFileSync } from "node:fs";

import {
  BACKUP_PROTOCOL_VERSION,
  backupExternalHeaderSchema,
  backupUploadAuthorizeResponseSchema,
  backupUploadFinalizeResponseSchema,
  buildBackupUploadAuthorizePossessionMessage,
  buildBackupUploadFinalizePossessionMessage,
} from "@polivo/contracts";
import {
  getHostEnrollment,
  tryGetHostEnrollment,
  type LocalDatabase,
} from "@polivo/db-local";

import { signPossessionMessage } from "../security/ed25519.js";
import type { SecureStorageAdapter } from "../security/secure-storage.js";
import { sha256HexOfUtf8 } from "../sync/canonical.js";
import { inspectBackupPackage } from "./crypto.js";

export class CloudUploadError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "CloudUploadError";
    this.code = code;
  }
}

export function isUnusableBackupStorageUrl(uploadUrl: string): boolean {
  try {
    const parsed = new URL(uploadUrl);
    return (
      parsed.hostname.endsWith(".polivo.invalid") ||
      parsed.hostname === "storage.pending.polivo.invalid"
    );
  } catch {
    return true;
  }
}

export function requireCloudUploadUrls(input: {
  authorizeUrl: string | null | undefined;
  finalizeUrl: string | null | undefined;
}): { authorizeUrl: string; finalizeUrl: string } {
  if (!input.authorizeUrl || !input.finalizeUrl) {
    throw new CloudUploadError(
      "CLOUD_UPLOAD_URLS_NOT_CONFIGURED",
      "Cloud upload authorize/finalize URLs are not configured on this host.",
    );
  }
  return { authorizeUrl: input.authorizeUrl, finalizeUrl: input.finalizeUrl };
}

type HostIdentity = {
  tenantId: string;
  deviceId: string;
  installationId: string;
  credentialVersion: number;
  privateKey: string;
};

function loadHostIdentity(input: {
  database: LocalDatabase;
  secureStorage: SecureStorageAdapter;
  tenantId: string;
}): HostIdentity {
  const host = tryGetHostEnrollment(input.database);
  if (!host || host.activationState !== "activated") {
    throw new CloudUploadError(
      "HOST_CREDENTIAL_CONFIGURATION",
      "Host is not activated. Complete stall provisioning before cloud backup upload.",
    );
  }
  if (host.installationId.trim().length === 0) {
    throw new CloudUploadError(
      "HOST_CREDENTIAL_CONFIGURATION",
      "Host installation identity is missing.",
    );
  }
  const privateKey = input.secureStorage.getSecret(host.credentialRef);
  if (!privateKey) {
    throw new CloudUploadError(
      "HOST_CREDENTIAL_CONFIGURATION",
      "Host device credential is unavailable for backup upload signing.",
    );
  }
  const enrollment = getHostEnrollment(input.database);
  return {
    tenantId: input.tenantId,
    deviceId: enrollment.cloudDeviceId ?? enrollment.hostDeviceId,
    installationId: enrollment.installationId,
    credentialVersion: enrollment.credentialVersion,
    privateKey,
  };
}

async function postSignedJson(input: {
  url: string;
  identity: HostIdentity;
  backupId: string;
  requestId: string;
  signedAt: string;
  rawBody: string;
  possessionMessage: string;
}): Promise<{ status: number; text: string }> {
  const bodySha256 = sha256HexOfUtf8(input.rawBody);
  const signature = signPossessionMessage(input.identity.privateKey, input.possessionMessage);
  const response = await fetch(input.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-polivo-tenant-id": input.identity.tenantId,
      "x-polivo-device-id": input.identity.deviceId,
      "x-polivo-installation-id": input.identity.installationId,
      "x-polivo-credential-version": String(input.identity.credentialVersion),
      "x-polivo-backup-id": input.backupId,
      "x-polivo-request-id": input.requestId,
      "x-polivo-signed-at": input.signedAt,
      "x-polivo-body-sha256": bodySha256,
      "x-polivo-signature": signature,
    },
    body: input.rawBody,
  });
  const text = await response.text();
  return { status: response.status, text };
}

/**
 * Authorize → PUT ciphertext → finalize for an existing local encrypted artifact.
 */
export async function uploadLocalBackupToCloud(input: {
  authorizeUrl: string;
  finalizeUrl: string;
  database: LocalDatabase;
  secureStorage: SecureStorageAdapter;
  tenantId: string;
  stallId: string;
  backupId: string;
  localPath: string;
  ciphertextSha256: string;
  ciphertextByteLength: number;
  externalHeaderJson: string;
  recoveryKeyId: string;
  createId: () => string;
  now: () => string;
}): Promise<{ receiptId: string; objectPath: string; verifiedAt: string }> {
  const identity = loadHostIdentity({
    database: input.database,
    secureStorage: input.secureStorage,
    tenantId: input.tenantId,
  });

  let externalHeader: ReturnType<typeof backupExternalHeaderSchema.parse>;
  try {
    externalHeader = backupExternalHeaderSchema.parse(JSON.parse(input.externalHeaderJson));
  } catch {
    throw new CloudUploadError(
      "BACKUP_ARTIFACT_INCOMPLETE",
      "Local backup external header is missing or invalid; cannot authorize cloud upload.",
    );
  }

  const authorizeBody = {
    protocolVersion: BACKUP_PROTOCOL_VERSION,
    backupId: input.backupId,
    stallId: input.stallId,
    ciphertextSha256: input.ciphertextSha256,
    ciphertextByteLength: input.ciphertextByteLength,
    externalHeader,
    recoveryKeyId: input.recoveryKeyId,
  };
  const authorizeRaw = JSON.stringify(authorizeBody);
  const authorizeSignedAt = input.now();
  const authorizeRequestId = input.createId();
  const authorizeBodySha256 = sha256HexOfUtf8(authorizeRaw);
  const authorizePossession = buildBackupUploadAuthorizePossessionMessage({
    tenantId: identity.tenantId,
    deviceId: identity.deviceId,
    installationId: identity.installationId,
    credentialVersion: identity.credentialVersion,
    backupId: input.backupId,
    bodySha256: authorizeBodySha256,
    signedAt: authorizeSignedAt,
  });

  const authorizeResponse = await postSignedJson({
    url: input.authorizeUrl,
    identity,
    backupId: input.backupId,
    requestId: authorizeRequestId,
    signedAt: authorizeSignedAt,
    rawBody: authorizeRaw,
    possessionMessage: authorizePossession,
  });
  if (authorizeResponse.status < 200 || authorizeResponse.status >= 300) {
    throw new CloudUploadError(
      `HTTP_${authorizeResponse.status}`,
      authorizeResponse.text.slice(0, 400) ||
        `Backup upload authorize failed (${authorizeResponse.status}).`,
    );
  }

  let authorizeParsed: ReturnType<typeof backupUploadAuthorizeResponseSchema.parse>;
  try {
    authorizeParsed = backupUploadAuthorizeResponseSchema.parse(
      JSON.parse(authorizeResponse.text),
    );
  } catch {
    throw new CloudUploadError(
      "AUTHORIZE_RESPONSE_INVALID",
      "Backup upload authorize returned an invalid response.",
    );
  }

  if (isUnusableBackupStorageUrl(authorizeParsed.uploadUrl)) {
    throw new CloudUploadError(
      "BACKUP_STORAGE_NOT_CONFIGURED",
      "Cloud Storage is not configured for stall-backups. Set POLIVO_BACKUP_STORAGE_CONFIGURED and create the private bucket before retrying upload.",
    );
  }

  // On-disk file is the full package (magic + header + salt + wrappedDek + ciphertext).
  // Recorded ciphertextByteLength / ciphertextSha256 are the inner payload only.
  const artifactBytes = readFileSync(input.localPath);
  let inspected;
  try {
    inspected = inspectBackupPackage(artifactBytes);
  } catch (error) {
    throw new CloudUploadError(
      "BACKUP_PACKAGE_INVALID",
      error instanceof Error
        ? error.message
        : "Local backup package could not be parsed before cloud upload.",
    );
  }
  if (inspected.ciphertextByteLength !== input.ciphertextByteLength) {
    throw new CloudUploadError(
      "ARTIFACT_SIZE_MISMATCH",
      "Inner ciphertext length does not match the recorded ciphertext length.",
    );
  }
  if (inspected.ciphertextSha256 !== input.ciphertextSha256) {
    throw new CloudUploadError(
      "ARTIFACT_CHECKSUM_MISMATCH",
      "Inner ciphertext SHA-256 does not match the recorded checksum.",
    );
  }
  try {
    const recordedHeader = backupExternalHeaderSchema.parse(
      JSON.parse(input.externalHeaderJson),
    );
    if (
      recordedHeader.ciphertextSha256 !== inspected.externalHeader.ciphertextSha256 ||
      recordedHeader.ciphertextByteLength !== inspected.externalHeader.ciphertextByteLength ||
      recordedHeader.backupId !== inspected.externalHeader.backupId
    ) {
      throw new CloudUploadError(
        "BACKUP_HEADER_MISMATCH",
        "Local package header does not match the recorded external header.",
      );
    }
  } catch (error) {
    if (error instanceof CloudUploadError) {
      throw error;
    }
    throw new CloudUploadError(
      "BACKUP_ARTIFACT_INCOMPLETE",
      "Local backup external header is missing or invalid; cannot upload.",
    );
  }

  let putResponse: Response;
  try {
    putResponse = await fetch(authorizeParsed.uploadUrl, {
      method: "PUT",
      headers: {
        "content-type": "application/octet-stream",
        "content-length": String(artifactBytes.byteLength),
      },
      body: artifactBytes,
    });
  } catch (error) {
    throw new CloudUploadError(
      "UPLOAD_PUT_FAILED",
      error instanceof Error ? error.message : "Failed to PUT backup artifact.",
    );
  }
  if (!putResponse.ok) {
    const putText = await putResponse.text().catch(() => "");
    throw new CloudUploadError(
      `HTTP_${putResponse.status}`,
      putText.slice(0, 400) || `Backup object PUT failed (${putResponse.status}).`,
    );
  }

  const finalizeBody = {
    protocolVersion: BACKUP_PROTOCOL_VERSION,
    backupId: input.backupId,
    uploadSessionId: authorizeParsed.uploadSessionId,
    ciphertextSha256: input.ciphertextSha256,
    ciphertextByteLength: input.ciphertextByteLength,
  };
  const finalizeRaw = JSON.stringify(finalizeBody);
  const finalizeSignedAt = input.now();
  const finalizeRequestId = input.createId();
  const finalizeBodySha256 = sha256HexOfUtf8(finalizeRaw);
  const finalizePossession = buildBackupUploadFinalizePossessionMessage({
    tenantId: identity.tenantId,
    deviceId: identity.deviceId,
    installationId: identity.installationId,
    credentialVersion: identity.credentialVersion,
    backupId: input.backupId,
    uploadSessionId: authorizeParsed.uploadSessionId,
    bodySha256: finalizeBodySha256,
    signedAt: finalizeSignedAt,
  });

  const finalizeResponse = await postSignedJson({
    url: input.finalizeUrl,
    identity,
    backupId: input.backupId,
    requestId: finalizeRequestId,
    signedAt: finalizeSignedAt,
    rawBody: finalizeRaw,
    possessionMessage: finalizePossession,
  });
  if (finalizeResponse.status < 200 || finalizeResponse.status >= 300) {
    throw new CloudUploadError(
      `HTTP_${finalizeResponse.status}`,
      finalizeResponse.text.slice(0, 400) ||
        `Backup upload finalize failed (${finalizeResponse.status}).`,
    );
  }

  let finalizeParsed: ReturnType<typeof backupUploadFinalizeResponseSchema.parse>;
  try {
    finalizeParsed = backupUploadFinalizeResponseSchema.parse(JSON.parse(finalizeResponse.text));
  } catch {
    throw new CloudUploadError(
      "FINALIZE_RESPONSE_INVALID",
      "Backup upload finalize returned an invalid response.",
    );
  }

  return {
    receiptId: finalizeParsed.receiptId,
    objectPath: finalizeParsed.objectPath,
    verifiedAt: finalizeParsed.verifiedAt,
  };
}
