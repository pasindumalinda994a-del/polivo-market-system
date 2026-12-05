/** Possession message builders for Phase 39 recovery host endpoints. */

export function buildBackupDownloadAuthorizePossessionMessage(input: {
  deviceId: string;
  installationId: string;
  credentialVersion: number;
  backupId: string;
  recoveryJobId: string;
  bodySha256: string;
  signedAt: string;
}): string {
  return [
    "polivo-backup-download-authorize-v1",
    input.deviceId,
    input.installationId,
    String(input.credentialVersion),
    input.backupId,
    input.recoveryJobId,
    input.bodySha256,
    input.signedAt,
  ].join("|");
}

export function buildHostReplacePossessionMessage(input: {
  deviceId: string;
  installationId: string;
  credentialVersion: number;
  recoveryJobId: string;
  bodySha256: string;
  signedAt: string;
}): string {
  return [
    "polivo-host-replace-v1",
    input.deviceId,
    input.installationId,
    String(input.credentialVersion),
    input.recoveryJobId,
    input.bodySha256,
    input.signedAt,
  ].join("|");
}
