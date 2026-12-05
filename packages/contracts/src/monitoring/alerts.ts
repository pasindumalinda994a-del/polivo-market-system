import { z } from "zod";

import { absoluteTimestampSchema, opaqueIdSchema } from "../primitives.js";

export const MONITORING_ALERT_SEVERITIES = ["info", "warning", "critical"] as const;
export const monitoringAlertSeveritySchema = z.enum(MONITORING_ALERT_SEVERITIES);
export type MonitoringAlertSeverity = z.infer<typeof monitoringAlertSeveritySchema>;

export const MONITORING_ALERT_STATES = ["open", "acknowledged", "resolved"] as const;
export const monitoringAlertStateSchema = z.enum(MONITORING_ALERT_STATES);
export type MonitoringAlertState = z.infer<typeof monitoringAlertStateSchema>;

export const MONITORING_ALERT_DELIVERY_STATES = [
  "not_configured",
  "queued",
  "accepted",
  "delivered",
  "failed",
  "delivery_unknown",
] as const;
export const monitoringAlertDeliveryStateSchema = z.enum(MONITORING_ALERT_DELIVERY_STATES);
export type MonitoringAlertDeliveryState = z.infer<typeof monitoringAlertDeliveryStateSchema>;

export const MONITORING_ALERT_RULE_IDS = [
  "local_database_unavailable",
  "disk_capacity_low",
  "sqlite_contention",
  "sync_backlog_aging",
  "sync_permanent_rejection",
  "configuration_not_applied",
  "access_configuration_blocked",
  "backup_overdue",
  "backup_cloud_unavailable",
  "backup_verification_failed",
  "recovery_stuck_or_blocked",
  "host_authority_conflict",
  "print_submission_failures",
  "monitoring_delivery_failure",
] as const;
export const monitoringAlertRuleIdSchema = z.enum(MONITORING_ALERT_RULE_IDS);
export type MonitoringAlertRuleId = z.infer<typeof monitoringAlertRuleIdSchema>;

export const monitoringAlertIncidentSchema = z.strictObject({
  incidentId: opaqueIdSchema,
  ruleId: monitoringAlertRuleIdSchema,
  dedupeKey: z.string().min(1).max(256),
  severity: monitoringAlertSeveritySchema,
  state: monitoringAlertStateSchema,
  summary: z.string().min(1).max(512),
  reasonCode: z.string().min(1).max(64),
  runbookId: z.string().min(1).max(64),
  openedAt: absoluteTimestampSchema,
  acknowledgedAt: absoluteTimestampSchema.nullable(),
  resolvedAt: absoluteTimestampSchema.nullable(),
  lastEvaluatedAt: absoluteTimestampSchema,
  deliveryState: monitoringAlertDeliveryStateSchema,
  deliveryMessage: z.string().min(1).max(256).nullable(),
  safeNextAction: z.string().min(1).max(512).nullable(),
});
export type MonitoringAlertIncident = z.infer<typeof monitoringAlertIncidentSchema>;

export const monitoringAlertListResponseSchema = z.strictObject({
  observedAt: absoluteTimestampSchema,
  externalDeliveryConfigured: z.literal(false),
  externalDeliveryMessage: z.literal("External delivery not configured."),
  incidents: z.array(monitoringAlertIncidentSchema).max(200),
});
export type MonitoringAlertListResponse = z.infer<typeof monitoringAlertListResponseSchema>;

export const monitoringAcknowledgeAlertRequestSchema = z.strictObject({
  incidentId: opaqueIdSchema,
});
export type MonitoringAcknowledgeAlertRequest = z.infer<
  typeof monitoringAcknowledgeAlertRequestSchema
>;

export const monitoringAcknowledgeAlertResponseSchema = z.strictObject({
  incident: monitoringAlertIncidentSchema,
});
export type MonitoringAcknowledgeAlertResponse = z.infer<
  typeof monitoringAcknowledgeAlertResponseSchema
>;
