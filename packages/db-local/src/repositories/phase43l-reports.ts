import type { DbExecutor } from "./types.js";

export type Phase43LReportQuery = {
  stallId: string;
  fromBusinessDate: string;
  toBusinessDate: string;
  farmerId?: string;
  buyerId?: string;
  vegetableId?: string;
  limit: number;
  offset: number;
};

export type ReturnRegisterReportRecord = {
  returnId: string;
  businessDate: string;
  traderBillNumber: string | null;
  farmerBillNumber: string | null;
  farmerId: string | null;
  farmerName: string | null;
  buyerId: string | null;
  buyerName: string | null;
  vegetableId: string;
  vegetableName: string | null;
  returnedWeightHundredths: number;
  grossReturnValueMinor: number;
  commissionReductionMinor: number;
  reason: string;
};

export type RefundCreditReportRecord = {
  creditId: string;
  businessDate: string;
  buyerId: string;
  buyerName: string | null;
  originalCreditMinor: number;
  appliedMinor: number;
  refundedMinor: number;
  availableCreditMinor: number;
};

export type ReturnedStockReportRecord = {
  lotId: string;
  businessDate: string;
  farmerId: string | null;
  buyerId: string | null;
  vegetableId: string;
  vegetableName: string | null;
  receivedWeightHundredths: number;
  resoldWeightHundredths: number;
  disposedWeightHundredths: number;
  availableWeightHundredths: number;
  costBasisStatus: string;
};

export type ResaleReportRecord = {
  saleLineId: string;
  saleId: string;
  businessDate: string;
  buyerId: string;
  buyerName: string | null;
  farmerId: string | null;
  vegetableId: string;
  vegetableName: string | null;
  weightHundredths: number;
  amountMinor: number;
  returnLotId: string | null;
};

export type DisposalReportRecord = {
  disposalId: string;
  businessDate: string;
  returnLotId: string;
  vegetableId: string | null;
  vegetableName: string | null;
  quantityHundredths: number;
  reason: string;
};

export type ExpenseReportRecord = {
  expenseId: string;
  clientOperationId: string;
  workingDate: string;
  description: string;
  amountMinor: number;
  paymentMethod: "cash" | "bank_transfer";
};

function asNumber(value: unknown): number {
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "number") return value;
  return 0;
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function requireString(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("Expected text column");
  }
  return value;
}

function page<T>(
  executor: DbExecutor,
  countSql: string,
  listSql: string,
  params: Array<string | number>,
  input: Phase43LReportQuery,
  map: (row: Record<string, unknown>) => T,
): { items: T[]; totalCount: number } {
  const countRow = executor.db.prepare(countSql).get(...params) as { total: number | bigint };
  const rows = executor.db.prepare(listSql).all(...params, input.limit, input.offset) as Array<
    Record<string, unknown>
  >;
  return { items: rows.map(map), totalCount: asNumber(countRow.total) };
}

