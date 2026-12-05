import {
  mapZodIssuesToValidationIssues,
  monitoringAcknowledgeAlertRequestSchema,
  monitoringAcknowledgeAlertResponseSchema,
  monitoringAlertIncidentSchema,
  monitoringAlertListResponseSchema,
  monitoringOperationalStatusSchema,
  supportDiagnosticExportRequestSchema,
  supportDiagnosticPreviewRequestSchema,
} from "@polivo/contracts";
import {
  acknowledgeMonitoringIncident,
  appendAuditEvent,
  getStallBinding,
  listMonitoringIncidents,
  tryGetStallBinding,
} from "@polivo/db-local";
import type { FastifyInstance, FastifyRequest } from "fastify";

import type { AuthorizedPrincipal } from "../auth/authorization.js";
import type { ServiceDependencies } from "../composition.js";
import {
  AppError,
  forbiddenError,
  notFoundError,
  serviceUnavailableError,
  validationError,
} from "../errors/app-error.js";
import type { ConfigWorkerHandle } from "../config-sync/worker.js";
import type { SyncWorkerHandle } from "../sync/worker.js";
import { buildOperationalStatus } from "../monitoring/observations.js";
import { buildReadinessResponse } from "../monitoring/readiness.js";
import {
  createSupportDiagnosticBundle,
  getSupportDiagnosticExportContent,
  previewSupportDiagnosticBundle,
} from "../monitoring/support-bundle.js";
import { readRequestAuthMaterial } from "./auth-headers.js";
import { resolveRequestId } from "./request-id.js";

type AuthArgs = {
  requestId: string;
  deviceProof: import("../auth/device-proof.js").DeviceProof;
  sessionSecret: string;
  method: string;
  path: string;
};

function readAuth(request: FastifyRequest) {
  const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
  if (authMaterial instanceof AppError) {
    throw authMaterial;
  }
  return authMaterial;
}

function authorizeCapability(
  deps: ServiceDependencies,
  capability: string,
  args: AuthArgs,
): AuthorizedPrincipal {
  const auth = deps.authorization.authorize({
    requiredCapability: capability,
    requestId: args.requestId,
    deviceProof: args.deviceProof,
    sessionSecret: args.sessionSecret,
    method: args.method,
    path: args.path,
    touchActivity: false,
  });
  if (auth instanceof AppError) {
    throw auth;
  }
  if (!auth.capabilities.has(capability)) {
    throw forbiddenError(`Missing capability: ${capability}`);
  }
  return auth;
}

function requireSessionAuth(
  deps: ServiceDependencies,
  request: FastifyRequest,
  capability: string,
  path: string,
): { requestId: string; principal: AuthorizedPrincipal } {
  const requestId = resolveRequestId(request);
  const authMaterial = readAuth(request);
  if (!authMaterial.sessionSecret) {
    throw forbiddenError("Staff session is required.");
  }
  const principal = authorizeCapability(deps, capability, {
    requestId,
    deviceProof: authMaterial.deviceProof,
    sessionSecret: authMaterial.sessionSecret,
    method: request.method,
    path,
  });
  return { requestId, principal };
}

function requireDatabase(deps: ServiceDependencies) {
  if (!deps.database) {
    throw serviceUnavailableError("Local database is not available.");
  }
  return deps.database;
}

