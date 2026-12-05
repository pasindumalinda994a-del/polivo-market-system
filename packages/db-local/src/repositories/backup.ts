import type { DbExecutor } from "./types.js";

const BACKUP_LOCK_DOMAIN = "backup_snapshot";

export type BackupJobState =
  | "queued"
  | "snapshotting"
  | "validating"
  | "encrypting"
  | "local_artifact_ready"
  | "cloud_upload_pending"
  | "uploading"
  | "cloud_object_verified"
  | "failed"
  | "cancelled";

/** Opaque JSON policy document validated by @polivo/contracts at the service boundary. */
export type BackupPolicyDocument = {
  policyId: string;
  configured: boolean;
  enabled: boolean;
  updatedAt: string;
  [key: string]: unknown;
};

export type BackupJobRow = {
  id: string;
  stallId: string;
  backupId: string | null;
  state: BackupJobState;
  triggerKind: "manual" | "schedule" | "retry_upload";
  includeCloudUpload: boolean;
  progressMessage: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  attemptCount: number;
  idempotencyKey: string;
  createdByStaffId: string | null;
  createdByDeviceId: string | null;
  startedAt: string;
  updatedAt: string;
  completedAt: string | null;
};

export type BackupArtifactRow = {
  backupId: string;
  stallId: string;
  tenantId: string | null;
  jobId: string;
  formatVersion: string;
  localState: string;
  localPath: string | null;
  stagingPath: string | null;
  ciphertextSha256: string | null;
  ciphertextByteLength: number | null;
  externalHeaderJson: string | null;
  recoveryKeyId: string | null;
  recoveryKeyVersion: number | null;
  outboxMaxSequence: number | null;
  syncCommittedCursor: number | null;
  configAccessRevision: number | null;
  snapshotStartedAt: string | null;
  snapshotCompletedAt: string | null;
  cloudUploadState: string | null;
  cloudObjectPath: string | null;
  cloudReceiptId: string | null;
  cloudVerifiedAt: string | null;
  pinned: boolean;
  verificationLevel: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BackupDestinationRow = {
  id: string;
  stallId: string;
  kind: "local" | "off_host" | "cloud";
  label: string;
  rootPath: string | null;
  enabled: boolean;
  available: boolean;
  lastSuccessAt: string | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  storageUsageBytes: number | null;
  createdAt: string;
  updatedAt: string;
};

function mapJob(row: Record<string, unknown>): BackupJobRow {
  return {
    id: String(row.id),
    stallId: String(row.stall_id),
    backupId: row.backup_id == null ? null : String(row.backup_id),
    state: String(row.state) as BackupJobState,
    triggerKind: String(row.trigger_kind) as BackupJobRow["triggerKind"],
    includeCloudUpload: Number(row.include_cloud_upload) === 1,
    progressMessage: row.progress_message == null ? null : String(row.progress_message),
    errorCode: row.error_code == null ? null : String(row.error_code),
    errorMessage: row.error_message == null ? null : String(row.error_message),
    attemptCount: Number(row.attempt_count),
    idempotencyKey: String(row.idempotency_key),
    createdByStaffId: row.created_by_staff_id == null ? null : String(row.created_by_staff_id),
    createdByDeviceId: row.created_by_device_id == null ? null : String(row.created_by_device_id),
    startedAt: String(row.started_at),
    updatedAt: String(row.updated_at),
    completedAt: row.completed_at == null ? null : String(row.completed_at),
  };
}

function mapArtifact(row: Record<string, unknown>): BackupArtifactRow {
  return {
    backupId: String(row.backup_id),
    stallId: String(row.stall_id),
    tenantId: row.tenant_id == null ? null : String(row.tenant_id),
    jobId: String(row.job_id),
    formatVersion: String(row.format_version),
    localState: String(row.local_state),
    localPath: row.local_path == null ? null : String(row.local_path),
    stagingPath: row.staging_path == null ? null : String(row.staging_path),
    ciphertextSha256: row.ciphertext_sha256 == null ? null : String(row.ciphertext_sha256),
    ciphertextByteLength:
      row.ciphertext_byte_length == null ? null : Number(row.ciphertext_byte_length),
    externalHeaderJson: row.external_header_json == null ? null : String(row.external_header_json),
    recoveryKeyId: row.recovery_key_id == null ? null : String(row.recovery_key_id),
    recoveryKeyVersion: row.recovery_key_version == null ? null : Number(row.recovery_key_version),
    outboxMaxSequence: row.outbox_max_sequence == null ? null : Number(row.outbox_max_sequence),
    syncCommittedCursor:
      row.sync_committed_cursor == null ? null : Number(row.sync_committed_cursor),
    configAccessRevision:
      row.config_access_revision == null ? null : Number(row.config_access_revision),
    snapshotStartedAt: row.snapshot_started_at == null ? null : String(row.snapshot_started_at),
    snapshotCompletedAt:
      row.snapshot_completed_at == null ? null : String(row.snapshot_completed_at),
    cloudUploadState: row.cloud_upload_state == null ? null : String(row.cloud_upload_state),
    cloudObjectPath: row.cloud_object_path == null ? null : String(row.cloud_object_path),
    cloudReceiptId: row.cloud_receipt_id == null ? null : String(row.cloud_receipt_id),
    cloudVerifiedAt: row.cloud_verified_at == null ? null : String(row.cloud_verified_at),
    pinned: Number(row.pinned) === 1,
    verificationLevel: row.verification_level == null ? null : String(row.verification_level),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapDestination(row: Record<string, unknown>): BackupDestinationRow {
  return {
    id: String(row.id),
    stallId: String(row.stall_id),
    kind: String(row.kind) as BackupDestinationRow["kind"],
    label: String(row.label),
    rootPath: row.root_path == null ? null : String(row.root_path),
    enabled: Number(row.enabled) === 1,
    available: Number(row.available) === 1,
    lastSuccessAt: row.last_success_at == null ? null : String(row.last_success_at),
    lastErrorCode: row.last_error_code == null ? null : String(row.last_error_code),
    lastErrorMessage: row.last_error_message == null ? null : String(row.last_error_message),
    storageUsageBytes: row.storage_usage_bytes == null ? null : Number(row.storage_usage_bytes),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function getBackupPolicy(
  executor: DbExecutor,
  stallId: string,
): { policyId: string; configured: boolean; enabled: boolean; policy: BackupPolicyDocument } | null {
  const row = executor.db
    .prepare(
      `SELECT policy_id, configured, enabled, policy_json
       FROM backup_policies WHERE stall_id = ?`,
    )
    .get(stallId) as Record<string, unknown> | undefined;
  if (!row) {
    return null;
  }
  return {
    policyId: String(row.policy_id),
    configured: Number(row.configured) === 1,
    enabled: Number(row.enabled) === 1,
    policy: JSON.parse(String(row.policy_json)) as BackupPolicyDocument,
  };
}

export function upsertBackupPolicy(
  executor: DbExecutor,
  input: {
    stallId: string;
    policy: BackupPolicyDocument;
    updatedByStaffId: string | null;
  },
): void {
  executor.db
    .prepare(
      `INSERT INTO backup_policies (
         stall_id, policy_id, configured, enabled, policy_json, updated_at, updated_by_staff_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(stall_id) DO UPDATE SET
         policy_id = excluded.policy_id,
         configured = excluded.configured,
         enabled = excluded.enabled,
         policy_json = excluded.policy_json,
         updated_at = excluded.updated_at,
         updated_by_staff_id = excluded.updated_by_staff_id`,
    )
    .run(
      input.stallId,
      input.policy.policyId,
      input.policy.configured ? 1 : 0,
      input.policy.enabled ? 1 : 0,
      JSON.stringify(input.policy),
      input.policy.updatedAt,
      input.updatedByStaffId,
    );
}

export function listBackupDestinations(
  executor: DbExecutor,
  stallId: string,
): BackupDestinationRow[] {
  const rows = executor.db
    .prepare(
      `SELECT * FROM backup_destinations WHERE stall_id = ? ORDER BY kind ASC, created_at ASC`,
    )
    .all(stallId) as Record<string, unknown>[];
  return rows.map(mapDestination);
}

export function upsertBackupDestination(
  executor: DbExecutor,
  input: {
    id: string;
    stallId: string;
    kind: BackupDestinationRow["kind"];
    label: string;
    rootPath: string | null;
    enabled: boolean;
    available: boolean;
    now: string;
  },
): void {
  executor.db
    .prepare(
      `INSERT INTO backup_destinations (
         id, stall_id, kind, label, root_path, enabled, available,
         last_success_at, last_error_code, last_error_message, storage_usage_bytes,
         created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         label = excluded.label,
         root_path = excluded.root_path,
         enabled = excluded.enabled,
         available = excluded.available,
         updated_at = excluded.updated_at`,
    )
    .run(
      input.id,
      input.stallId,
      input.kind,
      input.label,
      input.rootPath,
      input.enabled ? 1 : 0,
      input.available ? 1 : 0,
      input.now,
      input.now,
    );
}

export function updateBackupDestinationResult(
  executor: DbExecutor,
  input: {
    id: string;
    available: boolean;
    lastSuccessAt: string | null;
    lastErrorCode: string | null;
    lastErrorMessage: string | null;
    storageUsageBytes: number | null;
    now: string;
  },
): void {
  executor.db
    .prepare(
      `UPDATE backup_destinations SET
         available = ?,
         last_success_at = COALESCE(?, last_success_at),
         last_error_code = ?,
         last_error_message = ?,
         storage_usage_bytes = COALESCE(?, storage_usage_bytes),
         updated_at = ?
       WHERE id = ?`,
    )
    .run(
      input.available ? 1 : 0,
      input.lastSuccessAt,
      input.lastErrorCode,
      input.lastErrorMessage,
      input.storageUsageBytes,
      input.now,
      input.id,
    );
}

export function findBackupJobByIdempotency(
  executor: DbExecutor,
  stallId: string,
  idempotencyKey: string,
): BackupJobRow | null {
  const row = executor.db
    .prepare(`SELECT * FROM backup_jobs WHERE stall_id = ? AND idempotency_key = ?`)
    .get(stallId, idempotencyKey) as Record<string, unknown> | undefined;
  return row ? mapJob(row) : null;
}

export function getBackupJob(executor: DbExecutor, jobId: string): BackupJobRow | null {
  const row = executor.db
    .prepare(`SELECT * FROM backup_jobs WHERE id = ?`)
    .get(jobId) as Record<string, unknown> | undefined;
  return row ? mapJob(row) : null;
}

export function getActiveBackupJob(executor: DbExecutor, stallId: string): BackupJobRow | null {
  const row = executor.db
    .prepare(
      `SELECT * FROM backup_jobs
       WHERE stall_id = ?
         AND state NOT IN ('local_artifact_ready', 'cloud_object_verified', 'failed', 'cancelled')
       ORDER BY started_at DESC
       LIMIT 1`,
    )
    .get(stallId) as Record<string, unknown> | undefined;
  return row ? mapJob(row) : null;
}

/** Re-queue jobs stuck in cloud_upload_pending so pump (queued-only) can run them. */
export function reclaimStuckCloudUploadJobs(
  executor: DbExecutor,
  input: { stallId: string; now: string },
): number {
  const result = executor.db
    .prepare(
      `UPDATE backup_jobs
       SET state = 'queued',
           progress_message = 'Cloud upload requeued.',
           updated_at = ?,
           completed_at = NULL,
           error_code = NULL,
           error_message = NULL
       WHERE stall_id = ?
         AND state = 'cloud_upload_pending'`,
    )
    .run(input.now, input.stallId);
  return Number(result.changes ?? 0);
}

/** Most recent failed backup job for operator-visible diagnostics. */
export function getLastFailedBackupJob(
  executor: DbExecutor,
  stallId: string,
): BackupJobRow | null {
  const row = executor.db
    .prepare(
      `SELECT * FROM backup_jobs
       WHERE stall_id = ?
         AND state = 'failed'
       ORDER BY COALESCE(completed_at, updated_at, started_at) DESC
       LIMIT 1`,
    )
    .get(stallId) as Record<string, unknown> | undefined;
  return row ? mapJob(row) : null;
}

export function insertBackupJob(
  executor: DbExecutor,
  input: {
    id: string;
    stallId: string;
    backupId: string | null;
    state: BackupJobState;
    triggerKind: BackupJobRow["triggerKind"];
    includeCloudUpload: boolean;
    progressMessage: string | null;
    idempotencyKey: string;
    createdByStaffId: string | null;
    createdByDeviceId: string | null;
    now: string;
  },
): void {
  executor.db
    .prepare(
      `INSERT INTO backup_jobs (
         id, stall_id, backup_id, state, trigger_kind, include_cloud_upload,
         progress_message, error_code, error_message, attempt_count, idempotency_key,
         created_by_staff_id, created_by_device_id, started_at, updated_at, completed_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, 0, ?, ?, ?, ?, ?, NULL)`,
    )
    .run(
      input.id,
      input.stallId,
      input.backupId,
      input.state,
      input.triggerKind,
      input.includeCloudUpload ? 1 : 0,
      input.progressMessage,
      input.idempotencyKey,
      input.createdByStaffId,
      input.createdByDeviceId,
      input.now,
      input.now,
    );
}

export function updateBackupJob(
  executor: DbExecutor,
  input: {
    id: string;
    state?: BackupJobState;
    backupId?: string | null;
    progressMessage?: string | null;
    errorCode?: string | null;
    errorMessage?: string | null;
    attemptCount?: number;
    completedAt?: string | null;
    now: string;
  },
): void {
  const current = getBackupJob(executor, input.id);
  if (!current) {
    throw new Error(`Backup job ${input.id} not found`);
  }
  executor.db
    .prepare(
      `UPDATE backup_jobs SET
         state = ?,
         backup_id = ?,
         progress_message = ?,
         error_code = ?,
         error_message = ?,
         attempt_count = ?,
         updated_at = ?,
         completed_at = ?
       WHERE id = ?`,
    )
    .run(
      input.state ?? current.state,
      input.backupId === undefined ? current.backupId : input.backupId,
      input.progressMessage === undefined ? current.progressMessage : input.progressMessage,
      input.errorCode === undefined ? current.errorCode : input.errorCode,
      input.errorMessage === undefined ? current.errorMessage : input.errorMessage,
      input.attemptCount ?? current.attemptCount,
      input.now,
      input.completedAt === undefined ? current.completedAt : input.completedAt,
      input.id,
    );
}

export function insertBackupArtifact(
  executor: DbExecutor,
  input: {
    backupId: string;
    stallId: string;
    tenantId: string | null;
    jobId: string;
    formatVersion: string;
    localState: string;
    now: string;
  },
): void {
  executor.db
    .prepare(
      `INSERT INTO backup_artifacts (
         backup_id, stall_id, tenant_id, job_id, format_version, local_state,
         local_path, staging_path, ciphertext_sha256, ciphertext_byte_length,
         external_header_json, recovery_key_id, recovery_key_version,
         outbox_max_sequence, sync_committed_cursor, config_access_revision,
         snapshot_started_at, snapshot_completed_at, cloud_upload_state,
         cloud_object_path, cloud_receipt_id, cloud_verified_at, pinned,
         verification_level, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
                 NULL, NULL, NULL, NULL, NULL, 'not_requested',
                 NULL, NULL, NULL, 0, NULL, ?, ?)`,
    )
    .run(
      input.backupId,
      input.stallId,
      input.tenantId,
      input.jobId,
      input.formatVersion,
      input.localState,
      input.now,
      input.now,
    );
}

export function getBackupArtifact(
  executor: DbExecutor,
  backupId: string,
): BackupArtifactRow | null {
  const row = executor.db
    .prepare(`SELECT * FROM backup_artifacts WHERE backup_id = ?`)
    .get(backupId) as Record<string, unknown> | undefined;
  return row ? mapArtifact(row) : null;
}

export function listBackupArtifacts(
  executor: DbExecutor,
  stallId: string,
  limit = 50,
): BackupArtifactRow[] {
  const rows = executor.db
    .prepare(
      `SELECT * FROM backup_artifacts
       WHERE stall_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
    )
    .all(stallId, limit) as Record<string, unknown>[];
  return rows.map(mapArtifact);
}

export function updateBackupArtifact(
  executor: DbExecutor,
  input: {
    backupId: string;
    localState?: string;
    localPath?: string | null;
    stagingPath?: string | null;
    ciphertextSha256?: string | null;
    ciphertextByteLength?: number | null;
    externalHeaderJson?: string | null;
    recoveryKeyId?: string | null;
    recoveryKeyVersion?: number | null;
    outboxMaxSequence?: number | null;
    syncCommittedCursor?: number | null;
    configAccessRevision?: number | null;
    snapshotStartedAt?: string | null;
    snapshotCompletedAt?: string | null;
    cloudUploadState?: string | null;
    cloudObjectPath?: string | null;
    cloudReceiptId?: string | null;
    cloudVerifiedAt?: string | null;
    pinned?: boolean;
    verificationLevel?: string | null;
    now: string;
  },
): void {
  const current = getBackupArtifact(executor, input.backupId);
  if (!current) {
    throw new Error(`Backup artifact ${input.backupId} not found`);
  }
  executor.db
    .prepare(
      `UPDATE backup_artifacts SET
         local_state = ?,
         local_path = ?,
         staging_path = ?,
         ciphertext_sha256 = ?,
         ciphertext_byte_length = ?,
         external_header_json = ?,
         recovery_key_id = ?,
         recovery_key_version = ?,
         outbox_max_sequence = ?,
         sync_committed_cursor = ?,
         config_access_revision = ?,
         snapshot_started_at = ?,
         snapshot_completed_at = ?,
         cloud_upload_state = ?,
         cloud_object_path = ?,
         cloud_receipt_id = ?,
         cloud_verified_at = ?,
         pinned = ?,
         verification_level = ?,
         updated_at = ?
       WHERE backup_id = ?`,
    )
    .run(
      input.localState ?? current.localState,
      input.localPath === undefined ? current.localPath : input.localPath,
      input.stagingPath === undefined ? current.stagingPath : input.stagingPath,
      input.ciphertextSha256 === undefined ? current.ciphertextSha256 : input.ciphertextSha256,
      input.ciphertextByteLength === undefined
        ? current.ciphertextByteLength
        : input.ciphertextByteLength,
      input.externalHeaderJson === undefined
        ? current.externalHeaderJson
        : input.externalHeaderJson,
      input.recoveryKeyId === undefined ? current.recoveryKeyId : input.recoveryKeyId,
      input.recoveryKeyVersion === undefined
        ? current.recoveryKeyVersion
        : input.recoveryKeyVersion,
      input.outboxMaxSequence === undefined ? current.outboxMaxSequence : input.outboxMaxSequence,
      input.syncCommittedCursor === undefined
        ? current.syncCommittedCursor
        : input.syncCommittedCursor,
      input.configAccessRevision === undefined
        ? current.configAccessRevision
        : input.configAccessRevision,
      input.snapshotStartedAt === undefined ? current.snapshotStartedAt : input.snapshotStartedAt,
      input.snapshotCompletedAt === undefined
        ? current.snapshotCompletedAt
        : input.snapshotCompletedAt,
      input.cloudUploadState === undefined ? current.cloudUploadState : input.cloudUploadState,
      input.cloudObjectPath === undefined ? current.cloudObjectPath : input.cloudObjectPath,
      input.cloudReceiptId === undefined ? current.cloudReceiptId : input.cloudReceiptId,
      input.cloudVerifiedAt === undefined ? current.cloudVerifiedAt : input.cloudVerifiedAt,
      input.pinned === undefined ? (current.pinned ? 1 : 0) : input.pinned ? 1 : 0,
      input.verificationLevel === undefined ? current.verificationLevel : input.verificationLevel,
      input.now,
      input.backupId,
    );
}

export function insertBackupVerification(
  executor: DbExecutor,
  input: {
    id: string;
    stallId: string;
    backupId: string;
    level: string;
    success: boolean;
    message: string;
    durationMs: number;
    diagnosticJson: string | null;
    createdByStaffId: string | null;
    createdByDeviceId: string | null;
    now: string;
  },
): void {
  executor.db
    .prepare(
      `INSERT INTO backup_verifications (
         id, stall_id, backup_id, level, success, message, duration_ms,
         diagnostic_json, created_by_staff_id, created_by_device_id, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.id,
      input.stallId,
      input.backupId,
      input.level,
      input.success ? 1 : 0,
      input.message,
      input.durationMs,
      input.diagnosticJson,
      input.createdByStaffId,
      input.createdByDeviceId,
      input.now,
    );
}

export function getLatestBackupVerification(
  executor: DbExecutor,
  stallId: string,
): {
  backupId: string;
  level: string;
  message: string;
  createdAt: string;
  durationMs: number;
  success: boolean;
} | null {
  const row = executor.db
    .prepare(
      `SELECT backup_id, level, message, created_at, duration_ms, success
       FROM backup_verifications
       WHERE stall_id = ?
       ORDER BY created_at DESC
       LIMIT 1`,
    )
    .get(stallId) as Record<string, unknown> | undefined;
  if (!row) {
    return null;
  }
  return {
    backupId: String(row.backup_id),
    level: String(row.level),
    message: String(row.message),
    createdAt: String(row.created_at),
    durationMs: Number(row.duration_ms),
    success: Number(row.success) === 1,
  };
}

export function acquireBackupJobLock(
  executor: DbExecutor,
  input: { stallId: string; jobId: string; now: string; expiresAt: string },
): boolean {
  const existing = executor.db
    .prepare(
      `SELECT job_id, expires_at FROM backup_job_locks
       WHERE stall_id = ? AND domain_key = ?`,
    )
    .get(input.stallId, BACKUP_LOCK_DOMAIN) as
    | { job_id: string; expires_at: string }
    | undefined;

  if (existing && existing.expires_at > input.now && existing.job_id !== input.jobId) {
    return false;
  }

  executor.db
    .prepare(
      `INSERT INTO backup_job_locks (stall_id, domain_key, job_id, acquired_at, expires_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(stall_id, domain_key) DO UPDATE SET
         job_id = excluded.job_id,
         acquired_at = excluded.acquired_at,
         expires_at = excluded.expires_at`,
    )
    .run(input.stallId, BACKUP_LOCK_DOMAIN, input.jobId, input.now, input.expiresAt);
  return true;
}

export function releaseBackupJobLock(
  executor: DbExecutor,
  input: { stallId: string; jobId: string },
): void {
  executor.db
    .prepare(
      `DELETE FROM backup_job_locks
       WHERE stall_id = ? AND domain_key = ? AND job_id = ?`,
    )
    .run(input.stallId, BACKUP_LOCK_DOMAIN, input.jobId);
}

export function getBackupScheduleState(
  executor: DbExecutor,
  stallId: string,
): {
  lastScheduledAt: string | null;
  lastAttemptAt: string | null;
  nextEligibleAt: string | null;
  coalesceCount: number;
} | null {
  const row = executor.db
    .prepare(`SELECT * FROM backup_schedule_state WHERE stall_id = ?`)
    .get(stallId) as Record<string, unknown> | undefined;
  if (!row) {
    return null;
  }
  return {
    lastScheduledAt: row.last_scheduled_at == null ? null : String(row.last_scheduled_at),
    lastAttemptAt: row.last_attempt_at == null ? null : String(row.last_attempt_at),
    nextEligibleAt: row.next_eligible_at == null ? null : String(row.next_eligible_at),
    coalesceCount: Number(row.coalesce_count),
  };
}

export function upsertBackupScheduleState(
  executor: DbExecutor,
  input: {
    stallId: string;
    lastScheduledAt: string | null;
    lastAttemptAt: string | null;
    nextEligibleAt: string | null;
    coalesceCount: number;
    now: string;
  },
): void {
  executor.db
    .prepare(
      `INSERT INTO backup_schedule_state (
         stall_id, last_scheduled_at, last_attempt_at, next_eligible_at, coalesce_count, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(stall_id) DO UPDATE SET
         last_scheduled_at = excluded.last_scheduled_at,
         last_attempt_at = excluded.last_attempt_at,
         next_eligible_at = excluded.next_eligible_at,
         coalesce_count = excluded.coalesce_count,
         updated_at = excluded.updated_at`,
    )
    .run(
      input.stallId,
      input.lastScheduledAt,
      input.lastAttemptAt,
      input.nextEligibleAt,
      input.coalesceCount,
      input.now,
    );
}

export function listEligiblePruneCandidates(
  executor: DbExecutor,
  stallId: string,
): BackupArtifactRow[] {
  const rows = executor.db
    .prepare(
      `SELECT a.* FROM backup_artifacts a
       WHERE a.stall_id = ?
         AND a.pinned = 0
         AND a.local_state IN ('local_artifact_ready', 'cloud_object_verified')
         AND NOT EXISTS (
           SELECT 1 FROM backup_retention_holds h
           WHERE h.backup_id = a.backup_id
             AND (h.expires_at IS NULL OR h.expires_at > datetime('now'))
         )
       ORDER BY a.created_at ASC`,
    )
    .all(stallId) as Record<string, unknown>[];
  return rows.map(mapArtifact);
}

export function deleteBackupArtifactRecord(executor: DbExecutor, backupId: string): void {
  executor.db.prepare(`DELETE FROM backup_upload_sessions_local WHERE backup_id = ?`).run(backupId);
  executor.db.prepare(`DELETE FROM backup_verifications WHERE backup_id = ?`).run(backupId);
  executor.db.prepare(`DELETE FROM backup_retention_holds WHERE backup_id = ?`).run(backupId);
  executor.db.prepare(`DELETE FROM backup_artifacts WHERE backup_id = ?`).run(backupId);
}

/** Snapshot identity / boundary helpers read from a DB (live or snapshot). */
export function readSnapshotBoundaries(executor: DbExecutor): {
  outboxMaxSequence: number | null;
  syncCommittedCursor: number | null;
  configAccessRevision: number | null;
  schemaVersion: string;
  tenantId: string | null;
  stallId: string | null;
  installationId: string | null;
  sourceStreamId: string | null;
  streamGeneration: number | null;
  hostDeviceId: string | null;
} {
  const schemaRow = executor.db
    .prepare(`SELECT id, name FROM schema_migrations ORDER BY id DESC LIMIT 1`)
    .get() as { id?: number; name?: string } | undefined;

  const binding = executor.db
    .prepare(
      `SELECT tenant_id, stall_id FROM stall_binding LIMIT 1`,
    )
    .get() as { tenant_id?: string; stall_id?: string } | undefined;

  let installationId: string | null = null;
  try {
    const install = executor.db
      .prepare(`SELECT id FROM local_installation LIMIT 1`)
      .get() as { id?: string } | undefined;
    installationId = install?.id ?? null;
  } catch {
    installationId = null;
  }

  let outboxMaxSequence: number | null = null;
  try {
    const outbox = executor.db
      .prepare(`SELECT MAX(local_sequence) AS max_seq FROM sync_outbox`)
      .get() as { max_seq?: number | null } | undefined;
    outboxMaxSequence =
      outbox?.max_seq === null || outbox?.max_seq === undefined ? null : Number(outbox.max_seq);
  } catch {
    outboxMaxSequence = null;
  }

  let syncCommittedCursor: number | null = null;
  let sourceStreamId: string | null = null;
  let streamGeneration: number | null = null;
  try {
    const stream = executor.db
      .prepare(
        `SELECT source_stream_id, stream_generation, acknowledged_cursor
         FROM sync_stream_state LIMIT 1`,
      )
      .get() as
      | {
          source_stream_id?: string;
          stream_generation?: number;
          acknowledged_cursor?: number;
        }
      | undefined;
    sourceStreamId = stream?.source_stream_id ?? null;
    streamGeneration =
      stream?.stream_generation === undefined ? null : Number(stream.stream_generation);
    syncCommittedCursor =
      stream?.acknowledged_cursor === undefined ? null : Number(stream.acknowledged_cursor);
  } catch {
    // tables may not exist on very early schemas
  }

  let configAccessRevision: number | null = null;
  try {
    const cfg = executor.db
      .prepare(
        `SELECT effective_revision FROM config_domain_state WHERE domain = 'access' LIMIT 1`,
      )
      .get() as { effective_revision?: number } | undefined;
    configAccessRevision =
      cfg?.effective_revision === undefined || cfg.effective_revision === null
        ? null
        : Number(cfg.effective_revision);
  } catch {
    configAccessRevision = null;
  }

  let hostDeviceId: string | null = null;
  try {
    const host = executor.db
      .prepare(
        `SELECT host_device_id FROM host_enrollment
         WHERE activation_state = 'activated'
         LIMIT 1`,
      )
      .get() as { host_device_id?: string } | undefined;
    hostDeviceId = host?.host_device_id ?? null;
  } catch {
    hostDeviceId = null;
  }

  return {
    outboxMaxSequence,
    syncCommittedCursor,
    configAccessRevision,
    schemaVersion:
      schemaRow?.id != null && schemaRow.name
        ? `${String(schemaRow.id).padStart(3, "0")}_${schemaRow.name}`
        : (schemaRow?.name ?? "unknown"),
    tenantId: binding?.tenant_id ?? null,
    stallId: binding?.stall_id ?? null,
    installationId,
    sourceStreamId,
    streamGeneration,
    hostDeviceId,
  };
}
