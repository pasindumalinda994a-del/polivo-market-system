import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FarmerSaleLineRowDto, ListFarmerSalesResponse } from "@polivo/contracts";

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

function stubBridges(salesResponse: ListFarmerSalesResponse) {
  (window as unknown as Record<string, unknown>).polivoFarmers = {
    get: vi.fn().mockResolvedValue({ ok: true, data: FARMER }),
    list: vi.fn().mockResolvedValue({ ok: true, data: { items: [FARMER], nextCursor: null } }),
    suggest: vi.fn(),
    resolve: vi.fn(),
    create: vi.fn(),
    createTemporary: vi.fn(),
  };
  (window as unknown as Record<string, unknown>).polivoFarmerBilling = {
    listSales: vi.fn().mockResolvedValue({ ok: true, data: salesResponse }),
    getIssueRecovery: vi.fn().mockResolvedValue({ ok: true, data: null }),
    preview: vi.fn(),
    issue: vi.fn(),
    lookupIssuance: vi.fn(),
    setIssueRecovery: vi.fn(),
    clearIssueRecovery: vi.fn(),
    getBill: vi.fn(),
    listBills: vi.fn(),
  };
}

afterEach(() => {
  cleanup();
  delete (window as unknown as Record<string, unknown>).polivoFarmers;
  delete (window as unknown as Record<string, unknown>).polivoFarmerBilling;
});

function renderPopup() {
  return render(
    <FarmerBillPopup
      context={{
        popupType: "farmer_bill",
        mode: "existing",
        invokingControlId: "billing-staff-nav-farmer_bill",
        partyId: "farmer-1",
        billId: null,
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
      canPay={false}
      canCheque={false}
      canCorrect={false}
      canManageParties={true}
      staffKey="staff-1"
      onUnsavedChange={() => undefined}
      onRegisterSaveClose={() => undefined}
      onDraftMutated={() => undefined}
      onRequestClose={() => undefined}
    />,
  );
}

describe("FarmerBillPopup auto working farmer bill", () => {
  it("auto-selects all unbilled finalized lines and enables Issue Bill", async () => {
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
});
