import { useCallback, useEffect, useId, useState } from "react";

import { Button } from "@polivo/ui";

type BackupWorkspace = {
  protocolVersion: string;
  policyConfigured: boolean;
  policyRequiredMessage: string | null;
  lastSuccessfulLocalSnapshotAt: string | null;
  lastSuccessfulOffHostCopyAt: string | null;
  lastVerifiedCloudUploadAt: string | null;
  lastRecoverabilityVerificationAt: string | null;
  lastVerification: {
    backupId: string;
    level: string;
    success: boolean;
    message: string;
    createdAt: string;
  } | null;
  snapshotAgeHours: number | null;
  recoveryKeyConfigured: boolean;
  recoveryKeyStatusMessage: string | null;
  destinations: Array<{
    kind: string;
    available: boolean;
    lastSuccessAt: string | null;
    lastErrorCode: string | null;
    lastErrorMessage: string | null;
  }>;
  activeJob: {
    jobId: string;
    backupId: string | null;
    state: string;
    progressMessage: string | null;
    errorCode: string | null;
    errorMessage: string | null;
  } | null;
  lastFailedJob: {
    jobId: string;
    backupId: string | null;
    state: "failed";
    errorCode: string | null;
    errorMessage: string | null;
    completedAt: string | null;
  } | null;
  recentArtifacts: Array<{
    backupId: string;
    createdAt: string;
    localState: string;
    cloudUploadState: string | null;
    pinned: boolean;
    verificationLevel: string | null;
  }>;
  recoveryObjectivesClaimedMet: false;
  localObservedAt: string;
};

type RecoveryJob = {
  recoveryJobId: string;
  state: string;
  planFingerprint: string | null;
  oldHostIsolationAttested: boolean;
  errorMessage?: string | null;
};

type NumberingSequenceEvidence = {
  status: string;
  candidateNext: number | null;
  liveNext: number | null;
  cloudMax: number | null;
  detail: string;
};

type RecoveryAssessmentView = {
  plainLanguageSummary: string;
  activationAllowed: boolean;
  blockingReasons: string[];
  documentNumbering: {
    farmerSafeContinuationProven: boolean;
    traderSafeContinuationProven: boolean;
    paymentSafeContinuationProven: boolean;
    billingBlockedUntilNumberingDecision: boolean;
    message: string;
    evidence: {
      farmer: NumberingSequenceEvidence;
      trader: NumberingSequenceEvidence;
      payment: NumberingSequenceEvidence;
    };
  };
};

type RecoveryWorkspaceStatus = {
  activeJob: RecoveryJob | null;
  assessment: RecoveryAssessmentView | null;
  plainLanguageStatus: string;
};

type BackupWorkspacePanelProps = {
  hostAvailable: boolean;
  signedIn: boolean;
  canView: boolean;
  canCreate: boolean;
  canVerify: boolean;
  canPrune: boolean;
  canManagePolicy: boolean;
  canRestore: boolean;
  canRecoveryPrepare: boolean;
  canRecoveryCutover: boolean;
  canRecoveryCancel: boolean;
  staffKey: string | null;
};

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `req-${Date.now()}`;
}

/** Local-only starter policy — no invented production retention/RTO/RPO or recovery-key custody. */
function buildLocalStarterBackupPolicy(nowIso: string) {
  return {
    policyId: newId(),
    enabled: true,
    configured: true,
    destinationsEnabled: ["local"] as const,
    automaticCadenceMinutes: null,
    allowedWindowStartMinuteUtc: null,
    allowedWindowEndMinuteUtc: null,
    maxDurationMs: null,
    maxConcurrentUploads: 1,
    retry: {
      maxAttempts: 3,
      initialBackoffMs: 5_000,
      maxBackoffMs: 120_000,
      jitterRatio: 0.25,
    },
    minFreeDiskBytes: null,
    retention: {
      keepLastCount: null,
      keepDays: null,
      preserveMinimumUsableSet: true as const,
    },
    verificationFrequencyHours: null,
    freshnessWarningHours: null,
    cloudUploadMaxBytes: null,
    recoveryKeyId: null,
    updatedAt: nowIso,
  };
}

