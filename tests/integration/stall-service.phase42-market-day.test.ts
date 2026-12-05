/**
 * Phase 42 canonical market-day journey vs independent financial oracle.
 */
import { afterEach, describe, expect, it } from "vitest";

import { buildApp } from "../../apps/stall-service/src/app.ts";
import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import {
  MARKET_DAY_BANDS,
  MARKET_DAY_BUSINESS_DATE,
  MARKET_DAY_CHEQUE_NUMBER,
  MARKET_DAY_WEIGHT_ROWS,
  expectedPrimaryMarketDayBalances,
} from "../fixtures/market-day/canonical.ts";
import {
  ORACLE_ADR_BANDS,
  oracleSaleBill,
  oracleSumWeightHundredths,
} from "../financial-oracle/oracle.ts";
import { assertDisposableTestDatabasePath } from "./helpers/preflight.ts";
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
  "x-polivo-device-signed-at": "2026-11-27T08:00:00.000Z",
  "x-polivo-device-signature": "test-signature",
  "x-polivo-session": "test-session-secret",
};

function mutationHeaders(idempotencyKey: string): Record<string, string> {
  return { ...AUTH_HEADERS, "idempotency-key": idempotencyKey };
}

async function getBalance(
  app: StallApp,
  partyKind: "trader" | "farmer",
  partyId: string,
): Promise<number> {
  const response = await app.inject({
    method: "GET",
    url: `/accounts/${partyKind}/${partyId}/balance`,
    headers: AUTH_HEADERS,
  });
  expect(response.statusCode).toBe(200);
  return response.json().balanceMinor as number;
}

