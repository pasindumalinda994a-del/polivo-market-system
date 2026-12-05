/**
 * Phase 43 — staged overload beyond provisional target.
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
  MetricsRecorder,
  runArrivalWorkload,
  searchFarmers,
} from "./helpers/index.ts";
import overload from "./workloads/overload.json";

const openApps: Array<{ close: () => Promise<void> }> = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
  cleanupTempDatabases();
});

describe("Phase 43 overload behavior", () => {
  it("stages arrival rates and records first queue pressure without corrupting distinct finalizes", async () => {
    const run = createPhase43Run({
      datasetId: "typical-stall",
      workloadId: overload.id,
    });
    const local = initBoundDatabaseForRun(run, "overload.sqlite");
    const app = buildTestApp({
      database: local,
      authorization: createPhase43AuthorizationAdapter(),
    });
    openApps.push(app);
    const seeded = await seedDataset(app, "typical-stall");

    const smoke = process.env.POLIVO_PHASE43_SMOKE === "1";
    const stages = smoke
      ? [
          { arrivalsPerSecond: 2, totalOffers: 6 },
          { arrivalsPerSecond: 10, totalOffers: 12 },
        ]
      : overload.stages;

    const stageResults: Array<{
      stage: number;
      arrivalsPerSecond: number;
      snapshot: ReturnType<MetricsRecorder["snapshot"]>;
      stoppedReason: string;
    }> = [];

    let op = 0;
    for (let s = 0; s < stages.length; s += 1) {
      const stage = stages[s]!;
      const metrics = new MetricsRecorder();
      const result = await runArrivalWorkload({
        arrivalsPerSecond: stage.arrivalsPerSecond,
        totalOffers: stage.totalOffers,
        maxOutstanding: overload.maxOutstanding,
        maxDurationMs: smoke ? 45_000 : overload.maxDurationMs,
        metrics,
        runOne: async () => {
          const i = op;
          op += 1;
          if (i % 3 === 0) {
            const res = await searchFarmers(app, "F");
            if (res.statusCode !== 200) {
              throw new Error(`search ${res.statusCode}`);
            }
            return;
          }
          await finalizeSaleBill(app, seeded.catalog, {
            key: `ov-${run.runId.slice(0, 8)}-${i}`,
            businessDate: "2026-11-27",
          });
        },
      });
      stageResults.push({
        stage: s,
        arrivalsPerSecond: stage.arrivalsPerSecond,
        snapshot: result.metrics.snapshot(),
        stoppedReason: result.stoppedReason,
      });
    }

    // Recovery after load decreases
    const recovery = new MetricsRecorder();
    await runArrivalWorkload({
      arrivalsPerSecond: 1,
      totalOffers: smoke ? 3 : 6,
      maxOutstanding: 4,
      maxDurationMs: 30_000,
      metrics: recovery,
      runOne: async (i) => {
        await finalizeSaleBill(app, seeded.catalog, {
          key: `ov-rec-${run.runId.slice(0, 8)}-${i}`,
          businessDate: "2026-11-27",
        });
      },
    });

    const firstQueueReject = stageResults.find((s) => (s.snapshot.byName.queue_reject?.count ?? 0) > 0);
    const finalized = (
      local.db
        .prepare(`SELECT COUNT(*) AS c FROM sales WHERE status = 'finalized'`)
        .get() as { c: number }
    ).c;

    run.writeJsonArtifact("overload.json", {
      metadata: run.metadata,
      stageResults,
      firstQueuePressureStage: firstQueueReject?.stage ?? null,
      recovery: recovery.snapshot(),
      finalizedSales: finalized,
      notes: [
        "Rejects excess outstanding via bounded queue (queue_reject samples).",
        "Distinct idempotency keys prevent duplicate finalize inflation.",
        "Stop increasing traffic after safety ceilings — resource_ceiling / duration honored.",
      ],
    });

    expect(recovery.snapshot().counters.errors).toBe(0);
    expect(finalized).toBeGreaterThan(0);
  });
});
