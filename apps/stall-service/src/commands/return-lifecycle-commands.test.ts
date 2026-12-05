import { describe, expect, it, vi } from "vitest";

import {
  DEFERRED_REFUND_COMMIT_BLOCKED_MESSAGE,
  DISPOSAL_COMMIT_BLOCKED_MESSAGE,
  RESALE_FINALIZE_BLOCKED_MESSAGE,
} from "@polivo/domain";

import {
  commitDeferredRefundBlocked,
  commitDisposalBlocked,
  finalizeResaleBlocked,
  previewDeferredRefund,
  previewDisposal,
  previewResale,
} from "./return-lifecycle-commands.js";

vi.mock("@polivo/db-local", async () => {
  const actual = await vi.importActual<typeof import("@polivo/db-local")>("@polivo/db-local");
  return {
    ...actual,
    getReturnCreditById: () => ({
      id: "credit-1",
      stallId: "stall-1",
      sourceReturnOperationId: "op-ret-1",
      sourceSaleLineId: "line-1",
      traderId: "trader-1",
      traderCode: "B1",
      traderDisplayName: "Buyer",
      traderBillId: "tb-1",
      traderBillNumber: "T-444444",
      originalCreditMinor: 100_000,
      appliedMinor: 0,
      refundedMinor: 0,
      availableCreditMinor: 100_000,
      status: "open" as const,
      businessDate: "2026-12-04",
      recordedAt: "2026-12-04T10:00:00.000Z",
    }),
    getReturnLotById: () => ({
      id: "lot-1",
      stallId: "stall-1",
      physicalReturnId: "pr-1",
      operationId: "op-ret-1",
      sourceSaleLineId: "line-1",
      vegetableId: "veg-1",
      vegetableCode: "CA",
      vegetableDisplayName: "Carrot",
      farmerId: "farmer-1",
      traderId: "trader-1",
      traderBillId: "tb-1",
      traderBillNumber: "T-444444",
      receivedWeightHundredths: 1000,
      resoldWeightHundredths: 0,
      disposedWeightHundredths: 0,
      availableWeightHundredths: 1000,
      presentationStatus: "cost_basis_unresolved" as const,
      costBasisStatus: "undetermined" as const,
      businessDate: "2026-12-04",
      createdAt: "2026-12-04T10:00:00.000Z",
    }),
  };
});

describe("return lifecycle commands (43K gated)", () => {
  it("previews deferred refund and keeps commitAllowed false", () => {
    const preview = previewDeferredRefund({} as never, "stall-1", {
      creditId: "credit-1",
      refundAmountMinor: 40_000,
      refundMethod: "cash",
      reason: "Partial cash refund",
      expectedCreditAvailableMinor: 100_000,
    });
    expect(preview.commitAllowed).toBe(false);
    expect(preview.impact.remainingCreditMinor).toBe(60_000);
    expect(preview.commitBlockedMessage).toBe(DEFERRED_REFUND_COMMIT_BLOCKED_MESSAGE);
  });

  it("blocks deferred refund commit without durable writes", () => {
    const preview = previewDeferredRefund({} as never, "stall-1", {
      creditId: "credit-1",
      refundAmountMinor: 40_000,
      refundMethod: "cash",
      reason: "Partial cash refund",
      expectedCreditAvailableMinor: 100_000,
    });
    const blocked = commitDeferredRefundBlocked({} as never, "stall-1", {
      creditId: "credit-1",
      refundAmountMinor: 40_000,
      refundMethod: "cash",
      reason: "Partial cash refund",
      expectedCreditAvailableMinor: 100_000,
      previewFingerprint: preview.previewFingerprint,
      operationId: "op-refund-1",
    });
    expect(blocked.committed).toBe(false);
    expect(blocked.message).toBe(DEFERRED_REFUND_COMMIT_BLOCKED_MESSAGE);
  });

  it("previews resale with zero farmer entitlement and blocks finalize", () => {
    const preview = previewResale({} as never, "stall-1", {
      sourceReturnLotId: "lot-1",
      buyerId: "buyer-2",
      vegetableId: "veg-1",
      resaleQuantityHundredths: 400,
      resaleUnitPricePerKgMinor: 12_000,
      expectedAvailableHundredths: 1000,
    });
    expect(preview.finalizeAllowed).toBe(false);
    expect(preview.impact.farmerEntitlementMinor).toBe(0);
    expect(preview.impact.saleType).toBe("returned_stock_resale");
    expect(preview.finalizeBlockedMessage).toBe(RESALE_FINALIZE_BLOCKED_MESSAGE);

    const blocked = finalizeResaleBlocked({} as never, "stall-1", {
      sourceReturnLotId: "lot-1",
      buyerId: "buyer-2",
      vegetableId: "veg-1",
      resaleQuantityHundredths: 400,
      resaleUnitPricePerKgMinor: 12_000,
      expectedAvailableHundredths: 1000,
      previewFingerprint: preview.previewFingerprint,
      operationId: "op-resale-1",
    });
    expect(blocked.finalized).toBe(false);
  });

  it("previews disposal and blocks commit", () => {
    const preview = previewDisposal({} as never, "stall-1", {
      returnLotId: "lot-1",
      disposalQuantityHundredths: 250,
      reason: "Spoilage",
      expectedAvailableHundredths: 1000,
    });
    expect(preview.commitAllowed).toBe(false);
    expect(preview.impact.profitLossDetermined).toBe(false);
    expect(preview.commitBlockedMessage).toBe(DISPOSAL_COMMIT_BLOCKED_MESSAGE);

    const blocked = commitDisposalBlocked({} as never, "stall-1", {
      returnLotId: "lot-1",
      disposalQuantityHundredths: 250,
      reason: "Spoilage",
      expectedAvailableHundredths: 1000,
      previewFingerprint: preview.previewFingerprint,
      operationId: "op-disposal-1",
    });
    expect(blocked.committed).toBe(false);
  });
});
