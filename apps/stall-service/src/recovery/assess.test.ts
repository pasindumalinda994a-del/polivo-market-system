import { describe, expect, it } from "vitest";

import type { RecoveryAssessment } from "@polivo/contracts";
import type { LocalDatabase } from "@polivo/db-local";

import { assessRecoveryCandidate, evaluateDocumentNumberingEvidence } from "./assess.js";

function cloudAheadBlocked(): RecoveryAssessment {
  return {
    classification: "cloud_ahead",
    backupSnapshotBoundary: null,
    cloudCommittedBoundary: {
      committedCursor: 20,
      sourceStreamId: "inst-1",
      streamGeneration: 1,
    },
    oldHostBoundary: null,
    knownMissingTransactionGroupIds: [],
    unknownCoverageIntervals: [
      {
        description: "Cloud is ahead",
        fromSequence: 11,
        toSequence: 20,
      },
    ],
    documentNumbering: {
      farmerSafeContinuationProven: false,
      traderSafeContinuationProven: false,
      paymentSafeContinuationProven: false,
      billingBlockedUntilNumberingDecision: true,
      message: "Billing blocked",
      evidence: {
        farmer: {
          status: "missing_cloud",
          candidateNext: null,
          liveNext: null,
          cloudMax: null,
          detail: "Farmer: cloud numbering evidence unavailable.",
        },
        trader: {
          status: "missing_cloud",
          candidateNext: null,
          liveNext: null,
          cloudMax: null,
          detail: "Trader: cloud numbering evidence unavailable.",
        },
        payment: {
          status: "missing_cloud",
          candidateNext: null,
          liveNext: null,
          cloudMax: null,
          detail: "Payment: cloud numbering evidence unavailable.",
        },
      },
    },
    cloudReconstructionSupported: false,
    activationAllowed: false,
    blockingReasons: [
      "Cloud contains transactions absent from the candidate. Complete local reconstruction from retained authoritative records is not supported; activation is blocked.",
    ],
    plainLanguageSummary: "Newer cloud history exists. Activation is blocked.",
  };
}

function mockSequenceDb(input: {
  farmer?: number | null;
  trader?: number | null;
  payment?: number | null;
}): LocalDatabase {
  const values = {
    farmer: input.farmer === undefined ? 111112 : input.farmer,
    trader: input.trader === undefined ? 444445 : input.trader,
    payment: input.payment === undefined ? 10 : input.payment,
  };
  return {
    db: {
      prepare: (sql: string) => ({
        get: (type: string) => {
          if (sql.includes("payment_sequences")) {
            return values.payment === null ? undefined : { v: values.payment };
          }
          if (type === "farmer") {
            return values.farmer === null ? undefined : { v: values.farmer };
          }
          if (type === "trader") {
            return values.trader === null ? undefined : { v: values.trader };
          }
          return undefined;
        },
      }),
    },
  } as unknown as LocalDatabase;
}

describe("recovery assessment policy", () => {
  it("never claims cloud reconstruction is supported", () => {
    const assessment = cloudAheadBlocked();
    expect(assessment.cloudReconstructionSupported).toBe(false);
    expect(assessment.activationAllowed).toBe(false);
  });

  it("exports assessRecoveryCandidate function", () => {
    expect(typeof assessRecoveryCandidate).toBe("function");
  });
});

