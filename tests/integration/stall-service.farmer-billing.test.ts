import { afterEach, describe, expect, it } from "vitest";

import { buildApp } from "../../apps/stall-service/src/app.ts";
import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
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

async function seedTwoFarmers(app: StallApp): Promise<{
  farmerA: string;
  farmerB: string;
  traderId: string;
  vegetableId: string;
  packageTypeId: string;
}> {
  const farmerA = await app.inject({
    method: "POST",
    url: "/farmers",
    payload: { shortCode: "FA", displayName: "Farmer A" },
    headers: mutationHeaders("seed-farmer-a"),
  });
  expect(farmerA.statusCode).toBe(201);

  const farmerB = await app.inject({
    method: "POST",
    url: "/farmers",
    payload: { shortCode: "FB", displayName: "Farmer B" },
    headers: mutationHeaders("seed-farmer-b"),
  });
  expect(farmerB.statusCode).toBe(201);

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
    farmerA: farmerA.json().id as string,
    farmerB: farmerB.json().id as string,
    traderId: buyer.json().id as string,
    vegetableId: vegetable.json().id as string,
    packageTypeId: packageType.json().id as string,
  };
}

async function openAccounts(app: StallApp, farmerIds: string[], traderId: string): Promise<void> {
  for (const [index, farmerId] of farmerIds.entries()) {
    const draft = await app.inject({
      method: "POST",
      url: "/openings/drafts",
      payload: {
        partyKind: "farmer",
        partyId: farmerId,
        direction: "stall_owes_farmer",
        amountMinor: 0,
        cutoffDate: "2026-11-01",
      },
      headers: mutationHeaders(`open-farmer-${index}-prepare`),
    });
    expect(draft.statusCode).toBe(200);
    const posted = await app.inject({
      method: "POST",
      url: `/openings/drafts/${draft.json().id}/post`,
      payload: { expectedRevision: draft.json().revision },
      headers: mutationHeaders(`open-farmer-${index}-post`),
    });
    expect(posted.statusCode).toBe(200);
  }

  const traderDraft = await app.inject({
    method: "POST",
    url: "/openings/drafts",
    payload: {
      partyKind: "trader",
      partyId: traderId,
      direction: "buyer_owes_stall",
      amountMinor: 0,
      cutoffDate: "2026-11-01",
    },
    headers: mutationHeaders("open-trader-prepare"),
  });
  expect(traderDraft.statusCode).toBe(200);
  const traderPosted = await app.inject({
    method: "POST",
    url: `/openings/drafts/${traderDraft.json().id}/post`,
    payload: { expectedRevision: traderDraft.json().revision },
    headers: mutationHeaders("open-trader-post"),
  });
  expect(traderPosted.statusCode).toBe(200);
}

async function finalizeSaleForFarmers(
  app: StallApp,
  input: {
    traderId: string;
    vegetableId: string;
    packageTypeId: string;
    lines: Array<{ farmerId: string; unitPricePerKgMinor: number }>;
    key: string;
  },
): Promise<{ saleId: string; lineIdsByFarmer: Map<string, string[]> }> {
  const draft = await app.inject({
    method: "POST",
    url: "/sales/drafts",
    payload: {
      traderId: input.traderId,
      businessDate: "2026-11-10",
      lines: input.lines.map((line) => ({
        farmerId: line.farmerId,
        vegetableId: input.vegetableId,
        packageTypeId: input.packageTypeId,
        unitPricePerKgMinor: line.unitPricePerKgMinor,
        weights: {
          packagingWeightHundredths: 0,
          rows: [{ rowKey: "1", grossWeightHundredths: 1000 }],
        },
      })),
    },
    headers: mutationHeaders(`${input.key}-draft`),
  });
  expect(draft.statusCode).toBe(201);
  const saleId = draft.json().id as string;

  const preview = await app.inject({
    method: "POST",
    url: `/sales/drafts/${saleId}/preview`,
    headers: AUTH_HEADERS,
  });
  expect(preview.statusCode).toBe(200);
  expect(preview.json().readyToFinalize).toBe(true);

  const finalize = await app.inject({
    method: "POST",
    url: `/sales/drafts/${saleId}/finalize`,
    payload: {
      expectedRevision: draft.json().revision,
      expectedCalculationFingerprint: preview.json().calculationFingerprint,
    },
    headers: mutationHeaders(`${input.key}-finalize`),
  });
  expect(finalize.statusCode).toBe(200);

  const lineIdsByFarmer = new Map<string, string[]>();
  for (const line of finalize.json().bill.lines as Array<{
    lineId: string;
    farmerId: string;
  }>) {
    const existing = lineIdsByFarmer.get(line.farmerId) ?? [];
    existing.push(line.lineId);
    lineIdsByFarmer.set(line.farmerId, existing);
  }

  return { saleId, lineIdsByFarmer };
}

