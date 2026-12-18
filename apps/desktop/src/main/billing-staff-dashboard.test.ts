import { describe, expect, it } from "vitest";

import { parseDashboardHostBody } from "./billing-staff-dashboard.js";

const emptyPage = { items: [], nextCursor: null };

function validDashboard() {
  return {
    stallId: "stall-1",
    observedAt: "2026-12-18T09:32:00.000Z",
    workingDate: "2026-12-18",
    distinctBuyerBillCount: 0,
    distinctFarmerBillCount: 0,
    buyerReceived: emptyPage,
    buyerRemaining: emptyPage,
    buyerOpen: emptyPage,
    farmerPaid: emptyPage,
    farmerRemaining: emptyPage,
    farmerAdvances: emptyPage,
    farmerOpen: emptyPage,
    recentLines: {
      items: [
        {
          saleLineId: "line-1",
          saleId: "sale-1",
          billId: null,
          billNumber: null,
          draftReference: "D-00032",
          buyerId: "buyer-yy",
          buyerShortCode: "yy",
          farmerId: "farmer-gh",
          farmerShortCode: "gh",
          vegetableCode: "CARROT",
          weightHundredths: 1000,
          packageCount: 1,
          pricePerKgMinor: 10_000,
          packagingRentMinor: 0,
          lineTotalMinor: 10_000,
          businessDate: "2026-12-18",
          rentSupported: true,
        },
      ],
      nextCursor: null,
    },
  };
}

describe("parseDashboardHostBody", () => {
  it("returns the dashboard when the host body matches the contract", () => {
    const result = parseDashboardHostBody(JSON.stringify(validDashboard()));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.recentLines.items[0]?.draftReference).toBe("D-00032");
    }
  });

  it("returns CONTRACT_MISMATCH with the failing field when a recent line draft reference is invalid", () => {
    const payload = validDashboard();
    payload.recentLines.items[0]!.draftReference = "legacy-draft";
    const result = parseDashboardHostBody(JSON.stringify(payload));
    expect(result).toEqual({
      ok: false,
      code: "CONTRACT_MISMATCH",
      message:
        "Dashboard response did not match the desktop contract at recentLines.items.0.draftReference. Restart Desktop and stall-service so both use the latest build.",
    });
  });

  it("returns CONTRACT_MISMATCH when the host body is not JSON", () => {
    expect(parseDashboardHostBody("not-json")).toEqual({
      ok: false,
      code: "CONTRACT_MISMATCH",
      message:
        "Desktop app received an unreadable dashboard response from the stall service. Restart the desktop app.",
    });
  });
});
