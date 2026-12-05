import { randomUUID } from "node:crypto";

import {
  buildBackupDownloadAuthorizePossessionMessage,
  recoveryBackupDownloadAuthorizeRequestSchema,
  recoveryBackupDownloadAuthorizeResponseSchema,
  SYNC_INGEST_SIGNED_AT_SKEW_SECONDS,
} from "@polivo/contracts";

import { forbiddenError, serviceUnavailableError, validationError } from "@/lib/auth/errors";
import { createPrivilegedSupabaseClient } from "@/lib/auth/supabase-privileged";
import { verifyEd25519Possession } from "@/lib/device/crypto";
import { sha256HexOfUtf8 } from "@/lib/sync/canonical";
import { parseBackupAuthHeaders } from "@/lib/backup/auth";

const SESSION_TTL_MS = 60 * 60 * 1000;

export async function authorizeBackupDownload(input: {
  rawBodyText: string;
  request: Request;
}) {
  const auth = parseBackupAuthHeaders(input.request);
  const body = recoveryBackupDownloadAuthorizeRequestSchema.safeParse(
    JSON.parse(input.rawBodyText),
  );
  if (!body.success) {
    throw validationError("Invalid backup download authorize body.");
  }
  if (body.data.backupId !== auth.backupId) {
    throw validationError("backupId header/body mismatch.");
  }

  const computedBodyHash = sha256HexOfUtf8(input.rawBodyText);
  if (computedBodyHash !== auth.bodySha256) {
    throw validationError("bodySha256 does not match the request body.");
  }
  const signedAtMs = Date.parse(auth.signedAt);
  if (!Number.isFinite(signedAtMs) || Math.abs(Date.now() - signedAtMs) > SYNC_INGEST_SIGNED_AT_SKEW_SECONDS * 1000) {
    throw validationError("signedAt is outside the allowed skew window.");
  }

  const supabase = createPrivilegedSupabaseClient();
  const { data: device, error: deviceError } = await supabase
    .from("tenant_devices")
    .select("public_key, enrollment_state, role, installation_id, credential_version")
    .eq("tenant_id", auth.tenantId)
    .eq("device_id", auth.deviceId)
    .maybeSingle();

  if (deviceError || !device) {
    throw forbiddenError("Host device not found.");
  }
  if (
    device.role !== "host" ||
    device.enrollment_state !== "activated" ||
    device.installation_id !== auth.installationId ||
    Number(device.credential_version) !== auth.credentialVersion
  ) {
    throw forbiddenError("Host is not authorized for backup download.");
  }

  const message = buildBackupDownloadAuthorizePossessionMessage({
    deviceId: auth.deviceId,
    installationId: auth.installationId,
    credentialVersion: auth.credentialVersion,
    backupId: body.data.backupId,
    recoveryJobId: body.data.recoveryJobId,
    bodySha256: auth.bodySha256,
    signedAt: auth.signedAt,
  });
  if (
    !verifyEd25519Possession({
      publicKey: device.public_key,
      message,
      signature: auth.signature,
    })
  ) {
    throw forbiddenError("Invalid host possession signature.");
  }

  const downloadSessionId = randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  const { data, error } = await supabase.rpc("host_authorize_backup_download", {
    p_tenant_id: auth.tenantId,
    p_stall_id: auth.tenantId,
    p_device_id: auth.deviceId,
    p_installation_id: auth.installationId,
    p_backup_id: body.data.backupId,
    p_recovery_job_id: body.data.recoveryJobId,
    p_download_session_id: downloadSessionId,
    p_expires_at: expiresAt,
  });

  if (error) {
    throw serviceUnavailableError(`Backup download authorize failed: ${error.message}`);
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw serviceUnavailableError("Backup download authorize returned no session.");
  }

  let signedUrl: string | null = null;
  const storageConfigured =
    (process.env.POLIVO_BACKUP_STORAGE_CONFIGURED ?? "").toLowerCase() === "1" ||
    (process.env.POLIVO_BACKUP_STORAGE_CONFIGURED ?? "").toLowerCase() === "true";
  if (storageConfigured) {
    const { data: signed, error: signError } = await supabase.storage
      .from("stall-backups")
      .createSignedUrl(row.object_path, 3600);
    if (signError || !signed?.signedUrl) {
      throw serviceUnavailableError(
        `Storage signed download unavailable: ${signError?.message ?? "unknown"}`,
      );
    }
    signedUrl = signed.signedUrl;
  }

  return recoveryBackupDownloadAuthorizeResponseSchema.parse({
    downloadSessionId: row.download_session_id,
    objectPath: row.object_path,
    signedUrl,
    ciphertextSha256: row.ciphertext_sha256,
    ciphertextByteLength: Number(row.ciphertext_byte_length),
    externalHeader: row.external_header_json,
    expiresAt,
  });
}
