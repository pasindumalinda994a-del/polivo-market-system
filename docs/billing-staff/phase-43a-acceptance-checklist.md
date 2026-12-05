# Phase 43A acceptance checklist

**Date:** 2026-12-02  
**Phase status:** In progress. Not accepted.  
A box is checked only when this session produced the evidence named in the result documents.

- [x] Original Phase 01–43 guides under `docs/implementation/` were reviewed. A separate external roadmap pack was not required because those guides are in the repo.
- [x] Latest design on disk was reviewed: `docs/Billing Staff F Doc/Polivo-Billing-Staff-Design-Review-SI (1).html`. The roadmap name `Polivo-Billing-Staff-Design-Review-SI(3).html` was not found. The mismatch is recorded in the baseline inspection.
- [ ] Original five user scenarios were reviewed. `Pasted markdown(1).md` is missing.
- [x] Separate Test Cases Document was searched for and is not in the repo. The absence is recorded. No replacement catalog was invented.
- [x] U01–U47 are mapped in [phase-43a-user-flow-traceability-matrix.md](./phase-43a-user-flow-traceability-matrix.md).
- [x] All 11 layouts (D, P, V, B, F, A, H, C, S, R, Q) are mapped in [phase-43a-functionality-gap-analysis.md](./phase-43a-functionality-gap-analysis.md).
- [x] Existing functionality is classified REUSE, ADAPT, NEW, CONFLICT, or BLOCKED.
- [x] Missing functionality is identified (dashboard popup, temporary identity, package rent, returns, resale, disposal, expenses).
- [x] Financial conflicts are documented (ADR 0003 nearest-rupee, ADR 0016 settled correction, overpayment choice).
- [x] Billing Staff and Cashier role boundaries are documented. Grants were not changed.
- [x] Existing permissions are documented in [phase-43a-role-capability-matrix.md](./phase-43a-role-capability-matrix.md).
- [x] Billing Staff rollout isolation exists: `isBillingStaffWorkspaceEnabled()` defaults to false and is not wired to a screen or a write.
- [x] Financial, database, and API safety contracts are documented in [phase-43a-safety-contracts.md](./phase-43a-safety-contracts.md).
- [ ] Offline and LAN behaviour were verified live. Not run.
- [ ] Tenant isolation was verified on two stalls. Not run.
- [x] Existing financial calculations were verified by `pnpm test:phase42` (313 fast + 15 integration), including the market-day oracle. Live A02 totals were not captured.
- [ ] A verified baseline backup of a QA stall exists. Not created.
- [ ] Phase 41 security tests were re-run. Not run this session. Phase 42 financial tests and Phase 43 performance tests passed.
- [x] Performance baseline for this PC is recorded in [phase-43a-performance-baseline.md](./phase-43a-performance-baseline.md). Prior thresholds were not replaced.
- [ ] A live Cashier sign-in was exercised. Not run. The Ctrl shortcut list and both recommended profiles are locked by unit tests.
- [x] No financial behaviour was changed.
- [x] No destructive database change was introduced. Local head remains migration 022. Cloud head remains `20261126180000`.
- [x] Suites that ran had no failures. Suites that did not run are listed as Not run, not as failures.
- [x] Unresolved Decisions 01–07 are assigned to later phases in [phase-43a-business-rule-decisions.md](./phase-43a-business-rule-decisions.md).
- [x] QA evidence for executed and blocked tests is in [phase-43a-baseline-test-results.md](./phase-43a-baseline-test-results.md).

## Blockers before affected implementation

- Decision 02 and Decision 03 block package-rule and nearest-rupee posting (43D).
- Decision 04, Decision 05, Decision 06, and Decision 07 block settled-party correction changes, returns, resale, disposal, refunds, and expenses.
- Decision 01 blocks any grant change that would let billing staff post payments, corrections, or reports.
- Missing original scenario file and missing Test Cases Document block claiming the five narratives were reconciled.
- Live A01, A05, A06, and the operator backup remain open. They do not block writing 43B’s shell, and they do block calling Phase 43A accepted.
