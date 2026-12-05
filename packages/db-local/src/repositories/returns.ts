import {
  computeAvailableReturnLotHundredths,
  deriveReturnLotPresentationStatus,
  obligationRemainingAmountMinor,
  remainingReturnableHundredths,
  type CostBasisStatus,
  type ReturnLotPresentationStatus,
} from "@polivo/domain";

import {
  optionalString,
  requireAbsoluteTimestamp,
  requireCalendarDate,
  requireInteger,
  requireString,
} from "../mapping/errors.js";
import { moneyMinorFromSqliteInteger, weightHundredthsFromSqliteInteger } from "../numeric.js";
import { findOriginalFarmerBillInclusion } from "./farmer-bills.js";
import { sumActiveAllocatedForObligation } from "./payments.js";
import { getSaleById, getTraderBillBySaleId } from "./sales.js";
import { NotFoundError, RepositoryError, type DbExecutor } from "./types.js";

export type ReturnEligibilityCode =
  | "allowed"
  | "blocked_not_finalized"
  | "blocked_cancelled"
  | "blocked_superseded"
  | "blocked_corrected_use_replacement"
  | "blocked_missing_snapshot"
  | "blocked_temporary_party"
  | "blocked_unsupported";

export type ReturnSourceLineRecord = {
  saleLineId: string;
  saleId: string;
  sourceRevision: number;
  traderBillId: string | null;
  traderBillNumber: string | null;
  farmerBillId: string | null;
  farmerBillNumber: string | null;
  traderId: string | null;
  traderCode: string | null;
  traderDisplayName: string | null;
  farmerId: string | null;
  farmerCode: string | null;
  farmerDisplayName: string | null;
  vegetableId: string;
  vegetableCode: string | null;
  vegetableDisplayName: string | null;
  businessDate: string;
  correctionStatus: "active" | "reversed" | "superseded";
  soldWeightHundredths: number;
  previouslyReturnedHundredths: number;
  remainingReturnableHundredths: number;
  originalUnitPricePerKgMinor: number;
  originalCommissionRatePerKgMinor: number;
  packagingRentMinor: number;
  lineSaleAmountMinor: number | null;
  traderPaysMinor: number | null;
  farmerReceivesMinor: number | null;
  appliedCommissionAmountMinor: number | null;
  sourceBillOutstandingMinor: number;
  eligibilityCode: ReturnEligibilityCode;
  eligibilityMessage: string;
  identityClassification: string | null;
};

export type PhysicalReturnRecord = {
  id: string;
  stallId: string;
  operationId: string;
  sourceSaleLineId: string;
  sourceSaleId: string;
  traderBillId: string | null;
  farmerBillId: string | null;
  farmerId: string | null;
  traderId: string | null;
  vegetableId: string;
  returnedWeightHundredths: number;
  originalUnitPricePerKgMinor: number;
  originalCommissionRatePerKgMinor: number;
  grossReturnValueMinor: number;
  commissionReductionMinor: number;
  status: "committed";
  createdAt: string;
};

export type ReturnHistoryListItem = {
  returnId: string;
  operationId: string;
  sourceSaleLineId: string;
  traderBillNumber: string | null;
  farmerBillNumber: string | null;
  returnedWeightHundredths: number;
  grossReturnValueMinor: number;
  commissionReductionMinor: number;
  returnLotId: string | null;
  recordedAt: string;
  businessDate: string;
  reason: string;
  status: "committed";
};

export type ReturnLotRecord = {
  id: string;
  stallId: string;
  physicalReturnId: string;
  operationId: string;
  sourceSaleLineId: string;
  vegetableId: string;
  vegetableCode: string | null;
  vegetableDisplayName: string | null;
  farmerId: string | null;
  traderId: string | null;
  traderBillId: string | null;
  traderBillNumber: string | null;
  receivedWeightHundredths: number;
  resoldWeightHundredths: number;
  disposedWeightHundredths: number;
  availableWeightHundredths: number;
  presentationStatus: ReturnLotPresentationStatus;
  costBasisStatus: CostBasisStatus;
  businessDate: string;
  createdAt: string;
};

export type ReturnCreditRecord = {
  id: string;
  stallId: string;
  sourceReturnOperationId: string;
  sourceSaleLineId: string;
  traderId: string;
  traderCode: string | null;
  traderDisplayName: string | null;
  traderBillId: string | null;
  traderBillNumber: string | null;
  originalCreditMinor: number;
  appliedMinor: number;
  refundedMinor: number;
  availableCreditMinor: number;
  status: "open";
  businessDate: string;
  recordedAt: string;
};

