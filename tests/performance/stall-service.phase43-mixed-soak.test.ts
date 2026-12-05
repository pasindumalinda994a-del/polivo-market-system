/**
 * Phase 43 — bounded mixed workload + short idle + resume.
 */
import { afterEach, describe, expect, it } from "vitest";

import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import { seedDataset } from "./datasets/seed.ts";
import {
  cleanupTempDatabases,
  createPhase43AuthorizationAdapter,
  createPhase43Run,
  finalizeSaleBill,
  getMonitoringStatus,
  getSalesSummary,
  initBoundDatabaseForRun,
  MetricsRecorder,
  runArrivalWorkload,
  searchFarmers,
} from "./helpers/index.ts";
import mixedSoak from "./workloads/mixed-soak.json";

const openApps: Array<{ close: () => Promise<void> }> = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
  cleanupTempDatabases();
});

describe("Phase 43 mixed soak", () => {
  it("runs mixed billing/search/report/monitoring, idles, then resumes", async () => {
    const run = createPhase43Run({
      datasetId: "typical-stall",
      workloadId: mixedSoak.id,
    });
    const local = initBoundDatabaseForRun(run, "soak.sqlite");
    const app = buildTestApp({
      database: local,
      authorization: createPhase43AuthorizationAdapter(),
    });
    openApps.push(app);
    const seeded = await seedDataset(app, "typical-stall");

    const smoke = process.env.POLIVO_PHASE43_SMOKE === "1";
    const durationMs = smoke ? mixedSoak.smokeDurationMs : mixedSoak.soakDurationMs;
    const metrics = new MetricsRecorder();
    const startedAt = Date.now();
    let opIndex = 0;

    const first = await runArrivalWorkload({
      arrivalsPerSecond: mixedSoak.arrivalsPerSecond,
      totalOffers: smoke ? 12 : 40,
      maxOutstanding: mixedSoak.maxOutstanding,
      maxDurationMs: durationMs,
      metrics,
      shouldCancel: () => Date.now() - startedAt > durationMs,
      runOne: async () => {
        const i = opIndex;
        opIndex += 1;
        const lane = i % 4;
        if (lane === 0) {
          await finalizeSaleBill(app, seeded.catalog, {
            key: `soak-${run.runId.slice(0, 8)}-${i}`,
            businessDate: "2026-11-27",
          });
        } else if (lane === 1) {
          const res = await searchFarmers(app, "F");
          if (res.statusCode !== 200) {
            throw new Error(`search ${res.statusCode}`);
          }
        } else if (lane === 2) {
          const res = await getSalesSummary(app, "2026-11-01", "2026-11-30");
          if (res.statusCode !== 200) {
            throw new Error(`report ${res.statusCode}`);
          }
        } else {
          const res = await getMonitoringStatus(app);
          if (![200, 401, 403].includes(res.statusCode)) {
            // monitoring may require capability — we granted monitoring.view
            throw new Error(`monitoring ${res.statusCode}`);
          }
          if (res.statusCode !== 200) {
            throw new Error(`monitoring ${res.statusCode}`);
          }
        }
      },
    });

    const rssAfterLoad = process.memoryUsage().rss;
    await new Promise((r) => setTimeout(r, mixedSoak.idleMs));
    const rssAfterIdle = process.memoryUsage().rss;

    const resumeMetrics = new MetricsRecorder();
    await runArrivalWorkload({
      arrivalsPerSecond: 1,
      totalOffers: smoke ? 3 : 8,
      maxOutstanding: 4,
      maxDurationMs: 30_000,
      metrics: resumeMetrics,
      runOne: async (i) => {
        await finalizeSaleBill(app, seeded.catalog, {
          key: `soak-resume-${run.runId.slice(0, 8)}-${i}`,
          businessDate: "2026-11-27",
        });
      },
    });

    const snapshot = first.metrics.snapshot();
    run.writeJsonArtifact("mixed-soak.json", {
      metadata: run.metadata,
      durationMs,
      rationale: "Bounded soak to observe queues/RSS; not a multi-hour stability claim.",
      stoppedReason: first.stoppedReason,
      snapshot,
      rssAfterLoad,
      rssAfterIdle,
      resume: resumeMetrics.snapshot(),
    });

    expect(snapshot.counters.offered).toBeGreaterThan(0);
    expect(resumeMetrics.snapshot().byName.op?.errorRate ?? 0).toBe(0);
  });
});
