import { afterEach, describe, expect, it } from "vitest";

import { billingStaffDashboardResponseSchema } from "@polivo/contracts";
import type { LocalDatabase } from "@polivo/db-local";

/** Same set as BILLING_STAFF_DEFAULT_CAPABILITIES. No payment, report, or sync capability. */
const BILLING_STAFF_CAPABILITIES = [
  "bills.create",
  "bills.edit_draft",
  "bills.finalize",
  "bills.change_selling_price",
  "parties.register_edit",
  "catalog.manage",
  "commission.manage",
  "accounts.view",
  "accounts.opening_prepare",
  "documents.print",
  "documents.reprint",
  "inventory.manage_arrivals",
] as const;

import { buildApp } from "../../apps/stall-service/src/app.ts";
import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import { createTestAuthorizationAdapter } from "../../apps/stall-service/src/testing/test-auth.ts";
import { cleanupTempDatabases, createTempDbPath, initBoundDatabase } from "./helpers/temp-db.ts";

type StallApp = ReturnType<typeof buildApp>;

const openApps: StallApp[] = [];
const NOW = "2026-12-02T08:00:00.000Z";
const DAY = "2026-12-02";

function trackApp(app: StallApp): StallApp {
  openApps.push(app);
  return app;
}

afterEach(async () => {
  while (openApps.length > 0) {
    const app = openApps.pop();
    if (app !== undefined) {
      await app.close();
    }
  }
  cleanupTempDatabases();
});

const AUTH_HEADERS = {
  "x-polivo-device-id": "test-device",
  "x-polivo-device-signed-at": "2026-12-02T08:00:00.000Z",
  "x-polivo-device-signature": "test-signature",
  "x-polivo-session": "test-session-secret",
};

function run(local: LocalDatabase, sql: string, params: Array<string | number | null> = []): void {
  local.db.prepare(sql).run(...params);
}

function count(local: LocalDatabase, table: string): number {
  const row = local.db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as {
    count: number | bigint;
  };
  return typeof row.count === "bigint" ? Number(row.count) : row.count;
}

function snapshot(local: LocalDatabase): Record<string, number> {
  const sequence = local.db
    .prepare(`SELECT COALESCE(SUM(next_value), 0) AS total FROM bill_sequences`)
    .get() as { total: number | bigint };
  return {
    sales: count(local, "sales"),
    payments: count(local, "payments"),
    paymentAllocations: count(local, "payment_allocations"),
    ledgerEntries: count(local, "ledger_entries"),
    ledgerPostings: count(local, "ledger_postings"),
    syncOutbox: count(local, "sync_outbox"),
    traderBills: count(local, "trader_bills"),
    farmerBills: count(local, "farmer_bills"),
    billSequenceTotal: typeof sequence.total === "bigint" ? Number(sequence.total) : sequence.total,
  };
}

