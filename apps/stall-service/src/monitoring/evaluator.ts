import type { MonitoringAlertRuleId, MonitoringComponentObservation } from "@polivo/contracts";
import {
  resolveMonitoringIncidentByDedupe,
  upsertOpenMonitoringIncident,
  type LocalDatabase,
} from "@polivo/db-local";

import { deliverExternalAlert } from "./delivery.js";
import {
  buildComponentObservations,
  DEV_BACKUP_OVERDUE_HOURS,
  DEV_SYNC_BACKLOG_MINUTES,
  type ObservationBuildInput,
} from "./observations.js";
import { redactSensitiveValue } from "./redaction.js";

export type AlertCondition = {
  ruleId: MonitoringAlertRuleId;
  severity: "info" | "warning" | "critical";
  reasonCode: string;
  summary: string;
  runbookId: string;
  safeNextAction: string | null;
  active: boolean;
};

function findObservation(
  observations: MonitoringComponentObservation[],
  componentId: MonitoringComponentObservation["componentId"],
): MonitoringComponentObservation | undefined {
  return observations.find((o) => o.componentId === componentId);
}

export function evaluateAlertConditions(
  observations: MonitoringComponentObservation[],
): AlertCondition[] {
  const conditions: AlertCondition[] = [];

  const database = findObservation(observations, "database");
  conditions.push({
    ruleId: "local_database_unavailable",
    severity: "critical",
    reasonCode: "DATABASE_UNAVAILABLE",
    summary: "Local database is unavailable.",
    runbookId: "local-database-unavailable",
    safeNextAction: "Restart the stall service and verify the database path.",
    active: database?.status === "unavailable",
  });

  const sync = findObservation(observations, "sync_upload");
  const backlogAge =
    sync?.counters?.find((c) => c.name === "pendingEventCount")?.value ?? 0;
  conditions.push({
    ruleId: "sync_backlog_aging",
    severity: "warning",
    reasonCode: "SYNC_BACKLOG_AGING",
    summary: "Synchronization backlog is aging without progress.",
    runbookId: "sync-backlog",
    safeNextAction: "Open Sync workspace. Idle periods with zero pending events are not failures.",
    active:
      sync?.reasonCode === "SYNC_BACKLOG_AGING" ||
      (Boolean(sync) &&
        sync!.status === "degraded" &&
        backlogAge > 0 &&
        sync!.reasonCode === "SYNC_BACKLOG_AGING"),
  });

  conditions.push({
    ruleId: "sync_permanent_rejection",
    severity: "critical",
    reasonCode: "SYNC_PERMANENT_REJECTION",
    summary: "Synchronization has a permanent blocked group.",
    runbookId: "sync-permanent-rejection",
    safeNextAction: "Open Sync workspace. Do not skip or delete blocked events.",
    active: sync?.status === "blocked",
  });

  const config = findObservation(observations, "sync_configuration");
  conditions.push({
    ruleId: "configuration_not_applied",
    severity: "warning",
    reasonCode: "CONFIGURATION_NOT_APPLIED",
    summary: "Required configuration is not applied or acknowledgement is pending.",
    runbookId: "configuration-not-applied",
    safeNextAction: "Refresh configuration from the Sync workspace.",
    active: config?.status === "degraded" || config?.status === "blocked",
  });

  conditions.push({
    ruleId: "access_configuration_blocked",
    severity: "critical",
    reasonCode: "ACCESS_CONFIGURATION_BLOCKED",
    summary: "Access configuration is blocked or expired.",
    runbookId: "access-configuration-blocked",
    safeNextAction: "Refresh access configuration. Local offline policy still applies.",
    active: config?.status === "blocked" || config?.reasonCode?.includes("EXPIRED") === true,
  });

  const backupLocal = findObservation(observations, "backup_local");
  conditions.push({
    ruleId: "backup_overdue",
    severity: "warning",
    reasonCode: "BACKUP_OVERDUE",
    summary: `Local backup is overdue (development threshold ${DEV_BACKUP_OVERDUE_HOURS}h).`,
    runbookId: "backup-overdue",
    safeNextAction: "Configure policy if needed, then run Back up now.",
    active: backupLocal?.reasonCode === "BACKUP_OVERDUE",
  });

  const backupCloud = findObservation(observations, "backup_cloud");
  conditions.push({
    ruleId: "backup_cloud_unavailable",
    severity: "warning",
    reasonCode: "BACKUP_CLOUD_UNAVAILABLE",
    summary: "Cloud backup is unavailable while local backups may continue.",
    runbookId: "backup-cloud-unavailable",
    safeNextAction: "Keep local backups current. Cloud upload remains a live acceptance item.",
    active: backupCloud?.status === "unavailable",
  });

  conditions.push({
    ruleId: "backup_verification_failed",
    severity: "critical",
    reasonCode: "BACKUP_VERIFICATION_FAILED",
    summary: "Backup verification failed.",
    runbookId: "backup-verification-failed",
    safeNextAction: "Open Backup workspace and review the latest verification outcome.",
    active: backupLocal?.reasonCode === "BACKUP_VERIFICATION_FAILED",
  });

  const recovery = findObservation(observations, "recovery");
  conditions.push({
    ruleId: "recovery_stuck_or_blocked",
    severity: "critical",
    reasonCode: "RECOVERY_STUCK_OR_BLOCKED",
    summary: "Recovery is stuck, blocked, or in maintenance.",
    runbookId: "recovery-stuck",
    safeNextAction:
      "Open Restore workspace. Do not clear locks or force activation from diagnostics.",
    active:
      recovery?.status === "blocked" ||
      recovery?.status === "maintenance" ||
      recovery?.reasonCode === "RECOVERY_BILLING_BLOCKED",
  });

  conditions.push({
    ruleId: "monitoring_delivery_failure",
    severity: "info",
    reasonCode: "EXTERNAL_DELIVERY_NOT_CONFIGURED",
    summary: "External alert delivery is not configured.",
    runbookId: "monitoring-delivery",
    safeNextAction: "Use in-app alerts until a provider is approved.",
    active: false,
  });

  // Placeholders kept for rule catalog completeness; inactive until sampled.
  for (const ruleId of [
    "disk_capacity_low",
    "sqlite_contention",
    "host_authority_conflict",
    "print_submission_failures",
  ] as const) {
    conditions.push({
      ruleId,
      severity: "warning",
      reasonCode: ruleId.toUpperCase(),
      summary: `Condition ${ruleId} is monitored when evidence exists.`,
      runbookId: ruleId,
      safeNextAction: null,
      active: false,
    });
  }

  void DEV_SYNC_BACKLOG_MINUTES;
  return conditions;
}

