# Phase 43J — Refund and credit contracts

## Preview

- Debt reduction = `min(returnValue, sourceBillOutstanding)`
- Excess = `returnValue − debtReduction`
- Explicit excess choice required when excess > 0

## Commit (blocked)

| Choice | Required decision | Existing reuse target (when approved) |
|---|---|---|
| `refund_now` | Decision 07 | New cash out / refund command — do not invent now |
| `retain_credit` | Decision 07 | Prefer mapping onto unapplied payment / credit model from Phase 26/43H |

Later unused-credit cash-out remains Phase **43K** (U28).
