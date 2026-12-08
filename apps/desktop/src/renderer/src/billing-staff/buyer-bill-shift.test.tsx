import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BuyerBillPopup } from "./BuyerBillPopup";
import type { PopupContext } from "./popup-controller";

afterEach(() => {
  cleanup();
  delete (window as { polivoBuyers?: unknown }).polivoBuyers;
  delete (window as { polivoFarmers?: unknown }).polivoFarmers;
  delete (window as { polivoVegetables?: unknown }).polivoVegetables;
  delete (window as { polivoPackageTypes?: unknown }).polivoPackageTypes;
  delete (window as { polivoSalesBilling?: unknown }).polivoSalesBilling;
});

const workingDate = "2026-12-08";

const buyer = {
  id: "buyer-ks",
  shortCode: "KS",
  displayName: "Kasun",
  contactNumber: null,
  locality: null,
  isActive: true,
  revision: 1,
  registrationClassification: "permanent" as const,
  normalizedCode: "KS",
  createdAt: "2026-12-08T00:00:00.000Z",
  updatedAt: "2026-12-08T00:00:00.000Z",
};

const farmer = {
  id: "farmer-su",
  shortCode: "SU",
  displayName: "Sunil",
  contactNumber: null,
  locality: null,
  isActive: true,
  revision: 1,
  registrationClassification: "permanent" as const,
  normalizedCode: "SU",
  createdAt: "2026-12-08T00:00:00.000Z",
  updatedAt: "2026-12-08T00:00:00.000Z",
};

const vegetable = {
  id: "veg-tv19",
  shortCode: "TV19",
  displayName: "Tomato",
  isActive: true,
  revision: 1,
};

const packageType = {
  id: "pkg-bg1",
  shortCode: "bg1",
  displayName: "Bag",
  isActive: true,
  revision: 1,
};

const draftLines = [
  {
    lineId: "line-1",
    lineOrder: 1,
    farmerId: farmer.id,
    vegetableId: vegetable.id,
    packageTypeId: packageType.id,
    unitPricePerKgMinor: 10_000,
    packagingWeightHundredths: 0,
    weights: [{ rowKey: "a", grossWeightHundredths: 1_000 }],
    notes: null,
  },
  {
    lineId: "line-2",
    lineOrder: 2,
    farmerId: farmer.id,
    vegetableId: vegetable.id,
    packageTypeId: packageType.id,
    unitPricePerKgMinor: 12_000,
    packagingWeightHundredths: 0,
    weights: [{ rowKey: "b", grossWeightHundredths: 2_000 }],
    notes: null,
  },
];

const draftRecord = {
  id: "sale-ks",
  stallId: "stall-1",
  traderId: buyer.id,
  businessDate: workingDate,
  status: "draft" as const,
  revision: 3,
  draftReference: "D-00009",
  lines: draftLines,
  createdAt: "2026-12-08T01:00:00.000Z",
  updatedAt: "2026-12-08T02:00:00.000Z",
};

const listItem = {
  id: draftRecord.id,
  traderId: buyer.id,
  traderDisplayName: buyer.displayName,
  businessDate: workingDate,
  status: "draft" as const,
  revision: draftRecord.revision,
  draftReference: draftRecord.draftReference,
  lineCount: 2,
  updatedAt: draftRecord.updatedAt,
};

const context: PopupContext = {
  popupType: "buyer_bill",
  mode: "existing",
  invokingControlId: "test-buyer-bill",
  partyId: null,
  billId: null,
  draftId: null,
  draftReference: null,
  saleId: null,
  saleLineId: null,
  workingDate,
};

function installBridges(sales: Record<string, unknown>): void {
  (window as { polivoBuyers?: unknown }).polivoBuyers = {
    suggest: vi.fn(async () => ({ ok: true as const, data: { items: [buyer] } })),
    resolve: vi.fn(async () => ({ ok: true as const, data: buyer })),
    create: vi.fn(),
    createTemporary: vi.fn(),
    get: vi.fn(async () => ({ ok: true as const, data: buyer })),
  };
  (window as { polivoFarmers?: unknown }).polivoFarmers = {
    suggest: vi.fn(async () => ({ ok: true as const, data: { items: [farmer] } })),
    resolve: vi.fn(async () => ({ ok: true as const, data: farmer })),
    create: vi.fn(),
    createTemporary: vi.fn(),
    get: vi.fn(async () => ({ ok: true as const, data: farmer })),
  };
  (window as { polivoVegetables?: unknown }).polivoVegetables = {
    list: vi.fn(async () => ({
      ok: true as const,
      data: { items: [vegetable], nextCursor: null },
    })),
    get: vi.fn(async () => ({ ok: true as const, data: vegetable })),
  };
  (window as { polivoPackageTypes?: unknown }).polivoPackageTypes = {
    list: vi.fn(async () => ({
      ok: true as const,
      data: { items: [packageType], nextCursor: null },
    })),
  };
  (window as { polivoSalesBilling?: unknown }).polivoSalesBilling = sales;
}

