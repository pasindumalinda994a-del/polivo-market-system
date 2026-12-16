import { afterEach, describe, expect, it, vi } from "vitest";
import type { SalePreviewResponse, TraderBillRecordDto } from "@polivo/contracts";

import {
  AMOUNT_RECEIVED_ABOVE_TOTAL_MESSAGE,
  AMOUNT_RECEIVED_INVALID_MESSAGE,
  EMPTY_DRAFT_FINALIZE_MESSAGE,
  UNSAVED_LINE_FINALIZE_MESSAGE,
  buildFinalizeConfirmSummary,
  checkFinalizePreconditions,
  postCurrentBillCashReceipt,
  postedBillOutstandingMinor,
  postedBillSettledMinor,
  buyerBillListDestination,
  resolveAmountReceivedToday,
  settlementLabelFromPaymentStatus,
} from "./buyer-bill-finalize";
import type { BuyerBillAcceptedLine } from "./buyer-bill-draft";

const line: BuyerBillAcceptedLine = {
  lineId: "line-1",
  farmerId: "farmer-1",
  farmerShortCode: "SU",
  farmerDisplayName: "Sunil",
  vegetableId: "veg-1",
  vegetableShortCode: "CARROT",
  vegetableDisplayName: "Carrot",
  packageTypeId: "pkg-1",
  packageTypeShortCode: "BAG",
  packageTypeDisplayName: "Bag",
  packageQuantity: 1,
  grossWeightHundredths: 1000,
  packagingWeightHundredths: 0,
  netWeightHundredths: 1000,
  unitPricePerKgMinor: 20_000,
  rentPerPackageMinor: 0,
  totalPackagingRentMinor: 0,
  vegetableValueMinor: 200_000,
  buyerLineTotalMinor: 200_000,
};

const basePrecondition = {
  canFinalize: true,
  hostAvailable: true,
  signedIn: true,
  saleId: "sale-1",
  revision: 2,
  buyer: { registrationClassification: "permanent" as const },
  lines: [line],
  entryDirty: false,
  busy: false,
};

describe("checkFinalizePreconditions", () => {
  it("allows a saved registered-party draft with lines", () => {
    expect(checkFinalizePreconditions(basePrecondition)).toEqual({ ok: true });
  });

  it("blocks missing finalize capability", () => {
    expect(checkFinalizePreconditions({ ...basePrecondition, canFinalize: false })).toEqual({
      ok: false,
      message: "Missing bills.finalize capability.",
    });
  });

  it("allows temporary buyers", () => {
    expect(
      checkFinalizePreconditions({
        ...basePrecondition,
        buyer: { registrationClassification: "temporary" },
      }),
    ).toEqual({ ok: true });
  });

  it("allows drafts with a temporary farmer on an accepted line", () => {
    expect(
      checkFinalizePreconditions({
        ...basePrecondition,
        lines: [{ ...line, farmerRegistrationClassification: "temporary" }],
      }),
    ).toEqual({ ok: true });
  });

  it("blocks empty drafts and dirty entry lines", () => {
    expect(checkFinalizePreconditions({ ...basePrecondition, lines: [] })).toEqual({
      ok: false,
      message: EMPTY_DRAFT_FINALIZE_MESSAGE,
    });
    expect(checkFinalizePreconditions({ ...basePrecondition, entryDirty: true })).toEqual({
      ok: false,
      message: UNSAVED_LINE_FINALIZE_MESSAGE,
    });
  });
});