function parseCostBasisStatus(value: string): CostBasisStatus {
  if (value === "undetermined" || value === "approved" || value === "unresolved") {
    return value;
  }
  throw new RepositoryError(`Unexpected cost basis status: ${value}`);
}

function mapReturnLotRow(row: Record<string, unknown>): ReturnLotRecord {
  const receivedWeightHundredths = weightHundredthsFromSqliteInteger(
    row["received_weight_hundredths"],
  );
  const resoldWeightHundredths = weightHundredthsFromSqliteInteger(
    row["resold_weight_hundredths"] ?? 0,
  );
  const disposedWeightHundredths = weightHundredthsFromSqliteInteger(
    row["disposed_weight_hundredths"] ?? 0,
  );
  const availableWeightHundredths = computeAvailableReturnLotHundredths({
    receivedWeightHundredths,
    resoldWeightHundredths,
    disposedWeightHundredths,
  });
  const costBasisStatus = parseCostBasisStatus(
    requireString(row["cost_basis_status"], "cost_basis_status"),
  );
  return {
    id: requireString(row["id"], "return_lots.id"),
    stallId: requireString(row["stall_id"], "return_lots.stall_id"),
    physicalReturnId: requireString(row["physical_return_id"], "physical_return_id"),
    operationId: requireString(row["operation_id"], "operation_id"),
    sourceSaleLineId: requireString(row["source_sale_line_id"], "source_sale_line_id"),
    vegetableId: requireString(row["vegetable_id"], "vegetable_id"),
    vegetableCode: optionalString(row["vegetable_code"], "vegetable_code"),
    vegetableDisplayName: optionalString(row["vegetable_display_name"], "vegetable_display_name"),
    farmerId: optionalString(row["farmer_id"], "farmer_id"),
    traderId: optionalString(row["trader_id"], "trader_id"),
    traderBillId: optionalString(row["trader_bill_id"], "trader_bill_id"),
    traderBillNumber: optionalString(row["trader_bill_number"], "trader_bill_number"),
    receivedWeightHundredths,
    resoldWeightHundredths,
    disposedWeightHundredths,
    availableWeightHundredths,
    presentationStatus: deriveReturnLotPresentationStatus({
      receivedWeightHundredths,
      resoldWeightHundredths,
      disposedWeightHundredths,
      availableWeightHundredths,
      costBasisStatus,
    }),
    costBasisStatus,
    businessDate: requireCalendarDate(row["business_date"], "business_date"),
    createdAt: requireAbsoluteTimestamp(row["created_at"], "created_at"),
  };
}

export type SearchReturnSourcesInput = {
  stallId: string;
  query?: string;
  billNumber?: string;
  partyQuery?: string;
  businessDateFrom?: string;
  businessDateTo?: string;
  returnMode?: "buyer" | "farmer";
  limit: number;
  offset: number;
};

function optionalMoney(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  return moneyMinorFromSqliteInteger(value);
}

function optionalWeight(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  return weightHundredthsFromSqliteInteger(value);
}

export function sumCommittedReturnedWeightHundredths(
  executor: DbExecutor,
  stallId: string,
  saleLineId: string,
): number {
  const row = executor.db
    .prepare(
      `SELECT COALESCE(SUM(returned_weight_hundredths), 0) AS total
       FROM physical_returns
       WHERE stall_id = ? AND source_sale_line_id = ? AND status = 'committed'`,
    )
    .get(stallId, saleLineId) as { total: number | bigint };
  return weightHundredthsFromSqliteInteger(row.total);
}

export function getTraderBillOutstandingMinor(
  executor: DbExecutor,
  stallId: string,
  traderBillId: string,
  totalAmountMinor: number,
): number {
  const activeAllocatedMinor = sumActiveAllocatedForObligation(
    executor,
    stallId,
    "trader_bill",
    traderBillId,
  );
  return obligationRemainingAmountMinor(totalAmountMinor, activeAllocatedMinor);
}

