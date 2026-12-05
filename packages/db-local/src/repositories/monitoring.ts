import { RepositoryError, type DbExecutor } from "./types.js";

export type MonitoringAlertIncidentRecord = {
  id: string;
  stallId: string;
  ruleId: string;
  dedupeKey: string;
  severity: "info" | "warning" | "critical";
  state: "open" | "acknowledged" | "resolved";
  summary: string;
  reasonCode: string;
  runbookId: string;
  openedAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  lastEvaluatedAt: string;
  deliveryState:
    | "not_configured"
    | "queued"
    | "accepted"
    | "delivered"
    | "failed"
    | "delivery_unknown";
  deliveryMessage: string | null;
  safeNextAction: string | null;
  observationSnapshotJson: string;
  createdAt: string;
  updatedAt: string;
};

export type SupportDiagnosticExportRecord = {
  id: string;
  stallId: string;
  schemaId: "polivo-support-diagnostics-v1";
  categoriesJson: string;
  defaultFileName: string;
  contentType: "application/json";
  contentSha256: string;
  byteLength: number;
  contentJson: string;
  fromObservedAt: string | null;
  toObservedAt: string;
  createdByStaffId: string;
  createdByDeviceId: string;
  createOperationId: string;
  createdAt: string;
  expiresAt: string;
};

function asString(value: unknown): string {
  if (typeof value !== "string") {
    throw new RepositoryError("Expected string column.");
  }
  return value;
}

function asNullableString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return asString(value);
}

function asNumber(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new RepositoryError("Expected numeric column.");
  }
  return value;
}

function mapIncident(row: Record<string, unknown>): MonitoringAlertIncidentRecord {
  return {
    id: asString(row.id),
    stallId: asString(row.stall_id),
    ruleId: asString(row.rule_id),
    dedupeKey: asString(row.dedupe_key),
    severity: asString(row.severity) as MonitoringAlertIncidentRecord["severity"],
    state: asString(row.state) as MonitoringAlertIncidentRecord["state"],
    summary: asString(row.summary),
    reasonCode: asString(row.reason_code),
    runbookId: asString(row.runbook_id),
    openedAt: asString(row.opened_at),
    acknowledgedAt: asNullableString(row.acknowledged_at),
    resolvedAt: asNullableString(row.resolved_at),
    lastEvaluatedAt: asString(row.last_evaluated_at),
    deliveryState: asString(row.delivery_state) as MonitoringAlertIncidentRecord["deliveryState"],
    deliveryMessage: asNullableString(row.delivery_message),
    safeNextAction: asNullableString(row.safe_next_action),
    observationSnapshotJson: asString(row.observation_snapshot_json),
    createdAt: asString(row.created_at),
    updatedAt: asString(row.updated_at),
  };
}

function mapExport(row: Record<string, unknown>): SupportDiagnosticExportRecord {
  return {
    id: asString(row.id),
    stallId: asString(row.stall_id),
    schemaId: "polivo-support-diagnostics-v1",
    categoriesJson: asString(row.categories_json),
    defaultFileName: asString(row.default_file_name),
    contentType: "application/json",
    contentSha256: asString(row.content_sha256),
    byteLength: asNumber(row.byte_length),
    contentJson: asString(row.content_json),
    fromObservedAt: asNullableString(row.from_observed_at),
    toObservedAt: asString(row.to_observed_at),
    createdByStaffId: asString(row.created_by_staff_id),
    createdByDeviceId: asString(row.created_by_device_id),
    createOperationId: asString(row.create_operation_id),
    createdAt: asString(row.created_at),
    expiresAt: asString(row.expires_at),
  };
}

