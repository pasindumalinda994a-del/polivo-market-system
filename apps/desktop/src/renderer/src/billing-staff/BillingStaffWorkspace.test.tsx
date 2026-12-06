import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { BillingStaffDashboardResponse } from "@polivo/contracts";

import { BillingStaffWorkspace } from "./BillingStaffWorkspace";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Matches the header working-date paragraph, whose time sits in a nested `<time>`. */
function workingDateText(pattern: RegExp) {
  return (_content: string, element: Element | null) =>
    element?.tagName === "P" && pattern.test(element.textContent ?? "");
}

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
          billId: "tb-partial",
          partyId: "buyer-ka",
          partyShortCode: "KA",
          billNumber: "T-444445",
          settlementLabel: "partially_paid",
          settledAmountMinor: 8_000_000,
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
    const workingDate = screen.getByText(workingDateText(/^Working date · pending · \d{2}:\d{2}$/));
    const accountTrigger = screen.getByRole("button", { name: "Account menu" });
    expect(header).toContainElement(mainMenu);
    expect(header).toContainElement(workingDate);
    expect(header).toContainElement(accountTrigger);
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
    const workingDate = await screen.findByText(
      workingDateText(/^Working date · 2026-12-05 · 09:07$/),
    );
    expect(within(workingDate).getByText("09:07").tagName).toBe("TIME");
    expect(screen.queryByText(/Test stall ·/)).not.toBeInTheDocument();
    const trigger = screen.getByRole("button", { name: "Account menu" });
    expect(screen.getAllByText("Test stall")).toHaveLength(1);
    expect(within(trigger).getByText("Test stall")).toBeInTheDocument();
  });
});

function recentLine(
  saleLineId: string,
  overrides: Partial<BillingStaffDashboardResponse["recentLines"]["items"][number]> = {},
): BillingStaffDashboardResponse["recentLines"]["items"][number] {
  return {
    saleLineId,
    saleId: `sale-${saleLineId}`,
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
    ...overrides,
  };
}

describe("BillingStaffWorkspace", () => {
  it("shows one bill id on paid and remaining cards and keeps recent ids", async () => {
    const user = userEvent.setup();
    renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    expect(await screen.findAllByText("T-444445")).toHaveLength(2);
    const paidCard = document.getElementById("billing-staff-row-tb-partial-paid");
    const remainingCard = document.getElementById("billing-staff-row-tb-partial-remaining");
    expect(paidCard?.textContent).toBe("KA T-444445");
    expect(remainingCard?.textContent).toBe("KA T-444445");
    expect(paidCard?.textContent).not.toMatch(/Partially Paid|Rs\./);
    expect(remainingCard?.textContent).not.toMatch(/Partially Paid|Rs\.|Remaining/);
    const rentHeader = screen.getByRole("columnheader", { name: "Rent" });
    const row = rentHeader.closest("table")?.querySelector("tbody tr");
    expect(row?.textContent).toMatch(/Unavailable/);
    const line = document.getElementById("billing-staff-line-line-unissued");
    expect(line).not.toBeNull();
    await user.click(line!);
    expect(await screen.findByRole("heading", { name: "Buyer bill" })).toBeInTheDocument();
    expect(await screen.findByText("Existing panel")).toBeInTheDocument();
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

  it("shows only the three latest recent bill rows", async () => {
    const data = dashboardFixture();
    data.recentLines = {
      items: [
        recentLine("line-1", { billNumber: "T-1" }),
        recentLine("line-2", { billNumber: "T-2" }),
        recentLine("line-3", { billNumber: "T-3" }),
        recentLine("line-4", { billNumber: "T-4" }),
        recentLine("line-5", { billNumber: "T-5" }),
      ],
      nextCursor: null,
    };
    renderWorkspace(async () => ({ ok: true, data }));
    expect(await screen.findByText("T-1")).toBeInTheDocument();
    expect(screen.getByText("T-3")).toBeInTheDocument();
    expect(screen.queryByText("T-4")).not.toBeInTheDocument();
    expect(screen.queryByText("T-5")).not.toBeInTheDocument();
    const recent = screen.getByRole("region", { name: "Recent bills" });
    expect(recent.querySelectorAll("tbody tr")).toHaveLength(3);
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

  it("does not present a failed fetch as an empty or no-match list", async () => {
    renderWorkspace(async () => ({ ok: false, code: "UNAVAILABLE", message: "Host down" }));
    expect((await screen.findAllByText("Could not load records")).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/not an empty list/i).length).toBeGreaterThan(0);
    expect(screen.queryByText("No matching bills found")).not.toBeInTheDocument();
    expect(screen.queryByText("Nothing to show")).not.toBeInTheDocument();
  });

  it("opens one function-key shell and drops the listener on unmount", async () => {
    const view = renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    await screen.findAllByText("T-444445");
    const openEvent = new KeyboardEvent("keydown", { key: "F10", bubbles: true, cancelable: true });
    window.dispatchEvent(openEvent);
    expect(openEvent.defaultPrevented).toBe(true);
    expect(await screen.findByRole("heading", { name: "Buyer bill" })).toBeInTheDocument();
    const second = new KeyboardEvent("keydown", { key: "F8", bubbles: true, cancelable: true });
    window.dispatchEvent(second);
    expect(screen.getByRole("heading", { name: "Buyer bill" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "History" })).not.toBeInTheDocument();
    view.unmount();
    const after = new KeyboardEvent("keydown", { key: "F10", bubbles: true, cancelable: true });
    window.dispatchEvent(after);
    expect(after.defaultPrevented).toBe(false);
  });

  it("opens popups in one fixed-height frame whose body is a flex column", async () => {
    renderWorkspace(async () => ({ ok: true, data: dashboardFixture() }));
    await screen.findAllByText("T-444445");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", bubbles: true }));
    await screen.findByRole("heading", { name: "Buyer bill" });
    const frame = screen.getByTestId("billing-staff-popup-frame");
    expect(frame.className).toContain("h-[calc(100vh-3rem)]");
    expect(frame.className).toContain("max-h-[52rem]");
    expect(frame.className).not.toContain("max-h-[85vh]");
    const body = screen.getByText("Existing panel").parentElement as HTMLElement;
    expect(body.className).toContain("flex-col");
    expect(body.className).toContain("min-h-0");
  });
});
