import {
  monitoringComponentObservationSchema,
  monitoringOperationalStatusSchema,
  type MonitoringComponentObservation,
  type MonitoringOperationalStatus,
  type MonitoringOperationalRestriction,
} from "@polivo/contracts";
import {
  countActiveMonitoringIncidents,
  tryGetLatestSchemaMigrationId,
  tryGetStallBinding,
  type LocalDatabase,
} from "@polivo/db-local";

import { buildBackupWorkspaceStatus } from "../backup/workspace.js";
import type { ConfigWorkerHandle } from "../config-sync/worker.js";
import {
  isMaintenanceActive,
  readActiveRecoveryJournal,
  resolveRecoveryRoot,
} from "../recovery/journal.js";
import { isBillingBlocked, isRestrictedRecoveryState } from "../recovery/mutation-gate.js";
import { buildWorkspaceStatus } from "../sync/reconciliation/workspace.js";
import type { SyncWorkerHandle } from "../sync/worker.js";
import {
  isExternalAlertDeliveryConfigured,
  isExternalTelemetryConfigured,
} from "./delivery.js";

const APP_VERSION = process.env.POLIVO_APP_VERSION ?? "dev";

/** Development backup overdue threshold (hours). Production values remain PENDING. */
export const DEV_BACKUP_OVERDUE_HOURS = 48;
/** Development sync backlog age threshold (minutes). */
export const DEV_SYNC_BACKLOG_MINUTES = 15;

export type ObservationBuildInput = {
  database: LocalDatabase;
  stallId: string;
  syncWorker: SyncWorkerHandle | null;
  configWorker: ConfigWorkerHandle | null;
  credentialRoot: string;
  recoveryRootEnv?: string;
  now: string;
};

