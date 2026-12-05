import type {
  EligibleObligationItemDto,
  PaymentAllocationInput,
  PaymentPartyKindDto,
  UnappliedPaymentItemDto,
} from "@polivo/contracts";

import {
  formatRs,
  obligationKey,
  parseMajorAmountToMinor,
  resolveAllocationEntries,
  sumApplied,
  toAllocationInputs,
  type AllocationEntry,
} from "../payments/payment-format";

/** Layout A settlement modes for Billing Staff (Phase 43H). */
export type SettlementMode =
  | "buyer_receipt"
  | "buyer_credit_apply"
  | "farmer_payout"
  | "farmer_advance"
  | "farmer_advance_apply"
  | "farmer_cheque";

export type ExcessMoneyTreatment = "return_now" | "retain_credit";

export type SettlementViewStage = "entry" | "confirm" | "pending" | "result" | "outcome_unknown";

export const TEMPORARY_SETTLEMENT_BLOCKED_MESSAGE =
  "Temporary parties cannot settle money yet. Use a registered buyer or farmer.";

export const FULLY_PAID_SETTLEMENT_BLOCKED_MESSAGE =
  "This bill is fully paid. Additional bill-specific allocations are not allowed.";

export const MISSING_RECEIVE_CAPABILITY_MESSAGE =
  "Missing payments.receive_trader. Decision 01 must approve Billing Staff payment grants before this role can post receipts.";

export const MISSING_PAY_CAPABILITY_MESSAGE =
  "Missing payments.pay_farmer. Decision 01 must approve Billing Staff payment grants before this role can post payouts.";

export const MISSING_CHEQUE_CAPABILITY_MESSAGE =
  "Missing payments.record_cheque. Decision 01 must approve Billing Staff cheque grants before handover can be posted.";

export const FARMER_EXCESS_BLOCKED_MESSAGE =
  "Entered payout exceeds selected outstanding. Reduce the amount or use explicit Advance mode. Silent overpayment-to-advance conversion is not allowed.";

export type SettlementPreconditionInput = {
  hostAvailable: boolean;
  signedIn: boolean;
  partyKind: PaymentPartyKindDto;
  partyId: string | null;
  isTemporaryParty: boolean;
  canReceive: boolean;
  canPay: boolean;
  canCheque: boolean;
  mode: SettlementMode;
  paymentStatus: "unpaid" | "partially_paid" | "fully_paid" | string | null;
  busy: boolean;
};

export type SettlementPreconditionResult = { ok: true } | { ok: false; message: string };

export function checkSettlementPreconditions(
  input: SettlementPreconditionInput,
): SettlementPreconditionResult {
  if (!input.hostAvailable) {
    return { ok: false, message: "Stall service unreachable. Settlement is disabled." };
  }
  if (!input.signedIn) {
    return { ok: false, message: "Sign in is required before settlement." };
  }
  if (input.busy) {
    return { ok: false, message: "Another financial operation is still in progress." };
  }
  if (!input.partyId) {
    return { ok: false, message: "Select a party before settlement." };
  }
  if (input.isTemporaryParty) {
    return { ok: false, message: TEMPORARY_SETTLEMENT_BLOCKED_MESSAGE };
  }
  if (input.paymentStatus === "fully_paid" && input.mode !== "farmer_advance") {
    return { ok: false, message: FULLY_PAID_SETTLEMENT_BLOCKED_MESSAGE };
  }
  if (input.mode === "buyer_receipt" || input.mode === "buyer_credit_apply") {
    if (!input.canReceive) {
      return { ok: false, message: MISSING_RECEIVE_CAPABILITY_MESSAGE };
    }
  }
  if (
    input.mode === "farmer_payout" ||
    input.mode === "farmer_advance" ||
    input.mode === "farmer_advance_apply"
  ) {
    if (!input.canPay) {
      return { ok: false, message: MISSING_PAY_CAPABILITY_MESSAGE };
    }
  }
  if (input.mode === "farmer_cheque") {
    if (!input.canPay) {
      return { ok: false, message: MISSING_PAY_CAPABILITY_MESSAGE };
    }
    if (!input.canCheque) {
      return { ok: false, message: MISSING_CHEQUE_CAPABILITY_MESSAGE };
    }
  }
  return { ok: true };
}

