import { classifyDashboardBill } from "@polivo/domain";

import type { LocalDatabase } from "../connection.js";
import {
  optionalString,
  requireAbsoluteTimestamp,
  requireCalendarDate,
  requireInteger,
  requireString,
} from "../mapping/errors.js";
import { moneyMinorFromSqliteInteger, weightHundredthsFromSqliteInteger } from "../numeric.js";
import { runInTransaction } from "../transactions.js";
import { getFarmerBillById } from "./farmer-bills.js";
import { computeFarmerBillSettlement, computeTraderBillSettlement } from "./payments.js";
import { getTraderBillById } from "./sales.js";
import type { DbExecutor } from "./types.js";

export type BillingStaffCardQuery = {
  search?: string;
  offset: number;
};

export type LoadBillingStaffDashboardInput = {
  stallId: string;
  observedAt: string;
  businessDate?: string;
  limit: number;
  buyerReceived: BillingStaffCardQuery;
  buyerRemaining: BillingStaffCardQuery;
  buyerOpen: BillingStaffCardQuery;
  farmerPaid: BillingStaffCardQuery;
  farmerRemaining: BillingStaffCardQuery;
  farmerOpen: BillingStaffCardQuery;
  recentOffset: number;
};

export type BillingStaffPaidRowRecord = {
  billId: string;
  partyId: string;
  partyShortCode: string;
  billNumber: string;
  settlementLabel: "fully_paid" | "partially_paid";
  settledAmountMinor: number;
  businessDate: string;
  recordedAt: string | null;
};

export type BillingStaffRemainingRowRecord = {
  billId: string;
  partyId: string;
  partyShortCode: string;
  billNumber: string;
  remainingAmountMinor: number;
  settlementLabel: "unpaid" | "partially_paid";
  businessDate: string;
};

export type BillingStaffAdvanceRowRecord = {
  paymentId: string;
  partyId: string;
  partyShortCode: string;
  referenceNumber: string;
  unappliedAmountMinor: number;
  businessDate: string;
};

export type BillingStaffOpenRowRecord = {
  recordKind: "draft" | "unpaid_bill" | "unissued_entitlement";
  recordId: string;
  partyId: string;
  partyShortCode: string;
  billNumber: string | null;
  draftReference: string | null;
  amountMinor: number | null;
  settlementLabel: "draft" | "unpaid" | "unissued_entitlement";
  businessDate: string;
  recordedAt: string | null;
};

export type BillingStaffRecentLineRecord = {
  saleLineId: string;
  saleId: string;
  billId: string | null;
  billNumber: string | null;
  /** Source draft reference preserved on the finalized sale (ADR 0029); display fallback only. */
  draftReference: string | null;
  buyerId: string;
  buyerShortCode: string;
  farmerId: string | null;
  farmerShortCode: string | null;
  vegetableCode: string;
  weightHundredths: number | null;
  packageCount: number;
  pricePerKgMinor: number | null;
  packagingRentMinor: number;
  lineTotalMinor: number | null;
  businessDate: string;
  rentSupported: boolean;
};

export type BillingStaffCardPage<T> = {
  items: T[];
  nextCursor: string | null;
};

export type BillingStaffDashboardRecord = {
  stallId: string;
  observedAt: string;
  workingDate: string;
  distinctBuyerBillCount: number;
  distinctFarmerBillCount: number;
  buyerReceived: BillingStaffCardPage<BillingStaffPaidRowRecord>;
  buyerRemaining: BillingStaffCardPage<BillingStaffRemainingRowRecord>;
  buyerOpen: BillingStaffCardPage<BillingStaffOpenRowRecord>;
  farmerPaid: BillingStaffCardPage<BillingStaffPaidRowRecord>;
  farmerRemaining: BillingStaffCardPage<BillingStaffRemainingRowRecord>;
  farmerAdvances: BillingStaffCardPage<BillingStaffAdvanceRowRecord>;
  farmerOpen: BillingStaffCardPage<BillingStaffOpenRowRecord>;
  recentLines: BillingStaffCardPage<BillingStaffRecentLineRecord>;
};

function likePattern(search: string): string {
  return `%${search.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_")}%`;
}

function appendBusinessDate(
  where: string,
  params: Array<string | number>,
  businessDate: string | undefined,
  column: string,
): string {
  if (businessDate === undefined) {
    return where;
  }
  params.push(businessDate);
  return `${where} AND ${column} = ?`;
}

