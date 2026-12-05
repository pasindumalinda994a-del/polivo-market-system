import {
  SUPPORT_DIAGNOSTIC_SCHEMA,
  supportDiagnosticExportContentResponseSchema,
  supportDiagnosticExportResponseSchema,
  supportDiagnosticPreviewResponseSchema,
  type SupportDiagnosticCategory,
  type SupportDiagnosticExportContentResponse,
  type SupportDiagnosticExportResponse,
  type SupportDiagnosticPreviewResponse,
} from "@polivo/contracts";
import {
  appendAuditEvent,
  getSupportDiagnosticExportById,
  insertSupportDiagnosticExport,
  listMonitoringIncidents,
  tryGetLatestSchemaMigrationId,
  type LocalDatabase,
} from "@polivo/db-local";

import { buildBackupWorkspaceStatus } from "../backup/workspace.js";
import type { ConfigWorkerHandle } from "../config-sync/worker.js";
import { createDiagnosticExport } from "../sync/reconciliation/diagnostics.js";
import { buildWorkspaceStatus } from "../sync/reconciliation/workspace.js";
import type { SyncWorkerHandle } from "../sync/worker.js";
import { sha256HexOfUtf8 } from "../sync/reconciliation/hash.js";
import { buildOperationalStatus } from "./observations.js";
import {
  assertNoFakeSecrets,
  redactSensitiveValue,
  SUPPORT_DIAGNOSTIC_EXCLUDED,
} from "./redaction.js";

const DEFAULT_WINDOW_MS = 60 * 60 * 1000;
const MAX_WINDOW_MS = 24 * 60 * 60 * 1000;

export const SUPPORT_INCLUDED_INVENTORY = [
  "application_version",
  "schema_migration_id",
  "component_health_observations",
  "stable_error_codes",
  "sync_counters_and_blocked_reasons",
  "configuration_revision_metadata",
  "backup_job_summaries",
  "recovery_stage_summaries",
  "active_alert_summaries",
  "collection_time_range",
  "included_excluded_inventory",
] as const;

function resolveWindow(input: {
  now: string;
  fromObservedAt?: string;
  toObservedAt?: string;
}): { fromObservedAt: string | null; toObservedAt: string } {
  const toObservedAt = input.toObservedAt ?? input.now;
  const toMs = Date.parse(toObservedAt);
  let fromMs = input.fromObservedAt ? Date.parse(input.fromObservedAt) : toMs - DEFAULT_WINDOW_MS;
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) {
    fromMs = toMs - DEFAULT_WINDOW_MS;
  }
  if (toMs - fromMs > MAX_WINDOW_MS) {
    fromMs = toMs - MAX_WINDOW_MS;
  }
  return {
    fromObservedAt: new Date(fromMs).toISOString(),
    toObservedAt: new Date(toMs).toISOString(),
  };
}

export function previewSupportDiagnosticBundle(input: {
  categories: SupportDiagnosticCategory[];
  fromObservedAt?: string;
  toObservedAt?: string;
  now: string;
}): SupportDiagnosticPreviewResponse {
  const window = resolveWindow(input);
  const estimatedByteLength = Math.min(200_000, 8_000 + input.categories.length * 12_000);
  return supportDiagnosticPreviewResponseSchema.parse({
    schema: SUPPORT_DIAGNOSTIC_SCHEMA,
    categories: input.categories,
    fromObservedAt: window.fromObservedAt,
    toObservedAt: window.toObservedAt,
    estimatedByteLength,
    includedInventory: [...SUPPORT_INCLUDED_INVENTORY],
    excludedInventory: [...SUPPORT_DIAGNOSTIC_EXCLUDED],
    sharingNote: "Saving locally and sharing with support are separate actions.",
  });
}

