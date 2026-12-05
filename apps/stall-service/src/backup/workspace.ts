import {
  BACKUP_PROTOCOL_VERSION,
  backupPolicySchema,
  backupWorkspaceStatusSchema,
  unconfiguredBackupPolicyPlaceholder,
  type BackupWorkspaceStatus,
} from "@polivo/contracts";
import {
  getActiveBackupJob,
  getBackupPolicy,
  getLastFailedBackupJob,
  getLatestBackupVerification,
  listBackupArtifacts,
  listBackupDestinations,
  type LocalDatabase,
} from "@polivo/db-local";

export function buildBackupWorkspaceStatus(input: {
  database: LocalDatabase;
  stallId: string;
  now: string;
}): BackupWorkspaceStatus {
  const stored = getBackupPolicy(input.database, input.stallId);
  const policy = stored?.policy
    ? backupPolicySchema.parse(stored.policy)
    : unconfiguredBackupPolicyPlaceholder(input.now);
  const policyConfigured = Boolean(stored?.configured && policy.configured);

  const destinations = listBackupDestinations(input.database, input.stallId).map((d) => ({
    kind: d.kind,
    available: d.available,
    lastSuccessAt: d.lastSuccessAt,
    lastErrorCode: d.lastErrorCode,
    lastErrorMessage: d.lastErrorMessage,
    storageUsageBytes: d.storageUsageBytes,
  }));

  const artifacts = listBackupArtifacts(input.database, input.stallId, 50);
  const recentArtifacts = artifacts.map((a) => ({
    backupId: a.backupId,
    createdAt: a.createdAt,
    localState: a.localState as BackupWorkspaceStatus["recentArtifacts"][number]["localState"],
    localPath: a.localPath,
    ciphertextSha256: a.ciphertextSha256,
    ciphertextByteLength: a.ciphertextByteLength,
    cloudUploadState: (a.cloudUploadState ?? "not_requested") as
      | "not_requested"
      | "pending"
      | "uploading"
      | "verified"
      | "failed",
    pinned: a.pinned,
    verificationLevel: a.verificationLevel as
      | BackupWorkspaceStatus["recentArtifacts"][number]["verificationLevel"],
    recoveryKeyId: a.recoveryKeyId,
  }));

  const lastLocal = artifacts.find(
    (a) =>
      a.localState === "local_artifact_ready" ||
      a.localState === "cloud_object_verified" ||
      a.localState === "cloud_upload_pending" ||
      a.localState === "uploading",
  );
  const lastCloud = artifacts.find((a) => a.cloudUploadState === "verified");
  const lastOffHost = destinations.find((d) => d.kind === "off_host")?.lastSuccessAt ?? null;
  const verification = getLatestBackupVerification(input.database, input.stallId);
  const active = getActiveBackupJob(input.database, input.stallId);
  const lastFailed = getLastFailedBackupJob(input.database, input.stallId);

  let snapshotAgeHours: number | null = null;
  if (lastLocal?.createdAt) {
    const ageMs = Date.parse(input.now) - Date.parse(lastLocal.createdAt);
    if (Number.isFinite(ageMs) && ageMs >= 0) {
      snapshotAgeHours = ageMs / (60 * 60 * 1000);
    }
  }

  const recoveryKeyConfigured = Boolean(policy.recoveryKeyId);

  return backupWorkspaceStatusSchema.parse({
    protocolVersion: BACKUP_PROTOCOL_VERSION,
    policyConfigured,
    policyRequiredMessage: policyConfigured
      ? null
      : "Backup policy configuration required.",
    policy,
    lastSuccessfulLocalSnapshotAt: lastLocal?.createdAt ?? null,
    lastSuccessfulOffHostCopyAt: lastOffHost,
    lastVerifiedCloudUploadAt: lastCloud?.cloudVerifiedAt ?? null,
    lastRecoverabilityVerificationAt: verification?.createdAt ?? null,
    lastVerification: verification
      ? {
          backupId: verification.backupId,
          level: verification.level as NonNullable<
            BackupWorkspaceStatus["lastVerification"]
          >["level"],
          success: verification.success,
          message: verification.message,
          createdAt: verification.createdAt,
        }
      : null,
    snapshotAgeHours,
    recoveryKeyConfigured,
    recoveryKeyStatusMessage: recoveryKeyConfigured
      ? "Recovery key reference configured; production custody procedure still pending approval."
      : "Recovery-key custody not configured.",
    destinations,
    activeJob: active
      ? {
          jobId: active.id,
          backupId: active.backupId,
          state: active.state,
          progressMessage: active.progressMessage,
          startedAt: active.startedAt,
          errorCode: active.errorCode,
          errorMessage: active.errorMessage,
        }
      : null,
    lastFailedJob: lastFailed
      ? {
          jobId: lastFailed.id,
          backupId: lastFailed.backupId,
          state: "failed" as const,
          errorCode: lastFailed.errorCode,
          errorMessage: lastFailed.errorMessage,
          completedAt: lastFailed.completedAt,
        }
      : null,
    recentArtifacts,
    measuredBackupAgeHours: snapshotAgeHours,
    measuredVerificationDurationMs: verification?.durationMs ?? null,
    recoveryObjectivesClaimedMet: false,
    localObservedAt: input.now,
  });
}
