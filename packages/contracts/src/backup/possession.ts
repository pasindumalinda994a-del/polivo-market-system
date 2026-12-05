/**
 * Canonical possession messages for Phase 38 host-authenticated backup APIs.
 * Shared by cloud verifier and stall-service client — do not diverge.
 */

export function buildBackupUploadAuthorizePossessionMessage(input: {
  tenantId: string;
  deviceId: string;
  installationId: string;
  credentialVersion: number;
  backupId: string;
  bodySha256: string;
  signedAt: string;
}): string {
  return [
    "polivo-backup-upload-authorize-v1",
    input.tenantId,
    input.deviceId,
    input.installationId,
    String(input.credentialVersion),
    input.backupId,
    input.bodySha256,
    input.signedAt,
  ].join("\n");
}

export function buildBackupUploadFinalizePossessionMessage(input: {
  tenantId: string;
  deviceId: string;
  installationId: string;
  credentialVersion: number;
  backupId: string;
  uploadSessionId: string;
  bodySha256: string;
  signedAt: string;
}): string {
  return [
    "polivo-backup-upload-finalize-v1",
    input.tenantId,
    input.deviceId,
    input.installationId,
    String(input.credentialVersion),
    input.backupId,
    input.uploadSessionId,
    input.bodySha256,
    input.signedAt,
  ].join("\n");
}
