import {
  backupCreateRequestSchema,
  backupCreateResponseSchema,
  backupPinRequestSchema,
  backupPolicyPutRequestSchema,
  backupPruneRequestSchema,
  backupPruneResponseSchema,
  backupRetryUploadRequestSchema,
  backupVerifyRequestSchema,
  backupVerifyResponseSchema,
  backupWorkspaceStatusSchema,
  mapZodIssuesToValidationIssues,
} from "@polivo/contracts";
import {
  appendAuditEvent,
  getBackupArtifact,
  getBackupPolicy,
  getStallBinding,
  insertBackupVerification,
  tryGetStallBinding,
  updateBackupArtifact,
  upsertBackupPolicy,
} from "@polivo/db-local";
import type { FastifyInstance, FastifyRequest } from "fastify";

import type { AuthorizedPrincipal } from "../auth/authorization.js";
import type { BackupWorkerHandle } from "../backup/worker.js";
import { pruneEligibleBackups } from "../backup/prune.js";
import { loadOrCreateDevRecoveryKey } from "../backup/recovery-key.js";
import { verifyLocalBackupArtifact } from "../backup/verify.js";
import { buildBackupWorkspaceStatus } from "../backup/workspace.js";
import type { ServiceDependencies } from "../composition.js";
import {
  AppError,
  conflictError,
  forbiddenError,
  notFoundError,
  serviceUnavailableError,
  validationError,
} from "../errors/app-error.js";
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