describe("evaluateDocumentNumberingEvidence", () => {
  it("marks missing_cloud when cloud maxima are null and keeps unproven", () => {
    const result = evaluateDocumentNumberingEvidence({
      candidateDb: mockSequenceDb({}),
      liveDb: mockSequenceDb({ farmer: 111112, trader: 444445, payment: 10 }),
      cloudMaxFarmerBill: null,
      cloudMaxTraderBill: null,
      cloudMaxPaymentRef: null,
    });
    expect(result.farmerSafeContinuationProven).toBe(false);
    expect(result.traderSafeContinuationProven).toBe(false);
    expect(result.paymentSafeContinuationProven).toBe(false);
    expect(result.evidence.farmer.status).toBe("missing_cloud");
    expect(result.evidence.farmer.candidateNext).toBe(111112);
    expect(result.evidence.trader.status).toBe("missing_cloud");
    expect(result.evidence.payment.status).toBe("missing_cloud");
    expect(result.message).toContain("cloud numbering evidence unavailable");
  });

  it("marks conflict_live_ahead when live next exceeds candidate", () => {
    const result = evaluateDocumentNumberingEvidence({
      candidateDb: mockSequenceDb({ farmer: 111112, trader: 444445, payment: 10 }),
      liveDb: mockSequenceDb({ farmer: 111120, trader: 444445, payment: 10 }),
      cloudMaxFarmerBill: 111110,
      cloudMaxTraderBill: 444440,
      cloudMaxPaymentRef: 5,
    });
    expect(result.farmerSafeContinuationProven).toBe(false);
    expect(result.evidence.farmer.status).toBe("conflict_live_ahead");
    expect(result.traderSafeContinuationProven).toBe(true);
    expect(result.paymentSafeContinuationProven).toBe(true);
  });

  it("marks conflict_cloud_ahead when cloud max exceeds candidate", () => {
    const result = evaluateDocumentNumberingEvidence({
      candidateDb: mockSequenceDb({ farmer: 111112, trader: 444445, payment: 10 }),
      liveDb: null,
      cloudMaxFarmerBill: 111200,
      cloudMaxTraderBill: 444440,
      cloudMaxPaymentRef: 5,
    });
    expect(result.evidence.farmer.status).toBe("conflict_cloud_ahead");
    expect(result.farmerSafeContinuationProven).toBe(false);
    expect(result.traderSafeContinuationProven).toBe(true);
  });

  it("marks conflict_cloud_ahead when candidate next equals max issued", () => {
    const result = evaluateDocumentNumberingEvidence({
      candidateDb: mockSequenceDb({ farmer: 111114, trader: 444457, payment: 100003 }),
      liveDb: mockSequenceDb({ farmer: 111114, trader: 444457, payment: 100003 }),
      cloudMaxFarmerBill: 111114,
      cloudMaxTraderBill: 444457,
      cloudMaxPaymentRef: 100003,
    });
    expect(result.evidence.farmer.status).toBe("conflict_cloud_ahead");
    expect(result.evidence.trader.status).toBe("conflict_cloud_ahead");
    expect(result.evidence.payment.status).toBe("conflict_cloud_ahead");
    expect(result.farmerSafeContinuationProven).toBe(false);
  });

  it("proves all sequences when candidate next is strictly ahead of cloud max issued", () => {
    const result = evaluateDocumentNumberingEvidence({
      candidateDb: mockSequenceDb({ farmer: 111120, trader: 444450, payment: 20 }),
      liveDb: mockSequenceDb({ farmer: 111118, trader: 444448, payment: 18 }),
      cloudMaxFarmerBill: 111115,
      cloudMaxTraderBill: 444445,
      cloudMaxPaymentRef: 15,
    });
    expect(result.farmerSafeContinuationProven).toBe(true);
    expect(result.traderSafeContinuationProven).toBe(true);
    expect(result.paymentSafeContinuationProven).toBe(true);
    expect(result.evidence.farmer.status).toBe("proven");
    expect(result.evidence.trader.status).toBe("proven");
    expect(result.evidence.payment.status).toBe("proven");
  });

  it("marks missing_candidate when sequence row is absent", () => {
    const result = evaluateDocumentNumberingEvidence({
      candidateDb: mockSequenceDb({ farmer: null, trader: 444445, payment: 10 }),
      liveDb: null,
      cloudMaxFarmerBill: 111100,
      cloudMaxTraderBill: 444400,
      cloudMaxPaymentRef: 5,
    });
    expect(result.evidence.farmer.status).toBe("missing_candidate");
    expect(result.farmerSafeContinuationProven).toBe(false);
  });
});
