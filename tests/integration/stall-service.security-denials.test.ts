import { afterEach, describe, expect, it } from "vitest";

import { buildApp } from "../../apps/stall-service/src/app.ts";
import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import { createTestAuthorizationAdapter } from "../../apps/stall-service/src/testing/test-auth.ts";
import {
  cleanupTempDatabases,
  createTempDbPath,
  initBoundDatabase,
} from "./helpers/temp-db.ts";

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
  "x-polivo-device-signed-at": "2026-11-26T08:00:00.000Z",
  "x-polivo-device-signature": "test-signature",
  "x-polivo-session": "test-session-secret",
};

/**
 * Phase 41 security denial suite: capability and unauthenticated rejection for
 * backup, recovery, monitoring, and support surfaces. Financial no-side-effect
 * denials remain covered in domain payment/correction integration tests.
 */
describe("stall-service security denials", () => {
  it("rejects unauthenticated backup and monitoring reads", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-sec-", "unauth.sqlite"));
    const app = trackApp(buildTestApp({ database: local, authorize: false }));

    for (const url of ["/backup/workspace", "/monitoring/status", "/monitoring/alerts"]) {
      const response = await app.inject({ method: "GET", url });
      expect(response.statusCode, url).toBe(401);
      expect(response.json()).toMatchObject({ code: "UNAUTHENTICATED" });
    }
  });

  it("rejects missing backup and monitoring capabilities without mutations", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-sec-", "caps.sqlite"));
    const app = trackApp(
      buildTestApp({
        database: local,
        authorization: createTestAuthorizationAdapter({
          principal: {
            actorRef: "cashier",
            deviceRef: "device-cashier",
            capabilities: new Set(["bills.create", "accounts.view"]),
          },
        }),
      }),
    );

    const backup = await app.inject({
      method: "GET",
      url: "/backup/workspace",
      headers: AUTH_HEADERS,
    });
    expect(backup.statusCode).toBe(403);
    expect(backup.json().code).toBe("FORBIDDEN");

    const create = await app.inject({
      method: "POST",
      url: "/backup/create",
      payload: { requestId: "sec-backup-1", includeCloudUpload: false },
      headers: { ...AUTH_HEADERS, "idempotency-key": "sec-backup-1" },
    });
    expect(create.statusCode).toBe(403);

    const monitoring = await app.inject({
      method: "GET",
      url: "/monitoring/status",
      headers: AUTH_HEADERS,
    });
    expect(monitoring.statusCode).toBe(403);

    const acknowledge = await app.inject({
      method: "POST",
      url: "/monitoring/alerts/acknowledge",
      payload: { incidentId: "inc-missing" },
      headers: AUTH_HEADERS,
    });
    expect(acknowledge.statusCode).toBe(403);

    const support = await app.inject({
      method: "POST",
      url: "/monitoring/diagnostics/preview",
      payload: {
        categories: ["health"],
      },
      headers: AUTH_HEADERS,
    });
    expect(support.statusCode).toBe(403);
  });

  it("keeps production buildApp free of test fixture mutation routes", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-sec-", "prod.sqlite"));
    const production = trackApp(buildApp({ database: local, logger: false }));
    const response = await production.inject({
      method: "POST",
      url: "/__test__/fixture/bump-trader-bill",
      payload: { billId: "bill-1", expectedRevision: 1, note: "x" },
      headers: { "idempotency-key": "sec-fixture" },
    });
    expect(response.statusCode).toBe(404);
  });

  it("allows authorized monitoring.view while still denying acknowledge", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-sec-", "view.sqlite"));
    const app = trackApp(
      buildTestApp({
        database: local,
        authorization: createTestAuthorizationAdapter({
          principal: {
            actorRef: "viewer",
            deviceRef: "device-viewer",
            capabilities: new Set(["monitoring.view"]),
          },
        }),
      }),
    );

    const status = await app.inject({
      method: "GET",
      url: "/monitoring/status",
      headers: AUTH_HEADERS,
    });
    expect(status.statusCode).toBe(200);

    const acknowledge = await app.inject({
      method: "POST",
      url: "/monitoring/alerts/acknowledge",
      payload: { incidentId: "inc-missing" },
      headers: AUTH_HEADERS,
    });
    expect(acknowledge.statusCode).toBe(403);
  });
});
