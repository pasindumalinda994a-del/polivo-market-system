import { DomainError, roundMoneyTimesWeight, type MoneyMinor, type WeightHundredths } from "./money.js";

/** Maximum length for return / stall-loss reason text. */
export const RETURN_REASON_MAX_LENGTH = 500;

export type ReturnMode = "buyer" | "farmer";

export type ReturnQuantityBasis = "billing_weight";

export type ExcessSettlementChoice = "refund_now" | "retain_credit";

export type ReturnEligibilityCode =
  | "allowed"
  | "blocked_not_finalized"
  | "blocked_cancelled"
  | "blocked_superseded"
  | "blocked_corrected_use_replacement"
  | "blocked_missing_snapshot"
  | "blocked_temporary_party"
  | "blocked_unsupported"
  | "blocked_decision_01"
  | "blocked_decision_04"
  | "blocked_decision_06"
  | "blocked_decision_07";

/**
 * Stable machine codes explaining why return commit remains unavailable.
 * Preview/search may succeed while commit stays gated.
 */
export const RETURN_COMMIT_BLOCKERS = [
  "decision_01_capability",
  "decision_04_farmer_overpayment",
  "decision_06_returned_stock",
  "decision_07_refund_and_return_credit",
] as const;

export type ReturnCommitBlocker = (typeof RETURN_COMMIT_BLOCKERS)[number];

export const RETURN_COMMIT_BLOCKED_MESSAGE =
  "Return financial posting is blocked until Decisions 01, 04, 06, and 07 are resolved. Search and impact preview remain available.";

export function normalizeReturnReason(reason: string): string {
  const trimmed = reason.trim();
  if (trimmed.length === 0) {
    throw new DomainError("REASON_REQUIRED", "A return reason is required");
  }
  if (trimmed.length > RETURN_REASON_MAX_LENGTH) {
    throw new DomainError(
      "REASON_TOO_LONG",
      `Return reason must be at most ${RETURN_REASON_MAX_LENGTH} characters`,
    );
  }
  return trimmed;
}

/**
 * Remaining returnable billing weight.
 * Remaining = Effective Sold − Previously Valid Returned
 */
export function remainingReturnableHundredths(
  effectiveSoldHundredths: WeightHundredths,
  previouslyReturnedHundredths: WeightHundredths,
): WeightHundredths {
  assertNonNegativeWeight(effectiveSoldHundredths, "effectiveSoldHundredths");
  assertNonNegativeWeight(previouslyReturnedHundredths, "previouslyReturnedHundredths");
  if (previouslyReturnedHundredths > effectiveSoldHundredths) {
    throw new DomainError(
      "RETURNED_EXCEEDS_SOLD",
      "Previously returned weight exceeds effective sold weight",
    );
  }
  return effectiveSoldHundredths - previouslyReturnedHundredths;
}

export function assertReturnQuantityAllowed(
  requestedHundredths: WeightHundredths,
  remainingHundredths: WeightHundredths,
): void {
  if (!Number.isSafeInteger(requestedHundredths) || requestedHundredths <= 0) {
    throw new DomainError(
      "INVALID_RETURN_QUANTITY",
      "Return quantity must be a positive weight in hundredths of a kilogram",
    );
  }
  if (requestedHundredths > remainingHundredths) {
    throw new DomainError(
      "RETURN_EXCEEDS_AVAILABLE",
      "Requested return quantity exceeds remaining returnable quantity",
    );
  }
}

/**
 * Gross produce return value uses original sale price × returned billing weight.
 * Packaging rent is excluded by construction (price applies to produce only).
 */
export function computeGrossReturnValueMinor(
  originalUnitPricePerKgMinor: MoneyMinor,
  returnedBillingWeightHundredths: WeightHundredths,
): MoneyMinor {
  return roundMoneyTimesWeight(originalUnitPricePerKgMinor, returnedBillingWeightHundredths);
}

/**
 * Commission reduction uses the original applied commission rate per kg.
 * Do not use today's commission configuration.
 */
