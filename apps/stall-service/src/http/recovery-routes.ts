import {
  recoveryActivateRequestSchema,
  recoveryAssessRequestSchema,
  recoveryAssessResponseSchema,
  recoveryCancelRequestSchema,
  recoveryConfirmPlanRequestSchema,
  recoveryCutoverRequestSchema,
  recoveryDiagnosticsResponseSchema,
  recoveryJobActionResponseSchema,
  recoveryPrepareRequestSchema,
  recoveryPrepareResponseSchema,
  recoveryStartRequestSchema,
  recoveryStartResponseSchema,
  recoveryWorkspaceStatusSchema,
  mapZodIssuesToValidationIssues,
  RECOVERY_PROTOCOL_VERSION,
} from "@polivo/contracts";
import type { FastifyInstance, FastifyRequest } from "fastify";

import type { AuthorizedPrincipal } from "../auth/authorization.js";
import type { ServiceDependencies } from "../composition.js";
import {
  AppError,
  forbiddenError,
  serviceUnavailableError,
  validationError,
} from "../errors/app-error.js";
import type { RecoveryCloudBoundary } from "../recovery/cloud-boundary.js";
import {
  activateRecovery,
  assessRecoveryJob,
  cancelRecoveryJob,
  confirmRecoveryPlan,
  enterMaintenanceAndCutover,
  getRecoveryRoot,
  getRecoveryWorkspaceStatus,
  prepareRecoveryCandidate,
  startRecoveryJob,
  type RecoveryWorkflowDeps,
} from "../recovery/workflow.js";
import { readActiveRecoveryJournal, readRecoveryJournal } from "../recovery/journal.js";
import { assertBusinessWritesAllowed } from "../recovery/mutation-gate.js";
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
  // Granular recovery.* required; backups.restore alone is the desktop UI gate, not a bypass.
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

function workflowDeps(
  deps: ServiceDependencies,
  options: {
    databasePath: string;
    fetchCloudBoundary?: () => Promise<RecoveryCloudBoundary | null>;
  },
): RecoveryWorkflowDeps {
  const database = requireDatabase(deps);
  return {
    database,
    databasePath: options.databasePath,
    credentialRoot: deps.credentialRoot,
    secureStorage: deps.secureStorage,
    recoveryRootEnv: process.env.POLIVO_RECOVERY_ROOT,
    now: deps.now,
    createId: deps.createId,
    syncWorker: deps.syncWorker,
    configWorker: deps.configWorker,
    backupWorker: deps.backupWorker,
    fetchCloudBoundary: options.fetchCloudBoundary,
    pauseSideEffects: async () => {
      await deps.syncWorker?.stop();
      await deps.configWorker?.stop();
      await deps.backupWorker?.stop();
    },
    resumeSideEffects: async () => {
      deps.syncWorker?.start();
      deps.configWorker?.start();
      deps.backupWorker?.start();
    },
  };
}