export function buildComponentObservations(
  input: ObservationBuildInput,
): MonitoringComponentObservation[] {
  const observations: MonitoringComponentObservation[] = [];
  const now = input.now;

  observations.push(
    monitoringComponentObservationSchema.parse({
      componentId: "database",
      source: "stall_service",
      status: "healthy",
      reasonCode: "DATABASE_AVAILABLE",
      observedAt: now,
      applicationVersion: APP_VERSION,
      schemaVersion: tryGetLatestSchemaMigrationId(input.database),
      lastSuccessfulOperationAt: now,
      summary: "Local SQLite database is open and responding.",
      safeNextAction: null,
    }),
  );

  const recoveryRoot = resolveRecoveryRoot(input.recoveryRootEnv, input.credentialRoot);
  const journal = readActiveRecoveryJournal(recoveryRoot);
  const maintenance = isMaintenanceActive(recoveryRoot);
  const restricted = journal ? isRestrictedRecoveryState(journal) : false;
  const billingBlocked = isBillingBlocked(recoveryRoot);

  if (maintenance || restricted || billingBlocked) {
    observations.push(
      monitoringComponentObservationSchema.parse({
        componentId: "recovery",
        source: "stall_service",
        status: maintenance || restricted ? "maintenance" : "blocked",
        reasonCode: billingBlocked
          ? "RECOVERY_BILLING_BLOCKED"
          : maintenance
            ? "RECOVERY_MAINTENANCE"
            : "RECOVERY_RESTRICTED",
        observedAt: now,
        summary:
          journal?.errorMessage ??
          `Recovery state ${journal?.state ?? "unknown"} restricts normal operation.`,
        safeNextAction: "Open Restore workspace. Do not clear maintenance locks from diagnostics.",
      }),
    );
  } else {
    observations.push(
      monitoringComponentObservationSchema.parse({
        componentId: "recovery",
        source: "stall_service",
        status: "healthy",
        reasonCode: "RECOVERY_IDLE",
        observedAt: now,
        summary: "No active recovery maintenance.",
        safeNextAction: null,
      }),
    );
  }

  const sync = buildWorkspaceStatus({
    database: input.database,
    stallId: input.stallId,
    syncWorker: input.syncWorker,
    configWorker: input.configWorker,
    now: () => now,
  });

  const backlogAgeMinutes =
    sync.upload.oldestPendingOccurredAt !== null
      ? (Date.parse(now) - Date.parse(sync.upload.oldestPendingOccurredAt)) / 60_000
      : 0;
  const uploadBlocked = sync.upload.state === "blocked" || Boolean(sync.upload.blockingErrorCode);
  const uploadDegraded =
    sync.upload.pendingEventCount > 0 && backlogAgeMinutes >= DEV_SYNC_BACKLOG_MINUTES;

  observations.push(
    monitoringComponentObservationSchema.parse({
      componentId: "sync_upload",
      source: "stall_service",
      status: uploadBlocked ? "blocked" : uploadDegraded ? "degraded" : sync.upload.pendingEventCount > 0 ? "degraded" : "healthy",
      reasonCode: uploadBlocked
        ? (sync.upload.blockingErrorCode ?? "SYNC_BLOCKED")
        : uploadDegraded
          ? "SYNC_BACKLOG_AGING"
          : sync.upload.pendingEventCount > 0
            ? "SYNC_PENDING"
            : "SYNC_UP_TO_DATE",
      observedAt: now,
      lastSuccessfulOperationAt: sync.upload.lastAcknowledgedAt,
      counters: [
        { name: "pendingEventCount", value: sync.upload.pendingEventCount },
        { name: "pendingGroupCount", value: sync.upload.pendingGroupCount },
      ],
      summary: sync.upload.blockingMessage ?? `Upload state: ${sync.upload.state}`,
      safeNextAction: uploadBlocked
        ? "Open Sync workspace and review the blocked group. Do not skip events."
        : null,
    }),
  );

  const configBlocked =
    sync.configuration.state === "blocked" ||
    sync.configuration.state === "expired" ||
    Boolean(sync.configuration.blockingErrorCode);

  observations.push(
    monitoringComponentObservationSchema.parse({
      componentId: "sync_configuration",
      source: "stall_service",
      status: configBlocked
        ? sync.configuration.state === "expired"
          ? "blocked"
          : "degraded"
        : sync.configuration.pendingAcknowledgement
          ? "degraded"
          : "healthy",
      reasonCode: sync.configuration.blockingErrorCode ?? `CONFIG_${sync.configuration.state.toUpperCase()}`,
      observedAt: now,
      summary: sync.configuration.blockingMessage ?? `Configuration state: ${sync.configuration.state}`,
      safeNextAction: configBlocked
        ? "Refresh configuration from the Sync workspace."
        : null,
    }),
  );

  const backup = buildBackupWorkspaceStatus({
    database: input.database,
    stallId: input.stallId,
    now,
  });

  if (!backup.policyConfigured) {
    observations.push(
      monitoringComponentObservationSchema.parse({
        componentId: "backup_local",
        source: "stall_service",
        status: "not_configured",
        reasonCode: "BACKUP_POLICY_REQUIRED",
        observedAt: now,
        summary: backup.policyRequiredMessage ?? "Backup policy is not configured.",
        safeNextAction: "Configure backup policy in the Backup workspace.",
      }),
    );
  } else {
    const overdue =
      backup.snapshotAgeHours !== null && backup.snapshotAgeHours >= DEV_BACKUP_OVERDUE_HOURS;
    observations.push(
      monitoringComponentObservationSchema.parse({
        componentId: "backup_local",
        source: "stall_service",
        status: overdue ? "degraded" : "healthy",
        reasonCode: overdue ? "BACKUP_OVERDUE" : "BACKUP_LOCAL_OK",
        observedAt: now,
        lastSuccessfulOperationAt: backup.lastSuccessfulLocalSnapshotAt,
        counters:
          backup.snapshotAgeHours !== null
            ? [{ name: "snapshotAgeHours", value: Number(backup.snapshotAgeHours.toFixed(2)) }]
            : [],
        summary: overdue
          ? "Local backup snapshot is older than the development threshold."
          : "Local backup protection is current within development thresholds.",
        safeNextAction: overdue ? "Run Back up now from the Backup workspace." : null,
      }),
    );
  }

  const cloudDest = backup.destinations.find((d) => d.kind === "cloud");
  observations.push(
    monitoringComponentObservationSchema.parse({
      componentId: "backup_cloud",
      source: "stall_service",
      status: !cloudDest
        ? "not_configured"
        : cloudDest.available
          ? backup.lastVerifiedCloudUploadAt
            ? "healthy"
            : "degraded"
          : "unavailable",
      reasonCode: !cloudDest
        ? "BACKUP_CLOUD_NOT_CONFIGURED"
        : cloudDest.available
          ? backup.lastVerifiedCloudUploadAt
            ? "BACKUP_CLOUD_OK"
            : "BACKUP_CLOUD_NO_VERIFIED"
          : (cloudDest.lastErrorCode ?? "BACKUP_CLOUD_UNAVAILABLE"),
      observedAt: now,
      lastSuccessfulOperationAt: backup.lastVerifiedCloudUploadAt,
      summary: "Cloud backup status is distinct from local backup status.",
      safeNextAction: null,
    }),
  );

  observations.push(
    monitoringComponentObservationSchema.parse({
      componentId: "backup_off_host",
      source: "stall_service",
      status: backup.lastSuccessfulOffHostCopyAt ? "healthy" : "not_configured",
      reasonCode: backup.lastSuccessfulOffHostCopyAt
        ? "BACKUP_OFF_HOST_OK"
        : "BACKUP_OFF_HOST_NOT_CONFIGURED",
      observedAt: now,
      lastSuccessfulOperationAt: backup.lastSuccessfulOffHostCopyAt,
      summary: "Off-host destination remains an operator-configured acceptance item.",
      safeNextAction: null,
    }),
  );

  observations.push(
    monitoringComponentObservationSchema.parse({
      componentId: "monitoring_delivery",
      source: "stall_service",
      status: "not_configured",
      reasonCode: "EXTERNAL_DELIVERY_NOT_CONFIGURED",
      observedAt: now,
      summary: "External delivery not configured.",
      safeNextAction: null,
    }),
  );

  observations.push(
    monitoringComponentObservationSchema.parse({
      componentId: "printing",
      source: "stall_service",
      status: "unknown",
      reasonCode: "PRINT_NOT_SAMPLED",
      observedAt: now,
      summary: "Printing health is not continuously sampled; check Print settings after failures.",
      safeNextAction: null,
    }),
  );

  observations.push(
    monitoringComponentObservationSchema.parse({
      componentId: "local_access",
      source: "stall_service",
      status: restricted || maintenance ? "blocked" : "healthy",
      reasonCode: restricted || maintenance ? "ACCESS_RESTRICTED_BY_RECOVERY" : "LOCAL_ACCESS_READY",
      observedAt: now,
      summary:
        restricted || maintenance
          ? "Local access is restricted by recovery/maintenance state."
          : "Local access policy permits operation when staff are signed in.",
      safeNextAction: null,
    }),
  );

  return observations;
}