function appendSearch(
  where: string,
  params: Array<string | number>,
  search: string | undefined,
  columns: string[],
): string {
  if (search === undefined) {
    return where;
  }
  const pattern = likePattern(search);
  where += ` AND (${columns.map((column) => `${column} LIKE ? ESCAPE '\\'`).join(" OR ")})`;
  for (let index = 0; index < columns.length; index += 1) {
    params.push(pattern);
  }
  return where;
}

function countRows(executor: DbExecutor, sql: string, params: Array<string | number>): number {
  const row = executor.db.prepare(sql).get(...params) as { count: number | bigint };
  return typeof row.count === "bigint" ? Number(row.count) : row.count;
}

function nullableMoney(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  return moneyMinorFromSqliteInteger(value);
}

/** Empty persisted strings are absent. Non-empty values stay unchanged for the contract to accept or reject. */
function optionalNonEmptyString(value: unknown, field: string): string | null {
  const text = optionalString(value, field);
  if (text === null || text.length === 0) {
    return null;
  }
  return text;
}

function nullableWeight(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  return weightHundredthsFromSqliteInteger(value);
}

function listIds(
  executor: DbExecutor,
  sql: string,
  params: Array<string | number>,
  limit: number,
  offset: number,
): string[] {
  const rows = executor.db
    .prepare(`${sql} LIMIT ? OFFSET ?`)
    .all(...params, limit + 1, offset) as Array<Record<string, unknown>>;
  return rows.map((row) => requireString(row["id"], "id"));
}

function buyerBillSql(
  paymentPredicate: string,
  search: string | undefined,
  businessDate: string | undefined,
): { sql: string; params: Array<string | number> } {
  const params: Array<string | number> = [];
  let where = `
    SELECT tb.id AS id
    FROM trader_bills tb
    INNER JOIN traders t ON t.id = tb.trader_id AND t.stall_id = tb.stall_id
    WHERE tb.stall_id = ?
      AND tb.status = 'finalized'
      AND tb.correction_status = 'active'
      AND tb.total_amount_minor IS NOT NULL
      AND ${paymentPredicate}
  `;
  where = appendBusinessDate(where, params, businessDate, "tb.business_date");
  where = appendSearch(where, params, search, [
    "COALESCE(tb.trader_short_code, t.short_code)",
    "tb.bill_number",
  ]);
  where += ` ORDER BY tb.finalized_at DESC, tb.id DESC`;
  return { sql: where, params };
}

function farmerBillSql(
  paymentPredicate: string,
  search: string | undefined,
  businessDate: string | undefined,
): { sql: string; params: Array<string | number> } {
  const params: Array<string | number> = [];
  let where = `
    SELECT fb.id AS id
    FROM farmer_bills fb
    WHERE fb.stall_id = ?
      AND fb.status = 'finalized'
      AND ${paymentPredicate}
  `;
  where = appendBusinessDate(where, params, businessDate, "fb.business_date");
  where = appendSearch(where, params, search, ["fb.farmer_short_code", "fb.bill_number"]);
  where += ` ORDER BY fb.finalized_at DESC, fb.id DESC`;
  return { sql: where, params };
}

function buyerPaidRow(
  executor: DbExecutor,
  stallId: string,
  billId: string,
  slot: "paid" | "remaining",
): BillingStaffPaidRowRecord | BillingStaffRemainingRowRecord | null {
  const bill = getTraderBillById(executor, stallId, billId);
  const settlement = computeTraderBillSettlement(executor, stallId, billId);
  if (bill === null || settlement === null) {
    return null;
  }
  const classified = classifyDashboardBill({
    billId: bill.id,
    partyId: bill.traderId,
    partyShortCode: bill.traderShortCode,
    billNumber: bill.billNumber,
    businessDate: bill.businessDate,
    recordedAt: bill.finalizedAt,
    settledAmountMinor: settlement.activeAllocatedMinor,
    remainingAmountMinor: settlement.remainingMinor,
    paymentStatus: settlement.paymentStatus,
  });
  return slot === "paid" ? classified.paid : classified.remaining;
}

