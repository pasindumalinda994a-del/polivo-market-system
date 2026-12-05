import { describe, expect, it } from "vitest";

import { compareDashboardReportCutoff, reportResultStatus } from "./report-reconciliation.js";
import { getReportDefinition, isPhase43LReportType, REPORT_TYPES } from "./reports.js";

describe("phase 43L report reconciliation", () => {
  it("does not repair a dashboard amount that uses a later cutoff", () => {
    const compared = compareDashboardReportCutoff({
      dashboardStallId: "stall-1",
      reportStallId: "stall-1",
      dashboardPartyId: "buyer-1",
      reportPartyId: "buyer-1",
      dashboardDefinition: "buyer_outstanding",
      reportDefinition: "buyer_outstanding",
      dashboardCutoffAt: "2026-12-04T10:15:00.000Z",
      reportCutoffAt: "2026-12-04T10:00:00.000Z",
      dashboardAmountMinor: 1_500_000,
      reportAmountMinor: 2_000_000,
    });
    expect(compared.comparable).toBe(false);
    expect(compared.amountsMatch).toBeNull();
    expect(compared.repair).toBe(false);
  });

  it("compares equal scope and cutoff without inventing a repair", () => {
    const compared = compareDashboardReportCutoff({
      dashboardStallId: "stall-1",
      reportStallId: "stall-1",
      dashboardPartyId: "buyer-1",
      reportPartyId: "buyer-1",
      dashboardDefinition: "buyer_outstanding",
      reportDefinition: "buyer_outstanding",
      dashboardCutoffAt: "2026-12-04T10:00:00.000Z",
      reportCutoffAt: "2026-12-04T10:00:00.000Z",
      dashboardAmountMinor: 2_000_000,
      reportAmountMinor: 2_000_000,
    });
    expect(compared.amountsMatch).toBe(true);
    expect(compared.repair).toBe(false);
  });

  it("separates failed, unavailable, incomplete, and true empty results", () => {
    expect(
      reportResultStatus({ failed: true, stale: false, emptyReason: null, limitations: [] }),
    ).toBe("error");
    expect(
      reportResultStatus({
        failed: false,
        stale: false,
        emptyReason: "data_unavailable",
        limitations: [],
      }),
    ).toBe("unavailable");
    expect(
      reportResultStatus({
        failed: false,
        stale: false,
        emptyReason: "no_activity",
        limitations: ["Expense posting remains blocked until Decisions 01 and 07."],
      }),
    ).toBe("incomplete");
    expect(
      reportResultStatus({
        failed: false,
        stale: false,
        emptyReason: "no_activity",
        limitations: ["Original lines only."],
      }),
    ).toBe("empty");
  });
});

describe("phase 43L report registry", () => {
  it("adds committed-source reports without removing the existing catalog", () => {
    expect(REPORT_TYPES).toContain("sales_summary");
    expect(REPORT_TYPES).toContain("corrections_reversals");
    expect(isPhase43LReportType("return_register")).toBe(true);
    expect(isPhase43LReportType("sales_summary")).toBe(false);
    expect(getReportDefinition("resale").limitations.join(" ")).toMatch(/Not yet determined/);
    expect(getReportDefinition("income_expense").limitations.join(" ")).toMatch(
      /not stall expenses/i,
    );
    expect(getReportDefinition("sales_summary").title).toBe("Sales summary");
  });
});
