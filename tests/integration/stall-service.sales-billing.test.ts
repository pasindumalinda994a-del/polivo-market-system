import { afterEach, describe, expect, it } from "vitest";

import { buildApp } from "../../apps/stall-service/src/app.ts";
import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import { createTestAuthorizationAdapter } from "../../apps/stall-service/src/testing/test-auth.ts";
import { cleanupTempDatabases, createTempDbPath, initBoundDatabase } from "./helpers/temp-db.ts";

type StallApp = ReturnType<typeof buildApp>;

const openApps: StallApp[] = [];

afterEach(async () => {
  while (openApps.length > 0) {
    const app = openApps.pop();
    if (app !== undefined) {
      await app.close();
    }
  }
  cleanupTempDatabases();
});

function trackApp(app: StallApp): StallApp {
  openApps.push(app);
  return app;
}

const AUTH_HEADERS = {
  "x-polivo-device-id": "test-device",
  "x-polivo-device-signed-at": "2026-11-10T08:00:00.000Z",
  "x-polivo-device-signature": "test-signature",
  "x-polivo-session": "test-session-secret",
};

function mutationHeaders(idempotencyKey: string): Record<string, string> {
  return { ...AUTH_HEADERS, "idempotency-key": idempotencyKey };
}

const TEST_BANDS = [
  {
    id: "band-low",
    minPricePerKgMinor: 0,
    maxPricePerKgMinor: 19_999,
    ratePerKgMinor: 500,
  },
  {
    id: "band-mid",
    minPricePerKgMinor: 20_000,
    maxPricePerKgMinor: 40_000,
    ratePerKgMinor: 1_500,
  },
  {
    id: "band-high",
    minPricePerKgMinor: 40_001,
    maxPricePerKgMinor: null,
    ratePerKgMinor: 5_000,
  },
];

async function seedCatalog(app: StallApp): Promise<{
  farmerId: string;
  traderId: string;
  vegetableId: string;
  packageTypeId: string;
}> {
  const farmer = await app.inject({
    method: "POST",
    url: "/farmers",
    payload: { shortCode: "F1", displayName: "Farmer One" },
    headers: mutationHeaders("seed-farmer"),
  });
  expect(farmer.statusCode).toBe(201);

  const buyer = await app.inject({
    method: "POST",
    url: "/buyers",
    payload: { shortCode: "B1", displayName: "Buyer One" },
    headers: mutationHeaders("seed-buyer"),
  });
  expect(buyer.statusCode).toBe(201);

  const vegetable = await app.inject({
    method: "POST",
    url: "/vegetables",
    payload: { shortCode: "CARROT", displayName: "Carrot" },
    headers: mutationHeaders("seed-veg"),
  });
  expect(vegetable.statusCode).toBe(201);

  const packageType = await app.inject({
    method: "POST",
    url: "/package-types",
    payload: { shortCode: "BAG", displayName: "Bag" },
    headers: mutationHeaders("seed-pkg"),
  });
  expect(packageType.statusCode).toBe(201);

  const commission = await app.inject({
    method: "POST",
    url: "/commission-policy/activate",
    payload: { expectedRevision: 1, bands: TEST_BANDS },
    headers: mutationHeaders("seed-commission"),
  });
  expect(commission.statusCode).toBe(200);

  return {
    farmerId: farmer.json().id as string,
    traderId: buyer.json().id as string,
    vegetableId: vegetable.json().id as string,
    packageTypeId: packageType.json().id as string,
  };
}