/**
 * Decision 07: no new refund command.
 * return_now → post only the allocated total (physical change outside ledger).
 * retain_credit → post the entered amount; remainder becomes unapplied credit.
 */
export function resolvePostedAmountMinor(input: {
  mode: SettlementMode;
  enteredAmountMinor: number;
  allocatedTotalMinor: number;
  excessTreatment: ExcessMoneyTreatment;
}): { amountMinor: number; error: string | null } {
  if (input.mode === "buyer_credit_apply" || input.mode === "farmer_advance_apply") {
    return { amountMinor: input.allocatedTotalMinor, error: null };
  }
  if (input.mode === "farmer_advance") {
    if (input.allocatedTotalMinor > 0) {
      return {
        amountMinor: input.enteredAmountMinor,
        error: "Unallocated advance mode must leave bill allocations empty.",
      };
    }
    return { amountMinor: input.enteredAmountMinor, error: null };
  }
  if (input.allocatedTotalMinor <= 0) {
    if (input.mode === "buyer_receipt" && input.excessTreatment === "retain_credit") {
      // Full amount retained as unapplied buyer credit with no bill allocation.
      return { amountMinor: input.enteredAmountMinor, error: null };
    }
  }
  if (input.mode === "buyer_receipt") {
    if (input.enteredAmountMinor < input.allocatedTotalMinor) {
      return {
        amountMinor: input.enteredAmountMinor,
        error: "Received amount cannot be less than the selected allocations.",
      };
    }
    if (input.enteredAmountMinor === input.allocatedTotalMinor) {
      return { amountMinor: input.enteredAmountMinor, error: null };
    }
    // Overpayment
    if (input.excessTreatment === "return_now") {
      return { amountMinor: input.allocatedTotalMinor, error: null };
    }
    return { amountMinor: input.enteredAmountMinor, error: null };
  }
  if (input.mode === "farmer_payout" || input.mode === "farmer_cheque") {
    if (input.enteredAmountMinor > input.allocatedTotalMinor && input.allocatedTotalMinor > 0) {
      return { amountMinor: input.enteredAmountMinor, error: FARMER_EXCESS_BLOCKED_MESSAGE };
    }
    if (input.allocatedTotalMinor <= 0) {
      return {
        amountMinor: input.enteredAmountMinor,
        error: "Select at least one farmer obligation, or use Advance mode for an unallocated payout.",
      };
    }
    if (input.enteredAmountMinor < input.allocatedTotalMinor) {
      return {
        amountMinor: input.enteredAmountMinor,
        error: "Payout amount cannot be less than the selected allocations.",
      };
    }
    return { amountMinor: input.enteredAmountMinor, error: null };
  }
  return { amountMinor: input.enteredAmountMinor, error: null };
}

/** Prefill current bill when opening current-bill-only settlement; leave others unchecked. */
export function buildCurrentBillOnlyAmounts(
  obligations: readonly EligibleObligationItemDto[],
  currentBillId: string | null,
  applyMinor: number | null,
): Record<string, string> {
  const amounts: Record<string, string> = {};
  if (!currentBillId || applyMinor === null || applyMinor <= 0) {
    return amounts;
  }
  for (const item of obligations) {
    const matchesBill =
      item.documentId === currentBillId ||
      item.targetId === currentBillId ||
      item.farmerBillId === currentBillId;
    if (!matchesBill) {
      continue;
    }
    const capped = Math.min(applyMinor, item.remainingMinor);
    if (capped > 0) {
      amounts[obligationKey(item.obligationKind, item.targetId)] = formatMinorMajor(capped);
    }
  }
  return amounts;
}

