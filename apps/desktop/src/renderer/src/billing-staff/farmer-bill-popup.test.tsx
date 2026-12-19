import { useRef, useState } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  FarmerBillPreviewResponse,
  FarmerBillRecordDto,
  FarmerSaleLineRowDto,
  ListFarmerSalesResponse,
} from "@polivo/contracts";

import { FarmerBillPopup } from "./FarmerBillPopup";

const FARMER = {
  id: "farmer-1",
  stallId: "stall-1",
  shortCode: "FA",
  displayName: "Farmer A",
  phone: null,
  address: null,
  notes: null,
  isActive: true,
  revision: 1,
  registrationClassification: "permanent" as const,
  createdAt: "2026-12-09T08:00:00.000Z",
  updatedAt: "2026-12-09T08:00:00.000Z",
};

const FINALIZED_LINE: FarmerSaleLineRowDto = {
  saleLineId: "line-1",
  saleId: "sale-1",
  sourceStatus: "finalized",
  draftReference: null,
  traderBillId: "tb-1",
  traderBillNumber: "T-444444",
  traderId: "buyer-1",
  traderDisplayName: "Buyer One",
  businessDate: "2026-12-09",
  vegetableId: "veg-1",
  vegetableCode: "CA",
  vegetableDisplayName: "Carrot",
  packageCount: 2,
  netWeightHundredths: 2000,
  unitPricePerKgMinor: 10_000,
  saleAmountMinor: 200_000,
  commissionAmountMinor: 10_000,
  farmerReceivesMinor: 190_000,
  inclusionStatus: "unbilled",
  farmerBillId: null,
  farmerBillNumber: null,
};

const DRAFT_SOURCE_LINE: FarmerSaleLineRowDto = {
  ...FINALIZED_LINE,
  saleLineId: "line-draft",
  saleId: "sale-draft",
  sourceStatus: "draft",
  draftReference: "D-00019",
  traderBillId: null,
  traderBillNumber: null,
  netWeightHundredths: 2400,
  packageCount: 2,
};

const PREVIEW_RESPONSE: FarmerBillPreviewResponse = {
  farmerId: "farmer-1",
  farmerShortCode: "FA",
  farmerDisplayName: "Farmer A",
  businessDate: "2026-12-09",
  coveredBusinessDateFrom: "2026-12-09",
  coveredBusinessDateTo: "2026-12-09",
  lineCount: 1,
  totalPackageCount: 2,
  totalNetWeightHundredths: 2000,
  totalSaleAmountMinor: 200_000,
  totalCommissionMinor: 10_000,
  totalFarmerReceivesMinor: 190_000,
  selectionFingerprint: "fp-1",
  lines: [
    {
      saleLineId: "line-1",
      saleId: "sale-1",
      sourceStatus: "finalized",
      draftReference: null,
      traderBillId: "tb-1",
      traderBillNumber: "T-444444",
      traderId: "buyer-1",
      traderDisplayName: "Buyer One",
      businessDate: "2026-12-09",
      vegetableId: "veg-1",
      vegetableCode: "CA",
      vegetableDisplayName: "Carrot",
      packageCount: 2,
      netWeightHundredths: 2000,
      unitPricePerKgMinor: 10_000,
      saleAmountMinor: 200_000,
      commissionAmountMinor: 10_000,
      farmerReceivesMinor: 190_000,
    },
  ],
};

const ISSUED_BILL: FarmerBillRecordDto = {
  id: "fb-1",
  stallId: "stall-1",
  farmerId: "farmer-1",
  farmerShortCode: "FA",
  farmerDisplayName: "Farmer A",
  billNumber: "F-111111",
  businessDate: "2026-12-09",
  coveredBusinessDateFrom: "2026-12-09",
  coveredBusinessDateTo: "2026-12-09",
  totalSaleAmountMinor: 200_000,
  totalCommissionMinor: 10_000,
  totalFarmerReceivesMinor: 190_000,
  paymentStatus: "unpaid",
  finalizedByStaffId: "staff-1",
  finalizedAt: "2026-12-09T09:00:00.000Z",
  lines: [
    {
      saleLineId: "line-1",
      saleId: "sale-1",
      traderBillId: "tb-1",
      traderBillNumber: "T-444444",
      traderId: "buyer-1",
      traderDisplayName: "Buyer One",
      businessDate: "2026-12-09",
      vegetableId: "veg-1",
      vegetableCode: "CA",
      vegetableDisplayName: "Carrot",
      packageCount: 2,
      netWeightHundredths: 2000,
      unitPricePerKgMinor: 10_000,
      saleAmountMinor: 200_000,
      commissionAmountMinor: 10_000,
      farmerReceivesMinor: 190_000,
    },
  ],
};

function stubBridges(salesResponse: ListFarmerSalesResponse) {
  const listSales = vi.fn().mockResolvedValue({ ok: true, data: salesResponse });
  const preview = vi.fn().mockResolvedValue({ ok: true, data: PREVIEW_RESPONSE });
  const getBill = vi.fn().mockResolvedValue({ ok: true, data: ISSUED_BILL });
  const listBills = vi.fn().mockResolvedValue({
    ok: true,
    data: { items: [], nextCursor: null },
  });

  (window as unknown as Record<string, unknown>).polivoFarmers = {
    get: vi.fn().mockResolvedValue({ ok: true, data: FARMER }),
    list: vi.fn().mockResolvedValue({ ok: true, data: { items: [FARMER], nextCursor: null } }),
    suggest: vi.fn(),
    resolve: vi.fn(),
    create: vi.fn(),
    createTemporary: vi.fn(),
  };
  (window as unknown as Record<string, unknown>).polivoFarmerBilling = {
    listSales,
    getIssueRecovery: vi.fn().mockResolvedValue({ ok: true, data: null }),
    preview,
    issue: vi.fn(),
    lookupIssuance: vi.fn(),
    setIssueRecovery: vi.fn(),
    clearIssueRecovery: vi.fn(),
    getBill,
    listBills,
  };
  return { listSales, preview, getBill, listBills };
}

afterEach(() => {
  cleanup();
  delete (window as unknown as Record<string, unknown>).polivoFarmers;
  delete (window as unknown as Record<string, unknown>).polivoFarmerBilling;
  delete (window as unknown as Record<string, unknown>).polivoPayments;
  delete (window as unknown as Record<string, unknown>).polivoSalesBilling;
  delete (window as unknown as Record<string, unknown>).polivoVegetables;
  delete (window as unknown as Record<string, unknown>).polivoPackageTypes;
  delete (window as unknown as Record<string, unknown>).polivoPackageRules;
  delete (window as unknown as Record<string, unknown>).polivoBuyers;
});

async function enabledAmountField(label: "Amount paid today" | "Amount to apply") {
  const amount = await screen.findByLabelText(label);
  await waitFor(() => {
    expect(amount).toBeEnabled();
  });
  return amount;
}

function renderPopup(overrides?: {
  billId?: string | null;
  partyId?: string | null;
  paymentId?: string | null;
  canPay?: boolean;
  canEditDraft?: boolean;
  workingDate?: string;
  onShiftToSideList?: () => void;
  onDraftMutated?: () => void;
  onBillTabMetaChange?: (patch: { partyId?: string | null }) => void;
}) {
  return render(
    <FarmerBillPopup
      context={{
        popupType: "farmer_bill",
        mode: "existing",
        invokingControlId: "billing-staff-nav-farmer_bill",
        partyId: overrides && "partyId" in overrides ? (overrides.partyId ?? null) : "farmer-1",
        billId: overrides?.billId ?? null,
        paymentId: overrides?.paymentId ?? null,
        draftId: null,
        draftReference: null,
        saleId: null,
        saleLineId: null,
        workingDate: overrides?.workingDate ?? "2026-12-09",
      }}
      hostAvailable={true}
      signedIn={true}
      canRead={true}
      canEditDraft={overrides?.canEditDraft ?? true}
      canIssue={true}
      canPrint={true}
      canPay={overrides?.canPay ?? false}
      canCheque={false}
      canCorrect={false}
      canManageParties={true}
      staffKey="staff-1"
      onUnsavedChange={() => undefined}
      onRegisterSaveClose={() => undefined}
      onDraftMutated={overrides?.onDraftMutated ?? (() => undefined)}
      onRequestClose={() => undefined}
      onShiftToSideList={overrides?.onShiftToSideList}
      onBillTabMetaChange={overrides?.onBillTabMetaChange}
    />,
  );
}