export function registerRecoveryRoutes(
  app: FastifyInstance,
  deps: ServiceDependencies,
  options: {
    databasePath: string;
    fetchCloudBoundary?: () => Promise<RecoveryCloudBoundary | null>;
  },
): void {
  const depsForWorkflow = () => workflowDeps(deps, options);

  app.get("/recovery/workspace", async (request) => {
    requireSessionAuth(deps, request, "recovery.inspect", "/recovery/workspace");
    const status = getRecoveryWorkspaceStatus(depsForWorkflow());
    return recoveryWorkspaceStatusSchema.parse(status);
  });

  app.post("/recovery/start", async (request) => {
    const { principal } = requireSessionAuth(
      deps,
      request,
      "recovery.prepare",
      "/recovery/start",
    );
    const parsed = recoveryStartRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid recovery start request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    const job = await startRecoveryJob(depsForWorkflow(), {
      scenario: parsed.data.scenario,
      backupId: parsed.data.backupId,
      artifactSource: parsed.data.artifactSource,
      staffId: principal.actorRef,
      deviceId: principal.deviceRef,
    });
    return recoveryStartResponseSchema.parse({
      protocolVersion: RECOVERY_PROTOCOL_VERSION,
      job,
    });
  });

  app.post("/recovery/prepare", async (request) => {
    requireSessionAuth(deps, request, "recovery.prepare", "/recovery/prepare");
    const parsed = recoveryPrepareRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid recovery prepare request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    const result = await prepareRecoveryCandidate(
      depsForWorkflow(),
      parsed.data.recoveryJobId,
    );
    return recoveryPrepareResponseSchema.parse({
      protocolVersion: RECOVERY_PROTOCOL_VERSION,
      job: result.job,
      candidateSchemaVersion: result.candidateSchemaVersion,
      message: result.message,
    });
  });

  app.post("/recovery/assess", async (request) => {
    requireSessionAuth(deps, request, "recovery.inspect", "/recovery/assess");
    const parsed = recoveryAssessRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid recovery assess request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    const result = await assessRecoveryJob(
      depsForWorkflow(),
      parsed.data.recoveryJobId,
    );
    return recoveryAssessResponseSchema.parse({
      protocolVersion: RECOVERY_PROTOCOL_VERSION,
      job: result.job,
      assessment: result.assessment,
    });
  });

  app.post("/recovery/confirm-plan", async (request) => {
    requireSessionAuth(
      deps,
      request,
      "recovery.authorize_restore",
      "/recovery/confirm-plan",
    );
    const parsed = recoveryConfirmPlanRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid confirm-plan request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    const job = await confirmRecoveryPlan(depsForWorkflow(), parsed.data);
    return recoveryJobActionResponseSchema.parse({
      protocolVersion: RECOVERY_PROTOCOL_VERSION,
      job,
      assessment: null,
      message: "Recovery plan confirmed.",
    });
  });

  app.post("/recovery/cutover", async (request) => {
    requireSessionAuth(deps, request, "recovery.cutover", "/recovery/cutover");
    const parsed = recoveryCutoverRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid cutover request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    // Replacement scenarios also require authorize_replace — checked via journal scenario in workflow.
    const root = getRecoveryRoot(depsForWorkflow());
    const journal = readRecoveryJournal(root, parsed.data.recoveryJobId);
    if (
      journal &&
      (journal.scenario === "replacement_old_host_accessible" ||
        journal.scenario === "replacement_old_host_unavailable")
    ) {
      requireSessionAuth(deps, request, "recovery.authorize_replace", "/recovery/cutover");
    }
    const job = await enterMaintenanceAndCutover(
      depsForWorkflow(),
      parsed.data,
    );
    return recoveryJobActionResponseSchema.parse({
      protocolVersion: RECOVERY_PROTOCOL_VERSION,
      job,
      assessment: null,
      message:
        "Cutover installed the candidate. Complete access refresh and activation. Irreversible for prior DB without a new recovery.",
    });
  });

  app.post("/recovery/activate", async (request) => {
    requireSessionAuth(deps, request, "recovery.cutover", "/recovery/activate");
    const parsed = recoveryActivateRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid activate request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    const job = await activateRecovery(
      depsForWorkflow(),
      parsed.data.recoveryJobId,
    );
    return recoveryJobActionResponseSchema.parse({
      protocolVersion: RECOVERY_PROTOCOL_VERSION,
      job,
      assessment: null,
      message: job.billingBlockedForNumbering
        ? "Activated in restricted mode. Billing remains blocked until numbering recovery is proven."
        : "Recovery activated. Fresh staff sign-in required.",
    });
  });

  app.post("/recovery/cancel", async (request) => {
    requireSessionAuth(deps, request, "recovery.cancel", "/recovery/cancel");
    const parsed = recoveryCancelRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid cancel request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    const job = cancelRecoveryJob(depsForWorkflow(), parsed.data);
    return recoveryJobActionResponseSchema.parse({
      protocolVersion: RECOVERY_PROTOCOL_VERSION,
      job,
      assessment: null,
      message: "Recovery cancelled.",
    });
  });

  app.get("/recovery/diagnostics", async (request) => {
    requireSessionAuth(deps, request, "recovery.view_diagnostics", "/recovery/diagnostics");
    const root = getRecoveryRoot(depsForWorkflow());
    const active = readActiveRecoveryJournal(root);
    return recoveryDiagnosticsResponseSchema.parse({
      protocolVersion: RECOVERY_PROTOCOL_VERSION,
      job: active
        ? {
            recoveryJobId: active.recoveryJobId,
            scenario: active.scenario,
            state: active.state,
            backupId: active.backupId,
            tenantId: active.tenantId,
            stallId: active.stallId,
            destinationHostDeviceId: active.destinationHostDeviceId,
            expectedAuthorityRevision: active.expectedAuthorityRevision,
            planFingerprint: active.planFingerprint,
            failureStage: active.failureStage,
            errorCode: active.errorCode,
            errorMessage: active.errorMessage,
            allowedNextActions: active.allowedNextActions,
            oldHostIsolationAttested: active.oldHostIsolationAttested,
            maintenanceActive: active.maintenanceActive,
            billingBlockedForNumbering: active.billingBlockedForNumbering,
            createdAt: active.createdAt,
            updatedAt: active.updatedAt,
          }
        : null,
      assessment: active?.assessment ?? null,
      redactedJournal: {
        state: active?.state ?? null,
        scenario: active?.scenario ?? null,
        backupId: active?.backupId ?? null,
        maintenanceActive: active?.maintenanceActive ?? false,
        // Never include recovery keys or passphrases.
        recoveryKeyMaterialPresent: false,
      },
    });
  });

  // Internal helper route for command-runner prechecks (also used by tests).
  app.get("/recovery/mutation-gate", async (request) => {
    requireSessionAuth(deps, request, "recovery.inspect", "/recovery/mutation-gate");
    const root = getRecoveryRoot(depsForWorkflow());
    try {
      assertBusinessWritesAllowed(root);
      return { allowed: true };
    } catch (error) {
      return {
        allowed: false,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  });
}