export function deriveOperationalRestriction(
  input: ObservationBuildInput,
): {
  restriction: MonitoringOperationalRestriction;
  restrictionSummary: string | null;
  localBillingAvailable: boolean;
} {
  const recoveryRoot = resolveRecoveryRoot(input.recoveryRootEnv, input.credentialRoot);
  if (isMaintenanceActive(recoveryRoot)) {
    return {
      restriction: "recovery_maintenance",
      restrictionSummary: "Recovery maintenance is active. Financial mutations are rejected.",
      localBillingAvailable: false,
    };
  }
  if (isBillingBlocked(recoveryRoot)) {
    return {
      restriction: "recovery_maintenance",
      restrictionSummary: "Billing is blocked until document numbering recovery is decided.",
      localBillingAvailable: false,
    };
  }
  const journal = readActiveRecoveryJournal(recoveryRoot);
  if (journal && isRestrictedRecoveryState(journal)) {
    return {
      restriction: "recovery_maintenance",
      restrictionSummary:
        journal.errorMessage ?? `Recovery state ${journal.state} restricts normal operation.`,
      localBillingAvailable: false,
    };
  }
  return {
    restriction: "none",
    restrictionSummary: null,
    localBillingAvailable: true,
  };
}

export function buildOperationalStatus(
  input: ObservationBuildInput,
): MonitoringOperationalStatus {
  const observations = buildComponentObservations(input);
  const restriction = deriveOperationalRestriction(input);
  const binding = tryGetStallBinding(input.database);
  return monitoringOperationalStatusSchema.parse({
    observedAt: input.now,
    applicationVersion: APP_VERSION,
    schemaMigrationId: tryGetLatestSchemaMigrationId(input.database),
    restriction: restriction.restriction,
    restrictionSummary: restriction.restrictionSummary,
    localBillingAvailable: restriction.localBillingAvailable,
    externalTelemetryConfigured: isExternalTelemetryConfigured(),
    externalAlertDeliveryConfigured: isExternalAlertDeliveryConfigured(),
    externalDeliveryMessage: "External delivery not configured.",
    observations,
    activeAlertCount: binding
      ? countActiveMonitoringIncidents(input.database, binding.stallId)
      : countActiveMonitoringIncidents(input.database, input.stallId),
    lastObservationAt: observations[0]?.observedAt ?? null,
  });
}
