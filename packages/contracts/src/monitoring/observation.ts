import { z } from "zod";

import { absoluteTimestampSchema, opaqueIdSchema } from "../primitives.js";

/** Component observation status. Never use healthy when no measurement exists. */
export const MONITORING_COMPONENT_STATUSES = [
  "healthy",
  "degraded",
  "unavailable",
  "blocked",
  "unknown",
  "not_configured",
  "maintenance",
] as const;
export const monitoringComponentStatusSchema = z.enum(MONITORING_COMPONENT_STATUSES);
export type MonitoringComponentStatus = z.infer<typeof monitoringComponentStatusSchema>;

export const MONITORING_OBSERVATION_SOURCES = [
  "stall_service",
  "desktop_terminal",
  "cloud",
  "aggregated",
] as const;
export const monitoringObservationSourceSchema = z.enum(MONITORING_OBSERVATION_SOURCES);
export type MonitoringObservationSource = z.infer<typeof monitoringObservationSourceSchema>;

export const MONITORING_COMPONENT_IDS = [
  "database",
  "local_access",
  "service_liveness",
  "service_readiness",
  "sync_upload",
  "sync_configuration",
  "backup_local",
  "backup_cloud",
  "backup_off_host",
  "recovery",
  "printing",
  "disk",
  "monitoring_delivery",
] as const;
export const monitoringComponentIdSchema = z.enum(MONITORING_COMPONENT_IDS);
export type MonitoringComponentId = z.infer<typeof monitoringComponentIdSchema>;

export const monitoringBoundedCounterSchema = z.strictObject({
  name: z.string().min(1).max(64),
  value: z.number().finite().nonnegative(),
});
export type MonitoringBoundedCounter = z.infer<typeof monitoringBoundedCounterSchema>;

export const monitoringComponentObservationSchema = z.strictObject({
  componentId: monitoringComponentIdSchema,
  source: monitoringObservationSourceSchema,
  status: monitoringComponentStatusSchema,
  reasonCode: z.string().min(1).max(64),
  observedAt: absoluteTimestampSchema,
  cloudReceivedAt: absoluteTimestampSchema.nullable().optional(),
  applicationVersion: z.string().min(1).max(64).nullable().optional(),
  schemaVersion: z.string().min(1).max(64).nullable().optional(),
  lastSuccessfulOperationAt: absoluteTimestampSchema.nullable().optional(),
  counters: z.array(monitoringBoundedCounterSchema).max(32).optional(),
  freshnessExpiresAt: absoluteTimestampSchema.nullable().optional(),
  summary: z.string().min(1).max(512).nullable().optional(),
  safeNextAction: z.string().min(1).max(512).nullable().optional(),
});
export type MonitoringComponentObservation = z.infer<typeof monitoringComponentObservationSchema>;

export const readinessStatusSchema = z.enum(["ready", "not_ready"]);
export type ReadinessStatus = z.infer<typeof readinessStatusSchema>;

/** Public readiness: inexpensive workload readiness without privileged detail. */
export const readinessResponseSchema = z.strictObject({
  service: z.literal("polivo-stall-service"),
  status: readinessStatusSchema,
  reasonCode: z.string().min(1).max(64),
  observedAt: absoluteTimestampSchema,
});
export type ReadinessResponse = z.infer<typeof readinessResponseSchema>;

export const MONITORING_OPERATIONAL_RESTRICTIONS = [
  "none",
  "recovery_maintenance",
  "database_unavailable",
  "access_snapshot_expired",
  "schema_incompatible",
] as const;
export const monitoringOperationalRestrictionSchema = z.enum(MONITORING_OPERATIONAL_RESTRICTIONS);
export type MonitoringOperationalRestriction = z.infer<
  typeof monitoringOperationalRestrictionSchema
>;

export const monitoringOperationalStatusSchema = z.strictObject({
  observedAt: absoluteTimestampSchema,
  applicationVersion: z.string().min(1).max(64),
  schemaMigrationId: z.string().min(1).max(16).nullable(),
  restriction: monitoringOperationalRestrictionSchema,
  restrictionSummary: z.string().min(1).max(512).nullable(),
  localBillingAvailable: z.boolean(),
  externalTelemetryConfigured: z.literal(false),
  externalAlertDeliveryConfigured: z.literal(false),
  externalDeliveryMessage: z.literal("External delivery not configured."),
  observations: z.array(monitoringComponentObservationSchema).max(32),
  activeAlertCount: z.number().int().nonnegative(),
  lastObservationAt: absoluteTimestampSchema.nullable(),
});
export type MonitoringOperationalStatus = z.infer<typeof monitoringOperationalStatusSchema>;

export const monitoringAlertListQuerySchema = z.strictObject({
  includeResolved: z.boolean().optional(),
});
export type MonitoringAlertListQuery = z.infer<typeof monitoringAlertListQuerySchema>;
