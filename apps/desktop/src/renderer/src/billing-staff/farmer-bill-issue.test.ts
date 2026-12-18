import { describe, expect, it } from "vitest";
import type {
  FarmerBillPreviewResponse,
  FarmerBillRecordDto,
  FarmerSaleLineRowDto,
} from "@polivo/contracts";

import {
  EMPTY_SELECTION_ISSUE_MESSAGE,
  INACTIVE_FARMER_ISSUE_BLOCKED_MESSAGE,
  buildFarmerBillConfirmSummary,
  buildVegetableSummary,
  checkFarmerBillIssuePreconditions,
  issuedBillRemainingPayableMinor,
  issuedBillSettledMinor,
  farmerBillListDestination,
  issuedFarmerBillPayDestination,
  allocateAmountAcrossFarmerBillLines,
  netPriceAfterCommissionPerKgMinor,
  resolveAmountPaidToday,
  selectUnbilledLineIds,
  settlementLabelFromPaymentStatus,
  summarizeSelectedLines,
  toggleSelectedLineId,
} from "./farmer-bill-issue";

const basePrecondition = {
  canIssue: true,
  hostAvailable: true,
  signedIn: true,
  farmer: { isActive: true, registrationClassification: "permanent" as const },
  selectedLineIds: ["line-1"],
  busy: false,
};

const saleLine = {
  saleLineId: "line-1",
  saleId: "sale-1",
  traderBillId: "tb-1",
  traderBillNumber: "T-444444",
  traderId: "buyer-1",
  traderDisplayName: "KA",
  businessDate: "2026-12-04",
  vegetableId: "veg-1",
  vegetableCode: "CA",
  vegetableDisplayName: "Carrot",
  packageCount: 2,
  netWeightHundredths: 5000,
  unitPricePerKgMinor: 10_000,
  saleAmountMinor: 500_000,
  commissionAmountMinor: 25_000,
  farmerReceivesMinor: 475_000,
  inclusionStatus: "unbilled" as const,
  farmerBillId: null,
  farmerBillNumber: null,
} satisfies FarmerSaleLineRowDto;

const preview: FarmerBillPreviewResponse = {
  farmerId: "farmer-1",
  farmerShortCode: "SU",
  farmerDisplayName: "Sunil",
  businessDate: "2026-12-04",
  selectionFingerprint: "fp-1",
  lines: [
    {
      saleLineId: "line-1",
      saleId: "sale-1",
      traderBillId: "tb-1",
      traderBillNumber: "T-444444",
      businessDate: "2026-12-04",
      vegetableCode: "CA",
      vegetableDisplayName: "Carrot",
      packageCount: 2,
      netWeightHundredths: 5000,
      unitPricePerKgMinor: 10_000,
      saleAmountMinor: 500_000,
      commissionAmountMinor: 25_000,
      farmerReceivesMinor: 475_000,
      commissionPolicyId: null,
      commissionVersionId: null,
      commissionBandId: null,
      appliedCommissionRatePerKgMinor: 500,
      salePostingId: null,
    },
    {
      saleLineId: "line-2",
      saleId: "sale-2",
      traderBillId: "tb-2",
      traderBillNumber: "T-444445",
      businessDate: "2026-12-04",
      vegetableCode: "CA",
      vegetableDisplayName: "Carrot",
      packageCount: 2,
      netWeightHundredths: 5000,
      unitPricePerKgMinor: 10_000,
      saleAmountMinor: 500_000,
      commissionAmountMinor: 25_000,
      farmerReceivesMinor: 475_000,
      commissionPolicyId: null,
      commissionVersionId: null,
      commissionBandId: null,
      appliedCommissionRatePerKgMinor: 500,
      salePostingId: null,
    },
  ],
  lineCount: 2,
  totalPackageCount: 4,
  totalNetWeightHundredths: 10_000,
  totalSaleAmountMinor: 1_000_000,
  totalCommissionMinor: 50_000,
  totalFarmerReceivesMinor: 950_000,
  currency: "LKR",
};

describe("checkFarmerBillIssuePreconditions", () => {
  it("allows a registered active farmer with selected lines", () => {
    expect(checkFarmerBillIssuePreconditions(basePrecondition)).toEqual({ ok: true });
  });

  it("blocks missing finalize capability", () => {
    expect(checkFarmerBillIssuePreconditions({ ...basePrecondition, canIssue: false })).toEqual({
      ok: false,
      message: "Missing bills.finalize capability.",
    });
  });

  it("allows active temporary farmers", () => {
    expect(
      checkFarmerBillIssuePreconditions({
        ...basePrecondition,
        farmer: { isActive: true, registrationClassification: "temporary" },
      }),
    ).toEqual({ ok: true });
  });

  it("blocks inactive farmers and empty selections", () => {
    expect(
      checkFarmerBillIssuePreconditions({
        ...basePrecondition,
        farmer: { isActive: false, registrationClassification: "permanent" },
      }),
    ).toEqual({ ok: false, message: INACTIVE_FARMER_ISSUE_BLOCKED_MESSAGE });
    expect(checkFarmerBillIssuePreconditions({ ...basePrecondition, selectedLineIds: [] })).toEqual(
      { ok: false, message: EMPTY_SELECTION_ISSUE_MESSAGE },
    );
  });
});