export function computeCommissionReductionMinor(
  originalCommissionRatePerKgMinor: MoneyMinor,
  returnedBillingWeightHundredths: WeightHundredths,
): MoneyMinor {
  return roundMoneyTimesWeight(originalCommissionRatePerKgMinor, returnedBillingWeightHundredths);
}

/**
 * Farmer entitlement portion of the returned produce (gross − commission).
 * Commission is already inside buyer return value; do not subtract again from buyer refund.
 */
export function computeFarmerEntitlementPortionMinor(
  grossReturnValueMinor: MoneyMinor,
  commissionReductionMinor: MoneyMinor,
): MoneyMinor {
  assertNonNegativeMoney(grossReturnValueMinor, "grossReturnValueMinor");
  assertNonNegativeMoney(commissionReductionMinor, "commissionReductionMinor");
  if (commissionReductionMinor > grossReturnValueMinor) {
    throw new DomainError(
      "COMMISSION_EXCEEDS_GROSS",
      "Commission reduction exceeds gross return value",
    );
  }
  return grossReturnValueMinor - commissionReductionMinor;
}

/**
 * Debt-first settlement against the source buyer bill outstanding only.
 * DebtReduction = min(ReturnValue, EligibleSourceBillDebt)
 * Excess = ReturnValue − DebtReduction
 */
export function computeDebtFirstSettlement(input: {
  returnValueMinor: MoneyMinor;
  sourceBillOutstandingMinor: MoneyMinor;
}): {
  debtReductionMinor: MoneyMinor;
  remainingOutstandingMinor: MoneyMinor;
  excessMinor: MoneyMinor;
} {
  assertNonNegativeMoney(input.returnValueMinor, "returnValueMinor");
  assertNonNegativeMoney(input.sourceBillOutstandingMinor, "sourceBillOutstandingMinor");
  const debtReductionMinor = Math.min(input.returnValueMinor, input.sourceBillOutstandingMinor);
  return {
    debtReductionMinor,
    remainingOutstandingMinor: input.sourceBillOutstandingMinor - debtReductionMinor,
    excessMinor: input.returnValueMinor - debtReductionMinor,
  };
}

export type ReturnImpactPreview = {
  returnedWeightHundredths: WeightHundredths;
  remainingReturnableAfterHundredths: WeightHundredths;
  grossReturnValueMinor: MoneyMinor;
  commissionReductionMinor: MoneyMinor;
  farmerEntitlementPortionMinor: MoneyMinor;
  debtReductionMinor: MoneyMinor;
  remainingOutstandingMinor: MoneyMinor;
  excessMinor: MoneyMinor;
  excessSettlementRequired: boolean;
  packagingRentRefundedMinor: 0;
};

export function computeReturnImpactPreview(input: {
  effectiveSoldHundredths: WeightHundredths;
  previouslyReturnedHundredths: WeightHundredths;
  requestedReturnHundredths: WeightHundredths;
  originalUnitPricePerKgMinor: MoneyMinor;
  originalCommissionRatePerKgMinor: MoneyMinor;
  sourceBillOutstandingMinor: MoneyMinor;
}): ReturnImpactPreview {
  const remainingBefore = remainingReturnableHundredths(
    input.effectiveSoldHundredths,
    input.previouslyReturnedHundredths,
  );
  assertReturnQuantityAllowed(input.requestedReturnHundredths, remainingBefore);

  const grossReturnValueMinor = computeGrossReturnValueMinor(
    input.originalUnitPricePerKgMinor,
    input.requestedReturnHundredths,
  );
  const commissionReductionMinor = computeCommissionReductionMinor(
    input.originalCommissionRatePerKgMinor,
    input.requestedReturnHundredths,
  );
  const farmerEntitlementPortionMinor = computeFarmerEntitlementPortionMinor(
    grossReturnValueMinor,
    commissionReductionMinor,
  );
  const settlement = computeDebtFirstSettlement({
    returnValueMinor: grossReturnValueMinor,
    sourceBillOutstandingMinor: input.sourceBillOutstandingMinor,
  });

  return {
    returnedWeightHundredths: input.requestedReturnHundredths,
    remainingReturnableAfterHundredths: remainingBefore - input.requestedReturnHundredths,
    grossReturnValueMinor,
    commissionReductionMinor,
    farmerEntitlementPortionMinor,
    debtReductionMinor: settlement.debtReductionMinor,
    remainingOutstandingMinor: settlement.remainingOutstandingMinor,
    excessMinor: settlement.excessMinor,
    excessSettlementRequired: settlement.excessMinor > 0,
    packagingRentRefundedMinor: 0,
  };
}