function resolveEligibility(args: {
  saleStatus: string;
  correctionStatus: "active" | "reversed" | "superseded";
  replacementSaleId: string | null;
  soldWeightHundredths: number | null;
  unitPricePerKgMinor: number | null;
  commissionRatePerKgMinor: number | null;
  identityClassification: string | null;
}): { code: ReturnEligibilityCode; message: string } {
  if (args.saleStatus === "draft") {
    return {
      code: "blocked_not_finalized",
      message: "Draft sales are adjusted in Layout B, not as physical returns.",
    };
  }
  if (args.saleStatus === "cancelled" || args.correctionStatus === "reversed") {
    return {
      code: "blocked_cancelled",
      message: "Cancelled or reversed sales are not eligible return sources.",
    };
  }
  if (args.correctionStatus === "superseded") {
    return {
      code: "blocked_corrected_use_replacement",
      message:
        args.replacementSaleId !== null
          ? `Use the replacement sale ${args.replacementSaleId} as the return source.`
          : "This sale was corrected; use the active replacement source.",
    };
  }
  if (
    args.soldWeightHundredths === null ||
    args.unitPricePerKgMinor === null ||
    args.commissionRatePerKgMinor === null
  ) {
    return {
      code: "blocked_missing_snapshot",
      message: "Original weight, price, or commission snapshot is incomplete.",
    };
  }
  if (args.identityClassification === "temporary") {
    return {
      code: "blocked_temporary_party",
      message: "Temporary party identities cannot receive financial return posting.",
    };
  }
  return { code: "allowed", message: "Source is eligible for return preview." };
}

function mapSourceRow(
  executor: DbExecutor,
  stallId: string,
  row: Record<string, unknown>,
): ReturnSourceLineRecord {
  const saleLineId = requireString(row["sale_line_id"], "sale_line_id");
  const saleId = requireString(row["sale_id"], "sale_id");
  const correctionStatusRaw = optionalString(row["correction_status"], "correction_status") ?? "active";
  if (
    correctionStatusRaw !== "active" &&
    correctionStatusRaw !== "reversed" &&
    correctionStatusRaw !== "superseded"
  ) {
    throw new RepositoryError(`Unexpected correction status: ${correctionStatusRaw}`);
  }
  const soldWeightHundredths = optionalWeight(row["net_weight_hundredths"]);
  const unitPrice = optionalMoney(row["unit_price_per_kg_minor"]);
  const commissionRate = optionalMoney(row["applied_commission_rate_per_kg_minor"]);
  const identityClassification = optionalString(
    row["identity_classification"],
    "identity_classification",
  );
  const eligibility = resolveEligibility({
    saleStatus: requireString(row["sale_status"], "sale_status"),
    correctionStatus: correctionStatusRaw,
    replacementSaleId: optionalString(row["replacement_sale_id"], "replacement_sale_id"),
    soldWeightHundredths,
    unitPricePerKgMinor: unitPrice,
    commissionRatePerKgMinor: commissionRate,
    identityClassification,
  });

  const previouslyReturnedHundredths = sumCommittedReturnedWeightHundredths(
    executor,
    stallId,
    saleLineId,
  );
  const effectiveSold = soldWeightHundredths ?? 0;
  let remaining = 0;
  if (eligibility.code === "allowed") {
    remaining = remainingReturnableHundredths(effectiveSold, previouslyReturnedHundredths);
  }

  const traderBillId = optionalString(row["trader_bill_id"], "trader_bill_id");
  const traderBillTotal = optionalMoney(row["trader_bill_total_minor"]);
  let sourceBillOutstandingMinor = 0;
  if (traderBillId !== null && traderBillTotal !== null) {
    sourceBillOutstandingMinor = getTraderBillOutstandingMinor(
      executor,
      stallId,
      traderBillId,
      traderBillTotal,
    );
  }

  const farmerInclusion = findOriginalFarmerBillInclusion(executor, stallId, saleLineId);

  return {
    saleLineId,
    saleId,
    sourceRevision: requireInteger(row["sale_revision"], "sale_revision"),
    traderBillId,
    traderBillNumber: optionalString(row["trader_bill_number"], "trader_bill_number"),
    farmerBillId: farmerInclusion?.farmerBillId ?? null,
    farmerBillNumber: farmerInclusion?.billNumber ?? null,
    traderId: optionalString(row["trader_id"], "trader_id"),
    traderCode: optionalString(row["trader_short_code"], "trader_short_code"),
    traderDisplayName: optionalString(row["trader_display_name"], "trader_display_name"),
    farmerId: optionalString(row["farmer_id"], "farmer_id"),
    farmerCode: optionalString(row["farmer_short_code"], "farmer_short_code"),
    farmerDisplayName: optionalString(row["farmer_display_name"], "farmer_display_name"),
    vegetableId: requireString(row["vegetable_id"], "vegetable_id"),
    vegetableCode: optionalString(row["vegetable_short_code"], "vegetable_short_code"),
    vegetableDisplayName: optionalString(row["vegetable_display_name"], "vegetable_display_name"),
    businessDate: requireCalendarDate(row["business_date"], "business_date"),
    correctionStatus: correctionStatusRaw,
    soldWeightHundredths: effectiveSold,
    previouslyReturnedHundredths,
    remainingReturnableHundredths: remaining,
    originalUnitPricePerKgMinor: unitPrice ?? 0,
    originalCommissionRatePerKgMinor: commissionRate ?? 0,
    packagingRentMinor: optionalMoney(row["packaging_rent_minor"]) ?? 0,
    lineSaleAmountMinor: optionalMoney(row["line_sale_amount_minor"]),
    traderPaysMinor: optionalMoney(row["trader_pays_minor"]),
    farmerReceivesMinor: optionalMoney(row["farmer_receives_minor"]),
    appliedCommissionAmountMinor: optionalMoney(row["applied_commission_amount_minor"]),
    sourceBillOutstandingMinor,
    eligibilityCode: eligibility.code,
    eligibilityMessage: eligibility.message,
    identityClassification,
  };
}