describe("farmer bill selection helpers", () => {
  it("toggles selection and selects unbilled rows only", () => {
    const selected = toggleSelectedLineId(new Set(), "line-1");
    expect(selected.has("line-1")).toBe(true);
    expect(toggleSelectedLineId(selected, "line-1").has("line-1")).toBe(false);

    const billed: FarmerSaleLineRowDto = {
      ...saleLine,
      saleLineId: "line-2",
      inclusionStatus: "billed",
    };
    expect([...selectUnbilledLineIds([saleLine, billed])]).toEqual(["line-1"]);
  });

  it("summarizes selected lines and vegetable totals", () => {
    const summary = summarizeSelectedLines([saleLine, { ...saleLine, saleLineId: "line-2" }]);
    expect(summary.lineCount).toBe(2);
    expect(summary.totalFarmerReceivesMinor).toBe(950_000);
    const veg = buildVegetableSummary(preview.lines);
    expect(veg).toEqual([
      {
        vegetableCode: "CA",
        vegetableDisplayName: "Carrot",
        totalNetWeightHundredths: 10_000,
        totalPackageCount: 4,
      },
    ]);
  });

  it("derives net price after commission from entitlement and weight", () => {
    expect(netPriceAfterCommissionPerKgMinor(saleLine)).toBe(9_500);
    expect(netPriceAfterCommissionPerKgMinor({ ...saleLine, netWeightHundredths: 0 })).toBeNull();
  });
});

describe("buildFarmerBillConfirmSummary", () => {
  it("keeps advances at zero and lists original buyer bills", () => {
    const summary = buildFarmerBillConfirmSummary(preview);
    expect(summary.farmerShortCode).toBe("SU");
    expect(summary.totalFarmerReceivesMinor).toBe(950_000);
    expect(summary.appliedAdvancesMinor).toBe(0);
    expect(summary.otherSettlementsMinor).toBe(0);
    expect(summary.remainingPayableMinor).toBe(950_000);
    expect(summary.traderBillNumbers).toEqual(["T-444444", "T-444445"]);
  });
});

describe("issued settlement labels", () => {
  it("maps paymentStatus without inventing partial amounts", () => {
    expect(settlementLabelFromPaymentStatus("unpaid")).toBe("UNPAID");
    expect(settlementLabelFromPaymentStatus("partially_paid")).toBe("PARTIALLY PAID");
    expect(settlementLabelFromPaymentStatus("fully_paid")).toBe("FULLY PAID");
  });

  it("treats unpaid farmer bills as fully remaining", () => {
    const bill = {
      totalFarmerReceivesMinor: 950_000,
      paymentStatus: "unpaid",
    } as FarmerBillRecordDto;
    expect(issuedBillRemainingPayableMinor(bill)).toBe(950_000);
    expect(issuedBillSettledMinor(bill)).toBe(0);
  });

  it("does not invent settled amounts for partially paid bills", () => {
    const bill = {
      totalFarmerReceivesMinor: 950_000,
      paymentStatus: "partially_paid",
    } as FarmerBillRecordDto;
    expect(issuedBillRemainingPayableMinor(bill)).toBeNull();
    expect(issuedBillSettledMinor(bill)).toBeNull();
  });

  it("sends a blank amount to Unpaid, a short amount to Advance, and the full amount due to Paid", () => {
    const due = 190_000;
    expect(resolveAmountPaidToday("", due)).toEqual({
      ok: true,
      paidNowMinor: 0,
      outstandingAfterMinor: due,
    });
    expect(farmerBillListDestination(0, due)).toBe("Unpaid");
    expect(resolveAmountPaidToday("80", due).ok && farmerBillListDestination(8_000, due)).toBe(
      "Advance",
    );
    expect(resolveAmountPaidToday("1900", due)).toMatchObject({ paidNowMinor: due });
    expect(farmerBillListDestination(due, due)).toBe("Paid");
    expect(resolveAmountPaidToday("1900.01", due).ok).toBe(false);
  });

  it("keeps a short payout on Unpaid and sends the remaining payable to Paid", () => {
    const due = 190_000;
    expect(issuedFarmerBillPayDestination(0, due)).toBe("Unpaid");
    expect(issuedFarmerBillPayDestination(8_000, due)).toBe("Unpaid");
    expect(issuedFarmerBillPayDestination(due, due)).toBe("Paid");
  });

  it("splits a bill payout across every remaining sale line", () => {
    const obligations = [
      {
        obligationKind: "farmer_sale_line" as const,
        targetId: "line-1",
        label: "Sale line on bill F-111111",
        businessDate: "2026-12-09",
        effectiveAmountMinor: 100_000,
        activeAllocatedMinor: 0,
        remainingMinor: 100_000,
        documentKind: "farmer_bill" as const,
        documentId: "fb-1",
        documentNumber: "F-111111",
        farmerBillId: "fb-1",
      },
      {
        obligationKind: "farmer_sale_line" as const,
        targetId: "line-2",
        label: "Sale line on bill F-111111",
        businessDate: "2026-12-09",
        effectiveAmountMinor: 90_000,
        activeAllocatedMinor: 0,
        remainingMinor: 90_000,
        documentKind: "farmer_bill" as const,
        documentId: "fb-1",
        documentNumber: "F-111111",
        farmerBillId: "fb-1",
      },
    ];
    expect(allocateAmountAcrossFarmerBillLines(obligations, "fb-1", 190_000)).toEqual({
      ok: true,
      remainingMinor: 190_000,
      allocations: [
        {
          obligationKind: "farmer_sale_line",
          targetId: "line-1",
          appliedAmountMinor: 100_000,
          farmerBillId: "fb-1",
        },
        {
          obligationKind: "farmer_sale_line",
          targetId: "line-2",
          appliedAmountMinor: 90_000,
          farmerBillId: "fb-1",
        },
      ],
    });
    expect(allocateAmountAcrossFarmerBillLines(obligations, "fb-1", 80_000)).toMatchObject({
      ok: true,
      allocations: [{ targetId: "line-1", appliedAmountMinor: 80_000 }],
    });
    expect(allocateAmountAcrossFarmerBillLines(obligations, "fb-1", 190_001).ok).toBe(false);
  });
});
