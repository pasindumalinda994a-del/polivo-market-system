import { join } from "node:path";

import {
  RECOVERY_PROTOCOL_VERSION,
  type RecoveryAssessment,
  type RecoveryJobSummary,
  type RecoveryScenario,
  type RecoveryWorkspaceStatus,
} from "@polivo/contracts";
import {
  getBackupArtifact,
  getStallBinding,
  openExistingDatabase,
  type LocalDatabase,
} from "@polivo/db-local";

import { loadOrCreateDevRecoveryKey } from "../backup/recovery-key.js";
import type { BackupWorkerHandle } from "../backup/worker.js";
import type { ConfigWorkerHandle } from "../config-sync/worker.js";
import {
  conflictError,
  notFoundError,
  validationError,
} from "../errors/app-error.js";
import type { SecureStorageAdapter } from "../security/secure-storage.js";
import type { SyncWorkerHandle } from "../sync/worker.js";
import { invalidateRestoredAccess, recordCutoverReceipt } from "./access.js";
import { assessRecoveryCandidate, evaluateDocumentNumberingEvidence } from "./assess.js";
import {
  artifactChecksumSha256,
  planFingerprint,
  prepareCandidateFromArtifact,
  promoteCandidateDatabase,
} from "./candidate.js";
import {
  allowedActionsForState,
  clearMaintenanceLock,
  ensureRecoveryRoot,
  readActiveRecoveryJournal,
  readRecoveryJournal,
  resolveRecoveryRoot,
  writeMaintenanceLock,
  writeRecoveryJournal,
  type RecoveryJournalRecord,
} from "./journal.js";

export type RecoveryWorkflowDeps = {
  database: LocalDatabase;
  databasePath: string;
  credentialRoot: string;
  secureStorage: SecureStorageAdapter;
  recoveryRootEnv?: string;
  now: () => string;
  createId: () => string;
  syncWorker?: SyncWorkerHandle | null;
  configWorker?: ConfigWorkerHandle | null;
  backupWorker?: BackupWorkerHandle | null;
  /** Optional: pause side-effect workers during candidate/cutover. */
  pauseSideEffects?: () => Promise<void> | void;
  resumeSideEffects?: () => Promise<void> | void;
  /** Optional cloud boundary for assessment. */
  fetchCloudBoundary?: () => Promise<{
    committedCursor: number | null;
    sourceStreamId: string | null;
    streamGeneration: number | null;
    hasEventsBeyondCandidate: boolean;
    conflictingEventIds: string[];
    cloudMaxFarmerBill: number | null;
    cloudMaxTraderBill: number | null;
    cloudMaxPaymentRef: number | null;
  } | null>;
};