export function listReturnRegisterReport(
  executor: DbExecutor,
  input: Phase43LReportQuery,
): { items: ReturnRegisterReportRecord[]; totalCount: number } {
  const filters: string[] = ["pr.stall_id = ?", "pr.status = 'committed'"];
  const params: Array<string | number> = [input.stallId];
  filters.push("ro.business_date >= ?", "ro.business_date <= ?");
  params.push(input.fromBusinessDate, input.toBusinessDate);
  if (input.farmerId) {
    filters.push("pr.farmer_id = ?");
    params.push(input.farmerId);
  }
  if (input.buyerId) {
    filters.push("pr.trader_id = ?");
    params.push(input.buyerId);
  }
  if (input.vegetableId) {
    filters.push("pr.vegetable_id = ?");
    params.push(input.vegetableId);
  }
  const where = filters.join(" AND ");
  const from = `
    FROM physical_returns pr
    INNER JOIN return_operations ro ON ro.id = pr.operation_id AND ro.stall_id = pr.stall_id
    LEFT JOIN trader_bills tb ON tb.id = pr.trader_bill_id AND tb.stall_id = pr.stall_id
    LEFT JOIN farmer_bills fb ON fb.id = pr.farmer_bill_id AND fb.stall_id = pr.stall_id
    LEFT JOIN vegetables v ON v.id = pr.vegetable_id AND v.stall_id = pr.stall_id
    LEFT JOIN farmers f ON f.id = pr.farmer_id AND f.stall_id = pr.stall_id
    LEFT JOIN traders t ON t.id = pr.trader_id AND t.stall_id = pr.stall_id
    WHERE ${where}`;
  return page(
    executor,
    `SELECT COUNT(*) AS total ${from}`,
    `SELECT pr.id AS return_id, ro.business_date AS business_date,
            tb.bill_number AS trader_bill_number, fb.bill_number AS farmer_bill_number,
            pr.farmer_id AS farmer_id, f.display_name AS farmer_name,
            pr.trader_id AS buyer_id, t.display_name AS buyer_name,
            pr.vegetable_id AS vegetable_id, v.display_name AS vegetable_name,
            pr.returned_weight_hundredths AS returned_weight_hundredths,
            pr.gross_return_value_minor AS gross_return_value_minor,
            pr.commission_reduction_minor AS commission_reduction_minor,
            ro.reason AS reason
     ${from}
     ORDER BY ro.business_date, pr.id
     LIMIT ? OFFSET ?`,
    params,
    input,
    (row) => ({
      returnId: requireString(row["return_id"]),
      businessDate: requireString(row["business_date"]),
      traderBillNumber: asString(row["trader_bill_number"]),
      farmerBillNumber: asString(row["farmer_bill_number"]),
      farmerId: asString(row["farmer_id"]),
      farmerName: asString(row["farmer_name"]),
      buyerId: asString(row["buyer_id"]),
      buyerName: asString(row["buyer_name"]),
      vegetableId: requireString(row["vegetable_id"]),
      vegetableName: asString(row["vegetable_name"]),
      returnedWeightHundredths: asNumber(row["returned_weight_hundredths"]),
      grossReturnValueMinor: asNumber(row["gross_return_value_minor"]),
      commissionReductionMinor: asNumber(row["commission_reduction_minor"]),
      reason: requireString(row["reason"]),
    }),
  );
}

export function listRefundCreditReport(
  executor: DbExecutor,
  input: Phase43LReportQuery,
): { items: RefundCreditReportRecord[]; totalCount: number } {
  const filters = ["rc.stall_id = ?", "rc.business_date >= ?", "rc.business_date <= ?"];
  const params: Array<string | number> = [
    input.stallId,
    input.fromBusinessDate,
    input.toBusinessDate,
  ];
  if (input.buyerId) {
    filters.push("rc.trader_id = ?");
    params.push(input.buyerId);
  }
  const where = filters.join(" AND ");
  const from = `
    FROM return_credits rc
    LEFT JOIN traders t ON t.id = rc.trader_id AND t.stall_id = rc.stall_id
    WHERE ${where}`;
  return page(
    executor,
    `SELECT COUNT(*) AS total ${from}`,
    `SELECT rc.id AS credit_id, rc.business_date AS business_date, rc.trader_id AS buyer_id,
            t.display_name AS buyer_name, rc.original_credit_minor AS original_credit_minor,
            rc.applied_minor AS applied_minor, rc.refunded_minor AS refunded_minor,
            rc.available_credit_minor AS available_credit_minor
     ${from}
     ORDER BY rc.business_date, rc.id
     LIMIT ? OFFSET ?`,
    params,
    input,
    (row) => ({
      creditId: requireString(row["credit_id"]),
      businessDate: requireString(row["business_date"]),
      buyerId: requireString(row["buyer_id"]),
      buyerName: asString(row["buyer_name"]),
      originalCreditMinor: asNumber(row["original_credit_minor"]),
      appliedMinor: asNumber(row["applied_minor"]),
      refundedMinor: asNumber(row["refunded_minor"]),
      availableCreditMinor: asNumber(row["available_credit_minor"]),
    }),
  );
}

