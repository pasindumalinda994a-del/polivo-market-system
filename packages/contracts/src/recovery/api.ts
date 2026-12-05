import { z } from "zod";

import { opaqueIdSchema, absoluteTimestampSchema } from "../primitives.js";
import { backupExternalHeaderSchema } from "../backup/format.js";
import {
  recoveryProtocolVersionSchema,
  recoveryScenarioSchema,
  recoveryJobStateSchema,
  recoveryAssessmentSchema,
  recoveryAuthorizationBindingSchema,
  recoveryAuthActionSchema,
} from "./format.js";

export const recoveryJobSummarySchema = z.object({
  recoveryJobId: opaqueIdSchema,
  scenario: recoveryScenarioSchema,
  state: recoveryJobStateSchema,
  backupId: opaqueIdSchema.nullable(),
  tenantId: opaqueIdSchema.nullable(),
  stallId: opaqueIdSchema.nullable(),
  destinationHostDeviceId: opaqueIdSchema.nullable(),
  expectedAuthorityRevision: z.number().int().positive().nullable(),
  planFingerprint: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
  failureStage: recoveryJobStateSchema.nullable(),
  errorCode: z.string().max(128).nullable(),
  errorMessage: z.string().max(1024).nullable(),
  allowedNextActions: z.array(recoveryAuthActionSchema).max(16),
  oldHostIsolationAttested: z.boolean(),
  maintenanceActive: z.boolean(),
  billingBlockedForNumbering: z.boolean(),
  createdAt: absoluteTimestampSchema,
  updatedAt: absoluteTimestampSchema,
});

export type RecoveryJobSummary = z.infer<typeof recoveryJobSummarySchema>;

export const recoveryWorkspaceStatusSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  activeJob: recoveryJobSummarySchema.nullable(),
  assessment: recoveryAssessmentSchema.nullable(),
  maintenanceActive: z.boolean(),
  recoveryModeActive: z.boolean(),
  billingBlockedForNumbering: z.boolean(),
  plainLanguageStatus: z.string().min(1).max(2000),
});

export type RecoveryWorkspaceStatus = z.infer<typeof recoveryWorkspaceStatusSchema>;

export const recoveryStartRequestSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  scenario: recoveryScenarioSchema,
  backupId: opaqueIdSchema,
  artifactSource: z.enum(["local", "off_host", "cloud"]),
  idempotencyKey: opaqueIdSchema,
});

export type RecoveryStartRequest = z.infer<typeof recoveryStartRequestSchema>;

export const recoveryStartResponseSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  job: recoveryJobSummarySchema,
});

export type RecoveryStartResponse = z.infer<typeof recoveryStartResponseSchema>;

export const recoveryPrepareRequestSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  recoveryJobId: opaqueIdSchema,
});

export type RecoveryPrepareRequest = z.infer<typeof recoveryPrepareRequestSchema>;

export const recoveryPrepareResponseSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  job: recoveryJobSummarySchema,
  candidateSchemaVersion: z.string().min(1).max(64).nullable(),
  message: z.string().max(1024),
});

export type RecoveryPrepareResponse = z.infer<typeof recoveryPrepareResponseSchema>;

export const recoveryAssessRequestSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  recoveryJobId: opaqueIdSchema,
});

export type RecoveryAssessRequest = z.infer<typeof recoveryAssessRequestSchema>;

export const recoveryAssessResponseSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  job: recoveryJobSummarySchema,
  assessment: recoveryAssessmentSchema,
});

export type RecoveryAssessResponse = z.infer<typeof recoveryAssessResponseSchema>;

export const recoveryConfirmPlanRequestSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  recoveryJobId: opaqueIdSchema,
  planFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  oldHostIsolationAttested: z.boolean().optional(),
});

export type RecoveryConfirmPlanRequest = z.infer<typeof recoveryConfirmPlanRequestSchema>;

export const recoveryCutoverRequestSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  recoveryJobId: opaqueIdSchema,
  planFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
});

export type RecoveryCutoverRequest = z.infer<typeof recoveryCutoverRequestSchema>;

export const recoveryActivateRequestSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  recoveryJobId: opaqueIdSchema,
});

