import type { PaymentStatus, SalePreviewResponse, TraderBillRecordDto } from "@polivo/contracts";

import type { BuyerBillAcceptedLine } from "./buyer-bill-draft";
import { isTemporaryParty } from "./buyer-bill-draft";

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

export type FinalizePreconditionResult =
  | { ok: true }
  | { ok: false; message: string };

export const TEMPORARY_FINALIZE_BLOCKED_MESSAGE =
  "Temporary parties cannot be finalized yet. Use a registered buyer and farmer, or wait for temporary financial linkage.";

export const EMPTY_DRAFT_FINALIZE_MESSAGE = "Add at least one accepted draft line before finishing.";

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
  if (isTemporaryParty(input.buyer)) {
    return { ok: false, message: TEMPORARY_FINALIZE_BLOCKED_MESSAGE };
  }
  if (input.entryDirty) {
    return { ok: false, message: UNSAVED_LINE_FINALIZE_MESSAGE };
  }
  if (input.lines.length === 0) {
    return { ok: false, message: EMPTY_DRAFT_FINALIZE_MESSAGE };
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
  packageQuantity: number;
  packagingRentPreviewMinor: number;
  unroundedTotalMinor: number | null;
  roundingAdjustmentMinor: number | null;
  finalTotalMinor: number;
  receivedNowMinor: 0;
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
  return {
    buyerShortCode: input.buyerShortCode,
    buyerDisplayName: input.buyerDisplayName,
    workingDate: input.workingDate,
    draftReference: input.draftReference,
    lineCount: input.lines.length,
    totalBillingWeightHundredths,
    vegetableSubtotalMinor,
    packageQuantity,
    packagingRentPreviewMinor: input.packagingRentPreviewMinor,
    // Decision 03 nearest-rupee remains preview-only; ADR total is authoritative.
    unroundedTotalMinor: null,
    roundingAdjustmentMinor: null,
    finalTotalMinor,
    receivedNowMinor: 0,
    outstandingAfterFinalizationMinor: finalTotalMinor,
    readyToFinalize: input.preview.readyToFinalize,
    issues: input.preview.issues.map((issue) => issue.message),
    calculationFingerprint: input.preview.calculationFingerprint,
    draftRevision: input.preview.draftRevision,
  };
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
