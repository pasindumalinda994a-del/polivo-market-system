import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { BillingStaffDashboardResponse } from "@polivo/contracts";

import { BillingStaffWorkspace } from "./BillingStaffWorkspace";
import { BuyerBillPopup } from "./BuyerBillPopup";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete (window as { polivoBuyers?: unknown }).polivoBuyers;
  delete (window as { polivoFarmers?: unknown }).polivoFarmers;
  delete (window as { polivoVegetables?: unknown }).polivoVegetables;
  delete (window as { polivoPackageTypes?: unknown }).polivoPackageTypes;
  delete (window as { polivoPackageRules?: unknown }).polivoPackageRules;
  delete (window as { polivoSalesBilling?: unknown }).polivoSalesBilling;
});

/** Pin only the wall clock so the header time is deterministic; timers stay real. */
function pinClock(date: Date) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(date);
}

const emptyPage = { items: [], nextCursor: null };

function dashboardFixture(): BillingStaffDashboardResponse {
  return {
    stallId: "stall-1",
    observedAt: "2026-12-02T08:00:00.000Z",
    workingDate: "2026-12-02",
    distinctBuyerBillCount: 1,
    distinctFarmerBillCount: 0,
    buyerReceived: {
      items: [
        {
          billId: "tb-paid",
          partyId: "buyer-ka",
          partyShortCode: "KA",
          billNumber: "T-444444",
          settlementLabel: "fully_paid",
          settledAmountMinor: 10_000_000,
          businessDate: "2026-12-02",
          recordedAt: "2026-12-02T08:00:00.000Z",
        },
      ],
      nextCursor: null,
    },
    buyerRemaining: {
      items: [
        {
          billId: "tb-partial",
          partyId: "buyer-ka",
          partyShortCode: "KA",
          billNumber: "T-444445",
          remainingAmountMinor: 2_000_000,
          settlementLabel: "partially_paid",
          businessDate: "2026-12-02",
        },
      ],
      nextCursor: null,
    },
    buyerOpen: emptyPage,
    farmerPaid: emptyPage,
    farmerRemaining: emptyPage,
    farmerAdvances: emptyPage,
    farmerOpen: emptyPage,
    recentLines: {
      items: [
        {
          saleLineId: "line-unissued",
          saleId: "sale-unissued",
          billId: null,
          billNumber: null,
          draftReference: null,
          buyerId: "buyer-ka",
          buyerShortCode: "KA",
          farmerId: "farmer-fa",
          farmerShortCode: "FA",
          vegetableCode: "CARROT",
          weightHundredths: 1000,
          packageCount: 0,
          pricePerKgMinor: 10_000,
          lineTotalMinor: null,
          businessDate: "2026-12-02",
          rentSupported: false,
        },
      ],
      nextCursor: null,
    },
  };
}

function renderWorkspace(
  loadDashboard: () => Promise<
    { ok: true; data: BillingStaffDashboardResponse } | { ok: false; code: string; message: string }
  >,
  overrides: Partial<{
    stallName: string;
    staffDisplayName: string;
    accessRole: "owner" | "billing_staff";
    onSwitchStaff: () => void;
    onSignOut: () => void;
  }> = {},
) {
  return render(
    <BillingStaffWorkspace
      stallName={overrides.stallName ?? "Test stall"}
      staffDisplayName={overrides.staffDisplayName ?? "Ada Billing"}
      accessRole={overrides.accessRole ?? "billing_staff"}
      capabilities={["bills.create"]}
      connectionState="signed_in"
      canViewSync={false}
      onSwitchStaff={overrides.onSwitchStaff ?? (() => undefined)}
      onSignOut={overrides.onSignOut ?? (() => undefined)}
      renderExistingPanel={() => <p>Existing panel</p>}
      loadDashboard={loadDashboard}
      loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
    />,
  );
}