export function registerBackupRoutes(
  app: FastifyInstance,
  deps: ServiceDependencies,
  backupWorker: BackupWorkerHandle | null,
): void {
  app.get("/backup/workspace", async (request) => {
    const { principal } = requireSessionAuth(deps, request, "backups.view", "/backup/workspace");
    const database = requireDatabase(deps);
    const binding = tryGetStallBinding(database);
    if (!binding) {
      throw notFoundError("Stall binding is not configured.");
    }
    void principal;
    return backupWorkspaceStatusSchema.parse(
      buildBackupWorkspaceStatus({
        database,
        stallId: binding.stallId,
        now: deps.now(),
      }),
    );
  });

  app.post("/backup/create", async (request) => {
    const { requestId, principal } = requireSessionAuth(
      deps,
      request,
      "backups.create",
      "/backup/create",
    );
    if (!backupWorker) {
      throw serviceUnavailableError("Backup worker is not available.");
    }
    const parsed = backupCreateRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid backup create request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    const database = requireDatabase(deps);
    const binding = tryGetStallBinding(database);
    if (!binding) {
      throw notFoundError("Stall binding is not configured.");
    }
    const storedPolicy = getBackupPolicy(database, binding.stallId);
    const allowDevFixture =
      (process.env.POLIVO_BACKUP_ALLOW_DEV_POLICY_FIXTURE ?? "").toLowerCase() === "1" ||
      (process.env.POLIVO_BACKUP_ALLOW_DEV_POLICY_FIXTURE ?? "").toLowerCase() === "true";
    if (!storedPolicy?.configured && !allowDevFixture) {
      // Fail-fast: do not queue a job that the worker will immediately mark POLICY_REQUIRED.
      throw conflictError("Backup policy configuration required.");
    }
    const result = backupWorker.enqueueManualBackup({
      requestId: parsed.data.requestId || requestId,
      includeCloudUpload: parsed.data.includeCloudUpload,
      staffId: principal.actorRef,
      deviceId: principal.deviceRef,
    });
    return backupCreateResponseSchema.parse({
      jobId: result.jobId,
      backupId: result.backupId,
      state: "queued",
      message: result.message,
    });
  });

  app.post("/backup/retry-upload", async (request) => {
    const { requestId, principal } = requireSessionAuth(
      deps,
      request,
      "backups.create",
      "/backup/retry-upload",
    );
    if (!backupWorker) {
      throw serviceUnavailableError("Backup worker is not available.");
    }
    const parsed = backupRetryUploadRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid retry upload request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    const result = backupWorker.retryCloudUpload({
      requestId: parsed.data.requestId || requestId,
      backupId: parsed.data.backupId,
      staffId: principal.actorRef,
      deviceId: principal.deviceRef,
    });
    return { jobId: result.jobId, message: result.message };
  });

  app.post("/backup/verify", async (request) => {
    const { principal } = requireSessionAuth(deps, request, "backups.verify", "/backup/verify");
    const database = requireDatabase(deps);
    const binding = getStallBinding(database);
    const parsed = backupVerifyRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid verify request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    const artifact = getBackupArtifact(database, parsed.data.backupId);
    if (!artifact?.localPath || !artifact.recoveryKeyId) {
      throw notFoundError("Backup artifact not found locally.");
    }
    const recovery = loadOrCreateDevRecoveryKey({
      secureStorage: deps.secureStorage,
      recoveryKeyId: artifact.recoveryKeyId,
      recoveryKeyVersion: artifact.recoveryKeyVersion ?? 1,
    });
    const result = await verifyLocalBackupArtifact({
      artifactPath: artifact.localPath,
      recovery,
      tenantId: binding.tenantId,
      stallId: binding.stallId,
      targetLevel: parsed.data.targetLevel,
      nowMs: () => Date.now(),
    });
    const verificationId = deps.createId();
    insertBackupVerification(database, {
      id: verificationId,
      stallId: binding.stallId,
      backupId: artifact.backupId,
      level: result.level,
      success: result.success,
      message: result.message,
      durationMs: result.durationMs,
      diagnosticJson: result.diagnostic ? JSON.stringify(result.diagnostic) : null,
      createdByStaffId: principal.actorRef,
      createdByDeviceId: principal.deviceRef,
      now: deps.now(),
    });
    if (result.success) {
      updateBackupArtifact(database, {
        backupId: artifact.backupId,
        verificationLevel: result.level,
        now: deps.now(),
      });
    }
    appendAuditEvent(database, {
      id: deps.createId(),
      stallId: binding.stallId,
      tenantId: binding.tenantId,
      actorRef: principal.actorRef,
      deviceRef: principal.deviceRef,
      action: "backup.verification",
      targetType: "backup_artifact",
      targetId: artifact.backupId,
      occurredAt: deps.now(),
      changeDetailsJson: JSON.stringify({
        level: result.level,
        success: result.success,
      }),
    });
    return backupVerifyResponseSchema.parse({
      verificationId,
      backupId: artifact.backupId,
      level: result.level,
      success: result.success,
      message: result.message,
      durationMs: result.durationMs,
    });
  });

  app.put("/backup/policy", async (request) => {
    const { principal } = requireSessionAuth(
      deps,
      request,
      "backups.manage_policy",
      "/backup/policy",
    );
    const database = requireDatabase(deps);
    const binding = getStallBinding(database);
    const parsed = backupPolicyPutRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid policy.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    upsertBackupPolicy(database, {
      stallId: binding.stallId,
      policy: { ...parsed.data.policy, updatedAt: deps.now() },
      updatedByStaffId: principal.actorRef,
    });
    appendAuditEvent(database, {
      id: deps.createId(),
      stallId: binding.stallId,
      tenantId: binding.tenantId,
      actorRef: principal.actorRef,
      deviceRef: principal.deviceRef,
      action: "backup.policy_updated",
      targetType: "backup_policy",
      targetId: parsed.data.policy.policyId,
      occurredAt: deps.now(),
    });
    return { ok: true as const };
  });

  app.post("/backup/pin", async (request) => {
    const { principal } = requireSessionAuth(
      deps,
      request,
      "backups.manage_policy",
      "/backup/pin",
    );
    const database = requireDatabase(deps);
    const binding = getStallBinding(database);
    const parsed = backupPinRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError("Invalid pin request.", mapZodIssuesToValidationIssues(parsed.error.issues));
    }
    const artifact = getBackupArtifact(database, parsed.data.backupId);
    if (!artifact) {
      throw notFoundError("Backup artifact not found.");
    }
    updateBackupArtifact(database, {
      backupId: artifact.backupId,
      pinned: parsed.data.pinned,
      now: deps.now(),
    });
    appendAuditEvent(database, {
      id: deps.createId(),
      stallId: binding.stallId,
      tenantId: binding.tenantId,
      actorRef: principal.actorRef,
      deviceRef: principal.deviceRef,
      action: parsed.data.pinned ? "backup.pinned" : "backup.unpinned",
      targetType: "backup_artifact",
      targetId: artifact.backupId,
      occurredAt: deps.now(),
    });
    return { ok: true as const, pinned: parsed.data.pinned };
  });

  app.post("/backup/prune", async (request) => {
    const { principal } = requireSessionAuth(deps, request, "backups.prune", "/backup/prune");
    const database = requireDatabase(deps);
    const binding = getStallBinding(database);
    const parsed = backupPruneRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid prune request.",
        mapZodIssuesToValidationIssues(parsed.error.issues),
      );
    }
    const status = buildBackupWorkspaceStatus({
      database,
      stallId: binding.stallId,
      now: deps.now(),
    });
    const result = await pruneEligibleBackups({
      database,
      stallId: binding.stallId,
      policy: status.policy,
      dryRun: parsed.data.dryRun,
      maxDeletes: parsed.data.maxDeletes,
      now: deps.now(),
    });
    appendAuditEvent(database, {
      id: deps.createId(),
      stallId: binding.stallId,
      tenantId: binding.tenantId,
      actorRef: principal.actorRef,
      deviceRef: principal.deviceRef,
      action: "backup.prune",
      targetType: "backup_catalog",
      targetId: binding.stallId,
      occurredAt: deps.now(),
      changeDetailsJson: JSON.stringify({
        dryRun: parsed.data.dryRun,
        deletedCount: result.deletedCount,
      }),
    });
    return backupPruneResponseSchema.parse(result);
  });
}