function farmerPaidRow(
  executor: DbExecutor,
  stallId: string,
  billId: string,
  slot: "paid" | "remaining",
): BillingStaffPaidRowRecord | BillingStaffRemainingRowRecord | null {
  const bill = getFarmerBillById(executor, stallId, billId);
  const settlement = computeFarmerBillSettlement(executor, stallId, billId);
  if (bill === null || settlement === null) {
    return null;
  }
  const classified = classifyDashboardBill({
    billId: bill.id,
    partyId: bill.farmerId,
    partyShortCode: bill.farmerShortCode,
    billNumber: bill.billNumber,
    businessDate: bill.businessDate,
    recordedAt: bill.finalizedAt,
    settledAmountMinor: settlement.activeAllocatedMinor,
    remainingAmountMinor: settlement.remainingMinor,
    paymentStatus: settlement.paymentStatus,
  });
  return slot === "paid" ? classified.paid : classified.remaining;
}

function loadPaidCard(
  executor: DbExecutor,
  stallId: string,
  query: BillingStaffCardQuery,
  limit: number,
  kind: "buyer" | "farmer",
  paymentPredicate: string,
  businessDate: string | undefined,
): BillingStaffCardPage<BillingStaffPaidRowRecord> {
  const built =
    kind === "buyer"
      ? buyerBillSql(paymentPredicate, query.search, businessDate)
      : farmerBillSql(paymentPredicate, query.search, businessDate);
  const ids = listIds(executor, built.sql, [stallId, ...built.params], limit, query.offset);
  const items: BillingStaffPaidRowRecord[] = [];
  for (const id of ids.slice(0, limit)) {
    const row =
      kind === "buyer"
        ? buyerPaidRow(executor, stallId, id, "paid")
        : farmerPaidRow(executor, stallId, id, "paid");
    if (row !== null && "settledAmountMinor" in row) {
      items.push(row);
    }
  }
  return {
    items,
    nextCursor: ids.length > limit ? String(query.offset + limit) : null,
  };
}

function loadRemainingCard(
  executor: DbExecutor,
  stallId: string,
  query: BillingStaffCardQuery,
  limit: number,
  kind: "buyer" | "farmer",
  businessDate: string | undefined,
): BillingStaffCardPage<BillingStaffRemainingRowRecord> {
  const built =
    kind === "buyer"
      ? buyerBillSql(
          `tb.payment_status IN ('unpaid', 'partially_paid')`,
          query.search,
          businessDate,
        )
      : farmerBillSql(`fb.payment_status = 'partially_paid'`, query.search, businessDate);
  const ids = listIds(executor, built.sql, [stallId, ...built.params], limit, query.offset);
  const items: BillingStaffRemainingRowRecord[] = [];
  for (const id of ids.slice(0, limit)) {
    const row =
      kind === "buyer"
        ? buyerPaidRow(executor, stallId, id, "remaining")
        : farmerPaidRow(executor, stallId, id, "remaining");
    if (row !== null && "remainingAmountMinor" in row) {
      items.push(row);
    }
  }
  return {
    items,
    nextCursor: ids.length > limit ? String(query.offset + limit) : null,
  };
}

type OpenSqlRow = {
  record_kind: string;
  record_id: string;
  party_id: string;
  short_code: string;
  bill_number: string | null;
  draft_reference: string | null;
  business_date: string;
  recorded_at: string | null;
  amount_minor: number | bigint | null;
};

