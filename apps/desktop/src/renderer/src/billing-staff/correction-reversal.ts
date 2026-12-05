import type {
  BillHistoryChainDetailDto,
  SaleCorrectionPreviewResponse,
} from "@polivo/contracts";

import {
  MISSING_CANCEL_CAPABILITY_MESSAGE,
  MISSING_CORRECT_CAPABILITY_MESSAGE,
  MISSING_REVERSE_CAPABILITY_MESSAGE,
  STALL_LOSS_BLOCKED_MESSAGE,
} from "./history-documents";

export type CorrectionMode =
  | "buyer_correction"
  | "farmer_correction"
  | "bill_cancellation"
  | "payment_reversal"
  | "allocation_resolution";

export type CorrectionTarget =
  | {
      kind: "sale";
      saleId: string;
      billId: string;
      billNumber: string;
      sourceRevision: number;
      paymentStatus: string | null;
    }
  | {
      kind: "payment";
      paymentId: string;
      referenceNumber: string;
      partyKind: "trader" | "farmer";
      partyId: string;
      direction: "receive" | "pay";
    };

export const PAYER_VERIFICATION_REQUIRED_MESSAGE =
  "Confirm that the actual payer has been verified before committing a buyer-party correction on a settled bill.";

export const REASON_REQUIRED_MESSAGE = "A reason is required before preview.";

export const STALE_PREVIEW_MESSAGE =
  "Preview is stale or eligibility blocked. Refresh the preview before committing.";

export type CorrectionConfirmGateInput = {
  mode: CorrectionMode;
  canCorrect: boolean;
  canCancel: boolean;
  canReverse: boolean;
  reason: string;
  previewAllowed: boolean;
  previewFingerprint: string | null;
  expectedFingerprint: string | null;
  paymentStatus: string | null;
  buyerPartyChange: boolean;
  actualPayerVerified: boolean;
  blockingMessage: string | null;
};

export type CorrectionConfirmGateResult =
  | { ok: true }
  | { ok: false; message: string };

export function correctionModeLabel(mode: CorrectionMode): string {
  switch (mode) {
    case "buyer_correction":
      return "Buyer Correction";
    case "farmer_correction":
      return "Farmer Correction";
    case "bill_cancellation":
      return "Bill Cancellation";
    case "payment_reversal":
      return "Payment Reversal";
    case "allocation_resolution":
      return "Allocation Resolution";
  }
}

export function saleActionForMode(mode: CorrectionMode): "correct" | "reverse" | null {
  if (mode === "bill_cancellation") {
    return "reverse";
  }
  if (
    mode === "buyer_correction" ||
    mode === "farmer_correction" ||
    mode === "allocation_resolution"
  ) {
    return "correct";
  }
  return null;
}

export function requiresActualPayerVerification(
  paymentStatus: string | null,
  buyerPartyChange: boolean,
): boolean {
  if (!buyerPartyChange) {
    return false;
  }
  return paymentStatus === "partially_paid" || paymentStatus === "fully_paid";
}

export function checkCorrectionConfirmGate(
  input: CorrectionConfirmGateInput,
): CorrectionConfirmGateResult {
  if (input.blockingMessage) {
    return { ok: false, message: input.blockingMessage };
  }
  if (input.mode === "payment_reversal" && !input.canReverse) {
    return { ok: false, message: MISSING_REVERSE_CAPABILITY_MESSAGE };
  }
  if (input.mode === "bill_cancellation" && !input.canCancel) {
    return { ok: false, message: MISSING_CANCEL_CAPABILITY_MESSAGE };
  }
  if (
    (input.mode === "buyer_correction" ||
      input.mode === "farmer_correction" ||
      input.mode === "allocation_resolution") &&
    !input.canCorrect
  ) {
    return { ok: false, message: MISSING_CORRECT_CAPABILITY_MESSAGE };
  }
  if (input.reason.trim().length === 0) {
    return { ok: false, message: REASON_REQUIRED_MESSAGE };
  }
  if (!input.previewAllowed) {
    return { ok: false, message: STALE_PREVIEW_MESSAGE };
  }
  if (
    input.previewFingerprint === null ||
    input.expectedFingerprint === null ||
    input.previewFingerprint !== input.expectedFingerprint
  ) {
    return { ok: false, message: STALE_PREVIEW_MESSAGE };
  }
  if (
    requiresActualPayerVerification(input.paymentStatus, input.buyerPartyChange) &&
    !input.actualPayerVerified
  ) {
    return { ok: false, message: PAYER_VERIFICATION_REQUIRED_MESSAGE };
  }
  return { ok: true };
}

export function buildSaleReplacementPayload(
  detail: BillHistoryChainDetailDto,
  edited: {
    traderId?: string;
    lineFarmers?: Record<string, string>;
    linePrices?: Record<string, string>;
  },
) {
  if (!detail.traderId || !detail.saleLines || detail.saleLines.length === 0) {
    return null;
  }
  return {
    traderId: edited.traderId?.trim() || detail.traderId,
    lines: detail.saleLines.map((line) => {
      const priceText = edited.linePrices?.[line.lineId] ?? String(line.unitPricePerKgMinor);
      const unitPricePerKgMinor = Number.parseInt(priceText, 10);
      return {
        lineId: line.lineId,
        farmerId: edited.lineFarmers?.[line.lineId]?.trim() || line.farmerId,
        vegetableId: line.vegetableId,
        packageTypeId: line.packageTypeId,
        unitPricePerKgMinor: Number.isFinite(unitPricePerKgMinor)
          ? unitPricePerKgMinor
          : line.unitPricePerKgMinor,
        notes: line.notes,
        weights: {
          rows: line.weights,
          packagingWeightHundredths: line.packagingWeightHundredths,
        },
      };
    }),
  };
}

export function previewBlockingMessage(
  preview: SaleCorrectionPreviewResponse | null,
): string | null {
  if (!preview) {
    return null;
  }
  if (preview.eligibility.allowed) {
    return null;
  }
  if (preview.eligibility.code === "blocked_payment_allocation") {
    return `${preview.eligibility.message} Resolve allocations through an approved service path before correcting.`;
  }
  if (preview.eligibility.code === "blocked_farmer_bill_inclusion") {
    return `${preview.eligibility.message} Farmer-bill inclusion blocks silent overwrite (ADR 0016).`;
  }
  return preview.eligibility.message;
}

export function appendPayerVerificationToReason(
  reason: string,
  verified: boolean,
  required: boolean,
): string {
  if (!required || !verified) {
    return reason.trim();
  }
  const stamp = new Date().toISOString();
  return `${reason.trim()}\n[Actual payer verified at ${stamp}]`;
}

export function stallLossUnavailableMessage(): string {
  return STALL_LOSS_BLOCKED_MESSAGE;
}

export function isBuyerPartyChange(
  originalTraderId: string | null | undefined,
  proposedTraderId: string,
): boolean {
  if (!originalTraderId) {
    return false;
  }
  return proposedTraderId.trim() !== originalTraderId;
}
