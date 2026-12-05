import { describe, expect, it } from "vitest";
import type { EligibleObligationItemDto } from "@polivo/contracts";

import {
  FULLY_PAID_SETTLEMENT_BLOCKED_MESSAGE,
  FARMER_EXCESS_BLOCKED_MESSAGE,
  MISSING_RECEIVE_CAPABILITY_MESSAGE,
  TEMPORARY_SETTLEMENT_BLOCKED_MESSAGE,
  buildAllocationPlan,
  buildCurrentBillOnlyAmounts,
  checkSettlementPreconditions,
  resolvePostedAmountMinor,
  settlementConfirmHeadline,
  settlementDirectionLabel,
} from "./bill-to-bill-settlement";

function obligation(
  overrides: Partial<EligibleObligationItemDto> & Pick<EligibleObligationItemDto, "targetId">,
): EligibleObligationItemDto {
  return {
    obligationKind: "trader_bill",
    label: "T-444444",
    businessDate: "2026-12-01",
    effectiveAmountMinor: 10_000_00,
    activeAllocatedMinor: 0,
    remainingMinor: 10_000_00,
    documentKind: "trader_bill",
    documentId: overrides.targetId,
    documentNumber: "T-444444",
    farmerBillId: null,
    ...overrides,
  };
}

describe("checkSettlementPreconditions", () => {
  const base = {
    hostAvailable: true,
    signedIn: true,
    partyKind: "trader" as const,
    partyId: "buyer-1",
    isTemporaryParty: false,
    canReceive: true,
    canPay: false,
    canCheque: false,
    mode: "buyer_receipt" as const,
    paymentStatus: "unpaid" as const,
    busy: false,
  };

  it("blocks temporary parties", () => {
    const result = checkSettlementPreconditions({ ...base, isTemporaryParty: true });
    expect(result).toEqual({ ok: false, message: TEMPORARY_SETTLEMENT_BLOCKED_MESSAGE });
  });

  it("blocks missing receive capability", () => {
    const result = checkSettlementPreconditions({ ...base, canReceive: false });
    expect(result).toEqual({ ok: false, message: MISSING_RECEIVE_CAPABILITY_MESSAGE });
  });

  it("blocks fully paid bill settlement", () => {
    const result = checkSettlementPreconditions({ ...base, paymentStatus: "fully_paid" });
    expect(result).toEqual({ ok: false, message: FULLY_PAID_SETTLEMENT_BLOCKED_MESSAGE });
  });

  it("allows registered buyer receipt when capable", () => {
    expect(checkSettlementPreconditions(base)).toEqual({ ok: true });
  });
});

describe("resolvePostedAmountMinor", () => {
  it("returns allocated-only amount when returning excess now", () => {
    const result = resolvePostedAmountMinor({
      mode: "buyer_receipt",
      enteredAmountMinor: 25_000_00,
      allocatedTotalMinor: 20_000_00,
      excessTreatment: "return_now",
    });
    expect(result).toEqual({ amountMinor: 20_000_00, error: null });
  });

  it("retains full entered amount as credit when requested", () => {
    const result = resolvePostedAmountMinor({
      mode: "buyer_receipt",
      enteredAmountMinor: 25_000_00,
      allocatedTotalMinor: 20_000_00,
      excessTreatment: "retain_credit",
    });
    expect(result).toEqual({ amountMinor: 25_000_00, error: null });
  });

  it("rejects silent farmer overpayment", () => {
    const result = resolvePostedAmountMinor({
      mode: "farmer_payout",
      enteredAmountMinor: 12_000_00,
      allocatedTotalMinor: 10_000_00,
      excessTreatment: "return_now",
    });
    expect(result.error).toBe(FARMER_EXCESS_BLOCKED_MESSAGE);
  });

  it("allows unallocated farmer advance with empty allocations", () => {
    const result = resolvePostedAmountMinor({
      mode: "farmer_advance",
      enteredAmountMinor: 5_000_00,
      allocatedTotalMinor: 0,
      excessTreatment: "return_now",
    });
    expect(result).toEqual({ amountMinor: 5_000_00, error: null });
  });
});

describe("buildCurrentBillOnlyAmounts", () => {
  it("preselects only the focused bill", () => {
    const rows = [
      obligation({ targetId: "bill-a", documentId: "bill-a", remainingMinor: 20_000_00 }),
      obligation({
        targetId: "bill-b",
        documentId: "bill-b",
        documentNumber: "T-444445",
        remainingMinor: 10_000_00,
      }),
    ];
    const amounts = buildCurrentBillOnlyAmounts(rows, "bill-b", 7_000_00);
    expect(amounts).toEqual({ "trader_bill:bill-b": "7000.00" });
    expect(amounts["trader_bill:bill-a"]).toBeUndefined();
  });
});

describe("buildAllocationPlan", () => {
  it("ignores unchecked obligations", () => {
    const rows = [
      obligation({ targetId: "bill-a", remainingMinor: 20_000_00 }),
      obligation({ targetId: "bill-b", remainingMinor: 10_000_00 }),
    ];
    const plan = buildAllocationPlan(rows, { "trader_bill:bill-b": "5000.00" });
    expect(plan.allocatedTotalMinor).toBe(5_000_00);
    expect(plan.inputs).toHaveLength(1);
    expect(plan.inputs[0]?.targetId).toBe("bill-b");
  });
});

describe("settlement labels", () => {
  it("names money direction clearly", () => {
    expect(settlementDirectionLabel("buyer_receipt")).toBe("Receive from buyer");
    expect(settlementDirectionLabel("farmer_advance_apply")).toBe("Apply farmer advance");
    expect(
      settlementConfirmHeadline({
        mode: "buyer_credit_apply",
        partyShortCode: "KA",
        amountMinor: 0,
        allocatedTotalMinor: 1_000_00,
        creditAppliedMinor: 1_000_00,
        advanceAppliedMinor: 0,
        excessTreatment: null,
      }),
    ).toContain("No new cash receipt");
  });
});