describe("Phase 42 market-day financial journey", () => {
  it("matches the independent oracle across openings, sales, payments, and cheque", async () => {
    const dbPath = createTempDbPath("phase42-market-", "day.sqlite");
    assertDisposableTestDatabasePath(dbPath);
    const local = initBoundDatabase(dbPath);
    const app = trackApp(buildTestApp({ database: local }));

    const expected = expectedPrimaryMarketDayBalances();

    const farmer1 = await app.inject({
      method: "POST",
      url: "/farmers",
      payload: { shortCode: "F1", displayName: "Farmer One" },
      headers: mutationHeaders("md-farmer-1"),
    });
    expect(farmer1.statusCode).toBe(201);
    const farmer2 = await app.inject({
      method: "POST",
      url: "/farmers",
      payload: { shortCode: "F2", displayName: "Farmer Two" },
      headers: mutationHeaders("md-farmer-2"),
    });
    expect(farmer2.statusCode).toBe(201);
    const buyer1 = await app.inject({
      method: "POST",
      url: "/buyers",
      payload: { shortCode: "B1", displayName: "Buyer One" },
      headers: mutationHeaders("md-buyer-1"),
    });
    expect(buyer1.statusCode).toBe(201);
    const buyer2 = await app.inject({
      method: "POST",
      url: "/buyers",
      payload: { shortCode: "B2", displayName: "Buyer Two" },
      headers: mutationHeaders("md-buyer-2"),
    });
    expect(buyer2.statusCode).toBe(201);

    const vegetable = await app.inject({
      method: "POST",
      url: "/vegetables",
      payload: { shortCode: "CARROT", displayName: "Carrot" },
      headers: mutationHeaders("md-veg"),
    });
    expect(vegetable.statusCode).toBe(201);
    const packageType = await app.inject({
      method: "POST",
      url: "/package-types",
      payload: { shortCode: "BAG", displayName: "Bag" },
      headers: mutationHeaders("md-pkg"),
    });
    expect(packageType.statusCode).toBe(201);
    const commission = await app.inject({
      method: "POST",
      url: "/commission-policy/activate",
      payload: { expectedRevision: 1, bands: [...MARKET_DAY_BANDS] },
      headers: mutationHeaders("md-commission"),
    });
    expect(commission.statusCode).toBe(200);

    const farmerId = farmer1.json().id as string;
    const traderId = buyer1.json().id as string;
    const vegetableId = vegetable.json().id as string;
    const packageTypeId = packageType.json().id as string;

    // Openings: nonzero farmer, explicit zero trader
    for (const [partyKind, partyId, amount, key] of [
      ["farmer", farmerId, 50_000, "md-open-f"],
      ["trader", traderId, 0, "md-open-t"],
    ] as const) {
      const draft = await app.inject({
        method: "POST",
        url: "/openings/drafts",
        payload: {
          partyKind,
          partyId,
          direction: partyKind === "farmer" ? "stall_owes_farmer" : "buyer_owes_stall",
          amountMinor: amount,
          cutoffDate: "2026-11-01",
        },
        headers: mutationHeaders(`${key}-prep`),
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

    expect(await getBalance(app, "farmer", farmerId)).toBe(expected.afterOpenings.farmerPayableMinor);
    expect(await getBalance(app, "trader", traderId)).toBe(
      expected.afterOpenings.traderReceivableMinor,
    );

    // Weight-entry oracle check (draft-level math, no finalize yet)
    expect(
      oracleSumWeightHundredths([
        MARKET_DAY_WEIGHT_ROWS.bagA,
        MARKET_DAY_WEIGHT_ROWS.bagB,
        MARKET_DAY_WEIGHT_ROWS.bagC,
      ]),
    ).toBe(MARKET_DAY_WEIGHT_ROWS.total);

    async function finalizeAtPrice(
      pricePerKgMinor: number,
      weightHundredths: number,
      key: string,
    ): Promise<{ saleId: string; traderBillId: string; farmerReceives: number; saleTotal: number }> {
      const oracle = oracleSaleBill(ORACLE_ADR_BANDS, [
        { pricePerKgMinor, grossWeightHundredths: weightHundredths },
      ]);
      const draftResponse = await app.inject({
        method: "POST",
        url: "/sales/drafts",
        payload: {
          traderId,
          businessDate: MARKET_DAY_BUSINESS_DATE,
          lines: [
            {
              farmerId,
              vegetableId,
              packageTypeId,
              unitPricePerKgMinor: pricePerKgMinor,
              weights: {
                rows: [{ rowKey: "a", grossWeightHundredths: weightHundredths }],
              },
            },
          ],
        },
        headers: mutationHeaders(`${key}-create`),
      });
      expect(draftResponse.statusCode).toBe(201);
      const draft = draftResponse.json();
      const preview = await app.inject({
        method: "POST",
        url: `/sales/drafts/${draft.id}/preview`,
        headers: AUTH_HEADERS,
      });
      expect(preview.statusCode).toBe(200);
      expect(preview.json().totalTraderPaysMinor).toBe(oracle.totalTraderPaysMinor);
      expect(preview.json().totalCommissionMinor).toBe(oracle.totalCommissionMinor);

      const finalized = await app.inject({
        method: "POST",
        url: `/sales/drafts/${draft.id}/finalize`,
        payload: {
          expectedRevision: draft.revision,
          expectedCalculationFingerprint: preview.json().calculationFingerprint,
        },
        headers: mutationHeaders(`${key}-finalize`),
      });
      expect(finalized.statusCode).toBe(200);

      // Idempotent replay
      const replay = await app.inject({
        method: "POST",
        url: `/sales/drafts/${draft.id}/finalize`,
        payload: {
          expectedRevision: draft.revision,
          expectedCalculationFingerprint: preview.json().calculationFingerprint,
        },
        headers: mutationHeaders(`${key}-finalize`),
      });
      expect(replay.statusCode).toBe(200);
      expect(replay.json().traderBillId).toBe(finalized.json().traderBillId);

      return {
        saleId: draft.id as string,
        traderBillId: finalized.json().traderBillId as string,
        farmerReceives: oracle.totalFarmerReceivesMinor,
        saleTotal: oracle.totalTraderPaysMinor,
      };
    }

    await finalizeAtPrice(20_000, 1_000, "md-boundary");
    expect(await getBalance(app, "trader", traderId)).toBe(
      expected.afterBoundarySale.traderReceivableMinor,
    );
    expect(await getBalance(app, "farmer", farmerId)).toBe(
      expected.afterBoundarySale.farmerPayableMinor,
    );

    const weightSale = await finalizeAtPrice(25_000, MARKET_DAY_WEIGHT_ROWS.total, "md-weight");
    expect(await getBalance(app, "trader", traderId)).toBe(
      expected.afterWeightSale.traderReceivableMinor,
    );
    expect(await getBalance(app, "farmer", farmerId)).toBe(
      expected.afterWeightSale.farmerPayableMinor,
    );

    // Partial buyer cash receipt
    const obligations = await app.inject({
      method: "GET",
      url: `/payments/obligations?partyKind=trader&partyId=${traderId}&direction=receive`,
      headers: AUTH_HEADERS,
    });
    expect(obligations.statusCode).toBe(200);
    const traderBillId = weightSale.traderBillId;
    const receiptBody = {
      partyKind: "trader" as const,
      partyId: traderId,
      direction: "receive" as const,
      method: "cash" as const,
      amountMinor: 100_000,
      businessDate: MARKET_DAY_BUSINESS_DATE,
      allocations: [
        {
          obligationKind: "trader_bill" as const,
          targetId: traderBillId,
          appliedAmountMinor: 100_000,
        },
      ],
    };
    const receiptPreview = await app.inject({
      method: "POST",
      url: "/payments/preview",
      payload: receiptBody,
      headers: AUTH_HEADERS,
    });
    expect(receiptPreview.statusCode).toBe(200);
    const receipt = await app.inject({
      method: "POST",
      url: "/payments",
      payload: {
        ...receiptBody,
        previewFingerprint: receiptPreview.json().previewFingerprint,
      },
      headers: mutationHeaders("md-receipt"),
    });
    expect(receipt.statusCode).toBe(201);
    expect(await getBalance(app, "trader", traderId)).toBe(
      expected.afterPartialBuyerPayment.traderReceivableMinor,
    );

    // Farmer cheque with leading zeros against opening + entitlement capacity
    const farmerObligations = await app.inject({
      method: "GET",
      url: `/payments/obligations?partyKind=farmer&partyId=${farmerId}&direction=pay`,
      headers: AUTH_HEADERS,
    });
    expect(farmerObligations.statusCode).toBe(200);
    const openingTarget = (
      farmerObligations.json().obligations as Array<{
        obligationKind: string;
        targetId: string;
        remainingMinor: number;
      }>
    ).find((o) => o.obligationKind === "opening_balance");
    expect(openingTarget).toBeDefined();

    const chequeBody = {
      partyKind: "farmer" as const,
      partyId: farmerId,
      direction: "pay" as const,
      method: "cheque" as const,
      amountMinor: 50_000,
      businessDate: MARKET_DAY_BUSINESS_DATE,
      chequeNumber: MARKET_DAY_CHEQUE_NUMBER,
      issuingBankLabel: "People's Bank",
      chequeDate: "2026-11-26",
      physicalHandoverDate: MARKET_DAY_BUSINESS_DATE,
      allocations: [
        {
          obligationKind: "opening_balance" as const,
          targetId: openingTarget!.targetId,
          appliedAmountMinor: 50_000,
        },
      ],
    };
    const chequePreview = await app.inject({
      method: "POST",
      url: "/payments/preview",
      payload: chequeBody,
      headers: AUTH_HEADERS,
    });
    expect(chequePreview.statusCode).toBe(200);
    const cheque = await app.inject({
      method: "POST",
      url: "/payments",
      payload: {
        ...chequeBody,
        previewFingerprint: chequePreview.json().previewFingerprint,
        physicalHandoverConfirmed: true,
      },
      headers: mutationHeaders("md-cheque"),
    });
    expect(cheque.statusCode).toBe(201);
    expect(cheque.json().payment.chequeNumber).toBe(MARKET_DAY_CHEQUE_NUMBER);
    expect(await getBalance(app, "farmer", farmerId)).toBe(
      expected.afterFarmerCheque.farmerPayableMinor,
    );

    // Unsynchronized outbox present (committed financial groups)
    const outboxCount = local.db.prepare(`SELECT COUNT(*) AS c FROM sync_outbox`).get() as {
      c: number;
    };
    expect(outboxCount.c).toBeGreaterThan(0);

    // Second stall isolation: binding remains primary
    const binding = local.db.prepare(`SELECT stall_id FROM stall_binding WHERE id = 1`).get() as {
      stall_id: string;
    };
    expect(binding.stall_id).toBe("stall-1");

    // Restricted staff cannot restore/backup without capability — reuse denial path via inject
    // (full capability matrix covered by Phase 41; spot-check export/restore denial).
    const deniedBackup = await app.inject({
      method: "POST",
      url: "/backup/create",
      headers: mutationHeaders("md-backup-deny"),
      payload: {},
    });
    // Without backup policy / capability this must not mutate financial ledgers.
    const traderAfterDeny = await getBalance(app, "trader", traderId);
    expect(traderAfterDeny).toBe(expected.afterPartialBuyerPayment.traderReceivableMinor);
    expect(deniedBackup.statusCode).not.toBe(200);
  });

  it("preserves commission snapshot after policy change (historical consistency)", async () => {
    const dbPath = createTempDbPath("phase42-hist-", "commission.sqlite");
    assertDisposableTestDatabasePath(dbPath);
    const local = initBoundDatabase(dbPath);
    const app = trackApp(buildTestApp({ database: local }));

    const farmer = await app.inject({
      method: "POST",
      url: "/farmers",
      payload: { shortCode: "F1", displayName: "Farmer One" },
      headers: mutationHeaders("hist-farmer"),
    });
    const buyer = await app.inject({
      method: "POST",
      url: "/buyers",
      payload: { shortCode: "B1", displayName: "Buyer One" },
      headers: mutationHeaders("hist-buyer"),
    });
    const vegetable = await app.inject({
      method: "POST",
      url: "/vegetables",
      payload: { shortCode: "CARROT", displayName: "Carrot" },
      headers: mutationHeaders("hist-veg"),
    });
    const packageType = await app.inject({
      method: "POST",
      url: "/package-types",
      payload: { shortCode: "BAG", displayName: "Bag" },
      headers: mutationHeaders("hist-pkg"),
    });
    await app.inject({
      method: "POST",
      url: "/commission-policy/activate",
      payload: { expectedRevision: 1, bands: [...MARKET_DAY_BANDS] },
      headers: mutationHeaders("hist-commission"),
    });
    for (const [partyKind, partyId, key] of [
      ["farmer", farmer.json().id, "hist-of"],
      ["trader", buyer.json().id, "hist-ot"],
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
        headers: mutationHeaders(`${key}-p`),
      });
      await app.inject({
        method: "POST",
        url: `/openings/drafts/${draft.json().id}/post`,
        payload: { expectedRevision: draft.json().revision },
        headers: mutationHeaders(`${key}-x`),
      });
    }

    const oracle = oracleSaleBill(ORACLE_ADR_BANDS, [
      { pricePerKgMinor: 25_000, grossWeightHundredths: 1_000 },
    ]);
    const create = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: buyer.json().id,
        businessDate: MARKET_DAY_BUSINESS_DATE,
        lines: [
          {
            farmerId: farmer.json().id,
            vegetableId: vegetable.json().id,
            packageTypeId: packageType.json().id,
            unitPricePerKgMinor: 25_000,
            weights: { rows: [{ rowKey: "a", grossWeightHundredths: 1_000 }] },
          },
        ],
      },
      headers: mutationHeaders("hist-sale"),
    });
    const preview = await app.inject({
      method: "POST",
      url: `/sales/drafts/${create.json().id}/preview`,
      headers: AUTH_HEADERS,
    });
    const finalized = await app.inject({
      method: "POST",
      url: `/sales/drafts/${create.json().id}/finalize`,
      payload: {
        expectedRevision: create.json().revision,
        expectedCalculationFingerprint: preview.json().calculationFingerprint,
      },
      headers: mutationHeaders("hist-fin"),
    });
    expect(finalized.statusCode).toBe(200);

    const lineBefore = local.db
      .prepare(
        `SELECT applied_commission_amount_minor AS c FROM sale_lines WHERE sale_id = ?`,
      )
      .get(create.json().id) as { c: number };
    expect(lineBefore.c).toBe(oracle.totalCommissionMinor);

    // Change bands (new sales only)
    const activate2 = await app.inject({
      method: "POST",
      url: "/commission-policy/activate",
      payload: {
        expectedRevision: 2,
        bands: [
          { id: "band-flat", minPricePerKgMinor: 0, maxPricePerKgMinor: null, ratePerKgMinor: 9_999 },
        ],
      },
      headers: mutationHeaders("hist-commission-2"),
    });
    expect(activate2.statusCode).toBe(200);

    const lineAfter = local.db
      .prepare(
        `SELECT applied_commission_amount_minor AS c FROM sale_lines WHERE sale_id = ?`,
      )
      .get(create.json().id) as { c: number };
    expect(lineAfter.c).toBe(oracle.totalCommissionMinor);
  });
});
