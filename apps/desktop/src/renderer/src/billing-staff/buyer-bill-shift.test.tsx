import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
      onRegisterEscapeEntry={() => undefined}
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
    expect(screen.getAllByText("Tomato")).toHaveLength(2);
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

  it("reopens a temporary buyer's existing draft across dates on select", async () => {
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
      // Temporary buyers look up without businessDate (any date).
      if (input.businessDate === undefined) {
        return { ok: true as const, data: { items: [tempListItem], nextCursor: null } };
      }
      return { ok: true as const, data: { items: [], nextCursor: null } };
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
    expect(await screen.findByText("Opened the working bill for this buyer.")).toBeTruthy();
    expect(await screen.findByText("D-00019")).toBeTruthy();
    expect(listDrafts).toHaveBeenCalledWith({
      traderId: tempBuyer.id,
      limit: 20,
    });
    expect(getDraft).toHaveBeenCalledWith(tempDraft.id);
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

  it("triggers Shift on standalone keyboard Shift tap (not Shift+key) and loads recent drafts via ArrowLeft/ArrowRight + Enter", async () => {
    const user = userEvent.setup();
    const secondDraftItem = {
      ...listItem,
      id: "sale-draft-2",
      draftReference: "D-00010",
      traderDisplayName: "Nimal",
      lineCount: 1,
      updatedAt: "2026-12-08T09:10:00.000Z",
    };
    const secondDraftRecord = {
      ...draftRecord,
      id: "sale-draft-2",
      draftReference: "D-00010",
    };
    const listDrafts = vi.fn(async (input?: { traderId?: string }) => ({
      ok: true as const,
      data: {
        items: input?.traderId ? [listItem] : [secondDraftItem, listItem],
        nextCursor: null,
      },
    }));
    const getDraft = vi.fn(async (id: string) => ({
      ok: true as const,
      data: id === secondDraftRecord.id ? secondDraftRecord : draftRecord,
    }));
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
    expect(await screen.findByText("D-00009")).toBeTruthy();

    // Shift + K (combo) must NOT trigger Shift.
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "K", shiftKey: true, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift", bubbles: true }));
    expect(screen.queryByLabelText("Buyer short code")).toBeNull();

    // Standalone Shift tap saves current draft and focuses Buyer short code.
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift", bubbles: true }));

    const buyerInput = await screen.findByLabelText("Buyer short code");
    await waitFor(() => {
      expect(document.activeElement).toBe(buyerInput);
    });
    const switcher = await screen.findByTestId("buyer-recent-drafts");
    expect(switcher.textContent).toContain("Open drafts (2)");
    expect(switcher.textContent).not.toContain("D-00010");
    expect(switcher.textContent).not.toContain("D-00009");

    // ArrowDown / ArrowRight move forward (latest down), ArrowUp / ArrowLeft move back up,
    // showing only the single active draft at a time; Enter loads it.
    await user.keyboard("{ArrowDown}");
    expect(switcher.textContent).toContain("1 / 2");
    expect(switcher.textContent).toContain("D-00010");
    expect(switcher.textContent).not.toContain("D-00009");

    await user.keyboard("{ArrowRight}");
    expect(switcher.textContent).toContain("2 / 2");
    expect(switcher.textContent).toContain("D-00009");
    expect(switcher.textContent).not.toContain("D-00010");

    await user.keyboard("{ArrowUp}");
    expect(switcher.textContent).toContain("1 / 2");
    expect(switcher.textContent).toContain("D-00010");
    expect(switcher.textContent).not.toContain("D-00009");

    await user.keyboard("{Enter}");
    expect(await screen.findByText("D-00010")).toBeTruthy();
    expect(getDraft).toHaveBeenCalledWith("sale-draft-2");
  });

  it("defaults Filter date to Today, filters Open drafts and Purchase history by date, and creates new bills on Today", async () => {
    const user = userEvent.setup();
    const pastDate = "2026-12-07";
    const emptyPastDate = "2026-12-06";
    const pastDraftItem = {
      ...listItem,
      id: "sale-draft-past",
      draftReference: "D-00005",
      businessDate: pastDate,
      traderDisplayName: "Kamal",
      lineCount: 1,
    };
    const listDrafts = vi.fn(async (input?: { traderId?: string; businessDate?: string }) => {
      if (input?.businessDate === pastDate) {
        return { ok: true as const, data: { items: [pastDraftItem], nextCursor: null } };
      }
      if (input?.businessDate === emptyPastDate) {
        return { ok: true as const, data: { items: [], nextCursor: null } };
      }
      return { ok: true as const, data: { items: [listItem], nextCursor: null } };
    });
    const listTraderBills = vi.fn(
      async (input?: { traderId?: string; businessDateFrom?: string; businessDateTo?: string }) => {
        if (input?.businessDateFrom === emptyPastDate) {
          return {
            ok: true as const,
            data: {
              items: [
                {
                  id: "tb-past",
                  saleId: "sale-past",
                  traderId: buyer.id,
                  traderDisplayName: buyer.displayName,
                  billNumber: "T-00001",
                  businessDate: emptyPastDate,
                  totalAmountMinor: 500_000,
                  paymentStatus: "paid",
                  finalizedAt: "2026-12-06T09:00:00.000Z",
                },
              ],
              nextCursor: null,
            },
          };
        }
        return { ok: true as const, data: { items: [], nextCursor: null } };
      },
    );
    const createDraft = vi.fn(async (input: { businessDate?: string }) => ({
      ok: true as const,
      data: { ...draftRecord, businessDate: input.businessDate ?? workingDate },
    }));

    installBridges({
      listDrafts,
      getDraft: vi.fn(async () => ({
        ok: true as const,
        data: {
          ...draftRecord,
          id: pastDraftItem.id,
          draftReference: "D-00005",
          businessDate: pastDate,
        },
      })),
      createDraft,
      updateDraft: vi.fn(),
      listTraderBills,
    });
    renderBill();

    // Defaults to Today and fetches Today's open drafts.
    const dateInput = screen.getByLabelText("Filter date") as HTMLInputElement;
    expect(dateInput.value).toBe(workingDate);
    await waitFor(() => {
      expect(listDrafts).toHaveBeenCalledWith({
        limit: 100,
        businessDate: workingDate,
      });
    });

    // Switching to another date filters Open drafts to that date.
    fireEvent.change(dateInput, { target: { value: pastDate } });
    await waitFor(() => {
      expect(listDrafts).toHaveBeenCalledWith({
        limit: 100,
        businessDate: pastDate,
      });
    });
    expect(await screen.findByTestId("buyer-recent-drafts")).toBeTruthy();

    // Switching to a date with no open drafts shows an explicit empty notice.
    fireEvent.change(dateInput, { target: { value: emptyPastDate } });
    expect(await screen.findByText(`No open drafts for ${emptyPastDate}.`)).toBeTruthy();

    // Selecting a buyer on a past date with no draft starts a new bill on Today
    // and filters Purchase history by the selected date.
    await selectBuyer();
    expect(
      await screen.findByText(
        `No open draft for ${buyer.displayName} on ${emptyPastDate}. Started a new bill on Today (${workingDate}).`,
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(listTraderBills).toHaveBeenCalledWith({
        traderId: buyer.id,
        limit: 10,
        businessDateFrom: emptyPastDate,
        businessDateTo: emptyPastDate,
      });
    });
    expect(await screen.findByText(/T-00001/)).toBeTruthy();

    // Clicking Today resets the filter back to Today and reloads Purchase history for Today.
    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(dateInput.value).toBe(workingDate);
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
