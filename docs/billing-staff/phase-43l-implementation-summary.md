# Phase 43L implementation summary

**Date:** 2026-12-04  
**Status:** In progress. Developer-ready for Layout Q, committed-source report reads, and a gated expense foundation. Not financially accepted.  
**Guide:** `docs/implementation/43L-reports-statements-expenses-and-dashboard-reconciliation.md`

Phase 43L adds Billing Staff Layout Q on the existing Phase 30 report service and Phase 28 statements, plus migration `027` for a daily expense shell. Expense commit stays HTTP 409. Decisions **01–07** stay unresolved. No capability grants. `isBillingStaffWorkspaceEnabled()` stays default-off. Phase 43M and original Phase 44 stay paused. Cashier `ReportsPanel` is unchanged.

## Readiness classification

| Requirement | Classification | Notes |
|---|---|---|
| Phase 30 catalog, filters, cutoff, CSV/PDF | REUSE | `reports.view_financial`, `data.export` |
| Phase 28 statements | REUSE | `AccountStatementPanel`, `polivoAccounts`, `accounts.view` |
| Layout Q and dashboard shortcuts | NEW | `ReportsStatementsPopup` |
| Return, stock, resale, disposal, income/expense report IDs | NEW | Committed local rows only |
| Cloud copies of those six IDs | NEW | `emptyReason: data_unavailable`; no sales fallback |
| Expense preview and blocked commit | NEW | Migration `027`; HTTP 409; no ledger columns |
| Dashboard card math | REUSE | Unchanged. Comparison helper does not repair cutoffs |
| Capability grants | BLOCKED | Decision 01 |
| Expense posting and reversal | BLOCKED | Decisions 01 and 07 |
| Profit, loss, rent, stall loss as money | BLOCKED | Decisions 02, 03, and 06. Text stays **Not yet determined** |
| Financial and production acceptance | BLOCKED | Electron L01–L90, print, LAN, sync, backup, live cloud parity not run |

## Behaviour

- Layout Q opens for a signed-in Billing Staff user with `accounts.view` or `reports.view_financial`. Without report view, the popup shows **No authorized reports** and does not load totals. Statements stay available through `accounts.view`.
- Apply commits filters and the snapshot. Later edits mark the result stale and disable Print and Export until the next Apply. Reset clears the result.
- A failed query is an error. `no_activity` is a real empty committed set. `data_unavailable` and posting limitations stay labeled incomplete, not a confirmed zero.
- Row source refs stay inside this popup. Buyer and farmer statements reuse `AccountStatementPanel`. The renderer does not recompute balances.
- Tabular Print and Export use the Phase 30 PDF/CSV path and require `data.export`. Statement print keeps `documents.print`. A missing permission disables the control and does not call the API.
- Shortcuts do not show amounts. Without `reports.view_financial` they stay disabled and do not fetch totals. The six dashboard cards and their amounts are unchanged.
- `POST /expenses/preview` validates and writes nothing. `POST /expenses` returns HTTP 409, including a repeat of the same `operationId`. Confirm and Save stay disabled. Report permission does not post an expense.
- No `polivo.expense.*` sync event and no expense reversal route.

## Key files

- Contracts: `packages/contracts/src/expenses.ts`, report IDs in `packages/contracts/src/reports.ts`
- Domain: `packages/domain/src/expenses.ts`, `packages/domain/src/report-reconciliation.ts`, Phase 43L definitions in `packages/domain/src/reports.ts`
- Migration: `packages/db-local/src/migrations/sql/027_daily_expense_operations.sql`
- Reads: `packages/db-local/src/repositories/phase43l-reports.ts`
- Service: `apps/stall-service/src/commands/phase43l-report-commands.ts`, `expense-commands.ts`, `http/expense-routes.ts`
- Cloud: `apps/web/src/lib/reports/load-report.ts`
- Desktop: `ReportsStatementsPopup.tsx`, `reports-statements.ts`, `main/expenses.ts`, `polivoExpenses`

## Phase 43M dependency

43M can reuse Layout Q, the report registry, and the expense shell. It cannot treat expense commit, return financial posting, or profit and loss as accepted. Decisions 01 and 07 remain the gate.