export function applyAlertEvaluation(input: ObservationBuildInput & { createId: () => string }): {
  observations: MonitoringComponentObservation[];
  openedOrUpdated: number;
  resolved: number;
} {
  const observations = buildComponentObservations(input);
  const conditions = evaluateAlertConditions(observations);
  let openedOrUpdated = 0;
  let resolved = 0;

  for (const condition of conditions) {
    const dedupeKey = `${input.stallId}:${condition.ruleId}`;
    if (condition.active) {
      const delivery = deliverExternalAlert({
        incidentId: dedupeKey,
        severity: condition.severity,
        summary: condition.summary,
      });
      upsertOpenMonitoringIncident(input.database, {
        id: input.createId(),
        stallId: input.stallId,
        ruleId: condition.ruleId,
        dedupeKey,
        severity: condition.severity,
        summary: condition.summary,
        reasonCode: condition.reasonCode,
        runbookId: condition.runbookId,
        openedAt: input.now,
        lastEvaluatedAt: input.now,
        deliveryState: delivery.state,
        deliveryMessage: delivery.message,
        safeNextAction: condition.safeNextAction,
        observationSnapshotJson: JSON.stringify(
          redactSensitiveValue({
            ruleId: condition.ruleId,
            reasonCode: condition.reasonCode,
          }),
        ),
        now: input.now,
      });
      openedOrUpdated += 1;
    } else {
      const result = resolveMonitoringIncidentByDedupe(
        input.database,
        input.stallId,
        dedupeKey,
        input.now,
      );
      if (result?.state === "resolved" && result.resolvedAt === input.now) {
        resolved += 1;
      }
    }
  }

  return { observations, openedOrUpdated, resolved };
}

export function runAlertEvaluationPass(input: {
  database: LocalDatabase;
  stallId: string;
  syncWorker: ObservationBuildInput["syncWorker"];
  configWorker: ObservationBuildInput["configWorker"];
  credentialRoot: string;
  recoveryRootEnv?: string;
  now: string;
  createId: () => string;
}): ReturnType<typeof applyAlertEvaluation> {
  return applyAlertEvaluation(input);
}