export function listReturnedStockReport(
  executor: DbExecutor,
  input: Phase43LReportQuery,
): { items: ReturnedStockReportRecord[]; totalCount: number } {
  const filters = ["rl.stall_id = ?", "rl.business_date >= ?", "rl.business_date <= ?"];
  const params: Array<string | number> = [
    input.stallId,
    input.fromBusinessDate,
    input.toBusinessDate,
  ];
  if (input.farmerId) {
    filters.push("rl.farmer_id = ?");
    params.push(input.farmerId);
  }
  if (input.buyerId) {
    filters.push("rl.trader_id = ?");
    params.push(input.buyerId);
  }
  if (input.vegetableId) {
    filters.push("rl.vegetable_id = ?");
    params.push(input.vegetableId);
  }
  const where = filters.join(" AND ");
  const from = `
    FROM return_lots rl
    LEFT JOIN vegetables v ON v.id = rl.vegetable_id AND v.stall_id = rl.stall_id
    WHERE ${where}`;
  return page(
    executor,
    `SELECT COUNT(*) AS total ${from}`,
    `SELECT rl.id AS lot_id, rl.business_date AS business_date, rl.farmer_id AS farmer_id,
            rl.trader_id AS buyer_id, rl.vegetable_id AS vegetable_id, v.display_name AS vegetable_name,
            rl.received_weight_hundredths AS received_weight_hundredths,
            rl.resold_weight_hundredths AS resold_weight_hundredths,
            rl.disposed_weight_hundredths AS disposed_weight_hundredths,
            rl.available_weight_hundredths AS available_weight_hundredths,
            rl.cost_basis_status AS cost_basis_status
     ${from}
     ORDER BY rl.business_date, rl.id
     LIMIT ? OFFSET ?`,
    params,
    input,
    (row) => ({
      lotId: requireString(row["lot_id"]),
      businessDate: requireString(row["business_date"]),
      farmerId: asString(row["farmer_id"]),
      buyerId: asString(row["buyer_id"]),
      vegetableId: requireString(row["vegetable_id"]),
      vegetableName: asString(row["vegetable_name"]),
      receivedWeightHundredths: asNumber(row["received_weight_hundredths"]),
      resoldWeightHundredths: asNumber(row["resold_weight_hundredths"]),
      disposedWeightHundredths: asNumber(row["disposed_weight_hundredths"]),
      availableWeightHundredths: asNumber(row["available_weight_hundredths"]),
      costBasisStatus: requireString(row["cost_basis_status"]),
    }),
  );
}

export function listResaleReport(
  executor: DbExecutor,
  input: Phase43LReportQuery,
): { items: ResaleReportRecord[]; totalCount: number } {
  const filters = [
    "s.stall_id = ?",
    "s.sale_type = 'returned_stock_resale'",
    "s.status = 'finalized'",
    "s.business_date >= ?",
    "s.business_date <= ?",
  ];
  const params: Array<string | number> = [
    input.stallId,
    input.fromBusinessDate,
    input.toBusinessDate,
  ];
  if (input.buyerId) {
    filters.push("s.trader_id = ?");
    params.push(input.buyerId);
  }
  if (input.farmerId) {
    filters.push("sl.farmer_id = ?");
    params.push(input.farmerId);
  }
  if (input.vegetableId) {
    filters.push("sl.vegetable_id = ?");
    params.push(input.vegetableId);
  }
  const where = filters.join(" AND ");
  const from = `
    FROM sales s
    INNER JOIN sale_lines sl ON sl.sale_id = s.id AND sl.stall_id = s.stall_id
    LEFT JOIN traders t ON t.id = s.trader_id AND t.stall_id = s.stall_id
    LEFT JOIN vegetables v ON v.id = sl.vegetable_id AND v.stall_id = sl.stall_id
    WHERE ${where}`;
  return page(
    executor,
    `SELECT COUNT(*) AS total ${from}`,
    `SELECT sl.id AS sale_line_id, s.id AS sale_id, s.business_date AS business_date,
            s.trader_id AS buyer_id, t.display_name AS buyer_name, sl.farmer_id AS farmer_id,
            sl.vegetable_id AS vegetable_id, v.display_name AS vegetable_name,
            COALESCE(sl.net_weight_hundredths, 0) AS weight_hundredths,
            COALESCE(sl.line_sale_amount_minor, 0) AS amount_minor,
            s.source_return_lot_id AS return_lot_id
     ${from}
     ORDER BY s.business_date, sl.id
     LIMIT ? OFFSET ?`,
    params,
    input,
    (row) => ({
      saleLineId: requireString(row["sale_line_id"]),
      saleId: requireString(row["sale_id"]),
      businessDate: requireString(row["business_date"]),
      buyerId: requireString(row["buyer_id"]),
      buyerName: asString(row["buyer_name"]),
      farmerId: asString(row["farmer_id"]),
      vegetableId: requireString(row["vegetable_id"]),
      vegetableName: asString(row["vegetable_name"]),
      weightHundredths: asNumber(row["weight_hundredths"]),
      amountMinor: asNumber(row["amount_minor"]),
      returnLotId: asString(row["return_lot_id"]),
    }),
  );
}