export function registerMonitoringRoutes(
  app: FastifyInstance,
  deps: ServiceDependencies,
  workers: {
    syncWorker: SyncWorkerHandle | null;
    configWorker: ConfigWorkerHandle | null;
  },
): void {
  app.get("/ready", async () => {
    return buildReadinessResponse({
      database: deps.database,
      credentialRoot: deps.credentialRoot,
      recoveryRootEnv: process.env.POLIVO_RECOVERY_ROOT,
      now: deps.now(),
    });
  });

  app.get("/monitoring/status", async (request) => {
    requireSessionAuth(deps, request, "monitoring.view", "/monitoring/status");
    const database = requireDatabase(deps);
    const binding = tryGetStallBinding(database);
    if (!binding) {
      throw serviceUnavailableError("Stall binding is not available.");
    }
    return monitoringOperationalStatusSchema.parse(
      buildOperationalStatus({
        database,
        stallId: binding.stallId,
        syncWorker: workers.syncWorker,
        configWorker: workers.configWorker,
        credentialRoot: deps.credentialRoot,
        recoveryRootEnv: process.env.POLIVO_RECOVERY_ROOT,
        now: deps.now(),
      }),
    );
  });

  app.get("/monitoring/alerts", async (request) => {
    requireSessionAuth(deps, request, "monitoring.view", "/monitoring/alerts");
    const database = requireDatabase(deps);
    const binding = getStallBinding(database);
    const includeResolved =
      typeof request.query === "object" &&
      request.query !== null &&
      "includeResolved" in request.query &&
      String((request.query as { includeResolved?: string }).includeResolved) === "true";
    const incidents = listMonitoringIncidents(database, binding.stallId, {
      includeResolved,
      limit: 100,
    }).map((row) =>
      monitoringAlertIncidentSchema.parse({
        incidentId: row.id,
        ruleId: row.ruleId,
        dedupeKey: row.dedupeKey,
        severity: row.severity,
        state: row.state,
        summary: row.summary,
        reasonCode: row.reasonCode,
        runbookId: row.runbookId,
        openedAt: row.openedAt,
        acknowledgedAt: row.acknowledgedAt,
        resolvedAt: row.resolvedAt,
        lastEvaluatedAt: row.lastEvaluatedAt,
        deliveryState: row.deliveryState,
        deliveryMessage: row.deliveryMessage,
        safeNextAction: row.safeNextAction,
      }),
    );
    return monitoringAlertListResponseSchema.parse({
      observedAt: deps.now(),
      externalDeliveryConfigured: false,
      externalDeliveryMessage: "External delivery not configured.",
      incidents,
    });
  });

  app.post("/monitoring/alerts/acknowledge", async (request) => {
    const { principal } = requireSessionAuth(
      deps,
      request,
      "monitoring.acknowledge",
      "/monitoring/alerts/acknowledge",
    );
    const database = requireDatabase(deps);
    const binding = getStallBinding(database);
    const parsed = monitoringAcknowledgeAlertRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid acknowledge request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    let incident;
    try {
      incident = acknowledgeMonitoringIncident(database, parsed.data.incidentId, deps.now());
    } catch {
      throw notFoundError("Alert incident was not found.");
    }
    if (incident.stallId !== binding.stallId) {
      throw notFoundError("Alert incident was not found.");
    }
    appendAuditEvent(database, {
      id: deps.createId(),
      stallId: binding.stallId,
      actorRef: principal.actorRef,
      deviceRef: principal.deviceRef,
      action: "monitoring.alert_acknowledged",
      targetType: "monitoring_alert_incident",
      targetId: incident.id,
      occurredAt: deps.now(),
      changeDetailsJson: JSON.stringify({
        ruleId: incident.ruleId,
        state: incident.state,
      }),
    });
    return monitoringAcknowledgeAlertResponseSchema.parse({
      incident: monitoringAlertIncidentSchema.parse({
        incidentId: incident.id,
        ruleId: incident.ruleId,
        dedupeKey: incident.dedupeKey,
        severity: incident.severity,
        state: incident.state,
        summary: incident.summary,
        reasonCode: incident.reasonCode,
        runbookId: incident.runbookId,
        openedAt: incident.openedAt,
        acknowledgedAt: incident.acknowledgedAt,
        resolvedAt: incident.resolvedAt,
        lastEvaluatedAt: incident.lastEvaluatedAt,
        deliveryState: incident.deliveryState,
        deliveryMessage: incident.deliveryMessage,
        safeNextAction: incident.safeNextAction,
      }),
    });
  });

  app.post("/monitoring/diagnostics/preview", async (request) => {
    requireSessionAuth(
      deps,
      request,
      "support.export_diagnostics",
      "/monitoring/diagnostics/preview",
    );
    const parsed = supportDiagnosticPreviewRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid diagnostic preview request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    return previewSupportDiagnosticBundle({
      categories: parsed.data.categories,
      fromObservedAt: parsed.data.fromObservedAt,
      toObservedAt: parsed.data.toObservedAt,
      now: deps.now(),
    });
  });

  app.post("/monitoring/diagnostics/export", async (request) => {
    const { principal } = requireSessionAuth(
      deps,
      request,
      "support.export_diagnostics",
      "/monitoring/diagnostics/export",
    );
    const database = requireDatabase(deps);
    const binding = getStallBinding(database);
    const parsed = supportDiagnosticExportRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid diagnostic export request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    return createSupportDiagnosticBundle({
      database,
      stallId: binding.stallId,
      staffId: principal.actorRef,
      deviceId: principal.deviceRef,
      categories: parsed.data.categories,
      fromObservedAt: parsed.data.fromObservedAt,
      toObservedAt: parsed.data.toObservedAt,
      createId: deps.createId,
      now: deps.now(),
      syncWorker: workers.syncWorker,
      configWorker: workers.configWorker,
      credentialRoot: deps.credentialRoot,
      recoveryRootEnv: process.env.POLIVO_RECOVERY_ROOT,
    });
  });

  app.get("/monitoring/diagnostics/exports/:exportId", async (request) => {
    const { principal } = requireSessionAuth(
      deps,
      request,
      "support.export_diagnostics",
      "/monitoring/diagnostics/exports/:exportId",
    );
    const database = requireDatabase(deps);
    const binding = getStallBinding(database);
    const exportId =
      typeof request.params === "object" &&
      request.params !== null &&
      "exportId" in request.params
        ? String((request.params as { exportId: string }).exportId)
        : "";
    if (!exportId) {
      throw validationError("Export id is required.", [
        { path: "exportId", code: "required", message: "Export id is required." },
      ]);
    }
    try {
      return getSupportDiagnosticExportContent({
        database,
        exportId,
        stallId: binding.stallId,
      });
    } catch {
      throw notFoundError("Support diagnostic export was not found.");
    } finally {
      void principal;
    }
  });
}
