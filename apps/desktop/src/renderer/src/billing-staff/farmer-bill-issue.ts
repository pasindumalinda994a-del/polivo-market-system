import type {
  AllocateExistingPaymentPreviewResponse,
  EligibleObligationItemDto,
  EligibleObligationsResponse,
  FarmerBillPreviewResponse,
  FarmerBillRecordDto,
  FarmerSaleLineRowDto,
  PaymentAllocationInput,
  PaymentPreviewResponse,
  PaymentStatus,
} from "@polivo/contracts";

import { commitWithRecovery } from "../payments/payment-commit";
import { allocationsFromPreview } from "../payments/payment-format";
import { parseEnteredAmountMinor } from "./bill-to-bill-settlement";

/** Layout F modes for Phase 43G preparation, review, and issued view. */
export type FarmerBillViewMode =
  "preparation" | "confirm" | "pending" | "issued" | "advance" | "outcome_unknown";

export type FarmerBillIssuePreconditionInput = {
  canIssue: boolean;
  hostAvailable: boolean;
  signedIn: boolean;
  farmer: {
    isActive?: boolean;
    registrationClassification?: "permanent" | "temporary";
  } | null;
  selectedLineIds: readonly string[];
  busy: boolean;
};

export type FarmerBillIssuePreconditionResult = { ok: true } | { ok: false; message: string };

export const TEMPORARY_FARMER_ISSUE_BLOCKED_MESSAGE =
  "Temporary farmers cannot receive farmer bills yet. Use a registered farmer, or wait for temporary financial linkage.";

export const INACTIVE_FARMER_ISSUE_BLOCKED_MESSAGE =
  "Inactive farmers cannot receive new farmer bills. Reactivate the farmer first.";

export const EMPTY_SELECTION_ISSUE_MESSAGE =
  "Select at least one eligible unbilled source line before issuing.";

/**
 * Local UI gate before calling preview/issue.
 * Stall-service remains authoritative for eligibility, fingerprint, and inclusion.
 */
export function checkFarmerBillIssuePreconditions(
  input: FarmerBillIssuePreconditionInput,
): FarmerBillIssuePreconditionResult {
  if (!input.hostAvailable) {
    return { ok: false, message: "Stall service unreachable. Farmer bill issuance is disabled." };
  }
  if (!input.signedIn) {
    return { ok: false, message: "Sign in is required before issuing a farmer bill." };
  }
  if (!input.canIssue) {
    return { ok: false, message: "Missing bills.finalize capability." };
  }
  if (input.busy) {
    return { ok: false, message: "Another farmer bill operation is still in progress." };
  }
  if (!input.farmer) {
    return { ok: false, message: "Select a farmer before issuing." };
  }
  if (input.farmer.isActive === false) {
    return { ok: false, message: INACTIVE_FARMER_ISSUE_BLOCKED_MESSAGE };
  }
  if (input.selectedLineIds.length === 0) {
    return { ok: false, message: EMPTY_SELECTION_ISSUE_MESSAGE };
  }
  return { ok: true };
}

export type FarmerBillConfirmSummary = {
  farmerShortCode: string;
  farmerDisplayName: string;
  businessDate: string;
  lineCount: number;
  totalNetWeightHundredths: number;
  totalPackageCount: number;
  totalSaleAmountMinor: number;
  totalCommissionMinor: number;
  totalFarmerReceivesMinor: number;
  traderBillNumbers: string[];
  selectionFingerprint: string;
  remainingPayableMinor: number;
  appliedAdvancesMinor: 0;
  otherSettlementsMinor: 0;
};

export function buildFarmerBillConfirmSummary(
  preview: FarmerBillPreviewResponse,
): FarmerBillConfirmSummary {
  const traderBillNumbers = [
    ...new Set(
      preview.lines
        .map(
          (line) =>
            line.traderBillNumber ??
            (line.draftReference ? `${line.draftReference} (Draft)` : null),
        )
        .filter((value): value is string => value !== null && value.length > 0),
    ),
  ];
  return {
    farmerShortCode: preview.farmerShortCode,
    farmerDisplayName: preview.farmerDisplayName,
    businessDate: preview.businessDate,
    lineCount: preview.lineCount,
    totalNetWeightHundredths: preview.totalNetWeightHundredths,
    totalPackageCount: preview.totalPackageCount,
    totalSaleAmountMinor: preview.totalSaleAmountMinor,
    totalCommissionMinor: preview.totalCommissionMinor,
    totalFarmerReceivesMinor: preview.totalFarmerReceivesMinor,
    traderBillNumbers,
    selectionFingerprint: preview.selectionFingerprint,
    remainingPayableMinor: preview.totalFarmerReceivesMinor,
    appliedAdvancesMinor: 0,
    otherSettlementsMinor: 0,
  };
}

