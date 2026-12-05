import type {
  RecoveryAssessment,
  RecoveryAssessmentClassification,
  RecoveryDocumentNumberSequenceEvidence,
} from "@polivo/contracts";
import {
  listOutboxGroupsThroughSequence,
  openExistingDatabase,
  readSnapshotBoundaries,
  tryGetSyncStreamState,
  type LocalDatabase,
} from "@polivo/db-local";

export type CloudBoundaryInput = {
  committedCursor: number | null;
  sourceStreamId: string | null;
  streamGeneration: number | null;
  /** When true, cloud reports groups beyond candidate that cannot be reconstructed locally. */
  hasEventsBeyondCandidate: boolean;
  conflictingEventIds: string[];
};

export type OldHostBoundaryInput = {
  available: boolean;
  outboxMaxSequence: number | null;
};

export type DocumentNumberingEvidenceResult = {
  farmerSafeContinuationProven: boolean;
  traderSafeContinuationProven: boolean;
  paymentSafeContinuationProven: boolean;
  evidence: {
    farmer: RecoveryDocumentNumberSequenceEvidence;
    trader: RecoveryDocumentNumberSequenceEvidence;
    payment: RecoveryDocumentNumberSequenceEvidence;
  };
  message: string;
};

/**
 * Produce a recovery assessment. Cloud-ahead reconstruction from reporting
 * projections is explicitly unsupported (ADR 0026 / 0021 / 0023).
 */
export function assessRecoveryCandidate(input: {
  candidateDbPath: string;
  liveDatabase: LocalDatabase | null;
  cloud: CloudBoundaryInput | null;
  oldHost: OldHostBoundaryInput | null;
  documentNumberingEvidence: DocumentNumberingEvidenceResult;
}): RecoveryAssessment {
  const candidate = openExistingDatabase(input.candidateDbPath);
  try {
    const bounds = readSnapshotBoundaries(candidate);
    const stream = tryGetSyncStreamState(candidate, bounds.stallId ?? "");
    const candidateCursor = stream?.acknowledgedCursor ?? bounds.syncCommittedCursor ?? 0;
    const candidateTail = bounds.outboxMaxSequence ?? candidateCursor;

    const unsynced = listOutboxGroupsThroughSequence(
      candidate,
      bounds.stallId ?? "",
      candidateTail,
    ).filter((g) => g.ackState !== "acknowledged");

    let classification: RecoveryAssessmentClassification = "equal_verified_prefix";
    const blockingReasons: string[] = [];
    const knownMissing: string[] = [];
    const unknownCoverage: RecoveryAssessment["unknownCoverageIntervals"] = [];

    const cloudCursor = input.cloud?.committedCursor ?? null;

    if (input.cloud?.conflictingEventIds.length) {
      classification = "content_or_lineage_conflict";
      blockingReasons.push(
        "Event content or lineage conflict detected. Do not merge with last-write-wins.",
      );
      for (const id of input.cloud.conflictingEventIds.slice(0, 50)) {
        knownMissing.push(id);
      }
    } else if (input.oldHost?.available && (input.oldHost.outboxMaxSequence ?? 0) > candidateTail) {
      classification = "old_host_ahead";
      blockingReasons.push(
        "The old host has newer unsynchronized transactions than the backup. Isolate and preserve that data before activation.",
      );
      unknownCoverage.push({
        description: "Old host may hold transactions after the backup boundary.",
        fromSequence: candidateTail + 1,
        toSequence: input.oldHost.outboxMaxSequence,
      });
    } else if (cloudCursor !== null && cloudCursor > candidateTail) {
      classification = "cloud_ahead";
      // ADR 0026: reporting projections are not a reconstruct path.
      blockingReasons.push(
        "Cloud contains transactions absent from the candidate. Complete local reconstruction from retained authoritative records is not supported; activation is blocked.",
      );
      unknownCoverage.push({
        description:
          "Cloud is ahead of the candidate; number of missing local transactions may be unknown without a complete retained event reconstruct path.",
        fromSequence: candidateTail + 1,
        toSequence: cloudCursor,
      });
    } else if (input.cloud?.hasEventsBeyondCandidate) {
      classification = "insufficient_coverage";
      blockingReasons.push("Coverage is insufficient to establish completeness.");
    } else if (unsynced.length > 0 || candidateTail > (cloudCursor ?? candidateTail)) {
      classification = "candidate_ahead";
    } else {
      classification = "equal_verified_prefix";
    }

    const numberingBlocked =
      !input.documentNumberingEvidence.farmerSafeContinuationProven ||
      !input.documentNumberingEvidence.traderSafeContinuationProven ||
      !input.documentNumberingEvidence.paymentSafeContinuationProven;

    if (numberingBlocked) {
      blockingReasons.push(input.documentNumberingEvidence.message);
    }

    const activationAllowed =
      blockingReasons.length === 0 &&
      (classification === "equal_verified_prefix" || classification === "candidate_ahead");

    const plainLanguageSummary = activationAllowed
      ? classification === "candidate_ahead"
        ? "The backup contains unsynchronized transactions that cloud has not accepted yet. They can be uploaded with original identities after cutover. Candidate verified is not the same as ready to resume billing."
        : "Candidate and cloud agree at a verified common prefix. Review the plan before cutover. Candidate verified is not the same as ready to resume billing."
      : `Recovery is blocked: ${blockingReasons.join(" ")}`;

    return {
      classification,
      backupSnapshotBoundary: {
        outboxMaxSequence: bounds.outboxMaxSequence,
        syncCommittedCursor: bounds.syncCommittedCursor,
        configAccessRevision: bounds.configAccessRevision,
        databaseSchemaVersion: bounds.schemaVersion,
      },
      cloudCommittedBoundary: input.cloud
        ? {
            committedCursor: input.cloud.committedCursor,
            sourceStreamId: input.cloud.sourceStreamId,
            streamGeneration: input.cloud.streamGeneration,
          }
        : null,
      oldHostBoundary: input.oldHost
        ? {
            outboxMaxSequence: input.oldHost.outboxMaxSequence,
            available: input.oldHost.available,
          }
        : null,
      knownMissingTransactionGroupIds: knownMissing,
      unknownCoverageIntervals: unknownCoverage,
      documentNumbering: {
        farmerSafeContinuationProven:
          input.documentNumberingEvidence.farmerSafeContinuationProven,
        traderSafeContinuationProven:
          input.documentNumberingEvidence.traderSafeContinuationProven,
        paymentSafeContinuationProven:
          input.documentNumberingEvidence.paymentSafeContinuationProven,
        billingBlockedUntilNumberingDecision: numberingBlocked,
        message: numberingBlocked
          ? input.documentNumberingEvidence.message
          : "Document numbering continuation is supported by verified evidence.",
        evidence: input.documentNumberingEvidence.evidence,
      },
      cloudReconstructionSupported: false,
      activationAllowed,
      blockingReasons,
      plainLanguageSummary,
    };
  } finally {
    candidate.close();
  }
}

