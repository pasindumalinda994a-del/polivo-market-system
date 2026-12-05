import { dirname, join } from "node:path";

import {
  DEVELOPMENT_BACKUP_POLICY_FIXTURE,
  backupPolicySchema,
  type BackupPolicy,
} from "@polivo/contracts";
import {
  acquireBackupJobLock,
  appendAuditEvent,
  getActiveBackupJob,
  getBackupArtifact,
  getBackupJob,
  getBackupPolicy,
  tryGetStallBinding,
  findBackupJobByIdempotency,
  insertBackupArtifact,
  insertBackupJob,
  listBackupDestinations,
  reclaimStuckCloudUploadJobs,
  releaseBackupJobLock,
  updateBackupArtifact,
  updateBackupDestinationResult,
  updateBackupJob,
  upsertBackupDestination,
  upsertBackupScheduleState,
  getBackupScheduleState,
  type LocalDatabase,
} from "@polivo/db-local";

import type { SecureStorageAdapter } from "../security/secure-storage.js";
import {
  CloudUploadError,
  requireCloudUploadUrls,
  uploadLocalBackupToCloud,
} from "./cloud-upload.js";
import { copyArtifactToOffHost, createAndPublishLocalBackup } from "./publish.js";
import { loadOrCreateDevRecoveryKey } from "./recovery-key.js";

const LOCK_TTL_MS = 30 * 60 * 1000;
const POLL_INTERVAL_MS = 15_000;

export type BackupWorkerOptions = {
  database: LocalDatabase;
  secureStorage: SecureStorageAdapter;
  backupRoot: string;
  stagingRoot: string;
  /** @deprecated Prefer cloudUploadAuthorizeUrl */
  cloudUploadUrl?: string | null;
  cloudUploadAuthorizeUrl?: string | null;
  cloudUploadFinalizeUrl?: string | null;
  now: () => string;
  createId: () => string;
  pollIntervalMs?: number;
  enabled?: boolean;
  /** When true, tests may use the labeled development policy fixture if none stored. */
  allowDevelopmentPolicyFixture?: boolean;
};

export type BackupWorkerHandle = {
  start: () => void;
  stop: () => Promise<void>;
  wake: () => void;
  enqueueManualBackup: (input: {
    requestId: string;
    includeCloudUpload: boolean;
    staffId: string;
    deviceId: string;
  }) => { jobId: string; backupId: string; message: string };
  retryCloudUpload: (input: {
    requestId: string;
    backupId: string;
    staffId: string;
    deviceId: string;
  }) => { jobId: string; message: string };
};

function resolvePolicy(
  database: LocalDatabase,
  stallId: string,
  allowFixture: boolean,
  now: string,
): BackupPolicy | null {
  const stored = getBackupPolicy(database, stallId);
  if (stored?.configured) {
    return backupPolicySchema.parse(stored.policy);
  }
  if (allowFixture) {
    return { ...DEVELOPMENT_BACKUP_POLICY_FIXTURE, updatedAt: now };
  }
  return null;
}

