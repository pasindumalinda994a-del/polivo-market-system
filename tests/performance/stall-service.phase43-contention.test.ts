/**
 * Phase 43 — multi-terminal concurrency against one SQLite (process-level; not two-PC LAN).
 */
import { afterEach, describe, expect, it } from "vitest";

import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import { seedDataset } from "./datasets/seed.ts";
import {
  cleanupTempDatabases,
  createPhase43AuthorizationAdapter,
  createPhase43Run,
  finalizeSaleBill,
  initBoundDatabaseForRun,
  mapPool,
  MetricsRecorder,
  searchFarmers,
} from "./helpers/index.ts";

const openApps: Array<{ close: () => Promise<void> }> = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
  cleanupTempDatabases();
});

describe("Phase 43 SQLite contention", () => {
  it("runs concurrent finalize and search without financial double-commit on distinct keys", async () => {
    const run = createPhase43Run({
      datasetId: "typical-stall",
      workloadId: "S-LAN-MULTI-TERM",
    });
    const local = initBoundDatabaseForRun(run, "contention.sqlite");
    const app = buildTestApp({
      database: local,
      authorization: createPhase43AuthorizationAdapter(),
    });
    openApps.push(app);
    const seeded = await seedDataset(app, "typical-stall");

    const terminalCount = process.env.POLIVO_PHASE43_SMOKE === "1" ? 2 : 4;
    const opsPerTerminal = process.env.POLIVO_PHASE43_SMOKE === "1" ? 2 : 5;
    const metrics = new MetricsRecorder();

    const tasks = Array.from({ length: terminalCount * opsPerTerminal }, (_, i) => i);
    const results = await mapPool(tasks, terminalCount, async (i) => {
      await metrics.time("search", async () => {
        const res = await searchFarmers(app, "F");
        expect([200].includes(res.statusCode)).toBe(true);
        return res;
      });
      return metrics.time("finalize", async () =>
        finalizeSaleBill(app, seeded.catalog, {
          key: `cx-${run.runId.slice(0, 8)}-${i}`,
          businessDate: "2026-11-27",
          traderId: seeded.catalog.traderIds[i % seeded.catalog.traderIds.length],
        }),
      );
    });

    const billNumbers = new Set(results.map((r) => r.billNumber));
    expect(billNumbers.size).toBe(results.length);

    const saleCount = (
      local.db
        .prepare(`SELECT COUNT(*) AS c FROM sales WHERE status = 'finalized'`)
        .get() as { c: number }
    ).c;

    const snapshot = metrics.snapshot();
    run.writeJsonArtifact("contention.json", {
      metadata: run.metadata,
      terminalCount,
      opsPerTerminal,
      uniqueBillNumbers: billNumbers.size,
      finalizedSales: saleCount,
      snapshot,
      limitation: "Multiple injectors on one process are not proof of two-PC LAN acceptance.",
    });

    expect(snapshot.byName.finalize?.errorRate).toBe(0);
    expect(results.length).toBe(terminalCount * opsPerTerminal);
  });
});
