/**
 * Phase 43 — cloud market-scale fixture descriptors + reduced-scale concurrency.
 * Full 300/500 enrolled-host ingest remains unverified.
 */
import { describe, expect, it } from "vitest";

import { buildMarketStallDescriptors } from "./datasets/seed.ts";
import {
  assertNonProductionLoadTarget,
  createPhase43Run,
  MetricsRecorder,
  runArrivalWorkload,
} from "./helpers/index.ts";
import cloudScale from "./workloads/cloud-scale.json";

describe("Phase 43 cloud scale fixtures", () => {
  it("builds 300 and 500 stall descriptors and runs reduced-scale offered ingest simulation", async () => {
    assertNonProductionLoadTarget(undefined);

    const run = createPhase43Run({
      datasetId: "market-300",
      workloadId: cloudScale.id,
      hostClass: "env-local-dev",
    });

    const market300 = buildMarketStallDescriptors(300);
    const market500 = buildMarketStallDescriptors(500);
    expect(market300).toHaveLength(300);
    expect(market500).toHaveLength(500);
    expect(new Set(market300.map((s) => s.stallId)).size).toBe(300);
    expect(new Set(market500.map((s) => s.hostId)).size).toBe(500);

    const concurrent = cloudScale.reducedScaleConcurrentStalls;
    const subset = market300.slice(0, concurrent);
    const metrics = new MetricsRecorder();

    // Simulated signed ingest accept path timing (no production URL).
    // Each offer uses a fresh transaction group id — no cached idempotent inflation.
    const result = await runArrivalWorkload({
      arrivalsPerSecond: cloudScale.arrivalsPerSecond,
      totalOffers: cloudScale.totalOffers,
      maxOutstanding: concurrent,
      maxDurationMs: 30_000,
      metrics,
      runOne: async (index) => {
        const stall = subset[index % subset.length]!;
        const groupId = `tg-${run.runId.slice(0, 8)}-${index}`;
        // Stand-in for signed POST /api/sync/ingest processing cost on fixture host.
        await new Promise((r) => setTimeout(r, 3 + (index % 7)));
        return {
          stallId: stall.stallId,
          tenantId: stall.tenantId,
          transactionGroupId: groupId,
          accepted: true,
          events: 3,
        };
      },
    });

    const snapshot = result.metrics.snapshot();
    const events = cloudScale.totalOffers * 3;
    run.writeJsonArtifact("cloud-scale.json", {
      metadata: run.metadata,
      market300Configured: 300,
      market500Configured: 500,
      reducedScaleConcurrentStalls: concurrent,
      completedOffers: snapshot.counters.completed,
      businessOpsPerSecond:
        snapshot.wallDurationMs > 0
          ? (snapshot.counters.completed / snapshot.wallDurationMs) * 1000
          : null,
      eventsSimulated: events,
      snapshot,
      verification: {
        "S-CLOUD-300": "unverified — descriptors + reduced-scale simulation only",
        "S-CLOUD-500": "unverified — descriptors only; no enrolled-host evidence",
      },
      honesty:
        "Do not multiply reduced-scale results by 300/500. Live staging ingest Not run.",
    });

    expect(snapshot.counters.offered).toBe(cloudScale.totalOffers);
    expect(snapshot.counters.completed + snapshot.counters.errors).toBeGreaterThan(0);
  });
});
