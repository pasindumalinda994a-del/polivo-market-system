/**
 * Phase 43 — report and export capacity (local stall-service).
 */
import { afterEach, describe, expect, it } from "vitest";

import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import { seedDataset } from "./datasets/seed.ts";
import {
  AUTH_HEADERS,
  cleanupTempDatabases,
  createPhase43AuthorizationAdapter,
  createPhase43Run,
  getSalesSummary,
  initBoundDatabaseForRun,
  MetricsRecorder,
  mutationHeaders,
} from "./helpers/index.ts";

const openApps: Array<{ close: () => Promise<void> }> = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
  cleanupTempDatabases();
});

describe("Phase 43 reports and exports", () => {
  it("measures sales_summary first page and CSV export job creation", async () => {
    const profile = process.env.POLIVO_PHASE43_SMOKE === "1" ? "typical-stall" : "large-history";
    const run = createPhase43Run({
      datasetId: profile,
      workloadId: "S-LOCAL-LARGE",
    });
    const local = initBoundDatabaseForRun(run, "reports.sqlite");
    const app = buildTestApp({
      database: local,
      authorization: createPhase43AuthorizationAdapter(),
    });
    openApps.push(app);
    await seedDataset(app, profile);

    const metrics = new MetricsRecorder();
    const summary = await metrics.time("report_sales_summary", async () => {
      const res = await getSalesSummary(app, "2026-11-01", "2026-11-30");
      if (res.statusCode !== 200) {
        throw new Error(`sales_summary ${res.statusCode} ${res.body}`);
      }
      return res;
    });

    const summaryBody = summary.json() as {
      snapshot?: { snapshotToken?: string };
    };
    const snapshotToken = summaryBody.snapshot?.snapshotToken;
    expect(typeof snapshotToken).toBe("string");

    const exportJob = await metrics.time("export_csv_create", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/reports/exports",
        payload: {
          reportType: "sales_summary",
          format: "csv",
          filters: { fromBusinessDate: "2026-11-01", toBusinessDate: "2026-11-30" },
          snapshotToken,
        },
        headers: mutationHeaders(`export-${run.runId.slice(0, 8)}`),
      });
      if (![200, 201, 202].includes(res.statusCode)) {
        throw new Error(`export create ${res.statusCode} ${res.body}`);
      }
      return res;
    });

    const exportJson = exportJob.json() as {
      job?: { exportJobId?: string; status?: string };
    };
    const exportId = exportJson.job?.exportJobId;
    expect(typeof exportId).toBe("string");
    await metrics.time("export_poll", async () => {
      const res = await app.inject({
        method: "GET",
        url: `/reports/exports/${exportId}`,
        headers: AUTH_HEADERS,
      });
      if (![200, 202].includes(res.statusCode)) {
        throw new Error(`export poll ${res.statusCode} ${res.body}`);
      }
      return res;
    });

    const farmersPlan = local.db
      .prepare(
        `EXPLAIN QUERY PLAN SELECT id FROM farmers WHERE stall_id = 'stall-1' AND (short_code LIKE '%F%' OR display_name LIKE '%F%') LIMIT 20`,
      )
      .all();
    const salesPlan = local.db
      .prepare(
        `EXPLAIN QUERY PLAN SELECT id FROM sales WHERE stall_id = 'stall-1' AND status = 'finalized' AND business_date BETWEEN '2026-11-01' AND '2026-11-30'`,
      )
      .all();

    const snapshot = metrics.snapshot();
    run.writeJsonArtifact("reports-exports.json", {
      metadata: run.metadata,
      snapshot,
      exportId: exportId ?? null,
      queryPlans: { farmersSearch: farmersPlan, salesDateFilter: salesPlan },
      peakRssBytes: snapshot.peakRssBytes,
    });

    expect(snapshot.byName.report_sales_summary?.errorRate).toBe(0);
  });
});
