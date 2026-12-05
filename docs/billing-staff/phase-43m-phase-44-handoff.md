# Phase 43M → Phase 44 handoff

**Date:** 2026-12-04  
**Phase 44 Readiness:** **BLOCKED**  
**Rule:** Do not begin original Phase 44 claiming Billing Staff redesign acceptance until the conditions below are satisfied. Independent planning may continue.

## Required handoff information

| Field | Value |
|---|---|
| Accepted Billing Staff Baseline | **Not accepted** |
| Final Git Commit | Dev HEAD noted `033f963` at doc time; no accepted 43M checkpoint created |
| Release Version | Not cut |
| Desktop Build Version | Not packaged for acceptance |
| Local Service Version | Not packaged for acceptance |
| Web Version | Unchanged for Billing Staff posting |
| Local Database Migration Version | Through `027` in repo |
| Cloud Schema Version | Prior Billing Staff cloud migrations not pushed (`20261202190000`, `20261203140000`) |
| Approved Feature Flag Configuration | Default **OFF**; no production enablement |
| Approved Staff Capability Matrix | **Not approved** (Decision 01) |
| Approved Business Decision Register | Decisions **01–07 Unresolved** |
| Final U01–U47 Acceptance Results | BLOCKED / NOT RUN — see [phase-43m-user-flow-acceptance-matrix.md](./phase-43m-user-flow-acceptance-matrix.md) |
| Final Financial Reconciliation | NOT RUN / BLOCKED |
| Original Phase 42 Results | Automated PASS 346+15; live PENDING preserved |
| Original Phase 43 Performance Results | Local harness PASS 8/8; live LAN/cloud PENDING |
| Cashier Regression Results | PARTIAL unit isolation; full manual NOT RUN |
| Backup and Recovery Results | NOT RUN |
| Synchronization Results | NOT RUN live |
| Approved Remaining Limitations | Gates on; flag off; P/L undetermined; see defect register |
| Production Rollout Status | BLOCKED (Stage 0 only) |
| Project Owner Acceptance | **Not obtained** |
| Phase 44 Readiness | **BLOCKED** |

## Exact remaining blockers

1. **Business decisions 01–07** — owner written approval; update [phase-43a-business-rule-decisions.md](./phase-43a-business-rule-decisions.md) and ADRs where CONFLICT exists (03, 05).
2. **Capability grants** — apply only after Decision 01; never grant via feature flag alone.
3. **Commit-gate unlock** — only within approved scopes after implementation + tests; no global bypass.
4. **Live QA** — Electron U01–U47, LAN, print, sync, backup/restore, DB upgrade drill, installer upgrade.
5. **Financial + stock reconciliation** — fill real values on QA stall after gates unlock.
6. **Owner acceptance** of Billing Staff baseline.
7. **Explicit rollout approval** before any pilot flag enablement.

## Affected user flows

U07–U10, U13–U21 (grants/settled), U23–U30, U32–U33, U45 posting, U47, and all live walkthroughs.

## Manual tasks remaining for the project owner

1. Approve or revise Decisions 01–07 (beginner questions in [phase-43m-business-decision-register.md](./phase-43m-business-decision-register.md)).
2. Confirm billing-staff capability list in writing.
3. Authorize developer smoke on isolated stall ([phase-43m-manual-qa-guide.md](./phase-43m-manual-qa-guide.md)).
4. Authorize financial posting verification after gates are unlocked.
5. Authorize live Desktop QA.
6. Authorize LAN QA (two terminals).
7. Authorize printer QA.
8. Authorize cloud synchronization QA on enrolled host.
9. Authorize backup and recovery QA.
10. Authorize rollout / pilot only after Stage 1 PASS.
11. Authorize Phase 44 start only after this handoff shows READY.

## What Phase 44 may assume today

- Billing Staff technical foundations exist under default-off flag.
- Financial commit gates for returns/refunds/resale/disposal/expenses remain.
- Original Cashier path remains the production billing UI unless explicitly overridden in a future approved rollout.
- Original Phase 44 scope (Windows installers and service lifecycle) must **not** claim Billing Staff production acceptance as a prerequisite that is already met.

## Reduced-scope release

No reduced-scope production release policy is invented. Any reduced scope requires an explicit approved roadmap change.
