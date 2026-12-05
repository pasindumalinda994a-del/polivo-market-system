import { z } from "zod";

import { opaqueIdSchema, absoluteTimestampSchema } from "../primitives.js";
import {
  RECOVERY_PROTOCOL_VERSION,
  recoveryProtocolVersionSchema,
  type RecoveryProtocolVersion,
} from "../versioning.js";

export { RECOVERY_PROTOCOL_VERSION, recoveryProtocolVersionSchema, type RecoveryProtocolVersion };

export const RECOVERY_SCENARIOS = [
  "verification_only",
  "existing_host_current_backup",
  "existing_host_older_backup",
  "replacement_old_host_accessible",
  "replacement_old_host_unavailable",
] as const;

export const recoveryScenarioSchema = z.enum(RECOVERY_SCENARIOS);

export type RecoveryScenario = z.infer<typeof recoveryScenarioSchema>;

/** Durable recovery job states (adapted from Phase 39 guide). */
export const RECOVERY_JOB_STATES = [
  "requested",
  "artifact_acquired",
  "artifact_verified",
  "candidate_prepared",
  "candidate_migrated",
  "data_reconciliation_required",
  "ready_for_cutover",
  "maintenance_entered",
  "authority_transfer_pending",
  "database_installed",
  "access_refresh_pending",
  "final_validation",
  "activated",
  "blocked",
  "failed",
  "cancelled",
] as const;

export const recoveryJobStateSchema = z.enum(RECOVERY_JOB_STATES);

export type RecoveryJobState = z.infer<typeof recoveryJobStateSchema>;

export const RECOVERY_ASSESSMENT_CLASSIFICATIONS = [
  "equal_verified_prefix",
  "candidate_ahead",
  "cloud_ahead",
  "old_host_ahead",
  "content_or_lineage_conflict",
  "insufficient_coverage",
] as const;

export const recoveryAssessmentClassificationSchema = z.enum(RECOVERY_ASSESSMENT_CLASSIFICATIONS);

export type RecoveryAssessmentClassification = z.infer<
  typeof recoveryAssessmentClassificationSchema
>;

export const RECOVERY_DOCUMENT_NUMBER_EVIDENCE_STATUSES = [
  "proven",
  "missing_cloud",
  "missing_candidate",
  "conflict_live_ahead",
  "conflict_cloud_ahead",
  "incomplete",
] as const;

export const recoveryDocumentNumberEvidenceStatusSchema = z.enum(
  RECOVERY_DOCUMENT_NUMBER_EVIDENCE_STATUSES,
);

export type RecoveryDocumentNumberEvidenceStatus = z.infer<
  typeof recoveryDocumentNumberEvidenceStatusSchema
>;

export const recoveryDocumentNumberSequenceEvidenceSchema = z.object({
  status: recoveryDocumentNumberEvidenceStatusSchema,
  candidateNext: z.number().int().nonnegative().nullable(),
  liveNext: z.number().int().nonnegative().nullable(),
  cloudMax: z.number().int().nonnegative().nullable(),
  detail: z.string().min(1).max(256),
});

export type RecoveryDocumentNumberSequenceEvidence = z.infer<
  typeof recoveryDocumentNumberSequenceEvidenceSchema
>;

export const RECOVERY_AUTH_ACTIONS = [
  "inspect",
  "prepare",
  "authorize_restore",
  "authorize_replace",
  "cutover",
  "view_diagnostics",
  "cancel",
] as const;

export const recoveryAuthActionSchema = z.enum(RECOVERY_AUTH_ACTIONS);

export type RecoveryAuthAction = z.infer<typeof recoveryAuthActionSchema>;

/** Bound recovery authorization — single-use, expiry-checked at sensitive transitions. */
export const recoveryAuthorizationBindingSchema = z.object({
  recoveryJobId: opaqueIdSchema,
  tenantId: opaqueIdSchema,
  stallId: opaqueIdSchema,
  backupId: opaqueIdSchema,
  backupChecksumSha256: z.string().regex(/^[a-f0-9]{64}$/),
  destinationHostDeviceId: opaqueIdSchema.nullable(),
  action: recoveryAuthActionSchema,
  expectedAuthorityRevision: z.number().int().positive(),
  expiresAt: absoluteTimestampSchema,
  singleUseTokenId: opaqueIdSchema,
  consumedAt: absoluteTimestampSchema.nullable(),
});

export type RecoveryAuthorizationBinding = z.infer<typeof recoveryAuthorizationBindingSchema>;

export const recoveryAssessmentSchema = z.object({
  classification: recoveryAssessmentClassificationSchema,
  backupSnapshotBoundary: z
    .object({
      outboxMaxSequence: z.number().int().nonnegative().nullable(),
      syncCommittedCursor: z.number().int().nonnegative().nullable(),
      configAccessRevision: z.number().int().nonnegative().nullable(),
      databaseSchemaVersion: z.string().min(1).max(64),
    })
    .nullable(),
  cloudCommittedBoundary: z
    .object({
      committedCursor: z.number().int().nonnegative().nullable(),
      sourceStreamId: z.string().min(1).max(256).nullable(),
      streamGeneration: z.number().int().nonnegative().nullable(),
    })
    .nullable(),
  oldHostBoundary: z
    .object({
      outboxMaxSequence: z.number().int().nonnegative().nullable(),
      available: z.boolean(),
    })
    .nullable(),
  knownMissingTransactionGroupIds: z.array(opaqueIdSchema).max(500),
  unknownCoverageIntervals: z
    .array(
      z.object({
        description: z.string().min(1).max(512),
        fromSequence: z.number().int().nonnegative().nullable(),
        toSequence: z.number().int().nonnegative().nullable(),
      }),
    )
    .max(32),
  documentNumbering: z.object({
    farmerSafeContinuationProven: z.boolean(),
    traderSafeContinuationProven: z.boolean(),
    paymentSafeContinuationProven: z.boolean(),
    billingBlockedUntilNumberingDecision: z.boolean(),
    message: z.string().max(1024),
    evidence: z.object({
      farmer: recoveryDocumentNumberSequenceEvidenceSchema,
      trader: recoveryDocumentNumberSequenceEvidenceSchema,
      payment: recoveryDocumentNumberSequenceEvidenceSchema,
    }),
  }),
  cloudReconstructionSupported: z.literal(false),
  activationAllowed: z.boolean(),
  blockingReasons: z.array(z.string().max(512)).max(32),
  plainLanguageSummary: z.string().min(1).max(2000),
});

export type RecoveryAssessment = z.infer<typeof recoveryAssessmentSchema>;
