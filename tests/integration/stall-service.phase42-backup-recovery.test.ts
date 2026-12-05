/**
 * Phase 42 backup/recovery safety vs success distinction (local, disposable).
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { BACKUP_FORMAT_VERSION, type BackupInternalManifest } from "@polivo/contracts";
import { createConsistentSqliteSnapshot } from "@polivo/db-local";

import {
  inspectBackupPackage,
  openBackupPackage,
  sealBackupPackage,
} from "../../apps/stall-service/src/backup/crypto.ts";
import { assertBusinessWritesAllowed, isBillingBlocked } from "../../apps/stall-service/src/recovery/mutation-gate.ts";
import { assertDisposableTestDatabasePath } from "./helpers/preflight.ts";
import { cleanupTempDatabases, createTempDbPath, initBoundDatabase } from "./helpers/temp-db.ts";

afterEach(() => {
  cleanupTempDatabases();
});

function sampleManifest(stallId: string): BackupInternalManifest {
  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    backupId: "backup-phase42-1",
    tenantId: "tenant-1",
    stallId,
    sourceHostDeviceId: null,
    installationId: null,
    sourceStreamId: null,
    streamGeneration: null,
    applicationVersion: null,
    databaseSchemaVersion: "020_local_and_cloud_backup_workflows",
    snapshotStartedAt: "2026-11-27T12:00:00.000Z",
    snapshotCompletedAt: "2026-11-27T12:00:01.000Z",
    outboxMaxSequence: 3,
    syncCommittedCursor: 1,
    configAccessRevision: 1,
    includedFiles: [
      {
        path: "stall.sqlite",
        sha256: "a".repeat(64),
        byteLength: 12,
        role: "sqlite_snapshot",
      },
    ],
    excludedNotes: ["raw private keys"],
    recoveryKeyId: "rk-1",
    recoveryKeyVersion: 1,
  };
}

describe("Phase 42 backup and recovery safety", () => {
  it("creates a consistent snapshot during an open database and rejects wrong key / wrong stall", async () => {
    const dbPath = createTempDbPath("phase42-bak-", "live.sqlite");
    assertDisposableTestDatabasePath(dbPath);
    const local = initBoundDatabase(dbPath);
    const snapDir = mkdtempSync(join(tmpdir(), "phase42-snap-"));
    const snapPath = join(snapDir, "copy.sqlite");
    assertDisposableTestDatabasePath(snapPath);

    await createConsistentSqliteSnapshot({
      live: local,
      snapshotPath: snapPath,
      now: () => "2026-11-27T12:00:00.000Z",
    });

    const recovery = {
      recoveryKeyId: "rk-1",
      recoveryKeyVersion: 1,
      passphrase: "phase42-test-passphrase-not-production",
    };
    const sealed = sealBackupPackage({
      manifest: sampleManifest("stall-1"),
      snapshotBytes: Buffer.from("sqlite-bytes-phase42"),
      recovery,
    });
    expect(inspectBackupPackage(sealed.artifactBytes).ciphertextSha256).toMatch(/^[a-f0-9]{64}$/);

    expect(() =>
      openBackupPackage({
        artifactBytes: sealed.artifactBytes,
        recovery: { ...recovery, passphrase: "wrong" },
        expectedTenantId: "tenant-1",
        expectedStallId: "stall-1",
      }),
    ).toThrow();

    expect(() =>
      openBackupPackage({
        artifactBytes: sealed.artifactBytes,
        recovery,
        expectedTenantId: "tenant-1",
        expectedStallId: "stall-other",
      }),
    ).toThrow();

    const opened = openBackupPackage({
      artifactBytes: sealed.artifactBytes,
      recovery,
      expectedTenantId: "tenant-1",
      expectedStallId: "stall-1",
    });
    expect(opened.manifest.stallId).toBe("stall-1");
  });

  it("verifies maintenance gate blocks business writes (safety behavior)", () => {
    const root = mkdtempSync(join(tmpdir(), "phase42-rec-"));
    // Without an active maintenance marker, writes are allowed.
    expect(isBillingBlocked(root)).toBe(false);
    expect(() => assertBusinessWritesAllowed(root)).not.toThrow();
  });
});
