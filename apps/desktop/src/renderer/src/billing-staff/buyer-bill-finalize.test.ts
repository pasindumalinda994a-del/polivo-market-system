import { describe, expect, it } from "vitest";
import type { SalePreviewResponse, TraderBillRecordDto } from "@polivo/contracts";

import {
  EMPTY_DRAFT_FINALIZE_MESSAGE,
  TEMPORARY_FINALIZE_BLOCKED_MESSAGE,
  UNSAVED_LINE_FINALIZE_MESSAGE,
  buildFinalizeConfirmSummary,
  checkFinalizePreconditions,
  postedBillOutstandingMinor,
  postedBillSettledMinor,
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

  it("blocks temporary buyers", () => {
    expect(
      checkFinalizePreconditions({
        ...basePrecondition,
        buyer: { registrationClassification: "temporary" },
      }),
    ).toEqual({ ok: false, message: TEMPORARY_FINALIZE_BLOCKED_MESSAGE });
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
    expect(summary.roundingAdjustmentMinor).toBeNull();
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
