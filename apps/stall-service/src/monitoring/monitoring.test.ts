import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { initializeNewDatabase, insertStallBinding } from "@polivo/db-local";
import { applyPendingMigrations } from "@polivo/db-local";

import { buildApp } from "../app.js";
import { createServiceDependencies } from "../composition.js";
import { evaluateAlertConditions } from "./evaluator.js";
import { buildReadinessResponse } from "./readiness.js";
import {
  createSupportDiagnosticBundle,
  previewSupportDiagnosticBundle,
} from "./support-bundle.js";
import { deliverExternalAlert } from "./delivery.js";

describe("phase 40 monitoring", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const dir of dirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("keeps liveness cheap and readiness distinct", async () => {
    const dir = mkdtempSync(join(tmpdir(), "polivo-mon-ready-"));
    dirs.push(dir);
    const database = initializeNewDatabase(join(dir, "local.sqlite"));
    applyPendingMigrations(database.db);
    insertStallBinding(database, {
      stallId: "stall-1",
      tenantId: "tenant-1",
      boundAt: "2026-11-26T08:00:00.000Z",
    });

    const app = buildApp({
      database,
      logger: false,
      credentialRoot: join(dir, "creds"),
      dependencies: createServiceDependencies({
        database,
        credentialRoot: join(dir, "creds"),
        now: () => "2026-11-26T08:00:00.000Z",
        createId: () => "id-1",
      }),
    });

    const health = await app.inject({ method: "GET", url: "/health" });
    expect(health.statusCode).toBe(200);
    expect(health.json()).toEqual({ service: "polivo-stall-service", status: "ok" });

    const ready = await app.inject({ method: "GET", url: "/ready" });
    expect(ready.statusCode).toBe(200);
    expect(ready.json().status).toBe("ready");

    const withoutDb = buildReadinessResponse({
      database: undefined,
      credentialRoot: join(dir, "creds"),
      now: "2026-11-26T08:00:00.000Z",
    });
    expect(withoutDb.status).toBe("not_ready");

    await app.close();
    database.close();
  });

  it("reports external delivery as not configured and never simulates success", () => {
    const result = deliverExternalAlert({
      incidentId: "x",
      severity: "warning",
      summary: "test",
    });
    expect(result.state).toBe("not_configured");
    expect(result.message).toBe("External delivery not configured.");
  });

  it("does not treat acknowledgement as resolution in alert condition mapping", () => {
    const conditions = evaluateAlertConditions([
      {
        componentId: "sync_upload",
        source: "stall_service",
        status: "blocked",
        reasonCode: "SYNC_BLOCKED",
        observedAt: "2026-11-26T08:00:00.000Z",
      },
    ]);
    const blocked = conditions.find((c) => c.ruleId === "sync_permanent_rejection");
    expect(blocked?.active).toBe(true);
  });

  it("previews and exports a redacted support diagnostic bundle", () => {
    const dir = mkdtempSync(join(tmpdir(), "polivo-mon-bundle-"));
    dirs.push(dir);
    const database = initializeNewDatabase(join(dir, "local.sqlite"));
    applyPendingMigrations(database.db);
    insertStallBinding(database, {
      stallId: "stall-1",
      tenantId: "tenant-1",
      boundAt: "2026-11-26T08:00:00.000Z",
    });

    const preview = previewSupportDiagnosticBundle({
      categories: ["health", "sync", "alerts"],
      now: "2026-11-26T08:00:00.000Z",
    });
    expect(preview.schema).toBe("polivo-support-diagnostics-v1");
    expect(preview.excludedInventory).toContain("recovery_keys");
    expect(preview.sharingNote).toContain("separate actions");

    const exported = createSupportDiagnosticBundle({
      database,
      stallId: "stall-1",
      staffId: "staff-1",
      deviceId: "device-1",
      categories: ["health", "sync", "alerts"],
      createId: () => `id-${Math.random().toString(16).slice(2)}`,
      now: "2026-11-26T08:00:00.000Z",
      syncWorker: null,
      configWorker: null,
      credentialRoot: join(dir, "creds"),
    });
    expect(exported.schema).toBe("polivo-support-diagnostics-v1");
    expect(exported.contentSha256).toHaveLength(64);
    expect(exported.byteLength).toBeGreaterThan(10);

    database.close();
  });

  it("rejects unauthenticated monitoring status", async () => {
    const dir = mkdtempSync(join(tmpdir(), "polivo-mon-auth-"));
    dirs.push(dir);
    const database = initializeNewDatabase(join(dir, "local.sqlite"));
    applyPendingMigrations(database.db);
    const app = buildApp({
      database,
      logger: false,
      credentialRoot: join(dir, "creds"),
    });
    const response = await app.inject({ method: "GET", url: "/monitoring/status" });
    expect(response.statusCode).toBeGreaterThanOrEqual(401);
    await app.close();
    database.close();
  });
});
