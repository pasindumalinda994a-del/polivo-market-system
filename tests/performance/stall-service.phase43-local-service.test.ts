/**
 * Phase 43 — local service latency (search, draft, finalize, payment).
 */
import { afterEach, describe, expect, it } from "vitest";

import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import { countCoreRows, seedDataset } from "./datasets/seed.ts";
import {
  createPhase43AuthorizationAdapter,
  finalizeSaleBill,
  MetricsRecorder,
  postPartialTraderReceipt,
  searchBuyers,
  searchFarmers,
  cleanupTempDatabases,
  createPhase43Run,
  initBoundDatabaseForRun,
} from "./helpers/index.ts";

const openApps: Array<{ close: () => Promise<void> }> = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
  cleanupTempDatabases();
});

describe("Phase 43 local service benchmarks", () => {
  it("measures search, finalize, and payment latencies on typical-stall", async () => {
    const run = createPhase43Run({
      datasetId: "typical-stall",
      workloadId: "S-LOCAL-TYPICAL",
      hostClass: process.env.CI ? "env-ci-smoke" : "env-local-dev",
    });
    const local = initBoundDatabaseForRun(run, "local.sqlite");
    const app = buildTestApp({
      database: local,
      authorization: createPhase43AuthorizationAdapter(),
    });
    openApps.push(app);

    const seeded = await seedDataset(app, "typical-stall");
    expect(seeded.finalizedBills).toBeGreaterThan(0);
    const rows = countCoreRows(local);

    const metrics = new MetricsRecorder();
    const searchSamples = 10;
    for (let i = 0; i < searchSamples; i += 1) {
      await metrics.time("search_farmers", async () => {
        const res = await searchFarmers(app, i % 2 === 0 ? "F1" : "ගො");
        expect(res.statusCode).toBe(200);
        return res;
      });
      await metrics.time("search_buyers", async () => {
        const res = await searchBuyers(app, "B1");
        expect(res.statusCode).toBe(200);
        return res;
      });
    }

    const finalizeCount = process.env.POLIVO_PHASE43_SMOKE === "1" ? 3 : 8;
    const bills: Array<{ traderBillId: string }> = [];
    for (let i = 0; i < finalizeCount; i += 1) {
      const bill = await metrics.time("finalize", async () =>
        finalizeSaleBill(app, seeded.catalog, {
          key: `bench-fin-${i}-${run.runId.slice(0, 8)}`,
          businessDate: "2026-11-27",
        }),
      );
      bills.push(bill);
    }

    for (let i = 0; i < bills.length; i += 1) {
      await metrics.time("payment", async () =>
        postPartialTraderReceipt(
          app,
          seeded.catalog.traderId,
          bills[i]!.traderBillId,
          25_000,
          `bench-pay-${i}-${run.runId.slice(0, 8)}`,
        ),
      );
    }

    const snapshot = metrics.snapshot();
    run.writeJsonArtifact("local-service.json", {
      metadata: run.metadata,
      rows,
      seedNotes: seeded.notes,
      snapshot,
      provisionalBudgetsMs: {
        search: 150,
        finalize: 500,
        payment: 500,
      },
    });

    expect(snapshot.byName.search_farmers?.count).toBe(searchSamples);
    expect(snapshot.byName.finalize?.count).toBe(finalizeCount);
    expect(snapshot.byName.finalize?.errorRate).toBe(0);
    expect(snapshot.counters.completed).toBeGreaterThan(0);
    // Soft observation only — do not fail CI on wall-clock.
    expect(snapshot.byName.finalize?.p95).not.toBeNull();
  });
});