describe("stall-service farmer sales and bill generation", () => {
  it("lists eligible lines, issues idempotently without changing balances, and separates farmers", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-farmer-bill-", "flow.sqlite"));
    const app = trackApp(buildTestApp({ database: local }));
    const ids = await seedTwoFarmers(app);
    await openAccounts(app, [ids.farmerA, ids.farmerB], ids.traderId);

    const sale = await finalizeSaleForFarmers(app, {
      traderId: ids.traderId,
      vegetableId: ids.vegetableId,
      packageTypeId: ids.packageTypeId,
      lines: [
        { farmerId: ids.farmerA, unitPricePerKgMinor: 10_000 },
        { farmerId: ids.farmerB, unitPricePerKgMinor: 25_000 },
      ],
      key: "sale-1",
    });

    const balanceBeforeA = await app.inject({
      method: "GET",
      url: `/accounts/farmer/${ids.farmerA}/balance`,
      headers: AUTH_HEADERS,
    });
    expect(balanceBeforeA.statusCode).toBe(200);
    const balanceABefore = balanceBeforeA.json().balanceMinor as number;

    const salesA = await app.inject({
      method: "GET",
      url: `/farmer-sales?farmerId=${ids.farmerA}&inclusionStatus=unbilled`,
      headers: AUTH_HEADERS,
    });
    expect(salesA.statusCode).toBe(200);
    expect(salesA.json().items).toHaveLength(1);
    expect(salesA.json().summary.unbilledLineCount).toBe(1);

    const lineA = sale.lineIdsByFarmer.get(ids.farmerA)![0]!;
    const preview = await app.inject({
      method: "POST",
      url: "/farmer-bills/preview",
      payload: { farmerId: ids.farmerA, sourceLineIds: [lineA] },
      headers: AUTH_HEADERS,
    });
    expect(preview.statusCode).toBe(200);
    expect(preview.json().lineCount).toBe(1);

    const issueKey = "issue-farmer-a";
    const issued = await app.inject({
      method: "POST",
      url: "/farmer-bills/issue",
      payload: {
        farmerId: ids.farmerA,
        sourceLineIds: [lineA],
        expectedSelectionFingerprint: preview.json().selectionFingerprint,
      },
      headers: mutationHeaders(issueKey),
    });
    expect(issued.statusCode).toBe(201);
    expect(issued.json().billNumber).toMatch(/^F-111111$/);
    expect(issued.json().bill.lines).toHaveLength(1);
    expect(issued.json().bill.lines[0].farmerReceivesMinor).toBe(
      preview.json().totalFarmerReceivesMinor,
    );

    const retry = await app.inject({
      method: "POST",
      url: "/farmer-bills/issue",
      payload: {
        farmerId: ids.farmerA,
        sourceLineIds: [lineA],
        expectedSelectionFingerprint: preview.json().selectionFingerprint,
      },
      headers: mutationHeaders(issueKey),
    });
    expect(retry.statusCode).toBe(201);
    expect(retry.json().farmerBillId).toBe(issued.json().farmerBillId);

    const balanceAfterA = await app.inject({
      method: "GET",
      url: `/accounts/farmer/${ids.farmerA}/balance`,
      headers: AUTH_HEADERS,
    });
    expect(balanceAfterA.json().balanceMinor).toBe(balanceABefore);

    const overlap = await app.inject({
      method: "POST",
      url: "/farmer-bills/issue",
      payload: {
        farmerId: ids.farmerA,
        sourceLineIds: [lineA],
        expectedSelectionFingerprint: preview.json().selectionFingerprint,
      },
      headers: mutationHeaders("issue-farmer-a-again"),
    });
    expect(overlap.statusCode).toBe(409);

    const lineB = sale.lineIdsByFarmer.get(ids.farmerB)![0]!;
    const previewB = await app.inject({
      method: "POST",
      url: "/farmer-bills/preview",
      payload: { farmerId: ids.farmerB, sourceLineIds: [lineB] },
      headers: AUTH_HEADERS,
    });
    expect(previewB.statusCode).toBe(200);
    const issuedB = await app.inject({
      method: "POST",
      url: "/farmer-bills/issue",
      payload: {
        farmerId: ids.farmerB,
        sourceLineIds: [lineB],
        expectedSelectionFingerprint: previewB.json().selectionFingerprint,
      },
      headers: mutationHeaders("issue-farmer-b"),
    });
    expect(issuedB.statusCode).toBe(201);
    expect(issuedB.json().billNumber).toMatch(/^F-111112$/);

    const list = await app.inject({
      method: "GET",
      url: "/farmer-bills",
      headers: AUTH_HEADERS,
    });
    expect(list.statusCode).toBe(200);
    expect(list.json().items).toHaveLength(2);

    const lookup = await app.inject({
      method: "GET",
      url: `/farmer-bills/issuances/${issueKey}`,
      headers: AUTH_HEADERS,
    });
    expect(lookup.statusCode).toBe(200);
    expect(lookup.json().farmerBillId).toBe(issued.json().farmerBillId);

    // Buyer sequence must remain untouched by farmer issuance.
    const sale2 = await finalizeSaleForFarmers(app, {
      traderId: ids.traderId,
      vegetableId: ids.vegetableId,
      packageTypeId: ids.packageTypeId,
      lines: [{ farmerId: ids.farmerA, unitPricePerKgMinor: 10_000 }],
      key: "sale-2",
    });
    expect(sale2.saleId).toBeTruthy();
  });

  it("shows open buyer draft lines in farmer sales, allows early F- issuance, locks draft lines, enables immediate payout, and avoids double ledger posting on buyer finalize", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-farmer-bill-", "draft.sqlite"));
    const app = trackApp(buildTestApp({ database: local }));
    const ids = await seedTwoFarmers(app);
    await openAccounts(app, [ids.farmerA, ids.farmerB], ids.traderId);

    const draft = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: ids.traderId,
        businessDate: "2026-11-10",
        lines: [
          {
            farmerId: ids.farmerA,
            vegetableId: ids.vegetableId,
            packageTypeId: ids.packageTypeId,
            unitPricePerKgMinor: 10_000,
            weights: {
              packagingWeightHundredths: 0,
              rows: [{ rowKey: "1", grossWeightHundredths: 1000 }],
            },
          },
        ],
      },
      headers: mutationHeaders("draft-only"),
    });
    expect(draft.statusCode).toBe(201);
    const draftBody = draft.json();
    const lockedLineId = draftBody.lines[0].lineId as string;

    // 1. GET /farmer-sales returns calculated draft line directly in items.
    const sales = await app.inject({
      method: "GET",
      url: `/farmer-sales?farmerId=${ids.farmerA}`,
      headers: AUTH_HEADERS,
    });
    expect(sales.statusCode).toBe(200);
    expect(sales.json().items).toHaveLength(1);
    expect(sales.json().pendingDraftLines).toHaveLength(0);
    expect(sales.json().items[0]).toMatchObject({
      saleLineId: lockedLineId,
      saleId: draftBody.id,
      sourceStatus: "draft",
      draftReference: draftBody.draftReference,
      traderBillNumber: null,
      vegetableCode: "CARROT",
      packageCount: 1,
      netWeightHundredths: 1000,
      unitPricePerKgMinor: 10_000,
      saleAmountMinor: 100_000,
      commissionAmountMinor: 5_000,
      farmerReceivesMinor: 95_000,
      inclusionStatus: "unbilled",
    });

    // 2. Preview & issue F- directly from the open buyer draft line.
    const preview = await app.inject({
      method: "POST",
      url: "/farmer-bills/preview",
      payload: {
        farmerId: ids.farmerA,
        sourceLineIds: [lockedLineId],
      },
      headers: AUTH_HEADERS,
    });
    expect(preview.statusCode).toBe(200);
    expect(preview.json().totalFarmerReceivesMinor).toBe(95_000);
    expect(preview.json().lines[0].sourceStatus).toBe("draft");
    expect(preview.json().lines[0].draftReference).toBe(draftBody.draftReference);

    const issued = await app.inject({
      method: "POST",
      url: "/farmer-bills/issue",
      payload: {
        farmerId: ids.farmerA,
        sourceLineIds: [lockedLineId],
        expectedSelectionFingerprint: preview.json().selectionFingerprint,
      },
      headers: mutationHeaders("issue-from-draft"),
    });
    expect(issued.statusCode).toBe(201);
    const farmerBillNumber = issued.json().bill.billNumber as string;
    expect(farmerBillNumber).toMatch(/^F-/);
    expect(issued.json().bill.totalFarmerReceivesMinor).toBe(95_000);

    // Farmer ledger balance was posted once (95_000).
    const farmerBalanceAfterEarlyIssue = local.db
      .prepare(
        `SELECT COALESCE(SUM(amount_minor), 0) AS total FROM ledger_entries WHERE party_kind = 'farmer' AND party_id = ?`,
      )
      .get(ids.farmerA) as { total: number };
    expect(farmerBalanceAfterEarlyIssue.total).toBe(95_000);

    // 3. Farmer is immediately eligible for payout even while buyer bill is still a draft.
    const obligations = await app.inject({
      method: "GET",
      url: `/payments/obligations?direction=pay&partyKind=farmer&partyId=${ids.farmerA}`,
      headers: AUTH_HEADERS,
    });
    expect(obligations.statusCode).toBe(200);
    expect(obligations.json().obligations).toHaveLength(1);
    expect(obligations.json().obligations[0]).toMatchObject({
      targetId: lockedLineId,
      remainingMinor: 95_000,
      documentNumber: farmerBillNumber,
    });

    // 4. Attempting to modify or remove the locked line or abandon the draft returns 409 Conflict.
    const removeLocked = await app.inject({
      method: "PUT",
      url: `/sales/drafts/${draftBody.id}`,
      payload: {
        expectedRevision: draftBody.revision,
        traderId: ids.traderId,
        businessDate: "2026-11-10",
        lines: [],
      },
      headers: mutationHeaders("remove-locked"),
    });
    expect(removeLocked.statusCode).toBe(409);
    expect(removeLocked.json().message).toContain(farmerBillNumber);

    const modifyLocked = await app.inject({
      method: "PUT",
      url: `/sales/drafts/${draftBody.id}`,
      payload: {
        expectedRevision: draftBody.revision,
        traderId: ids.traderId,
        businessDate: "2026-11-10",
        lines: [
          {
            lineId: lockedLineId,
            farmerId: ids.farmerA,
            vegetableId: ids.vegetableId,
            packageTypeId: ids.packageTypeId,
            unitPricePerKgMinor: 12_000,
            weights: {
              packagingWeightHundredths: 0,
              rows: [{ rowKey: "1", grossWeightHundredths: 1000 }],
            },
          },
        ],
      },
      headers: mutationHeaders("modify-locked"),
    });
    expect(modifyLocked.statusCode).toBe(409);
    expect(modifyLocked.json().message).toContain(farmerBillNumber);

    const abandonLocked = await app.inject({
      method: "POST",
      url: `/sales/drafts/${draftBody.id}/abandon`,
      payload: { expectedRevision: draftBody.revision },
      headers: mutationHeaders("abandon-locked"),
    });
    expect(abandonLocked.statusCode).toBe(409);
    expect(abandonLocked.json().message).toContain(farmerBillNumber);

    // 5. Adding a new unlocked line for Farmer B succeeds while preserving the locked line!
    const updatedDraft = await app.inject({
      method: "PUT",
      url: `/sales/drafts/${draftBody.id}`,
      payload: {
        expectedRevision: draftBody.revision,
        traderId: ids.traderId,
        businessDate: "2026-11-10",
        lines: [
          {
            lineId: lockedLineId,
            farmerId: ids.farmerA,
            vegetableId: ids.vegetableId,
            packageTypeId: ids.packageTypeId,
            unitPricePerKgMinor: 10_000,
            weights: {
              packagingWeightHundredths: 0,
              rows: [{ rowKey: "1", grossWeightHundredths: 1000 }],
            },
          },
          {
            farmerId: ids.farmerB,
            vegetableId: ids.vegetableId,
            packageTypeId: ids.packageTypeId,
            unitPricePerKgMinor: 10_000,
            weights: {
              packagingWeightHundredths: 0,
              rows: [{ rowKey: "1", grossWeightHundredths: 2000 }],
            },
          },
        ],
      },
      headers: mutationHeaders("add-unlocked-line"),
    });
    expect(updatedDraft.statusCode).toBe(200);
    expect(updatedDraft.json().lines).toHaveLength(2);

    // 6. Finalizing the buyer bill posts the full buyer receivable (300_000) and Farmer B (180_000),
    //    and does NOT double-post Farmer A (still 90_000!).
    const buyerPreview = await app.inject({
      method: "POST",
      url: `/sales/drafts/${draftBody.id}/preview`,
      headers: AUTH_HEADERS,
    });
    expect(buyerPreview.statusCode).toBe(200);

    const buyerFinalized = await app.inject({
      method: "POST",
      url: `/sales/drafts/${draftBody.id}/finalize`,
      payload: {
        expectedRevision: updatedDraft.json().revision,
        expectedCalculationFingerprint: buyerPreview.json().calculationFingerprint,
      },
      headers: mutationHeaders("finalize-buyer-after-early-f"),
    });
    expect(buyerFinalized.statusCode).toBe(200);

    const buyerBalance = local.db
      .prepare(
        `SELECT COALESCE(SUM(amount_minor), 0) AS total FROM ledger_entries WHERE party_kind = 'trader' AND party_id = ?`,
      )
      .get(ids.traderId) as { total: number };
    const farmerABalanceAfterBuyerFinalize = local.db
      .prepare(
        `SELECT COALESCE(SUM(amount_minor), 0) AS total FROM ledger_entries WHERE party_kind = 'farmer' AND party_id = ?`,
      )
      .get(ids.farmerA) as { total: number };
    const farmerBBalanceAfterBuyerFinalize = local.db
      .prepare(
        `SELECT COALESCE(SUM(amount_minor), 0) AS total FROM ledger_entries WHERE party_kind = 'farmer' AND party_id = ?`,
      )
      .get(ids.farmerB) as { total: number };

    expect(buyerBalance.total).toBe(300_000);
    expect(farmerABalanceAfterBuyerFinalize.total).toBe(95_000);
    expect(farmerBBalanceAfterBuyerFinalize.total).toBe(190_000);
  });

  it("authorizes GET /farmer-bills/:id using the concrete bill path", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-farmer-bill-", "path.sqlite"));
    const observedPaths: string[] = [];
    const app = trackApp(
      buildTestApp({
        database: local,
        authorization: {
          authorize(input) {
            observedPaths.push(input.path);
            if (input.path.includes(":")) {
              throw new Error(`Template path passed to authorize: ${input.path}`);
            }
            return {
              actorRef: "test-staff",
              deviceRef: "test-device",
              capabilities: new Set([
                "parties.register_edit",
                "catalog.manage",
                "commission.manage",
                "accounts.view",
                "accounts.opening_prepare",
                "accounts.opening_post",
                "bills.create",
                "bills.edit_draft",
                "bills.finalize",
              ]),
            };
          },
        },
      }),
    );
    const ids = await seedTwoFarmers(app);
    await openAccounts(app, [ids.farmerA], ids.traderId);
    const sale = await finalizeSaleForFarmers(app, {
      traderId: ids.traderId,
      vegetableId: ids.vegetableId,
      packageTypeId: ids.packageTypeId,
      lines: [{ farmerId: ids.farmerA, unitPricePerKgMinor: 10_000 }],
      key: "sale-path",
    });
    const lineA = sale.lineIdsByFarmer.get(ids.farmerA)![0]!;
    const preview = await app.inject({
      method: "POST",
      url: "/farmer-bills/preview",
      payload: { farmerId: ids.farmerA, sourceLineIds: [lineA] },
      headers: AUTH_HEADERS,
    });
    const issued = await app.inject({
      method: "POST",
      url: "/farmer-bills/issue",
      payload: {
        farmerId: ids.farmerA,
        sourceLineIds: [lineA],
        expectedSelectionFingerprint: preview.json().selectionFingerprint,
      },
      headers: mutationHeaders("issue-path"),
    });
    expect(issued.statusCode).toBe(201);
    const billId = issued.json().farmerBillId as string;

    const fetched = await app.inject({
      method: "GET",
      url: `/farmer-bills/${billId}`,
      headers: AUTH_HEADERS,
    });
    expect(fetched.statusCode).toBe(200);
    expect(fetched.json().id).toBe(billId);
    expect(observedPaths).toContain(`/farmer-bills/${billId}`);
  });

  it("orders GET /farmer-sales with latest bill line on top across finalized and draft sales", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-farmer-bill-", "latest-top.sqlite"));
    const app = trackApp(buildTestApp({ database: local }));
    const ids = await seedTwoFarmers(app);
    await openAccounts(app, [ids.farmerA], ids.traderId);

    // 1. Finalize a two-line sale for Farmer A (lineOrder 1 = 10_000, lineOrder 2 = 20_000).
    const finalizedSale = await finalizeSaleForFarmers(app, {
      traderId: ids.traderId,
      vegetableId: ids.vegetableId,
      packageTypeId: ids.packageTypeId,
      lines: [
        { farmerId: ids.farmerA, unitPricePerKgMinor: 10_000 },
        { farmerId: ids.farmerA, unitPricePerKgMinor: 20_000 },
      ],
      key: "sale-two-lines-order",
    });
    const finalizedLines = finalizedSale.lineIdsByFarmer.get(ids.farmerA)!;
    expect(finalizedLines).toHaveLength(2);

    // 2. Create a newer open draft with two lines for Farmer A (lineOrder 1 = 30_000, lineOrder 2 = 40_000).
    const draftRes = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: ids.traderId,
        businessDate: "2026-11-10",
        lines: [
          {
            farmerId: ids.farmerA,
            vegetableId: ids.vegetableId,
            packageTypeId: ids.packageTypeId,
            unitPricePerKgMinor: 30_000,
            weights: {
              rows: [{ rowKey: "d1", grossWeightHundredths: 1000 }],
              packagingWeightHundredths: 0,
            },
          },
          {
            farmerId: ids.farmerA,
            vegetableId: ids.vegetableId,
            packageTypeId: ids.packageTypeId,
            unitPricePerKgMinor: 40_000,
            weights: {
              rows: [{ rowKey: "d2", grossWeightHundredths: 1000 }],
              packagingWeightHundredths: 0,
            },
          },
        ],
      },
      headers: mutationHeaders("draft-two-lines-order"),
    });
    expect(draftRes.statusCode).toBe(201);
    const draftLineIds = (draftRes.json().lines as Array<{ lineId: string }>).map(
      (line) => line.lineId,
    );

    // Ensure deterministic timestamp so the open draft is strictly newer than the finalized sale.
    local.db
      .prepare(`UPDATE sales SET updated_at = ? WHERE id = ?`)
      .run("2099-01-01T10:00:00.000Z", draftRes.json().id as string);

    const salesRes = await app.inject({
      method: "GET",
      url: `/farmer-sales?farmerId=${ids.farmerA}&inclusionStatus=unbilled`,
      headers: AUTH_HEADERS,
    });
    expect(salesRes.statusCode).toBe(200);
    const items = salesRes.json().items as Array<{ saleLineId: string }>;
    // Newest draft line 2 -> draft line 1 -> finalized line 2 -> finalized line 1.
    expect(items.map((item) => item.saleLineId)).toEqual([
      draftLineIds[1],
      draftLineIds[0],
      finalizedLines[1],
      finalizedLines[0],
    ]);
  });
});
