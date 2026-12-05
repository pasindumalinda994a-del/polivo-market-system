import { describe, expect, it } from "vitest";
import type { BillHistoryListItemDto, PaymentListItemDto } from "@polivo/contracts";

import {
  PHYSICAL_RETURN_BLOCKED_MESSAGE,
  MISSING_CORRECT_CAPABILITY_MESSAGE,
  MISSING_REVERSE_CAPABILITY_MESSAGE,
  billItemToHistoryRow,
  filterHistoryRows,
  matchesSearchQuery,
  paymentItemToHistoryRow,
  resolveHistoryActions,
} from "./history-documents";

function bill(overrides: Partial<BillHistoryListItemDto> = {}): BillHistoryListItemDto {
  return {
    billType: "trader",
    billId: "bill-1",
    billNumber: "T-444444",
    partyId: "buyer-1",
    partyCode: "KA",
    partyDisplayName: "Kamal",
    businessDate: "2026-12-01",
    issuedAt: "2026-12-01T10:00:00.000Z",
    originalAmountMinor: 100_000_00,
    documentStatus: "finalized",
    correctionStatus: "active",
    hasCorrection: false,
    saleId: "sale-1",
    replacementBillId: null,
    paymentStatus: "unpaid",
    ...overrides,
  };
}

function payment(overrides: Partial<PaymentListItemDto> = {}): PaymentListItemDto {
  return {
    paymentId: "pay-1",
    referenceNumber: "R-100001",
    partyKind: "trader",
    partyId: "buyer-1",
    partyCode: "KA",
    partyDisplayName: "Kamal",
    direction: "receive",
    method: "cash",
    amountMinor: 50_000_00,
    status: "posted",
    businessDate: "2026-12-01",
    recordedAt: "2026-12-01T11:00:00.000Z",
    allocatedTotalMinor: 50_000_00,
    unappliedAmountMinor: 0,
    chequeNumber: null,
    issuingBankLabel: null,
    physicalHandoverDate: null,
    ...overrides,
  };
}

describe("history document mapping", () => {
  it("maps buyer bills and receipts", () => {
    expect(billItemToHistoryRow(bill()).documentType).toBe("buyer_bill");
    expect(paymentItemToHistoryRow(payment()).documentType).toBe("receipt");
    expect(
      paymentItemToHistoryRow(
        payment({ direction: "pay", referenceNumber: "P-100001", partyKind: "farmer" }),
      ).documentType,
    ).toBe("payout");
  });

  it("filters by search and type", () => {
    const rows = [
      billItemToHistoryRow(bill()),
      paymentItemToHistoryRow(payment({ referenceNumber: "R-200002", partyCode: "NI" })),
    ];
    expect(filterHistoryRows(rows, { documentType: "receipt", search: "", fromDate: null, toDate: null })).toHaveLength(
      1,
    );
    expect(matchesSearchQuery(rows[0]!, "ka")).toBe(true);
    expect(matchesSearchQuery(rows[0]!, "zzz")).toBe(false);
  });
});

describe("resolveHistoryActions", () => {
  const caps = {
    canCorrect: true,
    canCancel: true,
    canReverse: true,
    canReprint: true,
  };

  it("enables correct/cancel for active trader bills", () => {
    const actions = resolveHistoryActions(billItemToHistoryRow(bill()), caps);
    expect(actions.correct.enabled).toBe(true);
    expect(actions.cancel.enabled).toBe(true);
    expect(actions.physicalReturn.enabled).toBe(true);
  });

  it("keeps physical return disabled without a selected bill", () => {
    const actions = resolveHistoryActions(null, caps);
    expect(actions.physicalReturn.enabled).toBe(false);
    expect(actions.physicalReturn.reason).toBe(PHYSICAL_RETURN_BLOCKED_MESSAGE);
  });

  it("blocks correct without capability", () => {
    const actions = resolveHistoryActions(billItemToHistoryRow(bill()), {
      ...caps,
      canCorrect: false,
    });
    expect(actions.correct.enabled).toBe(false);
    expect(actions.correct.reason).toBe(MISSING_CORRECT_CAPABILITY_MESSAGE);
  });

  it("enables payment reverse for posted receipts only with capability", () => {
    const row = paymentItemToHistoryRow(payment());
    expect(resolveHistoryActions(row, caps).reversePayment.enabled).toBe(true);
    expect(
      resolveHistoryActions(row, { ...caps, canReverse: false }).reversePayment.reason,
    ).toBe(MISSING_REVERSE_CAPABILITY_MESSAGE);
  });
});
