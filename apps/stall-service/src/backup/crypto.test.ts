import { describe, expect, it } from "vitest";

import { BACKUP_FORMAT_VERSION, type BackupInternalManifest } from "@polivo/contracts";

import { inspectBackupPackage, openBackupPackage, sealBackupPackage } from "./crypto.js";

function sampleManifest(): BackupInternalManifest {
  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    backupId: "backup-test-1",
    tenantId: "tenant-1",
    stallId: "stall-1",
    sourceHostDeviceId: null,
    installationId: null,
    sourceStreamId: null,
    streamGeneration: null,
    applicationVersion: null,
    databaseSchemaVersion: "020_local_and_cloud_backup_workflows",
    snapshotStartedAt: "2026-11-24T12:00:00.000Z",
    snapshotCompletedAt: "2026-11-24T12:00:01.000Z",
    outboxMaxSequence: 7,
    syncCommittedCursor: 3,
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

describe("backup crypto package", () => {
  it("seals and opens with the recovery passphrase", () => {
    const snapshotBytes = Buffer.from("sqlite-bytes");
    const recovery = {
      recoveryKeyId: "rk-1",
      recoveryKeyVersion: 1,
      passphrase: "test-passphrase-not-for-production",
    };
    const sealed = sealBackupPackage({
      manifest: sampleManifest(),
      snapshotBytes,
      recovery,
    });
    expect(sealed.ciphertextSha256).toMatch(/^[a-f0-9]{64}$/);

    const opened = openBackupPackage({
      artifactBytes: sealed.artifactBytes,
      recovery,
      expectedTenantId: "tenant-1",
      expectedStallId: "stall-1",
    });
    expect(opened.manifest.outboxMaxSequence).toBe(7);
    expect(opened.snapshotBytes.equals(snapshotBytes)).toBe(true);
  });

  it("rejects a wrong passphrase", () => {
    const sealed = sealBackupPackage({
      manifest: sampleManifest(),
      snapshotBytes: Buffer.from("x"),
      recovery: {
        recoveryKeyId: "rk-1",
        recoveryKeyVersion: 1,
        passphrase: "correct",
      },
    });
    expect(() =>
      openBackupPackage({
        artifactBytes: sealed.artifactBytes,
        recovery: {
          recoveryKeyId: "rk-1",
          recoveryKeyVersion: 1,
          passphrase: "wrong",
        },
        expectedTenantId: "tenant-1",
        expectedStallId: "stall-1",
      }),
    ).toThrow();
  });

  it("inspects package with inner ciphertext smaller than full artifact", () => {
    const sealed = sealBackupPackage({
      manifest: sampleManifest(),
      snapshotBytes: Buffer.from("sqlite-bytes-for-inspect"),
      recovery: {
        recoveryKeyId: "rk-1",
        recoveryKeyVersion: 1,
        passphrase: "correct",
      },
    });
    expect(sealed.artifactBytes.byteLength).toBeGreaterThan(sealed.ciphertextByteLength);

    const inspected = inspectBackupPackage(sealed.artifactBytes);
    expect(inspected.ciphertextByteLength).toBe(sealed.ciphertextByteLength);
    expect(inspected.ciphertextSha256).toBe(sealed.ciphertextSha256);
    expect(inspected.artifactBytes.byteLength).toBe(sealed.artifactBytes.byteLength);
    expect(inspected.ciphertext.byteLength).not.toBe(inspected.artifactBytes.byteLength);
  });

  it("rejects tampered ciphertext", () => {
    const sealed = sealBackupPackage({
      manifest: sampleManifest(),
      snapshotBytes: Buffer.from("x"),
      recovery: {
        recoveryKeyId: "rk-1",
        recoveryKeyVersion: 1,
        passphrase: "correct",
      },
    });
    const tampered = Buffer.from(sealed.artifactBytes);
    const last = tampered.byteLength - 1;
    tampered[last] = (tampered[last] ?? 0) ^ 0xff;
    expect(() =>
      openBackupPackage({
        artifactBytes: tampered,
        recovery: {
          recoveryKeyId: "rk-1",
          recoveryKeyVersion: 1,
          passphrase: "correct",
        },
        expectedTenantId: "tenant-1",
        expectedStallId: "stall-1",
      }),
    ).toThrow();
  });
});
