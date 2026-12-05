-- Phase 40: local alert incidents and support diagnostic export jobs.
-- Does not store secrets, financial payloads, or raw database contents.
-- External telemetry / delivery remain disabled; this table supports in-app alerts only.

CREATE TABLE monitoring_alert_incidents (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  rule_id TEXT NOT NULL,
  dedupe_key TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  state TEXT NOT NULL CHECK (state IN ('open', 'acknowledged', 'resolved')),
  summary TEXT NOT NULL,
  reason_code TEXT NOT NULL,
  runbook_id TEXT NOT NULL,
  opened_at TEXT NOT NULL,
  acknowledged_at TEXT,
  resolved_at TEXT,
  last_evaluated_at TEXT NOT NULL,
  delivery_state TEXT NOT NULL CHECK (
    delivery_state IN (
      'not_configured',
      'queued',
      'accepted',
      'delivered',
      'failed',
      'delivery_unknown'
    )
  ),
  delivery_message TEXT,
  safe_next_action TEXT,
  observation_snapshot_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (stall_id, dedupe_key)
);

CREATE INDEX idx_monitoring_alert_incidents_stall_state
  ON monitoring_alert_incidents (stall_id, state, opened_at DESC);

CREATE INDEX idx_monitoring_alert_incidents_stall_rule
  ON monitoring_alert_incidents (stall_id, rule_id, state);

CREATE TABLE support_diagnostic_exports (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  schema_id TEXT NOT NULL CHECK (schema_id = 'polivo-support-diagnostics-v1'),
  categories_json TEXT NOT NULL,
  default_file_name TEXT NOT NULL,
  content_type TEXT NOT NULL CHECK (content_type = 'application/json'),
  content_sha256 TEXT NOT NULL,
  byte_length INTEGER NOT NULL CHECK (byte_length >= 0),
  content_json TEXT NOT NULL,
  from_observed_at TEXT,
  to_observed_at TEXT NOT NULL,
  created_by_staff_id TEXT NOT NULL,
  created_by_device_id TEXT NOT NULL,
  create_operation_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX idx_support_diagnostic_exports_stall_created
  ON support_diagnostic_exports (stall_id, created_at DESC);
