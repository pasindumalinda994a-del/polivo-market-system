# Phase 43F implementation summary

**Date:** 2026-12-03  
**Status:** In progress. Not accepted.  
**Guide:** `docs/implementation/43F-buyer-finalization-and-posted-bill-view.md`

Phase 43F wires Billing Staff Layout B Finish / Finish+Print and the read-only posted Buyer Bill view onto the existing Phase 22 sale finalization path and Phase 29 print stack. No new capability, no new migration, and no second finalization engine.

## Behaviour

- Finish saves unsaved draft changes when needed, runs authoritative `previewDraft`, shows an in-popup confirmation (Received Now = Rs.0), then calls `finalizeDraft` with the existing idempotency key and finalize-recovery store.
- Finish + Print uses the same finalization path, then prints the committed `buyer_bill` document. Print failure does not reverse the sale.
- Posted Layout B loads `getTraderBill` from dashboard `billId` (or after a successful finalize). Lines and settlement status are read-only. Receive Payment / Correction / Return stay disabled stubs for later phases.
- Dashboard refresh uses the existing `onDraftMutated` callback after local commit.
- Temporary-party finalization stays blocked in the UI. Decisions 02/03 stay unresolved: packaging rent and nearest-rupee remain preview-only; posting uses ADR 0003 trader-pays totals.
- Feature flag stays default-off. Cashier `BillingPanel` and `billing-shortcuts.ts` were not changed.

## Key files

- `apps/desktop/src/renderer/src/billing-staff/BuyerBillPopup.tsx`
- `apps/desktop/src/renderer/src/billing-staff/buyer-bill-finalize.ts`
- `apps/desktop/src/renderer/src/App.tsx` (`canFinalize`, `canPrint`, remount key)
- Reused: `sale-commands` finalize, `polivoSalesBilling`, `PrintActions`, `finalize-failure`

## Checks

Desktop unit tests for finalize helpers, popup-controller, draft helpers, keyboard, and workspace: 22/22. Desktop typecheck passed. Electron Finish walkthrough, LAN concurrency, physical print, backup restore, and full Phase 42/43 suites were not run.
