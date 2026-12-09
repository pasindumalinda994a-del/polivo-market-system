import { afterEach, describe, expect, it } from "vitest";

import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import { cleanupTempDatabases, createTempDbPath, initBoundDatabase } from "./helpers/temp-db.ts";

type StallApp = ReturnType<typeof buildTestApp>;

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
  "x-polivo-device-signed-at": "2026-11-09T08:00:00.000Z",
  "x-polivo-device-signature": "test-signature",
  "x-polivo-session": "test-session-secret",
};

function headers(idempotencyKey: string): Record<string, string> {
  return { ...AUTH_HEADERS, "idempotency-key": idempotencyKey };
}

describe("phase 43C party identity", () => {
  it("reuses a temporary buyer, rejects the permanent collision, and hides it from the master list", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-identity-", "buyers.sqlite"));
    const app = buildTestApp({ database: local });
    openApps.push(app);

    const created = await app.inject({
      method: "POST",
      url: "/buyers/temporary",
      payload: { shortCode: "ka." },
      headers: headers("temp-1"),
    });
    expect(created.statusCode).toBe(200);
    const first = created.json();
    expect(first).toMatchObject({
      shortCode: "ka.",
      registrationClassification: "temporary",
      normalizedCode: "KA",
    });

    const again = await app.inject({
      method: "POST",
      url: "/buyers/temporary",
      payload: { shortCode: "KA." },
      headers: headers("temp-2"),
    });
    expect(again.statusCode).toBe(200);
    expect(again.json().id).toBe(first.id);

    const permanent = await app.inject({
      method: "POST",
      url: "/buyers",
      payload: { shortCode: "KA", displayName: "Someone else" },
      headers: headers("perm-1"),
    });
    expect(permanent.statusCode).toBe(409);

    const master = await app.inject({
      method: "GET",
      url: "/buyers?active=all",
      headers: AUTH_HEADERS,
    });
    expect(master.json().items).toEqual([]);

    const suggestions = await app.inject({
      method: "GET",
      url: "/buyers/identity-suggestions?q=ka",
      headers: AUTH_HEADERS,
    });
    expect(suggestions.statusCode).toBe(200);
    expect(suggestions.json().items).toHaveLength(1);

    const farmer = await app.inject({
      method: "POST",
      url: "/farmers",
      payload: { shortCode: "KA", displayName: "Farmer KA" },
      headers: headers("farmer-ka"),
    });
    expect(farmer.statusCode).toBe(201);

    const dotted = await app.inject({
      method: "POST",
      url: "/farmers",
      payload: { shortCode: "MA.", displayName: "Not temporary here" },
      headers: headers("farmer-dot"),
    });
    expect(dotted.statusCode).toBe(400);

    const missing = await app.inject({
      method: "GET",
      url: "/buyers/identity-resolve?code=ZZ",
      headers: AUTH_HEADERS,
    });
    expect(missing.statusCode).toBe(404);
  });

  it("returns the same temporary farmer when two creates race, allows temporary draft linkage, and rejects temporary finalize", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-identity-", "race.sqlite"));
    const app = buildTestApp({ database: local });
    openApps.push(app);

    const [first, second] = await Promise.all([
      app.inject({
        method: "POST",
        url: "/farmers/temporary",
        payload: { shortCode: "SU." },
        headers: headers("race-1"),
      }),
      app.inject({
        method: "POST",
        url: "/farmers/temporary",
        payload: { shortCode: "su." },
        headers: headers("race-2"),
      }),
    ]);
    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);
    expect(second.json().id).toBe(first.json().id);
    expect(
      local.db.prepare(`SELECT COUNT(*) AS c FROM farmers WHERE normalized_code = 'SU'`).get(),
    ).toEqual({ c: 1 });

    const opening = await app.inject({
      method: "POST",
      url: "/openings/drafts",
      payload: {
        partyKind: "farmer",
        partyId: first.json().id,
        direction: "stall_owes_farmer",
        amountMinor: 0,
        cutoffDate: "2026-11-01",
      },
      headers: headers("open-temp"),
    });
    expect(opening.statusCode).toBe(400);
    expect(opening.json().issues[0].code).toBe("TEMPORARY_PARTY");

    const vegetable = await app.inject({
      method: "POST",
      url: "/vegetables",
      payload: { shortCode: "CARROT", displayName: "Carrot" },
      headers: headers("veg"),
    });
    const packageType = await app.inject({
      method: "POST",
      url: "/package-types",
      payload: { shortCode: "BAG", displayName: "Bag" },
      headers: headers("pkg"),
    });
    const buyer = await app.inject({
      method: "POST",
      url: "/buyers/temporary",
      payload: { shortCode: "BX." },
      headers: headers("temp-buyer"),
    });
    const farmer = await app.inject({
      method: "POST",
      url: "/farmers",
      payload: { shortCode: "FA", displayName: "Farmer A" },
      headers: headers("perm-farmer"),
    });
    const draft = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: buyer.json().id,
        businessDate: "2026-11-10",
        lines: [
          {
            farmerId: farmer.json().id,
            vegetableId: vegetable.json().id,
            packageTypeId: packageType.json().id,
            unitPricePerKgMinor: 20_000,
            weights: {
              packagingWeightHundredths: 0,
              rows: [{ rowKey: "1", grossWeightHundredths: 1000 }],
            },
          },
        ],
      },
      headers: headers("sale-temp"),
    });
    expect(draft.statusCode).toBe(201);
    expect(draft.json().status).toBe("draft");
    expect(draft.json().traderId).toBe(buyer.json().id);
    expect(local.db.prepare(`SELECT COUNT(*) AS c FROM sales WHERE status = 'draft'`).get()).toEqual(
      { c: 1 },
    );

    const finalize = await app.inject({
      method: "POST",
      url: `/sales/drafts/${draft.json().id}/finalize`,
      payload: {
        expectedRevision: draft.json().revision,
        expectedCalculationFingerprint: "a".repeat(64),
      },
      headers: headers("finalize-temp"),
    });
    expect(finalize.statusCode).toBe(400);
    expect(finalize.json().issues[0].code).toBe("TEMPORARY_PARTY");
    expect(
      local.db.prepare(`SELECT COUNT(*) AS c FROM sales WHERE status = 'finalized'`).get(),
    ).toEqual({ c: 0 });
  });

  it("records a deactivation reason without removing the buyer", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-identity-", "reason.sqlite"));
    const app = buildTestApp({ database: local });
    openApps.push(app);
    const created = await app.inject({
      method: "POST",
      url: "/buyers",
      payload: { shortCode: "NI", displayName: "Nimal" },
      headers: headers("create-ni"),
    });
    const buyer = created.json();
    const status = await app.inject({
      method: "PATCH",
      url: `/buyers/${buyer.id}/status`,
      payload: { expectedRevision: 1, status: "inactive", reason: "Left the market" },
      headers: headers("status-ni"),
    });
    expect(status.statusCode).toBe(200);
    expect(status.json().id).toBe(buyer.id);
    expect(status.json().isActive).toBe(false);
    const audit = local.db
      .prepare(`SELECT reason FROM audit_events WHERE action = 'buyer.status_changed'`)
      .get() as { reason: string };
    expect(audit.reason).toBe("Left the market");
  });
});
