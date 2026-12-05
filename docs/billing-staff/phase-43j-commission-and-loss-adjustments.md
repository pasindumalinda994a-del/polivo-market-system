# Phase 43J — Commission and loss adjustments

## Commission

- Use `applied_commission_rate_per_kg_minor` from the original sale line
- `CommissionReduction = returnedBillingWeight × originalRate`
- Do not use today's commission policy for historical returns
- Do not deduct commission twice from buyer refund value

## Stall loss

- Preview may collect a loss reason
- Posting a stall-loss expense / ledger effect is **BLOCKED** until Decision **04** names the account treatment
