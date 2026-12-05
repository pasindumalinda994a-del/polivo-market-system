# Phase 43L — Test results

**Date:** 2026-12-04

## Automated

| Suite | Focus | Result |
|---|---|---|
| `packages/domain` `expenses.test.ts`, `report-reconciliation.test.ts`, `reports.test.ts`, `billing-staff-rollout.test.ts` | Validation, profit undetermined, cutoff comparison, registry, no new grants | **18/18 PASS** |
| `packages/db-local` `repositories/phase43l-reports.test.ts` | Migration `027` present; empty return register; one committed expense isolated by stall | **1/1 PASS** |
| `apps/stall-service` `commands/expense-commands.test.ts` | Preview writes nothing; commit throws; zero expense rows | **3/3 PASS** |
| `apps/web` `src/lib/reports/load-report.test.ts` | Sale helpers plus `return_register` `data_unavailable` without a cloud query | **3/3 PASS** |
| `apps/desktop` billing-staff workspace, popup controller, `reports-statements.test.ts` | Layout Q open rule, stale filters, export gate, disabled shortcuts | **12/12 PASS** |
| Typecheck | contracts, domain, and db-local builds; stall-service, desktop, and web `tsc` | **PASS** |

Contracts and domain typecheck were exercised by their package builds. Stall-service, desktop, and web were typechecked from source after the Phase 43L edits. Desktop typecheck was run again after formatting.

## Not run

- Electron L01–L90
- Physical print
- LAN
- Sync
- Backup and restore
- Live cloud parity
- Full `pnpm test:phase42`
- Full `pnpm test:phase43`

Layout Q is Electron UI. Browser verification does not cover it. Existing web report pages keep their previous types; the new cloud branch is the loader test above.

Financial report acceptance and expense posting acceptance are **BLOCKED** while Decisions 01–07 stay unresolved.