function seedDashboardFixture(local: LocalDatabase): void {
  run(
    local,
    `INSERT INTO traders (id, stall_id, short_code, display_name, is_active, created_at, updated_at)
     VALUES ('buyer-ka', 'stall-1', 'KA', 'Buyer KA', 1, ?, ?)`,
    [NOW, NOW],
  );
  run(
    local,
    `INSERT INTO traders (id, stall_id, short_code, display_name, is_active, created_at, updated_at)
     VALUES ('buyer-other', 'stall-2', 'OT', 'Other stall', 1, ?, ?)`,
    [NOW, NOW],
  );
  run(
    local,
    `INSERT INTO farmers (id, stall_id, short_code, display_name, is_active, created_at, updated_at)
     VALUES ('farmer-fa', 'stall-1', 'FA', 'Farmer FA', 1, ?, ?)`,
    [NOW, NOW],
  );
  run(
    local,
    `INSERT INTO vegetables (id, stall_id, short_code, display_name, is_active, created_at, updated_at)
     VALUES ('veg-carrot', 'stall-1', 'CARROT', 'Carrot', 1, ?, ?)`,
    [NOW, NOW],
  );

  const sales = [
    ["sale-partial", "finalized"],
    ["sale-paid", "finalized"],
    ["sale-unpaid", "finalized"],
    ["sale-unissued", "finalized"],
    ["sale-draft-a", "draft"],
    ["sale-draft-b", "draft"],
  ] as const;
  for (const [id, status] of sales) {
    run(
      local,
      `INSERT INTO sales (
         id, stall_id, trader_id, trader_short_code, trader_display_name,
         business_date, status, revision, finalized_at, created_at, updated_at
       ) VALUES (?, 'stall-1', 'buyer-ka', 'KA', 'Buyer KA', ?, ?, 1, ?, ?, ?)`,
      [id, DAY, status, status === "finalized" ? NOW : null, NOW, NOW],
    );
  }
  run(
    local,
    `INSERT INTO sales (
       id, stall_id, trader_id, business_date, status, revision, finalized_at, created_at, updated_at
     ) VALUES ('sale-other', 'stall-2', 'buyer-other', ?, 'finalized', 1, ?, ?, ?)`,
    [DAY, NOW, NOW, NOW],
  );
  // ADR 0029: one draft carries a human-readable reference; the other stays legacy (NULL).
  run(local, `UPDATE sales SET draft_reference = 'D-00007' WHERE id = 'sale-draft-a'`, []);

  const lines = [
    ["line-partial", "sale-partial", 20_000_000],
    ["line-paid", "sale-paid", 0],
    ["line-unpaid", "sale-unpaid", 0],
    ["line-unissued", "sale-unissued", 1_500_000],
  ] as const;
  for (const [id, saleId, farmerReceives] of lines) {
    const withFarmer = id === "line-partial" || id === "line-unissued";
    run(
      local,
      `INSERT INTO sale_lines (
         id, stall_id, sale_id, vegetable_id, line_order, unit_price_per_kg_minor,
         packaging_weight_hundredths, line_sale_amount_minor, farmer_id, farmer_short_code,
         farmer_display_name, vegetable_short_code, net_weight_hundredths, farmer_receives_minor
       ) VALUES (?, 'stall-1', ?, 'veg-carrot', 1, 10000, 0, ?, ?, ?, ?, 'CARROT', 1000, ?)`,
      [
        id,
        saleId,
        farmerReceives,
        withFarmer ? "farmer-fa" : null,
        withFarmer ? "FA" : null,
        withFarmer ? "Farmer FA" : null,
        farmerReceives,
      ],
    );
  }

  const buyerBills = [
    ["tb-partial", "sale-partial", "T-444445", 10_000_000, "partially_paid"],
    ["tb-paid", "sale-paid", "T-444444", 10_000_000, "fully_paid"],
    ["tb-unpaid", "sale-unpaid", "T-444446", 10_000_000, "unpaid"],
  ] as const;
  for (const [id, saleId, billNumber, total, paymentStatus] of buyerBills) {
    run(
      local,
      `INSERT INTO trader_bills (
         id, stall_id, sale_id, trader_id, trader_short_code, trader_display_name,
         bill_number, business_date, status, revision, total_amount_minor, payment_status,
         commission_policy_id, commission_version_id, calculation_fingerprint, posting_id,
         total_commission_minor, total_farmer_receives_minor, finalized_at, created_at, updated_at
       ) VALUES (
         ?, 'stall-1', ?, 'buyer-ka', 'KA', 'Buyer KA',
         ?, ?, 'finalized', 1, ?, ?,
         'policy-1', 'version-1', 'fingerprint-1', ?,
         0, 0, ?, ?, ?
       )`,
      [id, saleId, billNumber, DAY, total, paymentStatus, `posting-bill-${id}`, NOW, NOW, NOW],
    );
  }
  run(
    local,
    `INSERT INTO trader_bills (
       id, stall_id, sale_id, trader_id, trader_short_code, trader_display_name,
       bill_number, business_date, status, revision, total_amount_minor, payment_status,
       commission_policy_id, commission_version_id, calculation_fingerprint, posting_id,
       total_commission_minor, total_farmer_receives_minor, finalized_at, created_at, updated_at
     ) VALUES (
       'tb-other', 'stall-2', 'sale-other', 'buyer-other', 'OT', 'Other stall',
       'T-999999', ?, 'finalized', 1, 100, 'unpaid',
       'policy-1', 'version-1', 'fingerprint-1', 'posting-other',
       0, 0, ?, ?, ?
     )`,
    [DAY, NOW, NOW, NOW],
  );

  const farmerBills = [
    ["fb-partial", "F-200001", 20_000_000, "partially_paid"],
    ["fb-unpaid", "F-200002", 3_000_000, "unpaid"],
  ] as const;
  for (const [id, billNumber, total, paymentStatus] of farmerBills) {
    run(
      local,
      `INSERT INTO farmer_bills (
         id, stall_id, farmer_id, farmer_short_code, farmer_display_name, bill_number,
         business_date, status, revision, covered_business_date_from, covered_business_date_to,
         total_sale_amount_minor, total_commission_minor, total_farmer_receives_minor,
         total_amount_minor, payment_status, selection_fingerprint, finalized_at, created_at, updated_at
       ) VALUES (
         ?, 'stall-1', 'farmer-fa', 'FA', 'Farmer FA', ?,
         ?, 'finalized', 1, ?, ?,
         ?, 0, ?,
         ?, ?, 'selection-1', ?, ?, ?
       )`,
      [id, billNumber, DAY, DAY, DAY, total, total, total, paymentStatus, NOW, NOW, NOW],
    );
  }
  run(
    local,
    `INSERT INTO farmer_bill_lines (
       id, stall_id, farmer_bill_id, sale_id, sale_line_id, line_order, business_date,
       vegetable_id, vegetable_short_code, vegetable_display_name, package_count,
       net_weight_hundredths, unit_price_per_kg_minor, sale_amount_minor,
       commission_amount_minor, farmer_receives_minor, created_at
     ) VALUES (
       'fbl-partial', 'stall-1', 'fb-partial', 'sale-partial', 'line-partial', 1, ?,
       'veg-carrot', 'CARROT', 'Carrot', 1,
       1000, 10000, 20000000, 0, 20000000, ?
     )`,
    [DAY, NOW],
  );
  run(
    local,
    `INSERT INTO farmer_bill_lines (
       id, stall_id, farmer_bill_id, sale_id, sale_line_id, line_order, business_date,
       vegetable_id, vegetable_short_code, vegetable_display_name, package_count,
       net_weight_hundredths, unit_price_per_kg_minor, sale_amount_minor,
       commission_amount_minor, farmer_receives_minor, created_at
     ) VALUES (
       'fbl-unpaid', 'stall-1', 'fb-unpaid', 'sale-unpaid', 'line-unpaid', 1, ?,
       'veg-carrot', 'CARROT', 'Carrot', 1,
       1000, 10000, 3000000, 0, 3000000, ?
     )`,
    [DAY, NOW],
  );

  const payments = [
    ["pay-partial", "trader", "buyer-ka", 8_000_000, "R-1"],
    ["pay-full", "trader", "buyer-ka", 10_000_000, "R-2"],
    ["pay-farmer", "farmer", "farmer-fa", 5_000_000, "P-1"],
    ["pay-advance", "farmer", "farmer-fa", 500_000, "P-ADV"],
  ] as const;
  for (const [id, kind, partyId, amount, reference] of payments) {
    run(
      local,
      `INSERT INTO ledger_postings (
         id, stall_id, source_type, source_id, financial_event_type, event_sequence,
         business_date, recorded_at, actor_staff_id, currency
       ) VALUES (?, 'stall-1', 'payment', ?, 'payment_posted', 1, ?, ?, 'staff-1', 'LKR')`,
      [`posting-${id}`, id, DAY, NOW],
    );
    run(
      local,
      `INSERT INTO payments (
         id, stall_id, party_kind, farmer_id, trader_id, direction, method, amount_minor,
         business_date, reference_number, status, paid_at, recorded_at, actor_staff_id,
         posting_id, created_at
       ) VALUES (
         ?, 'stall-1', ?, ?, ?, ?, 'cash', ?,
         ?, ?, 'posted', ?, ?, 'staff-1', ?, ?
       )`,
      [
        id,
        kind,
        kind === "farmer" ? partyId : null,
        kind === "trader" ? partyId : null,
        kind === "trader" ? "receive" : "pay",
        amount,
        DAY,
        reference,
        NOW,
        NOW,
        `posting-${id}`,
        NOW,
      ],
    );
  }
  run(
    local,
    `INSERT INTO payment_allocations (
       id, stall_id, payment_id, obligation_kind, trader_bill_id, applied_amount_minor, status, created_at
     ) VALUES ('alloc-partial', 'stall-1', 'pay-partial', 'trader_bill', 'tb-partial', 8000000, 'active', ?)`,
    [NOW],
  );
  run(
    local,
    `INSERT INTO payment_allocations (
       id, stall_id, payment_id, obligation_kind, trader_bill_id, applied_amount_minor, status, created_at
     ) VALUES ('alloc-full', 'stall-1', 'pay-full', 'trader_bill', 'tb-paid', 10000000, 'active', ?)`,
    [NOW],
  );
  run(
    local,
    `INSERT INTO payment_allocations (
       id, stall_id, payment_id, obligation_kind, sale_line_id, farmer_bill_id,
       applied_amount_minor, status, created_at
     ) VALUES (
       'alloc-farmer', 'stall-1', 'pay-farmer', 'farmer_sale_line', 'line-partial', 'fb-partial',
       5000000, 'active', ?
     )`,
    [NOW],
  );
}