export function listDisposalReport(
  executor: DbExecutor,
  input: Phase43LReportQuery,
): { items: DisposalReportRecord[]; totalCount: number } {
  const filters = [
    "d.stall_id = ?",
    "d.status = 'committed'",
    "d.business_date >= ?",
    "d.business_date <= ?",
  ];
  const params: Array<string | number> = [
    input.stallId,
    input.fromBusinessDate,
    input.toBusinessDate,
  ];
  if (input.vegetableId) {
    filters.push("rl.vegetable_id = ?");
    params.push(input.vegetableId);
  }
  const where = filters.join(" AND ");
  const from = `
    FROM disposal_operations d
    INNER JOIN return_lots rl ON rl.id = d.return_lot_id AND rl.stall_id = d.stall_id
    LEFT JOIN vegetables v ON v.id = rl.vegetable_id AND v.stall_id = rl.stall_id
    WHERE ${where}`;
  return page(
    executor,
    `SELECT COUNT(*) AS total ${from}`,
    `SELECT d.id AS disposal_id, d.business_date AS business_date, d.return_lot_id AS return_lot_id,
            rl.vegetable_id AS vegetable_id, v.display_name AS vegetable_name,
            d.disposal_quantity_hundredths AS quantity_hundredths, d.reason AS reason
     ${from}
     ORDER BY d.business_date, d.id
     LIMIT ? OFFSET ?`,
    params,
    input,
    (row) => ({
      disposalId: requireString(row["disposal_id"]),
      businessDate: requireString(row["business_date"]),
      returnLotId: requireString(row["return_lot_id"]),
      vegetableId: asString(row["vegetable_id"]),
      vegetableName: asString(row["vegetable_name"]),
      quantityHundredths: asNumber(row["quantity_hundredths"]),
      reason: requireString(row["reason"]),
    }),
  );
}

export function listCommittedExpenses(
  executor: DbExecutor,
  input: Phase43LReportQuery,
): { items: ExpenseReportRecord[]; totalCount: number } {
  const filters = [
    "stall_id = ?",
    "status = 'committed'",
    "working_date >= ?",
    "working_date <= ?",
  ];
  const params: Array<string | number> = [
    input.stallId,
    input.fromBusinessDate,
    input.toBusinessDate,
  ];
  const where = filters.join(" AND ");
  return page(
    executor,
    `SELECT COUNT(*) AS total FROM expense_operations WHERE ${where}`,
    `SELECT id AS expense_id, client_operation_id AS client_operation_id, working_date AS working_date,
            description AS description, amount_minor AS amount_minor, payment_method AS payment_method
     FROM expense_operations
     WHERE ${where}
     ORDER BY working_date, id
     LIMIT ? OFFSET ?`,
    params,
    input,
    (row) => ({
      expenseId: requireString(row["expense_id"]),
      clientOperationId: requireString(row["client_operation_id"]),
      workingDate: requireString(row["working_date"]),
      description: requireString(row["description"]),
      amountMinor: asNumber(row["amount_minor"]),
      paymentMethod: row["payment_method"] === "bank_transfer" ? "bank_transfer" : "cash",
    }),
  );
}

export function countExpenseOperations(executor: DbExecutor, stallId: string): number {
  const row = executor.db
    .prepare(`SELECT COUNT(*) AS total FROM expense_operations WHERE stall_id = ?`)
    .get(stallId) as { total: number | bigint };
  return asNumber(row.total);
}

export function findExpenseByClientOperationId(
  executor: DbExecutor,
  stallId: string,
  clientOperationId: string,
): ExpenseReportRecord | null {
  const row = executor.db
    .prepare(
      `SELECT id AS expense_id, client_operation_id AS client_operation_id, working_date AS working_date,
              description AS description, amount_minor AS amount_minor, payment_method AS payment_method
       FROM expense_operations
       WHERE stall_id = ? AND client_operation_id = ? AND status = 'committed'`,
    )
    .get(stallId, clientOperationId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    expenseId: requireString(row["expense_id"]),
    clientOperationId: requireString(row["client_operation_id"]),
    workingDate: requireString(row["working_date"]),
    description: requireString(row["description"]),
    amountMinor: asNumber(row["amount_minor"]),
    paymentMethod: row["payment_method"] === "bank_transfer" ? "bank_transfer" : "cash",
  };
}
