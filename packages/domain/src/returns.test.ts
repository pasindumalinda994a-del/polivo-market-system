import { describe, expect, it } from "vitest";

import {
  RETURN_COMMIT_BLOCKED_MESSAGE,
  assertReturnQuantityAllowed,
  computeAvailableReturnCreditMinor,
  computeAvailableReturnLotHundredths,
  computeDebtFirstSettlement,
  computeDeferredRefundImpactPreview,
  computeDisposalImpactPreview,
  computeResaleImpactPreview,
  computeResaleProfitLossMinor,
  computeReturnImpactPreview,
  deriveReturnLotPresentationStatus,
  listDeferredRefundCommitBlockers,
  listDisposalCommitBlockers,
  listResaleFinalizeBlockers,
  listReturnCommitBlockers,
  remainingReturnableHundredths,
  requireExcessSettlementChoice,
} from "./returns.js";

describe("returns domain math", () => {
  it("computes remaining returnable weight", () => {
    expect(remainingReturnableHundredths(2500, 500)).toBe(2000);
  });

  it("rejects return above available quantity", () => {
    expect(() => assertReturnQuantityAllowed(2100, 2000)).toThrow(/exceeds remaining/i);
  });

  it("applies debt-first settlement for unpaid, partial, and excess cases", () => {
    expect(
      computeDebtFirstSettlement({ returnValueMinor: 300_000, sourceBillOutstandingMinor: 1_000_000 }),
    ).toEqual({
      debtReductionMinor: 300_000,
      remainingOutstandingMinor: 700_000,
      excessMinor: 0,
    });
    expect(
      computeDebtFirstSettlement({ returnValueMinor: 100_000, sourceBillOutstandingMinor: 200_000 }),
    ).toEqual({
      debtReductionMinor: 100_000,
      remainingOutstandingMinor: 100_000,
      excessMinor: 0,
    });
    expect(
      computeDebtFirstSettlement({ returnValueMinor: 300_000, sourceBillOutstandingMinor: 200_000 }),
    ).toEqual({
      debtReductionMinor: 200_000,
      remainingOutstandingMinor: 0,
      excessMinor: 100_000,
    });
  });

  it("builds impact preview with original price and commission and zero rent refund", () => {
    const impact = computeReturnImpactPreview({
      effectiveSoldHundredths: 10_000,
      previouslyReturnedHundredths: 0,
      requestedReturnHundredths: 3_000,
      originalUnitPricePerKgMinor: 10_000,
      originalCommissionRatePerKgMinor: 500,
      sourceBillOutstandingMinor: 200_000,
    });
    expect(impact.grossReturnValueMinor).toBe(300_000);
    expect(impact.commissionReductionMinor).toBe(15_000);
    expect(impact.farmerEntitlementPortionMinor).toBe(285_000);
    expect(impact.debtReductionMinor).toBe(200_000);
    expect(impact.excessMinor).toBe(100_000);
    expect(impact.packagingRentRefundedMinor).toBe(0);
    expect(impact.excessSettlementRequired).toBe(true);
  });

  it("requires explicit excess settlement choice when excess exists", () => {
    expect(() => requireExcessSettlementChoice(100, null)).toThrow(/Refund Now/i);
    expect(requireExcessSettlementChoice(100, "retain_credit")).toBe("retain_credit");
    expect(requireExcessSettlementChoice(0, null)).toBeNull();
  });

  it("lists commit blockers for Decisions 01/04/06/07", () => {
    const blockers = listReturnCommitBlockers({
      includeFarmerPath: true,
      excessSettlementChoice: "refund_now",
      physicalGoodsReceived: true,
    });
    expect(blockers).toEqual(
      expect.arrayContaining([
        "decision_01_capability",
        "decision_04_farmer_overpayment",
        "decision_06_returned_stock",
        "decision_07_refund_and_return_credit",
      ]),
    );
    expect(RETURN_COMMIT_BLOCKED_MESSAGE).toMatch(/Decisions 01, 04, 06, and 07/);
  });
});

describe("phase 43K deferred refund / lot / resale / disposal", () => {
  it("computes available return credit", () => {
    expect(
      computeAvailableReturnCreditMinor({
        originalCreditMinor: 100_000,
        validApplicationsMinor: 40_000,
        validCompletedRefundsMinor: 25_000,
      }),
    ).toBe(35_000);
  });

  it("previews partial deferred refund remaining credit", () => {
    const impact = computeDeferredRefundImpactPreview({
      availableCreditMinor: 100_000,
      refundAmountMinor: 40_000,
    });
    expect(impact.remainingCreditMinor).toBe(60_000);
    expect(impact.refundMethod).toBe("cash");
    expect(listDeferredRefundCommitBlockers()).toEqual([
      "decision_01_capability",
      "decision_07_refund_and_return_credit",
    ]);
  });

  it("computes available lot quantity and presentation", () => {
    expect(
      computeAvailableReturnLotHundredths({
        receivedWeightHundredths: 1000,
        resoldWeightHundredths: 250,
        disposedWeightHundredths: 100,
      }),
    ).toBe(650);
    expect(
      deriveReturnLotPresentationStatus({
        receivedWeightHundredths: 1000,
        resoldWeightHundredths: 0,
        disposedWeightHundredths: 0,
        availableWeightHundredths: 1000,
        costBasisStatus: "undetermined",
      }),
    ).toBe("cost_basis_unresolved");
  });

  it("computes resale proceeds with zero farmer entitlement", () => {
    const impact = computeResaleImpactPreview({
      availableWeightHundredths: 1000,
      resaleQuantityHundredths: 400,
      resaleUnitPricePerKgMinor: 12_000,
    });
    expect(impact.resaleProceedsMinor).toBe(48_000);
    expect(impact.farmerEntitlementMinor).toBe(0);
    expect(impact.saleType).toBe("returned_stock_resale");
    expect(listResaleFinalizeBlockers()).toEqual([
      "decision_01_capability",
      "decision_06_returned_stock",
    ]);
  });

  it("keeps P/L undetermined without approved cost basis", () => {
    expect(
      computeResaleProfitLossMinor({
        resaleProceedsMinor: 50_000,
        approvedCostBasisMinor: null,
        applicableExpensesMinor: 0,
      }),
    ).toEqual({ profitLossMinor: null, status: "undetermined" });
  });

  it("previews disposal without inventing loss amount", () => {
    const impact = computeDisposalImpactPreview({
      availableWeightHundredths: 800,
      disposalQuantityHundredths: 300,
      costBasisStatus: "undetermined",
    });
    expect(impact.remainingLotAfterHundredths).toBe(500);
    expect(impact.profitLossDetermined).toBe(false);
    expect(listDisposalCommitBlockers()).toEqual([
      "decision_01_capability",
      "decision_06_returned_stock",
    ]);
  });
});