describe("BillingStaffWorkspace profile chrome", () => {
  it("keeps main menu left, working date center, and profile account details", async () => {
    const user = userEvent.setup();
    const onSwitchStaff = vi.fn();
    const onSignOut = vi.fn();
    renderWorkspace(
      async () => ({
        ok: false,
        code: "UNAVAILABLE",
        message: "skip",
      }),
      {
        accessRole: "owner",
        stallName: "Test stall",
        staffDisplayName: "Owner One",
        onSwitchStaff,
        onSignOut,
      },
    );

    const workspace = await screen.findByLabelText("Owner workspace");
    const header = workspace.querySelector("header");
    expect(header).not.toBeNull();
    const mainMenu = screen.getByRole("navigation", { name: "Owner main menu" });
    const workingDate = screen.getByRole("group", { name: "Working date filter" });
    const accountTrigger = screen.getByRole("button", { name: "Account menu" });
    expect(header).toContainElement(mainMenu);
    expect(header).toContainElement(workingDate);
    expect(header).toContainElement(accountTrigger);
    expect(within(workingDate).getByText("Working date")).toBeInTheDocument();
    expect(within(workingDate).getByText("pending")).toBeInTheDocument();
    expect(
      mainMenu.compareDocumentPosition(workingDate) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      workingDate.compareDocumentPosition(accountTrigger) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByText(/Polivo/i)).not.toBeInTheDocument();
    // Stall name and role sit on the profile trigger; staff name stays inside the menu.
    expect(within(accountTrigger).getByText("Test stall")).toBeInTheDocument();
    expect(within(accountTrigger).getByText("Owner")).toBeInTheDocument();
    expect(screen.queryByText("Owner One")).not.toBeInTheDocument();

    await user.click(accountTrigger);
    const menu = await screen.findByRole("menu");
    expect(within(menu).queryByText("Test stall")).not.toBeInTheDocument();
    expect(within(menu).getByText("Owner One")).toBeInTheDocument();
    expect(within(menu).getByText("Owner")).toBeInTheDocument();
    expect(screen.queryByText("Billing Staff")).not.toBeInTheDocument();

    await user.click(screen.getByRole("menuitem", { name: "Switch staff" }));
    expect(onSwitchStaff).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it("shows working date with the local 24-hour time and keeps the stall name only on the profile trigger", async () => {
    pinClock(new Date(2026, 11, 5, 9, 7, 0));
    const data = { ...dashboardFixture(), workingDate: "2026-12-05" };
    renderWorkspace(async () => ({ ok: true, data }), { stallName: "Test stall" });
    const workingDate = await screen.findByRole("group", { name: "Working date filter" });
    const dateInput = (await within(workingDate).findByLabelText(
      "Working date",
    )) as HTMLInputElement;
    expect(dateInput.value).toBe("2026-12-05");
    expect(within(workingDate).getByText("09:07").tagName).toBe("TIME");
    expect(screen.queryByText(/Test stall ·/)).not.toBeInTheDocument();
    const trigger = screen.getByRole("button", { name: "Account menu" });
    expect(screen.getAllByText("Test stall")).toHaveLength(1);
    expect(within(trigger).getByText("Test stall")).toBeInTheDocument();
  });

  it("filters dashboard by Today, stepped past dates, and All dates while keeping F10 New bill on Today", async () => {
    const user = userEvent.setup();
    const capturedContexts: Array<string | null> = [];
    const loadDashboard = vi.fn(async () => ({
      ok: true as const,
      data: { ...dashboardFixture(), workingDate: "2026-12-05" },
    }));

    render(
      <BillingStaffWorkspace
        stallName="Test stall"
        staffDisplayName="Ada Billing"
        accessRole="billing_staff"
        capabilities={["bills.create"]}
        connectionState="signed_in"
        canViewSync={false}
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
        renderExistingPanel={(_type, ctx) => {
          capturedContexts.push(ctx.workingDate);
          return <p>Popup workingDate: {ctx.workingDate}</p>;
        }}
        loadDashboard={loadDashboard}
        loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
      />,
    );

    const dateInput = (await screen.findByLabelText("Working date")) as HTMLInputElement;
    expect(dateInput.value).toBe("2026-12-05");
    expect(loadDashboard).toHaveBeenLastCalledWith(
      expect.objectContaining({ businessDate: "today" }),
    );
    expect(screen.getByRole("button", { name: "Next working date" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Previous working date" }));
    expect(dateInput.value).toBe("2026-12-04");
    expect(loadDashboard).toHaveBeenLastCalledWith(
      expect.objectContaining({ businessDate: "2026-12-04" }),
    );
    expect(screen.getByRole("button", { name: "Next working date" })).not.toBeDisabled();
    expect(screen.getByRole("button", { name: "Today" })).toBeInTheDocument();

    // Opening F10 New bill while viewing a past date keeps context.workingDate anchored to Today.
    await user.click(screen.getByRole("button", { name: /F10.*New bill/i }));
    expect(await screen.findByText("Popup workingDate: 2026-12-05")).toBeInTheDocument();
    expect(capturedContexts[capturedContexts.length - 1]).toBe("2026-12-05");
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "All" }));
    expect(loadDashboard).toHaveBeenLastCalledWith(
      expect.objectContaining({ businessDate: undefined }),
    );
    expect(
      within(screen.getByRole("group", { name: "Working date filter" })).getByText("All dates"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(loadDashboard).toHaveBeenLastCalledWith(
      expect.objectContaining({ businessDate: "today" }),
    );
    expect(((await screen.findByLabelText("Working date")) as HTMLInputElement).value).toBe(
      "2026-12-05",
    );
  });
});

describe("BillingStaffWorkspace", () => {
  it("toggles billing dark theme, persists preference, and resets on unmount", async () => {
    window.localStorage.removeItem("polivo.billing.theme");
    const user = userEvent.setup();
    const { unmount } = renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    await screen.findAllByText("T-444445");

    const toggle = screen.getByRole("button", { name: "Switch to dark theme" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.dataset.theme).toBeUndefined();

    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem("polivo.billing.theme")).toBe("dark");
    expect(screen.getByRole("button", { name: "Switch to light theme" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    unmount();
    expect(document.documentElement.dataset.theme).toBeUndefined();
    window.localStorage.removeItem("polivo.billing.theme");
  });

  it("opens an unissued farmer row with that farmer, label, and date", async () => {
    const user = userEvent.setup();
    const data = dashboardFixture();
    data.farmerOpen = {
      items: [
        {
          recordKind: "unissued_entitlement",
          recordId: "line-gh-1",
          partyId: "farmer-gh",
          partyShortCode: "gh",
          billNumber: null,
          draftReference: "Unissued · 6 lines",
          amountMinor: null,
          settlementLabel: "unissued_entitlement",
          businessDate: "2026-12-16",
          recordedAt: "2026-12-16T08:00:00.000Z",
        },
      ],
      nextCursor: null,
    };
    render(
      <BillingStaffWorkspace
        stallName="Test stall"
        staffDisplayName="Ada Billing"
        accessRole="billing_staff"
        capabilities={["bills.create"]}
        connectionState="signed_in"
        canViewSync={false}
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
        loadDashboard={async () => ({ ok: true, data })}
        loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
        renderExistingPanel={(_popupType, context) => (
          <p>
            {context.partyId}|{context.partyShortCode}|{context.draftReference}|
            {context.workingDate}|{context.saleLineId}|{String(context.billId)}
          </p>
        )}
      />,
    );

    const farmerPane = await screen.findByLabelText("Farmer bills");
    await user.click(within(farmerPane).getByRole("button", { name: /gh/ }));

    expect(await screen.findByRole("tab", { name: "gh · Unissued · 6 lines" })).toBeInTheDocument();
    expect(
      screen.getByText("farmer-gh|gh|Unissued · 6 lines|2026-12-16|line-gh-1|null"),
    ).toBeInTheDocument();
  });

  it("exposes buyer and farmer list tabs with open, remaining, then settled tones", async () => {
    const user = userEvent.setup();
    renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    await screen.findAllByText("T-444445");

    const buyerPane = screen.getByLabelText("Buyer bills");
    const farmerPane = screen.getByLabelText("Farmer bills");
    expect(buyerPane.className).toContain("w-[13.5rem]");
    expect(buyerPane.className).toContain("min-[1920px]:w-[20rem]");
    expect(farmerPane.className).toContain("w-[13.5rem]");
    expect(farmerPane.className).toContain("min-[1920px]:w-[20rem]");
    const draftTab = within(buyerPane).getByRole("tab", { name: "Draft" });
    const unpaidTab = within(farmerPane).getByRole("tab", { name: "Unpaid" });
    expect(draftTab).toBeInTheDocument();
    expect(within(buyerPane).getByRole("tab", { name: "Credit" })).toBeInTheDocument();
    expect(within(buyerPane).getByRole("tab", { name: "Complete" })).toBeInTheDocument();
    expect(unpaidTab).toBeInTheDocument();
    expect(within(farmerPane).getByRole("tab", { name: "Advance" })).toBeInTheDocument();
    expect(within(farmerPane).getByRole("tab", { name: "Paid" })).toBeInTheDocument();
    expect(draftTab).toHaveAttribute("data-state", "active");
    expect(unpaidTab).toHaveAttribute("data-state", "active");
    expect(draftTab.className).toContain("data-[state=active]:bg-state-warning-bg");
    expect(unpaidTab.className).toContain("data-[state=active]:bg-state-warning-bg");

    const draftsHeading = within(buyerPane).getByRole("heading", { name: "Working bills" });
    expect(draftsHeading.closest("section")).toHaveAttribute("data-side", "buyer");
    expect(draftsHeading.closest("section")).toHaveAttribute("data-tone", "open");

    await user.click(within(buyerPane).getByRole("tab", { name: "Complete" }));
    const receivedHeading = within(buyerPane).getByRole("heading", { name: "Completed" });
    expect(receivedHeading.closest("section")).toHaveAttribute("data-tone", "settled");

    await user.click(within(farmerPane).getByRole("tab", { name: "Unpaid" }));
    const unpaidHeading = within(farmerPane).getByRole("heading", { name: "Unpaid" });
    expect(unpaidHeading.closest("section")).toHaveAttribute("data-side", "farmer");
    expect(unpaidHeading.closest("section")).toHaveAttribute("data-tone", "open");

    await user.click(within(farmerPane).getByRole("tab", { name: "Paid" }));
    expect(
      within(farmerPane).getByRole("heading", { name: "Paid" }).closest("section"),
    ).toHaveAttribute("data-tone", "settled");
  });

  it("keeps a half-paid buyer bill on Credit only and opens it in the workspace pane", async () => {
    const user = userEvent.setup();
    renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    expect(await screen.findAllByText("T-444445")).toHaveLength(1);
    expect(screen.queryByText("T-444444")).toBeInTheDocument();
    const paidCard = document.getElementById("billing-staff-row-tb-paid-paid");
    const remainingCard = document.getElementById("billing-staff-row-tb-partial-remaining");
    expect(document.getElementById("billing-staff-row-tb-partial-paid")).toBeNull();
    expect(paidCard?.textContent).toBe("KA T-444444");
    expect(remainingCard?.textContent).toBe("KA T-444445");
    expect(paidCard?.className).toMatch(/rounded-lg/);
    expect(paidCard?.querySelector(".font-mono")?.textContent).toBe("T-444444");
    expect(paidCard?.textContent).not.toMatch(/Partially Paid|Rs\./);
    expect(remainingCard?.textContent).not.toMatch(/Partially Paid|Rs\.|Remaining/);
    await user.click(remainingCard!);
    expect(await screen.findByText("Existing panel")).toBeInTheDocument();
    expect(screen.getByTestId("billing-workspace-pane")).toContainElement(
      screen.getByText("Existing panel"),
    );
    expect(screen.queryByRole("region", { name: "Recent bills" })).not.toBeInTheDocument();
  });

  it("opens an unapplied farmer advance with that payment", async () => {
    const user = userEvent.setup();
    const data = dashboardFixture();
    data.farmerAdvances = {
      items: [
        {
          paymentId: "pay-advance",
          partyId: "farmer-fa",
          partyShortCode: "FA",
          referenceNumber: "P-ADV",
          unappliedAmountMinor: 500_000,
          businessDate: "2026-12-02",
        },
      ],
      nextCursor: null,
    };
    render(
      <BillingStaffWorkspace
        stallName="Test stall"
        staffDisplayName="Ada Billing"
        accessRole="billing_staff"
        capabilities={["bills.create"]}
        connectionState="signed_in"
        canViewSync={false}
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
        loadDashboard={async () => ({ ok: true, data })}
        loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
        renderExistingPanel={(_popupType, context) => (
          <p>
            {context.partyId}|{context.partyShortCode}|{String(context.billId)}|
            {String(context.paymentId)}|{context.workingDate}
          </p>
        )}
      />,
    );

    const farmerPane = await screen.findByLabelText("Farmer bills");
    await user.click(within(farmerPane).getByRole("tab", { name: "Advance" }));
    expect(within(farmerPane).getByRole("heading", { name: "Advances" })).toBeInTheDocument();
    const advanceRow = document.getElementById("billing-staff-row-pay-advance-advance");
    expect(advanceRow?.textContent).toBe("FA P-ADV");
    expect(advanceRow?.textContent).not.toMatch(/Rs\./);
    await user.click(advanceRow!);
    expect(await screen.findByText("farmer-fa|FA|null|pay-advance|2026-12-02")).toBeInTheDocument();
  });

  it("keeps F-keys in the top main menu and report shortcuts at the bottom", async () => {
    renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    await screen.findAllByText("T-444445");
    const mainMenu = screen.getByRole("navigation", { name: "Billing Staff main menu" });
    const reports = screen.getByRole("navigation", { name: "Billing Staff reports" });
    expect(mainMenu).toContainElement(
      document.getElementById("billing-staff-nav-buyer_bill") as HTMLElement,
    );
    expect(mainMenu).toContainElement(
      document.getElementById("billing-staff-nav-returns") as HTMLElement,
    );
    expect(mainMenu).not.toContainElement(
      document.getElementById("billing-staff-nav-reports") as HTMLElement,
    );
    expect(reports).toContainElement(
      document.getElementById("billing-staff-nav-reports") as HTMLElement,
    );
    expect(reports).toContainElement(
      document.getElementById("billing-staff-report-daily-sales") as HTMLElement,
    );
  });

  it("shows an empty billing workspace until a bill tab is opened", async () => {
    renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    await screen.findAllByText("T-444445");
    expect(screen.getByTestId("billing-workspace-pane")).toHaveTextContent(/F10/);
    expect(screen.queryByRole("region", { name: "Recent bills" })).not.toBeInTheDocument();
  });

  it("shows the D- draft reference on open draft rows instead of the sale id", async () => {
    const data = dashboardFixture();
    data.buyerOpen = {
      items: [
        {
          recordKind: "draft",
          recordId: "3f9c1a2e-0000-4000-8000-000000000000",
          partyId: "buyer-ka",
          partyShortCode: "KA",
          billNumber: null,
          draftReference: "D-00012",
          amountMinor: null,
          settlementLabel: "draft",
          businessDate: "2026-12-02",
          recordedAt: "2026-12-02T08:00:00.000Z",
        },
      ],
      nextCursor: null,
    };
    renderWorkspace(async () => ({ ok: true, data }));
    await screen.findAllByText("T-444445");
    const draftRow = document.getElementById(
      "billing-staff-row-3f9c1a2e-0000-4000-8000-000000000000",
    );
    expect(draftRow?.textContent).toBe("KA D-00012");
    expect(screen.queryByText(/3f9c1a2e/)).not.toBeInTheDocument();
  });

  it("Open bills tab titles include the buyer short code from the side list", async () => {
    const user = userEvent.setup();
    const data = dashboardFixture();
    data.buyerOpen = {
      items: [
        {
          recordKind: "draft",
          recordId: "draft-tab-code-1",
          partyId: "buyer-ka",
          partyShortCode: "KA",
          billNumber: null,
          draftReference: "D-00012",
          amountMinor: null,
          settlementLabel: "draft",
          businessDate: "2026-12-02",
          recordedAt: "2026-12-02T08:00:00.000Z",
        },
      ],
      nextCursor: null,
    };
    renderWorkspace(async () => ({ ok: true, data }));
    await screen.findByText("D-00012");
    await user.click(document.getElementById("billing-staff-row-draft-tab-code-1") as HTMLElement);
    expect(await screen.findByText("Existing panel")).toBeInTheDocument();
    expect(
      within(screen.getByRole("tablist", { name: "Open bills" })).getByRole("tab", {
        name: "KA · D-00012",
      }),
    ).toBeInTheDocument();
  });

  it("keeps middle bill focus home: ArrowLeft/Right cycle side-pane tabs only, not buyer/workspace/farmer", async () => {
    const user = userEvent.setup();
    const data = dashboardFixture();
    data.buyerOpen = {
      items: [
        {
          recordKind: "draft",
          recordId: "draft-nav-1",
          partyId: "buyer-ka",
          partyShortCode: "KA",
          billNumber: null,
          draftReference: "D-00012",
          amountMinor: null,
          settlementLabel: "draft",
          businessDate: "2026-12-02",
          recordedAt: "2026-12-02T08:00:00.000Z",
        },
      ],
      nextCursor: null,
    };
    data.farmerOpen = {
      items: [
        {
          recordKind: "unpaid_bill",
          recordId: "fb-nav-1",
          partyId: "farmer-fa",
          partyShortCode: "FA",
          billNumber: "F-100001",
          draftReference: null,
          amountMinor: 190_000,
          settlementLabel: "unpaid",
          businessDate: "2026-12-02",
          recordedAt: "2026-12-02T08:00:00.000Z",
        },
      ],
      nextCursor: null,
    };
    renderWorkspace(async () => ({ ok: true, data }));
    await screen.findByText("D-00012");

    const buyerPane = screen.getByLabelText("Buyer bills");
    const farmerPane = screen.getByLabelText("Farmer bills");
    const workspacePane = screen.getByTestId("billing-workspace-pane");

    expect(workspacePane).toHaveAttribute("data-focused", "true");
    expect(buyerPane).toHaveAttribute("data-focused", "false");

    await user.keyboard("{ArrowRight}");
    expect(workspacePane).toHaveAttribute("data-focused", "true");
    expect(buyerPane).toHaveAttribute("data-focused", "false");
    expect(farmerPane).toHaveAttribute("data-focused", "false");

    await user.click(buyerPane);
    expect(buyerPane).toHaveAttribute("data-focused", "true");
    expect(within(buyerPane).getByRole("tab", { name: "Draft" })).toHaveAttribute(
      "data-state",
      "active",
    );

    await user.keyboard("{ArrowRight}");
    expect(buyerPane).toHaveAttribute("data-focused", "true");
    expect(within(buyerPane).getByRole("tab", { name: "Credit" })).toHaveAttribute(
      "data-state",
      "active",
    );

    await user.keyboard("{ArrowRight}");
    expect(within(buyerPane).getByRole("tab", { name: "Complete" })).toHaveAttribute(
      "data-state",
      "active",
    );

    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(within(buyerPane).getByRole("tab", { name: "Draft" })).toHaveAttribute(
      "data-state",
      "active",
    );

    await user.click(farmerPane);
    expect(farmerPane).toHaveAttribute("data-focused", "true");
    await user.keyboard("{ArrowRight}");
    expect(within(farmerPane).getByRole("tab", { name: "Advance" })).toHaveAttribute(
      "data-state",
      "active",
    );
    await user.keyboard("{ArrowLeft}");
    expect(within(farmerPane).getByRole("tab", { name: "Unpaid" })).toHaveAttribute(
      "data-state",
      "active",
    );
  });

  it("Shift from Buyer Bill hands focus to the left Buyer Drafts list", async () => {
    const user = userEvent.setup();
    const buyer = {
      id: "buyer-ka",
      stallId: "stall-1",
      shortCode: "KA",
      displayName: "Kamal",
      phone: null,
      address: null,
      notes: null,
      isActive: true,
      revision: 1,
      registrationClassification: "permanent" as const,
      createdAt: "2026-12-02T08:00:00.000Z",
      updatedAt: "2026-12-02T08:00:00.000Z",
    };
    const data = dashboardFixture();
    data.buyerOpen = {
      items: [
        {
          recordKind: "draft",
          recordId: "draft-shift-1",
          partyId: "buyer-ka",
          partyShortCode: "KA",
          billNumber: null,
          draftReference: "D-00012",
          amountMinor: null,
          settlementLabel: "draft",
          businessDate: "2026-12-02",
          recordedAt: "2026-12-02T08:00:00.000Z",
        },
      ],
      nextCursor: null,
    };
    (window as { polivoBuyers?: unknown }).polivoBuyers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [buyer] } })),
      resolve: vi.fn(async () => ({ ok: true as const, data: buyer })),
      create: vi.fn(),
      createTemporary: vi.fn(),
      get: vi.fn(async () => ({ ok: true as const, data: buyer })),
      list: vi.fn(async () => ({ ok: true as const, data: { items: [buyer], nextCursor: null } })),
    };
    (window as { polivoFarmers?: unknown }).polivoFarmers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
      resolve: vi.fn(),
      create: vi.fn(),
      createTemporary: vi.fn(),
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
    };
    (window as { polivoVegetables?: unknown }).polivoVegetables = {
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      get: vi.fn(),
    };
    (window as { polivoPackageTypes?: unknown }).polivoPackageTypes = {
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
    };
    (window as { polivoPackageRules?: unknown }).polivoPackageRules = {
      listForVegetable: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
    };
    (window as { polivoSalesBilling?: unknown }).polivoSalesBilling = {
      listDrafts: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      getDraft: vi.fn(),
      createDraft: vi.fn(),
      updateDraft: vi.fn(),
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    };

    render(
      <BillingStaffWorkspace
        stallName="Test stall"
        staffDisplayName="Ada Billing"
        accessRole="billing_staff"
        capabilities={["bills.create", "bills.edit_draft"]}
        connectionState="signed_in"
        canViewSync={false}
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
        loadDashboard={async () => ({ ok: true, data })}
        loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
        renderExistingPanel={(_popupType, context, helpers) => (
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
            packageRulesEpoch={helpers.packageRulesEpoch}
            onUnsavedChange={helpers.onUnsavedChange}
            onRegisterSaveClose={helpers.onRegisterSaveClose}
            onRegisterEscapeEntry={helpers.onRegisterEscapeEntry}
            onRegisterEntryFocus={helpers.onRegisterEntryFocus}
            onDraftMutated={helpers.onDraftMutated}
            onRequestClose={helpers.onRequestClose}
            onShiftToSideList={() => helpers.onShiftToSideList("buyer")}
            onBillTabMetaChange={helpers.onBillTabMetaChange}
          />
        )}
      />,
    );

    await screen.findByText("D-00012");
    await user.click(document.getElementById("billing-staff-nav-buyer_bill") as HTMLElement);
    expect(
      within(screen.getByRole("tablist", { name: "Open bills" })).getByRole("tab", {
        name: /New buyer bill/i,
      }),
    ).toBeInTheDocument();
    const buyerInput = await screen.findByLabelText("Buyer short code");
    await user.type(buyerInput, "KA");
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Kamal")).toBeInTheDocument();
    await waitFor(() => {
      expect(
        within(screen.getByRole("tablist", { name: "Open bills" })).getByRole("tab", {
          name: /^KA/,
        }),
      ).toBeInTheDocument();
    });

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift", bubbles: true }));

    const buyerPane = screen.getByLabelText("Buyer bills");
    const draftRow = document.getElementById("billing-staff-row-draft-shift-1") as HTMLElement;
    await waitFor(() => {
      expect(buyerPane).toHaveAttribute("data-focused", "true");
      expect(document.activeElement).toBe(draftRow);
    });
    expect(within(buyerPane).getByRole("tab", { name: "Draft" })).toHaveAttribute(
      "data-state",
      "active",
    );
    expect(screen.getByTestId("billing-workspace-pane")).toHaveAttribute("data-focused", "false");
  });

  it("ArrowUp/Down moves through Buyer Drafts rows after Shift and Enter opens the selected bill", async () => {
    const user = userEvent.setup();
    const buyer = {
      id: "buyer-ka",
      stallId: "stall-1",
      shortCode: "KA",
      displayName: "Kamal",
      phone: null,
      address: null,
      notes: null,
      isActive: true,
      revision: 1,
      registrationClassification: "permanent" as const,
      createdAt: "2026-12-02T08:00:00.000Z",
      updatedAt: "2026-12-02T08:00:00.000Z",
    };
    const draftA = {
      id: "draft-a",
      stallId: "stall-1",
      draftReference: "D-00012",
      traderId: "buyer-ka",
      traderShortCode: "KA",
      traderDisplayName: "Kamal",
      businessDate: "2026-12-02",
      revision: 1,
      lineCount: 1,
      totalSaleAmountMinor: 1000,
      createdAt: "2026-12-02T08:00:00.000Z",
      updatedAt: "2026-12-02T08:00:00.000Z",
      lines: [],
    };
    const draftB = {
      ...draftA,
      id: "draft-b",
      draftReference: "D-00013",
      updatedAt: "2026-12-02T08:01:00.000Z",
    };
    const data = dashboardFixture();
    data.buyerOpen = {
      items: [
        {
          recordKind: "draft",
          recordId: "draft-a",
          partyId: "buyer-ka",
          partyShortCode: "KA",
          billNumber: null,
          draftReference: "D-00012",
          amountMinor: null,
          settlementLabel: "draft",
          businessDate: "2026-12-02",
          recordedAt: "2026-12-02T08:00:00.000Z",
        },
        {
          recordKind: "draft",
          recordId: "draft-b",
          partyId: "buyer-ka",
          partyShortCode: "KA",
          billNumber: null,
          draftReference: "D-00013",
          amountMinor: null,
          settlementLabel: "draft",
          businessDate: "2026-12-02",
          recordedAt: "2026-12-02T08:01:00.000Z",
        },
      ],
      nextCursor: null,
    };
    (window as { polivoBuyers?: unknown }).polivoBuyers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [buyer] } })),
      resolve: vi.fn(async () => ({ ok: true as const, data: buyer })),
      create: vi.fn(),
      createTemporary: vi.fn(),
      get: vi.fn(async () => ({ ok: true as const, data: buyer })),
      list: vi.fn(async () => ({ ok: true as const, data: { items: [buyer], nextCursor: null } })),
    };
    (window as { polivoFarmers?: unknown }).polivoFarmers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
      resolve: vi.fn(),
      create: vi.fn(),
      createTemporary: vi.fn(),
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
    };
    (window as { polivoVegetables?: unknown }).polivoVegetables = {
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      get: vi.fn(),
    };
    (window as { polivoPackageTypes?: unknown }).polivoPackageTypes = {
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
    };
    (window as { polivoPackageRules?: unknown }).polivoPackageRules = {
      listForVegetable: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
    };
    (window as { polivoSalesBilling?: unknown }).polivoSalesBilling = {
      listDrafts: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      getDraft: vi.fn(async (id: string) => ({
        ok: true as const,
        data: id === "draft-b" ? draftB : draftA,
      })),
      createDraft: vi.fn(),
      updateDraft: vi.fn(),
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    };

    render(
      <BillingStaffWorkspace
        stallName="Test stall"
        staffDisplayName="Ada Billing"
        accessRole="billing_staff"
        capabilities={["bills.create", "bills.edit_draft"]}
        connectionState="signed_in"
        canViewSync={false}
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
        loadDashboard={async () => ({ ok: true, data })}
        loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
        renderExistingPanel={(_popupType, context, helpers) => (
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
            packageRulesEpoch={helpers.packageRulesEpoch}
            onUnsavedChange={helpers.onUnsavedChange}
            onRegisterSaveClose={helpers.onRegisterSaveClose}
            onRegisterEscapeEntry={helpers.onRegisterEscapeEntry}
            onDraftMutated={helpers.onDraftMutated}
            onRequestClose={helpers.onRequestClose}
            onShiftToSideList={() => helpers.onShiftToSideList("buyer")}
            onBillTabMetaChange={helpers.onBillTabMetaChange}
            onRegisterEntryFocus={helpers.onRegisterEntryFocus}
          />
        )}
      />,
    );

    await screen.findByText("D-00013");
    await user.click(document.getElementById("billing-staff-nav-buyer_bill") as HTMLElement);
    const buyerInput = await screen.findByLabelText("Buyer short code");
    await user.type(buyerInput, "KA");
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Kamal")).toBeInTheDocument();

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift", bubbles: true }));

    const firstRow = document.getElementById("billing-staff-row-draft-a") as HTMLElement;
    const secondRow = document.getElementById("billing-staff-row-draft-b") as HTMLElement;
    await waitFor(() => {
      expect(screen.getByLabelText("Buyer bills")).toHaveAttribute("data-focused", "true");
      expect(document.activeElement).toBe(firstRow);
    });
    expect(firstRow).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{ArrowDown}");
    await waitFor(() => {
      expect(secondRow).toHaveAttribute("aria-selected", "true");
      expect(document.activeElement).toBe(secondRow);
    });

    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(screen.getByTestId("billing-workspace-pane")).toHaveAttribute("data-focused", "true");
    });
    expect(await screen.findByRole("tab", { name: /D-00013/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("does not present a failed fetch as an empty or no-match list", async () => {
    renderWorkspace(async () => ({ ok: false, code: "UNAVAILABLE", message: "Host down" }));
    expect((await screen.findAllByText("Could not load records")).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/not an empty list/i).length).toBeGreaterThan(0);
    expect(screen.queryByText("No matching bills found")).not.toBeInTheDocument();
    expect(screen.queryByText("Nothing to show")).not.toBeInTheDocument();
  });

  it("keeps the last dashboard rows and shows the refresh failure when a later refresh fails", async () => {
    const user = userEvent.setup();
    let failRefresh = false;
    renderWorkspace(async () => {
      if (failRefresh) {
        return {
          ok: false,
          code: "SERVICE_UNAVAILABLE",
          message:
            "Dashboard projection did not match the contract at recentLines.items.0.draftReference.",
        };
      }
      return { ok: true, data: dashboardFixture() };
    });

    expect((await screen.findAllByText("T-444445")).length).toBeGreaterThan(0);
    failRefresh = true;
    await user.click(screen.getByRole("button", { name: "All" }));

    expect(await screen.findByText("Stale data")).toBeInTheDocument();
    expect(
      screen.getByText(
        /These amounts are no longer confirmed\. Refresh before relying on them\. Dashboard projection did not match the contract at recentLines\.items\.0\.draftReference\./,
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText("T-444445").length).toBeGreaterThan(0);
    expect(screen.queryByText("Could not load records")).not.toBeInTheDocument();

    failRefresh = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(screen.queryByText("Stale data")).not.toBeInTheDocument();
    });
    expect(screen.getAllByText("T-444445").length).toBeGreaterThan(0);
  });

  it("opens F10 as a workspace tab and still allows overlay F-keys", async () => {
    const view = renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    await screen.findAllByText("T-444445");
    const openEvent = new KeyboardEvent("keydown", { key: "F10", bubbles: true, cancelable: true });
    window.dispatchEvent(openEvent);
    expect(openEvent.defaultPrevented).toBe(true);
    expect(await screen.findByText("Existing panel")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /New buyer bill/i })).toBeInTheDocument();
    const second = new KeyboardEvent("keydown", { key: "F8", bubbles: true, cancelable: true });
    window.dispatchEvent(second);
    expect(await screen.findByRole("heading", { name: "History" })).toBeInTheDocument();
    expect(screen.getByTestId("billing-staff-popup-frame")).toBeInTheDocument();
    view.unmount();
    const after = new KeyboardEvent("keydown", { key: "F10", bubbles: true, cancelable: true });
    window.dispatchEvent(after);
    expect(after.defaultPrevented).toBe(false);
  });

  it("opens overlay popups in one fixed-height frame whose body is a flex column", async () => {
    renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    await screen.findAllByText("T-444445");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F8", bubbles: true }));
    await screen.findByRole("heading", { name: "History" });
    const frame = screen.getByTestId("billing-staff-popup-frame");
    expect(frame.className).toContain("h-[calc(100vh-3rem)]");
    expect(frame.className).toContain("max-h-[52rem]");
    expect(frame.className).not.toContain("max-h-[85vh]");
    const body = screen.getByText("Existing panel").parentElement as HTMLElement;
    expect(body.className).toContain("flex-col");
    expect(body.className).toContain("min-h-0");
  });

  it("opens a second buyer bill tab on repeated F10", async () => {
    renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    await screen.findAllByText("T-444445");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));
    await screen.findByText("Existing panel");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));
    await waitFor(() => {
      expect(
        within(screen.getByRole("tablist", { name: "Open bills" })).getAllByRole("tab"),
      ).toHaveLength(2);
    });
  });

  it("ArrowLeft/Right cycle middle Open bills tabs when the workspace section is focused", async () => {
    const user = userEvent.setup();
    renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    await screen.findAllByText("T-444445");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));
    await screen.findByText("Existing panel");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));
    const openBills = await screen.findByRole("tablist", { name: "Open bills" });
    await waitFor(() => {
      expect(within(openBills).getAllByRole("tab")).toHaveLength(2);
    });

    const workspacePane = screen.getByTestId("billing-workspace-pane");
    await user.click(workspacePane);
    expect(workspacePane).toHaveAttribute("data-focused", "true");

    const tabs = within(openBills).getAllByRole("tab");
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{ArrowLeft}");
    await waitFor(() => {
      expect(tabs[0]).toHaveAttribute("aria-selected", "true");
      expect(tabs[1]).toHaveAttribute("aria-selected", "false");
    });

    await user.keyboard("{ArrowRight}");
    await waitFor(() => {
      expect(tabs[1]).toHaveAttribute("aria-selected", "true");
      expect(tabs[0]).toHaveAttribute("aria-selected", "false");
    });
  });

  it("focusin syncs focusedSection so ←/→ follow the pane under focus", async () => {
    const user = userEvent.setup();
    const data = dashboardFixture();
    data.buyerOpen = {
      items: [
        {
          recordKind: "draft",
          recordId: "draft-focusin-1",
          partyId: "buyer-ka",
          partyShortCode: "KA",
          billNumber: null,
          draftReference: "D-00012",
          amountMinor: null,
          settlementLabel: "draft",
          businessDate: "2026-12-02",
          recordedAt: "2026-12-02T08:00:00.000Z",
        },
      ],
      nextCursor: null,
    };
    renderWorkspace(async () => ({ ok: true, data }));
    await screen.findByText("D-00012");

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));
    await screen.findByText("Existing panel");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));
    const openBills = await screen.findByRole("tablist", { name: "Open bills" });
    await waitFor(() => {
      expect(within(openBills).getAllByRole("tab")).toHaveLength(2);
    });

    const buyerPane = screen.getByLabelText("Buyer bills");
    const workspacePane = screen.getByTestId("billing-workspace-pane");
    await user.click(buyerPane);
    expect(buyerPane).toHaveAttribute("data-focused", "true");
    expect(within(buyerPane).getByRole("tab", { name: "Draft" })).toHaveAttribute(
      "data-state",
      "active",
    );

    await user.keyboard("{ArrowRight}");
    expect(within(buyerPane).getByRole("tab", { name: "Credit" })).toHaveAttribute(
      "data-state",
      "active",
    );

    const openBillTabs = within(openBills).getAllByRole("tab");
    await user.click(openBillTabs[0]!);
    await waitFor(() => {
      expect(workspacePane).toHaveAttribute("data-focused", "true");
      expect(buyerPane).toHaveAttribute("data-focused", "false");
    });

    expect(openBillTabs[0]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowRight}");
    await waitFor(() => {
      expect(openBillTabs[1]).toHaveAttribute("aria-selected", "true");
      expect(openBillTabs[0]).toHaveAttribute("aria-selected", "false");
    });
    expect(within(buyerPane).getByRole("tab", { name: "Credit" })).toHaveAttribute(
      "data-state",
      "active",
    );
  });

  it("Ctrl+ArrowLeft/Right cycle sections; bare Shift on the side list does not", async () => {
    const user = userEvent.setup();
    const data = dashboardFixture();
    data.buyerOpen = {
      items: [
        {
          recordKind: "draft",
          recordId: "draft-shift-section-1",
          partyId: "buyer-ka",
          partyShortCode: "KA",
          billNumber: null,
          draftReference: "D-00012",
          amountMinor: null,
          settlementLabel: "draft",
          businessDate: "2026-12-02",
          recordedAt: "2026-12-02T08:00:00.000Z",
        },
      ],
      nextCursor: null,
    };
    renderWorkspace(async () => ({ ok: true, data }));
    await screen.findByText("D-00012");

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));
    await screen.findByText("Existing panel");

    const buyerPane = screen.getByLabelText("Buyer bills");
    const farmerPane = screen.getByLabelText("Farmer bills");
    const workspacePane = screen.getByTestId("billing-workspace-pane");
    const draftRow = document.getElementById(
      "billing-staff-row-draft-shift-section-1",
    ) as HTMLElement;
    // Click the pane (not the row — row click opens the bill into workspace).
    await user.click(buyerPane);
    draftRow.focus();
    await waitFor(() => {
      expect(buyerPane).toHaveAttribute("data-focused", "true");
      expect(document.activeElement).toBe(draftRow);
    });

    // Bare Shift must not cycle sections (Windows Sticky Keys).
    await user.keyboard("{Shift}");
    expect(buyerPane).toHaveAttribute("data-focused", "true");
    expect(workspacePane).toHaveAttribute("data-focused", "false");

    await user.keyboard("{Control>}{ArrowRight}{/Control}");
    await waitFor(() => {
      expect(workspacePane).toHaveAttribute("data-focused", "true");
      expect(buyerPane).toHaveAttribute("data-focused", "false");
    });

    await user.keyboard("{Control>}{ArrowRight}{/Control}");
    await waitFor(() => {
      expect(farmerPane).toHaveAttribute("data-focused", "true");
      expect(workspacePane).toHaveAttribute("data-focused", "false");
    });

    await user.keyboard("{Control>}{ArrowLeft}{/Control}");
    await waitFor(() => {
      expect(workspacePane).toHaveAttribute("data-focused", "true");
      expect(farmerPane).toHaveAttribute("data-focused", "false");
    });

    // After draft → bill focus lands in an INPUT, Ctrl+arrows must still cycle sections.
    const typingInput = document.createElement("input");
    typingInput.setAttribute("aria-label", "Line entry stub");
    workspacePane.appendChild(typingInput);
    typingInput.focus();
    await waitFor(() => {
      expect(document.activeElement).toBe(typingInput);
      expect(workspacePane).toHaveAttribute("data-focused", "true");
    });
    await user.keyboard("{Control>}{ArrowRight}{/Control}");
    await waitFor(() => {
      expect(farmerPane).toHaveAttribute("data-focused", "true");
      expect(workspacePane).toHaveAttribute("data-focused", "false");
    });
    typingInput.remove();
  });

  it("Ctrl back to middle on a working buyer bill focuses Farmer short code", async () => {
    const user = userEvent.setup();
    const buyer = {
      id: "buyer-ka",
      stallId: "stall-1",
      shortCode: "KA",
      displayName: "Kamal",
      phone: null,
      address: null,
      notes: null,
      isActive: true,
      revision: 1,
      registrationClassification: "permanent" as const,
      createdAt: "2026-12-02T08:00:00.000Z",
      updatedAt: "2026-12-02T08:00:00.000Z",
    };
    const data = dashboardFixture();
    (window as { polivoBuyers?: unknown }).polivoBuyers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [buyer] } })),
      resolve: vi.fn(async () => ({ ok: true as const, data: buyer })),
      create: vi.fn(),
      createTemporary: vi.fn(),
      get: vi.fn(async () => ({ ok: true as const, data: buyer })),
      list: vi.fn(async () => ({ ok: true as const, data: { items: [buyer], nextCursor: null } })),
    };
    (window as { polivoFarmers?: unknown }).polivoFarmers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
      resolve: vi.fn(),
      create: vi.fn(),
      createTemporary: vi.fn(),
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
    };
    (window as { polivoVegetables?: unknown }).polivoVegetables = {
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      get: vi.fn(),
    };
    (window as { polivoPackageTypes?: unknown }).polivoPackageTypes = {
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
    };
    (window as { polivoPackageRules?: unknown }).polivoPackageRules = {
      listForVegetable: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
    };
    (window as { polivoSalesBilling?: unknown }).polivoSalesBilling = {
      listDrafts: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      getDraft: vi.fn(),
      createDraft: vi.fn(),
      updateDraft: vi.fn(),
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    };

    render(
      <BillingStaffWorkspace
        stallName="Test stall"
        staffDisplayName="Ada Billing"
        accessRole="billing_staff"
        capabilities={["bills.create", "bills.edit_draft"]}
        connectionState="signed_in"
        canViewSync={false}
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
        loadDashboard={async () => ({ ok: true, data })}
        loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
        renderExistingPanel={(_popupType, context, helpers) => (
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
            packageRulesEpoch={helpers.packageRulesEpoch}
            onUnsavedChange={helpers.onUnsavedChange}
            onRegisterSaveClose={helpers.onRegisterSaveClose}
            onRegisterEscapeEntry={helpers.onRegisterEscapeEntry}
            onRegisterEntryFocus={helpers.onRegisterEntryFocus}
            onDraftMutated={helpers.onDraftMutated}
            onRequestClose={helpers.onRequestClose}
            onShiftToSideList={() => helpers.onShiftToSideList("buyer")}
            onBillTabMetaChange={helpers.onBillTabMetaChange}
          />
        )}
      />,
    );

    await screen.findAllByText("T-444445");
    await user.click(document.getElementById("billing-staff-nav-buyer_bill") as HTMLElement);
    const buyerInput = await screen.findByLabelText("Buyer short code");
    await user.type(buyerInput, "KA");
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Kamal")).toBeInTheDocument();
    const farmerInput = await screen.findByLabelText("Farmer short code");
    await waitFor(() => {
      expect(document.activeElement).toBe(farmerInput);
    });

    const farmerPane = screen.getByLabelText("Farmer bills");
    const workspacePane = screen.getByTestId("billing-workspace-pane");
    await user.keyboard("{Control>}{ArrowRight}{/Control}");
    await waitFor(() => {
      expect(farmerPane).toHaveAttribute("data-focused", "true");
    });

    await user.keyboard("{Control>}{ArrowLeft}{/Control}");
    await waitFor(() => {
      expect(workspacePane).toHaveAttribute("data-focused", "true");
      expect(document.activeElement).toBe(screen.getByLabelText("Farmer short code"));
    });
  });

  it("keeps the Buyer Credit list tab when Ctrl returns to the buyer pane", async () => {
    const user = userEvent.setup();
    renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    await screen.findAllByText("T-444445");

    const buyerPane = screen.getByLabelText("Buyer bills");
    await user.click(within(buyerPane).getByRole("tab", { name: "Credit" }));
    expect(within(buyerPane).getByRole("tab", { name: "Credit" })).toHaveAttribute(
      "data-state",
      "active",
    );

    await user.keyboard("{Control>}{ArrowRight}{/Control}");
    await waitFor(() => {
      expect(screen.getByTestId("billing-workspace-pane")).toHaveAttribute("data-focused", "true");
    });
    await user.keyboard("{Control>}{ArrowLeft}{/Control}");
    await waitFor(() => {
      expect(buyerPane).toHaveAttribute("data-focused", "true");
      expect(within(buyerPane).getByRole("tab", { name: "Credit" })).toHaveAttribute(
        "data-state",
        "active",
      );
    });
  });

  it("focuses Buyer short code on F10 and jumps to the amount with F2", async () => {
    const user = userEvent.setup();
    const buyer = {
      id: "buyer-ka",
      stallId: "stall-1",
      shortCode: "KA",
      displayName: "Kamal",
      phone: null,
      address: null,
      notes: null,
      isActive: true,
      revision: 1,
      registrationClassification: "permanent" as const,
      createdAt: "2026-12-02T08:00:00.000Z",
      updatedAt: "2026-12-02T08:00:00.000Z",
    };
    const data = dashboardFixture();
    (window as { polivoBuyers?: unknown }).polivoBuyers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [buyer] } })),
      resolve: vi.fn(async () => ({ ok: true as const, data: buyer })),
      create: vi.fn(),
      createTemporary: vi.fn(),
      get: vi.fn(async () => ({ ok: true as const, data: buyer })),
      list: vi.fn(async () => ({ ok: true as const, data: { items: [buyer], nextCursor: null } })),
    };
    (window as { polivoFarmers?: unknown }).polivoFarmers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
      resolve: vi.fn(),
      create: vi.fn(),
      createTemporary: vi.fn(),
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
    };
    (window as { polivoVegetables?: unknown }).polivoVegetables = {
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      get: vi.fn(),
    };
    (window as { polivoPackageTypes?: unknown }).polivoPackageTypes = {
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
    };
    (window as { polivoPackageRules?: unknown }).polivoPackageRules = {
      listForVegetable: vi.fn(async () => ({ ok: true as const, data: { items: [] } })),
    };
    (window as { polivoSalesBilling?: unknown }).polivoSalesBilling = {
      listDrafts: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      getDraft: vi.fn(),
      createDraft: vi.fn(),
      updateDraft: vi.fn(),
      previewDraft: vi.fn(async () => ({
        ok: false as const,
        code: "SKIP",
        message: "preview skipped",
      })),
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    };

    render(
      <BillingStaffWorkspace
        stallName="Test stall"
        staffDisplayName="Ada Billing"
        accessRole="billing_staff"
        capabilities={["bills.create", "bills.edit_draft", "payments.receive_trader"]}
        connectionState="signed_in"
        canViewSync={false}
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
        loadDashboard={async () => ({ ok: true, data })}
        loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
        renderExistingPanel={(_popupType, context, helpers) => (
          <BuyerBillPopup
            context={context}
            hostAvailable
            signedIn
            canCreate
            canEditDraft
            canFinalize
            canPrint
            canReceive
            canCorrect={false}
            canCancel={false}
            canManageParties
            staffKey="staff-1"
            packageRulesEpoch={helpers.packageRulesEpoch}
            onUnsavedChange={helpers.onUnsavedChange}
            onRegisterSaveClose={helpers.onRegisterSaveClose}
            onRegisterEscapeEntry={helpers.onRegisterEscapeEntry}
            onRegisterEntryFocus={helpers.onRegisterEntryFocus}
            onDraftMutated={helpers.onDraftMutated}
            onRequestClose={helpers.onRequestClose}
            onShiftToSideList={() => helpers.onShiftToSideList("buyer")}
            onBillTabMetaChange={helpers.onBillTabMetaChange}
          />
        )}
      />,
    );

    await screen.findAllByText("T-444445");
    await user.click(document.getElementById("billing-staff-nav-buyer_bill") as HTMLElement);
    const buyerInput = await screen.findByLabelText("Buyer short code");
    await waitFor(() => {
      expect(document.activeElement).toBe(buyerInput);
    });
    await user.keyboard("{F2}");
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText("Amount received today"));
    });
  });

  it("opens buyer bill tabs from the tab-strip + button", async () => {
    const user = userEvent.setup();
    renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    await screen.findAllByText("T-444445");
    const addButton = screen.getByRole("button", { name: "New buyer bill" });
    expect(addButton).toBeInTheDocument();
    await user.click(addButton);
    expect(await screen.findByText("Existing panel")).toBeInTheDocument();
    expect(
      within(screen.getByRole("tablist", { name: "Open bills" })).getByRole("tab", {
        name: /New buyer bill/i,
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "New buyer bill" }));
    await waitFor(() => {
      expect(
        within(screen.getByRole("tablist", { name: "Open bills" })).getAllByRole("tab"),
      ).toHaveLength(2);
    });
  });
});