const SOURCE_SELECT = `
  sl.id AS sale_line_id,
  sl.sale_id AS sale_id,
  s.revision AS sale_revision,
  s.status AS sale_status,
  s.correction_status AS correction_status,
  s.replacement_sale_id AS replacement_sale_id,
  s.business_date AS business_date,
  s.trader_id AS trader_id,
  s.trader_short_code AS trader_short_code,
  s.trader_display_name AS trader_display_name,
  sl.farmer_id AS farmer_id,
  sl.farmer_short_code AS farmer_short_code,
  sl.farmer_display_name AS farmer_display_name,
  sl.vegetable_id AS vegetable_id,
  sl.vegetable_short_code AS vegetable_short_code,
  sl.vegetable_display_name AS vegetable_display_name,
  sl.net_weight_hundredths AS net_weight_hundredths,
  sl.unit_price_per_kg_minor AS unit_price_per_kg_minor,
  sl.applied_commission_rate_per_kg_minor AS applied_commission_rate_per_kg_minor,
  sl.applied_commission_amount_minor AS applied_commission_amount_minor,
  sl.line_sale_amount_minor AS line_sale_amount_minor,
  sl.trader_pays_minor AS trader_pays_minor,
  sl.farmer_receives_minor AS farmer_receives_minor,
  CASE
    WHEN COALESCE(sl.trader_pays_minor, 0) > COALESCE(sl.line_sale_amount_minor, 0)
    THEN COALESCE(sl.trader_pays_minor, 0) - COALESCE(sl.line_sale_amount_minor, 0)
    ELSE 0
  END AS packaging_rent_minor,
  tb.id AS trader_bill_id,
  tb.bill_number AS trader_bill_number,
  tb.total_amount_minor AS trader_bill_total_minor,
  CASE
    WHEN traders.registration_classification = 'temporary'
      OR farmers.registration_classification = 'temporary'
    THEN 'temporary'
    ELSE COALESCE(traders.registration_classification, farmers.registration_classification, 'permanent')
  END AS identity_classification
`;

const SOURCE_FROM = `
  FROM sale_lines sl
  INNER JOIN sales s ON s.id = sl.sale_id AND s.stall_id = sl.stall_id
  LEFT JOIN trader_bills tb ON tb.sale_id = s.id AND tb.stall_id = s.stall_id
  LEFT JOIN traders ON traders.id = s.trader_id AND traders.stall_id = s.stall_id
  LEFT JOIN farmers ON farmers.id = sl.farmer_id AND farmers.stall_id = sl.stall_id
`;

export function getReturnSourceBySaleLineId(
  executor: DbExecutor,
  stallId: string,
  saleLineId: string,
): ReturnSourceLineRecord {
  const row = executor.db
    .prepare(
      `SELECT ${SOURCE_SELECT}
       ${SOURCE_FROM}
       WHERE sl.stall_id = ? AND sl.id = ?`,
    )
    .get(stallId, saleLineId) as Record<string, unknown> | undefined;
  if (row === undefined) {
    throw new NotFoundError(`Sale line not found: ${saleLineId}`);
  }
  return mapSourceRow(executor, stallId, row);
}