export function requireExcessSettlementChoice(
  excessMinor: MoneyMinor,
  choice: ExcessSettlementChoice | null | undefined,
): ExcessSettlementChoice | null {
  if (excessMinor <= 0) {
    return null;
  }
  if (choice !== "refund_now" && choice !== "retain_credit") {
    throw new DomainError(
      "EXCESS_SETTLEMENT_REQUIRED",
      "Select Refund Now or Keep as Buyer Credit when return value exceeds source bill debt",
    );
  }
  return choice;
}

/**
 * Canonical fingerprint material for return preview stale-detection.
 * Callers hash this string (e.g. SHA-256) for transport.
 */
export function buildReturnPreviewFingerprintMaterial(input: {
  sourceSaleLineId: string;
  returnMode: ReturnMode;
  returnedWeightHundredths: WeightHundredths;
  quantityBasis: ReturnQuantityBasis;
  reason: string;
  excessSettlementChoice: ExcessSettlementChoice | null;
  physicalGoodsReceived: boolean;
  lossReason: string | null;
  impact: ReturnImpactPreview;
  sourceRevision: number;
}): string {
  return JSON.stringify({
    sourceSaleLineId: input.sourceSaleLineId,
    returnMode: input.returnMode,
    returnedWeightHundredths: input.returnedWeightHundredths,
    quantityBasis: input.quantityBasis,
    reason: input.reason,
    excessSettlementChoice: input.excessSettlementChoice,
    physicalGoodsReceived: input.physicalGoodsReceived,
    lossReason: input.lossReason,
    impact: input.impact,
    sourceRevision: input.sourceRevision,
  });
}

export function listReturnCommitBlockers(options?: {
  includeFarmerPath?: boolean;
  excessSettlementChoice?: ExcessSettlementChoice | null;
  physicalGoodsReceived?: boolean;
}): ReturnCommitBlocker[] {
  const blockers: ReturnCommitBlocker[] = ["decision_01_capability"];
  if (options?.includeFarmerPath !== false) {
    blockers.push("decision_04_farmer_overpayment");
  }
  if (options?.physicalGoodsReceived !== false) {
    blockers.push("decision_06_returned_stock");
  } else {
    // Physical return lots are part of the approved design even when goods are not
    // received for a financial-only adjustment; Decision 06 still gates stock policy.
    blockers.push("decision_06_returned_stock");
  }
  if (
    options?.excessSettlementChoice === "refund_now" ||
    options?.excessSettlementChoice === "retain_credit"
  ) {
    blockers.push("decision_07_refund_and_return_credit");
  } else {
    // Excess may appear after preview; Decision 07 still blocks refund/credit commands.
    blockers.push("decision_07_refund_and_return_credit");
  }
  return [...new Set(blockers)];
}

// --- Phase 43K: deferred refunds, returned lots, resale, disposal (commit-gated) ---

export type CostBasisStatus = "undetermined" | "approved" | "unresolved";

export type ReturnLotPresentationStatus =
  | "available"
  | "partially_resold"
  | "partially_disposed"
  | "exhausted"
  | "restricted"
  | "cost_basis_unresolved";

export type SaleType = "normal" | "returned_stock_resale";

export const RETURNED_STOCK_RESALE_SALE_TYPE: SaleType = "returned_stock_resale";

export const DEFERRED_REFUND_COMMIT_BLOCKED_MESSAGE =
  "Deferred refund posting is blocked until Decisions 01 and 07 are resolved. Credit lookup and refund preview remain available.";

