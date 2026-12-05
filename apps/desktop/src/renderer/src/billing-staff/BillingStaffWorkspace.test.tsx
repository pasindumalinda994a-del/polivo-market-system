import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import type { BillingStaffDashboardResponse } from "@polivo/contracts";

import { BillingStaffWorkspace } from "./BillingStaffWorkspace";

afterEach(() => {
  cleanup();
});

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
  loadDashboard: () => Promise<{ ok: true; data: BillingStaffDashboardResponse } | { ok: false; code: string; message: string }>,
) {
  return render(
    <BillingStaffWorkspace
      stallName="Test stall"
      accessRole="billing_staff"
      capabilities={["bills.create"]}
      connectionState="signed_in"
      canViewSync={false}
      renderExistingPanel={() => <p>Existing panel</p>}
      loadDashboard={loadDashboard}
      loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
    />,
  );
}

describe("BillingStaffWorkspace role label", () => {
  it("shows Owner in the header for an owner session", async () => {
    render(
      <BillingStaffWorkspace
        stallName="Test stall"
        accessRole="owner"
        capabilities={["bills.create"]}
        connectionState="signed_in"
        canViewSync={false}
        renderExistingPanel={() => null}
        loadDashboard={async () => ({
          ok: false,
          code: "UNAVAILABLE",
          message: "skip",
        })}
        loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
      />,
    );
    expect(await screen.findByText("Owner")).toBeInTheDocument();
    expect(screen.queryByText("Billing Staff")).not.toBeInTheDocument();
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
});
