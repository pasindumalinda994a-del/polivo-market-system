import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  allowedActionsForState,
  ensureRecoveryRoot,
  writeMaintenanceLock,
  writeRecoveryJournal,
  type RecoveryJournalRecord,
} from "./journal.js";
import { assertBusinessWritesAllowed, isBillingBlocked } from "./mutation-gate.js";

const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("recovery mutation gate", () => {
  it("rejects business writes while maintenance lock is held", () => {
    const root = mkdtempSync(join(tmpdir(), "polivo-recovery-gate-"));
    roots.push(root);
    ensureRecoveryRoot(root);
    writeMaintenanceLock(root, {
      recoveryJobId: "job-1",
      acquiredAt: new Date().toISOString(),
      reason: "recovery_cutover",
    });
    expect(() => assertBusinessWritesAllowed(root)).toThrow(/maintenance/i);
  });

  it("reports billing blocked from journal numbering flag", () => {
    const root = mkdtempSync(join(tmpdir(), "polivo-recovery-gate-"));
    roots.push(root);
    ensureRecoveryRoot(root);
    const now = new Date().toISOString();
    const record: RecoveryJournalRecord = {
      protocolVersion: "1",
      recoveryJobId: "job-2",
      scenario: "existing_host_older_backup",
      state: "activated",
      stallId: "s",
      tenantId: "t",
      backupId: "b",
      backupChecksumSha256: "c".repeat(64),
      artifactSource: "local",
      artifactPath: null,
      candidateDir: null,
      candidateDbPath: null,
      preMigrationCandidatePath: null,
      preservedLiveDbPath: null,
      destinationHostDeviceId: null,
      expectedAuthorityRevision: null,
      planFingerprint: null,
      oldHostIsolationAttested: false,
      maintenanceActive: false,
      recoveryModeActive: false,
      billingBlockedForNumbering: true,
      failureStage: null,
      errorCode: null,
      errorMessage: null,
      allowedNextActions: allowedActionsForState("activated"),
      assessment: null,
      validationResults: {},
      cutoverProgress: {},
      actorStaffId: null,
      actorDeviceId: null,
      createdAt: now,
      updatedAt: now,
    };
    writeRecoveryJournal(root, record);
    expect(isBillingBlocked(root)).toBe(true);
  });
});