function loadBuyerOpen(
  executor: DbExecutor,
  stallId: string,
  query: BillingStaffCardQuery,
  limit: number,
  businessDate: string | undefined,
): BillingStaffCardPage<BillingStaffOpenRowRecord> {
  const params: Array<string | number> = [stallId];
  let draftWhere = `s.stall_id = ? AND s.status = 'draft'`;
  draftWhere = appendBusinessDate(draftWhere, params, businessDate, "s.business_date");
  draftWhere = appendSearch(draftWhere, params, query.search, [
    "COALESCE(s.trader_short_code, t.short_code)",
    "s.id",
  ]);
  const rows = executor.db
    .prepare(
      `SELECT 'draft' AS record_kind, s.id AS record_id, s.trader_id AS party_id,
              COALESCE(s.trader_short_code, t.short_code) AS short_code,
              NULL AS bill_number, COALESCE(NULLIF(s.draft_reference, ''), s.id) AS draft_reference,
              s.business_date AS business_date,
              s.updated_at AS recorded_at, NULL AS amount_minor
       FROM sales s
       INNER JOIN traders t ON t.id = s.trader_id AND t.stall_id = s.stall_id
       WHERE ${draftWhere}
       ORDER BY recorded_at DESC, record_id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, limit + 1, query.offset) as OpenSqlRow[];
  return hydrateOpenPage(executor, stallId, rows, limit, query.offset, "buyer");
}

function appendFarmerWithoutLeftoverAdvance(
  where: string,
  params: Array<string | number>,
  businessDate: string | undefined,
): string {
  let leftoverDate = "";
  if (businessDate !== undefined) {
    leftoverDate = " AND adv.business_date = ?";
    params.push(businessDate);
  }
  return `${where} AND NOT EXISTS (
    SELECT 1
    FROM payments adv
    WHERE adv.stall_id = fb.stall_id
      AND adv.farmer_id = fb.farmer_id
      AND adv.party_kind = 'farmer'
      AND adv.direction = 'pay'
      AND adv.status = 'posted'
      AND adv.reverses_payment_id IS NULL
      AND adv.reversed_by_payment_id IS NULL
      ${leftoverDate}
      AND adv.amount_minor - COALESCE((
        SELECT SUM(a.applied_amount_minor)
        FROM payment_allocations a
        WHERE a.stall_id = adv.stall_id AND a.payment_id = adv.id AND a.status = 'active'
      ), 0) > 0
  )`;
}

function loadFarmerOpen(
  executor: DbExecutor,
  stallId: string,
  query: BillingStaffCardQuery,
  limit: number,
  businessDate: string | undefined,
): BillingStaffCardPage<BillingStaffOpenRowRecord> {
  const params: Array<string | number> = [stallId];
  let unpaidWhere = `fb.stall_id = ? AND fb.status = 'finalized' AND fb.payment_status IN ('unpaid', 'partially_paid')`;
  unpaidWhere = appendBusinessDate(unpaidWhere, params, businessDate, "fb.business_date");
  unpaidWhere = appendSearch(unpaidWhere, params, query.search, [
    "fb.farmer_short_code",
    "fb.bill_number",
  ]);
  unpaidWhere = appendFarmerWithoutLeftoverAdvance(unpaidWhere, params, businessDate);
  params.push(stallId);
  let unissuedWhere = `
    sl.stall_id = ?
    AND ((s.status = 'finalized' AND s.correction_status = 'active') OR s.status = 'draft')
    AND sl.farmer_id IS NOT NULL
    AND fbl.sale_line_id IS NULL
  `;
  unissuedWhere = appendBusinessDate(unissuedWhere, params, businessDate, "s.business_date");
  unissuedWhere = appendSearch(unissuedWhere, params, query.search, [
    "COALESCE(sl.farmer_short_code, f.short_code)",
    "COALESCE(tb.bill_number, '')",
    "COALESCE(s.draft_reference, '')",
    "sl.id",
  ]);
  const rows = executor.db
    .prepare(
      `SELECT record_kind, record_id, party_id, short_code, bill_number, draft_reference,
              business_date, recorded_at, amount_minor
       FROM (
         SELECT 'unpaid_bill' AS record_kind, fb.id AS record_id, fb.farmer_id AS party_id,
                fb.farmer_short_code AS short_code, fb.bill_number AS bill_number,
                NULL AS draft_reference, fb.business_date AS business_date,
                fb.finalized_at AS recorded_at, fb.total_farmer_receives_minor AS amount_minor
         FROM farmer_bills fb
         WHERE ${unpaidWhere}
         UNION ALL
         SELECT 'unissued_entitlement' AS record_kind,
                MAX(sl.id) AS record_id,
                sl.farmer_id AS party_id,
                MAX(COALESCE(sl.farmer_short_code, f.short_code)) AS short_code,
                NULL AS bill_number,
                CASE
                  WHEN COUNT(*) = 1 THEN 'Unissued · 1 line'
                  ELSE 'Unissued · ' || COUNT(*) || ' lines'
                END AS draft_reference,
                s.business_date AS business_date,
                MAX(COALESCE(s.finalized_at, s.updated_at)) AS recorded_at,
                CASE
                  WHEN SUM(CASE WHEN s.status = 'draft' THEN 1 ELSE 0 END) = 0
                    THEN COALESCE(SUM(sl.farmer_receives_minor), 0)
                  ELSE NULL
                END AS amount_minor
         FROM sale_lines sl
         INNER JOIN sales s ON s.id = sl.sale_id AND s.stall_id = sl.stall_id
         INNER JOIN farmers f ON f.id = sl.farmer_id AND f.stall_id = sl.stall_id
         LEFT JOIN trader_bills tb
           ON tb.sale_id = s.id AND tb.stall_id = s.stall_id AND tb.status = 'finalized'
         LEFT JOIN farmer_bill_lines fbl ON fbl.sale_line_id = sl.id AND fbl.stall_id = sl.stall_id
         WHERE ${unissuedWhere}
         GROUP BY sl.farmer_id, s.business_date
       )
       ORDER BY recorded_at DESC, record_id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, limit + 1, query.offset) as OpenSqlRow[];
  return hydrateOpenPage(executor, stallId, rows, limit, query.offset, "farmer");
}

