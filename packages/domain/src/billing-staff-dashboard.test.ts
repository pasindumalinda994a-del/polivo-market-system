import { describe, expect, it } from "vitest";

import {
  classifyDashboardBill,
  contributesToPostedBillTotal,
  distinctBillCount,
} from "./billing-staff-dashboard.js";

const BUYER_PARTIAL = {
  billId: "bill-partial",
  partyId: "buyer-1",
  partyShortCode: "KA",
  billNumber: "T-444445",
  businessDate: "2026-12-02",
  recordedAt: "2026-12-02T04:00:00.000Z",
  settledAmountMinor: 8_000_000,
  remainingAmountMinor: 2_000_000,
  paymentStatus: "partially_paid" as const,
};

describe("classifyDashboardBill", () => {
  it("places a fully paid bill only on the paid card", () => {
    const classified = classifyDashboardBill({
      ...BUYER_PARTIAL,
      billNumber: "T-444444",
      settledAmountMinor: 10_000_000,
      remainingAmountMinor: 0,
      paymentStatus: "fully_paid",
    });
    expect(classified.paid?.settledAmountMinor).toBe(10_000_000);
    expect(classified.paid?.settlementLabel).toBe("fully_paid");
    expect(classified.remaining).toBeNull();
    expect(classified.unpaid).toBeNull();
  });

  it("keeps one bill id on the paid and remaining cards for a partial settlement", () => {
    const classified = classifyDashboardBill(BUYER_PARTIAL);
    expect(classified.paid?.settledAmountMinor).toBe(8_000_000);
    expect(classified.paid?.settlementLabel).toBe("partially_paid");
    expect(classified.remaining?.remainingAmountMinor).toBe(2_000_000);
    expect(classified.paid?.billId).toBe(classified.remaining?.billId);
    expect(classified.unpaid).toBeNull();
    expect(distinctBillCount([classified.paid!.billId, classified.remaining!.billId])).toBe(1);
  });

  it("keeps an unpaid finalized bill off the paid and remaining cards", () => {
    const classified = classifyDashboardBill({
      ...BUYER_PARTIAL,
      settledAmountMinor: 0,
      remainingAmountMinor: 10_000_000,
      paymentStatus: "unpaid",
    });
    expect(classified.paid).toBeNull();
    expect(classified.remaining).toBeNull();
    expect(classified.unpaid?.outstandingAmountMinor).toBe(10_000_000);
    expect(classified.unpaid?.billNumber).toBe("T-444445");
  });

  it("excludes drafts from posted bill totals", () => {
    expect(contributesToPostedBillTotal("draft")).toBe(false);
    expect(contributesToPostedBillTotal("finalized")).toBe(true);
  });
});
