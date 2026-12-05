import { z } from "zod";

import { absoluteTimestampSchema, opaqueIdSchema } from "../primitives.js";

/** Versioned support diagnostic bundle schema (extends Phase 34 sync diagnostics). */
export const SUPPORT_DIAGNOSTIC_SCHEMA = "polivo-support-diagnostics-v1" as const;
export const supportDiagnosticSchemaIdSchema = z.literal(SUPPORT_DIAGNOSTIC_SCHEMA);

export const SUPPORT_DIAGNOSTIC_CATEGORIES = [
  "health",
  "sync",
  "configuration",
  "backup",
  "recovery",
  "printing",
  "alerts",
  "bounded_logs",
] as const;
export const supportDiagnosticCategorySchema = z.enum(SUPPORT_DIAGNOSTIC_CATEGORIES);
export type SupportDiagnosticCategory = z.infer<typeof supportDiagnosticCategorySchema>;

export const supportDiagnosticExportRequestSchema = z.strictObject({
  categories: z.array(supportDiagnosticCategorySchema).min(1).max(16),
  /** Inclusive lower bound; omit for default recent window. */
  fromObservedAt: absoluteTimestampSchema.optional(),
  /** Inclusive upper bound; omit for now. */
  toObservedAt: absoluteTimestampSchema.optional(),
});
export type SupportDiagnosticExportRequest = z.infer<typeof supportDiagnosticExportRequestSchema>;

export const supportDiagnosticPreviewRequestSchema = supportDiagnosticExportRequestSchema;
export type SupportDiagnosticPreviewRequest = z.infer<typeof supportDiagnosticPreviewRequestSchema>;

export const supportDiagnosticExcludedFieldsSchema = z.array(z.string().min(1).max(128)).max(64);

export const supportDiagnosticPreviewResponseSchema = z.strictObject({
  schema: supportDiagnosticSchemaIdSchema,
  categories: z.array(supportDiagnosticCategorySchema).min(1).max(16),
  fromObservedAt: absoluteTimestampSchema.nullable(),
  toObservedAt: absoluteTimestampSchema,
  estimatedByteLength: z.number().int().nonnegative(),
  includedInventory: z.array(z.string().min(1).max(128)).max(64),
  excludedInventory: supportDiagnosticExcludedFieldsSchema,
  sharingNote: z.literal("Saving locally and sharing with support are separate actions."),
});
export type SupportDiagnosticPreviewResponse = z.infer<
  typeof supportDiagnosticPreviewResponseSchema
>;

export const supportDiagnosticExportResponseSchema = z.strictObject({
  exportId: opaqueIdSchema,
  schema: supportDiagnosticSchemaIdSchema,
  defaultFileName: z.string().min(1).max(256),
  contentType: z.literal("application/json"),
  contentSha256: z.string().min(64).max(64),
  byteLength: z.number().int().nonnegative(),
  categories: z.array(supportDiagnosticCategorySchema).min(1).max(16),
  createdAt: absoluteTimestampSchema,
  expiresAt: absoluteTimestampSchema,
  sharingNote: z.literal("Saving locally and sharing with support are separate actions."),
});
export type SupportDiagnosticExportResponse = z.infer<typeof supportDiagnosticExportResponseSchema>;

export const supportDiagnosticExportContentResponseSchema = z.strictObject({
  exportId: opaqueIdSchema,
  defaultFileName: z.string().min(1).max(256),
  contentType: z.literal("application/json"),
  contentSha256: z.string().min(64).max(64),
  byteLength: z.number().int().nonnegative(),
  contentJson: z.string().min(2).max(5_000_000),
  createdAt: absoluteTimestampSchema,
  expiresAt: absoluteTimestampSchema,
});
export type SupportDiagnosticExportContentResponse = z.infer<
  typeof supportDiagnosticExportContentResponseSchema
>;
