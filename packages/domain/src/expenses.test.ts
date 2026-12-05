import { describe, expect, it } from "vitest";

import { DomainError } from "./money.js";
import {
  EXPENSE_COMMIT_BLOCKED_MESSAGE,
  listExpenseCommitBlockers,
  validateExpenseDraft,
} from "./expenses.js";
import { computeResaleProfitLossMinor } from "./returns.js";

describe("phase 43L expense validation", () => {
  it("accepts a positive cash amount and keeps posting blockers separate from report view", () => {
    const draft = validateExpenseDraft({
      description: " Market cleaning expense ",
      amountMinor: 50_000,
      paymentMethod: "cash",
      workingDate: "2026-12-04",
    });
    expect(draft.description).toBe("Market cleaning expense");
    expect(draft.amountMinor).toBe(50_000);
    expect(listExpenseCommitBlockers()).toEqual([
      "decision_01_capability",
      "decision_07_expense_accounting",
    ]);
    expect(EXPENSE_COMMIT_BLOCKED_MESSAGE).toMatch(/blocked/i);
  });

  it("rejects empty, non-positive, and cheque expenses", () => {
    expect(() =>
      validateExpenseDraft({
        description: "   ",
        amountMinor: 100,
        paymentMethod: "cash",
        workingDate: "2026-12-04",
      }),
    ).toThrow(DomainError);
    expect(() =>
      validateExpenseDraft({
        description: "Fuel",
        amountMinor: 0,
        paymentMethod: "cash",
        workingDate: "2026-12-04",
      }),
    ).toThrow(DomainError);
    expect(() =>
      validateExpenseDraft({
        description: "Fuel",
        amountMinor: 100,
        paymentMethod: "cheque",
        workingDate: "2026-12-04",
      }),
    ).toThrow(/Cheque/);
  });
});

describe("phase 43L profit and loss", () => {
  it("keeps missing cost undetermined and calculates the approved example once", () => {
    expect(
      computeResaleProfitLossMinor({
        resaleProceedsMinor: 90_000,
        approvedCostBasisMinor: null,
        applicableExpensesMinor: 5_000,
      }),
    ).toEqual({ profitLossMinor: null, status: "undetermined" });
    expect(
      computeResaleProfitLossMinor({
        resaleProceedsMinor: 90_000,
        approvedCostBasisMinor: 60_000,
        applicableExpensesMinor: 5_000,
      }),
    ).toEqual({ profitLossMinor: 25_000, status: "determined" });
  });
});
