import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
});

function renderPopup(overrides?: {
  billId?: string | null;
  partyId?: string | null;
  canPay?: boolean;
  onShiftToSideList?: () => void;
}) {
  return render(
    <FarmerBillPopup
      context={{
        popupType: "farmer_bill",
        mode: "existing",
        invokingControlId: "billing-staff-nav-farmer_bill",
        partyId: overrides && "partyId" in overrides ? (overrides.partyId ?? null) : "farmer-1",
        billId: overrides?.billId ?? null,
        draftId: null,
        draftReference: null,
        saleId: null,
        saleLineId: null,
        workingDate: "2026-12-09",
      }}
      hostAvailable={true}
      signedIn={true}
      canRead={true}
      canIssue={true}
      canPrint={true}
      canPay={overrides?.canPay ?? false}
      canCheque={false}
      canCorrect={false}
      canManageParties={true}
      staffKey="staff-1"
      onUnsavedChange={() => undefined}
      onRegisterSaveClose={() => undefined}
      onDraftMutated={() => undefined}
      onRequestClose={() => undefined}
      onShiftToSideList={overrides?.onShiftToSideList}
    />,
  );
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
    expect(screen.getByRole("button", { name: "Record advance" })).toBeDisabled();
    expect(screen.queryByText(/Deferred until Phase 43H/i)).not.toBeInTheDocument();
  });

  it("opens an unallocated advance from preparation and keeps Record advance full width after issue", async () => {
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

    const recordAdvance = screen.getByRole("button", { name: "Record advance" });
    expect(recordAdvance).toBeEnabled();
    expect(recordAdvance).toHaveClass("w-full");

    fireEvent.click(recordAdvance);
    expect(
      await screen.findByRole("heading", { name: "Record farmer advance" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Advance amount (Rs.)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByLabelText("Farmer bill preparation")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Issue Bill" })).toBeEnabled();

    unmount();

    renderPopup({ billId: "fb-1", partyId: null, canPay: true });
    expect(await screen.findByText("F-111111")).toBeInTheDocument();
    const issuedAdvance = screen.getByRole("button", { name: "Record advance" });
    expect(issuedAdvance).toBeEnabled();
    expect(issuedAdvance).toHaveClass("w-full");
    expect(screen.getByRole("button", { name: "Apply advance" })).toHaveClass("w-full");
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

  it("supports zero-shift source date controls (Previous day, All, Today) and Review Source dialog", async () => {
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

    const todayBtn = screen.getByRole("button", { name: "Today" });
    expect(todayBtn).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Previous day" }));
    await waitFor(() => {
      expect(listSales).toHaveBeenCalledWith(
        expect.objectContaining({
          businessDateFrom: "2026-12-08",
          businessDateTo: "2026-12-08",
        }),
      );
    });
    expect(todayBtn).toBeEnabled();

    fireEvent.click(
      within(screen.getByLabelText("Farmer bill details")).getByRole("button", { name: "All" }),
    );
    await waitFor(() => {
      expect(listSales).toHaveBeenCalledWith(
        expect.objectContaining({
          businessDateFrom: undefined,
          businessDateTo: undefined,
        }),
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Review Source" }));
    expect(await screen.findByText("Selected source references")).toBeInTheDocument();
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

    const { unmount } = renderPopup();
    await screen.findByLabelText("Select source line-1");
    const salesCallsAfterLoad = listSales.mock.calls.length;

    fireEvent.click(screen.getByRole("button", { name: "Issue Bill" }));
    expect(await screen.findByRole("button", { name: "Reviewing…" })).toBeDisabled();

    await act(async () => {
      resolvePreview({ ok: true, data: PREVIEW_RESPONSE });
    });

    expect(await screen.findByText("Review farmer bill")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm Issue" })).toBeEnabled();
    await act(async () => {
      await Promise.resolve();
    });
    expect(listSales).toHaveBeenCalledTimes(salesCallsAfterLoad);
    expect(screen.getByText("Review farmer bill")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm Issue" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Back to Preparation" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Issue Bill" })).toBeEnabled();
    });

    unmount();

    renderPopup({ billId: "fb-1", partyId: null });
    expect(await screen.findByText("F-111111")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Record advance" })).toHaveClass("w-full");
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
});