describe("buildFinalizeConfirmSummary", () => {
  it("uses ADR trader-pays as final total with zero received now", () => {
    const preview: SalePreviewResponse = {
      saleId: "sale-1",
      draftRevision: 3,
      draftReference: "D-00001",
      traderId: "buyer-1",
      businessDate: "2026-12-03",
      commissionPolicyId: "policy-1",
      commissionVersionId: "version-1",
      calculationFingerprint: "fp-1",
      readyToFinalize: true,
      issues: [],
      lines: [],
      totalSaleAmountMinor: 200_000,
      totalCommissionMinor: 15_000,
      totalTraderPaysMinor: 200_000,
      totalFarmerReceivesBeforeDeductionsMinor: 185_000,
    };
    const summary = buildFinalizeConfirmSummary({
      buyerShortCode: "AM",
      buyerDisplayName: "Amal",
      workingDate: "2026-12-03",
      draftReference: preview.draftReference ?? "sale-1",
      lines: [line],
      preview,
      packagingRentPreviewMinor: 0,
    });
    expect(summary.draftReference).toBe("D-00001");
    expect(summary.finalTotalMinor).toBe(200_000);
    expect(summary.receivedNowMinor).toBe(0);
    expect(summary.outstandingAfterFinalizationMinor).toBe(200_000);
    expect(summary.readyToFinalize).toBe(true);
    expect(summary.unroundedTotalMinor).toBeNull();
  });

  it("keeps confirm ready when a line farmer is temporary", () => {
    const preview: SalePreviewResponse = {
      saleId: "sale-1",
      draftRevision: 3,
      draftReference: "D-00001",
      traderId: "buyer-1",
      businessDate: "2026-12-03",
      commissionPolicyId: "policy-1",
      commissionVersionId: "version-1",
      calculationFingerprint: "fp-1",
      readyToFinalize: true,
      issues: [],
      lines: [],
      totalSaleAmountMinor: 200_000,
      totalCommissionMinor: 15_000,
      totalTraderPaysMinor: 200_000,
      totalFarmerReceivesBeforeDeductionsMinor: 185_000,
    };
    const summary = buildFinalizeConfirmSummary({
      buyerShortCode: "AM",
      buyerDisplayName: "Amal",
      workingDate: "2026-12-03",
      draftReference: preview.draftReference ?? "sale-1",
      lines: [{ ...line, farmerRegistrationClassification: "temporary" }],
      preview,
      packagingRentPreviewMinor: 0,
      buyer: { registrationClassification: "permanent" },
    });
    expect(summary.readyToFinalize).toBe(true);
    expect(summary.calculationFingerprint).toBe("fp-1");
    expect(summary.issues).toEqual([]);
    expect(summary.roundingAdjustmentMinor).toBeNull();
  });
});

describe("resolveAmountReceivedToday", () => {
  const total = 200_000;

  it("keeps the bill unpaid for a blank or zero amount", () => {
    for (const text of ["", "   ", "0", "0.0", "0.00"]) {
      expect(resolveAmountReceivedToday(text, total)).toEqual({
        ok: true,
        receivedNowMinor: 0,
        outstandingAfterFinalizationMinor: total,
      });
    }
  });

  it("reduces outstanding by a partial amount and allows the full bill total", () => {
    expect(resolveAmountReceivedToday("80", total)).toEqual({
      ok: true,
      receivedNowMinor: 8_000,
      outstandingAfterFinalizationMinor: 192_000,
    });
    expect(resolveAmountReceivedToday("80.50", total)).toEqual({
      ok: true,
      receivedNowMinor: 8_050,
      outstandingAfterFinalizationMinor: 191_950,
    });
    expect(resolveAmountReceivedToday("2000.00", total)).toEqual({
      ok: true,
      receivedNowMinor: total,
      outstandingAfterFinalizationMinor: 0,
    });
  });

  it("sends a blank or short payment to Credit and the full amount due to Complete", () => {
    expect(buyerBillListDestination(0, total)).toBe("Credit");
    expect(buyerBillListDestination(8_000, total)).toBe("Credit");
    expect(buyerBillListDestination(total, total)).toBe("Complete");
    expect(buyerBillListDestination(0, 0)).toBe("Credit");
  });

  it("rejects an amount above the bill total and text that is not rupees", () => {
    expect(resolveAmountReceivedToday("2000.01", total)).toEqual({
      ok: false,
      message: AMOUNT_RECEIVED_ABOVE_TOTAL_MESSAGE,
    });
    expect(resolveAmountReceivedToday("abc", total)).toEqual({
      ok: false,
      message: AMOUNT_RECEIVED_INVALID_MESSAGE,
    });
  });
});

