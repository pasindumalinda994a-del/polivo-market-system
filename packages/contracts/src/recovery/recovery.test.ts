import { describe, expect, it } from "vitest";

import { buildNumberingBoundaryPossessionMessage } from "../sync/reconcile-possession.js";

import {
  RECOVERY_JOB_STATES,
  RECOVERY_PROTOCOL_VERSION,
  recoveryAssessmentSchema,
  recoveryJobStateSchema,
  recoveryNumberingBoundaryResponseSchema,
  recoveryScenarioSchema,
  recoveryStartRequestSchema,
} from "./index.js";

describe("recovery contracts", () => {
  it("locks protocol version and job states", () => {
    expect(RECOVERY_PROTOCOL_VERSION).toBe("1");
    expect(RECOVERY_JOB_STATES).toContain("ready_for_cutover");
    expect(RECOVERY_JOB_STATES).toContain("activated");
    expect(recoveryJobStateSchema.parse("blocked")).toBe("blocked");
    expect(() => recoveryJobStateSchema.parse("force_ignore")).toThrow();
  });

  it("accepts supported scenarios only", () => {
    expect(recoveryScenarioSchema.parse("verification_only")).toBe("verification_only");
    expect(() => recoveryScenarioSchema.parse("force_restore")).toThrow();
  });

  it("requires cloudReconstructionSupported false and validates assessment", () => {
    const assessment = recoveryAssessmentSchema.parse({
      classification: "cloud_ahead",
      backupSnapshotBoundary: null,
      cloudCommittedBoundary: {
        committedCursor: 10,
        sourceStreamId: "inst-1",
        streamGeneration: 1,
      },
      oldHostBoundary: null,
      knownMissingTransactionGroupIds: [],
      unknownCoverageIntervals: [
        { description: "Cloud has events after backup; reconstruction unsupported", fromSequence: 5, toSequence: 10 },
      ],
      documentNumbering: {
        farmerSafeContinuationProven: false,
        traderSafeContinuationProven: false,
        paymentSafeContinuationProven: false,
        billingBlockedUntilNumberingDecision: true,
        message: "Billing remains blocked until numbering evidence is proven.",
        evidence: {
          farmer: {
            status: "missing_cloud",
            candidateNext: 111112,
            liveNext: 111112,
            cloudMax: null,
            detail: "Farmer: cloud numbering evidence unavailable.",
          },
          trader: {
            status: "missing_cloud",
            candidateNext: 444445,
            liveNext: 444445,
            cloudMax: null,
            detail: "Trader: cloud numbering evidence unavailable.",
          },
          payment: {
            status: "missing_cloud",
            candidateNext: 1,
            liveNext: null,
            cloudMax: null,
            detail: "Payment: cloud numbering evidence unavailable.",
          },
        },
      },
      cloudReconstructionSupported: false,
      activationAllowed: false,
      blockingReasons: ["Cloud ahead without reconstructable retained events."],
      plainLanguageSummary: "Newer cloud history exists. Activation is blocked.",
    });
    expect(assessment.activationAllowed).toBe(false);
    expect(assessment.cloudReconstructionSupported).toBe(false);
  });

  it("builds stable numbering-boundary possession messages", () => {
    const message = buildNumberingBoundaryPossessionMessage({
      tenantId: "tenant-1",
      deviceId: "device-1",
      installationId: "inst-1",
      credentialVersion: 2,
      requestId: "req-1",
      bodySha256: "abc",
      signedAt: "2026-11-26T00:00:00.000Z",
    });
    expect(message.startsWith("polivo-recovery-numbering-boundary-v1\n")).toBe(true);
    expect(
      recoveryNumberingBoundaryResponseSchema.parse({
        stallId: "tenant-1",
        maxFarmerBillNumber: 0,
        maxTraderBillNumber: 111113,
        maxPaymentReferenceNumber: 100002,
        observedAt: "2026-11-26T00:00:00.000Z",
      }).maxTraderBillNumber,
    ).toBe(111113);
  });

  it("validates start request", () => {
    const parsed = recoveryStartRequestSchema.parse({
      protocolVersion: "1",
      scenario: "existing_host_current_backup",
      backupId: "backup-1",
      artifactSource: "local",
      idempotencyKey: "idem-1",
    });
    expect(parsed.backupId).toBe("backup-1");
  });
});
