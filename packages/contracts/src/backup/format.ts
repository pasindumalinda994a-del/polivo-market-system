import { z } from "zod";

import { opaqueIdSchema, absoluteTimestampSchema } from "../primitives.js";

/** Versioned encrypted stall backup package format (Phase 38). */
export const BACKUP_FORMAT_VERSION = "polivo-backup-v1" as const;

export const backupFormatVersionSchema = z.literal(BACKUP_FORMAT_VERSION);

export type BackupFormatVersion = z.infer<typeof backupFormatVersionSchema>;

/** Job / local pipeline states (adapted from Phase 38 guide). */
export const BACKUP_JOB_STATES = [
  "queued",
  "snapshotting",
  "validating",
  "encrypting",
  "local_artifact_ready",
  "cloud_upload_pending",
  "uploading",
  "cloud_object_verified",
  "failed",
  "cancelled",
] as const;

export const backupJobStateSchema = z.enum(BACKUP_JOB_STATES);

export type BackupJobState = z.infer<typeof backupJobStateSchema>;

/** Verification levels Phase 38 may establish (full host drill is Phase 39). */
export const BACKUP_VERIFICATION_LEVELS = [
  "local_artifact_checked",
  "cloud_object_verified",
  "downloaded_decrypted",
  "database_integrity_verified",
] as const;

export const backupVerificationLevelSchema = z.enum(BACKUP_VERIFICATION_LEVELS);

export type BackupVerificationLevel = z.infer<typeof backupVerificationLevelSchema>;

export const BACKUP_DESTINATION_KINDS = ["local", "off_host", "cloud"] as const;

export const backupDestinationKindSchema = z.enum(BACKUP_DESTINATION_KINDS);

export type BackupDestinationKind = z.infer<typeof backupDestinationKindSchema>;

/** External header — minimum routing/validation fields only (no sensitive inventory). */
export const backupExternalHeaderSchema = z.object({
  formatVersion: backupFormatVersionSchema,
  backupId: opaqueIdSchema,
  recoveryKeyId: opaqueIdSchema,
  recoveryKeyVersion: z.number().int().positive(),
  ciphertextSha256: z.string().regex(/^[a-f0-9]{64}$/),
  ciphertextByteLength: z.number().int().nonnegative(),
  encryption: z.literal("aes-256-gcm"),
  kdf: z.literal("scrypt"),
});

export type BackupExternalHeader = z.infer<typeof backupExternalHeaderSchema>;

/** Internal manifest sealed inside the encrypted package. */
export const backupInternalManifestSchema = z.object({
  formatVersion: backupFormatVersionSchema,
  backupId: opaqueIdSchema,
  tenantId: opaqueIdSchema,
  stallId: opaqueIdSchema,
  sourceHostDeviceId: opaqueIdSchema.nullable(),
  installationId: opaqueIdSchema.nullable(),
  sourceStreamId: z.string().min(1).max(256).nullable(),
  streamGeneration: z.number().int().nonnegative().nullable(),
  applicationVersion: z.string().min(1).max(64).nullable(),
  databaseSchemaVersion: z.string().min(1).max(64),
  snapshotStartedAt: absoluteTimestampSchema,
  snapshotCompletedAt: absoluteTimestampSchema,
  outboxMaxSequence: z.number().int().nonnegative().nullable(),
  syncCommittedCursor: z.number().int().nonnegative().nullable(),
  configAccessRevision: z.number().int().nonnegative().nullable(),
  includedFiles: z.array(
    z.object({
      path: z.string().min(1).max(512),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      byteLength: z.number().int().nonnegative(),
      role: z.enum(["sqlite_snapshot", "manifest"]),
    }),
  ),
  excludedNotes: z.array(z.string().max(256)).max(32),
  recoveryKeyId: opaqueIdSchema,
  recoveryKeyVersion: z.number().int().positive(),
});

export type BackupInternalManifest = z.infer<typeof backupInternalManifestSchema>;