function stateLabel(state: string | null | undefined): string {
  switch (state) {
    case "queued":
      return "Backup queued.";
    case "snapshotting":
    case "validating":
    case "encrypting":
      return "Backup in progress.";
    case "local_artifact_ready":
      return "Local backup created.";
    case "cloud_upload_pending":
      return "Cloud upload pending.";
    case "uploading":
      return "Uploading to cloud.";
    case "cloud_object_verified":
      return "Cloud object verified.";
    case "failed":
      return "Backup failed.";
    case "cancelled":
      return "Backup cancelled.";
    default:
      return state ?? "—";
  }
}

function isPolicyRequiredFailure(job: {
  errorCode: string | null;
  errorMessage: string | null;
}): boolean {
  return (
    job.errorCode === "POLICY_REQUIRED" ||
    (job.errorMessage ?? "").toLowerCase().includes("backup policy configuration required")
  );
}

function isEarlierFailure(
  workspace: BackupWorkspace,
  failed: NonNullable<BackupWorkspace["lastFailedJob"]>,
): boolean {
  if (workspace.policyConfigured && isPolicyRequiredFailure(failed)) {
    return true;
  }
  const successAt = workspace.lastSuccessfulLocalSnapshotAt;
  if (!successAt || !failed.completedAt) {
    return false;
  }
  const successMs = Date.parse(successAt);
  const failedMs = Date.parse(failed.completedAt);
  return Number.isFinite(successMs) && Number.isFinite(failedMs) && failedMs < successMs;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });
}