function farmerPayments(order: string[]) {
  const previewPayment = vi.fn(async (input: { amountMinor?: number }) => {
    order.push("preview");
    const amountMinor = input.amountMinor ?? 0;
    return {
      ok: true as const,
      data: {
        partyKind: "farmer",
        partyId: "farmer-1",
        direction: "pay",
        method: "cash",
        amountMinor,
        businessDate: "2026-12-09",
        allocations: [
          {
            obligationKind: "farmer_sale_line",
            targetId: "line-1",
            appliedAmountMinor: amountMinor,
            remainingAfterMinor: Math.max(0, 190_000 - amountMinor),
            label: "F-111111",
            farmerBillId: "fb-1",
          },
        ],
        previewFingerprint: "ab".repeat(32),
        blockingErrors: [],
      },
    };
  });
  return {
    listObligations: vi.fn(async () => ({
      ok: true as const,
      data: {
        obligations: [
          {
            documentId: "fb-1",
            targetId: "line-1",
            obligationKind: "farmer_sale_line",
            remainingMinor: 190_000,
            farmerBillId: "fb-1",
          },
        ],
      },
    })),
    preview: previewPayment,
    post: vi.fn(async () => {
      order.push("post");
      return { ok: true as const, data: { payment: { id: "pay-1" } } };
    }),
    get: vi.fn(async () => ({
      ok: true as const,
      data: {
        paymentId: "pay-advance",
        referenceNumber: "P-ADV",
        partyKind: "farmer",
        partyId: "farmer-1",
        direction: "pay",
        method: "cash",
        amountMinor: 190_000,
        unappliedAmountMinor: 190_000,
        allocatedTotalMinor: 0,
        businessDate: "2026-12-09",
        status: "posted",
      },
    })),
    previewAllocate: vi.fn(async (input: { allocations?: { appliedAmountMinor: number }[] }) => {
      order.push("previewAllocate");
      const allocated =
        input.allocations?.reduce((sum, item) => sum + item.appliedAmountMinor, 0) ?? 0;
      return {
        ok: true as const,
        data: {
          paymentId: "pay-advance",
          referenceNumber: "P-ADV",
          availableAmountMinor: 190_000,
          allocations: (input.allocations ?? []).map((item) => ({
            ...item,
            remainingAfterMinor: 0,
            label: "F-111111",
            farmerBillId: "fb-1",
          })),
          allocatedTotalMinor: allocated,
          remainingUnappliedMinor: Math.max(0, 190_000 - allocated),
          accountBalanceUnchanged: true,
          previewFingerprint: "cd".repeat(32),
          blockingErrors: [],
        },
      };
    }),
    allocate: vi.fn(async () => {
      order.push("allocate");
      return { ok: true as const, data: { payment: { paymentId: "pay-advance" } } };
    }),
    setRecovery: vi.fn(async () => ({ ok: true as const, data: {} })),
    clearRecovery: vi.fn(async () => ({ ok: true as const, data: null })),
    lookupOperation: vi.fn(),
  };
}

function salesPage(line: FarmerSaleLineRowDto): ListFarmerSalesResponse {
  return {
    summary: {
      farmerId: "farmer-1",
      matchingLineCount: 1,
      unbilledLineCount: 1,
      billedLineCount: 0,
      totalNetWeightHundredths: line.netWeightHundredths,
      totalSaleAmountMinor: line.saleAmountMinor,
      totalCommissionMinor: line.commissionAmountMinor,
      totalFarmerReceivesMinor: line.farmerReceivesMinor,
    },
    items: [line],
    pendingDraftLines: [],
    nextCursor: null,
  };
}

function stubDraftEditor(
  updateResult:
    { ok: true; data: unknown } | { ok: false; code: string; message: string; conflict?: boolean },
) {
  const updateDraft = vi.fn().mockResolvedValue(updateResult);
  (window as unknown as Record<string, unknown>).polivoSalesBilling = {
    getDraft: vi.fn().mockResolvedValue({
      ok: true,
      data: {
        id: "sale-draft",
        stallId: "stall-1",
        traderId: "buyer-1",
        businessDate: "2026-12-09",
        status: "draft",
        revision: 3,
        draftReference: "D-00019",
        packagingRentMinor: 0,
        manRentMinor: 0,
        lines: [
          {
            lineId: "line-draft",
            lineOrder: 1,
            farmerId: "farmer-1",
            vegetableId: "veg-1",
            packageTypeId: "pkg-1",
            unitPricePerKgMinor: 10_000,
            packagingWeightHundredths: 100,
            packageQuantity: 2,
            rentPerPackageMinor: 0,
            packagingRentMinor: 0,
            manRentMinor: 0,
            weights: [{ rowKey: "w0", packageTypeId: "pkg-1", grossWeightHundredths: 2500 }],
            notes: null,
          },
          {
            lineId: "line-other",
            lineOrder: 2,
            farmerId: "farmer-2",
            vegetableId: "veg-2",
            packageTypeId: "pkg-2",
            unitPricePerKgMinor: 5000,
            packagingWeightHundredths: 0,
            packageQuantity: 1,
            rentPerPackageMinor: 0,
            packagingRentMinor: 0,
            manRentMinor: 200,
            weights: [{ rowKey: "w1", grossWeightHundredths: 1000 }],
            notes: null,
          },
        ],
        createdAt: "2026-12-09T08:00:00.000Z",
        updatedAt: "2026-12-09T08:00:00.000Z",
      },
    }),
    updateDraft,
  };
  const catalogItem = (id: string, shortCode: string, displayName: string) => ({
    id,
    shortCode,
    displayName,
    isActive: true,
    revision: 1,
    createdAt: "2026-12-09T08:00:00.000Z",
    updatedAt: "2026-12-09T08:00:00.000Z",
  });
  (window as unknown as Record<string, unknown>).polivoVegetables = {
    list: vi.fn().mockResolvedValue({
      ok: true,
      data: { items: [catalogItem("veg-1", "CA", "Carrot")], nextCursor: null },
    }),
    get: vi.fn(),
  };
  (window as unknown as Record<string, unknown>).polivoPackageTypes = {
    list: vi.fn().mockResolvedValue({
      ok: true,
      data: { items: [catalogItem("pkg-1", "BG", "Bag")], nextCursor: null },
    }),
  };
  (window as unknown as Record<string, unknown>).polivoPackageRules = {
    list: vi.fn().mockResolvedValue({
      ok: true,
      data: {
        items: [
          {
            id: "rule-1",
            vegetableId: "veg-1",
            packageTypeId: "pkg-1",
            deductionWeightHundredths: 50,
            rentPerPackageMinor: 0,
            isActive: true,
            revision: 1,
            createdAt: "2026-12-09T08:00:00.000Z",
            updatedAt: "2026-12-09T08:00:00.000Z",
          },
        ],
      },
    }),
  };
  return updateDraft;
}

const CURRENT_BUYER = {
  id: "buyer-1",
  shortCode: "KA",
  displayName: "Kamal",
  contactNumber: null,
  locality: null,
  isActive: true,
  revision: 1,
  registrationClassification: "permanent" as const,
  createdAt: "2026-12-09T08:00:00.000Z",
  updatedAt: "2026-12-09T08:00:00.000Z",
};

function stubBuyers() {
  const nextBuyer = {
    ...CURRENT_BUYER,
    id: "buyer-2",
    shortCode: "NI",
    displayName: "Nimal",
  };
  (window as unknown as Record<string, unknown>).polivoBuyers = {
    get: vi.fn().mockResolvedValue({ ok: true, data: CURRENT_BUYER }),
    suggest: vi.fn().mockResolvedValue({ ok: true, data: { items: [nextBuyer] } }),
    resolve: vi.fn(),
    create: vi.fn(),
    createTemporary: vi.fn(),
  };
}

async function chooseBuyer(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.click(screen.getByRole("button", { name: "Change" }));
  await user.type(screen.getByLabelText("Buyer short code"), code);
  await user.click(await screen.findByRole("option", { name: new RegExp(code) }));
}

async function sourceLineCells() {
  const grid = await screen.findByRole("grid", { name: "Eligible farmer source lines" });
  await within(grid).findAllByRole("cell");
  const dataRows = within(grid).getAllByRole("row").slice(1);
  return within(dataRows[0]!).getAllByRole("cell");
}

