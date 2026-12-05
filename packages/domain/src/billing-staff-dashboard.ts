/**
 * Presentation classification for the Phase 43B read-only dashboard.
 * Amounts are supplied by the stall service. This module does not post,
 * allocate, or round money.
 */

export type DashboardPaymentStatus = "unpaid" | "partially_paid" | "fully_paid";

export type DashboardBillInput = {
  billId: string;
  partyId: string;
  partyShortCode: string;
  billNumber: string;
  businessDate: string;
  recordedAt: string | null;
  settledAmountMinor: number;
  remainingAmountMinor: number;
  paymentStatus: DashboardPaymentStatus;
};

export type DashboardPaidRow = {
  billId: string;
  partyId: string;
  partyShortCode: string;
  billNumber: string;
  settlementLabel: "fully_paid" | "partially_paid";
  settledAmountMinor: number;
  businessDate: string;
  recordedAt: string | null;
};

export type DashboardRemainingRow = {
  billId: string;
  partyId: string;
  partyShortCode: string;
  billNumber: string;
  remainingAmountMinor: number;
  settlementLabel: "partially_paid";
  businessDate: string;
};

export type DashboardUnpaidRow = {
  billId: string;
  partyId: string;
  partyShortCode: string;
  billNumber: string;
  outstandingAmountMinor: number;
  settlementLabel: "unpaid";
  businessDate: string;
};

export type ClassifiedDashboardBill = {
  paid: DashboardPaidRow | null;
  remaining: DashboardRemainingRow | null;
  unpaid: DashboardUnpaidRow | null;
};

function identity(bill: DashboardBillInput) {
  return {
    billId: bill.billId,
    partyId: bill.partyId,
    partyShortCode: bill.partyShortCode,
    billNumber: bill.billNumber,
    businessDate: bill.businessDate,
  };
}

/**
 * Place one authoritative bill on the paid, remaining, and unpaid cards.
 * A partial bill keeps one bill id on the paid and remaining cards.
 * A draft is not a bill and must not be passed here.
 */
export function classifyDashboardBill(bill: DashboardBillInput): ClassifiedDashboardBill {
  if (bill.paymentStatus === "fully_paid") {
    return {
      paid: {
        ...identity(bill),
        settlementLabel: "fully_paid",
        settledAmountMinor: bill.settledAmountMinor,
        recordedAt: bill.recordedAt,
      },
      remaining: null,
      unpaid: null,
    };
  }
  if (bill.paymentStatus === "partially_paid") {
    return {
      paid: {
        ...identity(bill),
        settlementLabel: "partially_paid",
        settledAmountMinor: bill.settledAmountMinor,
        recordedAt: bill.recordedAt,
      },
      remaining: {
        ...identity(bill),
        settlementLabel: "partially_paid",
        remainingAmountMinor: bill.remainingAmountMinor,
      },
      unpaid: null,
    };
  }
  return {
    paid: null,
    remaining: null,
    unpaid: {
      ...identity(bill),
      settlementLabel: "unpaid",
      outstandingAmountMinor: bill.remainingAmountMinor,
    },
  };
}

/** Count unique bill ids. A partial bill that appears on two cards counts once. */
export function distinctBillCount(billIds: readonly string[]): number {
  return new Set(billIds).size;
}

/** Drafts are unposted and must not be added into posted bill totals. */
export function contributesToPostedBillTotal(recordKind: "draft" | "finalized"): boolean {
  return recordKind === "finalized";
}
