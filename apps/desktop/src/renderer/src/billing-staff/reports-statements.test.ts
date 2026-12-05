import { describe, expect, it } from "vitest";

import {
  REPORT_SHORTCUTS,
  canExportFinancialReports,
  canViewFinancialReports,
  expenseConfirmAllowed,
  filtersMatch,
  layoutReportStatus,
  type ReportFilterDraft,
} from "./reports-statements";

const draft: ReportFilterDraft = {
  reportType: "sales_summary",
  fromBusinessDate: "2026-12-04",
  toBusinessDate: "2026-12-04",
  asOfBusinessDate: "2026-12-04",
  farmerId: "",
  buyerId: "",
  vegetableId: "",
  sort: "business_date_desc",
};

describe("layout Q helpers", () => {
  it("marks a filter edit stale and keeps export dependent on data.export", () => {
    expect(filtersMatch(draft, draft)).toBe(true);
    expect(
      layoutReportStatus({
        failed: false,
        applied: draft,
        draft: { ...draft, buyerId: "buyer-1" },
        emptyReason: null,
        limitations: [],
      }),
    ).toBe("stale");
    expect(canViewFinancialReports(["accounts.view"])).toBe(false);
    expect(canExportFinancialReports(["reports.view_financial"])).toBe(false);
    expect(canExportFinancialReports(["data.export"])).toBe(true);
  });

  it("lists report shortcuts without amounts and keeps expense confirm disabled", () => {
    expect(REPORT_SHORTCUTS.map((shortcut) => shortcut.reportType)).toContain("income_expense");
    expect(JSON.stringify(REPORT_SHORTCUTS)).not.toMatch(/amount|Rs\./);
    expect(expenseConfirmAllowed()).toBe(false);
  });
});
