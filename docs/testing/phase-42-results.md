# Phase 42 results

**Date:** 2026-11-27  
**Guide:** [`../implementation/42-end-to-end-financial-and-failure-tests.md`](../implementation/42-end-to-end-financial-and-failure-tests.md)  
**Suite implementation:** complete (local automated)  
**Production acceptance:** separate — live gates remain PENDING

## Versions / environment

| Item | Value |
| ---- | ----- |
| Application / monorepo | polivo-market-system (local workspace) |
| Node | `>=26.13.0 <27` (`.node-version` 26.13.0) |
| Local SQLite | Real migrations via `@polivo/db-local` |
| Cloud | Disposable / embedded for `test:db-cloud`; live enrolled-host **Not run** |
| Seed | Oracle regression seeds `42`, `20261127`, `7` |
| Fixture | `tests/fixtures/market-day/canonical.ts` |

## Commands run

```powershell
pnpm test:phase42:fast   # 309 tests passed (oracle + domain + contracts)
pnpm test:phase42:integration  # 15 tests passed (5 files)
pnpm exec vitest run --project integration stall-service.sales-billing stall-service.payments stall-service.bill-corrections
```

## Scenario results

| Scenario ID | Result | Notes |
| ----------- | ------ | ----- |
| P42-ORACLE-HAND | Passed | 100kg@250, bands, half-up, weight entry |
| P42-ORACLE-GEN | Passed | Seeds 42 / 20261127 / 7 |
| P42-MARKET-DAY | Passed | Openings, boundary+weight sales, partial receipt, cheque `001234`, outbox present |
| P42-HIST-COMMISSION | Passed | Line commission unchanged after band change |
| P42-FI-before_transaction_start | Passed | Full rollback |
| P42-FI-after_business_writes | Passed | Full rollback |
| P42-FI-before_ledger | Passed | Full rollback |
| P42-FI-before_audit | Passed | Full rollback |
| P42-FI-before_outbox | Passed | Full rollback |
| P42-FI-before_commit | Passed | Full rollback |
| P42-FI-POST | Passed | Commit retained; idempotent retry once |
| P42-CX-IDEM | Passed | Concurrent same key → one finalized sale |
| P42-CX-MISMATCH | Passed | Same key different fingerprint → 409 |
| P42-CX-DISTINCT | Passed | Different keys → two sales |
| P42-CRASH-TX | Passed | Subprocess exit 99 before COMMIT → 0 rows |
| P42-BACKUP-CRYPTO | Passed | Snapshot + wrong key/stall rejected |
| P42-RECOVERY-GATE | Passed | Gate helpers present; empty root allows writes |
| P42-SYNC-LIVE | Not run | Live enrolled-host local↔cloud parity PENDING |
| P42-DESKTOP-KB | Not run | No Playwright keyboard billing harness yet (smoke only) |
| P42-PRINT-PHYS | Not run | Physical printer PENDING |
| P42-LAN-2PC | Not run | Two-PC LAN PENDING |
| P42-HOST-REPLACE | Not run | Drill C/D + live Storage PENDING |
| Trader cheque E2E | Not applicable | ADR 0006 Proposed only |
| Finalize money deductions | Not applicable | Domain-only; not wired in stall-service |

## Defects fixed

None required for green Phase 42 automated suites in this session. Failure-injection and ledger wrapper wiring were additive; existing sales/payments/corrections regressions re-run as neighboring checks.

## Remaining release blockers (honest)

- Phase 38–41 live PENDING items (cloud backup upload, recovery drills C/D, Clerk RLS live, DPAPI/ACL, LAN, installer/signing, monitoring provider).
- Live local↔cloud financial parity on enrolled host.
- Physical printer and operator acceptance checklist execution.
- Desktop keyboard-first billing E2E through real preload+service (matrix Not run).

## Evidence links

- Matrix: [end-to-end-financial-and-failure-tests.md](./end-to-end-financial-and-failure-tests.md)
- Oracle scenarios: [financial-reference-scenarios.md](./financial-reference-scenarios.md)
- Operator checklist: [operator-acceptance-phase-42.md](./operator-acceptance-phase-42.md)
- Code: `tests/financial-oracle/`, `tests/integration/stall-service.phase42-*.test.ts`, `apps/stall-service/src/testing/failure-injection.ts`

## Readiness for Phase 43

Automated Phase 42 suite implementation is ready to proceed to `43-performance-and-capacity-validation.md`. Do **not** treat production financial/recovery readiness as complete while live acceptance gaps remain PENDING.
