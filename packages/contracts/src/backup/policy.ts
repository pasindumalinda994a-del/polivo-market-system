import { z } from "zod";

import { opaqueIdSchema, absoluteTimestampSchema } from "../primitives.js";
import { backupDestinationKindSchema } from "./format.js";

/**
 * Validated backup policy contract.
 * Production retention/RTO/RPO values are not invented: operators must configure
 * an approved policy before destructive pruning is allowed.
 */
export const backupRetentionRuleSchema = z.object({
  keepLastCount: z.number().int().positive().max(10_000).nullable(),
  keepDays: z.number().int().positive().max(3650).nullable(),
  preserveMinimumUsableSet: z.literal(true),
});

export type BackupRetentionRule = z.infer<typeof backupRetentionRuleSchema>;

export const backupRetryPolicySchema = z.object({
  maxAttempts: z.number().int().positive().max(50),
  initialBackoffMs: z.number().int().positive().max(3_600_000),
  maxBackoffMs: z.number().int().positive().max(86_400_000),
  jitterRatio: z.number().min(0).max(1),
});

export type BackupRetryPolicy = z.infer<typeof backupRetryPolicySchema>;

export const backupPolicySchema = z
  .object({
    policyId: opaqueIdSchema,
    enabled: z.boolean(),
    /** When false, UI must show “Backup policy configuration required.” */
    configured: z.boolean(),
    destinationsEnabled: z.array(backupDestinationKindSchema).max(3),
    automaticCadenceMinutes: z.number().int().positive().max(10_080).nullable(),
    allowedWindowStartMinuteUtc: z.number().int().min(0).max(1439).nullable(),
    allowedWindowEndMinuteUtc: z.number().int().min(0).max(1439).nullable(),
    maxDurationMs: z.number().int().positive().max(86_400_000).nullable(),
    maxConcurrentUploads: z.number().int().positive().max(4),
    retry: backupRetryPolicySchema,
    minFreeDiskBytes: z.number().int().nonnegative().nullable(),
    retention: backupRetentionRuleSchema.nullable(),
    verificationFrequencyHours: z.number().int().positive().max(8760).nullable(),
    freshnessWarningHours: z.number().int().positive().max(8760).nullable(),
    cloudUploadMaxBytes: z.number().int().positive().max(50 * 1024 * 1024 * 1024).nullable(),
    recoveryKeyId: opaqueIdSchema.nullable(),
    updatedAt: absoluteTimestampSchema,
  })
  .superRefine((value, ctx) => {
    if (value.configured && value.retention === null && value.enabled) {
      ctx.addIssue({
        code: "custom",
        message:
          "Configured enabled policy requires an explicit retention rule, or keep retention null and disable pruning.",
        path: ["retention"],
      });
    }
  });

export type BackupPolicy = z.infer<typeof backupPolicySchema>;

/** Labeled development fixture — not a production default. */
export const DEVELOPMENT_BACKUP_POLICY_FIXTURE: BackupPolicy = {
  policyId: "dev-backup-policy-fixture",
  enabled: true,
  configured: true,
  destinationsEnabled: ["local"],
  automaticCadenceMinutes: 60,
  allowedWindowStartMinuteUtc: null,
  allowedWindowEndMinuteUtc: null,
  maxDurationMs: 30 * 60 * 1000,
  maxConcurrentUploads: 1,
  retry: {
    maxAttempts: 5,
    initialBackoffMs: 2_000,
    maxBackoffMs: 300_000,
    jitterRatio: 0.2,
  },
  minFreeDiskBytes: 512 * 1024 * 1024,
  retention: {
    keepLastCount: 5,
    keepDays: 14,
    preserveMinimumUsableSet: true,
  },
  verificationFrequencyHours: 24,
  freshnessWarningHours: 36,
  cloudUploadMaxBytes: 2 * 1024 * 1024 * 1024,
  recoveryKeyId: "dev-recovery-key-fixture",
  updatedAt: "2026-11-24T00:00:00.000Z",
};

export const unconfiguredBackupPolicyPlaceholder = (nowIso: string): BackupPolicy => ({
  policyId: "unconfigured",
  enabled: false,
  configured: false,
  destinationsEnabled: [],
  automaticCadenceMinutes: null,
  allowedWindowStartMinuteUtc: null,
  allowedWindowEndMinuteUtc: null,
  maxDurationMs: null,
  maxConcurrentUploads: 1,
  retry: {
    maxAttempts: 3,
    initialBackoffMs: 5_000,
    maxBackoffMs: 120_000,
    jitterRatio: 0.25,
  },
  minFreeDiskBytes: null,
  retention: null,
  verificationFrequencyHours: null,
  freshnessWarningHours: null,
  cloudUploadMaxBytes: null,
  recoveryKeyId: null,
  updatedAt: nowIso,
});