export const AMOUNT_PAID_ABOVE_DUE_MESSAGE =
  "Amount paid today cannot be more than the amount due. Use Pay farmer for extra money.";

export const AMOUNT_PAID_INVALID_MESSAGE =
  "Enter the amount paid today as rupees, such as 80 or 80.50.";

export type AmountPaidToday =
  | { ok: true; paidNowMinor: number; outstandingAfterMinor: number }
  | { ok: false; message: string };

/** Blank or zero pays nothing. A positive amount cannot exceed the amount due. */
export function resolveAmountPaidToday(text: string, dueMinor: number): AmountPaidToday {
  const trimmed = text.trim();
  if (trimmed === "" || trimmed === "0" || trimmed === "0.0" || trimmed === "0.00") {
    return { ok: true, paidNowMinor: 0, outstandingAfterMinor: dueMinor };
  }
  const paidNowMinor = parseEnteredAmountMinor(trimmed);
  if (paidNowMinor === null) {
    return { ok: false, message: AMOUNT_PAID_INVALID_MESSAGE };
  }
  if (paidNowMinor > dueMinor) {
    return { ok: false, message: AMOUNT_PAID_ABOVE_DUE_MESSAGE };
  }
  return { ok: true, paidNowMinor, outstandingAfterMinor: dueMinor - paidNowMinor };
}

/** Blank or zero stays on Unpaid. A short amount is an advance. The amount due moves the bill to Paid. */
export function farmerBillListDestination(
  paidNowMinor: number,
  dueMinor: number,
): "Unpaid" | "Advance" | "Paid" {
  if (dueMinor > 0 && paidNowMinor === dueMinor) {
    return "Paid";
  }
  if (paidNowMinor > 0) {
    return "Advance";
  }
  return "Unpaid";
}

/** Blank or a short payout stays on Unpaid. The remaining payable moves the issued bill to Paid. */
export function issuedFarmerBillPayDestination(
  paidNowMinor: number,
  dueMinor: number,
): "Unpaid" | "Paid" {
  if (dueMinor > 0 && paidNowMinor === dueMinor) {
    return "Paid";
  }
  return "Unpaid";
}

/** Sale-line obligations that still belong to this farmer bill. */
export function farmerBillSaleLineObligations(
  obligations: readonly EligibleObligationItemDto[],
  billId: string,
): EligibleObligationItemDto[] {
  return obligations.filter(
    (item) =>
      item.obligationKind === "farmer_sale_line" &&
      (item.farmerBillId === billId || item.documentId === billId) &&
      item.remainingMinor > 0,
  );
}

export function remainingPayableForFarmerBill(
  obligations: readonly EligibleObligationItemDto[],
  billId: string,
): number {
  return farmerBillSaleLineObligations(obligations, billId).reduce(
    (sum, item) => sum + item.remainingMinor,
    0,
  );
}

/**
 * Split an amount across this bill's remaining sale lines, in list order.
 * Refuses an amount above the summed remaining payable.
 */
export function allocateAmountAcrossFarmerBillLines(
  obligations: readonly EligibleObligationItemDto[],
  billId: string,
  amountMinor: number,
):
  | { ok: true; allocations: PaymentAllocationInput[]; remainingMinor: number }
  | { ok: false; message: string } {
  const lines = farmerBillSaleLineObligations(obligations, billId);
  if (lines.length === 0) {
    return {
      ok: false,
      message: "The new bill is not ready to pay yet. Use Pay farmer on the issued bill.",
    };
  }
  const remainingMinor = lines.reduce((sum, item) => sum + item.remainingMinor, 0);
  if (amountMinor > remainingMinor) {
    return {
      ok: false,
      message: "Amount paid today is more than this bill still owes. Use Pay farmer to split it.",
    };
  }
  let left = amountMinor;
  const allocations: PaymentAllocationInput[] = [];
  for (const line of lines) {
    if (left <= 0) {
      break;
    }
    const appliedAmountMinor = Math.min(left, line.remainingMinor);
    if (appliedAmountMinor <= 0) {
      continue;
    }
    allocations.push({
      obligationKind: line.obligationKind,
      targetId: line.targetId,
      appliedAmountMinor,
      ...(line.farmerBillId ? { farmerBillId: line.farmerBillId } : {}),
    });
    left -= appliedAmountMinor;
  }
  return { ok: true, allocations, remainingMinor };
}