describe("BillingStaffWorkspace F10 Party not found stability", () => {
  const permanentBuyer = {
    id: "buyer-ka",
    shortCode: "KA",
    displayName: "Kamal",
    contactNumber: null,
    locality: null,
    isActive: true,
    revision: 1,
    registrationClassification: "permanent" as const,
    normalizedCode: "KA",
    createdAt: "2026-12-02T00:00:00.000Z",
    updatedAt: "2026-12-02T00:00:00.000Z",
  };

  function renderBuyerBillWorkspace(options?: {
    panelRenders?: { current: number };
    buyers?: {
      suggest: ReturnType<typeof vi.fn>;
      resolve: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      createTemporary: ReturnType<typeof vi.fn>;
    };
    farmers?: {
      suggest: ReturnType<typeof vi.fn>;
      resolve: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      createTemporary: ReturnType<typeof vi.fn>;
    };
  }) {
    const panelRenders = options?.panelRenders ?? { current: 0 };
    const buyers = options?.buyers ?? {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      resolve: vi.fn(async () => ({
        ok: false as const,
        code: "NOT_FOUND",
        message: "missing",
      })),
      create: vi.fn(),
      createTemporary: vi.fn(),
    };
    const farmers = options?.farmers ?? {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      resolve: vi.fn(async () => ({
        ok: false as const,
        code: "NOT_FOUND",
        message: "missing",
      })),
      create: vi.fn(),
      createTemporary: vi.fn(),
    };
    (window as { polivoBuyers?: unknown }).polivoBuyers = buyers;
    (window as { polivoFarmers?: unknown }).polivoFarmers = farmers;
    (window as { polivoVegetables?: unknown }).polivoVegetables = {
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      get: vi.fn(),
    };

    render(
      <BillingStaffWorkspace
        stallName="Test stall"
        staffDisplayName="Ada Billing"
        accessRole="billing_staff"
        capabilities={["bills.create"]}
        connectionState="signed_in"
        canViewSync={false}
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
        loadDashboard={async () => ({ ok: true, data: dashboardFixture() })}
        loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
        renderExistingPanel={(_popupType, context, helpers) => {
          panelRenders.current += 1;
          if (panelRenders.current > 40) {
            throw new Error(`runaway BuyerBillPopup renders: ${panelRenders.current}`);
          }
          return (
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
              packageRulesEpoch={helpers.packageRulesEpoch}
              onUnsavedChange={helpers.onUnsavedChange}
              onRegisterSaveClose={helpers.onRegisterSaveClose}
              onRegisterEscapeEntry={helpers.onRegisterEscapeEntry}
              onDraftMutated={helpers.onDraftMutated}
              onRequestClose={helpers.onRequestClose}
              onShiftToSideList={() => helpers.onShiftToSideList("buyer")}
            />
          );
        }}
      />,
    );
    return { panelRenders, buyers, farmers };
  }

  it("opens Party not found without runaway renders and focuses Farmer on repeated Esc", async () => {
    const user = userEvent.setup();
    const panelRenders = { current: 0 };
    renderBuyerBillWorkspace({ panelRenders });

    await screen.findAllByText("T-444445");
    await user.click(document.getElementById("billing-staff-nav-buyer_bill") as HTMLElement);
    const buyerInput = await screen.findByLabelText("Buyer short code");

    for (const code of ["ZX", "QY"]) {
      await user.clear(buyerInput);
      await user.type(buyerInput, code);
      await user.keyboard("{Enter}");
      expect(await screen.findByRole("dialog", { name: "Party not found" })).toBeTruthy();
      expect(panelRenders.current).toBeLessThanOrEqual(40);
      await user.keyboard("{Escape}");
      await waitFor(() => {
        expect(screen.queryByRole("dialog", { name: "Party not found" })).toBeNull();
      });
      await waitFor(() => {
        expect(screen.getByLabelText("Farmer short code")).toHaveFocus();
      });
    }
  });

  it("opens farmer Party not found like buyer and focuses Vegetable on Esc", async () => {
    const user = userEvent.setup();
    const panelRenders = { current: 0 };
    const farmers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      resolve: vi.fn(async () => ({
        ok: false as const,
        code: "NOT_FOUND",
        message: "missing",
      })),
      create: vi.fn(async (input: { shortCode: string; displayName: string }) => ({
        ok: true as const,
        data: {
          ...permanentBuyer,
          id: "farmer-1",
          shortCode: input.shortCode,
          displayName: input.displayName,
          normalizedCode: input.shortCode,
        },
      })),
      createTemporary: vi.fn(),
    };
    renderBuyerBillWorkspace({
      panelRenders,
      buyers: {
        suggest: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
        resolve: vi.fn(async () => ({ ok: true as const, data: permanentBuyer })),
        create: vi.fn(),
        createTemporary: vi.fn(),
      },
      farmers,
    });

    await screen.findAllByText("T-444445");
    await user.click(document.getElementById("billing-staff-nav-buyer_bill") as HTMLElement);
    await user.type(await screen.findByLabelText("Buyer short code"), "KA");
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(screen.getByLabelText("Farmer short code")).toBeTruthy();
    });

    const farmerInput = screen.getByLabelText("Farmer short code");
    await user.type(farmerInput, "FM");
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("dialog", { name: "Party not found" })).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByLabelText("Name")).toHaveFocus();
    });
    expect(panelRenders.current).toBeLessThanOrEqual(40);

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Party not found" })).toBeNull();
    });
    expect(farmers.create).not.toHaveBeenCalled();
    expect(farmers.createTemporary).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.getByLabelText("Vegetable")).toHaveFocus();
    });

    await user.click(farmerInput);
    await user.clear(farmerInput);
    await user.type(farmerInput, "FN");
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("dialog", { name: "Party not found" })).toBeTruthy();
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(farmers.create).toHaveBeenCalledWith(
        { shortCode: "FN", displayName: "FN" },
        expect.any(String),
      );
    });
  });

  it("stops Esc propagation to window when closing buyer Party not found so Buyer bill stays open", async () => {
    const user = userEvent.setup();
    renderBuyerBillWorkspace();

    await screen.findAllByText("T-444445");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));
    const buyerInput = await screen.findByLabelText("Buyer short code");

    await user.type(buyerInput, "uy");
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("dialog", { name: "Party not found" })).toBeTruthy();

    const windowEscSpy = vi.fn();
    const onWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        windowEscSpy(event);
      }
    };
    window.addEventListener("keydown", onWindowKeyDown);
    try {
      await user.keyboard("{Escape}");
    } finally {
      window.removeEventListener("keydown", onWindowKeyDown);
    }

    expect(windowEscSpy).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Party not found" })).toBeNull();
    });
    expect(screen.getByLabelText("Buyer bill draft")).toBeTruthy();
    expect(screen.getByLabelText("Buyer short code")).toBeTruthy();
    expect(screen.queryByText(/Unsaved billing input/i)).toBeNull();

    // A second Esc now closes the clean Buyer bill tab as expected.
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByLabelText("Buyer bill draft")).toBeNull();
    });
  });

  it("stops Esc propagation to window when closing farmer Party not found so Buyer bill stays open", async () => {
    const user = userEvent.setup();
    renderBuyerBillWorkspace({
      buyers: {
        suggest: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
        resolve: vi.fn(async () => ({ ok: true as const, data: permanentBuyer })),
        create: vi.fn(),
        createTemporary: vi.fn(),
      },
    });

    await screen.findAllByText("T-444445");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));
    await user.type(await screen.findByLabelText("Buyer short code"), "KA");
    await user.keyboard("{Enter}");
    const farmerInput = await screen.findByLabelText("Farmer short code");

    await user.type(farmerInput, "fm");
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("dialog", { name: "Party not found" })).toBeTruthy();

    const windowEscSpy = vi.fn();
    const onWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        windowEscSpy(event);
      }
    };
    window.addEventListener("keydown", onWindowKeyDown);
    try {
      await user.keyboard("{Escape}");
    } finally {
      window.removeEventListener("keydown", onWindowKeyDown);
    }

    expect(windowEscSpy).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Party not found" })).toBeNull();
    });
    expect(screen.getByLabelText("Buyer bill draft")).toBeTruthy();
    expect(screen.queryByText(/Unsaved billing input/i)).toBeNull();
  });
});