export function searchReturnSources(
  executor: DbExecutor,
  input: SearchReturnSourcesInput,
): { items: ReturnSourceLineRecord[]; totalCount: number } {
  const where: string[] = ["sl.stall_id = ?", "s.status = 'finalized'"];
  const params: Array<string | number> = [input.stallId];

  if (input.businessDateFrom !== undefined) {
    where.push("s.business_date >= ?");
    params.push(input.businessDateFrom);
  }
  if (input.businessDateTo !== undefined) {
    where.push("s.business_date <= ?");
    params.push(input.businessDateTo);
  }
  if (input.billNumber !== undefined) {
    where.push(`(tb.bill_number LIKE ? OR EXISTS (
      SELECT 1 FROM farmer_bill_lines fbl
      INNER JOIN farmer_bills fb ON fb.id = fbl.farmer_bill_id AND fb.stall_id = fbl.stall_id
      WHERE fbl.stall_id = sl.stall_id AND fbl.sale_line_id = sl.id AND fb.bill_number LIKE ?
    ))`);
    const like = `%${input.billNumber}%`;
    params.push(like, like);
  }
  const partyNeedle = input.partyQuery ?? input.query;
  if (partyNeedle !== undefined) {
    where.push(`(
      IFNULL(s.trader_short_code, '') LIKE ?
      OR IFNULL(s.trader_display_name, '') LIKE ?
      OR IFNULL(sl.farmer_short_code, '') LIKE ?
      OR IFNULL(sl.farmer_display_name, '') LIKE ?
      OR IFNULL(tb.bill_number, '') LIKE ?
      OR IFNULL(sl.vegetable_display_name, '') LIKE ?
    )`);
    const like = `%${partyNeedle}%`;
    params.push(like, like, like, like, like, like);
  }
  if (input.returnMode === "farmer") {
    where.push("sl.farmer_id IS NOT NULL");
  }

  const whereSql = where.join(" AND ");
  const countRow = executor.db
    .prepare(`SELECT COUNT(*) AS total ${SOURCE_FROM} WHERE ${whereSql}`)
    .get(...params) as { total: number | bigint };
  const totalCount =
    typeof countRow.total === "bigint" ? Number(countRow.total) : Number(countRow.total);

  const rows = executor.db
    .prepare(
      `SELECT ${SOURCE_SELECT}
       ${SOURCE_FROM}
       WHERE ${whereSql}
       ORDER BY s.business_date DESC, tb.bill_number DESC, sl.line_order ASC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, input.limit, input.offset) as Array<Record<string, unknown>>;

  return {
    items: rows.map((row) => mapSourceRow(executor, input.stallId, row)),
    totalCount,
  };
}

export function listReturnHistory(
  executor: DbExecutor,
  input: {
    stallId: string;
    sourceSaleLineId?: string;
    saleId?: string;
    traderBillId?: string;
    limit: number;
    offset: number;
  },
): { items: ReturnHistoryListItem[]; totalCount: number } {
  const where: string[] = ["pr.stall_id = ?", "pr.status = 'committed'"];
  const params: Array<string | number> = [input.stallId];
  if (input.sourceSaleLineId !== undefined) {
    where.push("pr.source_sale_line_id = ?");
    params.push(input.sourceSaleLineId);
  }
  if (input.saleId !== undefined) {
    where.push("pr.source_sale_id = ?");
    params.push(input.saleId);
  }
  if (input.traderBillId !== undefined) {
    where.push("pr.trader_bill_id = ?");
    params.push(input.traderBillId);
  }
  const whereSql = where.join(" AND ");
  const countRow = executor.db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM physical_returns pr
       WHERE ${whereSql}`,
    )
    .get(...params) as { total: number | bigint };
  const totalCount =
    typeof countRow.total === "bigint" ? Number(countRow.total) : Number(countRow.total);

  const rows = executor.db
    .prepare(
      `SELECT
         pr.id AS return_id,
         pr.operation_id AS operation_id,
         pr.source_sale_line_id AS source_sale_line_id,
         tb.bill_number AS trader_bill_number,
         fb.bill_number AS farmer_bill_number,
         pr.returned_weight_hundredths AS returned_weight_hundredths,
         pr.gross_return_value_minor AS gross_return_value_minor,
         pr.commission_reduction_minor AS commission_reduction_minor,
         ro.return_lot_id AS return_lot_id,
         ro.recorded_at AS recorded_at,
         ro.business_date AS business_date,
         ro.reason AS reason
       FROM physical_returns pr
       INNER JOIN return_operations ro ON ro.id = pr.operation_id AND ro.stall_id = pr.stall_id
       LEFT JOIN trader_bills tb ON tb.id = pr.trader_bill_id AND tb.stall_id = pr.stall_id
       LEFT JOIN farmer_bills fb ON fb.id = pr.farmer_bill_id AND fb.stall_id = pr.stall_id
       WHERE ${whereSql}
       ORDER BY ro.recorded_at DESC, pr.id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, input.limit, input.offset) as Array<Record<string, unknown>>;

  return {
    items: rows.map((row) => ({
      returnId: requireString(row["return_id"], "return_id"),
      operationId: requireString(row["operation_id"], "operation_id"),
      sourceSaleLineId: requireString(row["source_sale_line_id"], "source_sale_line_id"),
      traderBillNumber: optionalString(row["trader_bill_number"], "trader_bill_number"),
      farmerBillNumber: optionalString(row["farmer_bill_number"], "farmer_bill_number"),
      returnedWeightHundredths: weightHundredthsFromSqliteInteger(
        row["returned_weight_hundredths"],
      ),
      grossReturnValueMinor: moneyMinorFromSqliteInteger(row["gross_return_value_minor"]),
      commissionReductionMinor: moneyMinorFromSqliteInteger(row["commission_reduction_minor"]),
      returnLotId: optionalString(row["return_lot_id"], "return_lot_id"),
      recordedAt: requireAbsoluteTimestamp(row["recorded_at"], "recorded_at"),
      businessDate: requireCalendarDate(row["business_date"], "business_date"),
      reason: requireString(row["reason"], "reason"),
      status: "committed" as const,
    })),
    totalCount,
  };
}

const RETURN_LOT_SELECT = `
  SELECT
    rl.id AS id,
    rl.stall_id AS stall_id,
    rl.physical_return_id AS physical_return_id,
    rl.operation_id AS operation_id,
    rl.source_sale_line_id AS source_sale_line_id,
    rl.vegetable_id AS vegetable_id,
    v.short_code AS vegetable_code,
    v.display_name AS vegetable_display_name,
    rl.farmer_id AS farmer_id,
    rl.trader_id AS trader_id,
    rl.trader_bill_id AS trader_bill_id,
    tb.bill_number AS trader_bill_number,
    rl.received_weight_hundredths AS received_weight_hundredths,
    rl.resold_weight_hundredths AS resold_weight_hundredths,
    rl.disposed_weight_hundredths AS disposed_weight_hundredths,
    rl.available_weight_hundredths AS available_weight_hundredths,
    rl.cost_basis_status AS cost_basis_status,
    rl.business_date AS business_date,
    rl.created_at AS created_at
  FROM return_lots rl
  LEFT JOIN vegetables v ON v.id = rl.vegetable_id AND v.stall_id = rl.stall_id
  LEFT JOIN trader_bills tb ON tb.id = rl.trader_bill_id AND tb.stall_id = rl.stall_id
`;

export function getReturnLotById(
  executor: DbExecutor,
  stallId: string,
  returnLotId: string,
): ReturnLotRecord {
  const row = executor.db
    .prepare(`${RETURN_LOT_SELECT} WHERE rl.stall_id = ? AND rl.id = ?`)
    .get(stallId, returnLotId) as Record<string, unknown> | undefined;
  if (row === undefined) {
    throw new NotFoundError(`Return lot not found: ${returnLotId}`);
  }
  return mapReturnLotRow(row);
}

export function listReturnLots(
  executor: DbExecutor,
  input: {
    stallId: string;
    query?: string;
    vegetableId?: string;
    availableOnly?: boolean;
    limit: number;
    offset: number;
  },
): { items: ReturnLotRecord[]; totalCount: number } {
  const where: string[] = ["rl.stall_id = ?"];
  const params: Array<string | number> = [input.stallId];
  if (input.vegetableId) {
    where.push("rl.vegetable_id = ?");
    params.push(input.vegetableId);
  }
  if (input.availableOnly) {
    where.push("rl.available_weight_hundredths > 0");
  }
  if (input.query && input.query.trim().length > 0) {
    const needle = `%${input.query.trim().toLowerCase()}%`;
    where.push(
      `(lower(rl.id) LIKE ? OR lower(COALESCE(v.short_code, '')) LIKE ? OR lower(COALESCE(v.display_name, '')) LIKE ? OR lower(COALESCE(tb.bill_number, '')) LIKE ?)`,
    );
    params.push(needle, needle, needle, needle);
  }
  const whereSql = where.join(" AND ");
  const countRow = executor.db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM return_lots rl
       LEFT JOIN vegetables v ON v.id = rl.vegetable_id AND v.stall_id = rl.stall_id
       LEFT JOIN trader_bills tb ON tb.id = rl.trader_bill_id AND tb.stall_id = rl.stall_id
       WHERE ${whereSql}`,
    )
    .get(...params) as { total: number | bigint };
  const totalCount = Number(countRow.total);
  const rows = executor.db
    .prepare(
      `${RETURN_LOT_SELECT}
       WHERE ${whereSql}
       ORDER BY rl.created_at DESC, rl.id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, input.limit, input.offset) as Array<Record<string, unknown>>;
  return { items: rows.map(mapReturnLotRow), totalCount };
}

export function getReturnCreditById(
  executor: DbExecutor,
  stallId: string,
  creditId: string,
): ReturnCreditRecord {
  const row = executor.db
    .prepare(
      `SELECT
         rc.id AS id,
         rc.stall_id AS stall_id,
         rc.source_return_operation_id AS source_return_operation_id,
         rc.source_sale_line_id AS source_sale_line_id,
         rc.trader_id AS trader_id,
         t.short_code AS trader_code,
         t.display_name AS trader_display_name,
         rc.trader_bill_id AS trader_bill_id,
         tb.bill_number AS trader_bill_number,
         rc.original_credit_minor AS original_credit_minor,
         rc.applied_minor AS applied_minor,
         rc.refunded_minor AS refunded_minor,
         rc.available_credit_minor AS available_credit_minor,
         rc.status AS status,
         rc.business_date AS business_date,
         rc.recorded_at AS recorded_at
       FROM return_credits rc
       LEFT JOIN traders t ON t.id = rc.trader_id AND t.stall_id = rc.stall_id
       LEFT JOIN trader_bills tb ON tb.id = rc.trader_bill_id AND tb.stall_id = rc.stall_id
       WHERE rc.stall_id = ? AND rc.id = ?`,
    )
    .get(stallId, creditId) as Record<string, unknown> | undefined;
  if (row === undefined) {
    throw new NotFoundError(`Return credit not found: ${creditId}`);
  }
  return {
    id: requireString(row["id"], "return_credits.id"),
    stallId: requireString(row["stall_id"], "return_credits.stall_id"),
    sourceReturnOperationId: requireString(
      row["source_return_operation_id"],
      "source_return_operation_id",
    ),
    sourceSaleLineId: requireString(row["source_sale_line_id"], "source_sale_line_id"),
    traderId: requireString(row["trader_id"], "trader_id"),
    traderCode: optionalString(row["trader_code"], "trader_code"),
    traderDisplayName: optionalString(row["trader_display_name"], "trader_display_name"),
    traderBillId: optionalString(row["trader_bill_id"], "trader_bill_id"),
    traderBillNumber: optionalString(row["trader_bill_number"], "trader_bill_number"),
    originalCreditMinor: moneyMinorFromSqliteInteger(row["original_credit_minor"]),
    appliedMinor: moneyMinorFromSqliteInteger(row["applied_minor"]),
    refundedMinor: moneyMinorFromSqliteInteger(row["refunded_minor"]),
    availableCreditMinor: moneyMinorFromSqliteInteger(row["available_credit_minor"]),
    status: "open",
    businessDate: requireCalendarDate(row["business_date"], "business_date"),
    recordedAt: requireAbsoluteTimestamp(row["recorded_at"], "recorded_at"),
  };
}

export function listReturnCredits(
  executor: DbExecutor,
  input: {
    stallId: string;
    query?: string;
    traderId?: string;
    availableOnly?: boolean;
    limit: number;
    offset: number;
  },
): { items: ReturnCreditRecord[]; totalCount: number } {
  const where: string[] = ["rc.stall_id = ?"];
  const params: Array<string | number> = [input.stallId];
  if (input.traderId) {
    where.push("rc.trader_id = ?");
    params.push(input.traderId);
  }
  if (input.availableOnly) {
    where.push("rc.available_credit_minor > 0");
  }
  if (input.query && input.query.trim().length > 0) {
    const needle = `%${input.query.trim().toLowerCase()}%`;
    where.push(
      `(lower(rc.id) LIKE ? OR lower(COALESCE(t.short_code, '')) LIKE ? OR lower(COALESCE(t.display_name, '')) LIKE ? OR lower(COALESCE(tb.bill_number, '')) LIKE ?)`,
    );
    params.push(needle, needle, needle, needle);
  }
  const whereSql = where.join(" AND ");
  const countRow = executor.db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM return_credits rc
       LEFT JOIN traders t ON t.id = rc.trader_id AND t.stall_id = rc.stall_id
       LEFT JOIN trader_bills tb ON tb.id = rc.trader_bill_id AND tb.stall_id = rc.stall_id
       WHERE ${whereSql}`,
    )
    .get(...params) as { total: number | bigint };
  const totalCount = Number(countRow.total);
  const rows = executor.db
    .prepare(
      `SELECT
         rc.id AS id,
         rc.stall_id AS stall_id,
         rc.source_return_operation_id AS source_return_operation_id,
         rc.source_sale_line_id AS source_sale_line_id,
         rc.trader_id AS trader_id,
         t.short_code AS trader_code,
         t.display_name AS trader_display_name,
         rc.trader_bill_id AS trader_bill_id,
         tb.bill_number AS trader_bill_number,
         rc.original_credit_minor AS original_credit_minor,
         rc.applied_minor AS applied_minor,
         rc.refunded_minor AS refunded_minor,
         rc.available_credit_minor AS available_credit_minor,
         rc.status AS status,
         rc.business_date AS business_date,
         rc.recorded_at AS recorded_at
       FROM return_credits rc
       LEFT JOIN traders t ON t.id = rc.trader_id AND t.stall_id = rc.stall_id
       LEFT JOIN trader_bills tb ON tb.id = rc.trader_bill_id AND tb.stall_id = rc.stall_id
       WHERE ${whereSql}
       ORDER BY rc.recorded_at DESC, rc.id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, input.limit, input.offset) as Array<Record<string, unknown>>;
  return {
    items: rows.map((row) => ({
      id: requireString(row["id"], "return_credits.id"),
      stallId: requireString(row["stall_id"], "return_credits.stall_id"),
      sourceReturnOperationId: requireString(
        row["source_return_operation_id"],
        "source_return_operation_id",
      ),
      sourceSaleLineId: requireString(row["source_sale_line_id"], "source_sale_line_id"),
      traderId: requireString(row["trader_id"], "trader_id"),
      traderCode: optionalString(row["trader_code"], "trader_code"),
      traderDisplayName: optionalString(row["trader_display_name"], "trader_display_name"),
      traderBillId: optionalString(row["trader_bill_id"], "trader_bill_id"),
      traderBillNumber: optionalString(row["trader_bill_number"], "trader_bill_number"),
      originalCreditMinor: moneyMinorFromSqliteInteger(row["original_credit_minor"]),
      appliedMinor: moneyMinorFromSqliteInteger(row["applied_minor"]),
      refundedMinor: moneyMinorFromSqliteInteger(row["refunded_minor"]),
      availableCreditMinor: moneyMinorFromSqliteInteger(row["available_credit_minor"]),
      status: "open" as const,
      businessDate: requireCalendarDate(row["business_date"], "business_date"),
      recordedAt: requireAbsoluteTimestamp(row["recorded_at"], "recorded_at"),
    })),
    totalCount,
  };
}

/** Helper for callers that already loaded a sale — verifies line belongs to finalized sale. */
export function assertSaleLineOnFinalizedSale(
  executor: DbExecutor,
  stallId: string,
  saleLineId: string,
): { saleId: string; traderBillId: string | null } {
  const source = getReturnSourceBySaleLineId(executor, stallId, saleLineId);
  const sale = getSaleById(executor, stallId, source.saleId);
  if (sale === null || sale.status !== "finalized") {
    throw new NotFoundError(`Finalized sale not found for line ${saleLineId}`);
  }
  const traderBill = getTraderBillBySaleId(executor, stallId, sale.id);
  return { saleId: sale.id, traderBillId: traderBill?.id ?? null };
}