async function listFarmerPayObligations(
  partyId: string,
): Promise<{ ok: true; obligations: EligibleObligationItemDto[] } | { ok: false; message: string }> {
  if (!window.polivoPayments) {
    return { ok: false, message: "Payments bridge is unavailable." };
  }
  const listed = await window.polivoPayments.listObligations({
    partyKind: "farmer",
    partyId,
    direction: "pay",
  });
  if (!listed.ok) {
    return { ok: false, message: listed.message };
  }
  return {
    ok: true,
    obligations: (listed.data as EligibleObligationsResponse).obligations ?? [],
  };
}

/**
 * After the farmer bill exists, post a cash payout allocated across that bill's sale lines.
 * Does not issue the bill and does not print.
 */
export async function postCurrentFarmerBillCashPayout(input: {
  partyId: string;
  billId: string;
  amountMinor: number;
  businessDate: string;
  idempotencyKey: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!window.polivoPayments) {
    return { ok: false, message: "Payments bridge is unavailable." };
  }
  const listed = await listFarmerPayObligations(input.partyId);
  if (!listed.ok) {
    return listed;
  }
  const split = allocateAmountAcrossFarmerBillLines(
    listed.obligations,
    input.billId,
    input.amountMinor,
  );
  if (!split.ok) {
    return split;
  }
  const previewResult = await window.polivoPayments.preview({
    partyKind: "farmer",
    partyId: input.partyId,
    direction: "pay",
    method: "cash",
    amountMinor: input.amountMinor,
    businessDate: input.businessDate,
    allocations: split.allocations,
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

/**
 * Apply an existing farmer advance across one bill's remaining sale lines.
 * Does not post new cash.
 */
export async function applyFarmerAdvanceToBill(input: {
  paymentId: string;
  partyId: string;
  billId: string;
  amountMinor: number;
  idempotencyKey: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!window.polivoPayments) {
    return { ok: false, message: "Payments bridge is unavailable." };
  }
  if (input.amountMinor <= 0) {
    return { ok: false, message: "Enter an amount to apply greater than zero." };
  }
  const listed = await listFarmerPayObligations(input.partyId);
  if (!listed.ok) {
    return listed;
  }
  const split = allocateAmountAcrossFarmerBillLines(
    listed.obligations,
    input.billId,
    input.amountMinor,
  );
  if (!split.ok) {
    return split;
  }
  const previewResult = await window.polivoPayments.previewAllocate({
    paymentId: input.paymentId,
    allocations: split.allocations,
  });
  if (!previewResult.ok) {
    return { ok: false, message: previewResult.message };
  }
  const preview = previewResult.data as AllocateExistingPaymentPreviewResponse;
  if (preview.blockingErrors.length > 0) {
    return { ok: false, message: preview.blockingErrors.join(" ") };
  }
  const outcome = await commitWithRecovery({
    kind: "allocate",
    idempotencyKey: input.idempotencyKey,
    startedAt: new Date().toISOString(),
    partyKind: "farmer",
    partyId: input.partyId,
    direction: "pay",
    paymentId: input.paymentId,
    previewFingerprint: preview.previewFingerprint,
    payload: {
      paymentId: input.paymentId,
      allocations: allocationsFromPreview(preview.allocations),
      previewFingerprint: preview.previewFingerprint,
    },
  });
  if (outcome.status === "ok" || outcome.status === "recovered") {
    return { ok: true };
  }
  return { ok: false, message: outcome.message };
}

/**
 * Post cash that is not applied to a bill, so the payment stays on Advance.
 * Does not issue a bill and does not print.
 */
export async function postFarmerCashAdvance(input: {
  partyId: string;
  amountMinor: number;
  businessDate: string;
  idempotencyKey: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!window.polivoPayments) {
    return { ok: false, message: "Payments bridge is unavailable." };
  }
  if (input.amountMinor <= 0) {
    return { ok: false, message: "Enter an advance amount greater than zero." };
  }
  const previewResult = await window.polivoPayments.preview({
    partyKind: "farmer",
    partyId: input.partyId,
    direction: "pay",
    method: "cash",
    amountMinor: input.amountMinor,
    businessDate: input.businessDate,
    allocations: [],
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
      allocations: [],
      previewFingerprint: preview.previewFingerprint,
    },
  });
  if (outcome.status === "ok" || outcome.status === "recovered") {
    return { ok: true };
  }
  return { ok: false, message: outcome.message };
}

export type VegetableSummaryRow = {
  vegetableCode: string;
  vegetableDisplayName: string;
  totalNetWeightHundredths: number;
  totalPackageCount: number;
};

/** Aggregate selected (or preview) lines into vegetable totals for Layout F. */
export function buildVegetableSummary(
  lines: readonly {
    vegetableCode: string;
    vegetableDisplayName: string;
    netWeightHundredths: number;
    packageCount: number;
  }[],
): VegetableSummaryRow[] {
  const byCode = new Map<string, VegetableSummaryRow>();
  for (const line of lines) {
    const existing = byCode.get(line.vegetableCode);
    if (existing) {
      existing.totalNetWeightHundredths += line.netWeightHundredths;
      existing.totalPackageCount += line.packageCount;
      continue;
    }
    byCode.set(line.vegetableCode, {
      vegetableCode: line.vegetableCode,
      vegetableDisplayName: line.vegetableDisplayName,
      totalNetWeightHundredths: line.netWeightHundredths,
      totalPackageCount: line.packageCount,
    });
  }
  return [...byCode.values()].sort((a, b) => a.vegetableCode.localeCompare(b.vegetableCode));
}

/**
 * Net price after commission per kg from stored line snapshots.
 * Returns null when weight is zero so UI does not invent a rate.
 */
export function netPriceAfterCommissionPerKgMinor(line: {
  netWeightHundredths: number;
  farmerReceivesMinor: number;
}): number | null {
  if (line.netWeightHundredths <= 0) {
    return null;
  }
  return Math.floor((line.farmerReceivesMinor * 100) / line.netWeightHundredths);
}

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
 * Phase 24 farmer bills expose paymentStatus without settled amounts on the DTO.
 * Until 43H settlement reads are wired into Layout F:
 * - unpaid ⇒ full remaining payable
 * - fully_paid ⇒ zero remaining
 * - partially_paid ⇒ unknown (do not invent an amount)
 */
export function issuedBillRemainingPayableMinor(bill: FarmerBillRecordDto): number | null {
  if (bill.paymentStatus === "unpaid") {
    return bill.totalFarmerReceivesMinor;
  }
  if (bill.paymentStatus === "fully_paid") {
    return 0;
  }
  return null;
}

export function issuedBillSettledMinor(bill: FarmerBillRecordDto): number | null {
  const remaining = issuedBillRemainingPayableMinor(bill);
  if (remaining === null) {
    return null;
  }
  return bill.totalFarmerReceivesMinor - remaining;
}

/** Toggle a sale-line id in the selection set without mutating the source. */
export function toggleSelectedLineId(
  selected: ReadonlySet<string>,
  saleLineId: string,
): Set<string> {
  const next = new Set(selected);
  if (next.has(saleLineId)) {
    next.delete(saleLineId);
  } else {
    next.add(saleLineId);
  }
  return next;
}

/** Select every unbilled line currently visible in the table. */
export function selectUnbilledLineIds(rows: readonly FarmerSaleLineRowDto[]): Set<string> {
  return new Set(
    rows.filter((row) => row.inclusionStatus === "unbilled").map((row) => row.saleLineId),
  );
}

export function selectedRowsFromIds(
  rows: readonly FarmerSaleLineRowDto[],
  selectedIds: ReadonlySet<string>,
): FarmerSaleLineRowDto[] {
  return rows.filter((row) => selectedIds.has(row.saleLineId));
}

export function summarizeSelectedLines(rows: readonly FarmerSaleLineRowDto[]): {
  lineCount: number;
  totalNetWeightHundredths: number;
  totalPackageCount: number;
  totalSaleAmountMinor: number;
  totalCommissionMinor: number;
  totalFarmerReceivesMinor: number;
} {
  return rows.reduce(
    (acc, row) => {
      acc.lineCount += 1;
      acc.totalNetWeightHundredths += row.netWeightHundredths;
      acc.totalPackageCount += row.packageCount;
      acc.totalSaleAmountMinor += row.saleAmountMinor;
      acc.totalCommissionMinor += row.commissionAmountMinor;
      acc.totalFarmerReceivesMinor += row.farmerReceivesMinor;
      return acc;
    },
    {
      lineCount: 0,
      totalNetWeightHundredths: 0,
      totalPackageCount: 0,
      totalSaleAmountMinor: 0,
      totalCommissionMinor: 0,
      totalFarmerReceivesMinor: 0,
    },
  );
}