export const RESALE_FINALIZE_BLOCKED_MESSAGE =
  "Returned-stock resale finalization is blocked until Decisions 01 and 06 are resolved. Lot lookup and resale preview remain available.";

export const DISPOSAL_COMMIT_BLOCKED_MESSAGE =
  "Returned-stock disposal posting is blocked until Decisions 01 and 06 are resolved. Lot lookup and disposal preview remain available.";

export const PHASE_43K_COMMIT_BLOCKERS = [
  "decision_01_capability",
  "decision_04_farmer_overpayment",
  "decision_06_returned_stock",
  "decision_07_refund_and_return_credit",
] as const;

export type Phase43KCommitBlocker = (typeof PHASE_43K_COMMIT_BLOCKERS)[number];

/**
 * Available Credit = Original − Valid Applications − Valid Completed Refunds
 */
export function computeAvailableReturnCreditMinor(input: {
  originalCreditMinor: MoneyMinor;
  validApplicationsMinor: MoneyMinor;
  validCompletedRefundsMinor: MoneyMinor;
}): MoneyMinor {
  assertNonNegativeMoney(input.originalCreditMinor, "originalCreditMinor");
  assertNonNegativeMoney(input.validApplicationsMinor, "validApplicationsMinor");
  assertNonNegativeMoney(input.validCompletedRefundsMinor, "validCompletedRefundsMinor");
  const consumed = input.validApplicationsMinor + input.validCompletedRefundsMinor;
  if (consumed > input.originalCreditMinor) {
    throw new DomainError(
      "CREDIT_OVERCONSUMED",
      "Credit applications and refunds exceed the original return credit",
    );
  }
  return input.originalCreditMinor - consumed;
}

export function assertRefundAmountAllowed(
  refundAmountMinor: MoneyMinor,
  availableCreditMinor: MoneyMinor,
): void {
  if (!Number.isSafeInteger(refundAmountMinor) || refundAmountMinor <= 0) {
    throw new DomainError(
      "INVALID_REFUND_AMOUNT",
      "Refund amount must be a positive money amount in paisa",
    );
  }
  if (refundAmountMinor > availableCreditMinor) {
    throw new DomainError(
      "REFUND_EXCEEDS_AVAILABLE_CREDIT",
      "Requested refund exceeds available return credit",
    );
  }
}

export type DeferredRefundImpactPreview = {
  refundAmountMinor: MoneyMinor;
  remainingCreditMinor: MoneyMinor;
  refundMethod: "cash";
};

export function computeDeferredRefundImpactPreview(input: {
  availableCreditMinor: MoneyMinor;
  refundAmountMinor: MoneyMinor;
}): DeferredRefundImpactPreview {
  assertRefundAmountAllowed(input.refundAmountMinor, input.availableCreditMinor);
  return {
    refundAmountMinor: input.refundAmountMinor,
    remainingCreditMinor: input.availableCreditMinor - input.refundAmountMinor,
    refundMethod: "cash",
  };
}

export function buildDeferredRefundPreviewFingerprintMaterial(input: {
  creditId: string;
  refundAmountMinor: MoneyMinor;
  refundMethod: "cash";
  reason: string;
  expectedCreditAvailableMinor: MoneyMinor;
  impact: DeferredRefundImpactPreview;
}): string {
  return JSON.stringify({
    creditId: input.creditId,
    refundAmountMinor: input.refundAmountMinor,
    refundMethod: input.refundMethod,
    reason: input.reason,
    expectedCreditAvailableMinor: input.expectedCreditAvailableMinor,
    impact: input.impact,
  });
}

export function listDeferredRefundCommitBlockers(): Phase43KCommitBlocker[] {
  return ["decision_01_capability", "decision_07_refund_and_return_credit"];
}

/**
 * Available lot qty = Received − Valid Resold − Valid Disposed
 */