function classifySequenceEvidence(input: {
  label: string;
  candidateNext: number | null;
  liveNext: number | null;
  cloudMax: number | null;
}): RecoveryDocumentNumberSequenceEvidence {
  const base = {
    candidateNext: input.candidateNext,
    liveNext: input.liveNext,
    cloudMax: input.cloudMax,
  };
  if (input.candidateNext === null) {
    return {
      ...base,
      status: "missing_candidate",
      detail: `${input.label}: candidate sequence missing.`,
    };
  }
  if (input.cloudMax === null) {
    return {
      ...base,
      status: "missing_cloud",
      detail: `${input.label}: cloud numbering evidence unavailable.`,
    };
  }
  // cloudMax is max issued document number; next must be strictly greater.
  if (input.candidateNext <= input.cloudMax) {
    return {
      ...base,
      status: "conflict_cloud_ahead",
      detail: `${input.label}: cloud max issued ${input.cloudMax} is at or ahead of candidate next ${input.candidateNext}.`,
    };
  }
  if (input.liveNext !== null && input.candidateNext < input.liveNext) {
    return {
      ...base,
      status: "conflict_live_ahead",
      detail: `${input.label}: live next ${input.liveNext} is ahead of candidate next ${input.candidateNext}.`,
    };
  }
  return {
    ...base,
    status: "proven",
    detail: `${input.label}: candidate next ${input.candidateNext} is ahead of cloud max issued ${input.cloudMax}.`,
  };
}

/**
 * Prove numbering continuation only when live (or cloud) evidence cannot show
 * later issuance than the candidate sequences. Incomplete evidence → not proven.
 * Always returns per-sequence evidence for operator visibility.
 */
export function evaluateDocumentNumberingEvidence(input: {
  candidateDb: LocalDatabase;
  liveDb: LocalDatabase | null;
  cloudMaxFarmerBill: number | null;
  cloudMaxTraderBill: number | null;
  cloudMaxPaymentRef: number | null;
}): DocumentNumberingEvidenceResult {
  const readNext = (db: LocalDatabase, table: string, typeCol: string, type: string): number | null => {
    try {
      const row = db.db
        .prepare(`SELECT next_value AS v FROM ${table} WHERE ${typeCol} = ? LIMIT 1`)
        .get(type) as { v?: number } | undefined;
      return row?.v === undefined ? null : Number(row.v);
    } catch {
      return null;
    }
  };

  const candFarmer = readNext(input.candidateDb, "bill_sequences", "bill_type", "farmer");
  const candTrader = readNext(input.candidateDb, "bill_sequences", "bill_type", "trader");
  const candPay = readNext(input.candidateDb, "payment_sequences", "payment_type", "receipt");

  const liveFarmer = input.liveDb
    ? readNext(input.liveDb, "bill_sequences", "bill_type", "farmer")
    : null;
  const liveTrader = input.liveDb
    ? readNext(input.liveDb, "bill_sequences", "bill_type", "trader")
    : null;
  const livePay = input.liveDb
    ? readNext(input.liveDb, "payment_sequences", "payment_type", "receipt")
    : null;

  const farmer = classifySequenceEvidence({
    label: "Farmer",
    candidateNext: candFarmer,
    liveNext: liveFarmer,
    cloudMax: input.cloudMaxFarmerBill,
  });
  const trader = classifySequenceEvidence({
    label: "Trader",
    candidateNext: candTrader,
    liveNext: liveTrader,
    cloudMax: input.cloudMaxTraderBill,
  });
  const payment = classifySequenceEvidence({
    label: "Payment",
    candidateNext: candPay,
    liveNext: livePay,
    cloudMax: input.cloudMaxPaymentRef,
  });

  const farmerSafeContinuationProven = farmer.status === "proven";
  const traderSafeContinuationProven = trader.status === "proven";
  const paymentSafeContinuationProven = payment.status === "proven";

  const unproven = [farmer, trader, payment].filter((e) => e.status !== "proven");
  const message =
    unproven.length === 0
      ? "Document numbering continuation is supported by verified evidence."
      : `Safe document-number continuation is not proven. ${unproven
          .map((e) => e.detail)
          .join(" ")} Billing remains blocked.`.slice(0, 1024);

  return {
    farmerSafeContinuationProven,
    traderSafeContinuationProven,
    paymentSafeContinuationProven,
    evidence: { farmer, trader, payment },
    message,
  };
}