export type RecoveryActivateRequest = z.infer<typeof recoveryActivateRequestSchema>;

export const recoveryCancelRequestSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  recoveryJobId: opaqueIdSchema,
  reason: z.string().min(1).max(512),
});

export type RecoveryCancelRequest = z.infer<typeof recoveryCancelRequestSchema>;

export const recoveryJobActionResponseSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  job: recoveryJobSummarySchema,
  assessment: recoveryAssessmentSchema.nullable(),
  message: z.string().max(1024),
});

export type RecoveryJobActionResponse = z.infer<typeof recoveryJobActionResponseSchema>;

export const recoveryDiagnosticsResponseSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  job: recoveryJobSummarySchema.nullable(),
  assessment: recoveryAssessmentSchema.nullable(),
  redactedJournal: z.record(z.string(), z.unknown()),
});

export type RecoveryDiagnosticsResponse = z.infer<typeof recoveryDiagnosticsResponseSchema>;

/** Cloud backup download authorize (host possession; no arbitrary URLs). */
export const recoveryBackupDownloadAuthorizeRequestSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  backupId: opaqueIdSchema,
  recoveryJobId: opaqueIdSchema,
});

export type RecoveryBackupDownloadAuthorizeRequest = z.infer<
  typeof recoveryBackupDownloadAuthorizeRequestSchema
>;

export const recoveryBackupDownloadAuthorizeResponseSchema = z.object({
  downloadSessionId: opaqueIdSchema,
  objectPath: z.string().min(1).max(1024),
  signedUrl: z.string().url().nullable(),
  ciphertextSha256: z.string().regex(/^[a-f0-9]{64}$/),
  ciphertextByteLength: z.number().int().positive(),
  externalHeader: backupExternalHeaderSchema,
  expiresAt: absoluteTimestampSchema,
});

export type RecoveryBackupDownloadAuthorizeResponse = z.infer<
  typeof recoveryBackupDownloadAuthorizeResponseSchema
>;

export const recoveryHostReplaceRequestSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema,
  recoveryJobId: opaqueIdSchema,
  tenantId: opaqueIdSchema,
  stallId: opaqueIdSchema,
  backupId: opaqueIdSchema,
  backupChecksumSha256: z.string().regex(/^[a-f0-9]{64}$/),
  previousHostDeviceId: opaqueIdSchema,
  expectedAuthorityRevision: z.number().int().positive(),
  newHostDeviceId: opaqueIdSchema,
  newInstallationId: opaqueIdSchema,
  newPublicKeySpkiBase64: z.string().min(1).max(4096),
  oldHostIsolationAttested: z.boolean(),
  authorization: recoveryAuthorizationBindingSchema.omit({ consumedAt: true }),
});

export type RecoveryHostReplaceRequest = z.infer<typeof recoveryHostReplaceRequestSchema>;

export const recoveryHostReplaceResponseSchema = z.object({
  success: z.boolean(),
  newAuthorityRevision: z.number().int().positive().nullable(),
  previousHostFenced: z.boolean(),
  streamGeneration: z.number().int().positive().nullable(),
  errorCode: z.string().max(128).nullable(),
  errorMessage: z.string().max(1024).nullable(),
});

export type RecoveryHostReplaceResponse = z.infer<typeof recoveryHostReplaceResponseSchema>;

/** Host-signed cloud numbering boundary for recovery assess (max issued documents). */
export const recoveryNumberingBoundaryRequestSchema = z.object({
  protocolVersion: recoveryProtocolVersionSchema.default("1"),
});

export type RecoveryNumberingBoundaryRequest = z.infer<
  typeof recoveryNumberingBoundaryRequestSchema
>;

export const recoveryNumberingBoundaryResponseSchema = z.object({
  stallId: opaqueIdSchema,
  maxFarmerBillNumber: z.number().int().nonnegative(),
  maxTraderBillNumber: z.number().int().nonnegative(),
  maxPaymentReferenceNumber: z.number().int().nonnegative(),
  observedAt: absoluteTimestampSchema,
});

export type RecoveryNumberingBoundaryResponse = z.infer<
  typeof recoveryNumberingBoundaryResponseSchema
>;