function hydrateOpenPage(
  executor: DbExecutor,
  stallId: string,
  rows: OpenSqlRow[],
  limit: number,
  offset: number,
  kind: "buyer" | "farmer",
): BillingStaffCardPage<BillingStaffOpenRowRecord> {
  const page = rows.slice(0, limit);
  const items: BillingStaffOpenRowRecord[] = [];
  for (const row of page) {
    const recordKind = requireString(row.record_kind, "record_kind");
    const recordId = requireString(row.record_id, "record_id");
    const partyId = requireString(row.party_id, "party_id");
    const partyShortCode = requireString(row.short_code, "short_code");
    const businessDate = requireCalendarDate(row.business_date, "business_date");
    const recordedAt =
      row.recorded_at === null || row.recorded_at === undefined
        ? null
        : requireAbsoluteTimestamp(row.recorded_at, "recorded_at");
    if (recordKind === "draft") {
      items.push({
        recordKind: "draft",
        recordId,
        partyId,
        partyShortCode,
        billNumber: null,
        draftReference: optionalNonEmptyString(row.draft_reference, "draft_reference") ?? recordId,
        amountMinor: null,
        settlementLabel: "draft",
        businessDate,
        recordedAt,
      });
      continue;
    }
    if (recordKind === "unissued_entitlement") {
      items.push({
        recordKind: "unissued_entitlement",
        recordId,
        partyId,
        partyShortCode,
        billNumber: null,
        draftReference: optionalString(row.draft_reference, "draft_reference"),
        amountMinor: nullableMoney(row.amount_minor),
        settlementLabel: "unissued_entitlement",
        businessDate,
        recordedAt,
      });
      continue;
    }
    if (recordKind !== "unpaid_bill") {
      continue;
    }
    const settlement =
      kind === "buyer"
        ? computeTraderBillSettlement(executor, stallId, recordId)
        : computeFarmerBillSettlement(executor, stallId, recordId);
    const bill =
      kind === "buyer"
        ? getTraderBillById(executor, stallId, recordId)
        : getFarmerBillById(executor, stallId, recordId);
    if (settlement === null || bill === null) {
      continue;
    }
    const partyIdFromBill = "traderId" in bill ? bill.traderId : bill.farmerId;
    const shortCodeFromBill =
      "traderShortCode" in bill ? bill.traderShortCode : bill.farmerShortCode;
    const classified = classifyDashboardBill({
      billId: bill.id,
      partyId: partyIdFromBill,
      partyShortCode: shortCodeFromBill,
      billNumber: bill.billNumber,
      businessDate: bill.businessDate,
      recordedAt: bill.finalizedAt,
      settledAmountMinor: settlement.activeAllocatedMinor,
      remainingAmountMinor: settlement.remainingMinor,
      paymentStatus: settlement.paymentStatus,
    });
    const openAmount =
      classified.unpaid?.outstandingAmountMinor ??
      (kind === "farmer" ? classified.remaining?.remainingAmountMinor : undefined);
    const openBill = classified.unpaid ?? (kind === "farmer" ? classified.remaining : null);
    if (openAmount === undefined || openBill === null) {
      continue;
    }
    items.push({
      recordKind: "unpaid_bill",
      recordId: openBill.billId,
      partyId: openBill.partyId,
      partyShortCode: openBill.partyShortCode,
      billNumber: openBill.billNumber,
      draftReference: null,
      amountMinor: openAmount,
      settlementLabel: "unpaid",
      businessDate: openBill.businessDate,
      recordedAt,
    });
  }
  return {
    items,
    nextCursor: rows.length > limit ? String(offset + limit) : null,
  };
}

