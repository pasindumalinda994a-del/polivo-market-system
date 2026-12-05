# Phase 43G implementation summary

**Date:** 2026-12-04  
**Status:** In progress. Not accepted.  
**Guide:** `docs/implementation/43G-farmer-bill-preparation-issuance-and-source-validation.md`

Phase 43G wires Billing Staff Layout F (Farmer Bill popup) onto the existing Phase 24 farmer-bill preview/issue path and Phase 29 print stack. No new capability, no new migration, and no second issuance engine.

## Behaviour

- F9 / dashboard farmer cards open Layout F inside the Phase 43B popup shell. The Main Dashboard stays mounted behind the dialog.
- Preparation mode loads eligible unbilled source lines via `GET /farmer-sales`, supports working-date / all / custom source-date filters, select/deselect (U12), vegetable summary, and entitlement totals from stored sale-line snapshots.
- Issue Bill runs authoritative `preview`, shows an in-popup review (no F number yet), then `issue` with the existing idempotency key and farmer-bill issue-recovery store.
- Issued mode is read-only. Settlement labels use `paymentStatus`. Advances stay Rs.0 display until 43H. Payment controls stay deferred stubs.
- First print requires the farmer verification checkbox. Print uses existing `PrintActions` for `farmer_bill`. Print failure does not reverse issuance.
- Temporary and inactive farmers are blocked from issuance in the UI. Decisions 02/03 stay unresolved and do not change Phase 24 snapshot posting.
- Feature flag stays default-off. Cashier `FarmerBillingPanel` and `billing-shortcuts.ts` were not changed.

## Key files

- `apps/desktop/src/renderer/src/billing-staff/FarmerBillPopup.tsx`
- `apps/desktop/src/renderer/src/billing-staff/farmer-bill-issue.ts`
- `apps/desktop/src/renderer/src/billing-staff/popup-controller.ts` (`farmer_bill` destination)
- `apps/desktop/src/renderer/src/App.tsx` (`farmer_bill` panel mount)
- Reused: Phase 24 `farmer-bill-commands`, `polivoFarmerBilling`, issue recovery, Phase 29 `PrintActions`

## Checks

Desktop unit tests for farmer-bill-issue helpers, popup-controller, buyer-bill-finalize, and workspace: 28/28. Desktop typecheck passed. Electron G01–G28, LAN, physical print, backup restore, and full Phase 42/43 suites were not run.
