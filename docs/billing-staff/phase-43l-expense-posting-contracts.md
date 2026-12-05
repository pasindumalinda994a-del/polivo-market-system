# Phase 43L — Expense posting contracts

**Date:** 2026-12-04  
**Posting status:** BLOCKED. Decisions 01 and 07 are unresolved.

No approved expense service or reversal policy exists. This phase follows the Phase 43K commit gate.

## Request and response

Preview and commit requests carry `workingDate`, `description`, `amount` (integer minor units), `paymentMethod`, and `operationId`.

Allowed methods are `cash` and `bank_transfer`. Cheque, zero, negative, and non-integer amounts fail validation before any write. Description must be non-empty.

Preview returns the entered amount, `accountingStatus: "blocked"`, null cash and bank movements, and `mutated: false`. It does not read or change cash or bank balances, allocate a document number, or write an outbox row.

Commit response:

```json
{ "committed": false, "operationId": "...", "commitBlockers": ["decision_01_capability", "decision_07_expense_accounting"], "message": "..." }
```

`POST /expenses` is HTTP 409 for a first attempt and for a retry of the same `operationId`. `GET /expenses/operations/:operationId` resolves to no committed expense. Desktop IPC maps that 409 to `conflict: true` and does not treat it as a successful post.

Layout Q keeps Confirm and Save disabled. `expenseConfirmAllowed` returns false. Report view does not enable posting.

## Storage

Migration `027` adds `expense_operations` with stall scope and a unique `(stall_id, client_operation_id)`. The status check allows only `committed`. There are no ledger posting columns, category columns, reversal columns, or destructive changes. The preview and blocked commit paths do not insert into this table.

There is no expense reversal route and no `polivo.expense.*` sync event.
