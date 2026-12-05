/**
 * Phase 43 — offline backlog / reconnect-storm simulation (local outbox selection + drain).
 * Full enrolled-host cloud drain remains unverified.
 */
import { afterEach, describe, expect, it } from "vitest";

import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import { seedDataset } from "./datasets/seed.ts";
import {
  cleanupTempDatabases,
  createPhase43AuthorizationAdapter,
  createPhase43Run,
  initBoundDatabaseForRun,
  MetricsRecorder,
  runArrivalWorkload,
} from "./helpers/index.ts";

const openApps: Array<{ close: () => Promise<void> }> = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
  cleanupTempDatabases();
});

function seedPendingOutbox(
  local: {
    db: {
      prepare: (sql: string) => {
        run: (...args: unknown[]) => unknown;
        get: (...args: unknown[]) => unknown;
        all: (...args: unknown[]) => unknown[];
      };
    };
  },
  count: number,
): void {
  const now = "2026-11-27T12:00:00.000Z";
  const maxSeq = (
    local.db.prepare(`SELECT COALESCE(MAX(local_sequence), 0) AS m FROM sync_outbox`).get() as {
      m: number;
    }
  ).m;
  for (let i = 0; i < count; i += 1) {
    const groupId = `tg-storm-${Math.floor(i / 3)}`;
    local.db
      .prepare(
        `INSERT INTO sync_outbox (
           event_id, tenant_id, stall_id, originating_device_id, event_type, event_schema_version,
           payload_json, occurred_at, local_sequence, transaction_group_id, delivery_attempts,
           next_retry_at, ack_state
         ) VALUES (?, 'tenant-1', 'stall-1', 'test-device', 'polivo.sale.finalized', '2',
                   ?, ?, ?, ?, 0, NULL, 'pending')`,
      )
      .run(
        `outbox-storm-${i}`,
        JSON.stringify({ event: "sale.finalized", i, sizePad: "x".repeat(200) }),
        now,
        maxSeq + i + 1,
        groupId,
      );
  }
}

describe("Phase 43 sync backlog and reconnect storm", () => {
  it("measures pending selection and arrival-driven drain with bounded outstanding work", async () => {
    const run = createPhase43Run({
      datasetId: "typical-stall",
      workloadId: "S-OFFLINE-STORM",
    });
    const local = initBoundDatabaseForRun(run, "sync.sqlite");
    const app = buildTestApp({
      database: local,
      authorization: createPhase43AuthorizationAdapter(),
    });
    openApps.push(app);
    await seedDataset(app, "typical-stall");

    const backlog = process.env.POLIVO_PHASE43_SMOKE === "1" ? 24 : 120;
    seedPendingOutbox(local, backlog);

    const selectPlan = local.db
      .prepare(
        `EXPLAIN QUERY PLAN
         SELECT event_id FROM sync_outbox
         WHERE ack_state = 'pending'
         ORDER BY local_sequence
         LIMIT 50`,
      )
      .all();

    const metrics = new MetricsRecorder();
    const pending = await metrics.time("outbox_select", async () => {
      return local.db
        .prepare(
          `SELECT event_id, transaction_group_id, length(payload_json) AS bytes
           FROM sync_outbox
           WHERE ack_state = 'pending'
           ORDER BY local_sequence
           LIMIT 50`,
        )
        .all() as Array<{ event_id: string; transaction_group_id: string; bytes: number }>;
    });

    const batchByteSum = pending.reduce((acc, row) => acc + row.bytes, 0);
    expect(batchByteSum).toBeGreaterThan(0);

    // Arrival-driven reconnect storm: offered retries do not shrink when drain is slow.
    const result = await runArrivalWorkload({
      arrivalsPerSecond: process.env.POLIVO_PHASE43_SMOKE === "1" ? 5 : 15,
      totalOffers: backlog,
      maxOutstanding: 12,
      maxDurationMs: 60_000,
      metrics,
      runOne: async (index) => {
        // Simulated network + ack; preserve group integrity (3 events / group).
        const row = local.db
          .prepare(
            `SELECT event_id, transaction_group_id FROM sync_outbox
             WHERE ack_state = 'pending'
             ORDER BY local_sequence
             LIMIT 1`,
          )
          .get() as { event_id: string; transaction_group_id: string } | undefined;
        if (!row) {
          return;
        }
        const groupRows = local.db
          .prepare(
            `SELECT event_id FROM sync_outbox WHERE transaction_group_id = ? AND ack_state = 'pending'`,
          )
          .all(row.transaction_group_id) as Array<{ event_id: string }>;
        await new Promise((r) => setTimeout(r, 2 + (index % 5)));
        const now = new Date().toISOString();
        for (const g of groupRows) {
          local.db
            .prepare(
              `UPDATE sync_outbox
               SET ack_state = 'acknowledged',
                   acknowledged_at = ?,
                   delivery_attempts = delivery_attempts + 1,
                   last_attempt_at = ?
               WHERE event_id = ?`,
            )
            .run(now, now, g.event_id);
        }
      },
    });

    const remaining = (
      local.db
        .prepare(`SELECT COUNT(*) AS c FROM sync_outbox WHERE ack_state = 'pending'`)
        .get() as { c: number }
    ).c;

    const snapshot = result.metrics.snapshot();
    run.writeJsonArtifact("sync-backlog.json", {
      metadata: run.metadata,
      backlogOffered: backlog,
      remainingPending: remaining,
      selectPlan,
      batchByteSum,
      stoppedReason: result.stoppedReason,
      snapshot,
      limitation:
        "Simulated local drain with group-intact acks. Live enrolled-host reconnect storm Not run.",
    });

    expect(snapshot.counters.offered).toBeGreaterThan(0);
    expect(remaining).toBeLessThan(backlog);
  });
});
