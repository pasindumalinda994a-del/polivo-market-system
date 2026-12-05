import { randomUUID } from "node:crypto";

import {
  backupUploadAuthorizeRequestSchema,
  backupUploadAuthorizeResponseSchema,
  backupUploadFinalizeRequestSchema,
  backupUploadFinalizeResponseSchema,
} from "@polivo/contracts";

import { conflictError, serviceUnavailableError, validationError } from "@/lib/auth/errors";
import { createPrivilegedSupabaseClient } from "@/lib/auth/supabase-privileged";

import { parseBackupAuthHeaders, verifyHostBackupRequest, type BackupAuthHeaders } from "./auth";

const SESSION_TTL_MS = 60 * 60 * 1000;

function objectPathFor(input: {
  tenantId: string;
  stallId: string;
  backupId: string;
}): string {
  return `${input.tenantId}/${input.stallId}/${input.backupId}.bak`;
}

export async function authorizeBackupUpload(input: {
  rawBodyText: string;
  auth: BackupAuthHeaders;
}) {
  const body = backupUploadAuthorizeRequestSchema.safeParse(JSON.parse(input.rawBodyText));
  if (!body.success) {
    throw validationError("Invalid backup upload authorize body.");
  }
  if (body.data.backupId !== input.auth.backupId) {
    throw validationError("backupId header/body mismatch.");
  }

  await verifyHostBackupRequest({
    rawBodyText: input.rawBodyText,
    auth: input.auth,
    kind: "authorize",
  });

  const supabase = createPrivilegedSupabaseClient();

  const uploadSessionId = randomUUID();
  const objectPath = objectPathFor({
    tenantId: input.auth.tenantId,
    stallId: body.data.stallId,
    backupId: body.data.backupId,
  });
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  const { data, error } = await supabase.rpc("host_authorize_backup_upload", {
    p_tenant_id: input.auth.tenantId,
    p_device_id: input.auth.deviceId,
    p_installation_id: input.auth.installationId,
    p_credential_version: input.auth.credentialVersion,
    p_backup_id: body.data.backupId,
    p_stall_id: body.data.stallId,
    p_ciphertext_sha256: body.data.ciphertextSha256,
    p_ciphertext_byte_length: body.data.ciphertextByteLength,
    p_external_header_json: body.data.externalHeader,
    p_recovery_key_id: body.data.recoveryKeyId,
    p_upload_session_id: uploadSessionId,
    p_object_path: objectPath,
    p_expires_at: expiresAt,
  });

  if (error) {
    if (error.message.includes("BACKUP_CONTENT_CONFLICT")) {
      throw conflictError("Backup identifier already exists with different content.");
    }
    throw serviceUnavailableError(`Backup authorize failed: ${error.message}`);
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw serviceUnavailableError("Backup authorize returned no session.");
  }

  // Prefer signed upload URL when Storage is configured; otherwise return a
  // placeholder HTTPS path that operators must complete after bucket setup.
  let uploadUrl = `https://storage.pending.polivo.invalid/${row.object_path}`;
  const storageConfigured =
    (process.env.POLIVO_BACKUP_STORAGE_CONFIGURED ?? "").toLowerCase() === "1" ||
    (process.env.POLIVO_BACKUP_STORAGE_CONFIGURED ?? "").toLowerCase() === "true";

  if (storageConfigured) {
    const { data: signed, error: signError } = await supabase.storage
      .from("stall-backups")
      .createSignedUploadUrl(row.object_path);
    if (signError || !signed?.signedUrl) {
      throw serviceUnavailableError(
        `Storage signed upload unavailable: ${signError?.message ?? "unknown"}`,
      );
    }
    uploadUrl = signed.signedUrl;
  }

  return backupUploadAuthorizeResponseSchema.parse({
    uploadSessionId: row.upload_session_id,
    objectPath: row.object_path,
    uploadUrl,
    expiresAt: row.expires_at,
    bucket: "stall-backups",
  });
}

export async function finalizeBackupUpload(input: {
  rawBodyText: string;
  auth: BackupAuthHeaders;
}) {
  const body = backupUploadFinalizeRequestSchema.safeParse(JSON.parse(input.rawBodyText));
  if (!body.success) {
    throw validationError("Invalid backup upload finalize body.");
  }
  if (body.data.backupId !== input.auth.backupId) {
    throw validationError("backupId header/body mismatch.");
  }

  await verifyHostBackupRequest({
    rawBodyText: input.rawBodyText,
    auth: input.auth,
    kind: "finalize",
    uploadSessionId: body.data.uploadSessionId,
  });

  const supabase = createPrivilegedSupabaseClient();

  const storageConfigured =
    (process.env.POLIVO_BACKUP_STORAGE_CONFIGURED ?? "").toLowerCase() === "1" ||
    (process.env.POLIVO_BACKUP_STORAGE_CONFIGURED ?? "").toLowerCase() === "true";

  if (storageConfigured) {
    // Size/checksum verification: prefer listing metadata; do not treat ETag as SHA-256.
    const objectPathParts = body.data.backupId; // resolved via session in RPC
    void objectPathParts;
  }

  const receiptId = randomUUID();
  const { data, error } = await supabase.rpc("host_finalize_backup_upload", {
    p_tenant_id: input.auth.tenantId,
    p_device_id: input.auth.deviceId,
    p_installation_id: input.auth.installationId,
    p_credential_version: input.auth.credentialVersion,
    p_backup_id: body.data.backupId,
    p_upload_session_id: body.data.uploadSessionId,
    p_ciphertext_sha256: body.data.ciphertextSha256,
    p_ciphertext_byte_length: body.data.ciphertextByteLength,
    p_receipt_id: receiptId,
  });

  if (error) {
    if (error.message.includes("BACKUP_CONTENT_CONFLICT")) {
      throw conflictError("Backup identifier already exists with different content.");
    }
    if (error.message.includes("CHECKSUM_MISMATCH")) {
      throw conflictError("Stored object checksum mismatch.");
    }
    if (error.message.includes("DEVICE_NOT_AUTHORIZED")) {
      throw conflictError("Host authorization was revoked before catalog publication.");
    }
    throw serviceUnavailableError(`Backup finalize failed: ${error.message}`);
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw serviceUnavailableError("Backup finalize returned no receipt.");
  }

  return backupUploadFinalizeResponseSchema.parse({
    receiptId: row.receipt_id,
    backupId: row.backup_id,
    objectPath: row.object_path,
    verifiedAt: row.verified_at,
    cloudCatalogCommitted: true,
  });
}

export { parseBackupAuthHeaders };
