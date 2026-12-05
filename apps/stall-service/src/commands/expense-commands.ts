import {
  expenseCommitBlockedResponseSchema,
  expenseCommitRequestSchema,
  expensePreviewRequestSchema,
  expensePreviewResponseSchema,
  type ExpenseCommitBlockedResponse,
  type ExpensePreviewResponse,
} from "@polivo/contracts";
import { findExpenseByClientOperationId, type LocalDatabase } from "@polivo/db-local";
import {
  EXPENSE_COMMIT_BLOCKED_MESSAGE,
  EXPENSE_PREVIEW_BLOCKED_MESSAGE,
  listExpenseCommitBlockers,
  validateExpenseDraft,
  DomainError,
} from "@polivo/domain";

import { validationError } from "../errors/app-error.js";

function rejectInvalid(error: unknown): never {
  if (error instanceof DomainError) {
    throw validationError(error.message, [
      { path: "body", code: error.code, message: error.message },
    ]);
  }
  throw error;
}

export function previewExpense(raw: unknown): ExpensePreviewResponse {
  try {
    const request = expensePreviewRequestSchema.parse(raw);
    const draft = validateExpenseDraft(request);
    return expensePreviewResponseSchema.parse({
      ...draft,
      accountingStatus: "blocked",
      cashMovementMinor: null,
      bankMovementMinor: null,
      mutated: false,
      commitBlockers: listExpenseCommitBlockers(),
      message: EXPENSE_PREVIEW_BLOCKED_MESSAGE,
    });
  } catch (error) {
    rejectInvalid(error);
  }
}

/**
 * Decisions 01 and 07 are unresolved. Validation runs, then the commit returns
 * a blocked result. This function does not open the database.
 */
export function commitExpenseBlocked(raw: unknown): ExpenseCommitBlockedResponse {
  try {
    const request = expenseCommitRequestSchema.parse(raw);
    validateExpenseDraft(request);
    return expenseCommitBlockedResponseSchema.parse({
      committed: false,
      operationId: request.operationId,
      commitBlockers: listExpenseCommitBlockers(),
      message: EXPENSE_COMMIT_BLOCKED_MESSAGE,
    });
  } catch (error) {
    rejectInvalid(error);
  }
}

export function resolveExpenseOperation(
  database: LocalDatabase,
  stallId: string,
  operationId: string,
): { found: boolean; committed: boolean; operationId: string } {
  const row = findExpenseByClientOperationId(database, stallId, operationId);
  return {
    found: row !== null,
    committed: row !== null,
    operationId,
  };
}