export function BackupWorkspacePanel({
  hostAvailable,
  signedIn,
  canView,
  canCreate,
  canVerify,
  canPrune,
  canManagePolicy,
  canRestore,
  canRecoveryPrepare,
  canRecoveryCutover,
  canRecoveryCancel,
  staffKey,
}: BackupWorkspacePanelProps) {
  const headingId = useId();
  const [workspace, setWorkspace] = useState<BackupWorkspace | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedBackupId, setSelectedBackupId] = useState<string | null>(null);
  const [recoveryStatus, setRecoveryStatus] = useState<string | null>(null);
  const [recoveryJob, setRecoveryJob] = useState<RecoveryJob | null>(null);
  const [recoveryAssessment, setRecoveryAssessment] = useState<RecoveryAssessmentView | null>(
    null,
  );
  const [scenario, setScenario] = useState<string>("existing_host_current_backup");
  const [isolationAttested, setIsolationAttested] = useState(false);

  const refresh = useCallback(async (): Promise<BackupWorkspace | null> => {
    if (!hostAvailable || !signedIn || !canView || !window.polivoBackup?.getWorkspace) {
      setWorkspace(null);
      return null;
    }
    const result = await window.polivoBackup.getWorkspace();
    if (!result.ok) {
      setError(result.message);
      return null;
    }
    if (result.stale) {
      return null;
    }
    const next = result.data as BackupWorkspace;
    setWorkspace(next);
    return next;
  }, [hostAvailable, signedIn, canView, staffKey]);

  const hydrateRecovery = useCallback(async (): Promise<RecoveryJob | null> => {
    const canHydrate =
      canRestore || canRecoveryPrepare || canRecoveryCancel || canRecoveryCutover;
    if (
      !hostAvailable ||
      !signedIn ||
      !canHydrate ||
      !window.polivoRecovery?.getWorkspace
    ) {
      return null;
    }
    const result = await window.polivoRecovery.getWorkspace();
    if (!result.ok) {
      // Do not clobber backup errors with a non-fatal recovery hydrate miss.
      return null;
    }
    if (result.stale) {
      return null;
    }
    const status = result.data as RecoveryWorkspaceStatus;
    // activated/cancelled no longer need Cancel; failed/blocked/in-progress do.
    const jobForUi =
      status.activeJob &&
      status.activeJob.state !== "activated" &&
      status.activeJob.state !== "cancelled"
        ? status.activeJob
        : null;
    if (jobForUi) {
      setRecoveryJob(jobForUi);
      setRecoveryAssessment(status.assessment);
      setRecoveryStatus(status.plainLanguageStatus);
      return jobForUi;
    }
    if (!busy) {
      setRecoveryJob(null);
      setRecoveryAssessment(null);
    }
    return null;
  }, [
    hostAvailable,
    signedIn,
    canRestore,
    canRecoveryPrepare,
    canRecoveryCancel,
    canRecoveryCutover,
    busy,
  ]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    void hydrateRecovery();
  }, [hydrateRecovery, staffKey]);

  async function pollUntilJobSettled(jobId: string): Promise<BackupWorkspace | null> {
    const maxAttempts = 30;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const next = await refresh();
      if (!next) {
        return null;
      }
      const stillActive = next.activeJob?.jobId === jobId;
      if (!stillActive) {
        return next;
      }
      setActionStatus(
        `${stateLabel(next.activeJob?.state)} Job ${jobId.slice(0, 8)}…`,
      );
      await sleep(500);
    }
    return refresh();
  }

  async function onBackupNow(includeCloudUpload: boolean) {
    if (!window.polivoBackup || busy || !canCreate) {
      return;
    }
    if (workspace && !workspace.policyConfigured) {
      setError(
        workspace.policyRequiredMessage ?? "Backup policy configuration required.",
      );
      setActionStatus(null);
      return;
    }
    setBusy(true);
    setError(null);
    setActionStatus("Starting backup…");
    try {
      const result = await window.polivoBackup.create({
        requestId: newId(),
        includeCloudUpload,
      });
      if (!result.ok) {
        setError(result.message);
        setActionStatus(null);
        await refresh();
        return;
      }
      const created = result.data as {
        jobId: string;
        backupId: string;
        state: string;
        message: string;
      };
      setActionStatus(`${created.message} Job ${created.jobId.slice(0, 8)}…`);
      const settled = await pollUntilJobSettled(created.jobId);
      if (!settled) {
        return;
      }
      if (settled.lastFailedJob?.jobId === created.jobId) {
        const failed = settled.lastFailedJob;
        setError(
          failed.errorMessage ??
            failed.errorCode ??
            "Backup failed. Check policy and destinations, then try again.",
        );
        setActionStatus(null);
        return;
      }
      const matchingArtifact = settled.recentArtifacts.find(
        (a) => a.backupId === created.backupId,
      );
      if (matchingArtifact || settled.lastSuccessfulLocalSnapshotAt) {
        setActionStatus(
          matchingArtifact
            ? `Local backup created (${matchingArtifact.backupId.slice(0, 8)}…).`
            : `Local backup created. Snapshot at ${settled.lastSuccessfulLocalSnapshotAt}.`,
        );
      } else {
        setActionStatus(
          "Backup job finished. If history is empty, open Backup again or check Last failed job.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function onVerify() {
    if (!window.polivoBackup || busy || !canVerify || !selectedBackupId) {
      return;
    }
    setBusy(true);
    setError(null);
    setActionStatus("Verifying selected backup…");
    try {
      const result = await window.polivoBackup.verify({
        requestId: newId(),
        backupId: selectedBackupId,
        targetLevel: "database_integrity_verified",
      });
      if (!result.ok) {
        setError(result.message);
        setActionStatus(null);
        return;
      }
      const verified = result.data as {
        level: string;
        success: boolean;
        message: string;
      };
      if (verified.success) {
        setActionStatus(
          `Verification PASS — ${verified.level}. ${verified.message}`,
        );
      } else {
        setError(`Verification FAIL — ${verified.level}. ${verified.message}`);
        setActionStatus(null);
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function onRetryUpload() {
    if (!window.polivoBackup || busy || !canCreate || !selectedBackupId) {
      return;
    }
    const backupId = selectedBackupId;
    setBusy(true);
    setError(null);
    setActionStatus("Starting cloud upload…");
    try {
      const result = await window.polivoBackup.retryUpload({
        requestId: newId(),
        backupId,
      });
      if (!result.ok) {
        setError(result.message);
        setActionStatus(null);
        await refresh();
        return;
      }
      const queued = result.data as { jobId: string; message: string };
      setActionStatus(`${queued.message} Job ${queued.jobId.slice(0, 8)}…`);
      const settled = await pollUntilJobSettled(queued.jobId);
      if (!settled) {
        return;
      }
      if (settled.lastFailedJob?.jobId === queued.jobId) {
        const failed = settled.lastFailedJob;
        setError(
          failed.errorMessage ??
            failed.errorCode ??
            "Cloud upload failed. Check Storage configuration and try again.",
        );
        setActionStatus(null);
        return;
      }
      const artifact = settled.recentArtifacts.find((a) => a.backupId === backupId);
      if (artifact?.cloudUploadState === "verified") {
        setActionStatus(
          `Cloud object verified (${backupId.slice(0, 8)}…). Catalog finalize succeeded.`,
        );
      } else {
        setActionStatus(
          `Cloud upload finished. Status: cloud: ${artifact?.cloudUploadState ?? "—"}.`,
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function onPruneDryRun() {
    if (!window.polivoBackup || busy || !canPrune) {
      return;
    }
    setBusy(true);
    try {
      const result = await window.polivoBackup.prune({
        requestId: newId(),
        dryRun: true,
        maxDeletes: 10,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function onTogglePin(backupId: string, pinned: boolean) {
    if (!window.polivoBackup || busy || !canManagePolicy) {
      return;
    }
    setBusy(true);
    try {
      const result = await window.polivoBackup.pin({
        requestId: newId(),
        backupId,
        pinned: !pinned,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function onConfigurePolicy() {
    if (!window.polivoBackup?.putPolicy || busy || !canManagePolicy) {
      return;
    }
    if (workspace?.policyConfigured) {
      return;
    }
    setBusy(true);
    setError(null);
    setActionStatus("Saving local backup policy…");
    try {
      const nowIso = new Date().toISOString();
      const result = await window.polivoBackup.putPolicy({
        requestId: newId(),
        policy: buildLocalStarterBackupPolicy(nowIso),
      });
      if (!result.ok) {
        setError(result.message);
        setActionStatus(null);
        return;
      }
      await refresh();
      setActionStatus(
        "Local backup policy saved. You can run Back up now. Artifacts go under POLIVO_BACKUP_ROOT or <db-dir>/backups.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function prepareAndAssessJob(job: RecoveryJob): Promise<void> {
    if (!window.polivoRecovery) {
      return;
    }
    const candidateReadyStates = new Set([
      "candidate_prepared",
      "candidate_migrated",
      "data_reconciliation_required",
      "ready_for_cutover",
    ]);
    let jobId = job.recoveryJobId;
    let nextJob = job;

    if (!candidateReadyStates.has(job.state)) {
      const prepared = await window.polivoRecovery.prepare({
        protocolVersion: "1",
        recoveryJobId: jobId,
      });
      if (!prepared.ok) {
        setError(prepared.message);
        await hydrateRecovery();
        return;
      }
      const preparedPayload = prepared.data as {
        job: RecoveryJob;
        message: string;
      };
      nextJob = preparedPayload.job;
      setRecoveryJob(nextJob);
      if (nextJob.state === "failed" || nextJob.state === "blocked") {
        setError(
          nextJob.errorMessage ?? preparedPayload.message ?? "Prepare failed.",
        );
        setRecoveryStatus(preparedPayload.message);
        return;
      }
      jobId = nextJob.recoveryJobId;
    }

    const assessed = await window.polivoRecovery.assess({
      protocolVersion: "1",
      recoveryJobId: jobId,
    });
    if (!assessed.ok) {
      setError(assessed.message);
      await hydrateRecovery();
      return;
    }
    const payload = assessed.data as {
      job: RecoveryJob;
      assessment: RecoveryAssessmentView;
    };
    setRecoveryJob(payload.job);
    setRecoveryAssessment(payload.assessment);
    setError(null);
    setRecoveryStatus(
      `${payload.assessment.plainLanguageSummary}${
        payload.assessment.activationAllowed
          ? " Next: confirm the plan, then cutover. Irreversible after cutover."
          : " Cutover stays blocked until numbering and other blockers are resolved."
      }`,
    );
  }

  async function onPrepareAndAssess() {
    if (!window.polivoRecovery || !canRecoveryPrepare) {
      return;
    }
    const terminalStates = new Set(["activated", "cancelled"]);
    const existingJob =
      recoveryJob && !terminalStates.has(recoveryJob.state) ? recoveryJob : null;
    if (!existingJob && !selectedBackupId) {
      return;
    }

    setBusy(true);
    setError(null);
    try {
      if (existingJob) {
        await prepareAndAssessJob(existingJob);
        return;
      }

      const started = await window.polivoRecovery.start({
        protocolVersion: "1",
        scenario,
        backupId: selectedBackupId!,
        artifactSource: "local",
        idempotencyKey: newId(),
      });
      if (!started.ok) {
        const hydrated = await hydrateRecovery();
        if (hydrated) {
          // Active job conflict: continue/re-assess that job so evidence can refresh.
          await prepareAndAssessJob(hydrated);
          return;
        }
        setError(started.message);
        return;
      }
      const startedJob = (started.data as { job: RecoveryJob }).job;
      setRecoveryJob(startedJob);
      await prepareAndAssessJob(startedJob);
    } finally {
      setBusy(false);
    }
  }

  async function onConfirmAndCutover() {
    if (!window.polivoRecovery || !recoveryJob?.planFingerprint || !canRecoveryCutover) {
      setError("Prepare and assess first so a plan fingerprint is available.");
      return;
    }
    const replacement =
      scenario === "replacement_old_host_accessible" ||
      scenario === "replacement_old_host_unavailable";
    if (replacement && !isolationAttested) {
      setError("Attest old-host isolation before replacement cutover.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const confirmed = await window.polivoRecovery.confirmPlan({
        protocolVersion: "1",
        recoveryJobId: recoveryJob.recoveryJobId,
        planFingerprint: recoveryJob.planFingerprint,
        oldHostIsolationAttested: isolationAttested,
      });
      if (!confirmed.ok) {
        setError(confirmed.message);
        return;
      }
      const cut = await window.polivoRecovery.cutover({
        protocolVersion: "1",
        recoveryJobId: recoveryJob.recoveryJobId,
        planFingerprint: recoveryJob.planFingerprint,
      });
      if (!cut.ok) {
        setError(cut.message);
        return;
      }
      const activated = await window.polivoRecovery.activate({
        protocolVersion: "1",
        recoveryJobId: recoveryJob.recoveryJobId,
      });
      if (!activated.ok) {
        setError(activated.message);
        return;
      }
      setRecoveryJob((activated.data as { job: RecoveryJob }).job);
      setRecoveryStatus(
        (activated.data as { message: string }).message +
          " Fresh staff sign-in required. Reconnect terminals through trusted setup.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function onCancelRecovery() {
    if (!window.polivoRecovery || !recoveryJob || !canRecoveryCancel) {
      return;
    }
    setBusy(true);
    try {
      const result = await window.polivoRecovery.cancel({
        protocolVersion: "1",
        recoveryJobId: recoveryJob.recoveryJobId,
        reason: "Cancelled from desktop Backup workspace.",
      });
      if (!result.ok) {
        setError(result.message);
        await hydrateRecovery();
        return;
      }
      setRecoveryJob(null);
      setRecoveryAssessment(null);
      setRecoveryStatus("Recovery cancelled.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <h2 id={headingId} className="text-base font-semibold text-text-primary">
        Backup
      </h2>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {actionStatus ? (
        <p className="text-sm text-text-primary" role="status">
          {actionStatus}
        </p>
      ) : null}

      {workspace && !workspace.policyConfigured ? (
        <div className="space-y-2 text-sm" role="status">
          <p className="text-destructive">
            {workspace.policyRequiredMessage ?? "Backup policy configuration required."}{" "}
            A policy must be saved before the first backup can run.
          </p>
          <p className="text-text-secondary">
            Configure a local-only starter policy to store encrypted backups under{" "}
            <code className="text-xs">POLIVO_BACKUP_ROOT</code> or{" "}
            <code className="text-xs">&lt;db-dir&gt;/backups</code>. Off-host and cloud destinations,
            production retention targets, and recovery-key custody remain separate and are not
            claimed complete by this step.
          </p>
          {canManagePolicy ? (
            <Button
              type="button"
              size="sm"
              disabled={busy || !hostAvailable}
              onClick={() => void onConfigurePolicy()}
            >
              Configure backup policy
            </Button>
          ) : (
            <p className="text-text-secondary">
              An owner with <code className="text-xs">backups.manage_policy</code> must configure
              the policy on this host.
            </p>
          )}
        </div>
      ) : null}

      {workspace ? (
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-text-secondary">Last local snapshot</dt>
            <dd>{workspace.lastSuccessfulLocalSnapshotAt ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-text-secondary">Last off-host copy</dt>
            <dd>{workspace.lastSuccessfulOffHostCopyAt ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-text-secondary">Last verified cloud upload</dt>
            <dd>{workspace.lastVerifiedCloudUploadAt ?? "—"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-text-secondary">Last recoverability verification</dt>
            <dd>
              {workspace.lastVerification
                ? `${workspace.lastVerification.success ? "PASS" : "FAIL"} — ${workspace.lastVerification.level}. ${workspace.lastVerification.message} (${workspace.lastVerification.createdAt})`
                : (workspace.lastRecoverabilityVerificationAt ?? "—")}
            </dd>
          </div>
          <div>
            <dt className="text-text-secondary">Snapshot age (hours)</dt>
            <dd>
              {workspace.snapshotAgeHours == null ? "—" : workspace.snapshotAgeHours.toFixed(1)}
            </dd>
          </div>
          <div>
            <dt className="text-text-secondary">Recovery key</dt>
            <dd>{workspace.recoveryKeyStatusMessage ?? "—"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-text-secondary">Latest outcome</dt>
            <dd>
              {workspace.lastSuccessfulLocalSnapshotAt
                ? `Local backup created at ${workspace.lastSuccessfulLocalSnapshotAt}.`
                : workspace.activeJob
                  ? `${stateLabel(workspace.activeJob.state)} — ${workspace.activeJob.progressMessage ?? ""}`
                  : "No successful local backup yet."}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-text-secondary">Active job</dt>
            <dd>
              {workspace.activeJob
                ? `${stateLabel(workspace.activeJob.state)} — ${workspace.activeJob.progressMessage ?? ""}`
                : "None"}
            </dd>
          </div>
          {workspace.lastFailedJob ? (
            <div className="sm:col-span-2">
              <dt className="text-text-secondary">
                {isEarlierFailure(workspace, workspace.lastFailedJob)
                  ? "Earlier failure"
                  : "Last failed job"}
              </dt>
              <dd
                className={
                  isEarlierFailure(workspace, workspace.lastFailedJob)
                    ? "text-text-secondary"
                    : "text-destructive"
                }
              >
                {workspace.lastFailedJob.errorMessage ??
                  workspace.lastFailedJob.errorCode ??
                  "Backup failed."}
                {workspace.lastFailedJob.completedAt
                  ? ` (${workspace.lastFailedJob.completedAt})`
                  : ""}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : (
        <p className="text-sm text-text-secondary">Backup status unavailable.</p>
      )}

      <div>
        <h3 className="mb-2 text-sm font-medium text-text-primary">Destinations</h3>
        <ul className="space-y-1 text-sm">
          {(workspace?.destinations ?? []).map((d) => (
            <li key={d.kind}>
              {d.kind}: {d.available ? "available" : "unavailable"}
              {d.lastErrorMessage ? ` — ${d.lastErrorMessage}` : ""}
            </li>
          ))}
          {(workspace?.destinations.length ?? 0) === 0 ? <li>No destinations configured.</li> : null}
        </ul>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          disabled={
            !canCreate ||
            busy ||
            !hostAvailable ||
            Boolean(workspace && !workspace.policyConfigured)
          }
          onClick={() => void onBackupNow(false)}
        >
          Back up now
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!canCreate || busy || !hostAvailable || !selectedBackupId}
          onClick={() => void onRetryUpload()}
        >
          Retry cloud upload
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!canVerify || busy || !selectedBackupId}
          onClick={() => void onVerify()}
        >
          Verify selected
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!canPrune || busy}
          onClick={() => void onPruneDryRun()}
        >
          Prune eligibility (dry run)
        </Button>
      </div>

      {canRestore ? (
        <div className="space-y-3 border-t border-border pt-3">
          <h3 className="text-sm font-medium text-text-primary">Restore / host replacement</h3>
          <p className="text-xs text-text-secondary">
            Candidate verified is not ready to resume billing. Cutover is irreversible without a new
            recovery. Recovery keys never appear here.
          </p>
          <label className="block text-sm">
            Scenario
            <select
              className="mt-1 w-full rounded border border-border bg-bg-primary px-2 py-1"
              value={scenario}
              onChange={(e) => setScenario(e.target.value)}
              disabled={busy}
            >
              <option value="verification_only">Verification only</option>
              <option value="existing_host_current_backup">Existing host — current backup</option>
              <option value="existing_host_older_backup">Existing host — older backup</option>
              <option value="replacement_old_host_accessible">
                Replacement — old host accessible
              </option>
              <option value="replacement_old_host_unavailable">
                Replacement — old host unavailable
              </option>
            </select>
          </label>
          {(scenario === "replacement_old_host_accessible" ||
            scenario === "replacement_old_host_unavailable") && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isolationAttested}
                onChange={(e) => setIsolationAttested(e.target.checked)}
              />
              Old host is stopped or isolated (required for replacement)
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={
                !canRecoveryPrepare ||
                busy ||
                (!selectedBackupId && !recoveryJob)
              }
              onClick={() => void onPrepareAndAssess()}
            >
              1. Prepare & assess
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={
                !canRecoveryCutover ||
                busy ||
                !recoveryJob?.planFingerprint ||
                !recoveryAssessment?.activationAllowed ||
                recoveryJob?.state === "data_reconciliation_required"
              }
              onClick={() => void onConfirmAndCutover()}
            >
              2. Confirm, cutover & activate
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={!canRecoveryCancel || busy || !recoveryJob}
              onClick={() => void onCancelRecovery()}
            >
              Cancel recovery
            </Button>
          </div>
          {recoveryJob ? (
            <p className="text-xs text-text-secondary">
              Job {recoveryJob.recoveryJobId.slice(0, 8)}… — state {recoveryJob.state}
              {recoveryJob.planFingerprint
                ? ` — plan ${recoveryJob.planFingerprint.slice(0, 12)}…`
                : ""}
            </p>
          ) : null}
          {recoveryStatus ? (
            <p className="text-sm text-text-primary" role="status">
              {recoveryStatus}
            </p>
          ) : null}
          {recoveryAssessment?.blockingReasons?.length ? (
            <ul className="list-disc space-y-1 pl-5 text-sm text-destructive" role="alert">
              {recoveryAssessment.blockingReasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          ) : null}
          {recoveryAssessment?.documentNumbering ? (
            <div className="space-y-2 text-sm">
              <h4 className="font-medium text-text-primary">Document numbering evidence</h4>
              <p className="text-text-secondary">{recoveryAssessment.documentNumbering.message}</p>
              <ul className="space-y-1">
                {(
                  [
                    ["Farmer", recoveryAssessment.documentNumbering.evidence.farmer],
                    ["Trader", recoveryAssessment.documentNumbering.evidence.trader],
                    ["Payment", recoveryAssessment.documentNumbering.evidence.payment],
                  ] as const
                ).map(([label, row]) => (
                  <li key={label} className="text-text-secondary">
                    <span className="text-text-primary">{label}</span> — {row.status}
                    {`; candidate ${row.candidateNext ?? "—"} / live ${row.liveNext ?? "—"} / cloud ${row.cloudMax ?? "—"}`}
                    . {row.detail}
                  </li>
                ))}
              </ul>
              {recoveryAssessment.documentNumbering.billingBlockedUntilNumberingDecision ? (
                <p className="text-destructive">
                  Billing remains blocked until a safe next number is verified.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-text-secondary">
          Restore requires backups.restore. Recovery objectives are not claimed met without a
          completed drill.
        </p>
      )}

      <div>
        <h3 className="mb-2 text-sm font-medium text-text-primary">Backup history</h3>
        <ul className="space-y-2 text-sm">
          {(workspace?.recentArtifacts ?? []).map((a) => (
            <li key={a.backupId} className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="backup-select"
                  checked={selectedBackupId === a.backupId}
                  onChange={() => setSelectedBackupId(a.backupId)}
                />
                <span>
                  {a.backupId.slice(0, 8)}… — {stateLabel(a.localState)} / cloud:{" "}
                  {a.cloudUploadState ?? "—"} / verify:{" "}
                  {a.verificationLevel ?? "not run"}
                  {a.pinned ? " (pinned)" : ""}
                </span>
              </label>
              {canManagePolicy ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void onTogglePin(a.backupId, a.pinned)}
                >
                  {a.pinned ? "Unpin" : "Pin"}
                </Button>
              ) : null}
            </li>
          ))}
          {(workspace?.recentArtifacts.length ?? 0) === 0 ? <li>No backups yet.</li> : null}
        </ul>
      </div>
    </section>
  );
}