describe("BillingStaffWorkspace F10 post-accept farmer focus", () => {
  const permanentBuyer = {
    id: "buyer-ka",
    shortCode: "KA",
    displayName: "Kamal",
    contactNumber: null,
    locality: null,
    isActive: true,
    revision: 1,
    registrationClassification: "permanent" as const,
    normalizedCode: "KA",
    createdAt: "2026-12-02T00:00:00.000Z",
    updatedAt: "2026-12-02T00:00:00.000Z",
  };

  const permanentFarmer = {
    id: "farmer-su",
    shortCode: "SU",
    displayName: "Sunil",
    contactNumber: null,
    locality: null,
    isActive: true,
    revision: 1,
    registrationClassification: "permanent" as const,
    normalizedCode: "SU",
    createdAt: "2026-12-02T00:00:00.000Z",
    updatedAt: "2026-12-02T00:00:00.000Z",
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

  it("after Add line focuses farmer short-code input with previous code selected (no chip)", async () => {
    const user = userEvent.setup();
    let revision = 1;
    const draftBase = {
      id: "sale-1",
      draftReference: "D-00001",
      traderId: permanentBuyer.id,
      businessDate: "2026-12-02",
      status: "draft" as const,
      createdAt: "2026-12-02T00:00:00.000Z",
      updatedAt: "2026-12-02T00:00:00.000Z",
    };

    (window as { polivoBuyers?: unknown }).polivoBuyers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [permanentBuyer] } })),
      resolve: vi.fn(async () => ({ ok: true as const, data: permanentBuyer })),
      create: vi.fn(),
      createTemporary: vi.fn(),
      get: vi.fn(async () => ({ ok: true as const, data: permanentBuyer })),
    };
    (window as { polivoFarmers?: unknown }).polivoFarmers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [permanentFarmer] } })),
      resolve: vi.fn(async () => ({ ok: true as const, data: permanentFarmer })),
      create: vi.fn(),
      createTemporary: vi.fn(),
      get: vi.fn(async () => ({ ok: true as const, data: permanentFarmer })),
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
    (window as { polivoPackageRules?: unknown }).polivoPackageRules = {
      list: vi.fn(async () => ({
        ok: true as const,
        data: {
          items: [
            {
              packageTypeId: packageType.id,
              vegetableId: vegetable.id,
              deductionWeightHundredths: 50,
              rentPerPackageMinor: 1000,
              revision: 1,
              isActive: true,
            },
          ],
        },
      })),
    };
    const updateDraft = vi.fn(async () => {
      revision += 1;
      return {
        ok: true as const,
        data: { ...draftBase, revision, lines: [{ lineId: "line-1" }] },
      };
    });
    (window as { polivoSalesBilling?: unknown }).polivoSalesBilling = {
      createDraft: vi.fn(async () => ({
        ok: true as const,
        data: { ...draftBase, revision: 1, lines: [] },
      })),
      updateDraft,
      previewDraft: vi.fn(async () => ({
        ok: false as const,
        code: "SKIP",
        message: "preview skipped",
      })),
      listDrafts: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
      getDraft: vi.fn(),
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    };

    render(
      <BillingStaffWorkspace
        stallName="Test stall"
        staffDisplayName="Ada Billing"
        accessRole="billing_staff"
        capabilities={["bills.create", "bills.edit_draft"]}
        connectionState="signed_in"
        canViewSync={false}
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
        loadDashboard={async () => ({ ok: true, data: dashboardFixture() })}
        loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
        renderExistingPanel={(_popupType, context, helpers) => (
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
            packageRulesEpoch={helpers.packageRulesEpoch}
            onUnsavedChange={helpers.onUnsavedChange}
            onRegisterSaveClose={helpers.onRegisterSaveClose}
            onRegisterEscapeEntry={helpers.onRegisterEscapeEntry}
            onDraftMutated={helpers.onDraftMutated}
            onRequestClose={helpers.onRequestClose}
            onShiftToSideList={() => helpers.onShiftToSideList("buyer")}
          />
        )}
      />,
    );

    await screen.findAllByText("T-444445");
    await user.click(document.getElementById("billing-staff-nav-buyer_bill") as HTMLElement);

    expect(screen.queryByRole("button", { name: /Recall vegetable/i })).toBeNull();

    await user.type(await screen.findByLabelText("Buyer short code"), "KA");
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
    await user.click(vegInput);
    await user.keyboard("+");
    expect(await screen.findByText("No previous vegetable to recall.")).toBeTruthy();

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
    await user.keyboard("+");
    expect(await screen.findByText("No previous price to recall.")).toBeTruthy();
    await user.type(screen.getByLabelText("Price / kg"), "100");
    await user.keyboard("{Enter}");
    await user.clear(screen.getByLabelText("Package qty"));
    await user.type(screen.getByLabelText("Package qty"), "1");
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(screen.getByLabelText("Man rent (-)")).toHaveFocus();
    });
    await user.type(screen.getByLabelText("Man rent (-)"), "50");
    await user.keyboard("{Enter}");

    await waitFor(() => {
      expect(screen.getByText("Line accepted. Draft saved.")).toBeTruthy();
    });
    expect(updateDraft).toHaveBeenCalledWith(
      "sale-1",
      expect.objectContaining({
        lines: [expect.objectContaining({ manRentMinor: 5_000 })],
      }),
      expect.any(String),
    );
    expect(screen.queryByText(/Farmer:/)).toBeNull();
    const farmerInput = screen.getByLabelText("Farmer short code") as HTMLInputElement;
    const vegAfterAccept = screen.getByLabelText("Vegetable") as HTMLInputElement;
    const pkgAfterAccept = screen.getByLabelText("Package") as HTMLInputElement;
    await waitFor(() => {
      expect(farmerInput).toHaveFocus();
      expect(farmerInput).toHaveValue("");
      expect(vegAfterAccept).toHaveValue("");
      expect(pkgAfterAccept).toHaveValue("");
    });

    await user.type(farmerInput, "SU");
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(screen.getByText(/Farmer:/)).toBeTruthy();
    });
    await user.click(vegAfterAccept);
    expect(screen.queryByText("No matches")).toBeNull();
    expect(screen.getByRole("option", { name: /TV19.*Tomato/ })).toBeTruthy();
    await user.keyboard("+");
    await waitFor(() => {
      expect((screen.getByLabelText("Vegetable") as HTMLInputElement).value).toContain("TV19");
      expect(screen.getByLabelText("Gross kg")).toHaveFocus();
    });
    expect(screen.queryByRole("button", { name: /Recall vegetable/i })).toBeNull();

    await user.type(screen.getByLabelText("Gross kg"), "10");
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(screen.getByLabelText("Price / kg")).toHaveFocus();
    });
    await user.keyboard("+");
    await waitFor(() => {
      expect(screen.getByLabelText("Price / kg")).toHaveValue("100.00");
      expect(screen.getByLabelText("Package qty")).toHaveFocus();
    });

    // Single-clicking selects the row without entering edit mode; double-clicking a specific
    // column cell focuses that column's input and Enter updates immediately.
    const draftLinesSection = screen.getByRole("region", { name: "Draft lines" });
    const row = draftLinesSection.querySelector("tbody tr") as HTMLTableRowElement;
    const cells = row.querySelectorAll("td");

    // Cell index 4 is Price: single click selects only, double click enters edit mode.
    await user.click(cells[4]!);
    expect(screen.queryByRole("button", { name: "Update line" })).toBeNull();

    await user.dblClick(cells[4]!);
    const editPriceInput = screen.getByLabelText("Price / kg") as HTMLInputElement;
    await waitFor(() => {
      expect(editPriceInput).toHaveFocus();
      expect(editPriceInput.value).toBe("100.00");
    });
    expect(screen.getByRole("button", { name: "Update line" })).toBeTruthy();

    await user.clear(editPriceInput);
    await user.type(editPriceInput, "125");
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(updateDraft).toHaveBeenLastCalledWith(
        "sale-1",
        expect.objectContaining({
          lines: [expect.objectContaining({ unitPricePerKgMinor: 12_500 })],
        }),
        expect.any(String),
      );
      expect(screen.queryByRole("button", { name: "Update line" })).toBeNull();
    });

    // Cell index 6 is Qty.
    const updatedRow = draftLinesSection.querySelector("tbody tr") as HTMLTableRowElement;
    await user.dblClick(updatedRow.querySelectorAll("td")[6]!);
    const editQtyInput = screen.getByLabelText("Package qty") as HTMLInputElement;
    await waitFor(() => {
      expect(editQtyInput).toHaveFocus();
      expect(editQtyInput.value).toBe("1");
      expect(screen.getByTestId("configured-packaging-rule")).toBeTruthy();
    });
    await user.clear(editQtyInput);
    await user.type(editQtyInput, "2");
    // Wait past EnterSubmitGuard's 350ms debounce between consecutive accepts.
    await new Promise((resolve) => setTimeout(resolve, 360));
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(updateDraft).toHaveBeenLastCalledWith(
        "sale-1",
        expect.objectContaining({
          lines: [expect.objectContaining({ packageQuantity: 2 })],
        }),
        expect.any(String),
      );
      expect(screen.queryByRole("button", { name: "Update line" })).toBeNull();
    });

    // Inline per-row delete button opens confirmation popup; Esc cancels without closing Buyer Bill.
    await user.click(screen.getByRole("button", { name: "Delete line TV19" }));
    expect(await screen.findByRole("dialog", { name: "Delete line" })).toBeTruthy();
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Delete line" })).toBeNull();
    });
    expect(screen.getByLabelText("Buyer bill draft")).toBeTruthy();

    // Pressing Delete inside a text input does not open the Delete line popup.
    const grossField = screen.getByLabelText("Gross kg");
    await user.click(grossField);
    await user.keyboard("{Delete}");
    expect(screen.queryByRole("dialog", { name: "Delete line" })).toBeNull();

    // Selecting the draft line row and pressing keyboard Delete opens the confirmation popup,
    // and pressing Enter confirms and deletes the line.
    const rowToDelete = draftLinesSection.querySelector("tbody tr") as HTMLTableRowElement;
    await user.click(rowToDelete);
    await user.keyboard("{Delete}");
    expect(await screen.findByRole("dialog", { name: "Delete line" })).toBeTruthy();
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(updateDraft).toHaveBeenLastCalledWith(
        "sale-1",
        expect.objectContaining({
          lines: [],
        }),
        expect.any(String),
      );
      expect(screen.queryByRole("dialog", { name: "Delete line" })).toBeNull();
      expect(screen.getByText("Line removed. Draft saved.")).toBeTruthy();
      expect(screen.getByText("No accepted draft lines yet.")).toBeTruthy();
    });
  });
});