export function createBackupWorker(options: BackupWorkerOptions): BackupWorkerHandle {
  const pollIntervalMs = options.pollIntervalMs ?? POLL_INTERVAL_MS;
  const authorizeUrl =
    options.cloudUploadAuthorizeUrl ?? options.cloudUploadUrl ?? null;
  const finalizeUrl = options.cloudUploadFinalizeUrl ?? null;
  let started = false;
  let stopping = false;
  let busy = false;
  let wakePending = false;
  let timer: NodeJS.Timeout | null = null;

  async function uploadArtifactToCloud(input: {
    jobId: string;
    backupId: string;
    stallId: string;
    tenantId: string;
    staffId: string | null;
    deviceId: string | null;
  }): Promise<void> {
    const urls = requireCloudUploadUrls({
      authorizeUrl,
      finalizeUrl,
    });
    const artifact = getBackupArtifact(options.database, input.backupId);
    if (
      !artifact?.localPath ||
      !artifact.ciphertextSha256 ||
      artifact.ciphertextByteLength == null ||
      !artifact.externalHeaderJson ||
      !artifact.recoveryKeyId
    ) {
      throw new CloudUploadError(
        "BACKUP_ARTIFACT_INCOMPLETE",
        "Local backup artifact is incomplete; cannot upload to cloud.",
      );
    }

    updateBackupJob(options.database, {
      id: input.jobId,
      state: "uploading",
      backupId: input.backupId,
      progressMessage: "Uploading to cloud.",
      now: options.now(),
    });
    updateBackupArtifact(options.database, {
      backupId: input.backupId,
      cloudUploadState: "uploading",
      now: options.now(),
    });

    const result = await uploadLocalBackupToCloud({
      authorizeUrl: urls.authorizeUrl,
      finalizeUrl: urls.finalizeUrl,
      database: options.database,
      secureStorage: options.secureStorage,
      tenantId: input.tenantId,
      stallId: input.stallId,
      backupId: input.backupId,
      localPath: artifact.localPath,
      ciphertextSha256: artifact.ciphertextSha256,
      ciphertextByteLength: artifact.ciphertextByteLength,
      externalHeaderJson: artifact.externalHeaderJson,
      recoveryKeyId: artifact.recoveryKeyId,
      createId: options.createId,
      now: options.now,
    });

    updateBackupArtifact(options.database, {
      backupId: input.backupId,
      cloudUploadState: "verified",
      cloudObjectPath: result.objectPath,
      cloudReceiptId: result.receiptId,
      cloudVerifiedAt: result.verifiedAt,
      verificationLevel: "cloud_object_verified",
      now: options.now(),
    });
    updateBackupJob(options.database, {
      id: input.jobId,
      state: "cloud_object_verified",
      progressMessage: "Cloud object verified.",
      completedAt: options.now(),
      errorCode: null,
      errorMessage: null,
      now: options.now(),
    });
    appendAuditEvent(options.database, {
      id: options.createId(),
      stallId: input.stallId,
      tenantId: input.tenantId,
      actorRef: input.staffId,
      deviceRef: input.deviceId,
      action: "backup.cloud_object_verified",
      targetType: "backup_artifact",
      targetId: input.backupId,
      occurredAt: options.now(),
      correlationRef: input.jobId,
      changeDetailsJson: JSON.stringify({
        receiptId: result.receiptId,
        objectPath: result.objectPath,
      }),
    });
  }

  async function runJob(jobId: string): Promise<void> {
    const job = getBackupJob(options.database, jobId);
    if (!job || job.state === "cancelled") {
      return;
    }

    const binding = tryGetStallBinding(options.database);
    if (!binding) {
      updateBackupJob(options.database, {
        id: jobId,
        state: "failed",
        errorCode: "STALL_NOT_BOUND",
        errorMessage: "Stall binding is required for backups.",
        completedAt: options.now(),
        now: options.now(),
      });
      return;
    }

    const policy = resolvePolicy(
      options.database,
      binding.stallId,
      Boolean(options.allowDevelopmentPolicyFixture),
      options.now(),
    );
    if (!policy || !policy.configured) {
      updateBackupJob(options.database, {
        id: jobId,
        state: "failed",
        errorCode: "POLICY_REQUIRED",
        errorMessage: "Backup policy configuration required.",
        completedAt: options.now(),
        now: options.now(),
      });
      return;
    }

    const now = options.now();
    const expiresAt = new Date(Date.parse(now) + LOCK_TTL_MS).toISOString();
    const locked = acquireBackupJobLock(options.database, {
      stallId: binding.stallId,
      jobId,
      now,
      expiresAt,
    });
    if (!locked) {
      return;
    }

    const backupId = job.backupId ?? options.createId();
    try {
      if (job.triggerKind === "retry_upload") {
        try {
          await uploadArtifactToCloud({
            jobId,
            backupId,
            stallId: binding.stallId,
            tenantId: binding.tenantId,
            staffId: job.createdByStaffId,
            deviceId: job.createdByDeviceId,
          });
        } catch (error) {
          const code =
            error instanceof CloudUploadError ? error.code : "CLOUD_UPLOAD_FAILED";
          const message = error instanceof Error ? error.message : String(error);
          updateBackupJob(options.database, {
            id: jobId,
            state: "failed",
            backupId,
            errorCode: code,
            errorMessage: message,
            completedAt: options.now(),
            now: options.now(),
          });
          updateBackupArtifact(options.database, {
            backupId,
            cloudUploadState: "failed",
            now: options.now(),
          });
          appendAuditEvent(options.database, {
            id: options.createId(),
            stallId: binding.stallId,
            tenantId: binding.tenantId,
            actorRef: job.createdByStaffId,
            deviceRef: job.createdByDeviceId,
            action: "backup.cloud_upload_failed",
            targetType: "backup_job",
            targetId: jobId,
            occurredAt: options.now(),
            correlationRef: jobId,
            changeDetailsJson: JSON.stringify({ errorCode: code }),
          });
        }
        return;
      }

      updateBackupJob(options.database, {
        id: jobId,
        state: "snapshotting",
        backupId,
        progressMessage: "Snapshotting.",
        now: options.now(),
      });

      insertBackupArtifact(options.database, {
        backupId,
        stallId: binding.stallId,
        tenantId: binding.tenantId,
        jobId,
        formatVersion: "polivo-backup-v1",
        localState: "snapshotting",
        now: options.now(),
      });

      const recoveryKeyId = policy.recoveryKeyId ?? "local-dev-recovery-key";
      const recovery = loadOrCreateDevRecoveryKey({
        secureStorage: options.secureStorage,
        recoveryKeyId,
      });

      // Ensure local destination row exists.
      const destinations = listBackupDestinations(options.database, binding.stallId);
      let localDest = destinations.find((d) => d.kind === "local");
      if (!localDest) {
        const id = options.createId();
        upsertBackupDestination(options.database, {
          id,
          stallId: binding.stallId,
          kind: "local",
          label: "Local encrypted backups",
          rootPath: options.backupRoot,
          enabled: true,
          available: true,
          now: options.now(),
        });
        localDest = listBackupDestinations(options.database, binding.stallId).find(
          (d) => d.id === id,
        )!;
      }

      updateBackupJob(options.database, {
        id: jobId,
        state: "validating",
        progressMessage: "Validating snapshot.",
        now: options.now(),
      });
      updateBackupJob(options.database, {
        id: jobId,
        state: "encrypting",
        progressMessage: "Encrypting.",
        now: options.now(),
      });

      const published = await createAndPublishLocalBackup({
        live: options.database,
        backupId,
        tenantId: binding.tenantId,
        stallId: binding.stallId,
        destinationRoot: localDest.rootPath ?? options.backupRoot,
        stagingRoot: options.stagingRoot,
        recovery,
        applicationVersion: null,
        now: options.now,
        onProgress: (message) => {
          updateBackupJob(options.database, {
            id: jobId,
            progressMessage: message,
            now: options.now(),
          });
        },
      });

      updateBackupArtifact(options.database, {
        backupId,
        localState: "local_artifact_ready",
        localPath: published.localPath,
        ciphertextSha256: published.ciphertextSha256,
        ciphertextByteLength: published.ciphertextByteLength,
        externalHeaderJson: published.externalHeaderJson,
        recoveryKeyId: recovery.recoveryKeyId,
        recoveryKeyVersion: recovery.recoveryKeyVersion,
        outboxMaxSequence: published.manifest.outboxMaxSequence,
        syncCommittedCursor: published.manifest.syncCommittedCursor,
        configAccessRevision: published.manifest.configAccessRevision,
        snapshotStartedAt: published.snapshotStartedAt,
        snapshotCompletedAt: published.snapshotCompletedAt,
        cloudUploadState: job.includeCloudUpload ? "pending" : "not_requested",
        verificationLevel: "local_artifact_checked",
        now: options.now(),
      });

      updateBackupDestinationResult(options.database, {
        id: localDest.id,
        available: true,
        lastSuccessAt: options.now(),
        lastErrorCode: null,
        lastErrorMessage: null,
        storageUsageBytes: published.ciphertextByteLength,
        now: options.now(),
      });

      // Optional off-host copy — failures do not invalidate local artifact.
      const offHost = listBackupDestinations(options.database, binding.stallId).find(
        (d) => d.kind === "off_host" && d.enabled && d.rootPath,
      );
      if (offHost?.rootPath) {
        try {
          await copyArtifactToOffHost({
            localArtifactPath: published.localPath,
            offHostRoot: offHost.rootPath,
            backupId,
            liveDatabasePath: options.database.path,
          });
          updateBackupDestinationResult(options.database, {
            id: offHost.id,
            available: true,
            lastSuccessAt: options.now(),
            lastErrorCode: null,
            lastErrorMessage: null,
            storageUsageBytes: null,
            now: options.now(),
          });
        } catch (error) {
          updateBackupDestinationResult(options.database, {
            id: offHost.id,
            available: false,
            lastSuccessAt: null,
            lastErrorCode: "OFF_HOST_COPY_FAILED",
            lastErrorMessage: error instanceof Error ? error.message : String(error),
            storageUsageBytes: null,
            now: options.now(),
          });
        }
      }

      updateBackupJob(options.database, {
        id: jobId,
        state: "local_artifact_ready",
        progressMessage: "Local backup created.",
        completedAt: job.includeCloudUpload ? null : options.now(),
        now: options.now(),
      });

      appendAuditEvent(options.database, {
        id: options.createId(),
        stallId: binding.stallId,
        tenantId: binding.tenantId,
        actorRef: job.createdByStaffId,
        deviceRef: job.createdByDeviceId,
        action: "backup.local_artifact_ready",
        targetType: "backup_artifact",
        targetId: backupId,
        occurredAt: options.now(),
        correlationRef: jobId,
        changeDetailsJson: JSON.stringify({
          ciphertextSha256: published.ciphertextSha256,
          includeCloudUpload: job.includeCloudUpload,
        }),
      });

      if (job.includeCloudUpload) {
        try {
          await uploadArtifactToCloud({
            jobId,
            backupId,
            stallId: binding.stallId,
            tenantId: binding.tenantId,
            staffId: job.createdByStaffId,
            deviceId: job.createdByDeviceId,
          });
        } catch (error) {
          const code =
            error instanceof CloudUploadError ? error.code : "CLOUD_UPLOAD_FAILED";
          const message = error instanceof Error ? error.message : String(error);
          // Local artifact remains valid; cloud failure is recorded separately.
          updateBackupJob(options.database, {
            id: jobId,
            state: "failed",
            errorCode: code,
            errorMessage: message,
            completedAt: options.now(),
            now: options.now(),
          });
          updateBackupArtifact(options.database, {
            backupId,
            cloudUploadState: "failed",
            now: options.now(),
          });
        }
      }
    } catch (error) {
      updateBackupJob(options.database, {
        id: jobId,
        state: "failed",
        errorCode: "BACKUP_FAILED",
        errorMessage: error instanceof Error ? error.message : String(error),
        completedAt: options.now(),
        now: options.now(),
      });
      const artifact = getBackupArtifact(options.database, backupId);
      if (artifact) {
        updateBackupArtifact(options.database, {
          backupId,
          localState: "failed",
          now: options.now(),
        });
      }
      appendAuditEvent(options.database, {
        id: options.createId(),
        stallId: binding.stallId,
        tenantId: binding.tenantId,
        actorRef: job.createdByStaffId,
        deviceRef: job.createdByDeviceId,
        action: "backup.failed",
        targetType: "backup_job",
        targetId: jobId,
        occurredAt: options.now(),
        correlationRef: jobId,
        changeDetailsJson: JSON.stringify({
          errorCode: "BACKUP_FAILED",
        }),
      });
    } finally {
      releaseBackupJobLock(options.database, { stallId: binding.stallId, jobId });
    }
  }

  async function pump(): Promise<void> {
    if (busy || stopping) {
      return;
    }
    busy = true;
    try {
      const binding = tryGetStallBinding(options.database);
      if (binding) {
        reclaimStuckCloudUploadJobs(options.database, {
          stallId: binding.stallId,
          now: options.now(),
        });
      }
      if (!binding) {
        return;
      }

      const policy = resolvePolicy(
        options.database,
        binding.stallId,
        Boolean(options.allowDevelopmentPolicyFixture),
        options.now(),
      );

      // Schedule catch-up: coalesce missed windows into one job.
      if (policy?.configured && policy.enabled && policy.automaticCadenceMinutes) {
        const schedule = getBackupScheduleState(options.database, binding.stallId);
        const nowMs = Date.parse(options.now());
        const cadenceMs = policy.automaticCadenceMinutes * 60 * 1000;
        const due =
          !schedule?.nextEligibleAt || Date.parse(schedule.nextEligibleAt) <= nowMs;
        const active = getActiveBackupJob(options.database, binding.stallId);
        if (due && !active) {
          const jobId = options.createId();
          const backupId = options.createId();
          insertBackupJob(options.database, {
            id: jobId,
            stallId: binding.stallId,
            backupId,
            state: "queued",
            triggerKind: "schedule",
            includeCloudUpload: policy.destinationsEnabled.includes("cloud"),
            progressMessage: "Queued.",
            idempotencyKey: `schedule:${schedule?.nextEligibleAt ?? "boot"}:${Math.floor(nowMs / cadenceMs)}`,
            createdByStaffId: null,
            createdByDeviceId: null,
            now: options.now(),
          });
          upsertBackupScheduleState(options.database, {
            stallId: binding.stallId,
            lastScheduledAt: options.now(),
            lastAttemptAt: options.now(),
            nextEligibleAt: new Date(nowMs + cadenceMs).toISOString(),
            coalesceCount: (schedule?.coalesceCount ?? 0) + 1,
            now: options.now(),
          });
          await runJob(jobId);
        }
      }

      const active = getActiveBackupJob(options.database, binding.stallId);
      if (active && active.state === "queued") {
        await runJob(active.id);
      }
    } finally {
      busy = false;
      if (wakePending) {
        wakePending = false;
        void pump();
      }
    }
  }

  return {
    start() {
      if (started || options.enabled === false) {
        return;
      }
      started = true;
      timer = setInterval(() => {
        void pump();
      }, pollIntervalMs);
      void pump();
    },
    async stop() {
      stopping = true;
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      started = false;
    },
    wake() {
      if (busy) {
        wakePending = true;
        return;
      }
      void pump();
    },
    enqueueManualBackup(input) {
      const binding = tryGetStallBinding(options.database);
      if (!binding) {
        throw new Error("Stall binding is required.");
      }
      const prior = findBackupJobByIdempotency(
        options.database,
        binding.stallId,
        input.requestId,
      );
      if (prior) {
        return {
          jobId: prior.id,
          backupId: prior.backupId ?? prior.id,
          message: "Backup already queued.",
        };
      }
      const jobId = options.createId();
      const backupId = options.createId();
      insertBackupJob(options.database, {
        id: jobId,
        stallId: binding.stallId,
        backupId,
        state: "queued",
        triggerKind: "manual",
        includeCloudUpload: input.includeCloudUpload,
        progressMessage: "Queued.",
        idempotencyKey: input.requestId,
        createdByStaffId: input.staffId,
        createdByDeviceId: input.deviceId,
        now: options.now(),
      });
      appendAuditEvent(options.database, {
        id: options.createId(),
        stallId: binding.stallId,
        tenantId: binding.tenantId,
        actorRef: input.staffId,
        deviceRef: input.deviceId,
        action: "backup.manual_requested",
        targetType: "backup_job",
        targetId: jobId,
        occurredAt: options.now(),
        correlationRef: input.requestId,
      });
      void pump();
      return {
        jobId,
        backupId,
        message: "Backup queued.",
      };
    },
    retryCloudUpload(input) {
      const binding = tryGetStallBinding(options.database);
      if (!binding) {
        throw new Error("Stall binding is required.");
      }
      const artifact = getBackupArtifact(options.database, input.backupId);
      if (!artifact || !artifact.localPath) {
        throw new Error("Local backup artifact is required before cloud upload retry.");
      }
      const jobId = options.createId();
      insertBackupJob(options.database, {
        id: jobId,
        stallId: binding.stallId,
        backupId: input.backupId,
        state: "queued",
        triggerKind: "retry_upload",
        includeCloudUpload: true,
        progressMessage: "Cloud upload queued.",
        idempotencyKey: input.requestId,
        createdByStaffId: input.staffId,
        createdByDeviceId: input.deviceId,
        now: options.now(),
      });
      updateBackupArtifact(options.database, {
        backupId: input.backupId,
        cloudUploadState: "pending",
        now: options.now(),
      });
      void pump();
      return { jobId, message: "Cloud upload queued." };
    },
  };
}

export function defaultBackupRoots(databasePath: string): {
  backupRoot: string;
  stagingRoot: string;
} {
  const root = dirname(databasePath);
  return {
    backupRoot: join(root, "backups"),
    stagingRoot: join(root, "backup-staging"),
  };
}
