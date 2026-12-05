import { DomainError } from "./money.js";

export const EXPENSE_PAYMENT_METHODS = ["cash", "bank_transfer"] as const;
export type ExpensePaymentMethod = (typeof EXPENSE_PAYMENT_METHODS)[number];

export const EXPENSE_COMMIT_BLOCKERS = [
  "decision_01_capability",
  "decision_07_expense_accounting",
] as const;
export type ExpenseCommitBlocker = (typeof EXPENSE_COMMIT_BLOCKERS)[number];

export const EXPENSE_COMMIT_BLOCKED_MESSAGE =
  "Daily expense posting is blocked until Decisions 01 and 07 are approved. No cash or bank movement was recorded.";

export const EXPENSE_PREVIEW_BLOCKED_MESSAGE =
  "Expense preview only. Accounting is blocked, so this amount is not a posted cash or bank movement.";

const PAYMENT_METHODS = new Set<string>(EXPENSE_PAYMENT_METHODS);

export function listExpenseCommitBlockers(): readonly ExpenseCommitBlocker[] {
  return EXPENSE_COMMIT_BLOCKERS;
}

export function validateExpenseDraft(input: {
  description: string;
  amountMinor: number;
  paymentMethod: string;
  workingDate: string;
}): {
  description: string;
  amountMinor: number;
  paymentMethod: ExpensePaymentMethod;
  workingDate: string;
} {
  const description = input.description.trim();
  if (description.length === 0 || description.length > 500) {
    throw new DomainError("INVALID_EXPENSE", "Expense description is required.");
  }
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new DomainError(
      "INVALID_EXPENSE",
      "Expense amount must be a positive minor-unit amount.",
    );
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.workingDate)) {
    throw new DomainError("INVALID_EXPENSE", "Expense date is invalid.");
  }
  if (!PAYMENT_METHODS.has(input.paymentMethod)) {
    throw new DomainError(
      "INVALID_EXPENSE",
      "Expense payment method must be cash or bank transfer. Cheque is not an expense method.",
    );
  }
  return {
    description,
    amountMinor: input.amountMinor,
    paymentMethod: input.paymentMethod as ExpensePaymentMethod,
    workingDate: input.workingDate,
  };
}
