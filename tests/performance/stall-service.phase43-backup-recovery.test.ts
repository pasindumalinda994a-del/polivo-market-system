/**
 * Phase 43 — backup snapshot/seal overhead while billing continues.
 */
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { BACKUP_FORMAT_VERSION, type BackupInternalManifest } from "@polivo/contracts";
import { createConsistentSqliteSnapshot } from "@polivo/db-local";

import { sealBackupPackage } from "../../apps/stall-service/src/backup/crypto.ts";
import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import { seedDataset } from "./datasets/seed.ts";
import {
  cleanupTempDatabases,
  createPhase43AuthorizationAdapter,
  createPhase43Run,
  finalizeSaleBill,
  initBoundDatabaseForRun,
  MetricsRecorder,
} from "./helpers/index.ts";

const openApps: Array<{ close: () => Promise<void> }> = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
  cleanupTempDatabases();
});

function sampleManifest(stallId: string): BackupInternalManifest {
  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    backupId: "backup-phase43-1",
    tenantId: "tenant-1",
    stallId,
    sourceHostDeviceId: null,
    installationId: null,
    sourceStreamId: null,
    streamGeneration: null,
    applicationVersion: null,
    databaseSchemaVersion: "022_monitoring_alerts_and_support_diagnostics",
    snapshotStartedAt: "2026-11-27T12:00:00.000Z",
    snapshotCompletedAt: "2026-11-27T12:00:01.000Z",
    outboxMaxSequence: 10,
    syncCommittedCursor: 1,
    configAccessRevision: 1,
    includedFiles: [
      {
        path: "stall.sqlite",
        sha256: "b".repeat(64),
        byteLength: 12,
        role: "sqlite_snapshot",
      },
    ],
    excludedNotes: ["raw private keys"],
    recoveryKeyId: "rk-phase43",
    recoveryKeyVersion: 1,
  };
}

describe("Phase 43 backup overhead", () => {
  it("measures snapshot+seal duration and finalize latency during backup", async () => {
    const run = createPhase43Run({
      datasetId: "typical-stall",
      workloadId: "S-LOCAL-TYPICAL",
    });
    const local = initBoundDatabaseForRun(run, "backup.sqlite");
    const app = buildTestApp({
      database: local,
      authorization: createPhase43AuthorizationAdapter(),
    });
    openApps.push(app);
    const seeded = await seedDataset(app, "typical-stall");

    const metrics = new MetricsRecorder();
    const snapDir = mkdtempSync(join(tmpdir(), "phase43-snap-"));
    const snapPath = join(snapDir, "copy.sqlite");

    const snapshotBytes = await metrics.time("backup_snapshot", async () => {
      await createConsistentSqliteSnapshot({
        live: local,
        snapshotPath: snapPath,
        now: () => "2026-11-27T12:00:00.000Z",
      });
      return readFileSync(snapPath);
    });

    await metrics.time("backup_seal", async () => {
      return sealBackupPackage({
        manifest: sampleManifest("stall-1"),
        snapshotBytes,
        recovery: {
          recoveryKeyId: "rk-phase43",
          recoveryKeyVersion: 1,
          passphrase: "phase43-test-passphrase-not-production",
        },
      });
    });

    // Billing remains available while another snapshot runs (overlap).
    const during = metrics.time("finalize_during_backup", async () =>
      finalizeSaleBill(app, seeded.catalog, {
        key: `bak-fin-${run.runId.slice(0, 8)}`,
        businessDate: "2026-11-27",
      }),
    );
    const overlapSnap = metrics.time("backup_snapshot_overlap", async () => {
      const overlapPath = join(snapDir, "overlap.sqlite");
      await createConsistentSqliteSnapshot({
        live: local,
        snapshotPath: overlapPath,
        now: () => "2026-11-27T12:00:02.000Z",
      });
      return overlapPath;
    });
    const [bill] = await Promise.all([during, overlapSnap]);
    expect(bill.statusCode).toBe(200);

    const snapshot = metrics.snapshot();
    run.writeJsonArtifact("backup-recovery.json", {
      metadata: run.metadata,
      snapshotBytes: snapshotBytes.byteLength,
      snapshot,
      distinction: {
        recoveryPreparation: "candidate prepare/migrate not timed here (Phase 39 PENDING live)",
        serviceUnavailable: "not measured — online snapshot does not cut over",
        completeRecovery: "blocked where numbering/cloud-history unresolved",
      },
    });

    expect(snapshot.byName.backup_snapshot?.errorRate).toBe(0);
    expect(snapshot.byName.finalize_during_backup?.errorRate).toBe(0);
  });
});
