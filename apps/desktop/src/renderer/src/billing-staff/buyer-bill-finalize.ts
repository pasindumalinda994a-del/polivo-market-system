import type {
  EligibleObligationsResponse,
  PaymentPreviewResponse,
  PaymentStatus,
  SalePreviewResponse,
  TraderBillRecordDto,
} from "@polivo/contracts";

import { commitWithRecovery } from "../payments/payment-commit";
import { allocationsFromPreview } from "../payments/payment-format";
import type { BuyerBillAcceptedLine } from "./buyer-bill-draft";
import { draftHasTemporaryParty } from "./buyer-bill-draft";
import { findObligationForBill, parseEnteredAmountMinor } from "./bill-to-bill-settlement";

/** Layout B modes for Phase 43F finalization and posted view. */
export type BuyerBillViewMode = "draft" | "confirm" | "pending" | "posted" | "outcome_unknown";

export type FinalizeIntent = "finish" | "finish_and_print";

export type FinalizePreconditionInput = {
  canFinalize: boolean;
  hostAvailable: boolean;
  signedIn: boolean;
  saleId: string | null;
  revision: number | null;
  buyer: { registrationClassification?: "permanent" | "temporary" } | null;
  lines: readonly BuyerBillAcceptedLine[];
  entryDirty: boolean;
  busy: boolean;
};

export type FinalizePreconditionResult = { ok: true } | { ok: false; message: string };

export const TEMPORARY_FINALIZE_BLOCKED_MESSAGE =
  "Temporary parties cannot be finalized yet. Use a registered buyer and farmer, or wait for temporary financial linkage.";

export const EMPTY_DRAFT_FINALIZE_MESSAGE =
  "Add at least one accepted draft line before finishing.";

export const UNSAVED_LINE_FINALIZE_MESSAGE =
  "Finish or clear the in-progress line before finalizing.";

/**
 * Local UI gate before calling preview/finalize.
 * Stall-service remains authoritative for fingerprint, revision, and party state.
 */
