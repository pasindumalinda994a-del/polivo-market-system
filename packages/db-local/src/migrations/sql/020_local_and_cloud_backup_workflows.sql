-- Phase 38: backup policy, jobs, artifacts, destinations, verification, retention holds.
-- Does not mutate financial source tables or sync checkpoints.

CREATE TABLE backup_policies (
  stall_id TEXT PRIMARY KEY NOT NULL,
  policy_id TEXT NOT NULL,
  configured INTEGER NOT NULL CHECK (configured IN (0, 1)),
  enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
  policy_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by_staff_id TEXT
);

CREATE TABLE backup_destinations (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('local', 'off_host', 'cloud')),
  label TEXT NOT NULL,
  root_path TEXT,
  enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
  available INTEGER NOT NULL CHECK (available IN (0, 1)),
  last_success_at TEXT,
  last_error_code TEXT,
  last_error_message TEXT,
  storage_usage_bytes INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_backup_destinations_stall_kind
  ON backup_destinations (stall_id, kind);

CREATE TABLE backup_jobs (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  backup_id TEXT,
  state TEXT NOT NULL CHECK (
    state IN (
      'queued',
      'snapshotting',
      'validating',
      'encrypting',
      'local_artifact_ready',
      'cloud_upload_pending',
      'uploading',
      'cloud_object_verified',
      'failed',
      'cancelled'
    )
  ),
  trigger_kind TEXT NOT NULL CHECK (trigger_kind IN ('manual', 'schedule', 'retry_upload')),
  include_cloud_upload INTEGER NOT NULL CHECK (include_cloud_upload IN (0, 1)),
  progress_message TEXT,
  error_code TEXT,
  error_message TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  idempotency_key TEXT NOT NULL,
  created_by_staff_id TEXT,
  created_by_device_id TEXT,
  started_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT,
  UNIQUE (stall_id, idempotency_key)
);

CREATE INDEX idx_backup_jobs_stall_updated
  ON backup_jobs (stall_id, updated_at DESC);

CREATE INDEX idx_backup_jobs_active
  ON backup_jobs (stall_id, state);

CREATE TABLE backup_artifacts (
  backup_id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  tenant_id TEXT,
  job_id TEXT NOT NULL REFERENCES backup_jobs (id),
  format_version TEXT NOT NULL,
  local_state TEXT NOT NULL,
  local_path TEXT,
  staging_path TEXT,
  ciphertext_sha256 TEXT,
  ciphertext_byte_length INTEGER,
  external_header_json TEXT,
  recovery_key_id TEXT,
  recovery_key_version INTEGER,
  outbox_max_sequence INTEGER,
  sync_committed_cursor INTEGER,
  config_access_revision INTEGER,
  snapshot_started_at TEXT,
  snapshot_completed_at TEXT,
  cloud_upload_state TEXT CHECK (
    cloud_upload_state IS NULL
    OR cloud_upload_state IN ('not_requested', 'pending', 'uploading', 'verified', 'failed')
  ),
  cloud_object_path TEXT,
  cloud_receipt_id TEXT,
  cloud_verified_at TEXT,
  pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
  verification_level TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_backup_artifacts_stall_created
  ON backup_artifacts (stall_id, created_at DESC);

CREATE TABLE backup_upload_sessions_local (
  upload_session_id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  backup_id TEXT NOT NULL REFERENCES backup_artifacts (backup_id),
  object_path TEXT,
  state TEXT NOT NULL CHECK (
    state IN ('authorized', 'uploading', 'verified', 'failed', 'expired')
  ),
  ciphertext_sha256 TEXT NOT NULL,
  ciphertext_byte_length INTEGER NOT NULL,
  authorized_at TEXT NOT NULL,
  expires_at TEXT,
  receipt_id TEXT,
  error_code TEXT,
  error_message TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_backup_upload_sessions_local_backup
  ON backup_upload_sessions_local (backup_id, updated_at DESC);

CREATE TABLE backup_verifications (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  backup_id TEXT NOT NULL REFERENCES backup_artifacts (backup_id),
  level TEXT NOT NULL,
  success INTEGER NOT NULL CHECK (success IN (0, 1)),
  message TEXT NOT NULL,
  duration_ms INTEGER NOT NULL CHECK (duration_ms >= 0),
  diagnostic_json TEXT,
  created_by_staff_id TEXT,
  created_by_device_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_backup_verifications_stall_created
  ON backup_verifications (stall_id, created_at DESC);

CREATE TABLE backup_retention_holds (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  backup_id TEXT NOT NULL REFERENCES backup_artifacts (backup_id),
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT,
  created_by_staff_id TEXT
);

CREATE INDEX idx_backup_retention_holds_backup
  ON backup_retention_holds (backup_id);

CREATE TABLE backup_job_locks (
  stall_id TEXT NOT NULL,
  domain_key TEXT NOT NULL,
  job_id TEXT NOT NULL,
  acquired_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  PRIMARY KEY (stall_id, domain_key)
);

CREATE TABLE backup_schedule_state (
  stall_id TEXT PRIMARY KEY NOT NULL,
  last_scheduled_at TEXT,
  last_attempt_at TEXT,
  next_eligible_at TEXT,
  coalesce_count INTEGER NOT NULL DEFAULT 0 CHECK (coalesce_count >= 0),
  updated_at TEXT NOT NULL
);
