import { describe, expect, it } from "vitest";

import {
  backupExternalHeaderSchema,
  backupInternalManifestSchema,
  BACKUP_FORMAT_VERSION,
} from "./format.js";
import {
  DEVELOPMENT_BACKUP_POLICY_FIXTURE,
  backupPolicySchema,
  unconfiguredBackupPolicyPlaceholder,
} from "./policy.js";
import {
  buildBackupUploadAuthorizePossessionMessage,
  buildBackupUploadFinalizePossessionMessage,
} from "./possession.js";
import {
  backupWorkspaceStatusSchema,
  backupCreateRequestSchema,
  backupUploadAuthorizeRequestSchema,
} from "./api.js";

describe("backup contracts", () => {
  it("accepts the labeled development policy fixture", () => {
    const parsed = backupPolicySchema.parse(DEVELOPMENT_BACKUP_POLICY_FIXTURE);
    expect(parsed.configured).toBe(true);
    expect(parsed.retention?.preserveMinimumUsableSet).toBe(true);
  });

  it("accepts an unconfigured policy placeholder", () => {
    const parsed = backupPolicySchema.parse(
      unconfiguredBackupPolicyPlaceholder("2026-11-24T12:00:00.000Z"),
    );
    expect(parsed.configured).toBe(false);
    expect(parsed.enabled).toBe(false);
  });

  it("builds stable possession messages", () => {
    expect(
      buildBackupUploadAuthorizePossessionMessage({
        tenantId: "t1",
        deviceId: "d1",
        installationId: "i1",
        credentialVersion: 1,
        backupId: "b1",
        bodySha256: "a".repeat(64),
        signedAt: "2026-11-24T12:00:00.000Z",
      }),
    ).toContain("polivo-backup-upload-authorize-v1");

    expect(
      buildBackupUploadFinalizePossessionMessage({
        tenantId: "t1",
        deviceId: "d1",
        installationId: "i1",
        credentialVersion: 1,
        backupId: "b1",
        uploadSessionId: "s1",
        bodySha256: "b".repeat(64),
        signedAt: "2026-11-24T12:00:00.000Z",
      }),
    ).toContain("polivo-backup-upload-finalize-v1");
  });

  it("validates external header and internal manifest shapes", () => {
    const header = backupExternalHeaderSchema.parse({
      formatVersion: BACKUP_FORMAT_VERSION,
      backupId: "backup-1",
      recoveryKeyId: "rk-1",
      recoveryKeyVersion: 1,
      ciphertextSha256: "c".repeat(64),
      ciphertextByteLength: 100,
      encryption: "aes-256-gcm",
      kdf: "scrypt",
    });
    expect(header.formatVersion).toBe(BACKUP_FORMAT_VERSION);

    const manifest = backupInternalManifestSchema.parse({
      formatVersion: BACKUP_FORMAT_VERSION,
      backupId: "backup-1",
      tenantId: "tenant-1",
      stallId: "stall-1",
      sourceHostDeviceId: null,
      installationId: null,
      sourceStreamId: null,
      streamGeneration: null,
      applicationVersion: null,
      databaseSchemaVersion: "020",
      snapshotStartedAt: "2026-11-24T12:00:00.000Z",
      snapshotCompletedAt: "2026-11-24T12:00:01.000Z",
      outboxMaxSequence: 3,
      syncCommittedCursor: 1,
      configAccessRevision: 2,
      includedFiles: [
        {
          path: "stall.sqlite",
          sha256: "d".repeat(64),
          byteLength: 10,
          role: "sqlite_snapshot",
        },
      ],
      excludedNotes: ["caches", "temp files", "device private keys"],
      recoveryKeyId: "rk-1",
      recoveryKeyVersion: 1,
    });
    expect(manifest.outboxMaxSequence).toBe(3);
  });

  it("parses create request and workspace status skeleton", () => {
    expect(
      backupCreateRequestSchema.parse({
        requestId: "req-1",
        includeCloudUpload: false,
      }).includeCloudUpload,
    ).toBe(false);

    const status = backupWorkspaceStatusSchema.parse({
      protocolVersion: "1",
      policyConfigured: false,
      policyRequiredMessage: "Backup policy configuration required.",
      policy: unconfiguredBackupPolicyPlaceholder("2026-11-24T12:00:00.000Z"),
      lastSuccessfulLocalSnapshotAt: null,
      lastSuccessfulOffHostCopyAt: null,
      lastVerifiedCloudUploadAt: null,
      lastRecoverabilityVerificationAt: null,
      lastVerification: null,
      snapshotAgeHours: null,
      recoveryKeyConfigured: false,
      recoveryKeyStatusMessage: "Recovery-key custody not configured.",
      destinations: [],
      activeJob: null,
      lastFailedJob: {
        jobId: "job-failed-1",
        backupId: "backup-1",
        state: "failed",
        errorCode: "POLICY_REQUIRED",
        errorMessage: "Backup policy configuration required.",
        completedAt: "2026-11-24T12:00:00.000Z",
      },
      recentArtifacts: [],
      measuredBackupAgeHours: null,
      measuredVerificationDurationMs: null,
      recoveryObjectivesClaimedMet: false,
      localObservedAt: "2026-11-24T12:00:00.000Z",
    });
    expect(status.recoveryObjectivesClaimedMet).toBe(false);
    expect(status.lastFailedJob?.errorCode).toBe("POLICY_REQUIRED");
    expect(status.lastVerification).toBeNull();

    const withVerification = backupWorkspaceStatusSchema.parse({
      ...status,
      policyConfigured: true,
      policyRequiredMessage: null,
      lastSuccessfulLocalSnapshotAt: "2026-11-24T13:00:00.000Z",
      lastRecoverabilityVerificationAt: "2026-11-24T13:05:00.000Z",
      lastVerification: {
        backupId: "backup-1",
        level: "database_integrity_verified",
        success: true,
        message: "Database integrity verified.",
        createdAt: "2026-11-24T13:05:00.000Z",
      },
    });
    expect(withVerification.lastVerification?.success).toBe(true);
    expect(withVerification.lastVerification?.level).toBe("database_integrity_verified");
  });

  it("rejects upload authorize without matching checksum shape", () => {
    expect(() =>
      backupUploadAuthorizeRequestSchema.parse({
        protocolVersion: "1",
        backupId: "b1",
        stallId: "s1",
        ciphertextSha256: "not-a-hash",
        ciphertextByteLength: 1,
        externalHeader: {
          formatVersion: BACKUP_FORMAT_VERSION,
          backupId: "b1",
          recoveryKeyId: "rk",
          recoveryKeyVersion: 1,
          ciphertextSha256: "c".repeat(64),
          ciphertextByteLength: 1,
          encryption: "aes-256-gcm",
          kdf: "scrypt",
        },
        recoveryKeyId: "rk",
      }),
    ).toThrow();
  });
});