describe("postCurrentBillCashReceipt", () => {
  afterEach(() => {
    delete (window as { polivoPayments?: unknown }).polivoPayments;
  });

  it("posts cash allocated only to the new bill", async () => {
    const preview = vi.fn(async () => ({
      ok: true as const,
      data: {
        partyKind: "trader",
        partyId: "buyer-1",
        direction: "receive",
        method: "cash",
        amountMinor: 8_000,
        businessDate: "2026-12-08",
        allocations: [
          {
            obligationKind: "trader_bill",
            targetId: "obl-target",
            appliedAmountMinor: 8_000,
            remainingAfterMinor: 192_000,
            label: "T-444444",
            farmerBillId: null,
          },
        ],
        previewFingerprint: "a".repeat(64),
        blockingErrors: [],
      },
    }));
    const post = vi.fn(async () => ({
      ok: true as const,
      data: { payment: { id: "pay-1" } },
    }));
    (window as { polivoPayments?: unknown }).polivoPayments = {
      listObligations: vi.fn(async () => ({
        ok: true as const,
        data: {
          obligations: [
            {
              documentId: "bill-1",
              targetId: "obl-target",
              obligationKind: "trader_bill",
              remainingMinor: 200_000,
            },
          ],
        },
      })),
      preview,
      post,
      setRecovery: vi.fn(async () => ({ ok: true as const, data: {} })),
      clearRecovery: vi.fn(async () => ({ ok: true as const, data: null })),
    };

    const result = await postCurrentBillCashReceipt({
      partyId: "buyer-1",
      billId: "bill-1",
      amountMinor: 8_000,
      businessDate: "2026-12-08",
      idempotencyKey: "receipt-1",
    });

    expect(result).toEqual({ ok: true });
    expect(preview).toHaveBeenCalledWith({
      partyKind: "trader",
      partyId: "buyer-1",
      direction: "receive",
      method: "cash",
      amountMinor: 8_000,
      businessDate: "2026-12-08",
      allocations: [
        {
          obligationKind: "trader_bill",
          targetId: "obl-target",
          appliedAmountMinor: 8_000,
        },
      ],
    });
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "cash",
        amountMinor: 8_000,
        businessDate: "2026-12-08",
        previewFingerprint: "a".repeat(64),
        allocations: [
          {
            obligationKind: "trader_bill",
            targetId: "obl-target",
            appliedAmountMinor: 8_000,
          },
        ],
      }),
      "receipt-1",
    );
  });

  it("does not post when the new bill is missing from obligations", async () => {
    const preview = vi.fn();
    (window as { polivoPayments?: unknown }).polivoPayments = {
      listObligations: vi.fn(async () => ({
        ok: true as const,
        data: { obligations: [] },
      })),
      preview,
      post: vi.fn(),
      setRecovery: vi.fn(),
      clearRecovery: vi.fn(),
    };

    const result = await postCurrentBillCashReceipt({
      partyId: "buyer-1",
      billId: "bill-1",
      amountMinor: 8_000,
      businessDate: "2026-12-08",
      idempotencyKey: "receipt-1",
    });

    expect(result.ok).toBe(false);
    expect(preview).not.toHaveBeenCalled();
  });
});

describe("settlement labels", () => {
  it("maps paymentStatus without inventing settled amounts for unpaid", () => {
    expect(settlementLabelFromPaymentStatus("unpaid")).toBe("UNPAID");
    expect(settlementLabelFromPaymentStatus("partially_paid")).toBe("PARTIALLY PAID");
    expect(settlementLabelFromPaymentStatus("fully_paid")).toBe("FULLY PAID");
  });

  it("treats unpaid trader bills as fully outstanding", () => {
    const bill = {
      totalAmountMinor: 200_000,
      paymentStatus: "unpaid",
    } as TraderBillRecordDto;
    expect(postedBillOutstandingMinor(bill)).toBe(200_000);
    expect(postedBillSettledMinor(bill)).toBe(0);
  });

  it("does not invent settled amounts for partially paid bills", () => {
    const bill = {
      totalAmountMinor: 200_000,
      paymentStatus: "partially_paid",
    } as TraderBillRecordDto;
    expect(postedBillOutstandingMinor(bill)).toBeNull();
    expect(postedBillSettledMinor(bill)).toBeNull();
  });
});
