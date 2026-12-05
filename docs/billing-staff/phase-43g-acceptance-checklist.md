# Phase 43G acceptance checklist

**Date:** 2026-12-04  
**Status:** Not accepted.

## Implemented locally

- [x] F9 / dashboard open Layout F inside Phase 43B popup shell
- [x] Farmer selection with temporary/inactive issuance gates
- [x] Source-date filtering and eligible unbilled line table
- [x] Select / deselect / remove selection (U12) without altering source sales
- [x] Vegetable summary and farmer financial summary from snapshots
- [x] Authoritative preview + Confirm Issue using Phase 24 issue service
- [x] Official F number only after successful issue
- [x] Idempotent issue recovery + unknown-outcome resolve path
- [x] Read-only issued view with settlement label and deferred payment stubs
- [x] First-print verification checkbox before PrintActions
- [x] Dashboard refresh callback after issue
- [x] No new capability grants; no new migration
- [x] Feature flag remains default-off
- [x] Cashier `FarmerBillingPanel` / `billing-shortcuts.ts` unchanged
- [x] Desktop unit helpers + popup-controller tests + typecheck

## Still required for acceptance

- [ ] Electron G01–G18, G20–G28 walkthroughs
- [ ] Physical printer G12/G13
- [ ] LAN concurrency G08/G21
- [ ] Backup/restore G24
- [ ] Sync/report reconciliation G23
- [ ] Full `pnpm test:phase42` / `pnpm test:phase43`
- [ ] Owner resolution of Decisions 01–03 where they affect future grants/math (not blocking Phase 24 snapshot issuance)
- [ ] Temporary-farmer financial issuance path (G19 remains BLOCKED)

## Explicit non-goals (deferred)

- Farmer payment posting, advances, Bill-to-Bill, cheque handover → Phase 43H
- Enhanced reprint → Phase 43I
- Returns → Phase 43J/K

Do not declare Phase 43G accepted while required safety or live checks remain NOT RUN / BLOCKED.
