-- Phase 39: post-cutover recovery receipts and auth-epoch markers inside the live DB.
-- Durable recovery job control state lives primarily on the filesystem recovery journal
-- (and cloud recovery jobs), not solely in this database.

CREATE TABLE recovery_cutover_receipts (
  recovery_job_id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  backup_id TEXT NOT NULL,
  backup_checksum_sha256 TEXT NOT NULL,
  scenario TEXT NOT NULL,
  source_schema_version TEXT NOT NULL,
  result_schema_version TEXT NOT NULL,
  previous_database_preserved_path TEXT,
  activated_at TEXT NOT NULL,
  activated_by_staff_id TEXT,
  activated_by_device_id TEXT,
  authority_revision INTEGER,
  previous_host_device_id TEXT,
  new_host_device_id TEXT,
  stream_generation INTEGER,
  assessment_classification TEXT NOT NULL,
  billing_blocked_for_numbering INTEGER NOT NULL CHECK (billing_blocked_for_numbering IN (0, 1)),
  plan_fingerprint TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_recovery_cutover_receipts_stall_activated
  ON recovery_cutover_receipts (stall_id, activated_at DESC);

CREATE TABLE recovery_auth_epoch (
  stall_id TEXT PRIMARY KEY NOT NULL,
  auth_epoch INTEGER NOT NULL CHECK (auth_epoch >= 1),
  recovery_job_id TEXT NOT NULL,
  invalidated_at TEXT NOT NULL,
  reason TEXT NOT NULL
);

CREATE TABLE recovery_quarantined_terminal_mutations (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  recovery_job_id TEXT NOT NULL,
  terminal_device_id TEXT,
  mutation_kind TEXT NOT NULL,
  payload_redacted_json TEXT NOT NULL,
  quarantined_at TEXT NOT NULL,
  resolved_at TEXT,
  resolution TEXT
);

CREATE INDEX idx_recovery_quarantined_terminal_mutations_stall
  ON recovery_quarantined_terminal_mutations (stall_id, quarantined_at DESC);