export function upsertOpenMonitoringIncident(
  executor: DbExecutor,
  input: {
    id: string;
    stallId: string;
    ruleId: string;
    dedupeKey: string;
    severity: MonitoringAlertIncidentRecord["severity"];
    summary: string;
    reasonCode: string;
    runbookId: string;
    openedAt: string;
    lastEvaluatedAt: string;
    deliveryState: MonitoringAlertIncidentRecord["deliveryState"];
    deliveryMessage: string | null;
    safeNextAction: string | null;
    observationSnapshotJson: string;
    now: string;
  },
): MonitoringAlertIncidentRecord {
  const existing = tryGetMonitoringIncidentByDedupe(executor, input.stallId, input.dedupeKey);
  if (existing && existing.state !== "resolved") {
    executor.db
      .prepare(
        `UPDATE monitoring_alert_incidents
         SET summary = ?,
             reason_code = ?,
             severity = ?,
             runbook_id = ?,
             last_evaluated_at = ?,
             delivery_state = ?,
             delivery_message = ?,
             safe_next_action = ?,
             observation_snapshot_json = ?,
             updated_at = ?
         WHERE id = ?`,
      )
      .run(
        input.summary,
        input.reasonCode,
        input.severity,
        input.runbookId,
        input.lastEvaluatedAt,
        input.deliveryState,
        input.deliveryMessage,
        input.safeNextAction,
        input.observationSnapshotJson,
        input.now,
        existing.id,
      );
    return getMonitoringIncidentById(executor, existing.id);
  }

  if (existing && existing.state === "resolved") {
    executor.db
      .prepare(
        `UPDATE monitoring_alert_incidents
         SET id = ?,
             severity = ?,
             state = 'open',
             summary = ?,
             reason_code = ?,
             runbook_id = ?,
             opened_at = ?,
             acknowledged_at = NULL,
             resolved_at = NULL,
             last_evaluated_at = ?,
             delivery_state = ?,
             delivery_message = ?,
             safe_next_action = ?,
             observation_snapshot_json = ?,
             created_at = ?,
             updated_at = ?
         WHERE stall_id = ? AND dedupe_key = ?`,
      )
      .run(
        input.id,
        input.severity,
        input.summary,
        input.reasonCode,
        input.runbookId,
        input.openedAt,
        input.lastEvaluatedAt,
        input.deliveryState,
        input.deliveryMessage,
        input.safeNextAction,
        input.observationSnapshotJson,
        input.now,
        input.now,
        input.stallId,
        input.dedupeKey,
      );
    return getMonitoringIncidentById(executor, input.id);
  }

  executor.db
    .prepare(
      `INSERT INTO monitoring_alert_incidents (
         id, stall_id, rule_id, dedupe_key, severity, state, summary, reason_code, runbook_id,
         opened_at, acknowledged_at, resolved_at, last_evaluated_at, delivery_state,
         delivery_message, safe_next_action, observation_snapshot_json, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.id,
      input.stallId,
      input.ruleId,
      input.dedupeKey,
      input.severity,
      input.summary,
      input.reasonCode,
      input.runbookId,
      input.openedAt,
      input.lastEvaluatedAt,
      input.deliveryState,
      input.deliveryMessage,
      input.safeNextAction,
      input.observationSnapshotJson,
      input.now,
      input.now,
    );
  return getMonitoringIncidentById(executor, input.id);
}

export function resolveMonitoringIncidentByDedupe(
  executor: DbExecutor,
  stallId: string,
  dedupeKey: string,
  now: string,
): MonitoringAlertIncidentRecord | null {
  const existing = tryGetMonitoringIncidentByDedupe(executor, stallId, dedupeKey);
  if (!existing || existing.state === "resolved") {
    return existing;
  }
  executor.db
    .prepare(
      `UPDATE monitoring_alert_incidents
       SET state = 'resolved',
           resolved_at = ?,
           last_evaluated_at = ?,
           updated_at = ?
       WHERE id = ?`,
    )
    .run(now, now, now, existing.id);
  return getMonitoringIncidentById(executor, existing.id);
}

export function acknowledgeMonitoringIncident(
  executor: DbExecutor,
  incidentId: string,
  now: string,
): MonitoringAlertIncidentRecord {
  const existing = getMonitoringIncidentById(executor, incidentId);
  if (existing.state === "resolved") {
    throw new RepositoryError("Resolved incidents cannot be acknowledged.");
  }
  if (existing.state === "acknowledged") {
    return existing;
  }
  executor.db
    .prepare(
      `UPDATE monitoring_alert_incidents
       SET state = 'acknowledged',
           acknowledged_at = ?,
           updated_at = ?
       WHERE id = ?`,
    )
    .run(now, now, incidentId);
  return getMonitoringIncidentById(executor, incidentId);
}

export function getMonitoringIncidentById(
  executor: DbExecutor,
  id: string,
): MonitoringAlertIncidentRecord {
  const row = executor.db
    .prepare(`SELECT * FROM monitoring_alert_incidents WHERE id = ?`)
    .get(id) as Record<string, unknown> | undefined;
  if (!row) {
    throw new RepositoryError(`Monitoring incident "${id}" was not found.`);
  }
  return mapIncident(row);
}

export function tryGetMonitoringIncidentByDedupe(
  executor: DbExecutor,
  stallId: string,
  dedupeKey: string,
): MonitoringAlertIncidentRecord | null {
  const row = executor.db
    .prepare(
      `SELECT * FROM monitoring_alert_incidents WHERE stall_id = ? AND dedupe_key = ?`,
    )
    .get(stallId, dedupeKey) as Record<string, unknown> | undefined;
  return row ? mapIncident(row) : null;
}

export function listMonitoringIncidents(
  executor: DbExecutor,
  stallId: string,
  options: { includeResolved?: boolean; limit?: number } = {},
): MonitoringAlertIncidentRecord[] {
  const limit = options.limit ?? 100;
  const rows = options.includeResolved
    ? (executor.db
        .prepare(
          `SELECT * FROM monitoring_alert_incidents
           WHERE stall_id = ?
           ORDER BY
             CASE state WHEN 'open' THEN 0 WHEN 'acknowledged' THEN 1 ELSE 2 END,
             opened_at DESC
           LIMIT ?`,
        )
        .all(stallId, limit) as Record<string, unknown>[])
    : (executor.db
        .prepare(
          `SELECT * FROM monitoring_alert_incidents
           WHERE stall_id = ? AND state IN ('open', 'acknowledged')
           ORDER BY
             CASE state WHEN 'open' THEN 0 ELSE 1 END,
             opened_at DESC
           LIMIT ?`,
        )
        .all(stallId, limit) as Record<string, unknown>[]);
  return rows.map(mapIncident);
}

export function countActiveMonitoringIncidents(executor: DbExecutor, stallId: string): number {
  const row = executor.db
    .prepare(
      `SELECT COUNT(*) AS c FROM monitoring_alert_incidents
       WHERE stall_id = ? AND state IN ('open', 'acknowledged')`,
    )
    .get(stallId) as { c: number };
  return Number(row.c);
}

export function insertSupportDiagnosticExport(
  executor: DbExecutor,
  input: {
    id: string;
    stallId: string;
    categoriesJson: string;
    defaultFileName: string;
    contentSha256: string;
    byteLength: number;
    contentJson: string;
    fromObservedAt: string | null;
    toObservedAt: string;
    createdByStaffId: string;
    createdByDeviceId: string;
    createOperationId: string;
    createdAt: string;
    expiresAt: string;
  },
): SupportDiagnosticExportRecord {
  executor.db
    .prepare(
      `INSERT INTO support_diagnostic_exports (
         id, stall_id, schema_id, categories_json, default_file_name, content_type,
         content_sha256, byte_length, content_json, from_observed_at, to_observed_at,
         created_by_staff_id, created_by_device_id, create_operation_id, created_at, expires_at
       ) VALUES (?, ?, 'polivo-support-diagnostics-v1', ?, ?, 'application/json', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.id,
      input.stallId,
      input.categoriesJson,
      input.defaultFileName,
      input.contentSha256,
      input.byteLength,
      input.contentJson,
      input.fromObservedAt,
      input.toObservedAt,
      input.createdByStaffId,
      input.createdByDeviceId,
      input.createOperationId,
      input.createdAt,
      input.expiresAt,
    );
  return getSupportDiagnosticExportById(executor, input.id);
}

export function getSupportDiagnosticExportById(
  executor: DbExecutor,
  id: string,
): SupportDiagnosticExportRecord {
  const row = executor.db
    .prepare(`SELECT * FROM support_diagnostic_exports WHERE id = ?`)
    .get(id) as Record<string, unknown> | undefined;
  if (!row) {
    throw new RepositoryError(`Support diagnostic export "${id}" was not found.`);
  }
  return mapExport(row);
}

export function tryGetLatestSchemaMigrationId(executor: DbExecutor): string | null {
  const row = executor.db
    .prepare(`SELECT id FROM schema_migrations ORDER BY id DESC LIMIT 1`)
    .get() as { id: string } | undefined;
  return row?.id ?? null;
}