export function computeAvailableReturnLotHundredths(input: {
  receivedWeightHundredths: WeightHundredths;
  resoldWeightHundredths: WeightHundredths;
  disposedWeightHundredths: WeightHundredths;
}): WeightHundredths {
  assertNonNegativeWeight(input.receivedWeightHundredths, "receivedWeightHundredths");
  assertNonNegativeWeight(input.resoldWeightHundredths, "resoldWeightHundredths");
  assertNonNegativeWeight(input.disposedWeightHundredths, "disposedWeightHundredths");
  const consumed = input.resoldWeightHundredths + input.disposedWeightHundredths;
  if (consumed > input.receivedWeightHundredths) {
    throw new DomainError(
      "LOT_OVERCONSUMED",
      "Resold and disposed weight exceeds received lot weight",
    );
  }
  return input.receivedWeightHundredths - consumed;
}

export function deriveReturnLotPresentationStatus(input: {
  receivedWeightHundredths: WeightHundredths;
  resoldWeightHundredths: WeightHundredths;
  disposedWeightHundredths: WeightHundredths;
  availableWeightHundredths: WeightHundredths;
  costBasisStatus: CostBasisStatus;
  restricted?: boolean;
}): ReturnLotPresentationStatus {
  if (input.restricted) {
    return "restricted";
  }
  if (input.costBasisStatus === "undetermined" || input.costBasisStatus === "unresolved") {
    if (input.availableWeightHundredths <= 0) {
      return "exhausted";
    }
    return "cost_basis_unresolved";
  }
  if (input.availableWeightHundredths <= 0) {
    return "exhausted";
  }
  if (input.resoldWeightHundredths > 0 && input.disposedWeightHundredths === 0) {
    return input.availableWeightHundredths < input.receivedWeightHundredths
      ? "partially_resold"
      : "available";
  }
  if (input.disposedWeightHundredths > 0 && input.resoldWeightHundredths === 0) {
    return "partially_disposed";
  }
  if (input.resoldWeightHundredths > 0 || input.disposedWeightHundredths > 0) {
    return input.resoldWeightHundredths > 0 ? "partially_resold" : "partially_disposed";
  }
  return "available";
}

export function assertStockQuantityAllowed(
  requestedHundredths: WeightHundredths,
  availableHundredths: WeightHundredths,
  label = "Requested stock quantity",
): void {
  if (!Number.isSafeInteger(requestedHundredths) || requestedHundredths <= 0) {
    throw new DomainError(
      "INVALID_STOCK_QUANTITY",
      `${label} must be a positive weight in hundredths of a kilogram`,
    );
  }
  if (requestedHundredths > availableHundredths) {
    throw new DomainError(
      "STOCK_EXCEEDS_AVAILABLE",
      `${label} exceeds available returned-lot quantity`,
    );
  }
}

/**
 * Resale proceeds use resale unit price × quantity.
 * Farmer entitlement is always zero for returned-stock resale.
 */
export function computeResaleImpactPreview(input: {
  availableWeightHundredths: WeightHundredths;
  resaleQuantityHundredths: WeightHundredths;
  resaleUnitPricePerKgMinor: MoneyMinor;
}): {
  resaleQuantityHundredths: WeightHundredths;
  remainingLotAfterHundredths: WeightHundredths;
  resaleProceedsMinor: MoneyMinor;
  farmerEntitlementMinor: 0;
  saleType: typeof RETURNED_STOCK_RESALE_SALE_TYPE;
} {
  assertStockQuantityAllowed(
    input.resaleQuantityHundredths,
    input.availableWeightHundredths,
    "Resale quantity",
  );
  assertNonNegativeMoney(input.resaleUnitPricePerKgMinor, "resaleUnitPricePerKgMinor");
  const resaleProceedsMinor = roundMoneyTimesWeight(
    input.resaleUnitPricePerKgMinor,
    input.resaleQuantityHundredths,
  );
  return {
    resaleQuantityHundredths: input.resaleQuantityHundredths,
    remainingLotAfterHundredths:
      input.availableWeightHundredths - input.resaleQuantityHundredths,
    resaleProceedsMinor,
    farmerEntitlementMinor: 0,
    saleType: RETURNED_STOCK_RESALE_SALE_TYPE,
  };
}