describe("billing staff dashboard projection", () => {
  it("returns the stall snapshot and does not insert financial rows", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-dashboard-", "read.sqlite"));
    seedDashboardFixture(local);
    const before = snapshot(local);
    const app = trackApp(
      buildTestApp({
        database: local,
        now: () => NOW,
        authorization: createTestAuthorizationAdapter({
          principal: {
            actorRef: "billing-staff",
            deviceRef: "test-device",
            capabilities: new Set(BILLING_STAFF_CAPABILITIES),
          },
        }),
      }),
    );

    const response = await app.inject({
      method: "GET",
      url: "/billing-staff/dashboard",
      headers: AUTH_HEADERS,
    });
    expect(response.statusCode).toBe(200);
    const parsed = billingStaffDashboardResponseSchema.safeParse(response.json());
    expect(parsed.success).toBe(true);
    if (!parsed.success) {
      return;
    }
    const body = parsed.data;
    expect(body.stallId).toBe("stall-1");
    expect(body.observedAt).toBe(NOW);
    expect(body.workingDate).toBe("2026-12-02");
    expect(body.distinctBuyerBillCount).toBe(3);
    expect(body.distinctFarmerBillCount).toBe(2);

    const received = body.buyerReceived.items.find((row) => row.billId === "tb-paid");
    const partialCredit = body.buyerRemaining.items.find((row) => row.billId === "tb-partial");
    const unpaidCredit = body.buyerRemaining.items.find((row) => row.billId === "tb-unpaid");
    expect(received?.settledAmountMinor).toBe(10_000_000);
    expect(received?.settlementLabel).toBe("fully_paid");
    expect(partialCredit?.remainingAmountMinor).toBe(2_000_000);
    expect(partialCredit?.settlementLabel).toBe("partially_paid");
    expect(unpaidCredit?.remainingAmountMinor).toBe(10_000_000);
    expect(unpaidCredit?.settlementLabel).toBe("unpaid");
    expect(body.buyerReceived.items.some((row) => row.billId === "tb-partial")).toBe(false);
    expect(body.buyerRemaining.items.some((row) => row.billId === "tb-paid")).toBe(false);
    expect(body.buyerOpen.items.some((row) => row.recordId === "tb-paid")).toBe(false);
    expect(body.buyerOpen.items.some((row) => row.recordId === "tb-unpaid")).toBe(false);
    expect(body.buyerReceived.items.reduce((sum, row) => sum + row.settledAmountMinor, 0)).toBe(
      10_000_000,
    );

    const drafts = body.buyerOpen.items.filter((row) => row.recordKind === "draft");
    expect(drafts.map((row) => row.recordId).sort()).toEqual(["sale-draft-a", "sale-draft-b"]);
    expect(drafts.every((row) => row.billNumber === null && row.amountMinor === null)).toBe(true);
    expect(drafts.find((row) => row.recordId === "sale-draft-a")?.draftReference).toBe("D-00007");
    expect(drafts.find((row) => row.recordId === "sale-draft-b")?.draftReference).toBe(
      "sale-draft-b",
    );

    const unpaidCreditOnOpen = body.buyerOpen.items.find((row) => row.recordId === "tb-unpaid");
    expect(unpaidCreditOnOpen).toBeUndefined();

    expect(body.farmerOpen.items.some((row) => row.recordId === "fb-partial")).toBe(false);
    expect(body.farmerPaid.items).toHaveLength(0);
    expect(body.farmerOpen.items.some((row) => row.recordId === "fb-unpaid")).toBe(false);
    const advance = body.farmerAdvances.items.find((row) => row.paymentId === "pay-advance");
    expect(advance?.partyShortCode).toBe("FA");
    expect(advance?.referenceNumber).toBe("P-ADV");
    expect(advance?.unappliedAmountMinor).toBe(500_000);
    expect(body.farmerAdvances.items.some((row) => row.paymentId === "pay-farmer")).toBe(false);

    const unissued = body.farmerOpen.items.find((row) => row.recordId === "line-unissued");
    expect(unissued?.recordKind).toBe("unissued_entitlement");
    expect(unissued?.billNumber).toBeNull();
    expect(unissued?.draftReference).toBe("Unissued · 1 line");
    expect(unissued?.settlementLabel).toBe("unissued_entitlement");

    const recent = body.recentLines.items.find((row) => row.saleLineId === "line-unissued");
    expect(recent?.saleId).toBe("sale-unissued");
    expect(recent?.billNumber).toBeNull();
    expect(recent?.rentSupported).toBe(true);
    expect(recent?.packagingRentMinor).toBe(0);

    expect(JSON.stringify(body)).not.toContain("stall-2");
    expect(JSON.stringify(body)).not.toContain("T-999999");
    expect(snapshot(local)).toEqual(before);

    const searched = await app.inject({
      method: "GET",
      url: "/billing-staff/dashboard?buyerReceivedSearch=t-444445&buyerRemainingSearch=t-444445&buyerOpenSearch=ka",
      headers: AUTH_HEADERS,
    });
    expect(searched.statusCode).toBe(200);
    const searchedBody = billingStaffDashboardResponseSchema.parse(searched.json());
    expect(searchedBody.buyerReceived.items).toHaveLength(0);
    expect(searchedBody.buyerRemaining.items.map((row) => row.billId)).toEqual(["tb-partial"]);
    const openDrafts = searchedBody.buyerOpen.items.filter((row) => row.recordKind === "draft");
    expect(openDrafts).toHaveLength(2);
    expect(new Set(openDrafts.map((row) => row.recordId)).size).toBe(2);
    expect(snapshot(local)).toEqual(before);

    const foreign = await app.inject({
      method: "GET",
      url: "/billing-staff/dashboard?stallId=stall-2",
      headers: AUTH_HEADERS,
    });
    expect(foreign.statusCode).toBe(400);
    expect(snapshot(local)).toEqual(before);
  });

  it("keeps a still-owing farmer bill on Unpaid when that farmer has no leftover advance", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-dashboard-", "no-advance.sqlite"));
    seedDashboardFixture(local);
    run(
      local,
      `INSERT INTO farmers (id, stall_id, short_code, display_name, is_active, created_at, updated_at)
       VALUES ('farmer-fc', 'stall-1', 'FC', 'Farmer FC', 1, ?, ?)`,
      [NOW, NOW],
    );
    run(
      local,
      `INSERT INTO sales (
         id, stall_id, trader_id, trader_short_code, trader_display_name,
         business_date, status, revision, finalized_at, created_at, updated_at
       ) VALUES ('sale-fc-unpaid', 'stall-1', 'buyer-ka', 'KA', 'Buyer KA', ?, 'finalized', 1, ?, ?, ?)`,
      [DAY, NOW, NOW, NOW],
    );
    run(
      local,
      `INSERT INTO sale_lines (
         id, stall_id, sale_id, vegetable_id, line_order, unit_price_per_kg_minor,
         packaging_weight_hundredths, line_sale_amount_minor, farmer_id, farmer_short_code,
         farmer_display_name, vegetable_short_code, net_weight_hundredths, farmer_receives_minor
       ) VALUES ('line-fc-unpaid', 'stall-1', 'sale-fc-unpaid', 'veg-carrot', 1, 10000, 0, 4000000, 'farmer-fc', 'FC', 'Farmer FC', 'CARROT', 1000, 4000000)`,
    );
    run(
      local,
      `INSERT INTO farmer_bills (
         id, stall_id, farmer_id, farmer_short_code, farmer_display_name, bill_number,
         business_date, status, revision, covered_business_date_from, covered_business_date_to,
         total_sale_amount_minor, total_commission_minor, total_farmer_receives_minor,
         total_amount_minor, payment_status, selection_fingerprint, finalized_at, created_at, updated_at
       ) VALUES (
         'fb-fc-unpaid', 'stall-1', 'farmer-fc', 'FC', 'Farmer FC', 'F-200003',
         ?, 'finalized', 1, ?, ?,
         4000000, 0, 4000000,
         4000000, 'unpaid', 'selection-fc', ?, ?, ?
       )`,
      [DAY, DAY, DAY, NOW, NOW, NOW],
    );
    run(
      local,
      `INSERT INTO farmer_bill_lines (
         id, stall_id, farmer_bill_id, sale_id, sale_line_id, line_order, business_date,
         vegetable_id, vegetable_short_code, vegetable_display_name, package_count,
         net_weight_hundredths, unit_price_per_kg_minor, sale_amount_minor,
         commission_amount_minor, farmer_receives_minor, created_at
       ) VALUES (
         'fbl-fc-unpaid', 'stall-1', 'fb-fc-unpaid', 'sale-fc-unpaid', 'line-fc-unpaid', 1, ?,
         'veg-carrot', 'CARROT', 'Carrot', 1,
         1000, 10000, 4000000, 0, 4000000, ?
       )`,
      [DAY, NOW],
    );

    const app = trackApp(
      buildTestApp({
        database: local,
        now: () => NOW,
        authorization: createTestAuthorizationAdapter({
          principal: {
            actorRef: "billing-staff",
            deviceRef: "test-device",
            capabilities: new Set(BILLING_STAFF_CAPABILITIES),
          },
        }),
      }),
    );
    const response = await app.inject({
      method: "GET",
      url: "/billing-staff/dashboard",
      headers: AUTH_HEADERS,
    });
    expect(response.statusCode).toBe(200);
    const body = billingStaffDashboardResponseSchema.parse(response.json());
    const unpaid = body.farmerOpen.items.find((row) => row.recordId === "fb-fc-unpaid");
    expect(unpaid?.recordKind).toBe("unpaid_bill");
    expect(unpaid?.partyShortCode).toBe("FC");
    expect(unpaid?.amountMinor).toBe(4_000_000);
    expect(body.farmerOpen.items.some((row) => row.recordId === "fb-unpaid")).toBe(false);
    expect(body.farmerAdvances.items.some((row) => row.paymentId === "pay-advance")).toBe(true);
  });

  it("maps empty dashboard draft references without weakening the draft-reference contract", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-dashboard-", "empty-draft.sqlite"));
    seedDashboardFixture(local);
    run(local, `UPDATE sales SET draft_reference = '' WHERE id = 'sale-draft-b'`, []);
    const app = trackApp(
      buildTestApp({
        database: local,
        now: () => NOW,
        authorization: createTestAuthorizationAdapter({
          principal: {
            actorRef: "billing-staff",
            deviceRef: "test-device",
            capabilities: new Set(BILLING_STAFF_CAPABILITIES),
          },
        }),
      }),
    );

    const emptyMapped = await app.inject({
      method: "GET",
      url: "/billing-staff/dashboard",
      headers: AUTH_HEADERS,
    });
    expect(emptyMapped.statusCode).toBe(200);
    const emptyBody = billingStaffDashboardResponseSchema.parse(emptyMapped.json());
    expect(
      emptyBody.buyerOpen.items.find((row) => row.recordId === "sale-draft-b")?.draftReference,
    ).toBe("sale-draft-b");
    expect(
      emptyBody.recentLines.items.find((row) => row.saleId === "sale-unissued")?.draftReference,
    ).toBeNull();

    run(local, `UPDATE sales SET draft_reference = NULL WHERE id = 'sale-draft-b'`, []);
    run(local, `UPDATE sales SET draft_reference = '' WHERE id = 'sale-unissued'`, []);
    const emptyRecent = await app.inject({
      method: "GET",
      url: "/billing-staff/dashboard",
      headers: AUTH_HEADERS,
    });
    expect(emptyRecent.statusCode).toBe(200);
    const emptyRecentBody = billingStaffDashboardResponseSchema.parse(emptyRecent.json());
    expect(
      emptyRecentBody.recentLines.items.find((row) => row.saleId === "sale-unissued")
        ?.draftReference,
    ).toBeNull();

    run(local, `UPDATE sales SET draft_reference = 'legacy-draft' WHERE id = 'sale-unissued'`, []);
    const rejected = await app.inject({
      method: "GET",
      url: "/billing-staff/dashboard",
      headers: AUTH_HEADERS,
    });
    expect(rejected.statusCode).toBe(500);
    expect(rejected.json()).toMatchObject({
      code: "INTERNAL_ERROR",
    });
    expect(String(rejected.json().message)).toMatch(
      /^Dashboard projection did not match the contract at recentLines\.items\.\d+\.draftReference\.$/,
    );
  });

  it("rejects a cashier without writing rows", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-dashboard-", "deny.sqlite"));
    seedDashboardFixture(local);
    const before = snapshot(local);
    const app = trackApp(
      buildTestApp({
        database: local,
        authorization: createTestAuthorizationAdapter({
          principal: {
            actorRef: "cashier",
            deviceRef: "test-device",
            capabilities: new Set(["accounts.view"]),
          },
        }),
      }),
    );
    const denied = await app.inject({
      method: "GET",
      url: "/billing-staff/dashboard",
      headers: AUTH_HEADERS,
    });
    expect(denied.statusCode).toBe(403);
    expect(snapshot(local)).toEqual(before);
  });

  it("groups finalized unissued lines per farmer/date and surfaces draft-only farmers", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-dashboard-", "farmer-group.sqlite"));
    seedDashboardFixture(local);
    // Add a second finalized unbilled line for farmer-fa on the same date.
    run(
      local,
      `INSERT INTO sale_lines (
         id, stall_id, sale_id, vegetable_id, line_order, unit_price_per_kg_minor,
         packaging_weight_hundredths, line_sale_amount_minor, farmer_id, farmer_short_code,
         farmer_display_name, vegetable_short_code, net_weight_hundredths, farmer_receives_minor
       ) VALUES ('line-unissued-2', 'stall-1', 'sale-unissued', 'veg-carrot', 2, 10000, 0, 500000, 'farmer-fa', 'FA', 'Farmer FA', 'CARROT', 500, 500000)`,
    );
    // Add a second farmer who only appears on open buyer draft sale-draft-a (D-00007).
    run(
      local,
      `INSERT INTO farmers (id, stall_id, short_code, display_name, is_active, created_at, updated_at)
       VALUES ('farmer-fb', 'stall-1', 'FB', 'Farmer FB', 1, ?, ?)`,
      [NOW, NOW],
    );
    run(
      local,
      `INSERT INTO sale_lines (
         id, stall_id, sale_id, vegetable_id, line_order, unit_price_per_kg_minor,
         packaging_weight_hundredths, farmer_id
       ) VALUES ('line-draft-fb', 'stall-1', 'sale-draft-a', 'veg-carrot', 1, 10000, 0, 'farmer-fb')`,
    );

    const app = trackApp(
      buildTestApp({
        database: local,
        now: () => NOW,
        authorization: createTestAuthorizationAdapter({
          principal: {
            actorRef: "billing-staff",
            deviceRef: "test-device",
            capabilities: new Set(BILLING_STAFF_CAPABILITIES),
          },
        }),
      }),
    );

    const response = await app.inject({
      method: "GET",
      url: "/billing-staff/dashboard",
      headers: AUTH_HEADERS,
    });
    expect(response.statusCode).toBe(200);
    const body = billingStaffDashboardResponseSchema.parse(response.json());

    const faUnissued = body.farmerOpen.items.filter(
      (row) => row.partyId === "farmer-fa" && row.recordKind === "unissued_entitlement",
    );
    expect(faUnissued).toHaveLength(1);
    expect(faUnissued[0]?.draftReference).toBe("Unissued · 2 lines");
    expect(faUnissued[0]?.amountMinor).toBe(2_000_000);

    const fbDraft = body.farmerOpen.items.find((row) => row.partyId === "farmer-fb");
    expect(fbDraft?.recordKind).toBe("unissued_entitlement");
    expect(fbDraft?.draftReference).toBe("Unissued · 1 line");
    expect(fbDraft?.amountMinor).toBeNull();
  });

  it("filters counts, all cards, and recent lines by businessDate while keeping workingDate authoritative", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-dashboard-", "date-filter.sqlite"));
    seedDashboardFixture(local);
    // Insert dedicated yesterday records (finalized sales are immutable by trigger).
    const YESTERDAY = "2026-12-01";
    const YESTERDAY_AT = "2026-12-01T08:00:00.000Z";
    run(
      local,
      `INSERT INTO sales (
         id, stall_id, trader_id, trader_short_code, trader_display_name,
         business_date, status, revision, finalized_at, created_at, updated_at
       ) VALUES ('sale-y-paid', 'stall-1', 'buyer-ka', 'KA', 'Buyer KA', ?, 'finalized', 1, ?, ?, ?)`,
      [YESTERDAY, YESTERDAY_AT, YESTERDAY_AT, YESTERDAY_AT],
    );
    run(
      local,
      `INSERT INTO sales (
         id, stall_id, trader_id, trader_short_code, trader_display_name,
         business_date, status, revision, finalized_at, created_at, updated_at
       ) VALUES ('sale-y-draft', 'stall-1', 'buyer-ka', 'KA', 'Buyer KA', ?, 'draft', 1, NULL, ?, ?)`,
      [YESTERDAY, YESTERDAY_AT, YESTERDAY_AT],
    );
    run(
      local,
      `INSERT INTO sale_lines (
         id, stall_id, sale_id, vegetable_id, line_order, unit_price_per_kg_minor,
         packaging_weight_hundredths, line_sale_amount_minor, farmer_id, farmer_short_code,
         farmer_display_name, vegetable_short_code, net_weight_hundredths, farmer_receives_minor
       ) VALUES ('line-y-unissued', 'stall-1', 'sale-y-paid', 'veg-carrot', 1, 10000, 0, 500000, 'farmer-fa', 'FA', 'Farmer FA', 'CARROT', 500, 500000)`,
    );
    run(
      local,
      `INSERT INTO sale_lines (
         id, stall_id, sale_id, vegetable_id, line_order, unit_price_per_kg_minor,
         packaging_weight_hundredths, line_sale_amount_minor, farmer_id, farmer_short_code,
         farmer_display_name, vegetable_short_code, net_weight_hundredths, farmer_receives_minor
       ) VALUES ('line-y-billed', 'stall-1', 'sale-y-paid', 'veg-carrot', 2, 10000, 0, 500000, 'farmer-fa', 'FA', 'Farmer FA', 'CARROT', 500, 500000)`,
    );
    run(
      local,
      `INSERT INTO trader_bills (
         id, stall_id, sale_id, trader_id, trader_short_code, trader_display_name,
         bill_number, business_date, status, revision, total_amount_minor, payment_status,
         commission_policy_id, commission_version_id, calculation_fingerprint, posting_id,
         total_commission_minor, total_farmer_receives_minor, finalized_at, created_at, updated_at
       ) VALUES (
         'tb-y-unpaid', 'stall-1', 'sale-y-paid', 'buyer-ka', 'KA', 'Buyer KA',
         'T-444400', ?, 'finalized', 1, 1000000, 'unpaid',
         'policy-1', 'version-1', 'fingerprint-y', 'posting-bill-tb-y-unpaid',
         0, 0, ?, ?, ?
       )`,
      [YESTERDAY, YESTERDAY_AT, YESTERDAY_AT, YESTERDAY_AT],
    );
    run(
      local,
      `INSERT INTO farmer_bills (
         id, stall_id, farmer_id, farmer_short_code, farmer_display_name, bill_number,
         business_date, status, revision, covered_business_date_from, covered_business_date_to,
         total_sale_amount_minor, total_commission_minor, total_farmer_receives_minor,
         total_amount_minor, payment_status, selection_fingerprint, finalized_at, created_at, updated_at
       ) VALUES (
         'fb-y-unpaid', 'stall-1', 'farmer-fa', 'FA', 'Farmer FA', 'F-200000',
         ?, 'finalized', 1, ?, ?,
         500000, 0, 500000,
         500000, 'unpaid', 'selection-y', ?, ?, ?
       )`,
      [YESTERDAY, YESTERDAY, YESTERDAY, YESTERDAY_AT, YESTERDAY_AT, YESTERDAY_AT],
    );
    run(
      local,
      `INSERT INTO farmer_bill_lines (
         id, stall_id, farmer_bill_id, sale_id, sale_line_id, line_order, business_date,
         vegetable_id, vegetable_short_code, vegetable_display_name, package_count,
         net_weight_hundredths, unit_price_per_kg_minor, sale_amount_minor,
         commission_amount_minor, farmer_receives_minor, created_at
       ) VALUES (
         'fbl-y-unpaid', 'stall-1', 'fb-y-unpaid', 'sale-y-paid', 'line-y-billed', 1, ?,
         'veg-carrot', 'CARROT', 'Carrot', 1,
         500, 10000, 500000,
         0, 500000, ?
       )`,
      [YESTERDAY, YESTERDAY_AT],
    );

    const app = trackApp(
      buildTestApp({
        database: local,
        now: () => NOW,
        authorization: createTestAuthorizationAdapter({
          principal: {
            actorRef: "billing-staff",
            deviceRef: "test-device",
            capabilities: new Set(BILLING_STAFF_CAPABILITIES),
          },
        }),
      }),
    );

    const allDates = await app.inject({
      method: "GET",
      url: "/billing-staff/dashboard",
      headers: AUTH_HEADERS,
    });
    expect(allDates.statusCode).toBe(200);
    const allBody = billingStaffDashboardResponseSchema.parse(allDates.json());
    expect(allBody.workingDate).toBe(DAY);
    expect(allBody.distinctBuyerBillCount).toBe(4);
    expect(allBody.distinctFarmerBillCount).toBe(3);

    const todayOnly = await app.inject({
      method: "GET",
      url: "/billing-staff/dashboard?businessDate=today",
      headers: AUTH_HEADERS,
    });
    expect(todayOnly.statusCode).toBe(200);
    const todayBody = billingStaffDashboardResponseSchema.parse(todayOnly.json());
    expect(todayBody.workingDate).toBe(DAY);
    expect(todayBody.distinctBuyerBillCount).toBe(3);
    expect(todayBody.distinctFarmerBillCount).toBe(2);
    expect(todayBody.buyerOpen.items.some((row) => row.recordId === "sale-y-draft")).toBe(false);
    expect(todayBody.buyerOpen.items.some((row) => row.recordId === "tb-y-unpaid")).toBe(false);
    expect(todayBody.farmerOpen.items.some((row) => row.recordId === "fb-y-unpaid")).toBe(false);
    expect(todayBody.recentLines.items.some((row) => row.saleId === "sale-y-paid")).toBe(false);

    const yesterdayOnly = await app.inject({
      method: "GET",
      url: `/billing-staff/dashboard?businessDate=${YESTERDAY}`,
      headers: AUTH_HEADERS,
    });
    expect(yesterdayOnly.statusCode).toBe(200);
    const yBody = billingStaffDashboardResponseSchema.parse(yesterdayOnly.json());
    expect(yBody.workingDate).toBe(DAY);
    expect(yBody.distinctBuyerBillCount).toBe(1);
    expect(yBody.distinctFarmerBillCount).toBe(1);
    expect(yBody.buyerReceived.items).toHaveLength(0);
    expect(yBody.buyerRemaining.items.map((row) => row.billId)).toEqual(["tb-y-unpaid"]);
    expect(yBody.buyerRemaining.items[0]?.settlementLabel).toBe("unpaid");
    expect(yBody.buyerOpen.items.map((row) => row.recordId)).toEqual(["sale-y-draft"]);
    expect(yBody.farmerPaid.items).toHaveLength(0);
    expect(yBody.farmerAdvances.items).toHaveLength(0);
    expect(yBody.farmerRemaining.items).toHaveLength(0);
    expect(yBody.farmerOpen.items.map((row) => row.recordKind).sort()).toEqual([
      "unissued_entitlement",
      "unpaid_bill",
    ]);
    expect(yBody.recentLines.items.map((row) => row.saleId)).toEqual([
      "sale-y-paid",
      "sale-y-paid",
    ]);
    expect(yBody.recentLines.items.every((row) => row.businessDate === YESTERDAY)).toBe(true);

    const emptyDay = await app.inject({
      method: "GET",
      url: "/billing-staff/dashboard?businessDate=2026-11-30",
      headers: AUTH_HEADERS,
    });
    expect(emptyDay.statusCode).toBe(200);
    const emptyBody = billingStaffDashboardResponseSchema.parse(emptyDay.json());
    expect(emptyBody.workingDate).toBe(DAY);
    expect(emptyBody.distinctBuyerBillCount).toBe(0);
    expect(emptyBody.distinctFarmerBillCount).toBe(0);
    expect(emptyBody.buyerOpen.items).toHaveLength(0);
    expect(emptyBody.farmerOpen.items).toHaveLength(0);
    expect(emptyBody.recentLines.items).toHaveLength(0);
  });

  it("returns the latest lines of the newest finalized bill first", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-dashboard-", "recent-lines.sqlite"));
    run(
      local,
      `INSERT INTO traders (id, stall_id, short_code, display_name, is_active, created_at, updated_at)
       VALUES ('buyer-ka', 'stall-1', 'KA', 'Buyer KA', 1, ?, ?)`,
      [NOW, NOW],
    );
    run(
      local,
      `INSERT INTO vegetables (id, stall_id, short_code, display_name, is_active, created_at, updated_at)
       VALUES ('veg-carrot', 'stall-1', 'CARROT', 'Carrot', 1, ?, ?)`,
      [NOW, NOW],
    );
    const olderAt = "2026-12-02T07:00:00.000Z";
    const newerAt = "2026-12-02T10:00:00.000Z";
    run(
      local,
      `INSERT INTO sales (
         id, stall_id, trader_id, trader_short_code, trader_display_name,
         business_date, status, revision, finalized_at, created_at, updated_at
       ) VALUES ('sale-older', 'stall-1', 'buyer-ka', 'KA', 'Buyer KA', ?, 'finalized', 1, ?, ?, ?)`,
      [DAY, olderAt, olderAt, olderAt],
    );
    run(
      local,
      `INSERT INTO sales (
         id, stall_id, trader_id, trader_short_code, trader_display_name,
         business_date, status, revision, finalized_at, created_at, updated_at
       ) VALUES ('sale-newer', 'stall-1', 'buyer-ka', 'KA', 'Buyer KA', ?, 'finalized', 1, ?, ?, ?)`,
      [DAY, newerAt, newerAt, newerAt],
    );
    for (const lineOrder of [1, 2]) {
      run(
        local,
        `INSERT INTO sale_lines (
           id, stall_id, sale_id, vegetable_id, line_order, unit_price_per_kg_minor,
           packaging_weight_hundredths, line_sale_amount_minor, vegetable_short_code
         ) VALUES (?, 'stall-1', 'sale-older', 'veg-carrot', ?, 10000, 0, 100000, 'CARROT')`,
        [`line-older-${lineOrder}`, lineOrder],
      );
    }
    for (const lineOrder of [1, 3, 2, 4]) {
      run(
        local,
        `INSERT INTO sale_lines (
           id, stall_id, sale_id, vegetable_id, line_order, unit_price_per_kg_minor,
           packaging_weight_hundredths, line_sale_amount_minor, vegetable_short_code
         ) VALUES (?, 'stall-1', 'sale-newer', 'veg-carrot', ?, 10000, 0, 100000, 'CARROT')`,
        [`line-newer-${lineOrder}`, lineOrder],
      );
    }

    const app = trackApp(
      buildTestApp({
        database: local,
        now: () => NOW,
        authorization: createTestAuthorizationAdapter({
          principal: {
            actorRef: "billing-staff",
            deviceRef: "test-device",
            capabilities: new Set(BILLING_STAFF_CAPABILITIES),
          },
        }),
      }),
    );
    const response = await app.inject({
      method: "GET",
      url: "/billing-staff/dashboard?businessDate=today",
      headers: AUTH_HEADERS,
    });
    expect(response.statusCode).toBe(200);
    const body = billingStaffDashboardResponseSchema.parse(response.json());
    expect(body.recentLines.items.slice(0, 3).map((row) => row.saleLineId)).toEqual([
      "line-newer-4",
      "line-newer-3",
      "line-newer-2",
    ]);
    expect(body.recentLines.items[3]?.saleLineId).toBe("line-newer-1");
    expect(body.recentLines.items[4]?.saleLineId).toBe("line-older-2");
  });
});
