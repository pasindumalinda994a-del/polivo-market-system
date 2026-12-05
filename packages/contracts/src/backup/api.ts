import { z } from "zod";

import { opaqueIdSchema, absoluteTimestampSchema } from "../primitives.js";
import {
  BACKUP_PROTOCOL_VERSION,
  backupProtocolVersionSchema,
} from "../versioning.js";
import {
  backupDestinationKindSchema,
  backupJobStateSchema,
  backupVerificationLevelSchema,
  backupExternalHeaderSchema,
} from "./format.js";
import { backupPolicySchema } from "./policy.js";

export { BACKUP_PROTOCOL_VERSION, backupProtocolVersionSchema };

export const backupDestinationStatusSchema = z.object({
  kind: backupDestinationKindSchema,
  available: z.boolean(),
  lastSuccessAt: absoluteTimestampSchema.nullable(),
  lastErrorCode: z.string().max(128).nullable(),
  lastErrorMessage: z.string().max(512).nullable(),
  storageUsageBytes: z.number().int().nonnegative().nullable(),
});

export type BackupDestinationStatus = z.infer<typeof backupDestinationStatusSchema>;

export const backupArtifactSummarySchema = z.object({
  backupId: opaqueIdSchema,
  createdAt: absoluteTimestampSchema,
  localState: backupJobStateSchema,
  localPath: z.string().max(1024).nullable(),
  ciphertextSha256: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
  ciphertextByteLength: z.number().int().nonnegative().nullable(),
  cloudUploadState: z
    .enum(["not_requested", "pending", "uploading", "verified", "failed"])
    .nullable(),
  pinned: z.boolean(),
  verificationLevel: backupVerificationLevelSchema.nullable(),
  recoveryKeyId: opaqueIdSchema.nullable(),
});

export type BackupArtifactSummary = z.infer<typeof backupArtifactSummarySchema>;

export const backupActiveJobSchema = z.object({
  jobId: opaqueIdSchema,
  backupId: opaqueIdSchema.nullable(),
  state: backupJobStateSchema,
  progressMessage: z.string().max(512).nullable(),
  startedAt: absoluteTimestampSchema,
  errorCode: z.string().max(128).nullable(),
  errorMessage: z.string().max(512).nullable(),
});

export type BackupActiveJob = z.infer<typeof backupActiveJobSchema>;

export const backupFailedJobSchema = z.object({
  jobId: opaqueIdSchema,
  backupId: opaqueIdSchema.nullable(),
  state: z.literal("failed"),
  errorCode: z.string().max(128).nullable(),
  errorMessage: z.string().max(512).nullable(),
  completedAt: absoluteTimestampSchema.nullable(),
});

export type BackupFailedJob = z.infer<typeof backupFailedJobSchema>;

export const backupLastVerificationSchema = z.object({
  backupId: opaqueIdSchema,
  level: backupVerificationLevelSchema,
  success: z.boolean(),
  message: z.string().max(512),
  createdAt: absoluteTimestampSchema,
});

export type BackupLastVerification = z.infer<typeof backupLastVerificationSchema>;

export const backupWorkspaceStatusSchema = z.object({
  protocolVersion: backupProtocolVersionSchema,
  policyConfigured: z.boolean(),
  policyRequiredMessage: z.literal("Backup policy configuration required.").nullable(),
  policy: backupPolicySchema,
  lastSuccessfulLocalSnapshotAt: absoluteTimestampSchema.nullable(),
  lastSuccessfulOffHostCopyAt: absoluteTimestampSchema.nullable(),
  lastVerifiedCloudUploadAt: absoluteTimestampSchema.nullable(),
  lastRecoverabilityVerificationAt: absoluteTimestampSchema.nullable(),
  lastVerification: backupLastVerificationSchema.nullable(),
  snapshotAgeHours: z.number().nonnegative().nullable(),
  recoveryKeyConfigured: z.boolean(),
  recoveryKeyStatusMessage: z.string().max(512).nullable(),
  destinations: z.array(backupDestinationStatusSchema),
  activeJob: backupActiveJobSchema.nullable(),
  lastFailedJob: backupFailedJobSchema.nullable(),
  recentArtifacts: z.array(backupArtifactSummarySchema).max(50),
  measuredBackupAgeHours: z.number().nonnegative().nullable(),
  measuredVerificationDurationMs: z.number().int().nonnegative().nullable(),
  /** Explicit: RTO/RPO are not claimed met without a recovery drill. */
  recoveryObjectivesClaimedMet: z.literal(false),
  localObservedAt: absoluteTimestampSchema,
});

export type BackupWorkspaceStatus = z.infer<typeof backupWorkspaceStatusSchema>;

export const backupCreateRequestSchema = z.object({
  requestId: opaqueIdSchema,
  includeCloudUpload: z.boolean().default(false),
  destinationKinds: z.array(backupDestinationKindSchema).min(1).max(3).optional(),
});

export type BackupCreateRequest = z.infer<typeof backupCreateRequestSchema>;

