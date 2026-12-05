/**
 * Phase 42 concurrency + idempotency with deterministic coordination (no sleeps).
 */
import { afterEach, describe, expect, it } from "vitest";

import { buildApp } from "../../apps/stall-service/src/app.ts";
import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import { MARKET_DAY_BANDS } from "../fixtures/market-day/canonical.ts";
import { runConcurrentPair } from "./helpers/concurrency.ts";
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

async function seed(app: StallApp) {
  const farmer = await app.inject({
    method: "POST",
    url: "/farmers",
    payload: { shortCode: "F1", displayName: "Farmer One" },
    headers: mutationHeaders("cx-farmer"),
  });
  const buyer = await app.inject({
    method: "POST",
    url: "/buyers",
    payload: { shortCode: "B1", displayName: "Buyer One" },
    headers: mutationHeaders("cx-buyer"),
  });
  const vegetable = await app.inject({
    method: "POST",
    url: "/vegetables",
    payload: { shortCode: "CARROT", displayName: "Carrot" },
    headers: mutationHeaders("cx-veg"),
  });
  const packageType = await app.inject({
    method: "POST",
    url: "/package-types",
    payload: { shortCode: "BAG", displayName: "Bag" },
    headers: mutationHeaders("cx-pkg"),
  });
  await app.inject({
    method: "POST",
    url: "/commission-policy/activate",
    payload: { expectedRevision: 1, bands: [...MARKET_DAY_BANDS] },
    headers: mutationHeaders("cx-commission"),
  });
  for (const [partyKind, partyId, key] of [
    ["farmer", farmer.json().id, "cx-of"],
    ["trader", buyer.json().id, "cx-ot"],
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

describe("Phase 42 concurrency and idempotency", () => {
  it("same idempotency key + payload returns one financial effect under concurrent finalize", async () => {
    const dbPath = createTempDbPath("phase42-cx-", "idem.sqlite");
    assertDisposableTestDatabasePath(dbPath);
    const local = initBoundDatabase(dbPath);
    const app = trackApp(buildTestApp({ database: local }));
    const world = await seed(app);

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
      headers: mutationHeaders("cx-create"),
    });
    const preview = await app.inject({
      method: "POST",
      url: `/sales/drafts/${create.json().id}/preview`,
      headers: AUTH_HEADERS,
    });
    const payload = {
      expectedRevision: create.json().revision,
      expectedCalculationFingerprint: preview.json().calculationFingerprint,
    };
    const key = "cx-same-key";

    const [a, b] = await runConcurrentPair(
      () =>
        app.inject({
          method: "POST",
          url: `/sales/drafts/${create.json().id}/finalize`,
          payload,
          headers: mutationHeaders(key),
        }),
      () =>
        app.inject({
          method: "POST",
          url: `/sales/drafts/${create.json().id}/finalize`,
          payload,
          headers: mutationHeaders(key),
        }),
    );

    const statuses = [a.statusCode, b.statusCode].sort();
    // One success; the other success (idempotent replay) or conflict while in-flight
    expect(statuses[0]).toBeGreaterThanOrEqual(200);
    expect(statuses.every((s) => s === 200 || s === 409 || s >= 500)).toBe(true);
    expect(
      (
        local.db.prepare(`SELECT COUNT(*) AS c FROM sales WHERE status = 'finalized'`).get() as {
          c: number;
        }
      ).c,
    ).toBe(1);
    expect(
      (
        local.db
          .prepare(`SELECT COUNT(*) AS c FROM ledger_postings WHERE source_type = 'sale'`)
          .get() as { c: number }
      ).c,
    ).toBe(1);
  });

  it("same key with different payload conflicts without duplicate effect", async () => {
    const dbPath = createTempDbPath("phase42-cx-", "mismatch.sqlite");
    assertDisposableTestDatabasePath(dbPath);
    const local = initBoundDatabase(dbPath);
    const app = trackApp(buildTestApp({ database: local }));
    const world = await seed(app);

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
      headers: mutationHeaders("cx-mm-create"),
    });
    const preview = await app.inject({
      method: "POST",
      url: `/sales/drafts/${create.json().id}/preview`,
      headers: AUTH_HEADERS,
    });
    const first = await app.inject({
      method: "POST",
      url: `/sales/drafts/${create.json().id}/finalize`,
      payload: {
        expectedRevision: create.json().revision,
        expectedCalculationFingerprint: preview.json().calculationFingerprint,
      },
      headers: mutationHeaders("cx-mm-key"),
    });
    expect(first.statusCode).toBe(200);

    // Valid fingerprint shape, different payload → idempotency conflict (not schema 400).
    const otherFingerprint = "a".repeat(64);
    const mismatch = await app.inject({
      method: "POST",
      url: `/sales/drafts/${create.json().id}/finalize`,
      payload: {
        expectedRevision: create.json().revision,
        expectedCalculationFingerprint: otherFingerprint,
      },
      headers: mutationHeaders("cx-mm-key"),
    });
    expect(mismatch.statusCode).toBe(409);
    expect(
      (
        local.db
          .prepare(`SELECT COUNT(*) AS c FROM ledger_postings WHERE source_type = 'sale'`)
          .get() as { c: number }
      ).c,
    ).toBe(1);
  });

  it("legitimate identical purchases with different keys are not deduplicated", async () => {
    const dbPath = createTempDbPath("phase42-cx-", "distinct.sqlite");
    assertDisposableTestDatabasePath(dbPath);
    const local = initBoundDatabase(dbPath);
    const app = trackApp(buildTestApp({ database: local }));
    const world = await seed(app);

    async function finalizeOnce(key: string) {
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
        headers: mutationHeaders(`${key}-c`),
      });
      const preview = await app.inject({
        method: "POST",
        url: `/sales/drafts/${create.json().id}/preview`,
        headers: AUTH_HEADERS,
      });
      return app.inject({
        method: "POST",
        url: `/sales/drafts/${create.json().id}/finalize`,
        payload: {
          expectedRevision: create.json().revision,
          expectedCalculationFingerprint: preview.json().calculationFingerprint,
        },
        headers: mutationHeaders(`${key}-f`),
      });
    }

    const [a, b] = await runConcurrentPair(
      () => finalizeOnce("cx-legit-a"),
      () => finalizeOnce("cx-legit-b"),
    );
    expect(a.statusCode).toBe(200);
    expect(b.statusCode).toBe(200);
    expect(
      (
        local.db.prepare(`SELECT COUNT(*) AS c FROM sales WHERE status = 'finalized'`).get() as {
          c: number;
        }
      ).c,
    ).toBe(2);
  });
});
