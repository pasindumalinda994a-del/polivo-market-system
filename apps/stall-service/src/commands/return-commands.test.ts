import { describe, expect, it, vi } from "vitest";

import { RETURN_COMMIT_BLOCKED_MESSAGE } from "@polivo/domain";

import { commitReturnBlocked, previewReturn } from "./return-commands.js";

vi.mock("@polivo/db-local", async () => {
  const actual = await vi.importActual<typeof import("@polivo/db-local")>("@polivo/db-local");
  return {
    ...actual,
    getReturnSourceBySaleLineId: () => ({
      saleLineId: "line-1",
      saleId: "sale-1",
      sourceRevision: 2,
      traderBillId: "tb-1",
      traderBillNumber: "T-444444",
      farmerBillId: null,
      farmerBillNumber: null,
      traderId: "trader-1",
      traderCode: "B1",
      traderDisplayName: "Buyer",
      farmerId: "farmer-1",
      farmerCode: "F1",
      farmerDisplayName: "Farmer",
      vegetableId: "veg-1",
      vegetableCode: "CA",
      vegetableDisplayName: "Carrot",
      businessDate: "2026-12-04",
      correctionStatus: "active" as const,
      soldWeightHundredths: 10_000,
      previouslyReturnedHundredths: 0,
      remainingReturnableHundredths: 10_000,
      originalUnitPricePerKgMinor: 10_000,
      originalCommissionRatePerKgMinor: 500,
      packagingRentMinor: 0,
      lineSaleAmountMinor: 1_000_000,
      traderPaysMinor: 1_000_000,
      farmerReceivesMinor: 950_000,
      appliedCommissionAmountMinor: 50_000,
      sourceBillOutstandingMinor: 200_000,
      eligibilityCode: "allowed" as const,
      eligibilityMessage: "Source is eligible for return preview.",
      identityClassification: "permanent",
    }),
  };
});

describe("return commands", () => {
  it("previews impact and keeps commitAllowed false", () => {
    const preview = previewReturn({} as never, "stall-1", {
      sourceSaleLineId: "line-1",
      returnMode: "buyer",
      returnedWeightHundredths: 3_000,
      quantityBasis: "billing_weight",
      reason: "Quality issue",
      excessSettlementChoice: "retain_credit",
      physicalGoodsReceived: true,
      lossReason: null,
      expectedSourceRevision: 2,
    });
    expect(preview.commitAllowed).toBe(false);
    expect(preview.commitBlockedMessage).toBe(RETURN_COMMIT_BLOCKED_MESSAGE);
    expect(preview.impact.grossReturnValueMinor).toBe(300_000);
    expect(preview.impact.debtReductionMinor).toBe(200_000);
    expect(preview.impact.excessMinor).toBe(100_000);
    expect(preview.impact.packagingRentRefundedMinor).toBe(0);
    expect(preview.resaleDisposalDeferredToPhase).toBe("43K");
  });

  it("blocks commit without writing financial rows", () => {
    const preview = previewReturn({} as never, "stall-1", {
      sourceSaleLineId: "line-1",
      returnMode: "buyer",
      returnedWeightHundredths: 3_000,
      quantityBasis: "billing_weight",
      reason: "Quality issue",
      excessSettlementChoice: "refund_now",
      physicalGoodsReceived: true,
      lossReason: null,
      expectedSourceRevision: 2,
    });
    const blocked = commitReturnBlocked({} as never, "stall-1", {
      sourceSaleLineId: "line-1",
      returnMode: "buyer",
      returnedWeightHundredths: 3_000,
      quantityBasis: "billing_weight",
      reason: "Quality issue",
      excessSettlementChoice: "refund_now",
      physicalGoodsReceived: true,
      lossReason: null,
      expectedSourceRevision: 2,
      previewFingerprint: preview.previewFingerprint,
      operationId: "op-1",
    });
    expect(blocked.committed).toBe(false);
    expect(blocked.message).toBe(RETURN_COMMIT_BLOCKED_MESSAGE);
    expect(blocked.commitBlockers.length).toBeGreaterThan(0);
  });
});
