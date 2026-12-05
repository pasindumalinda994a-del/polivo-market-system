# Phase 43M manual QA guide

**Date:** 2026-12-04  
**Audience:** Developer smoke and operator QA on an isolated stall. Not a production enablement checklist.

## Safety

- Do not use production data for destructive tests.
- Keep `isBillingStaffWorkspaceEnabled()` default OFF after the session.
- Expect HTTP 409 on return/refund/resale/disposal/expense commits until Decisions 01–07 are approved.
- Synthetic parties and amounts only.

## Setup (Windows PowerShell)

1. Apply local migrations through `027` on an isolated DB.
2. Start stall-service with the project’s normal command.
3. In the project directory:

```powershell
$env:POLIVO_BILLING_STAFF_WORKSPACE = "1"
```

4. Start Desktop.
5. Sign in as local Billing Staff (or owner for workspace access).
6. Confirm actual capabilities on the session — do not assume Decision 01 grants.
7. When finished: remove the env var / restart Desktop so the flag returns OFF.

## Beginner smoke (guide §63)

| Smoke | Steps | Pass if | If blocked |
|---|---|---|---|
| 01 Dashboard | Open workspace; check stall name, date, six cards, recent lines, local/cloud status honesty | Cards load; no fabricated sync success | Record error |
| 02 Party/catalog | F6 buyers, F7 farmers, F5 catalog; create/select synthetic records | Records save; temporary trailing-dot rules honored | Record |
| 03 Buyer Bill | F10 draft → save → reopen → finalize if caps allow | Draft durable; finalize once with T number or clear denial | Temporary finalize blocked is expected |
| 04 Farmer Bill | F9 select sources → issue | F number linked to T sources or clear denial | Temporary farmer blocked |
| 05 Settlements | Partial buyer receipt / farmer payout if caps allow | Balances move once | Missing payment caps → Decision 01 |
| 06 History | F8 search T/F; linked payments | Documents readable | |
| 07 Returns | Open eligible source; check returnable qty + preview | Preview non-posting; Confirm blocked / 409 | Financial return BLOCKED |
| 08 Refund/stock | Deferred refund / lot / resale / disposal previews | Preview OK; commit 409 | BLOCKED |
| 09 Reports | F… Layout Q Apply filters | Committed rows or honest empty/unavailable | Missing report cap |
| 10 Expenses | Expense draft preview | Preview OK; Confirm disabled / 409 | BLOCKED |
| 11 Cashier isolation | Flag ON; sign in Cashier | Legacy shell; no F4–F10 Billing Staff handlers | FAIL if Cashiers get Billing Staff shell |

## U01–U47

Record each flow individually in [phase-43m-user-flow-acceptance-matrix.md](./phase-43m-user-flow-acceptance-matrix.md). Do not mark NOT RUN as PASS. Do not mark gate rejection as financial PASS.

## M01–M65

See [phase-43m-final-acceptance-checklist.md](./phase-43m-final-acceptance-checklist.md) for the integration matrix statuses recorded on 2026-12-04.

## After QA

1. Export notes into the relevant `phase-43m-*-results.md` files.
2. Leave feature flag OFF.
3. Do not enable pilot without [phase-43m-rollout-guide.md](./phase-43m-rollout-guide.md) Stage 2 prerequisites.
