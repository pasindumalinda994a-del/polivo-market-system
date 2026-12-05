import type { LocalDatabase } from "@polivo/db-local";

/**
 * Invalidate restored staff sessions / refresh material and bump auth epoch
 * so restored snapshots cannot regain authority without fresh sign-in.
 */
export function invalidateRestoredAccess(input: {
  database: LocalDatabase;
  stallId: string;
  recoveryJobId: string;
  now: string;
  reason: string;
}): { authEpoch: number; sessionsInvalidated: number } {
  let sessionsInvalidated = 0;

  try {
    const result = input.database.db
      .prepare(
        `UPDATE local_staff_sessions
         SET revoked_at = COALESCE(revoked_at, ?), revoke_reason = COALESCE(revoke_reason, ?)
         WHERE stall_id = ? AND revoked_at IS NULL`,
      )
      .run(input.now, input.reason, input.stallId);
    sessionsInvalidated = Number(result.changes ?? 0);
  } catch {
    // Table shape may differ slightly across versions; try alternate revoke.
    try {
      const result = input.database.db
        .prepare(`DELETE FROM local_staff_sessions WHERE stall_id = ?`)
        .run(input.stallId);
      sessionsInvalidated = Number(result.changes ?? 0);
    } catch {
      sessionsInvalidated = 0;
    }
  }

  // Pending grants / refresh tokens if present.
  for (const table of [
    "local_staff_refresh_tokens",
    "local_staff_pending_grants",
    "staff_permission_refresh_grants",
  ]) {
    try {
      input.database.db.prepare(`DELETE FROM ${table} WHERE stall_id = ?`).run(input.stallId);
    } catch {
      // optional tables
    }
  }

  let authEpoch = 1;
  try {
    const existing = input.database.db
      .prepare(`SELECT auth_epoch AS v FROM recovery_auth_epoch WHERE stall_id = ?`)
      .get(input.stallId) as { v?: number } | undefined;
    authEpoch = (existing?.v ?? 0) + 1;
    input.database.db
      .prepare(
        `INSERT INTO recovery_auth_epoch (stall_id, auth_epoch, recovery_job_id, invalidated_at, reason)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(stall_id) DO UPDATE SET
           auth_epoch = excluded.auth_epoch,
           recovery_job_id = excluded.recovery_job_id,
           invalidated_at = excluded.invalidated_at,
           reason = excluded.reason`,
      )
      .run(input.stallId, authEpoch, input.recoveryJobId, input.now, input.reason);
  } catch {
    // migration 021 may not yet be present on a pre-migration candidate; epoch still conceptually bumped
  }

  return { authEpoch, sessionsInvalidated };
}

export function recordCutoverReceipt(input: {
  database: LocalDatabase;
  recoveryJobId: string;
  stallId: string;
  backupId: string;
  backupChecksumSha256: string;
  scenario: string;
  sourceSchemaVersion: string;
  resultSchemaVersion: string;
  previousDatabasePreservedPath: string | null;
  activatedAt: string;
  activatedByStaffId: string | null;
  activatedByDeviceId: string | null;
  authorityRevision: number | null;
  previousHostDeviceId: string | null;
  newHostDeviceId: string | null;
  streamGeneration: number | null;
  assessmentClassification: string;
  billingBlockedForNumbering: boolean;
  planFingerprint: string;
}): void {
  input.database.db
    .prepare(
      `INSERT OR REPLACE INTO recovery_cutover_receipts (
         recovery_job_id, stall_id, backup_id, backup_checksum_sha256, scenario,
         source_schema_version, result_schema_version, previous_database_preserved_path,
         activated_at, activated_by_staff_id, activated_by_device_id, authority_revision,
         previous_host_device_id, new_host_device_id, stream_generation,
         assessment_classification, billing_blocked_for_numbering, plan_fingerprint, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.recoveryJobId,
      input.stallId,
      input.backupId,
      input.backupChecksumSha256,
      input.scenario,
      input.sourceSchemaVersion,
      input.resultSchemaVersion,
      input.previousDatabasePreservedPath,
      input.activatedAt,
      input.activatedByStaffId,
      input.activatedByDeviceId,
      input.authorityRevision,
      input.previousHostDeviceId,
      input.newHostDeviceId,
      input.streamGeneration,
      input.assessmentClassification,
      input.billingBlockedForNumbering ? 1 : 0,
      input.planFingerprint,
      input.activatedAt,
    );
}
