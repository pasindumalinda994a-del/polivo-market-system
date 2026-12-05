import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { BACKUP_FORMAT_VERSION, type BackupInternalManifest } from "@polivo/contracts";
import { describe, expect, it } from "vitest";

import {
  CloudUploadError,
  isUnusableBackupStorageUrl,
  requireCloudUploadUrls,
} from "./cloud-upload.js";
import { inspectBackupPackage, sealBackupPackage } from "./crypto.js";

function sampleManifest(): BackupInternalManifest {
  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    backupId: "backup-upload-1",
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
    outboxMaxSequence: 1,
    syncCommittedCursor: null,
    configAccessRevision: null,
    includedFiles: [
      {
        path: "stall.sqlite",
        sha256: "b".repeat(64),
        byteLength: 8,
        role: "sqlite_snapshot",
      },
    ],
    excludedNotes: [],
    recoveryKeyId: "rk-1",
    recoveryKeyVersion: 1,
  };
}

describe("cloud upload helpers", () => {
  it("rejects missing authorize or finalize URLs", () => {
    expect(() =>
      requireCloudUploadUrls({ authorizeUrl: null, finalizeUrl: "https://example.test/f" }),
    ).toThrow(CloudUploadError);
    try {
      requireCloudUploadUrls({ authorizeUrl: "https://example.test/a", finalizeUrl: null });
    } catch (error) {
      expect(error).toBeInstanceOf(CloudUploadError);
      expect((error as CloudUploadError).code).toBe("CLOUD_UPLOAD_URLS_NOT_CONFIGURED");
    }
  });

  it("accepts both URLs when present", () => {
    expect(
      requireCloudUploadUrls({
        authorizeUrl: "https://example.test/authorize",
        finalizeUrl: "https://example.test/finalize",
      }),
    ).toEqual({
      authorizeUrl: "https://example.test/authorize",
      finalizeUrl: "https://example.test/finalize",
    });
  });

  it("detects placeholder Storage URLs", () => {
    expect(
      isUnusableBackupStorageUrl("https://storage.pending.polivo.invalid/tenant/stall/b.bak"),
    ).toBe(true);
    expect(isUnusableBackupStorageUrl("https://other.polivo.invalid/path")).toBe(true);
    expect(
      isUnusableBackupStorageUrl("https://xyz.supabase.co/storage/v1/object/upload/sign/..."),
    ).toBe(false);
  });

  it("upload prep uses full artifact size while recorded length is inner ciphertext", () => {
    const sealed = sealBackupPackage({
      manifest: sampleManifest(),
      snapshotBytes: Buffer.from("upload-prep"),
      recovery: {
        recoveryKeyId: "rk-1",
        recoveryKeyVersion: 1,
        passphrase: "correct",
      },
    });
    const dir = mkdtempSync(join(tmpdir(), "polivo-upload-prep-"));
    const path = join(dir, "artifact.bak");
    try {
      writeFileSync(path, sealed.artifactBytes);
      expect(sealed.artifactBytes.byteLength).toBeGreaterThan(sealed.ciphertextByteLength);

      const inspected = inspectBackupPackage(sealed.artifactBytes);
      expect(inspected.ciphertextByteLength).toBe(sealed.ciphertextByteLength);
      expect(inspected.ciphertextSha256).toBe(sealed.ciphertextSha256);
      // PUT body must be the full package, not the inner ciphertext alone.
      expect(inspected.artifactBytes.byteLength).toBe(sealed.artifactBytes.byteLength);
      expect(inspected.artifactBytes.byteLength).not.toBe(sealed.ciphertextByteLength);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