function loadFarmerAdvances(
  executor: DbExecutor,
  stallId: string,
  query: BillingStaffCardQuery,
  limit: number,
  businessDate: string | undefined,
): BillingStaffCardPage<BillingStaffAdvanceRowRecord> {
  const params: Array<string | number> = [stallId];
  let where = `
    p.stall_id = ?
    AND p.party_kind = 'farmer'
    AND p.direction = 'pay'
    AND p.status = 'posted'
    AND p.reverses_payment_id IS NULL
    AND p.reversed_by_payment_id IS NULL
  `;
  where = appendBusinessDate(where, params, businessDate, "p.business_date");
  where = appendSearch(where, params, query.search, ["f.short_code", "p.reference_number"]);
  const rows = executor.db
    .prepare(
      `SELECT payment_id, party_id, short_code, reference_number, business_date, paid_at, unapplied_minor
       FROM (
         SELECT p.id AS payment_id, p.farmer_id AS party_id, f.short_code AS short_code,
                p.reference_number AS reference_number, p.business_date AS business_date,
                p.paid_at AS paid_at,
                p.amount_minor - COALESCE((
                  SELECT SUM(a.applied_amount_minor)
                  FROM payment_allocations a
                  WHERE a.stall_id = p.stall_id AND a.payment_id = p.id AND a.status = 'active'
                ), 0) AS unapplied_minor
         FROM payments p
         INNER JOIN farmers f ON f.id = p.farmer_id AND f.stall_id = p.stall_id
         WHERE ${where}
       )
       WHERE unapplied_minor > 0
       ORDER BY paid_at DESC, payment_id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, limit + 1, query.offset) as Array<Record<string, unknown>>;
  const page = rows.slice(0, limit);
  return {
    items: page.map((row) => ({
      paymentId: requireString(row["payment_id"], "payment_id"),
      partyId: requireString(row["party_id"], "party_id"),
      partyShortCode: requireString(row["short_code"], "short_code"),
      referenceNumber: requireString(row["reference_number"], "reference_number"),
      unappliedAmountMinor: moneyMinorFromSqliteInteger(row["unapplied_minor"]),
      businessDate: requireCalendarDate(row["business_date"], "business_date"),
    })),
    nextCursor: rows.length > limit ? String(query.offset + limit) : null,
  };
}

function loadRecentLines(
  executor: DbExecutor,
  stallId: string,
  limit: number,
  offset: number,
  businessDate: string | undefined,
): BillingStaffCardPage<BillingStaffRecentLineRecord> {
  const params: Array<string | number> = [stallId];
  let where = `
    sl.stall_id = ?
    AND s.status = 'finalized'
    AND s.correction_status = 'active'
  `;
  where = appendBusinessDate(where, params, businessDate, "s.business_date");
  const rows = executor.db
    .prepare(
      `SELECT sl.id AS sale_line_id, sl.sale_id AS sale_id, tb.id AS bill_id, tb.bill_number AS bill_number,
              s.draft_reference AS draft_reference,
              s.trader_id AS buyer_id, COALESCE(s.trader_short_code, t.short_code) AS buyer_short_code,
              sl.farmer_id AS farmer_id, COALESCE(sl.farmer_short_code, f.short_code) AS farmer_short_code,
              COALESCE(NULLIF(sl.vegetable_short_code, ''), NULLIF(sl.vegetable_display_name, ''), sl.vegetable_id) AS vegetable_code,
              sl.net_weight_hundredths AS net_weight_hundredths,
              MAX(
                COALESCE(sl.package_quantity, 1),
                (
                  SELECT COUNT(*)
                  FROM sale_line_package_weights pw
                  WHERE pw.stall_id = sl.stall_id AND pw.sale_line_id = sl.id
                )
              ) AS package_count,
              sl.unit_price_per_kg_minor AS price_per_kg_minor,
              COALESCE(sl.packaging_rent_minor, 0) AS packaging_rent_minor,
              COALESCE(sl.trader_pays_minor, sl.line_sale_amount_minor) AS line_total_minor,
              s.business_date AS business_date
       FROM sale_lines sl
       INNER JOIN sales s ON s.id = sl.sale_id AND s.stall_id = sl.stall_id
       INNER JOIN traders t ON t.id = s.trader_id AND t.stall_id = s.stall_id
       LEFT JOIN farmers f ON f.id = sl.farmer_id AND f.stall_id = sl.stall_id
       LEFT JOIN trader_bills tb
         ON tb.sale_id = s.id AND tb.stall_id = s.stall_id AND tb.status = 'finalized'
       WHERE ${where}
       ORDER BY COALESCE(s.finalized_at, s.updated_at) DESC, sl.line_order DESC, sl.id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, limit + 1, offset) as Array<Record<string, unknown>>;
  const page = rows.slice(0, limit);
  return {
    items: page.map((row) => ({
      saleLineId: requireString(row["sale_line_id"], "sale_line_id"),
      saleId: requireString(row["sale_id"], "sale_id"),
      billId: optionalNonEmptyString(row["bill_id"], "bill_id"),
      billNumber: optionalNonEmptyString(row["bill_number"], "bill_number"),
      draftReference: optionalNonEmptyString(row["draft_reference"], "draft_reference"),
      buyerId: requireString(row["buyer_id"], "buyer_id"),
      buyerShortCode: requireString(row["buyer_short_code"], "buyer_short_code"),
      farmerId: optionalNonEmptyString(row["farmer_id"], "farmer_id"),
      farmerShortCode: optionalNonEmptyString(row["farmer_short_code"], "farmer_short_code"),
      vegetableCode: requireString(row["vegetable_code"], "vegetable_code"),
      weightHundredths: nullableWeight(row["net_weight_hundredths"]),
      packageCount: requireInteger(row["package_count"], "package_count"),
      pricePerKgMinor: nullableMoney(row["price_per_kg_minor"]),
      packagingRentMinor: nullableMoney(row["packaging_rent_minor"]) ?? 0,
      lineTotalMinor: nullableMoney(row["line_total_minor"]),
      businessDate: requireCalendarDate(row["business_date"], "business_date"),
      rentSupported: true,
    })),
    nextCursor: rows.length > limit ? String(offset + limit) : null,
  };
}