export function checkFinalizePreconditions(
  input: FinalizePreconditionInput,
): FinalizePreconditionResult {
  if (!input.hostAvailable) {
    return { ok: false, message: "Stall service unreachable. Finalization is disabled." };
  }
  if (!input.signedIn) {
    return { ok: false, message: "Sign in is required before finalizing." };
  }
  if (!input.canFinalize) {
    return { ok: false, message: "Missing bills.finalize capability." };
  }
  if (input.busy) {
    return { ok: false, message: "Another draft operation is still in progress." };
  }
  if (!input.saleId || input.revision === null) {
    return { ok: false, message: "Save the draft before finalizing." };
  }
  if (!input.buyer) {
    return { ok: false, message: "Select a buyer before finalizing." };
  }
  if (input.entryDirty) {
    return { ok: false, message: UNSAVED_LINE_FINALIZE_MESSAGE };
  }
  if (input.lines.length === 0) {
    return { ok: false, message: EMPTY_DRAFT_FINALIZE_MESSAGE };
  }
  if (draftHasTemporaryParty(input.buyer, input.lines)) {
    return { ok: false, message: TEMPORARY_FINALIZE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

export type FinalizeConfirmSummary = {
  buyerShortCode: string;
  buyerDisplayName: string;
  workingDate: string;
  draftReference: string;
  lineCount: number;
  totalBillingWeightHundredths: number;
  vegetableSubtotalMinor: number;
  manRentMinor: number;
  packageQuantity: number;
  packagingRentPreviewMinor: number;
  unroundedTotalMinor: number | null;
  roundingAdjustmentMinor: number | null;
  finalTotalMinor: number;
  /** Snapshot before the operator types. The confirm field overrides this. */
  receivedNowMinor: number;
  outstandingAfterFinalizationMinor: number;
  readyToFinalize: boolean;
  issues: string[];
  calculationFingerprint: string | null;
  draftRevision: number;
};

export function buildFinalizeConfirmSummary(input: {
  buyerShortCode: string;
  buyerDisplayName: string;
  workingDate: string;
  draftReference: string;
  lines: readonly BuyerBillAcceptedLine[];
  preview: SalePreviewResponse;
  packagingRentPreviewMinor: number;
  buyer?: { registrationClassification?: "permanent" | "temporary" } | null;
}): FinalizeConfirmSummary {
  const totalBillingWeightHundredths = input.lines.reduce(
    (sum, line) => sum + line.netWeightHundredths,
    0,
  );
  const vegetableSubtotalMinor = input.lines.reduce(
    (sum, line) => sum + line.vegetableValueMinor,
    0,
  );
  const packageQuantity = input.lines.reduce((sum, line) => sum + line.packageQuantity, 0);
  const finalTotalMinor = input.preview.totalTraderPaysMinor ?? 0;
  const temporaryBlocked = draftHasTemporaryParty(input.buyer ?? null, input.lines);
  const issues = input.preview.issues.map((issue) => issue.message);
  if (temporaryBlocked) {
    issues.push(TEMPORARY_FINALIZE_BLOCKED_MESSAGE);
  }
  return {
    buyerShortCode: input.buyerShortCode,
    buyerDisplayName: input.buyerDisplayName,
    workingDate: input.workingDate,
    draftReference: input.draftReference,
    lineCount: input.lines.length,
    totalBillingWeightHundredths,
    vegetableSubtotalMinor,
    manRentMinor: input.preview.manRentMinor ?? 0,
    packageQuantity,
    packagingRentPreviewMinor: input.preview.packagingRentMinor ?? input.packagingRentPreviewMinor,
    // Decision 03 nearest-rupee remains preview-only; ADR total is authoritative.
    unroundedTotalMinor: null,
    roundingAdjustmentMinor: null,
    finalTotalMinor,
    receivedNowMinor: 0,
    outstandingAfterFinalizationMinor: finalTotalMinor,
    readyToFinalize: input.preview.readyToFinalize && !temporaryBlocked,
    issues,
    calculationFingerprint: temporaryBlocked ? null : input.preview.calculationFingerprint,
    draftRevision: input.preview.draftRevision,
  };
}

export const AMOUNT_RECEIVED_ABOVE_TOTAL_MESSAGE =
  "Amount received today cannot be more than the bill total. Use Receive payment for extra money.";

export const AMOUNT_RECEIVED_INVALID_MESSAGE =
  "Enter the amount received today as rupees, such as 80 or 80.50.";

export type AmountReceivedToday =
  | { ok: true; receivedNowMinor: number; outstandingAfterFinalizationMinor: number }
  | { ok: false; message: string };

/** Blank or zero means the bill stays unpaid. A positive amount cannot exceed the ADR total. */
export function resolveAmountReceivedToday(
  text: string,
  finalTotalMinor: number,
): AmountReceivedToday {
  const trimmed = text.trim();
  if (trimmed === "" || trimmed === "0" || trimmed === "0.0" || trimmed === "0.00") {
    return {
      ok: true,
      receivedNowMinor: 0,
      outstandingAfterFinalizationMinor: finalTotalMinor,
    };
  }
  const receivedNowMinor = parseEnteredAmountMinor(trimmed);
  if (receivedNowMinor === null) {
    return { ok: false, message: AMOUNT_RECEIVED_INVALID_MESSAGE };
  }
  if (receivedNowMinor > finalTotalMinor) {
    return { ok: false, message: AMOUNT_RECEIVED_ABOVE_TOTAL_MESSAGE };
  }
  return {
    ok: true,
    receivedNowMinor,
    outstandingAfterFinalizationMinor: finalTotalMinor - receivedNowMinor,
  };
}

/**
 * After the buyer bill exists, post a cash receipt allocated only to that bill.
 * Does not finalize the sale and does not print.
 */
export async function postCurrentBillCashReceipt(input: {
  partyId: string;
  billId: string;
  amountMinor: number;
  businessDate: string;
  idempotencyKey: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!window.polivoPayments) {
    return { ok: false, message: "Payments bridge is unavailable." };
  }
  const listed = await window.polivoPayments.listObligations({
    partyKind: "trader",
    partyId: input.partyId,
    direction: "receive",
  });
  if (!listed.ok) {
    return { ok: false, message: listed.message };
  }
  const obligations = (listed.data as EligibleObligationsResponse).obligations ?? [];
  const obligation = findObligationForBill(obligations, input.billId);
  if (!obligation) {
    return {
      ok: false,
      message:
        "The new bill is not ready to receive against yet. Use Receive payment on the posted bill.",
    };
  }
  if (input.amountMinor > obligation.remainingMinor) {
    return {
      ok: false,
      message:
        "Amount received today is more than this bill still owes. Use Receive payment to split it.",
    };
  }
  const previewResult = await window.polivoPayments.preview({
    partyKind: "trader",
    partyId: input.partyId,
    direction: "receive",
    method: "cash",
    amountMinor: input.amountMinor,
    businessDate: input.businessDate,
    allocations: [
      {
        obligationKind: obligation.obligationKind,
        targetId: obligation.targetId,
        appliedAmountMinor: input.amountMinor,
      },
    ],
  });
  if (!previewResult.ok) {
    return { ok: false, message: previewResult.message };
  }
  const preview = previewResult.data as PaymentPreviewResponse;
  if (preview.blockingErrors.length > 0) {
    return { ok: false, message: preview.blockingErrors.join(" ") };
  }
  const outcome = await commitWithRecovery({
    kind: "post",
    idempotencyKey: input.idempotencyKey,
    startedAt: new Date().toISOString(),
    partyKind: preview.partyKind,
    partyId: preview.partyId,
    direction: preview.direction,
    paymentId: null,
    previewFingerprint: preview.previewFingerprint,
    payload: {
      partyKind: preview.partyKind,
      partyId: preview.partyId,
      direction: preview.direction,
      method: preview.method,
      amountMinor: preview.amountMinor,
      businessDate: preview.businessDate,
      allocations: allocationsFromPreview(preview.allocations),
      previewFingerprint: preview.previewFingerprint,
    },
  });
  if (outcome.status === "ok" || outcome.status === "recovered") {
    return { ok: true };
  }
  return { ok: false, message: outcome.message };
}

/** Map authoritative paymentStatus to Layout B settlement labels. */
export function settlementLabelFromPaymentStatus(status: PaymentStatus): string {
  switch (status) {
    case "unpaid":
      return "UNPAID";
    case "partially_paid":
      return "PARTIALLY PAID";
    case "fully_paid":
      return "FULLY PAID";
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

/**
 * Phase 22 trader bills expose paymentStatus without settled amounts on the DTO.
 * Until 43H settlement reads are wired into Layout B:
 * - unpaid ⇒ full outstanding
 * - fully_paid ⇒ zero outstanding
 * - partially_paid ⇒ unknown (do not invent an amount)
 */
export function postedBillOutstandingMinor(bill: TraderBillRecordDto): number | null {
  if (bill.paymentStatus === "unpaid") {
    return bill.totalAmountMinor;
  }
  if (bill.paymentStatus === "fully_paid") {
    return 0;
  }
  return null;
}

export function postedBillSettledMinor(bill: TraderBillRecordDto): number | null {
  const outstanding = postedBillOutstandingMinor(bill);
  if (outstanding === null) {
    return null;
  }
  return bill.totalAmountMinor - outstanding;
}