describe("FarmerBillPopup auto working farmer bill", () => {
  it("auto-selects all unbilled finalized lines, enables Issue Bill, and omits Phase 43H placeholder", async () => {
    stubBridges({
      summary: {
        farmerId: "farmer-1",
        matchingLineCount: 1,
        unbilledLineCount: 1,
        billedLineCount: 0,
        totalNetWeightHundredths: 2000,
        totalSaleAmountMinor: 200_000,
        totalCommissionMinor: 10_000,
        totalFarmerReceivesMinor: 190_000,
      },
      items: [FINALIZED_LINE],
      pendingDraftLines: [],
      nextCursor: null,
    });

    renderPopup();

    const checkbox = (await screen.findByLabelText("Select source line-1")) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    expect(screen.getByRole("button", { name: "Issue Bill" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Record advance" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Deferred until Phase 43H/i)).not.toBeInTheDocument();
  });

  it("keeps one amount on preparation and leaves Pay farmer on the issued bill", async () => {
    stubBridges({
      summary: {
        farmerId: "farmer-1",
        matchingLineCount: 1,
        unbilledLineCount: 1,
        billedLineCount: 0,
        totalNetWeightHundredths: 2000,
        totalSaleAmountMinor: 200_000,
        totalCommissionMinor: 10_000,
        totalFarmerReceivesMinor: 190_000,
      },
      items: [FINALIZED_LINE],
      pendingDraftLines: [],
      nextCursor: null,
    });
    (window as unknown as Record<string, unknown>).polivoPayments = {
      listObligations: vi.fn().mockResolvedValue({
        ok: true,
        data: { obligations: [], accountBalanceMinor: 0 },
      }),
    };

    const { unmount } = renderPopup({ canPay: true });
    await screen.findByLabelText("Select source line-1");

    expect(screen.getByLabelText("Amount paid today")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Record advance" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pay now" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Issue Bill" })).toBeEnabled();

    unmount();

    renderPopup({ billId: "fb-1", partyId: null, canPay: true });
    expect(await screen.findByText("F-111111")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Record advance" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Amount paid today")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pay now" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Pay farmer" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Apply advance" })).toHaveClass("w-full");
    expect(screen.getByRole("button", { name: "Cheque handover" })).toBeInTheDocument();
  });

  it("renders open buyer draft lines directly in the main table, auto-selected with Issue Bill enabled", async () => {
    stubBridges({
      summary: {
        farmerId: "farmer-1",
        matchingLineCount: 1,
        unbilledLineCount: 1,
        billedLineCount: 0,
        totalNetWeightHundredths: 3000,
        totalSaleAmountMinor: 360_000,
        totalCommissionMinor: 30_000,
        totalFarmerReceivesMinor: 330_000,
      },
      items: [
        {
          saleLineId: "draft-line-1",
          saleId: "draft-1",
          sourceStatus: "draft",
          draftReference: "D-00012",
          traderBillId: null,
          traderBillNumber: null,
          traderId: "buyer-1",
          traderDisplayName: "Buyer KA",
          businessDate: "2026-12-09",
          vegetableId: "veg-1",
          vegetableCode: "CA",
          vegetableDisplayName: "Carrot",
          packageCount: 3,
          netWeightHundredths: 3000,
          unitPricePerKgMinor: 12_000,
          saleAmountMinor: 360_000,
          commissionAmountMinor: 30_000,
          farmerReceivesMinor: 330_000,
          inclusionStatus: "unbilled",
          farmerBillId: null,
          farmerBillNumber: null,
        },
      ],
      pendingDraftLines: [],
      nextCursor: null,
    });

    renderPopup();

    const checkbox = (await screen.findByLabelText(
      "Select source draft-line-1",
    )) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    expect(screen.getByText("D-00012 (Draft)")).toBeInTheDocument();
    expect(screen.queryByText(/Pending from open buyer drafts/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Issue Bill" })).toBeEnabled();
  });

  it("keeps a read-only working date and no in-bill date filter", async () => {
    const { listSales } = stubBridges({
      summary: {
        farmerId: "farmer-1",
        matchingLineCount: 1,
        unbilledLineCount: 1,
        billedLineCount: 0,
        totalNetWeightHundredths: 2000,
        totalSaleAmountMinor: 200_000,
        totalCommissionMinor: 10_000,
        totalFarmerReceivesMinor: 190_000,
      },
      items: [FINALIZED_LINE],
      pendingDraftLines: [],
      nextCursor: null,
    });

    renderPopup();

    await screen.findByLabelText("Select source line-1");

    const details = screen.getByLabelText("Farmer bill details");
    expect(within(details).getByText("Not Issued")).toBeInTheDocument();
    expect(within(details).getByText("2026-12-09")).toBeInTheDocument();
    expect(screen.queryByLabelText("Source date")).toBeNull();
    expect(screen.queryByRole("button", { name: "Previous day" })).toBeNull();
    expect(within(details).queryByRole("button", { name: "Today" })).toBeNull();
    expect(within(details).queryByRole("button", { name: "All" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Find farmer bills" })).toBeNull();
    await waitFor(() => {
      expect(listSales).toHaveBeenCalledWith(
        expect.objectContaining({
          businessDateFrom: "2026-12-09",
          businessDateTo: "2026-12-09",
        }),
      );
    });

    expect(screen.queryByRole("button", { name: "Review Source" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Select all unbilled" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove Selection" })).toBeNull();
  });

  it("selects and clears every unbilled source line from the table header", async () => {
    const secondLine: FarmerSaleLineRowDto = {
      ...FINALIZED_LINE,
      saleLineId: "line-2",
      traderBillNumber: "T-444445",
    };
    const billedLine: FarmerSaleLineRowDto = {
      ...FINALIZED_LINE,
      saleLineId: "line-billed",
      traderBillNumber: "T-444446",
      inclusionStatus: "billed",
      farmerBillId: "fb-1",
      farmerBillNumber: "F-000001",
    };
    stubBridges({
      summary: {
        farmerId: "farmer-1",
        matchingLineCount: 3,
        unbilledLineCount: 2,
        billedLineCount: 1,
        totalNetWeightHundredths: 6000,
        totalSaleAmountMinor: 600_000,
        totalCommissionMinor: 30_000,
        totalFarmerReceivesMinor: 570_000,
      },
      items: [FINALIZED_LINE, secondLine, billedLine],
      pendingDraftLines: [],
      nextCursor: null,
    });

    renderPopup();

    const header = (await screen.findByLabelText("Select all source lines")) as HTMLInputElement;
    const first = (await screen.findByLabelText("Select source line-1")) as HTMLInputElement;
    const second = screen.getByLabelText("Select source line-2") as HTMLInputElement;
    const billed = screen.getByLabelText("Select source line-billed") as HTMLInputElement;
    expect(header.checked).toBe(true);
    expect(header.indeterminate).toBe(false);
    expect(first.checked).toBe(true);
    expect(second.checked).toBe(true);
    expect(billed.checked).toBe(false);
    expect(billed).toBeDisabled();

    fireEvent.click(second);
    await waitFor(() => {
      expect(header.indeterminate).toBe(true);
    });
    expect(header.checked).toBe(false);
    expect(second.checked).toBe(false);
    expect(first.checked).toBe(true);

    fireEvent.click(header);
    await waitFor(() => {
      expect(header.checked).toBe(true);
    });
    expect(header.indeterminate).toBe(false);
    expect(first.checked).toBe(true);
    expect(second.checked).toBe(true);
    expect(billed.checked).toBe(false);

    fireEvent.click(header);
    await waitFor(() => {
      expect(header.checked).toBe(false);
    });
    expect(first.checked).toBe(false);
    expect(second.checked).toBe(false);
    expect(billed.checked).toBe(false);
  });

  it("renders the 2-column Confirm Issue view and Issued Farmer Bill view with verification gate", async () => {
    const { listSales, preview } = stubBridges({
      summary: {
        farmerId: "farmer-1",
        matchingLineCount: 1,
        unbilledLineCount: 1,
        billedLineCount: 0,
        totalNetWeightHundredths: 2000,
        totalSaleAmountMinor: 200_000,
        totalCommissionMinor: 10_000,
        totalFarmerReceivesMinor: 190_000,
      },
      items: [FINALIZED_LINE],
      pendingDraftLines: [],
      nextCursor: null,
    });
    let resolvePreview: (value: { ok: true; data: FarmerBillPreviewResponse }) => void = () =>
      undefined;
    preview.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePreview = resolve;
        }),
    );

    const issue = vi.fn().mockResolvedValue({
      ok: true,
      data: {
        farmerBillId: ISSUED_BILL.id,
        billNumber: ISSUED_BILL.billNumber,
        bill: ISSUED_BILL,
      },
    });
    (
      window as unknown as { polivoFarmerBilling: { issue: typeof issue } }
    ).polivoFarmerBilling.issue = issue;

    const { unmount } = renderPopup();
    await screen.findByLabelText("Select source line-1");
    const salesCallsAfterLoad = listSales.mock.calls.length;

    fireEvent.click(screen.getByRole("button", { name: "Issue Bill" }));
    expect(await screen.findByRole("button", { name: "Reviewing…" })).toBeDisabled();

    await act(async () => {
      resolvePreview({ ok: true, data: PREVIEW_RESPONSE });
    });

    expect(await screen.findByText("F-111111")).toBeInTheDocument();
    expect(screen.queryByText("Review farmer bill")).not.toBeInTheDocument();
    expect(issue).toHaveBeenCalledTimes(1);
    expect(listSales).toHaveBeenCalledTimes(salesCallsAfterLoad);

    unmount();

    renderPopup({ billId: "fb-1", partyId: null });
    expect(await screen.findByText("F-111111")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Record advance" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Amount paid today")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Pay now" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Apply advance" })).toHaveClass("w-full");
    expect(screen.getByText("UNPAID")).toBeInTheDocument();
    expect(
      screen.getByText("Confirm farmer verification before the first print."),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Vegetables and quantities verified with the farmer/i),
    ).not.toBeChecked();
  });

  it("renders the latest bill line at the top of the Issued Farmer Bill table", async () => {
    const multiLineIssuedBill: FarmerBillRecordDto = {
      ...ISSUED_BILL,
      lines: [
        {
          ...ISSUED_BILL.lines[0]!,
          saleLineId: "line-oldest",
          vegetableCode: "CA",
          vegetableDisplayName: "Carrot",
        },
        {
          ...ISSUED_BILL.lines[0]!,
          saleLineId: "line-latest",
          vegetableCode: "BE",
          vegetableDisplayName: "Beans",
        },
      ],
    };
    const { getBill } = stubBridges({
      summary: {
        farmerId: "farmer-1",
        matchingLineCount: 0,
        unbilledLineCount: 0,
        billedLineCount: 2,
        totalNetWeightHundredths: 4000,
        totalSaleAmountMinor: 400_000,
        totalCommissionMinor: 20_000,
        totalFarmerReceivesMinor: 380_000,
      },
      items: [],
      pendingDraftLines: [],
      nextCursor: null,
    });
    getBill.mockResolvedValue({ ok: true, data: multiLineIssuedBill });

    renderPopup({ billId: "fb-1", partyId: null });
    const issuedTable = await screen.findByRole("region", { name: "Issued farmer bill lines" });
    const bodyRows = within(issuedTable).getAllByRole("row").slice(1);
    expect(bodyRows).toHaveLength(2);
    expect(within(bodyRows[0]!).getByText("Beans")).toBeInTheDocument();
    expect(within(bodyRows[1]!).getByText("Carrot")).toBeInTheDocument();
  });

  it("Shift button and bare Shift clear the farmer and call onShiftToSideList", async () => {
    stubBridges({
      summary: {
        farmerId: "farmer-1",
        matchingLineCount: 1,
        unbilledLineCount: 1,
        billedLineCount: 0,
        totalNetWeightHundredths: 2000,
        totalSaleAmountMinor: 200_000,
        totalCommissionMinor: 10_000,
        totalFarmerReceivesMinor: 190_000,
      },
      items: [FINALIZED_LINE],
      pendingDraftLines: [],
      nextCursor: null,
    });
    const onShiftToSideList = vi.fn();
    renderPopup({ onShiftToSideList });

    expect(await screen.findByText("FA")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Shift" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Shift" }));
    expect(onShiftToSideList).toHaveBeenCalledTimes(1);
    const farmerInput = await screen.findByLabelText("Farmer short code");
    expect(farmerInput).toBeInTheDocument();

    // Empty-farmer bare Shift is a no-op (section move is Ctrl+←/→; avoids Sticky Keys).
    farmerInput.focus();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift", bubbles: true }));
    expect(onShiftToSideList).toHaveBeenCalledTimes(1);
  });

  it("starts today's farmer bill and does not open yesterday's lines or issued bill", async () => {
    const today = "2026-12-16";
    const yesterday = "2026-12-15";
    const emptySummary = {
      farmerId: "farmer-1",
      matchingLineCount: 0,
      unbilledLineCount: 0,
      billedLineCount: 0,
      totalNetWeightHundredths: 0,
      totalSaleAmountMinor: 0,
      totalCommissionMinor: 0,
      totalFarmerReceivesMinor: 0,
    };
    const { listSales, getBill, listBills } = stubBridges({
      summary: emptySummary,
      items: [],
      pendingDraftLines: [],
      nextCursor: null,
    });
    listSales.mockImplementation(
      async (input: { businessDateFrom?: string; businessDateTo?: string }) => {
        if (input.businessDateFrom === today && input.businessDateTo === today) {
          return {
            ok: true,
            data: {
              summary: emptySummary,
              items: [],
              pendingDraftLines: [],
              nextCursor: null,
            },
          };
        }
        return {
          ok: true,
          data: {
            summary: {
              ...emptySummary,
              matchingLineCount: 1,
              unbilledLineCount: 1,
            },
            items: [
              {
                ...FINALIZED_LINE,
                saleLineId: "yesterday-line",
                businessDate: yesterday,
                vegetableDisplayName: "YesterdayBean",
              },
            ],
            pendingDraftLines: [],
            nextCursor: null,
          },
        };
      },
    );
    listBills.mockImplementation(async (input?: { businessDateFrom?: string }) => {
      if (input?.businessDateFrom === yesterday) {
        return {
          ok: true,
          data: {
            items: [
              {
                id: "fb-yesterday",
                billNumber: "F-00015",
                businessDate: yesterday,
                farmerId: "farmer-1",
                paymentStatus: "unpaid",
              },
            ],
            nextCursor: null,
          },
        };
      }
      return { ok: true, data: { items: [], nextCursor: null } };
    });
    getBill.mockResolvedValue({
      ok: true,
      data: {
        ...ISSUED_BILL,
        id: "fb-yesterday",
        billNumber: "F-00015",
        businessDate: yesterday,
      },
    });
    const farmers = (window as unknown as Record<string, unknown>).polivoFarmers as {
      suggest: ReturnType<typeof vi.fn>;
      resolve: ReturnType<typeof vi.fn>;
    };
    farmers.suggest.mockResolvedValue({ ok: true, data: { items: [FARMER] } });
    farmers.resolve.mockResolvedValue({ ok: true, data: FARMER });

    const user = userEvent.setup();
    renderPopup({ partyId: null, workingDate: today });
    await user.type(await screen.findByLabelText("Farmer short code"), "FA");
    await user.keyboard("{Enter}");

    expect(await screen.findByText("Farmer A")).toBeInTheDocument();
    expect(screen.getByLabelText("Farmer bill preparation")).toBeInTheDocument();
    expect(screen.queryByText("F-00015")).not.toBeInTheDocument();
    expect(screen.queryByText("YesterdayBean")).not.toBeInTheDocument();
    expect(getBill).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(listSales).toHaveBeenCalled();
    });
    for (const call of listSales.mock.calls) {
      expect(call[0]).toEqual(
        expect.objectContaining({
          farmerId: "farmer-1",
          businessDateFrom: today,
          businessDateTo: today,
        }),
      );
    }
    for (const call of listBills.mock.calls) {
      expect(call[0]?.businessDateFrom).not.toBe(yesterday);
      expect(call[0]?.businessDateTo).not.toBe(yesterday);
    }
  });

  it("keeps an opened farmer id until the farmer loads, then lists that date", async () => {
    const workingDate = "2026-12-16";
    const gh = {
      ...FARMER,
      id: "farmer-gh",
      shortCode: "gh",
      displayName: "Walk-in",
    };
    const line = {
      ...FINALIZED_LINE,
      saleLineId: "line-gh",
      businessDate: workingDate,
      vegetableDisplayName: "Beans",
    };
    let resolveGet: (value: { ok: true; data: typeof gh }) => void = () => undefined;
    const { listSales } = stubBridges({
      summary: {
        farmerId: gh.id,
        matchingLineCount: 1,
        unbilledLineCount: 1,
        billedLineCount: 0,
        totalNetWeightHundredths: 2000,
        totalSaleAmountMinor: 200_000,
        totalCommissionMinor: 10_000,
        totalFarmerReceivesMinor: 190_000,
      },
      items: [line],
      pendingDraftLines: [],
      nextCursor: null,
    });
    const farmers = (window as unknown as Record<string, { get: ReturnType<typeof vi.fn> }>)
      .polivoFarmers;
    farmers.get.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveGet = resolve as typeof resolveGet;
        }),
    );
    const onBillTabMetaChange = vi.fn();
    renderPopup({
      partyId: gh.id,
      workingDate,
      onBillTabMetaChange,
    });

    await waitFor(() => {
      expect(farmers.get).toHaveBeenCalledWith(gh.id);
    });
    expect(onBillTabMetaChange).not.toHaveBeenCalled();

    resolveGet({ ok: true, data: gh });

    expect(await screen.findByText("gh")).toBeInTheDocument();
    expect(await screen.findByText("Walk-in")).toBeInTheDocument();
    expect(screen.getAllByText("Beans").length).toBeGreaterThan(0);
    await waitFor(() => {
      expect(listSales).toHaveBeenCalledWith(
        expect.objectContaining({
          farmerId: gh.id,
          businessDateFrom: workingDate,
          businessDateTo: workingDate,
        }),
      );
    });
    expect(onBillTabMetaChange).toHaveBeenCalled();
    for (const [patch] of onBillTabMetaChange.mock.calls) {
      expect(patch.partyId).toBe(gh.id);
      expect(patch.partyShortCode).toBe("gh");
    }
  });

  it("saves a draft source line through updateDraft and reloads that farmer's lines", async () => {
    const user = userEvent.setup();
    const { listSales } = stubBridges(salesPage(DRAFT_SOURCE_LINE));
    const updateDraft = stubDraftEditor({
      ok: true,
      data: { id: "sale-draft", revision: 4 },
    });
    const onDraftMutated = vi.fn();
    renderPopup({ onDraftMutated });

    expect(await screen.findByText("FA")).toBeInTheDocument();
    const callsBefore = listSales.mock.calls.length;
    await user.click(screen.getByRole("button", { name: "Edit line" }));
    expect(screen.getByLabelText("Edit farmer source line")).toBeInTheDocument();
    expect(screen.getByLabelText("Farmer bill preparation", { hidden: true })).toBeInTheDocument();
    const gross = await screen.findByLabelText("Gross kg");
    expect(gross).toHaveValue("25.00");
    await user.clear(gross);
    await user.type(gross, "30");
    const save = screen.getByRole("button", { name: "Save line" });
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);

    await waitFor(() => expect(updateDraft).toHaveBeenCalledTimes(1));
    const payload = updateDraft.mock.calls[0]?.[1] as {
      expectedRevision: number;
      traderId: string;
      lines: Array<{
        lineId?: string;
        farmerId: string;
        manRentMinor?: number;
        weights: { rows: Array<{ grossWeightHundredths: number; rowKey: string }> };
      }>;
    };
    expect(payload.expectedRevision).toBe(3);
    expect(payload.traderId).toBe("buyer-1");
    expect(payload.lines).toHaveLength(2);
    expect(payload.lines[0]).toMatchObject({
      lineId: "line-draft",
      farmerId: "farmer-1",
    });
    expect(payload.lines[0]?.weights.rows[0]?.grossWeightHundredths).toBe(3000);
    expect(payload.lines[1]).toMatchObject({
      lineId: "line-other",
      farmerId: "farmer-2",
      manRentMinor: 200,
      weights: {
        rows: [{ rowKey: "w1", grossWeightHundredths: 1000 }],
        packagingWeightHundredths: 0,
      },
    });
    expect(onDraftMutated).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(listSales.mock.calls.length).toBeGreaterThan(callsBefore));
    expect(await screen.findByLabelText("Farmer bill preparation")).toBeInTheDocument();
  });

  it("moves the whole draft to the buyer chosen from Edit line", async () => {
    const user = userEvent.setup();
    stubBridges(salesPage(DRAFT_SOURCE_LINE));
    const updateDraft = stubDraftEditor({
      ok: true,
      data: { id: "sale-draft", revision: 4 },
    });
    stubBuyers();
    const onDraftMutated = vi.fn();
    renderPopup({ onDraftMutated });

    expect(await screen.findByText("FA")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit line" }));
    expect(await screen.findByText("KA")).toBeInTheDocument();
    await chooseBuyer(user, "NI");
    const save = screen.getByRole("button", { name: "Save line" });
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);

    await waitFor(() => expect(updateDraft).toHaveBeenCalledTimes(1));
    const payload = updateDraft.mock.calls[0]?.[1] as {
      traderId: string;
      lines: Array<{ lineId?: string; farmerId: string }>;
    };
    expect(payload.traderId).toBe("buyer-2");
    expect(payload.lines.map((line) => line.lineId)).toEqual(["line-draft", "line-other"]);
    expect(payload.lines.map((line) => line.farmerId)).toEqual(["farmer-1", "farmer-2"]);
    expect(onDraftMutated).toHaveBeenCalledTimes(1);
  });

  it("keeps both drafts when the chosen buyer already has an open bill today", async () => {
    const user = userEvent.setup();
    const { listSales } = stubBridges(salesPage(DRAFT_SOURCE_LINE));
    stubDraftEditor({
      ok: false,
      code: "CONFLICT",
      message: "This buyer already has an open bill for this working date.",
      conflict: true,
    });
    stubBuyers();
    const onDraftMutated = vi.fn();
    renderPopup({ onDraftMutated });

    expect(await screen.findByText("FA")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit line" }));
    await chooseBuyer(user, "NI");
    const save = await screen.findByRole("button", { name: "Save line" });
    await waitFor(() => expect(save).toBeEnabled());
    const callsBefore = listSales.mock.calls.length;
    await user.click(save);

    expect(
      await screen.findByText("This buyer already has an open bill for this working date."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Edit farmer source line")).toBeInTheDocument();
    expect(onDraftMutated).not.toHaveBeenCalled();
    expect(listSales.mock.calls.length).toBe(callsBefore);
  });

  it("shows a conflict and leaves the draft unchanged when updateDraft is rejected", async () => {
    const user = userEvent.setup();
    const { listSales } = stubBridges(salesPage(DRAFT_SOURCE_LINE));
    stubDraftEditor({
      ok: false,
      code: "CONFLICT",
      message: "Line is already on farmer bill F-1.",
      conflict: true,
    });
    const onDraftMutated = vi.fn();
    renderPopup({ onDraftMutated });

    expect(await screen.findByText("FA")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit line" }));
    const save = await screen.findByRole("button", { name: "Save line" });
    await waitFor(() => expect(save).toBeEnabled());
    const callsBefore = listSales.mock.calls.length;
    await user.click(save);

    expect(await screen.findByText("Line is already on farmer bill F-1.")).toBeInTheDocument();
    expect(screen.getByLabelText("Edit farmer source line")).toBeInTheDocument();
    expect(screen.getByLabelText("Farmer bill preparation", { hidden: true })).toBeInTheDocument();
    expect(onDraftMutated).not.toHaveBeenCalled();
    expect(listSales.mock.calls.length).toBe(callsBefore);
  });

  it("shows a posted source as locked and does not update a draft", async () => {
    const user = userEvent.setup();
    stubBridges(salesPage(FINALIZED_LINE));
    const updateDraft = vi.fn();
    const getDraft = vi.fn();
    (window as unknown as Record<string, unknown>).polivoSalesBilling = { getDraft, updateDraft };
    renderPopup();

    expect(await screen.findByText("FA")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit line" }));
    expect(
      await screen.findByText(
        "This line is on a posted buyer bill and is not changed here. Deselect it from preparation, or correct it from History (F8).",
      ),
    ).toBeInTheDocument();
    expect(getDraft).not.toHaveBeenCalled();
    expect(updateDraft).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Farmer bill preparation", { hidden: true })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(await screen.findByLabelText("Farmer bill preparation")).toBeInTheDocument();
    expect(screen.queryByLabelText("Edit farmer source line")).not.toBeInTheDocument();
  });

  it("does not clear the farmer when Shift is pressed inside Edit line", async () => {
    const user = userEvent.setup();
    stubBridges(salesPage(DRAFT_SOURCE_LINE));
    stubDraftEditor({ ok: true, data: { id: "sale-draft", revision: 4 } });
    const onShiftToSideList = vi.fn();
    renderPopup({ onShiftToSideList });

    expect(await screen.findByText("FA")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit line" }));
    await screen.findByLabelText("Edit farmer source line");
    const close = screen.getByRole("button", { name: "Close" });
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    close.focus();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift", bubbles: true }));

    expect(onShiftToSideList).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Edit farmer source line")).toBeInTheDocument();
    const preparation = screen.getByLabelText("Farmer bill preparation", { hidden: true });
    expect(within(preparation).getByText("FA")).toBeInTheDocument();
  });

  it("does not save a draft line without bills.edit_draft", async () => {
    const user = userEvent.setup();
    stubBridges(salesPage(DRAFT_SOURCE_LINE));
    const updateDraft = stubDraftEditor({ ok: true, data: { id: "sale-draft", revision: 4 } });
    renderPopup({ canEditDraft: false });

    expect(await screen.findByText("FA")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit line" }));
    expect(await screen.findByText("Missing bills.edit_draft capability.")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Save line" })).toBeDisabled();
    expect(updateDraft).not.toHaveBeenCalled();
  });

  it("still opens Return and Pay farmer from an issued bill", async () => {
    const user = userEvent.setup();
    stubBridges(salesPage(FINALIZED_LINE));
    renderPopup({ billId: "fb-1", canPay: true });

    expect(
      await screen.findByRole("region", { name: "Issued farmer bill lines" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Correction" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit line" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Return" }));
    expect(await screen.findByRole("heading", { name: "Returns & Resale" })).toBeInTheDocument();
  });

  it("still opens Pay farmer from an issued bill", async () => {
    const user = userEvent.setup();
    stubBridges(salesPage(FINALIZED_LINE));
    renderPopup({ billId: "fb-1", canPay: true });

    expect(await screen.findByRole("button", { name: "Pay farmer" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Pay farmer" }));
    expect(await screen.findByRole("heading", { name: "Pay farmer" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit line" })).not.toBeInTheDocument();
  });

  it("stays on Pay farmer when the amount marks the tab unsaved", async () => {
    const user = userEvent.setup();
    stubBridges(salesPage(FINALIZED_LINE));
    (window as unknown as Record<string, unknown>).polivoPayments = {
      listObligations: vi.fn().mockResolvedValue({
        ok: true,
        data: { obligations: [], accountBalanceMinor: 0 },
      }),
    };

    function PayFarmerTab() {
      const unsavedRef = useRef(false);
      const [unsaved, setUnsaved] = useState(false);
      const onUnsavedChange = (next: boolean) => {
        const previous = unsavedRef.current;
        unsavedRef.current = next;
        if (previous === next) {
          return;
        }
        setUnsaved(next);
      };
      return (
        <>
          <p>{unsaved ? "tab-unsaved" : "tab-saved"}</p>
          <FarmerBillPopup
            context={{
              popupType: "farmer_bill",
              mode: "existing",
              invokingControlId: "billing-staff-nav-farmer_bill",
              partyId: "farmer-1",
              billId: "fb-1",
              draftId: null,
              draftReference: null,
              saleId: null,
              saleLineId: null,
              workingDate: "2026-12-09",
            }}
            hostAvailable={true}
            signedIn={true}
            canRead={true}
            canEditDraft={true}
            canIssue={true}
            canPrint={true}
            canPay={true}
            canCheque={false}
            canCorrect={false}
            canManageParties={true}
            staffKey="staff-1"
            onUnsavedChange={onUnsavedChange}
            onRegisterSaveClose={() => undefined}
            onDraftMutated={() => undefined}
            onRequestClose={() => undefined}
          />
        </>
      );
    }

    render(<PayFarmerTab />);

    expect(await screen.findByRole("button", { name: "Pay farmer" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Pay farmer" }));
    const amount = await screen.findByLabelText("Amount (Rs.)");
    expect(screen.getByText("tab-saved")).toBeInTheDocument();

    await user.type(amount, "80");

    expect(screen.getByLabelText("Amount (Rs.)")).toHaveValue("80");
    expect(screen.getByRole("heading", { name: "Pay farmer" })).toBeInTheDocument();
    expect(screen.getByText("tab-unsaved")).toBeInTheDocument();
  });

  it("highlights a source line on a single click and leaves the popup closed", async () => {
    const user = userEvent.setup();
    stubBridges(salesPage(DRAFT_SOURCE_LINE));
    stubDraftEditor({ ok: true, data: { id: "sale-draft", revision: 4 } });
    renderPopup();

    expect(await screen.findByText("FA")).toBeInTheDocument();
    const priceCell = (await sourceLineCells())[4]!;
    await user.click(priceCell);

    expect(priceCell.closest("tr")).toHaveAttribute("data-focused", "true");
    expect(screen.queryByLabelText("Edit farmer source line")).not.toBeInTheDocument();
  });

  it("opens the update popup on a price double-click and saves that price with Enter", async () => {
    const user = userEvent.setup();
    stubBridges(salesPage(DRAFT_SOURCE_LINE));
    const updateDraft = stubDraftEditor({
      ok: true,
      data: { id: "sale-draft", revision: 4 },
    });
    renderPopup();

    expect(await screen.findByText("FA")).toBeInTheDocument();
    await user.dblClick((await sourceLineCells())[4]!);
    const price = await screen.findByLabelText("Price / kg");
    await waitFor(() => expect(price).toHaveFocus());
    const save = screen.getByRole("button", { name: "Save line" });
    await waitFor(() => expect(save).toBeEnabled());
    await user.clear(price);
    await user.type(price, "120.00");
    await user.keyboard("{Enter}");

    await waitFor(() => expect(updateDraft).toHaveBeenCalledTimes(1));
    const payload = updateDraft.mock.calls[0]?.[1] as {
      lines: Array<{ lineId?: string; unitPricePerKgMinor: number }>;
    };
    expect(payload.lines.find((line) => line.lineId === "line-draft")?.unitPricePerKgMinor).toBe(
      12_000,
    );
  });

  it("keeps the checkbox as selection and does not open the update popup", async () => {
    const user = userEvent.setup();
    stubBridges(salesPage(DRAFT_SOURCE_LINE));
    stubDraftEditor({ ok: true, data: { id: "sale-draft", revision: 4 } });
    renderPopup();

    const checkbox = (await screen.findByLabelText("Select source line-draft")) as HTMLInputElement;
    const checked = checkbox.checked;
    await user.click(checkbox);
    expect(checkbox.checked).toBe(!checked);
    expect(screen.queryByLabelText("Edit farmer source line")).not.toBeInTheDocument();
  });

  it("opens the posted-source lock from a line double-click and does not update a draft", async () => {
    const user = userEvent.setup();
    stubBridges(salesPage(FINALIZED_LINE));
    const updateDraft = vi.fn();
    const getDraft = vi.fn();
    (window as unknown as Record<string, unknown>).polivoSalesBilling = { getDraft, updateDraft };
    renderPopup();

    expect(await screen.findByText("FA")).toBeInTheDocument();
    await user.dblClick((await sourceLineCells())[4]!);
    expect(
      await screen.findByText(
        "This line is on a posted buyer bill and is not changed here. Deselect it from preparation, or correct it from History (F8).",
      ),
    ).toBeInTheDocument();
    expect(getDraft).not.toHaveBeenCalled();
    expect(updateDraft).not.toHaveBeenCalled();
  });

  it("issues a blank amount onto Unpaid without a payout or a review page", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    stubBridges(salesPage(FINALIZED_LINE));
    const issue = vi.fn().mockResolvedValue({
      ok: true,
      data: { farmerBillId: "fb-1", billNumber: "F-111111", bill: ISSUED_BILL },
    });
    (
      window as unknown as { polivoFarmerBilling: { issue: typeof issue } }
    ).polivoFarmerBilling.issue = issue;
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = farmerPayments(order);
    renderPopup({ canPay: true });

    expect(await screen.findByLabelText("Amount paid today")).toBeTruthy();
    expect(screen.queryByText(/issues the bill unpaid/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Issue Bill" }));
    expect(await screen.findByText(/No payment was posted/)).toBeTruthy();
    expect(screen.queryByText("Review farmer bill")).not.toBeInTheDocument();
    expect(order).toEqual([]);
  });

  it("issues a short amount as an advance with no bill allocation", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    stubBridges(salesPage(FINALIZED_LINE));
    (
      window as unknown as { polivoFarmerBilling: { issue: ReturnType<typeof vi.fn> } }
    ).polivoFarmerBilling.issue = vi.fn().mockResolvedValue({
      ok: true,
      data: { farmerBillId: "fb-1", billNumber: "F-111111", bill: ISSUED_BILL },
    });
    const payments = farmerPayments(order);
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = payments;
    renderPopup({ canPay: true });

    await user.type(await enabledAmountField("Amount paid today"), "80");
    await user.click(screen.getByRole("button", { name: "Issue Bill" }));
    await waitFor(() => {
      expect(order).toEqual(["preview", "post"]);
    });
    expect(payments.preview).toHaveBeenCalledWith(
      expect.objectContaining({
        partyKind: "farmer",
        direction: "pay",
        method: "cash",
        amountMinor: 8_000,
        allocations: [],
      }),
    );
    expect(payments.post).toHaveBeenCalledWith(
      expect.objectContaining({
        amountMinor: 8_000,
        allocations: [],
      }),
      expect.any(String),
    );
    expect(await screen.findByText(/The payment is on Advance/)).toBeTruthy();
  });

  it("issues the full entitlement onto Paid", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    const { getBill } = stubBridges(salesPage(FINALIZED_LINE));
    getBill.mockResolvedValue({
      ok: true,
      data: { ...ISSUED_BILL, paymentStatus: "fully_paid" },
    });
    (
      window as unknown as { polivoFarmerBilling: { issue: ReturnType<typeof vi.fn> } }
    ).polivoFarmerBilling.issue = vi.fn().mockResolvedValue({
      ok: true,
      data: { farmerBillId: "fb-1", billNumber: "F-111111", bill: ISSUED_BILL },
    });
    const payments = farmerPayments(order);
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = payments;
    renderPopup({ canPay: true });

    await user.type(await enabledAmountField("Amount paid today"), "1900");
    await user.click(screen.getByRole("button", { name: "Issue Bill" }));
    await waitFor(() => {
      expect(payments.preview).toHaveBeenCalledWith(
        expect.objectContaining({
          amountMinor: 190_000,
          allocations: [expect.objectContaining({ appliedAmountMinor: 190_000 })],
        }),
      );
    });
    expect(await screen.findByText(/is on Paid/)).toBeTruthy();
  });

  it("does not issue when the amount is above the entitlement", async () => {
    const user = userEvent.setup();
    const { preview } = stubBridges(salesPage(FINALIZED_LINE));
    renderPopup({ canPay: true });

    await user.type(await enabledAmountField("Amount paid today"), "1900.01");
    expect(await screen.findByText(/cannot be more than the amount due/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Issue Bill" })).toBeDisabled();
    expect(preview).not.toHaveBeenCalled();
  });

  it("pays a short amount on the issued bill and stays on Unpaid", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    const { getBill } = stubBridges(salesPage(FINALIZED_LINE));
    getBill.mockResolvedValue({
      ok: true,
      data: { ...ISSUED_BILL, paymentStatus: "partially_paid" },
    });
    const payments = farmerPayments(order);
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = payments;
    const onDraftMutated = vi.fn();
    renderPopup({ billId: "fb-1", canPay: true, onDraftMutated });

    const amount = await enabledAmountField("Amount paid today");
    expect(screen.getByRole("button", { name: "Pay now" })).toBeDisabled();
    await user.type(amount, "80");
    await user.click(screen.getByRole("button", { name: "Pay now" }));

    await waitFor(() => {
      expect(payments.preview).toHaveBeenCalledWith(
        expect.objectContaining({
          partyKind: "farmer",
          direction: "pay",
          method: "cash",
          amountMinor: 8_000,
          allocations: [expect.objectContaining({ appliedAmountMinor: 8_000 })],
        }),
      );
    });
    expect(
      await screen.findByText("Payment recorded. F-111111 stays on Unpaid."),
    ).toBeTruthy();
    expect(screen.getByRole("region", { name: "Issued farmer bill lines" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Pay farmer" })).not.toBeInTheDocument();
    expect(onDraftMutated).toHaveBeenCalled();
  });

  it("pays the remaining payable on the issued bill and moves it to Paid", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    const { getBill } = stubBridges(salesPage(FINALIZED_LINE));
    getBill
      .mockResolvedValueOnce({ ok: true, data: ISSUED_BILL })
      .mockResolvedValue({ ok: true, data: { ...ISSUED_BILL, paymentStatus: "fully_paid" } });
    const payments = farmerPayments(order);
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = payments;
    renderPopup({ billId: "fb-1", canPay: true });

    await user.type(await enabledAmountField("Amount paid today"), "1900");
    await user.click(screen.getByRole("button", { name: "Pay now" }));

    await waitFor(() => {
      expect(payments.preview).toHaveBeenCalledWith(
        expect.objectContaining({
          amountMinor: 190_000,
          allocations: [expect.objectContaining({ appliedAmountMinor: 190_000 })],
        }),
      );
    });
    expect(await screen.findByText(/is on Paid/)).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Pay farmer" })).not.toBeInTheDocument();
  });

  it("does not post a blank amount from the issued bill", async () => {
    const order: string[] = [];
    stubBridges(salesPage(FINALIZED_LINE));
    const payments = farmerPayments(order);
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = payments;
    renderPopup({ billId: "fb-1", canPay: true });

    expect(await screen.findByLabelText("Amount paid today")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pay now" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Pay farmer" })).toBeEnabled();
    expect(payments.preview).not.toHaveBeenCalled();
  });

  it("pays a two-line issued bill across both sale lines", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    const { getBill } = stubBridges(salesPage(FINALIZED_LINE));
    getBill
      .mockResolvedValueOnce({
        ok: true,
        data: {
          ...ISSUED_BILL,
          totalFarmerReceivesMinor: 190_000,
          lines: [
            ISSUED_BILL.lines[0]!,
            { ...ISSUED_BILL.lines[0]!, saleLineId: "line-2", farmerReceivesMinor: 90_000 },
          ],
        },
      })
      .mockResolvedValue({ ok: true, data: { ...ISSUED_BILL, paymentStatus: "fully_paid" } });
    const payments = farmerPayments(order);
    payments.listObligations.mockResolvedValue({
      ok: true,
      data: {
        obligations: [
          {
            documentId: "fb-1",
            targetId: "line-1",
            obligationKind: "farmer_sale_line",
            remainingMinor: 100_000,
            farmerBillId: "fb-1",
          },
          {
            documentId: "fb-1",
            targetId: "line-2",
            obligationKind: "farmer_sale_line",
            remainingMinor: 90_000,
            farmerBillId: "fb-1",
          },
        ],
      },
    });
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = payments;
    renderPopup({ billId: "fb-1", canPay: true });

    await user.type(await enabledAmountField("Amount paid today"), "1900");
    await user.click(screen.getByRole("button", { name: "Pay now" }));

    await waitFor(() => {
      expect(payments.preview).toHaveBeenCalledWith(
        expect.objectContaining({
          amountMinor: 190_000,
          allocations: [
            expect.objectContaining({ targetId: "line-1", appliedAmountMinor: 100_000 }),
            expect.objectContaining({ targetId: "line-2", appliedAmountMinor: 90_000 }),
          ],
        }),
      );
    });
    expect(await screen.findByText(/is on Paid/)).toBeTruthy();
  });

  it("opens an advance payment on its own screen and applies it to the unpaid bill", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    const { getBill, listBills } = stubBridges(salesPage(FINALIZED_LINE));
    listBills.mockResolvedValue({
      ok: true,
      data: {
        items: [
          {
            id: "fb-1",
            farmerId: "farmer-1",
            farmerDisplayName: "Farmer A",
            billNumber: "F-111111",
            businessDate: "2026-12-09",
            coveredBusinessDateFrom: "2026-12-09",
            coveredBusinessDateTo: "2026-12-09",
            totalSaleAmountMinor: 200_000,
            totalCommissionMinor: 10_000,
            totalFarmerReceivesMinor: 190_000,
            paymentStatus: "unpaid",
            finalizedAt: "2026-12-09T09:00:00.000Z",
          },
        ],
        nextCursor: null,
      },
    });
    getBill
      .mockResolvedValueOnce({ ok: true, data: ISSUED_BILL })
      .mockResolvedValue({
        ok: true,
        data: { ...ISSUED_BILL, paymentStatus: "fully_paid" },
      });
    const payments = farmerPayments(order);
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = payments;
    renderPopup({ paymentId: "pay-advance", billId: null, canPay: true });

    expect(await screen.findByLabelText("Farmer advance")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Issue Bill" })).not.toBeInTheDocument();
    expect(screen.getByText("P-ADV")).toBeInTheDocument();
    expect(screen.getByText("F-111111")).toBeInTheDocument();
    expect(
      await screen.findByRole("region", { name: "Issued farmer bill lines" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Posted totals")).toBeInTheDocument();

    await user.type(await enabledAmountField("Amount to apply"), "1900");
    await user.click(screen.getByRole("button", { name: "Apply" }));

    await waitFor(() => {
      expect(payments.previewAllocate).toHaveBeenCalledWith(
        expect.objectContaining({
          paymentId: "pay-advance",
          allocations: [
            expect.objectContaining({ targetId: "line-1", appliedAmountMinor: 190_000 }),
          ],
        }),
      );
    });
    expect(await screen.findByText("Advance applied. F-111111 is on Paid.")).toBeTruthy();
  });

  it("leaves a leftover advance after a partial apply", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    const { getBill, listBills } = stubBridges(salesPage(FINALIZED_LINE));
    listBills.mockResolvedValue({
      ok: true,
      data: {
        items: [
          {
            id: "fb-1",
            farmerId: "farmer-1",
            farmerDisplayName: "Farmer A",
            billNumber: "F-111111",
            businessDate: "2026-12-09",
            coveredBusinessDateFrom: "2026-12-09",
            coveredBusinessDateTo: "2026-12-09",
            totalSaleAmountMinor: 200_000,
            totalCommissionMinor: 10_000,
            totalFarmerReceivesMinor: 190_000,
            paymentStatus: "unpaid",
            finalizedAt: "2026-12-09T09:00:00.000Z",
          },
        ],
        nextCursor: null,
      },
    });
    getBill.mockResolvedValue({
      ok: true,
      data: { ...ISSUED_BILL, paymentStatus: "partially_paid" },
    });
    const payments = farmerPayments(order);
    payments.get
      .mockResolvedValueOnce({
        ok: true,
        data: {
          paymentId: "pay-advance",
          referenceNumber: "P-ADV",
          partyKind: "farmer",
          partyId: "farmer-1",
          direction: "pay",
          method: "cash",
          amountMinor: 80_000,
          unappliedAmountMinor: 80_000,
          allocatedTotalMinor: 0,
          businessDate: "2026-12-09",
          status: "posted",
        },
      })
      .mockResolvedValue({
        ok: true,
        data: {
          paymentId: "pay-advance",
          referenceNumber: "P-ADV",
          partyKind: "farmer",
          partyId: "farmer-1",
          direction: "pay",
          method: "cash",
          amountMinor: 80_000,
          unappliedAmountMinor: 40_000,
          allocatedTotalMinor: 40_000,
          businessDate: "2026-12-09",
          status: "posted",
        },
      });
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = payments;
    renderPopup({ paymentId: "pay-advance", billId: null, canPay: true });

    await screen.findByLabelText("Farmer advance");
    await user.type(await enabledAmountField("Amount to apply"), "400");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(
      await screen.findByText("Advance applied. F-111111 stays available from Advance."),
    ).toBeTruthy();
    expect(screen.getByLabelText("Farmer advance")).toBeInTheDocument();
  });

  it("returns a still-owing bill to Unpaid after the leftover advance is used", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    const { getBill, listBills } = stubBridges(salesPage(FINALIZED_LINE));
    listBills.mockResolvedValue({
      ok: true,
      data: {
        items: [
          {
            id: "fb-1",
            farmerId: "farmer-1",
            farmerDisplayName: "Farmer A",
            billNumber: "F-111111",
            businessDate: "2026-12-09",
            coveredBusinessDateFrom: "2026-12-09",
            coveredBusinessDateTo: "2026-12-09",
            totalSaleAmountMinor: 200_000,
            totalCommissionMinor: 10_000,
            totalFarmerReceivesMinor: 190_000,
            paymentStatus: "unpaid",
            finalizedAt: "2026-12-09T09:00:00.000Z",
          },
        ],
        nextCursor: null,
      },
    });
    getBill.mockResolvedValue({
      ok: true,
      data: { ...ISSUED_BILL, paymentStatus: "partially_paid" },
    });
    const payments = farmerPayments(order);
    payments.get
      .mockResolvedValueOnce({
        ok: true,
        data: {
          paymentId: "pay-advance",
          referenceNumber: "P-ADV",
          partyKind: "farmer",
          partyId: "farmer-1",
          direction: "pay",
          method: "cash",
          amountMinor: 80_000,
          unappliedAmountMinor: 80_000,
          allocatedTotalMinor: 0,
          businessDate: "2026-12-09",
          status: "posted",
        },
      })
      .mockResolvedValue({
        ok: true,
        data: {
          paymentId: "pay-advance",
          referenceNumber: "P-ADV",
          partyKind: "farmer",
          partyId: "farmer-1",
          direction: "pay",
          method: "cash",
          amountMinor: 80_000,
          unappliedAmountMinor: 0,
          allocatedTotalMinor: 80_000,
          businessDate: "2026-12-09",
          status: "posted",
        },
      });
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = payments;
    renderPopup({ paymentId: "pay-advance", billId: null, canPay: true });

    await screen.findByLabelText("Farmer advance");
    await user.type(await enabledAmountField("Amount to apply"), "800");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("Advance applied. F-111111 is back on Unpaid.")).toBeTruthy();
  });

  it("opens a fully paid farmer bill on the posted Paid layout", async () => {
    const { getBill } = stubBridges(salesPage(FINALIZED_LINE));
    getBill.mockResolvedValue({
      ok: true,
      data: { ...ISSUED_BILL, paymentStatus: "fully_paid" },
    });
    renderPopup({ billId: "fb-1", canPay: true });

    expect(await screen.findByLabelText("Issued farmer bill")).toBeInTheDocument();
    expect(
      await screen.findByRole("region", { name: "Issued farmer bill lines" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Posted totals")).toBeInTheDocument();
    expect(screen.queryByLabelText("Amount paid today")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pay now" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Pay farmer" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Apply advance" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Close" })).toBeEnabled();
  });

  it("does not pay more than the issued bill still owes", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    stubBridges(salesPage(FINALIZED_LINE));
    const payments = farmerPayments(order);
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = payments;
    renderPopup({ billId: "fb-1", canPay: true });

    await user.type(await enabledAmountField("Amount paid today"), "1900.01");
    expect(await screen.findByText(/cannot be more than the amount due/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pay now" })).toBeDisabled();
    expect(payments.preview).not.toHaveBeenCalled();
  });

  it("focuses Farmer short code on a new farmer bill with no farmer", async () => {
    stubBridges(salesPage(FINALIZED_LINE));
    renderPopup({ partyId: null, canPay: true });
    const farmerInput = await screen.findByLabelText("Farmer short code");
    await waitFor(() => {
      expect(document.activeElement).toBe(farmerInput);
    });
  });

  it("focuses Amount paid today on unissued and issued unpaid bills", async () => {
    stubBridges(salesPage(FINALIZED_LINE));
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = farmerPayments([]);
    const { unmount } = renderPopup({ canPay: true });

    const prepAmount = await screen.findByLabelText("Amount paid today");
    await waitFor(() => {
      expect(document.activeElement).toBe(prepAmount);
    });
    unmount();

    renderPopup({ billId: "fb-1", partyId: null, canPay: true });
    const issuedAmount = await screen.findByLabelText("Amount paid today");
    await waitFor(() => {
      expect(document.activeElement).toBe(issuedAmount);
    });
  });

  it("focuses Amount to apply on a farmer advance and Close on a paid bill", async () => {
    const { getBill, listBills } = stubBridges(salesPage(FINALIZED_LINE));
    listBills.mockResolvedValue({
      ok: true,
      data: {
        items: [
          {
            id: "fb-1",
            farmerId: "farmer-1",
            farmerDisplayName: "Farmer A",
            billNumber: "F-111111",
            businessDate: "2026-12-09",
            coveredBusinessDateFrom: "2026-12-09",
            coveredBusinessDateTo: "2026-12-09",
            totalSaleAmountMinor: 200_000,
            totalCommissionMinor: 10_000,
            totalFarmerReceivesMinor: 190_000,
            paymentStatus: "unpaid",
            finalizedAt: "2026-12-09T09:00:00.000Z",
          },
        ],
        nextCursor: null,
      },
    });
    getBill.mockResolvedValue({ ok: true, data: ISSUED_BILL });
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = farmerPayments([]);
    const { unmount } = renderPopup({ paymentId: "pay-advance", billId: null, canPay: true });

    const applyAmount = await screen.findByLabelText("Amount to apply");
    await waitFor(() => {
      expect(document.activeElement).toBe(applyAmount);
    });
    unmount();

    getBill.mockResolvedValue({
      ok: true,
      data: { ...ISSUED_BILL, paymentStatus: "fully_paid" },
    });
    renderPopup({ billId: "fb-1", canPay: true });
    const close = await screen.findByRole("button", { name: "Close" });
    await waitFor(() => {
      expect(document.activeElement).toBe(close);
    });
  });

  it("jumps to Amount paid today with F2 and moves Enter to Issue Bill without issuing", async () => {
    const user = userEvent.setup();
    stubBridges(salesPage(FINALIZED_LINE));
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = farmerPayments([]);
    renderPopup({ canPay: true });

    const amount = await screen.findByLabelText("Amount paid today");
    await waitFor(() => {
      expect(document.activeElement).toBe(amount);
    });
    await user.keyboard("{F2}");
    await waitFor(() => {
      expect(document.activeElement).toBe(amount);
    });
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Issue Bill" }));
    });
    expect(
      (window as unknown as { polivoFarmerBilling: { issue: ReturnType<typeof vi.fn> } })
        .polivoFarmerBilling.issue,
    ).not.toHaveBeenCalled();
  });

  it("keeps a mouse-clicked farmer field focused after delayed start focus", async () => {
    const user = userEvent.setup();
    stubBridges(salesPage(FINALIZED_LINE));
    (window as unknown as { polivoPayments?: unknown }).polivoPayments = farmerPayments([]);
    renderPopup({ canPay: true });

    const amount = await screen.findByLabelText("Amount paid today");
    await waitFor(() => {
      expect(document.activeElement).toBe(amount);
    });
    const lineCheck = screen.getAllByRole("checkbox")[0]!;
    await user.click(lineCheck);
    await waitFor(() => {
      expect(document.activeElement).toBe(lineCheck);
    });
  });
});
