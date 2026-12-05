# Phase 43J — Test results

**Date:** 2026-12-04

| Suite | Result | Notes |
|---|---|---|
| Domain `returns.test.ts` | PASS 6/6 | Math, debt-first, blockers |
| Stall-service `return-commands.test.ts` | PASS 2/2 | Preview + commit blocked |
| Desktop `returns.test.ts` + popup-controller + history-documents | PASS 15/15 | Entry gates |
| contracts / domain / db-local / stall-service / desktop typecheck | PASS | |
| Electron J01–J54 | NOT RUN | Commit paths BLOCKED |
| LAN / sync / backup / print | NOT RUN | |

Do not mark unexecuted Electron cases as PASS.

## Developer smoke (manual)

```powershell
$env:POLIVO_BILLING_STAFF_WORKSPACE = "1"
```

1. Sign in as billing staff / owner on a QA stall (after `db:migrate` applies `025`).
2. Open Dashboard → Returns (Layout R).
3. Search a finalized T bill; select a sale line.
4. Enter return kg + reason → Preview Impact.
5. Confirm debt-first figures and Confirm Return disabled / blocked message.
6. Attempt Confirm → Decisions 01/04/06/07 blockers.
7. Flag unset → Cashier shell unchanged.
