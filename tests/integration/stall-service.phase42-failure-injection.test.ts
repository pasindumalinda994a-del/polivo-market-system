/**
 * Phase 42 pre-commit / post-commit failure injection (test-only hooks).
 */
import type { LocalDatabase } from "@polivo/db-local";
import { afterEach, describe, expect, it } from "vitest";

import { buildApp } from "../../apps/stall-service/src/app.ts";
import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import type { FailureInjectionPoint } from "../../apps/stall-service/src/testing/failure-injection.ts";
import { MARKET_DAY_BANDS } from "../fixtures/market-day/canonical.ts";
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

async function seedMinimal(app: StallApp) {
  const farmer = await app.inject({
    method: "POST",
    url: "/farmers",
    payload: { shortCode: "F1", displayName: "Farmer One" },
    headers: mutationHeaders("fi-farmer"),
  });
  const buyer = await app.inject({
    method: "POST",
    url: "/buyers",
    payload: { shortCode: "B1", displayName: "Buyer One" },
    headers: mutationHeaders("fi-buyer"),
  });
  const vegetable = await app.inject({
    method: "POST",
    url: "/vegetables",
    payload: { shortCode: "CARROT", displayName: "Carrot" },
    headers: mutationHeaders("fi-veg"),
  });
  const packageType = await app.inject({
    method: "POST",
    url: "/package-types",
    payload: { shortCode: "BAG", displayName: "Bag" },
    headers: mutationHeaders("fi-pkg"),
  });
  await app.inject({
    method: "POST",
    url: "/commission-policy/activate",
    payload: { expectedRevision: 1, bands: [...MARKET_DAY_BANDS] },
    headers: mutationHeaders("fi-commission"),
  });
  for (const [partyKind, partyId, key] of [
    ["farmer", farmer.json().id, "fi-of"],
    ["trader", buyer.json().id, "fi-ot"],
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
  return {
    farmerId: farmer.json().id as string,
    traderId: buyer.json().id as string,
    vegetableId: vegetable.json().id as string,
    packageTypeId: packageType.json().id as string,
  };
}

function saleCount(local: LocalDatabase): number {
  return (
    local.db.prepare(`SELECT COUNT(*) AS c FROM sales WHERE status = 'finalized'`).get() as {
      c: number;
    }
  ).c;
}

function ledgerSaleCount(local: LocalDatabase): number {
  return (
    local.db
      .prepare(`SELECT COUNT(*) AS c FROM ledger_postings WHERE source_type = 'sale'`)
      .get() as { c: number }
  ).c;
}

describe("Phase 42 failure injection", () => {
  const preCommitPoints: FailureInjectionPoint[] = [
    "before_transaction_start",
    "after_business_writes",
    "before_ledger",
    "before_audit",
    "before_outbox",
    "before_commit",
  ];

  for (const point of preCommitPoints) {
    it(`rolls back completely on ${point}`, async () => {
      const dbPath = createTempDbPath("phase42-fi-", `${point}.sqlite`);
      assertDisposableTestDatabasePath(dbPath);
      const local = initBoundDatabase(dbPath);
      const app = trackApp(buildTestApp({ database: local, enableFailureInjection: true }));
      const world = await seedMinimal(app);
      const injector = (app as ReturnType<typeof buildTestApp>).failureInjection;
      expect(injector).toBeDefined();

      const create = await app.inject({
        method: "POST",
        url: "/sales/drafts",
        payload: {
          traderId: world.traderId,
          businessDate: "2026-11-27",
          lines: [
            {
              farmerId: world.farmerId,
              vegetableId: world.vegetableId,
              packageTypeId: world.packageTypeId,
              unitPricePerKgMinor: 25_000,
              weights: { rows: [{ rowKey: "a", grossWeightHundredths: 1_000 }] },
            },
          ],
        },
        headers: mutationHeaders(`fi-${point}-create`),
      });
      expect(create.statusCode).toBe(201);
      const preview = await app.inject({
        method: "POST",
        url: `/sales/drafts/${create.json().id}/preview`,
        headers: AUTH_HEADERS,
      });
      expect(preview.statusCode).toBe(200);

      injector!.arm(point);
      const failed = await app.inject({
        method: "POST",
        url: `/sales/drafts/${create.json().id}/finalize`,
        payload: {
          expectedRevision: create.json().revision,
          expectedCalculationFingerprint: preview.json().calculationFingerprint,
        },
        headers: mutationHeaders(`fi-${point}-finalize`),
      });
      expect(failed.statusCode).toBeGreaterThanOrEqual(500);

      expect(saleCount(local)).toBe(0);
      expect(ledgerSaleCount(local)).toBe(0);
      const draftStill = local.db
        .prepare(`SELECT status AS s FROM sales WHERE id = ?`)
        .get(create.json().id) as { s: string };
      expect(draftStill.s).toBe("draft");
    });
  }

  it("commits once then recovers idempotently after after_commit_before_response", async () => {
    const dbPath = createTempDbPath("phase42-fi-", "post-response.sqlite");
    assertDisposableTestDatabasePath(dbPath);
    const local = initBoundDatabase(dbPath);
    const app = trackApp(buildTestApp({ database: local, enableFailureInjection: true }));
    const world = await seedMinimal(app);
    const injector = (app as ReturnType<typeof buildTestApp>).failureInjection!;

    const create = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: world.traderId,
        businessDate: "2026-11-27",
        lines: [
          {
            farmerId: world.farmerId,
            vegetableId: world.vegetableId,
            packageTypeId: world.packageTypeId,
            unitPricePerKgMinor: 25_000,
            weights: { rows: [{ rowKey: "a", grossWeightHundredths: 1_000 }] },
          },
        ],
      },
      headers: mutationHeaders("fi-post-create"),
    });
    const preview = await app.inject({
      method: "POST",
      url: `/sales/drafts/${create.json().id}/preview`,
      headers: AUTH_HEADERS,
    });

    injector.arm("after_commit_before_response");
    const lost = await app.inject({
      method: "POST",
      url: `/sales/drafts/${create.json().id}/finalize`,
      payload: {
        expectedRevision: create.json().revision,
        expectedCalculationFingerprint: preview.json().calculationFingerprint,
      },
      headers: mutationHeaders("fi-post-finalize"),
    });
    expect(lost.statusCode).toBeGreaterThanOrEqual(500);
    expect(saleCount(local)).toBe(1);
    expect(ledgerSaleCount(local)).toBe(1);

    // Retry same idempotency key — single financial effect
    const retry = await app.inject({
      method: "POST",
      url: `/sales/drafts/${create.json().id}/finalize`,
      payload: {
        expectedRevision: create.json().revision,
        expectedCalculationFingerprint: preview.json().calculationFingerprint,
      },
      headers: mutationHeaders("fi-post-finalize"),
    });
    expect(retry.statusCode).toBe(200);
    expect(saleCount(local)).toBe(1);
    expect(ledgerSaleCount(local)).toBe(1);
  });
});
