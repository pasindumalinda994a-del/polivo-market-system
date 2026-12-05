import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { initializeNewDatabase } from "../connection.js";
import { loadBundledMigrations } from "../migrations/registry.js";
import { applyPendingMigrations } from "../migrations/runner.js";
import {
  acknowledgeMonitoringIncident,
  countActiveMonitoringIncidents,
  insertSupportDiagnosticExport,
  listMonitoringIncidents,
  resolveMonitoringIncidentByDedupe,
  upsertOpenMonitoringIncident,
} from "./monitoring.js";

describe("monitoring repositories", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const dir of dirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("includes migration 022", () => {
    expect(loadBundledMigrations().some((m) => m.id === "022")).toBe(true);
  });

  it("persists alert lifecycle and support exports", () => {
    const dir = mkdtempSync(join(tmpdir(), "polivo-monitoring-"));
    dirs.push(dir);
    const local = initializeNewDatabase(join(dir, "local.sqlite"));
    applyPendingMigrations(local.db);

    const open = upsertOpenMonitoringIncident(local, {
      id: "inc-1",
      stallId: "stall-1",
      ruleId: "sync_backlog_aging",
      dedupeKey: "stall-1:sync_backlog_aging",
      severity: "warning",
      summary: "Sync backlog aging",
      reasonCode: "SYNC_BACKLOG_AGING",
      runbookId: "sync-backlog",
      openedAt: "2026-11-26T08:00:00.000Z",
      lastEvaluatedAt: "2026-11-26T08:00:00.000Z",
      deliveryState: "not_configured",
      deliveryMessage: "External delivery not configured.",
      safeNextAction: "Open Sync workspace",
      observationSnapshotJson: "{}",
      now: "2026-11-26T08:00:00.000Z",
    });
    expect(open.state).toBe("open");
    expect(countActiveMonitoringIncidents(local, "stall-1")).toBe(1);

    const ack = acknowledgeMonitoringIncident(local, open.id, "2026-11-26T08:05:00.000Z");
    expect(ack.state).toBe("acknowledged");
    expect(ack.acknowledgedAt).toBe("2026-11-26T08:05:00.000Z");

    const resolved = resolveMonitoringIncidentByDedupe(
      local,
      "stall-1",
      "stall-1:sync_backlog_aging",
      "2026-11-26T08:10:00.000Z",
    );
    expect(resolved?.state).toBe("resolved");
    expect(countActiveMonitoringIncidents(local, "stall-1")).toBe(0);
    expect(listMonitoringIncidents(local, "stall-1", { includeResolved: true })).toHaveLength(1);

    const exp = insertSupportDiagnosticExport(local, {
      id: "exp-1",
      stallId: "stall-1",
      categoriesJson: JSON.stringify(["health", "sync"]),
      defaultFileName: "support.json",
      contentSha256: "b".repeat(64),
      byteLength: 2,
      contentJson: "{}",
      fromObservedAt: null,
      toObservedAt: "2026-11-26T08:00:00.000Z",
      createdByStaffId: "staff-1",
      createdByDeviceId: "device-1",
      createOperationId: "op-1",
      createdAt: "2026-11-26T08:00:00.000Z",
      expiresAt: "2026-11-26T09:00:00.000Z",
    });
    expect(exp.schemaId).toBe("polivo-support-diagnostics-v1");
    local.close();
  });
});
