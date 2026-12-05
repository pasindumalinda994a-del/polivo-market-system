import { describe, expect, it } from "vitest";

import { EXPENSE_COMMIT_BLOCKED_MESSAGE } from "@polivo/domain";

import { commitExpenseBlocked, previewExpense } from "./expense-commands.js";

describe("expense commands", () => {
  const draft = {
    workingDate: "2026-12-04",
    description: "Market cleaning expense",
    amountMinor: 50_000,
    paymentMethod: "cash" as const,
  };

  it("previews without a cash movement", () => {
    const preview = previewExpense(draft);
    expect(preview.mutated).toBe(false);
    expect(preview.accountingStatus).toBe("blocked");
    expect(preview.cashMovementMinor).toBeNull();
    expect(preview.bankMovementMinor).toBeNull();
    expect(preview.amountMinor).toBe(50_000);
  });

  it("blocks commit twice without a database write", () => {
    const first = commitExpenseBlocked({ ...draft, operationId: "expense-op-1" });
    const second = commitExpenseBlocked({ ...draft, operationId: "expense-op-1" });
    expect(first.committed).toBe(false);
    expect(second).toEqual(first);
    expect(first.message).toBe(EXPENSE_COMMIT_BLOCKED_MESSAGE);
    expect(first.commitBlockers).toEqual([
      "decision_01_capability",
      "decision_07_expense_accounting",
    ]);
  });

  it("rejects an empty description before a blocked response", () => {
    expect(() =>
      commitExpenseBlocked({ ...draft, description: " ", operationId: "expense-op-2" }),
    ).toThrow();
  });
});