async function openAccounts(app: StallApp, farmerId: string, traderId: string): Promise<void> {
  for (const [partyKind, partyId, key] of [
    ["farmer", farmerId, "open-farmer"],
    ["trader", traderId, "open-trader"],
  ] as const) {
    const draft = await app.inject({
      method: "POST",
      url: "/openings/drafts",
      payload: {
        partyKind,
        partyId,
        direction: partyKind === "farmer" ? "stall_owes_farmer" : "buyer_owes_stall",
        amountMinor: 0,
        cutoffDate: "2026-11-01",
      },
      headers: mutationHeaders(`${key}-prepare`),
    });
    expect(draft.statusCode).toBe(200);
    const posted = await app.inject({
      method: "POST",
      url: `/openings/drafts/${draft.json().id}/post`,
      payload: { expectedRevision: draft.json().revision },
      headers: mutationHeaders(`${key}-post`),
    });
    expect(posted.statusCode).toBe(200);
  }
}

describe("stall-service sales and buyer billing", () => {
  it("creates draft, previews without ledger writes, finalizes idempotently, and rejects stale fingerprints", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-sales-", "flow.sqlite"));
    const app = trackApp(buildTestApp({ database: local }));
    const ids = await seedCatalog(app);
    await openAccounts(app, ids.farmerId, ids.traderId);

    const draftResponse = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: ids.traderId,
        businessDate: "2026-11-10",
        lines: [
          {
            farmerId: ids.farmerId,
            vegetableId: ids.vegetableId,
            packageTypeId: ids.packageTypeId,
            unitPricePerKgMinor: 25_000,
            weights: {
              rows: [
                { rowKey: "a", grossWeightHundredths: 4_000 },
                { rowKey: "b", grossWeightHundredths: 6_000 },
              ],
            },
          },
        ],
      },
      headers: mutationHeaders("sale-create-1"),
    });
    expect(draftResponse.statusCode).toBe(201);
    const draft = draftResponse.json();
    expect(draft.status).toBe("draft");
    expect(draft.revision).toBe(1);
    // ADR 0029: first draft for the stall gets D-00001; no trader number consumed.
    expect(draft.draftReference).toBe("D-00001");
    const traderSequence = local.db
      .prepare(`SELECT next_value FROM bill_sequences WHERE bill_type = 'trader'`)
      .get() as { next_value: number };
    expect(traderSequence.next_value).toBe(444_444);

    const beforePreviewPostings = local.db
      .prepare(`SELECT COUNT(*) AS c FROM ledger_postings WHERE source_type = 'sale'`)
      .get() as { c: number };
    expect(beforePreviewPostings.c).toBe(0);

    const preview = await app.inject({
      method: "POST",
      url: `/sales/drafts/${draft.id}/preview`,
      headers: AUTH_HEADERS,
    });
    expect(preview.statusCode).toBe(200);
    const previewBody = preview.json();
    expect(previewBody.draftReference).toBe("D-00001");
    expect(previewBody.readyToFinalize).toBe(true);
    expect(previewBody.totalTraderPaysMinor).toBe(2_500_000);
    expect(previewBody.totalCommissionMinor).toBe(150_000);
    expect(previewBody.calculationFingerprint).toMatch(/^[a-f0-9]{64}$/);

    const afterPreviewPostings = local.db
      .prepare(`SELECT COUNT(*) AS c FROM ledger_postings WHERE source_type = 'sale'`)
      .get() as { c: number };
    expect(afterPreviewPostings.c).toBe(0);

    const stale = await app.inject({
      method: "POST",
      url: `/sales/drafts/${draft.id}/finalize`,
      payload: {
        expectedRevision: draft.revision,
        expectedCalculationFingerprint: "a".repeat(64),
      },
      headers: mutationHeaders("sale-finalize-stale"),
    });
    expect(stale.statusCode).toBe(409);

    const finalized = await app.inject({
      method: "POST",
      url: `/sales/drafts/${draft.id}/finalize`,
      payload: {
        expectedRevision: draft.revision,
        expectedCalculationFingerprint: previewBody.calculationFingerprint,
      },
      headers: mutationHeaders("sale-finalize-1"),
    });
    expect(finalized.statusCode).toBe(200);
    const result = finalized.json();
    expect(result.billNumber).toBe("T-444444");
    expect(result.bill.totalAmountMinor).toBe(2_500_000);

    const retry = await app.inject({
      method: "POST",
      url: `/sales/drafts/${draft.id}/finalize`,
      payload: {
        expectedRevision: draft.revision,
        expectedCalculationFingerprint: previewBody.calculationFingerprint,
      },
      headers: mutationHeaders("sale-finalize-1"),
    });
    expect(retry.statusCode).toBe(200);
    expect(retry.json().billNumber).toBe("T-444444");
    expect(retry.json().traderBillId).toBe(result.traderBillId);

    const secondKey = await app.inject({
      method: "POST",
      url: `/sales/drafts/${draft.id}/finalize`,
      payload: {
        expectedRevision: draft.revision,
        expectedCalculationFingerprint: previewBody.calculationFingerprint,
      },
      headers: mutationHeaders("sale-finalize-2"),
    });
    expect(secondKey.statusCode).toBe(409);

    const salePostings = local.db
      .prepare(`SELECT COUNT(*) AS c FROM ledger_postings WHERE source_type = 'sale'`)
      .get() as { c: number };
    expect(salePostings.c).toBe(1);

    expect(result.postingId).toBeTruthy();
    const traderBalance = await app.inject({
      method: "GET",
      url: `/accounts/trader/${ids.traderId}/balance`,
      headers: AUTH_HEADERS,
    });
    expect(traderBalance.statusCode).toBe(200);
    expect(traderBalance.json().balanceMinor).toBe(2_500_000);

    const farmerBalance = await app.inject({
      method: "GET",
      url: `/accounts/farmer/${ids.farmerId}/balance`,
      headers: AUTH_HEADERS,
    });
    expect(farmerBalance.statusCode).toBe(200);
    expect(farmerBalance.json().balanceMinor).toBe(2_350_000);

    const billGet = await app.inject({
      method: "GET",
      url: `/trader-bills/${result.traderBillId}`,
      headers: AUTH_HEADERS,
    });
    expect(billGet.statusCode).toBe(200);
    expect(billGet.json().billNumber).toBe("T-444444");

    const afterGetPostings = local.db
      .prepare(`SELECT COUNT(*) AS c FROM ledger_postings WHERE source_type = 'sale'`)
      .get() as { c: number };
    expect(afterGetPostings.c).toBe(1);

    // Finalize is in place: the source draft reference stays on the sale row (store only).
    const finalizedRow = local.db
      .prepare(`SELECT status, draft_reference FROM sales WHERE id = ?`)
      .get(draft.id) as { status: string; draft_reference: string | null };
    expect(finalizedRow).toEqual({ status: "finalized", draft_reference: "D-00001" });
  });

  it("allocates draft references per stall in order, replays idempotently, and never reuses after abandon", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-sales-", "draft-ref.sqlite"));
    const app = trackApp(buildTestApp({ database: local }));
    const ids = await seedCatalog(app);

    const createDraft = (key: string, businessDate = "2026-11-10") =>
      app.inject({
        method: "POST",
        url: "/sales/drafts",
        payload: { traderId: ids.traderId, businessDate, lines: [] },
        headers: mutationHeaders(key),
      });

    const first = await createDraft("draft-ref-1");
    expect(first.statusCode).toBe(201);
    expect(first.json().draftReference).toBe("D-00001");

    const replay = await createDraft("draft-ref-1");
    expect(replay.statusCode).toBe(201);
    expect(replay.json().id).toBe(first.json().id);
    expect(replay.json().draftReference).toBe("D-00001");

    const second = await createDraft("draft-ref-2", "2026-11-11");
    expect(second.statusCode).toBe(201);
    expect(second.json().draftReference).toBe("D-00002");

    const abandoned = await app.inject({
      method: "POST",
      url: `/sales/drafts/${second.json().id}/abandon`,
      payload: { expectedRevision: second.json().revision },
      headers: mutationHeaders("draft-ref-abandon"),
    });
    expect(abandoned.statusCode).toBe(200);

    const third = await createDraft("draft-ref-3", "2026-11-11");
    expect(third.statusCode).toBe(201);
    expect(third.json().draftReference).toBe("D-00003");

    const fetched = await app.inject({
      method: "GET",
      url: `/sales/drafts/${first.json().id}`,
      headers: AUTH_HEADERS,
    });
    expect(fetched.statusCode).toBe(200);
    expect(fetched.json().draftReference).toBe("D-00001");

    const listed = await app.inject({
      method: "GET",
      url: "/sales/drafts",
      headers: AUTH_HEADERS,
    });
    expect(listed.statusCode).toBe(200);
    const listedReferences = listed
      .json()
      .items.map((item: { draftReference: string | null }) => item.draftReference)
      .sort();
    expect(listedReferences).toEqual(["D-00001", "D-00003"]);
  });

  it("keeps one open draft per buyer per working date", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-sales-", "one-open-draft.sqlite"));
    const app = trackApp(buildTestApp({ database: local }));
    const ids = await seedCatalog(app);
    const buyer2 = await app.inject({
      method: "POST",
      url: "/buyers",
      payload: { shortCode: "B2", displayName: "Buyer Two" },
      headers: mutationHeaders("one-open-buyer-2"),
    });
    expect(buyer2.statusCode).toBe(201);
    const trader2Id = buyer2.json().id as string;

    const create = (key: string, traderId: string, businessDate: string) =>
      app.inject({
        method: "POST",
        url: "/sales/drafts",
        payload: { traderId, businessDate, lines: [] },
        headers: mutationHeaders(key),
      });

    const first = await create("one-open-1", ids.traderId, "2026-12-08");
    expect(first.statusCode).toBe(201);
    expect(first.json().draftReference).toBe("D-00001");

    const duplicate = await create("one-open-dup", ids.traderId, "2026-12-08");
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().message).toMatch(/open bill for this working date/);

    const otherDay = await create("one-open-day", ids.traderId, "2026-12-07");
    expect(otherDay.statusCode).toBe(201);
    expect(otherDay.json().draftReference).toBe("D-00002");

    const secondBuyer = await create("one-open-2", trader2Id, "2026-12-08");
    expect(secondBuyer.statusCode).toBe(201);
    expect(secondBuyer.json().draftReference).toBe("D-00003");

    const retarget = await app.inject({
      method: "PUT",
      url: `/sales/drafts/${secondBuyer.json().id}`,
      payload: {
        expectedRevision: secondBuyer.json().revision,
        traderId: ids.traderId,
        businessDate: "2026-12-08",
        lines: [],
      },
      headers: mutationHeaders("one-open-retarget"),
    });
    expect(retarget.statusCode).toBe(409);
    expect(retarget.json().message).toMatch(/open bill for this working date/);

    const sameDraft = await app.inject({
      method: "PUT",
      url: `/sales/drafts/${first.json().id}`,
      payload: {
        expectedRevision: first.json().revision,
        traderId: ids.traderId,
        businessDate: "2026-12-08",
        lines: [],
      },
      headers: mutationHeaders("one-open-keep"),
    });
    expect(sameDraft.statusCode).toBe(200);
    expect(sameDraft.json().id).toBe(first.json().id);

    const openForBuyer = local.db
      .prepare(
        `SELECT COUNT(*) AS c FROM sales
         WHERE trader_id = ? AND business_date = ? AND status = 'draft'`,
      )
      .get(ids.traderId, "2026-12-08") as { c: number };
    expect(openForBuyer.c).toBe(1);

    const listed = await app.inject({
      method: "GET",
      url: `/sales/drafts?traderId=${ids.traderId}&businessDate=2026-12-08`,
      headers: AUTH_HEADERS,
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().items).toHaveLength(1);
    expect(listed.json().items[0].id).toBe(first.json().id);
    expect(listed.json().items[0].businessDate).toBe("2026-12-08");
  });

  it("rejects finalize when accounts are not opened", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-sales-", "opening.sqlite"));
    const app = trackApp(buildTestApp({ database: local }));
    const ids = await seedCatalog(app);

    const draftResponse = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: ids.traderId,
        businessDate: "2026-11-10",
        lines: [
          {
            farmerId: ids.farmerId,
            vegetableId: ids.vegetableId,
            packageTypeId: ids.packageTypeId,
            unitPricePerKgMinor: 25_000,
            weights: {
              rows: [{ rowKey: "a", grossWeightHundredths: 10_000 }],
            },
          },
        ],
      },
      headers: mutationHeaders("sale-create-open"),
    });
    expect(draftResponse.statusCode).toBe(201);
    const draft = draftResponse.json();

    const preview = await app.inject({
      method: "POST",
      url: `/sales/drafts/${draft.id}/preview`,
      headers: AUTH_HEADERS,
    });
    expect(preview.statusCode).toBe(200);

    const finalize = await app.inject({
      method: "POST",
      url: `/sales/drafts/${draft.id}/finalize`,
      payload: {
        expectedRevision: draft.revision,
        expectedCalculationFingerprint: preview.json().calculationFingerprint,
      },
      headers: mutationHeaders("sale-finalize-open"),
    });
    expect(finalize.statusCode).toBe(409);
    expect(finalize.json().message).toMatch(/not ready/i);
  });

  it("denies cashiers without bills capabilities", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-sales-", "auth.sqlite"));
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

    const created = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: { traderId: "x", lines: [] },
      headers: mutationHeaders("denied"),
    });
    expect(created.statusCode).toBe(403);
  });

  it("persists per-line manRentMinor, reduces only buyer payable/ledger, and blocks line manRentMinor > line subtotal", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-sales-", "man-rent.sqlite"));
    const app = trackApp(buildTestApp({ database: local }));
    const ids = await seedCatalog(app);
    await openAccounts(app, ids.farmerId, ids.traderId);

    const baseLine = {
      farmerId: ids.farmerId,
      vegetableId: ids.vegetableId,
      packageTypeId: ids.packageTypeId,
      unitPricePerKgMinor: 25_000,
      weights: {
        rows: [{ rowKey: "a", grossWeightHundredths: 5_000 }],
      },
    };

    // Each line: 50 kg * 250.00 = 1,250,000 minor. Two lines = 2,500,000; commission = 150,000; farmer = 2,350,000.
    // Set line 1 manRentMinor above line 1 subtotal first to verify preview blocks finalization.
    const created = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: ids.traderId,
        businessDate: "2026-12-09",
        lines: [{ ...baseLine, manRentMinor: 1_500_000 }],
      },
      headers: mutationHeaders("man-rent-create"),
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().manRentMinor).toBe(1_500_000);
    expect(created.json().lines[0].manRentMinor).toBe(1_500_000);

    const tooHighPreview = await app.inject({
      method: "POST",
      url: `/sales/drafts/${created.json().id}/preview`,
      headers: AUTH_HEADERS,
    });
    expect(tooHighPreview.statusCode).toBe(200);
    expect(tooHighPreview.json().readyToFinalize).toBe(false);
    expect(tooHighPreview.json().issues[0].code).toBe("MAN_RENT_EXCEEDS_LINE_TOTAL");
    expect(tooHighPreview.json().issues[0].lineIndex).toBe(0);

    // Update to two lines with valid manRentMinor: 30,000 + 20,000 = 50,000 (Rs. 500.00).
    const updated = await app.inject({
      method: "PUT",
      url: `/sales/drafts/${created.json().id}`,
      payload: {
        expectedRevision: created.json().revision,
        traderId: ids.traderId,
        businessDate: "2026-12-09",
        lines: [
          { ...baseLine, manRentMinor: 30_000 },
          { ...baseLine, manRentMinor: 20_000 },
        ],
      },
      headers: mutationHeaders("man-rent-update"),
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().manRentMinor).toBe(50_000);
    expect(updated.json().lines[0].manRentMinor).toBe(30_000);
    expect(updated.json().lines[1].manRentMinor).toBe(20_000);

    const preview = await app.inject({
      method: "POST",
      url: `/sales/drafts/${created.json().id}/preview`,
      headers: AUTH_HEADERS,
    });
    expect(preview.statusCode).toBe(200);
    expect(preview.json().readyToFinalize).toBe(true);
    expect(preview.json().totalSaleAmountMinor).toBe(2_500_000);
    expect(preview.json().manRentMinor).toBe(50_000);
    expect(preview.json().totalTraderPaysMinor).toBe(2_450_000);
    expect(preview.json().totalCommissionMinor).toBe(150_000);
    expect(preview.json().totalFarmerReceivesBeforeDeductionsMinor).toBe(2_350_000);
    expect(preview.json().lines[0].manRentMinor).toBe(30_000);
    expect(preview.json().lines[0].traderPaysMinor).toBe(1_220_000);
    expect(preview.json().lines[1].manRentMinor).toBe(20_000);
    expect(preview.json().lines[1].traderPaysMinor).toBe(1_230_000);

    const finalized = await app.inject({
      method: "POST",
      url: `/sales/drafts/${created.json().id}/finalize`,
      payload: {
        expectedRevision: updated.json().revision,
        expectedCalculationFingerprint: preview.json().calculationFingerprint,
      },
      headers: mutationHeaders("man-rent-finalize"),
    });
    expect(finalized.statusCode).toBe(200);
    expect(finalized.json().bill.manRentMinor).toBe(50_000);
    expect(finalized.json().bill.totalAmountMinor).toBe(2_450_000);
    expect(finalized.json().bill.totalCommissionMinor).toBe(150_000);
    expect(finalized.json().bill.totalFarmerReceivesBeforeDeductionsMinor).toBe(2_350_000);
    expect(finalized.json().bill.lines[0].manRentMinor).toBe(30_000);
    expect(finalized.json().bill.lines[0].traderPaysMinor).toBe(1_220_000);
    expect(finalized.json().bill.lines[1].manRentMinor).toBe(20_000);
    expect(finalized.json().bill.lines[1].traderPaysMinor).toBe(1_230_000);

    // Verify buyer ledger receivable is reduced while farmer ledger entitlement is unchanged.
    const entries = local.db
      .prepare(
        `SELECT le.party_kind, le.amount_minor
         FROM ledger_entries le
         JOIN ledger_postings lp ON lp.id = le.posting_id
         WHERE lp.source_id = ?`,
      )
      .all(created.json().id) as Array<{ party_kind: string; amount_minor: number }>;
    expect(entries.find((entry) => entry.party_kind === "trader")?.amount_minor).toBe(2_450_000);
    expect(entries.find((entry) => entry.party_kind === "farmer")?.amount_minor).toBe(2_350_000);
  });

  it("persists packageQuantity and packagingRentMinor across draft reload and posts veg + packaging rent - man rent to buyer only", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-sales-", "pkg-rent.sqlite"));
    const app = trackApp(buildTestApp({ database: local }));
    const ids = await seedCatalog(app);
    await openAccounts(app, ids.farmerId, ids.traderId);

    // 3 bags, 75 kg gross, 4 kg/bag deduction -> 12 kg packaging weight -> 63 kg net.
    // Price Rs. 100/kg -> Vegetable = 63 * 100 = Rs. 6,300 (630,000 minor).
    // Packaging rent = 3 * Rs. 180 = Rs. 540 (54,000 minor).
    // Man rent = Rs. 100 (10,000 minor).
    // Commission band (< Rs. 200/kg -> Rs. 5/kg): 63 * 5 = Rs. 315 (31,500 minor).
    // Farmer entitlement = 630,000 - 31,500 = 598,500 minor (unchanged by rents).
    // Buyer total = 630,000 + 54,000 - 10,000 = 674,000 minor.
    const created = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: ids.traderId,
        businessDate: "2026-12-09",
        lines: [
          {
            farmerId: ids.farmerId,
            vegetableId: ids.vegetableId,
            packageTypeId: ids.packageTypeId,
            unitPricePerKgMinor: 10_000,
            packageQuantity: 3,
            rentPerPackageMinor: 18_000,
            manRentMinor: 10_000,
            weights: {
              rows: [{ rowKey: "w0", grossWeightHundredths: 7_500 }],
              packagingWeightHundredths: 1_200,
            },
          },
        ],
      },
      headers: mutationHeaders("pkg-rent-create"),
    });
    expect(created.statusCode).toBe(201);
    const saleId = created.json().id as string;

    // Reopen the draft via GET and confirm packageQuantity and packagingRentMinor do not reset to 0 or 1.
    const reopened = await app.inject({
      method: "GET",
      url: `/sales/drafts/${saleId}`,
      headers: AUTH_HEADERS,
    });
    expect(reopened.statusCode).toBe(200);
    expect(reopened.json().packagingRentMinor).toBe(54_000);
    expect(reopened.json().manRentMinor).toBe(10_000);
    expect(reopened.json().lines[0].packageQuantity).toBe(3);
    expect(reopened.json().lines[0].rentPerPackageMinor).toBe(18_000);
    expect(reopened.json().lines[0].packagingRentMinor).toBe(54_000);
    expect(reopened.json().lines[0].manRentMinor).toBe(10_000);

    const preview = await app.inject({
      method: "POST",
      url: `/sales/drafts/${saleId}/preview`,
      headers: AUTH_HEADERS,
    });
    expect(preview.statusCode).toBe(200);
    expect(preview.json().readyToFinalize).toBe(true);
    expect(preview.json().totalSaleAmountMinor).toBe(630_000);
    expect(preview.json().packagingRentMinor).toBe(54_000);
    expect(preview.json().manRentMinor).toBe(10_000);
    expect(preview.json().totalCommissionMinor).toBe(31_500);
    expect(preview.json().totalFarmerReceivesBeforeDeductionsMinor).toBe(598_500);
    expect(preview.json().totalTraderPaysMinor).toBe(674_000);
    expect(preview.json().lines[0].packageQuantity).toBe(3);
    expect(preview.json().lines[0].packagingRentMinor).toBe(54_000);
    expect(preview.json().lines[0].traderPaysMinor).toBe(674_000);

    const finalized = await app.inject({
      method: "POST",
      url: `/sales/drafts/${saleId}/finalize`,
      payload: {
        expectedRevision: reopened.json().revision,
        expectedCalculationFingerprint: preview.json().calculationFingerprint,
      },
      headers: mutationHeaders("pkg-rent-finalize"),
    });
    expect(finalized.statusCode).toBe(200);
    expect(finalized.json().bill.packagingRentMinor).toBe(54_000);
    expect(finalized.json().bill.manRentMinor).toBe(10_000);
    expect(finalized.json().bill.totalAmountMinor).toBe(674_000);
    expect(finalized.json().bill.totalCommissionMinor).toBe(31_500);
    expect(finalized.json().bill.totalFarmerReceivesBeforeDeductionsMinor).toBe(598_500);
    expect(finalized.json().bill.lines[0].packageQuantity).toBe(3);
    expect(finalized.json().bill.lines[0].packagingRentMinor).toBe(54_000);
    expect(finalized.json().bill.lines[0].traderPaysMinor).toBe(674_000);

    const entries = local.db
      .prepare(
        `SELECT le.party_kind, le.amount_minor
         FROM ledger_entries le
         JOIN ledger_postings lp ON lp.id = le.posting_id
         WHERE lp.source_id = ?`,
      )
      .all(saleId) as Array<{ party_kind: string; amount_minor: number }>;
    expect(entries.find((entry) => entry.party_kind === "trader")?.amount_minor).toBe(674_000);
    expect(entries.find((entry) => entry.party_kind === "farmer")?.amount_minor).toBe(598_500);
  });
});
