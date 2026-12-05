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

const AUTH_HEADERS = {
  "x-polivo-device-id": "test-device",
  "x-polivo-device-signed-at": "2026-12-03T08:00:00.000Z",
  "x-polivo-device-signature": "test-signature",
  "x-polivo-session": "test-session-secret",
};

function mutationHeaders(idempotencyKey: string): Record<string, string> {
  return { ...AUTH_HEADERS, "idempotency-key": idempotencyKey };
}

function counts(local: ReturnType<typeof initBoundDatabase>) {
  const read = (sql: string) => (local.db.prepare(sql).get() as { count: number }).count;
  return {
    sales: read("SELECT COUNT(*) AS count FROM sales"),
    lines: read("SELECT COUNT(*) AS count FROM sale_lines"),
    ledger: read("SELECT COUNT(*) AS count FROM ledger_entries"),
    bills: read("SELECT COUNT(*) AS count FROM trader_bills"),
    outbox: read("SELECT COUNT(*) AS count FROM sync_outbox"),
  };
}

describe("stall-service vegetable package rules", () => {
  it("saves a rule, previews the tomato box example, and does not post", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-rules-", "preview.sqlite"));
    const app = buildTestApp({ database: local });
    openApps.push(app);

    const vegetable = await app.inject({
      method: "POST",
      url: "/vegetables",
      payload: { shortCode: "TO", displayName: "Tomato" },
      headers: mutationHeaders("veg-to"),
    });
    const packageType = await app.inject({
      method: "POST",
      url: "/package-types",
      payload: { shortCode: "BOX", displayName: "Box" },
      headers: mutationHeaders("pkg-box"),
    });
    expect(vegetable.statusCode).toBe(201);
    expect(packageType.statusCode).toBe(201);
    const vegetableId = vegetable.json().id as string;
    const packageTypeId = packageType.json().id as string;

    const saved = await app.inject({
      method: "PUT",
      url: `/vegetables/${vegetableId}/package-rules/${packageTypeId}`,
      payload: {
        expectedRevision: null,
        deductionWeightHundredths: 400,
        rentPerPackageMinor: 18000,
      },
      headers: mutationHeaders("rule-box"),
    });
    expect(saved.statusCode).toBe(200);
    expect(saved.json()).toMatchObject({ revision: 1, deductionWeightHundredths: 400 });

    const before = counts(local);
    const preview = await app.inject({
      method: "POST",
      url: "/catalog/calculation-preview",
      payload: {
        vegetableId,
        packageTypeId,
        grossWeightHundredths: 2500,
        packageQuantity: 1,
        pricePerKgMinor: 10000,
        expectedRuleRevision: 1,
      },
      headers: AUTH_HEADERS,
    });
    expect(preview.statusCode).toBe(200);
    expect(preview.json()).toMatchObject({
      netBillingWeightHundredths: 2100,
      vegetableValueMinor: 210000,
      totalPackagingRentMinor: 18000,
      buyerLineTotalMinor: 228000,
      postingEnabled: false,
      roundingAuthoritative: false,
      commissionAvailability: "no_active_policy",
      commission: null,
    });
    expect(counts(local)).toEqual(before);

    const stale = await app.inject({
      method: "POST",
      url: "/catalog/calculation-preview",
      payload: {
        vegetableId,
        packageTypeId,
        grossWeightHundredths: 2500,
        packageQuantity: 1,
        pricePerKgMinor: 10000,
        expectedRuleRevision: 9,
      },
      headers: AUTH_HEADERS,
    });
    expect(stale.statusCode).toBe(409);

    const negative = await app.inject({
      method: "POST",
      url: "/catalog/calculation-preview",
      payload: {
        vegetableId,
        packageTypeId,
        grossWeightHundredths: 500,
        packageQuantity: 2,
        pricePerKgMinor: 10000,
        expectedRuleRevision: 1,
      },
      headers: AUTH_HEADERS,
    });
    expect(negative.statusCode).toBe(400);

    const conflict = await app.inject({
      method: "PUT",
      url: `/vegetables/${vegetableId}/package-rules/${packageTypeId}`,
      payload: {
        expectedRevision: 1,
        deductionWeightHundredths: 300,
        rentPerPackageMinor: 20000,
      },
      headers: mutationHeaders("rule-stale"),
    });
    expect(conflict.statusCode).toBe(200);
    const replay = await app.inject({
      method: "PUT",
      url: `/vegetables/${vegetableId}/package-rules/${packageTypeId}`,
      payload: {
        expectedRevision: 1,
        deductionWeightHundredths: 100,
        rentPerPackageMinor: 100,
      },
      headers: mutationHeaders("rule-conflict"),
    });
    expect(replay.statusCode).toBe(409);
    const current = local.db
      .prepare(
        `SELECT deduction_weight_hundredths AS deduction, revision
         FROM vegetable_package_rules WHERE vegetable_id = ?`,
      )
      .get(vegetableId) as { deduction: number; revision: number };
    expect(current).toEqual({ deduction: 300, revision: 2 });

    const audit = local.db
      .prepare(
        `SELECT change_details_json AS details
         FROM audit_events
         WHERE action = 'vegetable_package_rule.saved'
         ORDER BY occurred_at DESC
         LIMIT 1`,
      )
      .get() as { details: string };
    const details = JSON.parse(audit.details) as {
      previous: { deductionWeightHundredths: number };
      rule: { deductionWeightHundredths: number };
    };
    expect(details.previous.deductionWeightHundredths).toBe(400);
    expect(details.rule.deductionWeightHundredths).toBe(300);
  });

  it("rejects a missing rule, another stall, and a session without catalog.manage", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-rules-", "guard.sqlite"));
    const app = buildTestApp({ database: local });
    openApps.push(app);

    const vegetable = (
      await app.inject({
        method: "POST",
        url: "/vegetables",
        payload: { shortCode: "BE", displayName: "Beetroot" },
        headers: mutationHeaders("veg-be"),
      })
    ).json() as { id: string };
    const packageType = (
      await app.inject({
        method: "POST",
        url: "/package-types",
        payload: { shortCode: "BAG", displayName: "Bag" },
        headers: mutationHeaders("pkg-bag"),
      })
    ).json() as { id: string };

    const missing = await app.inject({
      method: "POST",
      url: "/catalog/calculation-preview",
      payload: {
        vegetableId: vegetable.id,
        packageTypeId: packageType.id,
        grossWeightHundredths: 2500,
        packageQuantity: 1,
        pricePerKgMinor: 10000,
        expectedRuleRevision: 1,
      },
      headers: AUTH_HEADERS,
    });
    expect(missing.statusCode).toBe(400);
    expect(JSON.stringify(missing.json())).toContain("MISSING_PACKAGE_RULE");

    local.db
      .prepare(
        `INSERT INTO vegetables (
           id, stall_id, short_code, display_name, is_active, revision, created_at, updated_at
         ) VALUES ('other-veg', 'other-stall', 'XX', 'Other', 1, 1, '2026-12-03T00:00:00.000Z', '2026-12-03T00:00:00.000Z')`,
      )
      .run();
    const foreign = await app.inject({
      method: "PUT",
      url: `/vegetables/other-veg/package-rules/${packageType.id}`,
      payload: {
        expectedRevision: null,
        deductionWeightHundredths: 0,
        rentPerPackageMinor: 0,
      },
      headers: mutationHeaders("foreign-rule"),
    });
    expect(foreign.statusCode).toBe(404);

    const limited = buildTestApp({
      database: local,
      authorization: createTestAuthorizationAdapter({
        principal: {
          actorRef: "cashier-like",
          deviceRef: "test-device",
          capabilities: new Set(["parties.register_edit"]),
        },
      }),
    });
    openApps.push(limited);
    const denied = await limited.inject({
      method: "PUT",
      url: `/vegetables/${vegetable.id}/package-rules/${packageType.id}`,
      payload: {
        expectedRevision: null,
        deductionWeightHundredths: 0,
        rentPerPackageMinor: 0,
      },
      headers: mutationHeaders("denied-rule"),
    });
    expect(denied.statusCode).toBe(403);
  });
});