function formatMinorMajor(minor: number): string {
  const abs = Math.abs(minor);
  return `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function buildAllocationPlan(
  obligations: readonly EligibleObligationItemDto[],
  amounts: Readonly<Record<string, string>>,
): {
  entries: AllocationEntry[];
  inputs: PaymentAllocationInput[];
  allocatedTotalMinor: number;
  hasErrors: boolean;
} {
  const entries = resolveAllocationEntries(obligations, amounts);
  const hasErrors = entries.some((entry) => entry.error !== null || entry.appliedMinor === null);
  const valid = entries.filter((entry) => entry.error === null && entry.appliedMinor !== null);
  return {
    entries,
    inputs: toAllocationInputs(valid),
    allocatedTotalMinor: sumApplied(valid),
    hasErrors,
  };
}

export function settlementDirectionLabel(mode: SettlementMode): string {
  switch (mode) {
    case "buyer_receipt":
      return "Receive from buyer";
    case "buyer_credit_apply":
      return "Apply buyer credit";
    case "farmer_payout":
      return "Pay farmer";
    case "farmer_advance":
      return "Record farmer advance";
    case "farmer_advance_apply":
      return "Apply farmer advance";
    case "farmer_cheque":
      return "Confirm cheque handover";
  }
}

export function settlementConfirmHeadline(input: {
  mode: SettlementMode;
  partyShortCode: string;
  amountMinor: number;
  allocatedTotalMinor: number;
  creditAppliedMinor: number;
  advanceAppliedMinor: number;
  excessTreatment: ExcessMoneyTreatment | null;
}): string {
  const amount = formatRs(input.amountMinor);
  const code = input.partyShortCode;
  switch (input.mode) {
    case "buyer_receipt": {
      const excessNote =
        input.excessTreatment === "retain_credit" && input.amountMinor > input.allocatedTotalMinor
          ? ` Retain excess ${formatRs(input.amountMinor - input.allocatedTotalMinor)} as buyer credit.`
          : input.excessTreatment === "return_now" && input.amountMinor === input.allocatedTotalMinor
            ? " Excess cash is returned immediately (not posted)."
            : "";
      return `Receive ${amount} from Buyer ${code}.${excessNote}`;
    }
    case "buyer_credit_apply":
      return `Apply ${formatRs(input.creditAppliedMinor || input.allocatedTotalMinor)} buyer credit for ${code}. No new cash receipt.`;
    case "farmer_payout":
      return `Pay ${amount} to Farmer ${code}.`;
    case "farmer_advance":
      return `Record unallocated advance ${amount} for Farmer ${code}.`;
    case "farmer_advance_apply":
      return `Apply ${formatRs(input.advanceAppliedMinor || input.allocatedTotalMinor)} advance for Farmer ${code}. No new cash payout.`;
    case "farmer_cheque":
      return `Confirm cheque handover of ${amount} to Farmer ${code}.`;
  }
}

export function totalAvailableUnappliedMinor(
  items: readonly UnappliedPaymentItemDto[],
): number {
  return items.reduce((sum, item) => sum + item.unappliedAmountMinor, 0);
}

export function parseEnteredAmountMinor(text: string): number | null {
  return parseMajorAmountToMinor(text);
}

export function findObligationForBill(
  obligations: readonly EligibleObligationItemDto[],
  billId: string,
): EligibleObligationItemDto | null {
  return (
    obligations.find(
      (item) =>
        item.documentId === billId ||
        item.targetId === billId ||
        item.farmerBillId === billId,
    ) ?? null
  );
}

export function isCashMovementMode(mode: SettlementMode): boolean {
  return (
    mode === "buyer_receipt" ||
    mode === "farmer_payout" ||
    mode === "farmer_advance" ||
    mode === "farmer_cheque"
  );
}

export function isApplyExistingFundsMode(mode: SettlementMode): boolean {
  return mode === "buyer_credit_apply" || mode === "farmer_advance_apply";
}
