import type { ReportFiltersDto, ReportRowDto, ReportSummaryTotalsDto } from "@polivo/contracts";
import {
  listCommittedExpenses,
  listDisposalReport,
  listRefundCreditReport,
  listResaleReport,
  listReturnRegisterReport,
  listReturnedStockReport,
  listReportSaleLines,
  type LocalDatabase,
  type ReportingWatermarks,
} from "@polivo/db-local";
import {
  addMetric,
  computeResaleProfitLossMinor,
  emptyTotals,
  isPhase43LReportType,
  type Phase43LReportType,
} from "@polivo/domain";

import { validationError } from "../errors/app-error.js";

export type Phase43LReportResult = {
  rows: ReportRowDto[];
  summary: ReportSummaryTotalsDto;
  totalCount: number;
  limitations?: string[];
};

function requireRange(filters: ReportFiltersDto): {
  fromBusinessDate: string;
  toBusinessDate: string;
} {
  if (!filters.fromBusinessDate || !filters.toBusinessDate) {
    throw validationError("A date range is required.", [
      {
        path: "filters.fromBusinessDate",
        code: "REQUIRED",
        message: "From and to dates are required.",
      },
    ]);
  }
  return { fromBusinessDate: filters.fromBusinessDate, toBusinessDate: filters.toBusinessDate };
}

function baseRow(input: {
  rowId: string;
  label: string;
  businessDate: string | null;
  farmerId?: string | null;
  farmerName?: string | null;
  buyerId?: string | null;
  buyerName?: string | null;
  vegetableId?: string | null;
  vegetableName?: string | null;
  sourceRef?: string | null;
  statusLabel?: string | null;
  notes?: string | null;
  metrics: Record<string, number | null>;
  paymentMethod?: "cash" | "bank_transfer" | null;
}): ReportRowDto {
  return {
    rowId: input.rowId,
    label: input.label,
    businessDate: input.businessDate,
    farmerId: input.farmerId ?? null,
    farmerName: input.farmerName ?? null,
    buyerId: input.buyerId ?? null,
    buyerName: input.buyerName ?? null,
    vegetableId: input.vegetableId ?? null,
    vegetableName: input.vegetableName ?? null,
    paymentMethod: input.paymentMethod ?? null,
    paymentDirection: null,
    statusLabel: input.statusLabel ?? null,
    sourceRef: input.sourceRef ?? null,
    metrics: input.metrics,
    notes: input.notes ?? null,
  };
}

function pageInput(stallId: string, filters: ReportFiltersDto, limit: number, offset: number) {
  const range = requireRange(filters);
  return {
    stallId,
    ...range,
    farmerId: filters.farmerId,
    buyerId: filters.buyerId,
    vegetableId: filters.vegetableId,
    limit,
    offset,
  };
}

const UNDETERMINED = "Profit / loss: Not yet determined";

export function loadPhase43LReport(
  database: LocalDatabase,
  stallId: string,
  reportType: string,
  filters: ReportFiltersDto,
  watermarks: ReportingWatermarks,
  limit: number,
  offset: number,
): Phase43LReportResult | null {
  if (!isPhase43LReportType(reportType)) return null;
  return loadKnown(database, stallId, reportType, filters, watermarks, limit, offset);
}