export function createSupportDiagnosticBundle(input: {
  database: LocalDatabase;
  stallId: string;
  staffId: string;
  deviceId: string;
  categories: SupportDiagnosticCategory[];
  fromObservedAt?: string;
  toObservedAt?: string;
  createId: () => string;
  now: string;
  syncWorker: SyncWorkerHandle | null;
  configWorker: ConfigWorkerHandle | null;
  credentialRoot: string;
  recoveryRootEnv?: string;
  appVersion?: string;
}): SupportDiagnosticExportResponse {
  const window = resolveWindow(input);
  const sections: Record<string, unknown> = {};

  if (input.categories.includes("health")) {
    sections.health = buildOperationalStatus({
      database: input.database,
      stallId: input.stallId,
      syncWorker: input.syncWorker,
      configWorker: input.configWorker,
      credentialRoot: input.credentialRoot,
      recoveryRootEnv: input.recoveryRootEnv,
      now: input.now,
    });
  }

  if (input.categories.includes("sync") || input.categories.includes("configuration")) {
    const syncWorkspace = buildWorkspaceStatus({
      database: input.database,
      stallId: input.stallId,
      syncWorker: input.syncWorker,
      configWorker: input.configWorker,
      now: () => input.now,
    });
    if (input.categories.includes("sync")) {
      sections.sync = {
        upload: syncWorkspace.upload,
        pendingBlockedCount: syncWorkspace.pendingBlocked.length,
        pendingBlocked: syncWorkspace.pendingBlocked.slice(0, 20).map((item) => ({
          transactionGroupId: item.transactionGroupId,
          eventType: item.eventType,
          recordedAt: item.recordedAt,
          attemptCount: item.attemptCount,
          errorCode: item.errorCode,
          blocked: item.blocked,
        })),
      };
      // Reuse Phase 34 export builder for allowlisted sync section identity.
      const syncExport = createDiagnosticExport({
        database: input.database,
        stallId: input.stallId,
        staffId: input.staffId,
        deviceId: input.deviceId,
        createId: input.createId,
        now: () => input.now,
        syncWorker: input.syncWorker,
        configWorker: input.configWorker,
        appVersion: input.appVersion,
      });
      sections.syncPhase34ExportId = syncExport.exportId;
    }
    if (input.categories.includes("configuration")) {
      sections.configuration = syncWorkspace.configuration;
    }
  }

  if (input.categories.includes("backup")) {
    const backup = buildBackupWorkspaceStatus({
      database: input.database,
      stallId: input.stallId,
      now: input.now,
    });
    sections.backup = {
      policyConfigured: backup.policyConfigured,
      lastSuccessfulLocalSnapshotAt: backup.lastSuccessfulLocalSnapshotAt,
      lastSuccessfulOffHostCopyAt: backup.lastSuccessfulOffHostCopyAt,
      lastVerifiedCloudUploadAt: backup.lastVerifiedCloudUploadAt,
      lastVerification: backup.lastVerification,
      activeJob: backup.activeJob
        ? {
            jobId: backup.activeJob.jobId,
            state: backup.activeJob.state,
            progressMessage: backup.activeJob.progressMessage,
            errorCode: backup.activeJob.errorCode,
          }
        : null,
      lastFailedJob: backup.lastFailedJob
        ? {
            jobId: backup.lastFailedJob.jobId,
            state: backup.lastFailedJob.state,
            errorCode: backup.lastFailedJob.errorCode,
          }
        : null,
    };
  }

  if (input.categories.includes("recovery")) {
    sections.recovery = {
      note: "Recovery details are summarized without keys or artifact paths.",
      seeOperationalHealth: true,
    };
  }

  if (input.categories.includes("alerts")) {
    sections.alerts = listMonitoringIncidents(input.database, input.stallId, {
      includeResolved: true,
      limit: 50,
    }).map((incident) => ({
      incidentId: incident.id,
      ruleId: incident.ruleId,
      severity: incident.severity,
      state: incident.state,
      reasonCode: incident.reasonCode,
      summary: incident.summary,
      openedAt: incident.openedAt,
      resolvedAt: incident.resolvedAt,
      deliveryState: incident.deliveryState,
    }));
  }

  if (input.categories.includes("printing")) {
    sections.printing = {
      status: "unknown",
      reasonCode: "PRINT_NOT_SAMPLED",
    };
  }

  if (input.categories.includes("bounded_logs")) {
    sections.bounded_logs = {
      note: "Bounded redacted operational markers only; not a financial audit trail.",
      entries: [],
    };
  }

  const bundle = redactSensitiveValue({
    schema: SUPPORT_DIAGNOSTIC_SCHEMA,
    exportedAt: input.now,
    applicationVersion: input.appVersion ?? process.env.POLIVO_APP_VERSION ?? "dev",
    schemaMigrationId: tryGetLatestSchemaMigrationId(input.database),
    collection: window,
    categories: input.categories,
    sections,
    inventory: {
      included: [...SUPPORT_INCLUDED_INVENTORY],
      excluded: [...SUPPORT_DIAGNOSTIC_EXCLUDED],
    },
    sharing: {
      autoUpload: false,
      note: "Saving locally and sharing with support are separate actions.",
    },
  });

  const contentJson = JSON.stringify(bundle, null, 2);
  assertNoFakeSecrets(contentJson, [
    "PRIVATE_KEY_MATERIAL",
    "RECOVERY_PASSPHRASE_SECRET",
    "Bearer sk_live_",
  ]);

  const contentSha256 = sha256HexOfUtf8(contentJson);
  const exportId = input.createId();
  const defaultFileName = `polivo-support-diagnostics-${input.now.replace(/[:.]/g, "-")}.json`;
  const expiresAt = new Date(Date.parse(input.now) + 60 * 60 * 1000).toISOString();

  insertSupportDiagnosticExport(input.database, {
    id: exportId,
    stallId: input.stallId,
    categoriesJson: JSON.stringify(input.categories),
    defaultFileName,
    contentSha256,
    byteLength: Buffer.byteLength(contentJson, "utf8"),
    contentJson,
    fromObservedAt: window.fromObservedAt,
    toObservedAt: window.toObservedAt,
    createdByStaffId: input.staffId,
    createdByDeviceId: input.deviceId,
    createOperationId: input.createId(),
    createdAt: input.now,
    expiresAt,
  });

  appendAuditEvent(input.database, {
    id: input.createId(),
    stallId: input.stallId,
    actorRef: input.staffId,
    deviceRef: input.deviceId,
    action: "support.diagnostic_export_created",
    targetType: "support_diagnostic_export",
    targetId: exportId,
    occurredAt: input.now,
    changeDetailsJson: JSON.stringify({
      contentSha256,
      categories: input.categories,
      byteLength: Buffer.byteLength(contentJson, "utf8"),
    }),
  });

  return supportDiagnosticExportResponseSchema.parse({
    exportId,
    schema: SUPPORT_DIAGNOSTIC_SCHEMA,
    defaultFileName,
    contentType: "application/json",
    contentSha256,
    byteLength: Buffer.byteLength(contentJson, "utf8"),
    categories: input.categories,
    createdAt: input.now,
    expiresAt,
    sharingNote: "Saving locally and sharing with support are separate actions.",
  });
}

export function getSupportDiagnosticExportContent(input: {
  database: LocalDatabase;
  exportId: string;
  stallId: string;
}): SupportDiagnosticExportContentResponse {
  const record = getSupportDiagnosticExportById(input.database, input.exportId);
  if (record.stallId !== input.stallId) {
    throw new Error("Support diagnostic export was not found for this stall.");
  }
  return supportDiagnosticExportContentResponseSchema.parse({
    exportId: record.id,
    defaultFileName: record.defaultFileName,
    contentType: "application/json",
    contentSha256: record.contentSha256,
    byteLength: record.byteLength,
    contentJson: record.contentJson,
    createdAt: record.createdAt,
    expiresAt: record.expiresAt,
  });
}
