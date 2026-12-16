import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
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
  delete (window as { polivoPackageRules?: unknown }).polivoPackageRules;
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

function renderBill(overrides?: { onShiftToSideList?: () => void }): void {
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
      onRegisterEscapeEntry={() => undefined}
      onDraftMutated={() => undefined}
      onRequestClose={() => undefined}
      onShiftToSideList={overrides?.onShiftToSideList}
    />,
  );
}

async function selectBuyer(): Promise<void> {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Buyer short code"), "KS");
  await user.keyboard("{Enter}");
}

function pressBareShift(): void {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift", bubbles: true }));
}

function expectBillIdentityChrome(
  billNumber: string,
  expectedDate: string = workingDate,
): void {
  const identity = screen.getByLabelText("Bill identity");
  expect(within(identity).getByTestId("buyer-bill-number").textContent).toBe(billNumber);
  expect(identity.textContent).toContain(expectedDate);
  expect(screen.queryByTestId("buyer-recent-drafts")).toBeNull();
  expect(screen.queryByLabelText("Filter date")).toBeNull();
  expect(screen.queryByRole("button", { name: "Today" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Find bills and drafts" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Shift" })).toBeNull();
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
    expect(await screen.findByText("Kasun")).toBeTruthy();
    expectBillIdentityChrome("D-00009");
    expect(screen.getAllByText("Tomato")).toHaveLength(2);
    expect(createDraft).not.toHaveBeenCalled();
    expect(listDrafts).toHaveBeenCalledWith({
      traderId: buyer.id,
      businessDate: workingDate,
      limit: 20,
    });

    pressBareShift();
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
    expect(await screen.findByText("Kasun")).toBeTruthy();
    expect(screen.getAllByText("Tomato")).toHaveLength(2);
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
    const listDrafts = vi.fn(async (input?: { traderId?: string }) => {
      if (!input?.traderId) {
        return { ok: true as const, data: { items: [], nextCursor: null } };
      }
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
    expect(await screen.findByText("Opened the existing working bill.")).toBeTruthy();
    expect(screen.getAllByText("Tomato")).toHaveLength(2);
    expect(createDraft).toHaveBeenCalledTimes(1);
    expect(updateDraft).not.toHaveBeenCalled();
    expect(getDraft).toHaveBeenCalledWith(draftRecord.id);
  });

  it("starts a blank today bill when a temporary buyer only has a previous-day draft", async () => {
    const user = userEvent.setup();
    const tempBuyer = {
      ...buyer,
      id: "buyer-gh",
      shortCode: "gh.",
      displayName: "gh.",
      registrationClassification: "temporary" as const,
      normalizedCode: "GH",
    };
    const tempDraft = {
      ...draftRecord,
      id: "sale-gh",
      traderId: tempBuyer.id,
      businessDate: "2026-12-07",
      draftReference: "D-00019",
    };
    const tempListItem = {
      ...listItem,
      id: tempDraft.id,
      traderId: tempBuyer.id,
      traderDisplayName: tempBuyer.displayName,
      businessDate: tempDraft.businessDate,
      draftReference: tempDraft.draftReference,
      lineCount: 2,
    };
    const listDrafts = vi.fn(async (input?: { traderId?: string; businessDate?: string }) => {
      if (!input?.traderId) {
        return { ok: true as const, data: { items: [], nextCursor: null } };
      }
      if (input.businessDate === workingDate) {
        return { ok: true as const, data: { items: [], nextCursor: null } };
      }
      return { ok: true as const, data: { items: [tempListItem], nextCursor: null } };
    });
    const getDraft = vi.fn(async () => ({ ok: true as const, data: tempDraft }));
    const createDraft = vi.fn();
    installBridges({
      listDrafts,
      getDraft,
      createDraft,
      updateDraft: vi.fn(),
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    });
    (window as { polivoBuyers?: unknown }).polivoBuyers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [tempBuyer] } })),
      resolve: vi.fn(async () => ({ ok: true as const, data: tempBuyer })),
      create: vi.fn(),
      createTemporary: vi.fn(),
      get: vi.fn(async () => ({ ok: true as const, data: tempBuyer })),
    };

    renderBill();
    await user.type(await screen.findByLabelText("Buyer short code"), "gh.");
    await user.keyboard("{Enter}");
    expect(await screen.findByLabelText("Farmer short code")).toBeTruthy();
    expect(screen.queryByText("Opened the working bill for this buyer.")).toBeNull();
    expect(screen.queryByText("D-00019")).toBeNull();
    expectBillIdentityChrome("New", workingDate);
    expect(listDrafts).toHaveBeenCalledWith({
      traderId: tempBuyer.id,
      businessDate: workingDate,
      limit: 20,
    });
    expect(getDraft).not.toHaveBeenCalled();
    expect(createDraft).not.toHaveBeenCalled();
  });

  it("on create conflict for a temporary buyer, reopens the draft and updates with the pending line", async () => {
    const user = userEvent.setup();
    const tempBuyer = {
      ...buyer,
      id: "buyer-gh2",
      shortCode: "gh.",
      displayName: "gh.",
      registrationClassification: "temporary" as const,
      normalizedCode: "GH",
    };
    const tempDraft = {
      ...draftRecord,
      id: "sale-gh2",
      traderId: tempBuyer.id,
      draftReference: "D-00019",
      lines: [draftLines[0]!],
    };
    const tempListItem = {
      ...listItem,
      id: tempDraft.id,
      traderId: tempBuyer.id,
      traderDisplayName: tempBuyer.displayName,
      draftReference: tempDraft.draftReference,
      lineCount: 1,
    };
    let lookups = 0;
    const listDrafts = vi.fn(async (input?: { traderId?: string }) => {
      if (!input?.traderId) {
        return { ok: true as const, data: { items: [], nextCursor: null } };
      }
      lookups += 1;
      // First select: no draft yet. After create conflict: draft exists.
      return {
        ok: true as const,
        data: { items: lookups === 1 ? [] : [tempListItem], nextCursor: null },
      };
    });
    const getDraft = vi.fn(async () => ({ ok: true as const, data: tempDraft }));
    const createDraft = vi.fn(async () => ({
      ok: false as const,
      code: "CONFLICT",
      message: "This buyer already has an open bill for this working date.",
      conflict: true,
    }));
    const updateDraft = vi.fn(async (_id: string, input: { lines: unknown[] }) => ({
      ok: true as const,
      data: {
        ...tempDraft,
        revision: tempDraft.revision + 1,
        lines: input.lines,
      },
    }));
    installBridges({
      listDrafts,
      getDraft,
      createDraft,
      updateDraft,
      previewDraft: vi.fn(async () => ({
        ok: false as const,
        code: "SKIP",
        message: "preview skipped",
      })),
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    });
    (window as { polivoBuyers?: unknown }).polivoBuyers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [tempBuyer] } })),
      resolve: vi.fn(async () => ({ ok: true as const, data: tempBuyer })),
      create: vi.fn(),
      createTemporary: vi.fn(),
      get: vi.fn(async () => ({ ok: true as const, data: tempBuyer })),
    };
    (window as { polivoPackageRules?: unknown }).polivoPackageRules = {
      list: vi.fn(async () => ({
        ok: true as const,
        data: {
          items: [
            {
              packageTypeId: packageType.id,
              vegetableId: vegetable.id,
              deductionWeightHundredths: 0,
              rentPerPackageMinor: 0,
              revision: 1,
              isActive: true,
            },
          ],
        },
      })),
    };

    renderBill();
    await user.type(await screen.findByLabelText("Buyer short code"), "gh.");
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(screen.getByLabelText("Farmer short code")).toBeTruthy();
    });

    await user.type(screen.getByLabelText("Farmer short code"), "SU");
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(screen.getByText(/Farmer:/)).toBeTruthy();
    });

    const vegInput = screen.getByLabelText("Vegetable");
    await user.type(vegInput, "TV");
    expect(await screen.findByRole("option", { name: /TV19/ })).toBeTruthy();
    await user.keyboard("{Enter}");

    await waitFor(() => {
      expect(screen.getByLabelText("Gross kg")).toHaveFocus();
    });
    await user.type(screen.getByLabelText("Gross kg"), "10");
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(screen.getByLabelText("Price / kg")).toHaveFocus();
    });
    await user.type(screen.getByLabelText("Price / kg"), "100");
    await user.keyboard("{Enter}");
    await user.clear(screen.getByLabelText("Package qty"));
    await user.type(screen.getByLabelText("Package qty"), "1");
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(screen.getByLabelText("Man rent (-)")).toHaveFocus();
    });
    await user.keyboard("{Enter}");

    await waitFor(() => {
      expect(createDraft).toHaveBeenCalled();
      expect(updateDraft).toHaveBeenCalled();
    });
    expect(
      await screen.findByText("Opened the existing working bill and saved the new line."),
    ).toBeTruthy();
    const updateInput = updateDraft.mock.calls[0]?.[1] as { lines: { lineId?: string }[] };
    expect(updateInput.lines.length).toBe(2);
    expect(getDraft).toHaveBeenCalledWith(tempDraft.id);
  });

  it("calls onShiftToSideList after Shift clears the buyer", async () => {
    const onShiftToSideList = vi.fn();
    installBridges({
      listDrafts: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
      getDraft: vi.fn(),
      createDraft: vi.fn(),
      updateDraft: vi.fn(),
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    });
    renderBill({ onShiftToSideList });

    await selectBuyer();
    expect(await screen.findByText("Kasun")).toBeTruthy();
    expectBillIdentityChrome("New");
    pressBareShift();
    expect(onShiftToSideList).toHaveBeenCalledTimes(1);
    expect(await screen.findByLabelText("Buyer short code")).toBeTruthy();
  });

  it("triggers Shift on standalone keyboard Shift tap (not Shift+key)", async () => {
    const listDrafts = vi.fn(async () => ({
      ok: true as const,
      data: { items: [listItem], nextCursor: null },
    }));
    const getDraft = vi.fn(async () => ({ ok: true as const, data: draftRecord }));
    const updateDraft = vi.fn(async () => ({
      ok: true as const,
      data: { ...draftRecord, revision: draftRecord.revision + 1 },
    }));
    installBridges({
      listDrafts,
      getDraft,
      createDraft: vi.fn(),
      updateDraft,
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    });
    renderBill();

    await selectBuyer();
    expect(await screen.findByText("Kasun")).toBeTruthy();
    expectBillIdentityChrome("D-00009");

    // Shift + K (combo) must NOT trigger Shift.
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "K", shiftKey: true, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift", bubbles: true }));
    expect(screen.queryByLabelText("Buyer short code")).toBeNull();

    // Standalone Shift tap saves current draft and focuses Buyer short code.
    pressBareShift();

    const buyerInput = await screen.findByLabelText("Buyer short code");
    await waitFor(() => {
      expect(document.activeElement).toBe(buyerInput);
    });
    expect(screen.queryByTestId("buyer-recent-drafts")).toBeNull();
    expectBillIdentityChrome("New");
    expect(updateDraft).toHaveBeenCalledTimes(1);
  });

  it("does not show Open drafts chrome in workspace mode after Shift", async () => {
    installBridges({
      listDrafts: vi.fn(async () => ({
        ok: true as const,
        data: { items: [listItem], nextCursor: null },
      })),
      getDraft: vi.fn(async () => ({ ok: true as const, data: draftRecord })),
      createDraft: vi.fn(),
      updateDraft: vi.fn(async () => ({
        ok: true as const,
        data: { ...draftRecord, revision: draftRecord.revision + 1 },
      })),
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    });
    const onShiftToSideList = vi.fn();
    renderBill({ onShiftToSideList });

    await selectBuyer();
    expect(await screen.findByText("Kasun")).toBeTruthy();
    expectBillIdentityChrome("D-00009");
    const farmerInput = await screen.findByLabelText("Farmer short code");
    farmerInput.focus();
    pressBareShift();
    await waitFor(() => {
      expect(onShiftToSideList).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByLabelText("Buyer short code")).toBeTruthy();
    expect(screen.queryByTestId("buyer-recent-drafts")).toBeNull();
    expectBillIdentityChrome("New");
  });

  it("shows bill number with date and scopes Purchase history to working date", async () => {
    const listDrafts = vi.fn(async () => ({
      ok: true as const,
      data: { items: [listItem], nextCursor: null },
    }));
    const listTraderBills = vi.fn(async () => ({
      ok: true as const,
      data: { items: [], nextCursor: null },
    }));

    installBridges({
      listDrafts,
      getDraft: vi.fn(async () => ({ ok: true as const, data: draftRecord })),
      createDraft: vi.fn(),
      updateDraft: vi.fn(),
      listTraderBills,
    });
    renderBill();

    expectBillIdentityChrome("New");
    expect(screen.queryByTestId("buyer-recent-drafts")).toBeNull();

    await selectBuyer();
    expect(await screen.findByText("Kasun")).toBeTruthy();
    expectBillIdentityChrome("D-00009");
    await waitFor(() => {
      expect(listTraderBills).toHaveBeenCalledWith({
        traderId: buyer.id,
        limit: 10,
        businessDateFrom: workingDate,
        businessDateTo: workingDate,
      });
    });
    expect(await screen.findByText(`No buyer bills on ${workingDate}.`)).toBeTruthy();
  });

  it("renders the latest bill line at the top of both Draft and Posted Buyer Bill tables", async () => {
    const getDraft = vi.fn(async () => ({ ok: true as const, data: draftRecord }));
    const getTraderBill = vi.fn(async () => ({
      ok: true as const,
      data: {
        id: "tb-1",
        stallId: "stall-1",
        saleId: "sale-1",
        traderId: buyer.id,
        traderShortCode: buyer.shortCode,
        traderDisplayName: buyer.displayName,
        billNumber: "T-00010",
        businessDate: workingDate,
        status: "finalized",
        correctionStatus: "active",
        paymentStatus: "unpaid",
        totalAmountMinor: 340_000,
        packagingRentMinor: 0,
        manRentMinor: 0,
        totalCommissionMinor: 15_000,
        totalFarmerReceivesMinor: 325_000,
        finalizedAt: "2026-12-08T09:00:00.000Z",
        lines: [
          {
            lineId: "posted-1",
            lineOrder: 1,
            farmerId: farmer.id,
            farmerShortCode: farmer.shortCode,
            farmerDisplayName: farmer.displayName,
            vegetableId: "veg-1",
            vegetableCode: "CA",
            vegetableDisplayName: "Carrot",
            packageTypeId: packageType.id,
            netWeightHundredths: 1000,
            unitPricePerKgMinor: 10_000,
            traderPaysMinor: 100_000,
            commissionAmountMinor: 5_000,
            farmerReceivesBeforeDeductionsMinor: 95_000,
          },
          {
            lineId: "posted-2",
            lineOrder: 2,
            farmerId: farmer.id,
            farmerShortCode: farmer.shortCode,
            farmerDisplayName: farmer.displayName,
            vegetableId: "veg-2",
            vegetableCode: "BE",
            vegetableDisplayName: "Beans",
            packageTypeId: packageType.id,
            netWeightHundredths: 2000,
            unitPricePerKgMinor: 12_000,
            traderPaysMinor: 240_000,
            commissionAmountMinor: 10_000,
            farmerReceivesBeforeDeductionsMinor: 230_000,
          },
        ],
      },
    }));
    installBridges({
      listDrafts: vi.fn(async () => ({
        ok: true as const,
        data: { items: [listItem], nextCursor: null },
      })),
      getDraft,
      getTraderBill,
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    });

    // 1. Draft lines table: line-2 (gross 20 / price 120) must render above line-1 (gross 10 / price 100).
    const { unmount } = render(
      <BuyerBillPopup
        context={{ ...context, draftId: draftRecord.id }}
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
        onRegisterEscapeEntry={() => undefined}
        onDraftMutated={() => undefined}
        onRequestClose={() => undefined}
      />,
    );

    const draftSection = await screen.findByRole("region", { name: "Draft lines" });
    await waitFor(() => {
      expect(within(draftSection).getAllByRole("row")).toHaveLength(3);
    });
    const draftBodyRows = within(draftSection).getAllByRole("row").slice(1);
    expect(within(draftBodyRows[0]!).getByText("Rs.120")).toBeTruthy();
    expect(within(draftBodyRows[1]!).getByText("Rs.100")).toBeTruthy();

    unmount();

    // 2. Posted Buyer Bill table: Beans (lineOrder 2) must render above Carrot (lineOrder 1).
    render(
      <BuyerBillPopup
        context={{ ...context, billId: "tb-1" }}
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
        onRegisterEscapeEntry={() => undefined}
        onDraftMutated={() => undefined}
        onRequestClose={() => undefined}
      />,
    );

    await screen.findByText("T-00010");
    const postedBodyRows = screen.getAllByRole("row").slice(1);
    expect(postedBodyRows).toHaveLength(2);
    expect(within(postedBodyRows[0]!).getByText(/Beans/)).toBeTruthy();
    expect(within(postedBodyRows[1]!).getByText(/Carrot/)).toBeTruthy();
  });
});