function loadKnown(
  database: LocalDatabase,
  stallId: string,
  reportType: Phase43LReportType,
  filters: ReportFiltersDto,
  watermarks: ReportingWatermarks,
  limit: number,
  offset: number,
): Phase43LReportResult {
  const query = pageInput(stallId, filters, limit, offset);
  if (reportType === "return_register") {
    const page = listReturnRegisterReport(database, query);
    const summary = emptyTotals();
    const rows = page.items.map((item) => {
      addMetric(summary, "weight_hundredths", item.returnedWeightHundredths);
      addMetric(summary, "gross_sale_minor", item.grossReturnValueMinor);
      addMetric(summary, "commission_minor", item.commissionReductionMinor);
      return baseRow({
        rowId: item.returnId,
        label: item.traderBillNumber ?? item.returnId,
        businessDate: item.businessDate,
        farmerId: item.farmerId,
        farmerName: item.farmerName,
        buyerId: item.buyerId,
        buyerName: item.buyerName,
        vegetableId: item.vegetableId,
        vegetableName: item.vegetableName,
        sourceRef: item.returnId,
        notes: item.reason,
        metrics: {
          weight_hundredths: item.returnedWeightHundredths,
          gross_sale_minor: item.grossReturnValueMinor,
          commission_minor: item.commissionReductionMinor,
        },
      });
    });
    return { rows, summary, totalCount: page.totalCount };
  }
  if (reportType === "refund_credit") {
    const page = listRefundCreditReport(database, query);
    const summary = emptyTotals();
    const rows = page.items.map((item) => {
      addMetric(summary, "gross_sale_minor", item.originalCreditMinor);
      addMetric(summary, "allocated_minor", item.appliedMinor);
      addMetric(summary, "payment_net_minor", item.refundedMinor);
      addMetric(summary, "unapplied_minor", item.availableCreditMinor);
      return baseRow({
        rowId: item.creditId,
        label: item.buyerName ?? item.creditId,
        businessDate: item.businessDate,
        buyerId: item.buyerId,
        buyerName: item.buyerName,
        sourceRef: item.creditId,
        notes: "Available credit is separate from applied credit and cash refunds.",
        metrics: {
          gross_sale_minor: item.originalCreditMinor,
          allocated_minor: item.appliedMinor,
          payment_net_minor: item.refundedMinor,
          unapplied_minor: item.availableCreditMinor,
        },
      });
    });
    return { rows, summary, totalCount: page.totalCount };
  }
  if (reportType === "returned_stock") {
    const page = listReturnedStockReport(database, query);
    const summary = emptyTotals();
    const rows = page.items.map((item) => {
      addMetric(summary, "weight_hundredths", item.availableWeightHundredths);
      const profit = computeResaleProfitLossMinor({
        resaleProceedsMinor: 0,
        approvedCostBasisMinor: null,
        applicableExpensesMinor: 0,
      });
      return baseRow({
        rowId: item.lotId,
        label: item.vegetableName ?? item.lotId,
        businessDate: item.businessDate,
        farmerId: item.farmerId,
        buyerId: item.buyerId,
        vegetableId: item.vegetableId,
        vegetableName: item.vegetableName,
        sourceRef: item.lotId,
        statusLabel: item.costBasisStatus,
        notes: profit.status === "undetermined" ? UNDETERMINED : null,
        metrics: {
          weight_hundredths: item.availableWeightHundredths,
          package_count: item.receivedWeightHundredths,
          bill_count: item.resoldWeightHundredths,
          eligible_line_count: item.disposedWeightHundredths,
        },
      });
    });
    return { rows, summary, totalCount: page.totalCount };
  }
  if (reportType === "resale") {
    const page = listResaleReport(database, query);
    const summary = emptyTotals();
    const rows = page.items.map((item) => {
      addMetric(summary, "gross_sale_minor", item.amountMinor);
      addMetric(summary, "weight_hundredths", item.weightHundredths);
      const profit = computeResaleProfitLossMinor({
        resaleProceedsMinor: item.amountMinor,
        approvedCostBasisMinor: null,
        applicableExpensesMinor: 0,
      });
      return baseRow({
        rowId: item.saleLineId,
        label: item.buyerName ?? item.saleId,
        businessDate: item.businessDate,
        buyerId: item.buyerId,
        buyerName: item.buyerName,
        farmerId: item.farmerId,
        vegetableId: item.vegetableId,
        vegetableName: item.vegetableName,
        sourceRef: item.returnLotId ?? item.saleId,
        notes: profit.profitLossMinor === null ? UNDETERMINED : null,
        metrics: {
          gross_sale_minor: item.amountMinor,
          weight_hundredths: item.weightHundredths,
        },
      });
    });
    return { rows, summary, totalCount: page.totalCount };
  }
  if (reportType === "disposal") {
    const page = listDisposalReport(database, query);
    const summary = emptyTotals();
    const rows = page.items.map((item) => {
      addMetric(summary, "weight_hundredths", item.quantityHundredths);
      return baseRow({
        rowId: item.disposalId,
        label: item.vegetableName ?? item.disposalId,
        businessDate: item.businessDate,
        vegetableId: item.vegetableId,
        vegetableName: item.vegetableName,
        sourceRef: item.returnLotId,
        notes: `${item.reason}. ${UNDETERMINED}`,
        metrics: { weight_hundredths: item.quantityHundredths },
      });
    });
    return { rows, summary, totalCount: page.totalCount };
  }
  const range = requireRange(filters);
  const lines = listReportSaleLines(database, {
    stallId,
    fromBusinessDate: range.fromBusinessDate,
    toBusinessDate: range.toBusinessDate,
    watermarks,
    farmerId: filters.farmerId,
    buyerId: filters.buyerId,
    vegetableId: filters.vegetableId,
  });
  const expenses = listCommittedExpenses(database, { ...query, limit: 50_001, offset: 0 });
  const summary = emptyTotals();
  let commission = 0;
  for (const line of lines) {
    commission += line.commissionAmountMinor;
  }
  addMetric(summary, "commission_minor", commission);
  const rows: ReportRowDto[] = [
    baseRow({
      rowId: "commission-snapshot",
      label: "Recorded commission",
      businessDate: range.toBusinessDate,
      notes: "Farmer payouts are excluded from stall expenses.",
      metrics: { commission_minor: commission },
    }),
  ];
  for (const expense of expenses.items) {
    addMetric(summary, "payment_net_minor", expense.amountMinor);
    rows.push(
      baseRow({
        rowId: expense.expenseId,
        label: expense.description,
        businessDate: expense.workingDate,
        sourceRef: expense.clientOperationId,
        paymentMethod: expense.paymentMethod,
        notes: "Committed stall expense. Not a farmer payout.",
        metrics: { payment_net_minor: expense.amountMinor },
      }),
    );
  }
  return {
    rows: rows.slice(offset, offset + limit),
    summary,
    totalCount: rows.length,
  };
}
