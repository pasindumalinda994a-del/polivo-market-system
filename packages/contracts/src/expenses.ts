import { z } from "zod";

import { calendarDateSchema, opaqueIdSchema } from "./primitives.js";

/** Cash and bank only. Cheque remains a farmer settlement method, not an expense method. */
export const EXPENSE_PAYMENT_METHODS = ["cash", "bank_transfer"] as const;
export const expensePaymentMethodSchema = z.enum(EXPENSE_PAYMENT_METHODS);
export type ExpensePaymentMethodDto = z.infer<typeof expensePaymentMethodSchema>;

export const EXPENSE_COMMIT_BLOCKERS = [
  "decision_01_capability",
  "decision_07_expense_accounting",
] as const;
export const expenseCommitBlockerSchema = z.enum(EXPENSE_COMMIT_BLOCKERS);
export type ExpenseCommitBlockerDto = z.infer<typeof expenseCommitBlockerSchema>;

export const expenseDraftSchema = z.strictObject({
  workingDate: calendarDateSchema,
  description: z.string().trim().min(1).max(500),
  amountMinor: z.number().int().safe().positive(),
  paymentMethod: expensePaymentMethodSchema,
});
export type ExpenseDraft = z.infer<typeof expenseDraftSchema>;

export const expensePreviewRequestSchema = expenseDraftSchema;
export type ExpensePreviewRequest = z.infer<typeof expensePreviewRequestSchema>;

export const expensePreviewResponseSchema = z.strictObject({
  workingDate: calendarDateSchema,
  description: z.string().min(1).max(500),
  amountMinor: z.number().int().safe().positive(),
  paymentMethod: expensePaymentMethodSchema,
  accountingStatus: z.literal("blocked"),
  /** Proposed movement is not posted. Null means no cash or bank balance was read or changed. */
  cashMovementMinor: z.null(),
  bankMovementMinor: z.null(),
  mutated: z.literal(false),
  commitBlockers: z.array(expenseCommitBlockerSchema).min(1),
  message: z.string().min(1),
});
export type ExpensePreviewResponse = z.infer<typeof expensePreviewResponseSchema>;

export const expenseCommitRequestSchema = expenseDraftSchema.extend({
  operationId: opaqueIdSchema,
});
export type ExpenseCommitRequest = z.infer<typeof expenseCommitRequestSchema>;

export const expenseCommitBlockedResponseSchema = z.strictObject({
  committed: z.literal(false),
  operationId: opaqueIdSchema,
  commitBlockers: z.array(expenseCommitBlockerSchema).min(1),
  message: z.string().min(1),
});
export type ExpenseCommitBlockedResponse = z.infer<typeof expenseCommitBlockedResponseSchema>;

export const expenseOperationResolutionSchema = z.strictObject({
  found: z.boolean(),
  committed: z.boolean(),
  operationId: opaqueIdSchema,
});
export type ExpenseOperationResolution = z.infer<typeof expenseOperationResolutionSchema>;