describe("BillingStaffWorkspace F10 close behaviour", () => {
  function setupCloseWorkspace(options?: {
    dashboard?: BillingStaffDashboardResponse;
    getDraft?: ReturnType<typeof vi.fn>;
    createDraft?: ReturnType<typeof vi.fn>;
    updateDraft?: ReturnType<typeof vi.fn>;
    buyerRecord?: {
      id: string;
      shortCode: string;
      displayName: string;
      contactNumber: null;
      locality: null;
      isActive: boolean;
      revision: number;
      registrationClassification: "permanent";
      normalizedCode: string;
      createdAt: string;
      updatedAt: string;
    };
  }) {
    const createDraft = options?.createDraft ?? vi.fn();
    const updateDraft = options?.updateDraft ?? vi.fn();
    const getDraft = options?.getDraft ?? vi.fn();
    const buyerRecord = options?.buyerRecord ?? {
      id: "buyer-ka",
      shortCode: "KA",
      displayName: "Kamal",
      contactNumber: null,
      locality: null,
      isActive: true,
      revision: 1,
      registrationClassification: "permanent" as const,
      normalizedCode: "KA",
      createdAt: "2026-12-02T00:00:00.000Z",
      updatedAt: "2026-12-02T00:00:00.000Z",
    };

    (window as { polivoBuyers?: unknown }).polivoBuyers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      resolve: vi.fn(async () => ({ ok: true as const, data: buyerRecord })),
      get: vi.fn(async () => ({ ok: true as const, data: buyerRecord })),
      create: vi.fn(),
      createTemporary: vi.fn(),
    };
    (window as { polivoFarmers?: unknown }).polivoFarmers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      resolve: vi.fn(async () => ({
        ok: false as const,
        code: "NOT_FOUND",
        message: "missing",
      })),
      get: vi.fn(),
      create: vi.fn(),
      createTemporary: vi.fn(),
    };
    (window as { polivoVegetables?: unknown }).polivoVegetables = {
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      get: vi.fn(),
    };
    (window as { polivoPackageTypes?: unknown }).polivoPackageTypes = {
      list: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      get: vi.fn(),
    };
    (window as { polivoSalesBilling?: unknown }).polivoSalesBilling = {
      createDraft,
      updateDraft,
      getDraft,
      listDrafts: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    };

    render(
      <BillingStaffWorkspace
        stallName="Test stall"
        staffDisplayName="Ada Billing"
        accessRole="billing_staff"
        capabilities={["bills.create", "bills.edit_draft"]}
        connectionState="signed_in"
        canViewSync={false}
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
        loadDashboard={async () => ({ ok: true, data: options?.dashboard ?? dashboardFixture() })}
        loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
        renderExistingPanel={(_popupType, context, helpers) => (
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
            packageRulesEpoch={helpers.packageRulesEpoch}
            onUnsavedChange={helpers.onUnsavedChange}
            onRegisterSaveClose={helpers.onRegisterSaveClose}
            onRegisterEscapeEntry={helpers.onRegisterEscapeEntry}
            onDraftMutated={helpers.onDraftMutated}
            onRequestClose={helpers.onRequestClose}
            onShiftToSideList={() => helpers.onShiftToSideList("buyer")}
          />
        )}
      />,
    );

    return { createDraft, updateDraft, getDraft };
  }

  it("closes a blank Buyer Bill tab on Esc without saving", async () => {
    const user = userEvent.setup();
    const { createDraft, updateDraft } = setupCloseWorkspace();
    await screen.findAllByText("T-444445");

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));
    expect(await screen.findByLabelText("Buyer short code")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save draft" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Back \/ F10 save & close/i })).toBeNull();
    expect(screen.getByRole("button", { name: "Finish" })).toBeTruthy();

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByLabelText("Buyer bill draft")).toBeNull();
    });
    expect(screen.queryByText("Select a buyer before saving.")).toBeNull();
    expect(createDraft).not.toHaveBeenCalled();
    expect(updateDraft).not.toHaveBeenCalled();
  });

  it("Esc clears only the unfinished line first, then a second Esc closes the Buyer bill tab", async () => {
    const user = userEvent.setup();
    setupCloseWorkspace();
    await screen.findAllByText("T-444445");

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));
    await screen.findByLabelText("Buyer short code");

    await user.type(screen.getByLabelText("Gross kg"), "12");
    await user.keyboard("{Escape}");

    expect(
      await screen.findByText("In-progress line cleared. Press Esc again to close."),
    ).toBeTruthy();
    expect(screen.getByLabelText("Buyer bill draft")).toBeTruthy();
    expect((screen.getByLabelText("Gross kg") as HTMLInputElement).value).toBe("");

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByLabelText("Buyer bill draft")).toBeNull();
    });
    expect(screen.queryByText(/Unsaved billing input/i)).toBeNull();
  });

  it("blocks letters and invalid decimals in Gross kg, Price / kg, and Package qty and blocks Enter advance when invalid", async () => {
    const user = userEvent.setup();
    setupCloseWorkspace();
    await screen.findAllByText("T-444445");

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));
    await screen.findByLabelText("Buyer short code");

    const grossInput = screen.getByLabelText("Gross kg") as HTMLInputElement;
    const priceInput = screen.getByLabelText("Price / kg") as HTMLInputElement;
    const qtyInput = screen.getByLabelText("Package qty") as HTMLInputElement;
    const manRentInput = screen.getByLabelText("Man rent (-)") as HTMLInputElement;

    // Letters are prevented in Gross kg; Enter on empty/invalid stays on Gross kg.
    await user.click(grossInput);
    await user.type(grossInput, "abc");
    expect(grossInput.value).toBe("");
    await user.keyboard("{Enter}");
    expect(grossInput).toHaveFocus();
    expect(await screen.findByText("Enter a valid gross weight greater than 0.")).toBeTruthy();

    // Valid decimal in Gross kg advances to Price / kg on Enter.
    await user.type(grossInput, "12.5");
    expect(grossInput.value).toBe("12.5");
    await user.keyboard("{Enter}");
    expect(priceInput).toHaveFocus();

    // Letters are prevented in Price / kg; Enter on invalid stays on Price / kg.
    await user.type(priceInput, "xyz");
    expect(priceInput.value).toBe("");
    await user.keyboard("{Enter}");
    expect(priceInput).toHaveFocus();
    expect(await screen.findByText("Enter a valid price greater than 0.")).toBeTruthy();

    // Valid decimal in Price / kg advances to Package qty on Enter.
    await user.type(priceInput, "150.25");
    expect(priceInput.value).toBe("150.25");
    await user.keyboard("{Enter}");
    expect(qtyInput).toHaveFocus();

    // Package qty accepts whole numbers only (blocks letters and decimals) and blocks Enter when 0/empty.
    await user.clear(qtyInput);
    await user.type(qtyInput, "ab.0");
    expect(qtyInput.value).toBe("0");
    await user.keyboard("{Enter}");
    expect(qtyInput).toHaveFocus();
    expect(
      await screen.findByText("Enter a whole number package quantity of at least 1."),
    ).toBeTruthy();

    await user.clear(qtyInput);
    await user.type(qtyInput, "3");
    expect(qtyInput.value).toBe("3");
    await user.keyboard("{Enter}");
    expect(manRentInput).toHaveFocus();
  });

  it("closes an unchanged reopened draft on Esc without calling updateDraft", async () => {
    const user = userEvent.setup();
    const base = dashboardFixture();
    const dashboardWithDraft: BillingStaffDashboardResponse = {
      ...base,
      buyerOpen: {
        items: [
          {
            recordKind: "draft",
            recordId: "sale-existing",
            partyId: "buyer-ka",
            partyShortCode: "KA",
            billNumber: null,
            draftReference: "D-00007",
            statusLabel: "Draft",
            amountMinor: null,
            businessDate: "2026-12-02",
          },
        ],
        nextCursor: null,
      },
    };
    const getDraft = vi.fn(async () => ({
      ok: true as const,
      data: {
        id: "sale-existing",
        stallId: "stall-1",
        traderId: "buyer-ka",
        businessDate: "2026-12-02",
        status: "draft" as const,
        revision: 2,
        draftReference: "D-00007",
        lines: [],
        createdAt: "2026-12-02T07:00:00.000Z",
        updatedAt: "2026-12-02T07:30:00.000Z",
      },
    }));
    const { updateDraft } = setupCloseWorkspace({ dashboard: dashboardWithDraft, getDraft });
    await screen.findByText("D-00007");

    await user.click(screen.getByRole("button", { name: /D-00007/ }));
    expect(await screen.findByText(/Kamal/)).toBeTruthy();

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByLabelText("Buyer bill draft")).toBeNull();
    });
    expect(updateDraft).not.toHaveBeenCalled();
  });
});

