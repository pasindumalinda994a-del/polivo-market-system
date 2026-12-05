import type { ReportTypeDto } from "@polivo/contracts";
import { reportResultStatus, type ReportResultStatus } from "@polivo/domain";

export type ReportFilterDraft = {
  reportType: string;
  fromBusinessDate: string;
  toBusinessDate: string;
  asOfBusinessDate: string;
  farmerId: string;
  buyerId: string;
  vegetableId: string;
  sort: string;
};

export const REPORT_GROUPS: Record<string, string> = {
  sales_summary: "Sales",
  sales_detail: "Sales",
  vegetable_sales: "Vegetables",
  vegetable_prices: "Vegetables",
  buyer_activity: "Buyers",
  farmer_activity: "Farmers",
  outstanding: "Balances",
  commission: "Commission",
  payments: "Payments",
  corrections_reversals: "Financial history",
  return_register: "Returns",
  refund_credit: "Returns",
  returned_stock: "Stock",
  resale: "Stock",
  disposal: "Stock",
  income_expense: "Income and expenses",
};

export const REPORT_SHORTCUTS = [
  { id: "daily-sales", label: "Daily sales", reportType: "sales_summary" },
  { id: "vegetable-activity", label: "Vegetable activity", reportType: "vegetable_sales" },
  { id: "buyer-outstanding", label: "Buyer outstanding", reportType: "outstanding" },
  { id: "farmer-outstanding", label: "Farmer outstanding", reportType: "outstanding" },
  { id: "commission", label: "Commission", reportType: "commission" },
  { id: "income-expenses", label: "Income / expenses", reportType: "income_expense" },
  { id: "payments", label: "Cash / bank / cheque", reportType: "payments" },
  { id: "returns", label: "Returns", reportType: "return_register" },
  { id: "returned-stock", label: "Returned stock", reportType: "returned_stock" },
] as const satisfies ReadonlyArray<{ id: string; label: string; reportType: ReportTypeDto }>;

export function canViewFinancialReports(capabilities: readonly string[]): boolean {
  return capabilities.includes("reports.view_financial");
}

export function canExportFinancialReports(capabilities: readonly string[]): boolean {
  return capabilities.includes("data.export");
}

export function filtersMatch(left: ReportFilterDraft, right: ReportFilterDraft): boolean {
  return (
    left.reportType === right.reportType &&
    left.fromBusinessDate === right.fromBusinessDate &&
    left.toBusinessDate === right.toBusinessDate &&
    left.asOfBusinessDate === right.asOfBusinessDate &&
    left.farmerId === right.farmerId &&
    left.buyerId === right.buyerId &&
    left.vegetableId === right.vegetableId &&
    left.sort === right.sort
  );
}

export function layoutReportStatus(input: {
  failed: boolean;
  applied: ReportFilterDraft | null;
  draft: ReportFilterDraft;
  emptyReason: "no_activity" | "data_unavailable" | "access_denied" | null;
  limitations: readonly string[];
}): ReportResultStatus {
  const stale = input.applied !== null && !filtersMatch(input.applied, input.draft);
  return reportResultStatus({
    failed: input.failed,
    stale,
    emptyReason: input.emptyReason,
    limitations: input.limitations,
  });
}

export function expenseConfirmAllowed(): false {
  return false;
}

export function reportGroupLabel(reportType: string): string {
  return REPORT_GROUPS[reportType] ?? "Reports";
}