export const backupCreateResponseSchema = z.object({
  jobId: opaqueIdSchema,
  backupId: opaqueIdSchema,
  state: backupJobStateSchema,
  message: z.string().max(512),
});

export type BackupCreateResponse = z.infer<typeof backupCreateResponseSchema>;

export const backupRetryUploadRequestSchema = z.object({
  requestId: opaqueIdSchema,
  backupId: opaqueIdSchema,
});

export type BackupRetryUploadRequest = z.infer<typeof backupRetryUploadRequestSchema>;

export const backupVerifyRequestSchema = z.object({
  requestId: opaqueIdSchema,
  backupId: opaqueIdSchema,
  targetLevel: backupVerificationLevelSchema,
});

export type BackupVerifyRequest = z.infer<typeof backupVerifyRequestSchema>;

export const backupVerifyResponseSchema = z.object({
  verificationId: opaqueIdSchema,
  backupId: opaqueIdSchema,
  level: backupVerificationLevelSchema,
  success: z.boolean(),
  message: z.string().max(512),
  durationMs: z.number().int().nonnegative(),
});

export type BackupVerifyResponse = z.infer<typeof backupVerifyResponseSchema>;

export const backupPinRequestSchema = z.object({
  requestId: opaqueIdSchema,
  backupId: opaqueIdSchema,
  pinned: z.boolean(),
});

export type BackupPinRequest = z.infer<typeof backupPinRequestSchema>;

export const backupPruneRequestSchema = z.object({
  requestId: opaqueIdSchema,
  dryRun: z.boolean().default(true),
  maxDeletes: z.number().int().positive().max(50).default(10),
});

export type BackupPruneRequest = z.infer<typeof backupPruneRequestSchema>;

export const backupPruneResponseSchema = z.object({
  eligibleCount: z.number().int().nonnegative(),
  deletedCount: z.number().int().nonnegative(),
  preservedLastUsable: z.boolean(),
  message: z.string().max(512),
});

export type BackupPruneResponse = z.infer<typeof backupPruneResponseSchema>;

export const backupPolicyPutRequestSchema = z.object({
  requestId: opaqueIdSchema,
  policy: backupPolicySchema,
});

export type BackupPolicyPutRequest = z.infer<typeof backupPolicyPutRequestSchema>;

/** Cloud upload authorize (host → web). */
export const backupUploadAuthorizeRequestSchema = z.object({
  protocolVersion: backupProtocolVersionSchema,
  backupId: opaqueIdSchema,
  stallId: opaqueIdSchema,
  ciphertextSha256: z.string().regex(/^[a-f0-9]{64}$/),
  ciphertextByteLength: z.number().int().positive(),
  externalHeader: backupExternalHeaderSchema,
  recoveryKeyId: opaqueIdSchema,
});

export type BackupUploadAuthorizeRequest = z.infer<typeof backupUploadAuthorizeRequestSchema>;

export const backupUploadAuthorizeResponseSchema = z.object({
  uploadSessionId: opaqueIdSchema,
  objectPath: z.string().min(1).max(1024),
  uploadUrl: z.string().url(),
  expiresAt: absoluteTimestampSchema,
  bucket: z.literal("stall-backups"),
});

export type BackupUploadAuthorizeResponse = z.infer<typeof backupUploadAuthorizeResponseSchema>;

export const backupUploadFinalizeRequestSchema = z.object({
  protocolVersion: backupProtocolVersionSchema,
  backupId: opaqueIdSchema,
  uploadSessionId: opaqueIdSchema,
  ciphertextSha256: z.string().regex(/^[a-f0-9]{64}$/),
  ciphertextByteLength: z.number().int().positive(),
});

export type BackupUploadFinalizeRequest = z.infer<typeof backupUploadFinalizeRequestSchema>;

export const backupUploadFinalizeResponseSchema = z.object({
  receiptId: opaqueIdSchema,
  backupId: opaqueIdSchema,
  objectPath: z.string().min(1).max(1024),
  verifiedAt: absoluteTimestampSchema,
  cloudCatalogCommitted: z.literal(true),
});

export type BackupUploadFinalizeResponse = z.infer<typeof backupUploadFinalizeResponseSchema>;

export const backupUploadAuthHeadersSchema = z.object({
  "x-polivo-tenant-id": opaqueIdSchema,
  "x-polivo-device-id": opaqueIdSchema,
  "x-polivo-installation-id": opaqueIdSchema,
  "x-polivo-credential-version": z.coerce.number().int().positive(),
  "x-polivo-backup-id": opaqueIdSchema,
  "x-polivo-request-id": opaqueIdSchema,
  "x-polivo-body-sha256": z.string().regex(/^[a-f0-9]{64}$/),
  "x-polivo-signature": z.string().min(1).max(512),
  "x-polivo-signed-at": absoluteTimestampSchema,
});

export type BackupUploadAuthHeaders = z.infer<typeof backupUploadAuthHeadersSchema>;