describe("BillingStaffWorkspace F10 multi-package focus", () => {
  it("focuses Package when a vegetable has 2+ active rules and advances to Gross kg on selection", async () => {
    const user = userEvent.setup();
    const buyerRecord = {
      id: "buyer-ka",
      shortCode: "KA",
      displayName: "Kamal",
      contactNumber: null,
      locality: null,
      isActive: true,
      revision: 1,
      registrationClassification: "permanent" as const,
      normalizedCode: "KA",
      createdAt: "2026-12-02T00:00:00.000Z",
      updatedAt: "2026-12-02T00:00:00.000Z",
    };
    const farmerRecord = {
      id: "farmer-su",
      shortCode: "SU",
      displayName: "Sunil",
      contactNumber: null,
      locality: null,
      isActive: true,
      revision: 1,
      registrationClassification: "permanent" as const,
      normalizedCode: "SU",
      createdAt: "2026-12-02T00:00:00.000Z",
      updatedAt: "2026-12-02T00:00:00.000Z",
    };

    (window as { polivoBuyers?: unknown }).polivoBuyers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      resolve: vi.fn(async () => ({ ok: true as const, data: buyerRecord })),
      create: vi.fn(),
      createTemporary: vi.fn(),
    };
    (window as { polivoFarmers?: unknown }).polivoFarmers = {
      suggest: vi.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      resolve: vi.fn(async () => ({ ok: true as const, data: farmerRecord })),
      create: vi.fn(),
      createTemporary: vi.fn(),
    };
    (window as { polivoVegetables?: unknown }).polivoVegetables = {
      list: vi.fn(async (query?: { cursor?: string }) =>
        query?.cursor === "veg-page-2"
          ? {
              ok: true as const,
              data: {
                items: [
                  { id: "veg-tv20", shortCode: "TV20", displayName: "Beans", isActive: true },
                ],
                nextCursor: null,
              },
            }
          : {
              ok: true as const,
              data: {
                items: [
                  { id: "veg-tv19", shortCode: "TV19", displayName: "Tomato", isActive: true },
                ],
                nextCursor: "veg-page-2",
              },
            },
      ),
      get: vi.fn(),
    };
    (window as { polivoPackageTypes?: unknown }).polivoPackageTypes = {
      list: vi.fn(async () => ({
        ok: true as const,
        data: {
          items: [
            { id: "pkg-bg1", shortCode: "BG1", displayName: "Bag", isActive: true },
            { id: "pkg-bx1", shortCode: "BX1", displayName: "Box", isActive: true },
            { id: "pkg-cr1", shortCode: "CR1", displayName: "Crate", isActive: true },
          ],
          nextCursor: null,
        },
      })),
      get: vi.fn(),
    };
    (window as { polivoPackageRules?: unknown }).polivoPackageRules = {
      list: vi.fn(async () => ({
        ok: true as const,
        data: {
          items: [
            {
              packageTypeId: "pkg-bg1",
              deductionWeightHundredths: 100,
              rentPerPackageMinor: 1000,
              revision: 1,
              isActive: true,
            },
            {
              packageTypeId: "pkg-bx1",
              deductionWeightHundredths: 200,
              rentPerPackageMinor: 2000,
              revision: 1,
              isActive: true,
            },
          ],
        },
      })),
    };
    (window as { polivoSalesBilling?: unknown }).polivoSalesBilling = {
      createDraft: vi.fn(),
      updateDraft: vi.fn(),
      getDraft: vi.fn(),
      listDrafts: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
      listTraderBills: vi.fn(async () => ({
        ok: true as const,
        data: { items: [], nextCursor: null },
      })),
    };

    render(
      <BillingStaffWorkspace
        stallName="Test stall"
        staffDisplayName="Ada Billing"
        accessRole="billing_staff"
        capabilities={["bills.create", "bills.edit_draft"]}
        connectionState="signed_in"
        canViewSync={false}
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
        loadDashboard={async () => ({ ok: true, data: dashboardFixture() })}
        loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
        renderExistingPanel={(_popupType, context, helpers) => (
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
            packageRulesEpoch={helpers.packageRulesEpoch}
            onUnsavedChange={helpers.onUnsavedChange}
            onRegisterSaveClose={helpers.onRegisterSaveClose}
            onRegisterEscapeEntry={helpers.onRegisterEscapeEntry}
            onDraftMutated={helpers.onDraftMutated}
            onRequestClose={helpers.onRequestClose}
            onShiftToSideList={() => helpers.onShiftToSideList("buyer")}
          />
        )}
      />,
    );

    await screen.findAllByText("T-444445");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));

    await user.type(await screen.findByLabelText("Buyer short code"), "KA");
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
    await user.click(vegInput);
    // Focusing Vegetable shows all active vegetables across pages immediately with code and name.
    expect(await screen.findByRole("option", { name: /TV19.*Tomato/ })).toBeTruthy();
    expect(screen.getByRole("option", { name: /TV20.*Beans/ })).toBeTruthy();

    await user.type(vegInput, "TV20");
    await waitFor(() => {
      expect(screen.getAllByRole("option")).toHaveLength(1);
    });
    await user.keyboard("{Enter}");

    const packageInput = screen.getByLabelText("Package");
    await waitFor(() => {
      expect(packageInput).toHaveFocus();
    });
    expect(await screen.findByRole("option", { name: /BG1.*Bag/ })).toBeTruthy();
    expect(screen.getByRole("option", { name: /BX1.*Box/ })).toBeTruthy();
    // Packages without an active rule for TV20 are excluded.
    expect(screen.queryByRole("option", { name: /CR1/ })).toBeNull();

    await user.keyboard("{ArrowDown}{ArrowUp}{ArrowDown}{Enter}");
    await waitFor(() => {
      expect((screen.getByLabelText("Package") as HTMLInputElement).value).toContain("BX1");
      expect(screen.getByLabelText("Gross kg")).toHaveFocus();
    });
  });
});
