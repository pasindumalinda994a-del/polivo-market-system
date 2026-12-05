# Phase 43L — Acceptance checklist

**Date:** 2026-12-04  
Do not treat this checklist as financial or production acceptance.

## 82.1 Technical implementation

- [x] Phase 43F–43K dependencies inspected (reports, statements, returns `025`/`026`, permissions, dashboard)
- [x] Existing report registry inspected and the original ten IDs left unchanged
- [x] Layout Q implemented
- [x] Dashboard shortcuts integrated without amounts and without a new F-key
- [x] Report selection implemented
- [x] Report filters implemented
- [x] Apply and Reset implemented
- [x] Stale-result behaviour implemented
- [x] Authoritative `recordingCutoffAt` displayed from the report DTO
- [x] Summary and in-popup source reference implemented
- [x] Existing statements reused
- [x] Existing approved report types still load through Phase 30
- [x] Report permission gate implemented (`reports.view_financial` required to load totals)
- [x] Export permission gate implemented (`data.export`; stale results stay disabled)
- [x] Expense entry UI and preview implemented
- [x] Expense commit gate enforced (HTTP 409, no writes, no new capability)
- [x] Focused regression tests listed in `phase-43l-test-results.md` passed
- [ ] Electron smoke L01–L90 (NOT RUN)

## 82.2 Financial reporting acceptance

- [ ] BLOCKED — Decisions 01–07 unresolved. Return, refund, stock, resale, disposal, and income/expense totals are not accepted. Unresolved profit and loss stay **Not yet determined** and are not stored as zero.

## 82.3 Expense acceptance

- [ ] BLOCKED — Decisions 01 and 07. Preview is non-mutating. Commit is not atomic because it does not post. No cash movement, no duplicate-post proof, no reversal policy.

## 82.4 Export and printing acceptance

- [x] Stale results disable Print and Export in Layout Q
- [x] Missing `data.export` disables tabular Print and Export without calling the API
- [ ] Live export file, cutoff match, and physical print (NOT RUN)

## 82.5 Production acceptance

- [x] No unapproved capability changes
- [x] Feature flag remains default-off
- [x] Cashier `ReportsPanel` left in place
- [ ] Cashier live regression, tenant isolation drill, recovery, sync, local/cloud parity, backup restore, and performance (NOT RUN)

## Completion split

| Item | Status |
|---|---|
| Technical implementation (local) | COMPLETE for the gated scope |
| Developer smoke | NOT RUN (Electron) |
| Existing report integration | PASS in typecheck and focused tests; live cashier report pass NOT RUN |
| Financial report acceptance | BLOCKED |
| Return reporting | PARTIAL — committed reads only; posting blocked |
| Expense posting | BLOCKED |
| Export readiness | BLOCKED on Decision 01 and live proof |
| Printing readiness | BLOCKED — statement path reused; physical print NOT RUN |
| Dashboard reconciliation | PASS for the pure cutoff helper; card math unchanged; live compare NOT RUN |
| Local/cloud reconciliation | BLOCKED — cloud IDs return `data_unavailable`; live parity NOT RUN |
| Production rollout | BLOCKED |
| Phase 43M development | BLOCKED until 43L financial gates and this phase's not-run evidence are accepted |
