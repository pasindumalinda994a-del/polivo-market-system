import { describe, expect, it } from "vitest";

import {
  DEFERRED_REFUND_COMMIT_BLOCKED_UI_MESSAGE,
  DISPOSAL_COMMIT_BLOCKED_UI_MESSAGE,
  RESALE_FINALIZE_BLOCKED_UI_MESSAGE,
  RETURN_COMMIT_BLOCKED_UI_MESSAGE,
  canSelectSourceLine,
  confirmDeferredRefundGate,
  confirmDisposalGate,
  confirmResaleFinalizeGate,
  confirmReturnGate,
  historyReturnTarget,
  parseMoneyRupeeInput,
  parseReturnKgInput,
  returnModeFromLayout,
} from "./returns";

describe("returns helpers", () => {
  it("parses positive kg input to hundredths", () => {
    expect(parseReturnKgInput("4")).toBe(400);
    expect(parseReturnKgInput("4.25")).toBe(425);
    expect(parseReturnKgInput("0")).toBeNull();
    expect(parseReturnKgInput("-1")).toBeNull();
    expect(parseReturnKgInput("1.234")).toBeNull();
  });

  it("allows only eligible source lines with remaining quantity", () => {
    expect(
      canSelectSourceLine({
        saleLineId: "line-1",
        saleId: "sale-1",
        traderBillId: "tb-1",
        traderBillNumber: "T-1",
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
        correctionStatus: "active",
        soldWeightHundredths: 2500,
        previouslyReturnedHundredths: 500,
        remainingReturnableHundredths: 2000,
        originalUnitPricePerKgMinor: 10000,
        originalCommissionRatePerKgMinor: 500,
        sourceBillOutstandingMinor: 100000,
        eligibilityCode: "allowed",
        eligibilityMessage: "ok",
      }),
    ).toBe(true);
  });

  it("keeps confirm return gated", () => {
    const gate = confirmReturnGate({
      preview: null,
      hostAvailable: true,
      signedIn: true,
    });
    expect(gate.allowed).toBe(false);
    expect(gate.reason).toMatch(/Preview Impact/i);

    const blocked = confirmReturnGate({
      preview: {
        commitAllowed: false,
      } as never,
      hostAvailable: true,
      signedIn: true,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe(RETURN_COMMIT_BLOCKED_UI_MESSAGE);
  });

  it("keeps deferred refund / resale / disposal confirms gated", () => {
    expect(
      confirmDeferredRefundGate({ preview: null, hostAvailable: true, signedIn: true }).reason,
    ).toMatch(/Preview Refund/i);
    expect(
      confirmDeferredRefundGate({
        preview: { commitAllowed: false } as never,
        hostAvailable: true,
        signedIn: true,
      }).reason,
    ).toBe(DEFERRED_REFUND_COMMIT_BLOCKED_UI_MESSAGE);
    expect(
      confirmResaleFinalizeGate({
        preview: { finalizeAllowed: false } as never,
        hostAvailable: true,
        signedIn: true,
      }).reason,
    ).toBe(RESALE_FINALIZE_BLOCKED_UI_MESSAGE);
    expect(
      confirmDisposalGate({
        preview: { commitAllowed: false } as never,
        hostAvailable: true,
        signedIn: true,
      }).reason,
    ).toBe(DISPOSAL_COMMIT_BLOCKED_UI_MESSAGE);
    expect(returnModeFromLayout("farmer_return")).toBe("farmer");
    expect(parseMoneyRupeeInput("10.50")).toBe(1050);
  });

  it("enables history return entry for active bills", () => {
    const buyer = historyReturnTarget({
      kind: "bill",
      billType: "trader",
      saleId: "sale-1",
      id: "bill-1",
      number: "T-444444",
      partyId: "buyer-1",
      correctionStatus: "active",
    });
    expect(buyer.enabled).toBe(true);
    expect(buyer.entry?.returnMode).toBe("buyer");

    const payment = historyReturnTarget({
      kind: "payment",
      saleId: null,
      id: "pay-1",
      number: "R-1",
      partyId: "buyer-1",
    });
    expect(payment.enabled).toBe(false);
  });
});