export function buildResalePreviewFingerprintMaterial(input: {
  sourceReturnLotId: string;
  buyerId: string;
  vegetableId: string;
  resaleQuantityHundredths: WeightHundredths;
  resaleUnitPricePerKgMinor: MoneyMinor;
  expectedAvailableHundredths: WeightHundredths;
  impact: ReturnType<typeof computeResaleImpactPreview>;
}): string {
  return JSON.stringify({
    saleType: RETURNED_STOCK_RESALE_SALE_TYPE,
    sourceReturnLotId: input.sourceReturnLotId,
    buyerId: input.buyerId,
    vegetableId: input.vegetableId,
    resaleQuantityHundredths: input.resaleQuantityHundredths,
    resaleUnitPricePerKgMinor: input.resaleUnitPricePerKgMinor,
    expectedAvailableHundredths: input.expectedAvailableHundredths,
    impact: input.impact,
  });
}

export function listResaleFinalizeBlockers(): Phase43KCommitBlocker[] {
  return ["decision_01_capability", "decision_06_returned_stock"];
}

export type DisposalImpactPreview = {
  disposalQuantityHundredths: WeightHundredths;
  remainingLotAfterHundredths: WeightHundredths;
  costBasisStatus: CostBasisStatus;
  profitLossDetermined: false;
};

export function computeDisposalImpactPreview(input: {
  availableWeightHundredths: WeightHundredths;
  disposalQuantityHundredths: WeightHundredths;
  costBasisStatus: CostBasisStatus;
}): DisposalImpactPreview {
  assertStockQuantityAllowed(
    input.disposalQuantityHundredths,
    input.availableWeightHundredths,
    "Disposal quantity",
  );
  return {
    disposalQuantityHundredths: input.disposalQuantityHundredths,
    remainingLotAfterHundredths:
      input.availableWeightHundredths - input.disposalQuantityHundredths,
    costBasisStatus: input.costBasisStatus,
    profitLossDetermined: false,
  };
}

export function buildDisposalPreviewFingerprintMaterial(input: {
  returnLotId: string;
  disposalQuantityHundredths: WeightHundredths;
  reason: string;
  expectedAvailableHundredths: WeightHundredths;
  impact: DisposalImpactPreview;
}): string {
  return JSON.stringify({
    returnLotId: input.returnLotId,
    disposalQuantityHundredths: input.disposalQuantityHundredths,
    reason: input.reason,
    expectedAvailableHundredths: input.expectedAvailableHundredths,
    impact: input.impact,
  });
}

export function listDisposalCommitBlockers(): Phase43KCommitBlocker[] {
  return ["decision_01_capability", "decision_06_returned_stock"];
}

/**
 * Resale P/L requires approved cost basis. Missing basis is not treated as zero.
 */
export function computeResaleProfitLossMinor(input: {
  resaleProceedsMinor: MoneyMinor;
  approvedCostBasisMinor: MoneyMinor | null;
  applicableExpensesMinor: MoneyMinor;
}): { profitLossMinor: MoneyMinor | null; status: "determined" | "undetermined" } {
  assertNonNegativeMoney(input.resaleProceedsMinor, "resaleProceedsMinor");
  assertNonNegativeMoney(input.applicableExpensesMinor, "applicableExpensesMinor");
  if (input.approvedCostBasisMinor === null) {
    return { profitLossMinor: null, status: "undetermined" };
  }
  assertNonNegativeMoney(input.approvedCostBasisMinor, "approvedCostBasisMinor");
  return {
    profitLossMinor:
      input.resaleProceedsMinor - input.approvedCostBasisMinor - input.applicableExpensesMinor,
    status: "determined",
  };
}

function assertNonNegativeWeight(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new DomainError("INVALID_WEIGHT", `${label} must be a non-negative safe integer`);
  }
}

function assertNonNegativeMoney(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new DomainError("INVALID_MONEY", `${label} must be a non-negative safe integer`);
  }
}

