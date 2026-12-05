import {
  buildBackupUploadAuthorizePossessionMessage,
  buildBackupUploadFinalizePossessionMessage,
  SYNC_INGEST_SIGNED_AT_SKEW_SECONDS,
} from "@polivo/contracts";

import {
  forbiddenError,
  unauthenticatedError,
  validationError,
} from "@/lib/auth/errors";
import { createPrivilegedSupabaseClient } from "@/lib/auth/supabase-privileged";
import { verifyEd25519Possession } from "@/lib/device/crypto";
import { sha256HexOfUtf8 } from "@/lib/sync/canonical";

export type BackupAuthHeaders = {
  tenantId: string;
  deviceId: string;
  installationId: string;
  credentialVersion: number;
  backupId: string;
  requestId: string;
  signedAt: string;
  bodySha256: string;
  signature: string;
};

export function parseBackupAuthHeaders(request: Request): BackupAuthHeaders {
  const tenantId = request.headers.get("x-polivo-tenant-id");
  const deviceId = request.headers.get("x-polivo-device-id");
  const installationId = request.headers.get("x-polivo-installation-id");
  const credentialVersion = Number(request.headers.get("x-polivo-credential-version"));
  const backupId = request.headers.get("x-polivo-backup-id");
  const requestId = request.headers.get("x-polivo-request-id");
  const signedAt = request.headers.get("x-polivo-signed-at");
  const bodySha256 = request.headers.get("x-polivo-body-sha256");
  const signature = request.headers.get("x-polivo-signature");
  if (
    !tenantId ||
    !deviceId ||
    !installationId ||
    !Number.isFinite(credentialVersion) ||
    !backupId ||
    !requestId ||
    !signedAt ||
    !bodySha256 ||
    !signature
  ) {
    throw validationError("Invalid backup authentication headers.");
  }
  return {
    tenantId,
    deviceId,
    installationId,
    credentialVersion,
    backupId,
    requestId,
    signedAt,
    bodySha256,
    signature,
  };
}

export async function verifyHostBackupRequest(input: {
  rawBodyText: string;
  auth: BackupAuthHeaders;
  kind: "authorize" | "finalize";
  uploadSessionId?: string;
}): Promise<{ publicKey: string }> {
  const computedBodyHash = sha256HexOfUtf8(input.rawBodyText);
  if (computedBodyHash !== input.auth.bodySha256) {
    throw validationError("bodySha256 does not match the request body.");
  }

  const signedAtMs = Date.parse(input.auth.signedAt);
  if (!Number.isFinite(signedAtMs)) {
    throw validationError("signedAt is not a valid timestamp.");
  }
  const skewMs = SYNC_INGEST_SIGNED_AT_SKEW_SECONDS * 1000;
  if (Math.abs(Date.now() - signedAtMs) > skewMs) {
    throw unauthenticatedError("signedAt is outside the allowed skew window.");
  }

  const message =
    input.kind === "authorize"
      ? buildBackupUploadAuthorizePossessionMessage({
          tenantId: input.auth.tenantId,
          deviceId: input.auth.deviceId,
          installationId: input.auth.installationId,
          credentialVersion: input.auth.credentialVersion,
          backupId: input.auth.backupId,
          bodySha256: input.auth.bodySha256,
          signedAt: input.auth.signedAt,
        })
      : buildBackupUploadFinalizePossessionMessage({
          tenantId: input.auth.tenantId,
          deviceId: input.auth.deviceId,
          installationId: input.auth.installationId,
          credentialVersion: input.auth.credentialVersion,
          backupId: input.auth.backupId,
          uploadSessionId: input.uploadSessionId ?? "",
          bodySha256: input.auth.bodySha256,
          signedAt: input.auth.signedAt,
        });

  const supabase = createPrivilegedSupabaseClient();

  const { data: device, error } = await supabase
    .from("tenant_devices")
    .select("public_key, role, enrollment_state, installation_id, credential_version")
    .eq("tenant_id", input.auth.tenantId)
    .eq("device_id", input.auth.deviceId)
    .maybeSingle();

  if (error || !device) {
    throw forbiddenError("Device is not authorized for backup upload.");
  }
  if (
    device.role !== "host" ||
    device.enrollment_state !== "activated" ||
    device.installation_id !== input.auth.installationId ||
    Number(device.credential_version) !== input.auth.credentialVersion
  ) {
    throw forbiddenError("Device is not authorized for backup upload.");
  }

  const ok = verifyEd25519Possession({
    publicKey: device.public_key,
    message,
    signature: input.auth.signature,
  });
  if (!ok) {
    throw unauthenticatedError("Backup possession signature is invalid.");
  }

  return { publicKey: device.public_key };
}
