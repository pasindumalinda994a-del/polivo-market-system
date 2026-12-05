import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it, afterEach } from "vitest";

import {
  allowedActionsForState,
  clearMaintenanceLock,
  ensureRecoveryRoot,
  readActiveRecoveryJournal,
  readMaintenanceLock,
  writeMaintenanceLock,
  writeRecoveryJournal,
  type RecoveryJournalRecord,
} from "./journal.js";

const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function sample(root: string): RecoveryJournalRecord {
  const now = new Date().toISOString();
  return {
    protocolVersion: "1",
    recoveryJobId: "job-1",
    scenario: "existing_host_current_backup",
    state: "ready_for_cutover",
    stallId: "stall-1",
    tenantId: "tenant-1",
    backupId: "backup-1",
    backupChecksumSha256: "a".repeat(64),
    artifactSource: "local",
    artifactPath: join(root, "artifact.bak"),
    candidateDir: null,
    candidateDbPath: null,
    preMigrationCandidatePath: null,
    preservedLiveDbPath: null,
    destinationHostDeviceId: "host-1",
    expectedAuthorityRevision: 3,
    planFingerprint: "b".repeat(64),
    oldHostIsolationAttested: false,
    maintenanceActive: false,
    recoveryModeActive: true,
    billingBlockedForNumbering: false,
    failureStage: null,
    errorCode: null,
    errorMessage: null,
    allowedNextActions: allowedActionsForState("ready_for_cutover"),
    assessment: null,
    validationResults: {},
    cutoverProgress: {},
    actorStaffId: "staff-1",
    actorDeviceId: "host-1",
    createdAt: now,
    updatedAt: now,
  };
}

describe("recovery journal", () => {
  it("persists outside the live database and resumes active job", () => {
    const root = mkdtempSync(join(tmpdir(), "polivo-recovery-"));
    roots.push(root);
    ensureRecoveryRoot(root);
    writeRecoveryJournal(root, sample(root));
    const active = readActiveRecoveryJournal(root);
    expect(active?.recoveryJobId).toBe("job-1");
    expect(active?.state).toBe("ready_for_cutover");
  });

  it("keeps maintenance lock across restarts until cleared", () => {
    const root = mkdtempSync(join(tmpdir(), "polivo-recovery-"));
    roots.push(root);
    ensureRecoveryRoot(root);
    writeMaintenanceLock(root, {
      recoveryJobId: "job-1",
      acquiredAt: new Date().toISOString(),
      reason: "recovery_cutover",
    });
    expect(readMaintenanceLock(root)?.recoveryJobId).toBe("job-1");
    clearMaintenanceLock(root);
    expect(readMaintenanceLock(root)).toBeNull();
  });

  it("does not allow cutover actions from activated state", () => {
    expect(allowedActionsForState("activated")).toEqual(["view_diagnostics"]);
    expect(allowedActionsForState("ready_for_cutover")).toContain("cutover");
  });

  it("nulls outdated pre-evidence assessments on read without inventing floors", () => {
    const root = mkdtempSync(join(tmpdir(), "polivo-recovery-"));
    roots.push(root);
    ensureRecoveryRoot(root);
    const record = sample(root);
    record.assessment = {
      classification: "insufficient_coverage",
      backupSnapshotBoundary: null,
      cloudCommittedBoundary: null,
      oldHostBoundary: null,
      knownMissingTransactionGroupIds: [],
      unknownCoverageIntervals: [],
      documentNumbering: {
        farmerSafeContinuationProven: false,
        traderSafeContinuationProven: false,
        paymentSafeContinuationProven: false,
        billingBlockedUntilNumberingDecision: true,
        message: "legacy assessment without evidence",
        // intentionally omit evidence — pre-Phase-39 shape
      },
      cloudReconstructionSupported: false,
      activationAllowed: false,
      blockingReasons: ["legacy"],
      plainLanguageSummary: "Outdated assessment.",
    } as unknown as RecoveryJournalRecord["assessment"];
    writeRecoveryJournal(root, record);
    const active = readActiveRecoveryJournal(root);
    expect(active?.assessment).toBeNull();
    expect(active?.errorMessage).toBe(
      "Stored assessment is outdated; run Prepare & assess again.",
    );
  });
});