function readDashboard(
  executor: DbExecutor,
  input: LoadBillingStaffDashboardInput,
): BillingStaffDashboardRecord {
  const stallId = input.stallId;
  const limit = input.limit;
  const businessDate = input.businessDate;
  const buyerCountParams: Array<string | number> = [stallId];
  const buyerCountWhere = appendBusinessDate(
    `stall_id = ? AND status = 'finalized' AND correction_status = 'active'`,
    buyerCountParams,
    businessDate,
    "business_date",
  );
  const farmerCountParams: Array<string | number> = [stallId];
  const farmerCountWhere = appendBusinessDate(
    `stall_id = ? AND status = 'finalized'`,
    farmerCountParams,
    businessDate,
    "business_date",
  );
  return {
    stallId,
    observedAt: input.observedAt,
    workingDate: input.observedAt.slice(0, 10),
    distinctBuyerBillCount: countRows(
      executor,
      `SELECT COUNT(*) AS count FROM trader_bills WHERE ${buyerCountWhere}`,
      buyerCountParams,
    ),
    distinctFarmerBillCount: countRows(
      executor,
      `SELECT COUNT(*) AS count FROM farmer_bills WHERE ${farmerCountWhere}`,
      farmerCountParams,
    ),
    buyerReceived: loadPaidCard(
      executor,
      stallId,
      input.buyerReceived,
      limit,
      "buyer",
      `tb.payment_status = 'fully_paid'`,
      businessDate,
    ),
    buyerRemaining: loadRemainingCard(
      executor,
      stallId,
      input.buyerRemaining,
      limit,
      "buyer",
      businessDate,
    ),
    buyerOpen: loadBuyerOpen(executor, stallId, input.buyerOpen, limit, businessDate),
    farmerPaid: loadPaidCard(
      executor,
      stallId,
      input.farmerPaid,
      limit,
      "farmer",
      `fb.payment_status = 'fully_paid'`,
      businessDate,
    ),
    farmerRemaining: loadRemainingCard(
      executor,
      stallId,
      input.farmerRemaining,
      limit,
      "farmer",
      businessDate,
    ),
    farmerAdvances: loadFarmerAdvances(
      executor,
      stallId,
      input.farmerRemaining,
      limit,
      businessDate,
    ),
    farmerOpen: loadFarmerOpen(executor, stallId, input.farmerOpen, limit, businessDate),
    recentLines: loadRecentLines(executor, stallId, limit, input.recentOffset, businessDate),
  };
}

/** Read-only snapshot. Does not insert bills, payments, ledger rows, or document numbers. */
export function loadBillingStaffDashboard(
  database: LocalDatabase,
  input: LoadBillingStaffDashboardInput,
): BillingStaffDashboardRecord {
  return runInTransaction(database.db, (tx) => readDashboard(tx, input));
}