function renderBill(): void {
  render(
    <BuyerBillPopup
      context={context}
      hostAvailable
      signedIn
      canCreate
      canEditDraft
      canFinalize={false}
      canPrint={false}
      canReceive={false}
      canCorrect={false}
      canCancel={false}
      canManageParties
      staffKey="staff-1"
      onUnsavedChange={() => undefined}
      onRegisterSaveClose={() => undefined}
      onDraftMutated={() => undefined}
      onRequestClose={() => undefined}
    />,
  );
}

async function selectBuyer(): Promise<void> {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Buyer short code"), "KS");
  await user.keyboard("{Enter}");
}

describe("Buyer bill Shift and one open draft per working date", () => {
  it("saves the current lines on Shift and reopens that draft when the buyer is selected again", async () => {
    const user = userEvent.setup();
    const listDrafts = vi.fn(async () => ({
      ok: true as const,
      data: { items: [listItem], nextCursor: null },
    }));
    const getDraft = vi.fn(async () => ({ ok: true as const, data: draftRecord }));
    const createDraft = vi.fn();
    const updateDraft = vi.fn(async () => ({
      ok: true as const,
      data: { ...draftRecord, revision: draftRecord.revision + 1 },
    }));
    installBridges({
      listDrafts,
      getDraft,
      createDraft,
      updateDraft,
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    });
    renderBill();

    await selectBuyer();
    expect(await screen.findByText("D-00009")).toBeTruthy();
    expect(screen.getAllByText("TV19")).toHaveLength(2);
    expect(createDraft).not.toHaveBeenCalled();
    expect(listDrafts).toHaveBeenCalledWith({
      traderId: buyer.id,
      businessDate: workingDate,
      limit: 20,
    });

    await user.click(screen.getByRole("button", { name: "Shift" }));
    await waitFor(() => {
      expect(screen.getByLabelText("Buyer short code")).toBeTruthy();
    });
    expect(updateDraft).toHaveBeenCalledTimes(1);
    const updateInput = updateDraft.mock.calls[0]?.[1] as {
      traderId: string;
      lines: unknown[];
    };
    expect(updateInput.traderId).toBe(buyer.id);
    expect(updateInput.lines).toHaveLength(2);
    expect(createDraft).not.toHaveBeenCalled();
    expect(await screen.findByText("Working bill saved. Select the next buyer.")).toBeTruthy();

    await user.type(screen.getByLabelText("Buyer short code"), "KS");
    await user.keyboard("{Enter}");
    expect(await screen.findByText("D-00009")).toBeTruthy();
    expect(screen.getAllByText("TV19")).toHaveLength(2);
    expect(createDraft).not.toHaveBeenCalled();
    expect(getDraft).toHaveBeenCalledTimes(2);
  });

  it("starts a blank bill when the buyer has no open draft for the working date", async () => {
    const listDrafts = vi.fn(async () => ({
      ok: true as const,
      data: { items: [], nextCursor: null },
    }));
    const getDraft = vi.fn();
    const createDraft = vi.fn();
    installBridges({
      listDrafts,
      getDraft,
      createDraft,
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    });
    renderBill();

    await selectBuyer();
    expect(await screen.findByLabelText("Farmer short code")).toBeTruthy();
    expect(getDraft).not.toHaveBeenCalled();
    expect(createDraft).not.toHaveBeenCalled();
    expect(listDrafts).toHaveBeenCalledWith({
      traderId: buyer.id,
      businessDate: workingDate,
      limit: 20,
    });
  });

  it("loads the existing draft on create conflict and does not overwrite its lines", async () => {
    const user = userEvent.setup();
    let lookups = 0;
    const listDrafts = vi.fn(async () => {
      lookups += 1;
      return {
        ok: true as const,
        data: { items: lookups === 1 ? [] : [listItem], nextCursor: null },
      };
    });
    const getDraft = vi.fn(async () => ({ ok: true as const, data: draftRecord }));
    const createDraft = vi.fn(async () => ({
      ok: false as const,
      code: "CONFLICT",
      message: "This buyer already has an open bill for this working date.",
      conflict: true,
    }));
    const updateDraft = vi.fn();
    installBridges({
      listDrafts,
      getDraft,
      createDraft,
      updateDraft,
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    });
    renderBill();

    await selectBuyer();
    expect(await screen.findByLabelText("Farmer short code")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    expect(
      await screen.findByText("Opened the existing working bill. Its lines were not changed."),
    ).toBeTruthy();
    expect(screen.getAllByText("TV19")).toHaveLength(2);
    expect(createDraft).toHaveBeenCalledTimes(1);
    expect(updateDraft).not.toHaveBeenCalled();
    expect(getDraft).toHaveBeenCalledWith(draftRecord.id);
  });
});