function toSummary(record: RecoveryJournalRecord): RecoveryJobSummary {
  return {
    recoveryJobId: record.recoveryJobId,
    scenario: record.scenario,
    state: record.state,
    backupId: record.backupId,
    tenantId: record.tenantId,
    stallId: record.stallId,
    destinationHostDeviceId: record.destinationHostDeviceId,
    expectedAuthorityRevision: record.expectedAuthorityRevision,
    planFingerprint: record.planFingerprint,
    failureStage: record.failureStage,
    errorCode: record.errorCode,
    errorMessage: record.errorMessage,
    allowedNextActions: record.allowedNextActions,
    oldHostIsolationAttested: record.oldHostIsolationAttested,
    maintenanceActive: record.maintenanceActive,
    billingBlockedForNumbering: record.billingBlockedForNumbering,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function patchJournal(
  root: string,
  record: RecoveryJournalRecord,
  patch: Partial<RecoveryJournalRecord>,
): RecoveryJournalRecord {
  const next: RecoveryJournalRecord = {
    ...record,
    ...patch,
    updatedAt: patch.updatedAt ?? record.updatedAt,
  };
  if (patch.state) {
    next.allowedNextActions = allowedActionsForState(patch.state);
  }
  writeRecoveryJournal(root, next);
  return next;
}

export function getRecoveryRoot(deps: RecoveryWorkflowDeps): string {
  const root = resolveRecoveryRoot(deps.recoveryRootEnv, deps.credentialRoot);
  ensureRecoveryRoot(root);
  return root;
}

export function getRecoveryWorkspaceStatus(deps: RecoveryWorkflowDeps): RecoveryWorkspaceStatus {
  const root = getRecoveryRoot(deps);
  const active = readActiveRecoveryJournal(root);
  const outdatedAssessmentHint =
    active &&
    !active.assessment &&
    active.errorMessage === "Stored assessment is outdated; run Prepare & assess again.";
  return {
    protocolVersion: RECOVERY_PROTOCOL_VERSION,
    activeJob: active ? toSummary(active) : null,
    assessment: active?.assessment ?? null,
    maintenanceActive: active?.maintenanceActive ?? false,
    recoveryModeActive: active?.recoveryModeActive ?? false,
    billingBlockedForNumbering: active?.billingBlockedForNumbering ?? false,
    plainLanguageStatus: active
      ? outdatedAssessmentHint
        ? active.errorMessage!
        : active.assessment?.plainLanguageSummary ??
          `Recovery job ${active.recoveryJobId} is in state ${active.state}.`
      : "No active recovery job. Choose a scenario and authorized backup to begin.",
  };
}

export async function startRecoveryJob(
  deps: RecoveryWorkflowDeps,
  input: {
    scenario: RecoveryScenario;
    backupId: string;
    artifactSource: "local" | "off_host" | "cloud";
    staffId: string;
    deviceId: string;
  },
): Promise<RecoveryJobSummary> {
  if (input.scenario === "verification_only") {
    // Verification-only reuses prepare path but never enters maintenance/cutover.
  }

  const binding = getStallBinding(deps.database);
  const artifact = getBackupArtifact(deps.database, input.backupId);
  if (!artifact?.localPath) {
    throw validationError(
      "Authorized local backup artifact path is required (cloud download must stage locally first).",
      [],
    );
  }

  const root = getRecoveryRoot(deps);
  const existing = readActiveRecoveryJournal(root);
  if (
    existing &&
    !["activated", "cancelled", "failed", "blocked"].includes(existing.state)
  ) {
    throw conflictError(
      `An active recovery job already exists (${existing.recoveryJobId}). Cancel it or continue from that job.`,
    );
  }

  const checksum = artifactChecksumSha256(artifact.localPath);
  const now = deps.now();
  const recoveryJobId = deps.createId();
  const record: RecoveryJournalRecord = {
    protocolVersion: RECOVERY_PROTOCOL_VERSION,
    recoveryJobId,
    scenario: input.scenario,
    state: "artifact_acquired",
    stallId: binding.stallId,
    tenantId: binding.tenantId,
    backupId: input.backupId,
    backupChecksumSha256: checksum,
    artifactSource: input.artifactSource,
    artifactPath: artifact.localPath,
    candidateDir: null,
    candidateDbPath: null,
    preMigrationCandidatePath: null,
    preservedLiveDbPath: null,
    destinationHostDeviceId: input.deviceId,
    expectedAuthorityRevision: null,
    planFingerprint: null,
    oldHostIsolationAttested: false,
    maintenanceActive: false,
    recoveryModeActive: true,
    billingBlockedForNumbering: false,
    failureStage: null,
    errorCode: null,
    errorMessage: null,
    allowedNextActions: allowedActionsForState("artifact_acquired"),
    assessment: null,
    validationResults: {},
    cutoverProgress: {},
    actorStaffId: input.staffId,
    actorDeviceId: input.deviceId,
    createdAt: now,
    updatedAt: now,
  };
  writeRecoveryJournal(root, record);
  return toSummary(record);
}

export async function prepareRecoveryCandidate(
  deps: RecoveryWorkflowDeps,
  recoveryJobId: string,
): Promise<{ job: RecoveryJobSummary; message: string; candidateSchemaVersion: string | null }> {
  const root = getRecoveryRoot(deps);
  const journal = readRecoveryJournal(root, recoveryJobId);
  if (!journal) {
    throw notFoundError("Recovery job not found.");
  }
  if (!journal.artifactPath) {
    throw validationError("Artifact path missing on recovery job.", []);
  }

  const binding = getStallBinding(deps.database);
  const artifact = getBackupArtifact(deps.database, journal.backupId);
  const recovery = loadOrCreateDevRecoveryKey({
    secureStorage: deps.secureStorage,
    recoveryKeyId: artifact?.recoveryKeyId ?? "local-dev-recovery-key",
    recoveryKeyVersion: artifact?.recoveryKeyVersion ?? 1,
  });

  try {
    await deps.pauseSideEffects?.();
    const prepared = await prepareCandidateFromArtifact({
      recoveryRoot: root,
      journal,
      artifactPath: journal.artifactPath,
      recovery,
      expectedTenantId: binding.tenantId,
      expectedStallId: binding.stallId,
      liveDatabasePath: deps.databasePath,
    });

    if (!prepared.integrityOk || !prepared.foreignKeysOk || !prepared.stallMatch) {
      const next = patchJournal(root, journal, {
        state: "blocked",
        failureStage: "candidate_prepared",
        errorCode: "CANDIDATE_VALIDATION_FAILED",
        errorMessage: prepared.validationMessages.join(" ") || "Candidate validation failed.",
        candidateDir: prepared.candidateDir,
        candidateDbPath: prepared.candidateDbPath,
        preMigrationCandidatePath: prepared.preMigrationCandidatePath,
        validationResults: {
          integrityOk: prepared.integrityOk,
          foreignKeysOk: prepared.foreignKeysOk,
          stallMatch: prepared.stallMatch,
          messages: prepared.validationMessages,
        },
        updatedAt: deps.now(),
      });
      return {
        job: toSummary(next),
        message: next.errorMessage ?? "Candidate blocked.",
        candidateSchemaVersion: prepared.schemaVersionAfter,
      };
    }

    const next = patchJournal(root, journal, {
      state: "candidate_migrated",
      candidateDir: prepared.candidateDir,
      candidateDbPath: prepared.candidateDbPath,
      preMigrationCandidatePath: prepared.preMigrationCandidatePath,
      validationResults: {
        integrityOk: prepared.integrityOk,
        foreignKeysOk: prepared.foreignKeysOk,
        stallMatch: prepared.stallMatch,
        schemaVersionBefore: prepared.schemaVersionBefore,
        schemaVersionAfter: prepared.schemaVersionAfter,
        messages: prepared.validationMessages,
      },
      updatedAt: deps.now(),
    });

    return {
      job: toSummary(next),
      message: "Candidate prepared and migrated. Review recovery assessment before cutover.",
      candidateSchemaVersion: prepared.schemaVersionAfter,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const next = patchJournal(root, journal, {
      state: "failed",
      failureStage: journal.state,
      errorCode: "PREPARE_FAILED",
      errorMessage: message,
      updatedAt: deps.now(),
    });
    return { job: toSummary(next), message, candidateSchemaVersion: null };
  } finally {
    if (journal.scenario === "verification_only") {
      await deps.resumeSideEffects?.();
    }
  }
}

export async function assessRecoveryJob(
  deps: RecoveryWorkflowDeps,
  recoveryJobId: string,
): Promise<{ job: RecoveryJobSummary; assessment: RecoveryAssessment }> {
  const root = getRecoveryRoot(deps);
  const journal = readRecoveryJournal(root, recoveryJobId);
  if (!journal?.candidateDbPath) {
    throw conflictError("Candidate must be prepared before assessment.");
  }

  const cloud = (await deps.fetchCloudBoundary?.()) ?? null;
  const candidate = openExistingDatabase(journal.candidateDbPath);
  let numbering;
  try {
    numbering = evaluateDocumentNumberingEvidence({
      candidateDb: candidate,
      liveDb: deps.database,
      cloudMaxFarmerBill: cloud?.cloudMaxFarmerBill ?? null,
      cloudMaxTraderBill: cloud?.cloudMaxTraderBill ?? null,
      cloudMaxPaymentRef: cloud?.cloudMaxPaymentRef ?? null,
    });
  } finally {
    candidate.close();
  }

  const assessment = assessRecoveryCandidate({
    candidateDbPath: journal.candidateDbPath,
    liveDatabase: deps.database,
    cloud: cloud
      ? {
          committedCursor: cloud.committedCursor,
          sourceStreamId: cloud.sourceStreamId,
          streamGeneration: cloud.streamGeneration,
          hasEventsBeyondCandidate: cloud.hasEventsBeyondCandidate,
          conflictingEventIds: cloud.conflictingEventIds,
        }
      : null,
    oldHost:
      journal.scenario === "replacement_old_host_accessible"
        ? { available: true, outboxMaxSequence: null }
        : journal.scenario === "replacement_old_host_unavailable"
          ? { available: false, outboxMaxSequence: null }
          : null,
    documentNumberingEvidence: numbering,
  });

  const fingerprint = planFingerprint({
    recoveryJobId: journal.recoveryJobId,
    backupId: journal.backupId,
    backupChecksumSha256: journal.backupChecksumSha256,
    assessment,
  });

  const nextState = assessment.activationAllowed
    ? "ready_for_cutover"
    : assessment.classification === "candidate_ahead" && assessment.blockingReasons.length === 0
      ? "ready_for_cutover"
      : "data_reconciliation_required";

  const blocked = !assessment.activationAllowed;
  const next = patchJournal(root, journal, {
    state: blocked ? (nextState === "ready_for_cutover" ? "blocked" : nextState) : nextState,
    assessment,
    planFingerprint: fingerprint,
    billingBlockedForNumbering: assessment.documentNumbering.billingBlockedUntilNumberingDecision,
    failureStage: blocked ? "data_reconciliation_required" : null,
    errorCode: blocked ? "ACTIVATION_BLOCKED" : null,
    errorMessage: blocked ? assessment.blockingReasons.join(" ") : null,
    updatedAt: deps.now(),
  });

  // verification_only never advances to cutover
  if (journal.scenario === "verification_only") {
    const verified = patchJournal(root, next, {
      state: "cancelled",
      errorCode: null,
      errorMessage: "Verification-only complete; operations unchanged.",
      recoveryModeActive: false,
      updatedAt: deps.now(),
    });
    return { job: toSummary(verified), assessment };
  }

  return { job: toSummary(next), assessment };
}

export async function confirmRecoveryPlan(
  deps: RecoveryWorkflowDeps,
  input: {
    recoveryJobId: string;
    planFingerprint: string;
    oldHostIsolationAttested?: boolean;
  },
): Promise<RecoveryJobSummary> {
  const root = getRecoveryRoot(deps);
  const journal = readRecoveryJournal(root, input.recoveryJobId);
  if (!journal) {
    throw notFoundError("Recovery job not found.");
  }
  if (journal.planFingerprint !== input.planFingerprint) {
    throw conflictError("Plan fingerprint mismatch. Re-assess and confirm the current plan.");
  }
  if (journal.state !== "ready_for_cutover" && journal.state !== "data_reconciliation_required") {
    throw conflictError(`Cannot confirm plan from state ${journal.state}.`);
  }
  if (!journal.assessment?.activationAllowed) {
    throw conflictError("Activation is blocked by the recovery assessment.");
  }

  const replacement =
    journal.scenario === "replacement_old_host_accessible" ||
    journal.scenario === "replacement_old_host_unavailable";
  if (replacement && !input.oldHostIsolationAttested && !journal.oldHostIsolationAttested) {
    throw conflictError(
      "Old-host isolation must be attested before replacement activation. Cloud revocation cannot instantly disable an isolated host.",
    );
  }

  return toSummary(
    patchJournal(root, journal, {
      oldHostIsolationAttested:
        input.oldHostIsolationAttested === true ? true : journal.oldHostIsolationAttested,
      updatedAt: deps.now(),
    }),
  );
}

export async function enterMaintenanceAndCutover(
  deps: RecoveryWorkflowDeps,
  input: { recoveryJobId: string; planFingerprint: string },
): Promise<RecoveryJobSummary> {
  const root = getRecoveryRoot(deps);
  let journal = readRecoveryJournal(root, input.recoveryJobId);
  if (!journal) {
    throw notFoundError("Recovery job not found.");
  }
  if (journal.planFingerprint !== input.planFingerprint) {
    throw conflictError("Plan fingerprint mismatch.");
  }
  if (!journal.assessment?.activationAllowed) {
    throw conflictError("Cutover blocked by assessment.");
  }
  if (
    (journal.scenario === "replacement_old_host_accessible" ||
      journal.scenario === "replacement_old_host_unavailable") &&
    !journal.oldHostIsolationAttested
  ) {
    throw conflictError("Old-host isolation attestation required.");
  }
  if (!journal.candidateDbPath) {
    throw conflictError("Candidate database missing.");
  }

  await deps.pauseSideEffects?.();
  journal = patchJournal(root, journal, {
    state: "maintenance_entered",
    maintenanceActive: true,
    cutoverProgress: { pausedWorkers: true },
    updatedAt: deps.now(),
  });
  writeMaintenanceLock(root, {
    recoveryJobId: journal.recoveryJobId,
    acquiredAt: deps.now(),
    reason: "recovery_cutover",
  });

  // Close live DB connections before promote — caller must replace deps.database after.
  try {
    deps.database.close();
  } catch {
    // already closed
  }

  journal = patchJournal(root, journal, {
    cutoverProgress: { ...journal.cutoverProgress, liveDbClosed: true },
    updatedAt: deps.now(),
  });

  const candidateDbPath = journal.candidateDbPath;
  if (!candidateDbPath) {
    throw conflictError("Candidate database path missing at cutover.");
  }
  const preservedDir = join(root, "preserved");
  const { preservedLiveDbPath } = promoteCandidateDatabase({
    liveDatabasePath: deps.databasePath,
    candidateDbPath,
    preservedDir,
    recoveryJobId: journal.recoveryJobId,
  });

  journal = patchJournal(root, journal, {
    state: "database_installed",
    preservedLiveDbPath,
    cutoverProgress: {
      ...journal.cutoverProgress,
      promoted: true,
      preservedLiveDbPath,
    },
    updatedAt: deps.now(),
  });

  // Reopen installed DB in restricted recovery mode.
  const reopened = openExistingDatabase(deps.databasePath);
  (deps as { database: LocalDatabase }).database = reopened;

  journal = patchJournal(root, journal, {
    state: "access_refresh_pending",
    updatedAt: deps.now(),
  });

  invalidateRestoredAccess({
    database: reopened,
    stallId: journal.stallId,
    recoveryJobId: journal.recoveryJobId,
    now: deps.now(),
    reason: `recovery_cutover:${journal.recoveryJobId}`,
  });

  journal = patchJournal(root, journal, {
    state: "final_validation",
    updatedAt: deps.now(),
  });

  return toSummary(journal);
}

export async function activateRecovery(
  deps: RecoveryWorkflowDeps,
  recoveryJobId: string,
): Promise<RecoveryJobSummary> {
  const root = getRecoveryRoot(deps);
  const journal = readRecoveryJournal(root, recoveryJobId);
  if (!journal) {
    throw notFoundError("Recovery job not found.");
  }
  if (journal.state !== "final_validation" && journal.state !== "access_refresh_pending") {
    throw conflictError(`Cannot activate from state ${journal.state}.`);
  }
  if (!journal.assessment?.activationAllowed) {
    throw conflictError("Activation blocked.");
  }
  if (journal.billingBlockedForNumbering) {
    // Still allow activation into restricted billing-blocked mode; do not reopen billing.
  }

  recordCutoverReceipt({
    database: deps.database,
    recoveryJobId: journal.recoveryJobId,
    stallId: journal.stallId,
    backupId: journal.backupId,
    backupChecksumSha256: journal.backupChecksumSha256,
    scenario: journal.scenario,
    sourceSchemaVersion: String(journal.validationResults.schemaVersionBefore ?? "unknown"),
    resultSchemaVersion: String(journal.validationResults.schemaVersionAfter ?? "unknown"),
    previousDatabasePreservedPath: journal.preservedLiveDbPath,
    activatedAt: deps.now(),
    activatedByStaffId: journal.actorStaffId,
    activatedByDeviceId: journal.actorDeviceId,
    authorityRevision: journal.expectedAuthorityRevision,
    previousHostDeviceId: null,
    newHostDeviceId: journal.destinationHostDeviceId,
    streamGeneration: null,
    assessmentClassification: journal.assessment.classification,
    billingBlockedForNumbering: journal.billingBlockedForNumbering,
    planFingerprint: journal.planFingerprint ?? "",
  });

  clearMaintenanceLock(root);
  const next = patchJournal(root, journal, {
    state: "activated",
    maintenanceActive: false,
    recoveryModeActive: journal.billingBlockedForNumbering,
    updatedAt: deps.now(),
  });

  if (!journal.billingBlockedForNumbering) {
    await deps.resumeSideEffects?.();
  }

  return toSummary(next);
}

export function cancelRecoveryJob(
  deps: RecoveryWorkflowDeps,
  input: { recoveryJobId: string; reason: string },
): RecoveryJobSummary {
  const root = getRecoveryRoot(deps);
  const journal = readRecoveryJournal(root, input.recoveryJobId);
  if (!journal) {
    throw notFoundError("Recovery job not found.");
  }
  if (["activated"].includes(journal.state)) {
    throw conflictError(
      "Cannot cancel an activated recovery; start a new recovery operation.",
    );
  }
  if (
    ["maintenance_entered", "authority_transfer_pending", "database_installed"].includes(
      journal.state,
    )
  ) {
    throw conflictError(
      "Cutover already in progress. Stay in maintenance and follow interruption recovery; do not cancel casually.",
    );
  }

  clearMaintenanceLock(root);
  const next = patchJournal(root, journal, {
    state: "cancelled",
    maintenanceActive: false,
    recoveryModeActive: false,
    errorMessage: input.reason,
    updatedAt: deps.now(),
  });
  void deps.resumeSideEffects?.();
  return toSummary(next);
}
