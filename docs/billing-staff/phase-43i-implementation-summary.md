# Phase 43I implementation summary

**Date:** 2026-12-04  
**Status:** In progress. Not accepted.  
**Guide:** `docs/implementation/43I-history-correction-cancellation-reversal-and-printing.md`

Phase 43I wires Billing Staff Layout H (History & Documents), Layout C (Correction & Reversal), and Layout S (Print Settings) onto the existing Phase 25–29 history, correction, payment-reversal, statement, and print stack. No new capability grants. No new migration. No second ledger, statement, or print engine.

## Behaviour

- F8 opens Layout H (`HistoryDocumentsPopup`): search, date/type filters, bill + payment rows, original preview, linked activity, Statement via Phase 28, permission-aware Correct / Cancel Bill / Reverse Payment / Reprint. Return stays disabled (43J).
- Layout C (`CorrectionReversalPopup`) reuses `polivoBillCorrections` preview/commit/recovery and `polivoPayments` reverse recovery. Buyer correction is whole-bill; farmer correction is line-scoped via sale replacement. Actual-payer verification gates settled buyer-party changes. Stall-loss stays BLOCKED.
- Posted Layout B Correction opens Layout C when `bills.correct_finalized` is present. Issued Layout F Correction directs operators to the linked buyer-sale path.
- F4 opens Layout S (`PrintSettingsPopup`): printer, paper profile, stall identity, Save Preferences, nonfinancial Test Print.
- Party Details Statement opens `AccountStatementPanel` when `accounts.view` is present.
- Decision 01 unresolved: write buttons require session caps; billing-staff defaults omit correct/cancel/reverse. Flag stays default-off. Cashier panels unchanged.

## Key files

- `apps/desktop/src/renderer/src/billing-staff/HistoryDocumentsPopup.tsx`
- `apps/desktop/src/renderer/src/billing-staff/history-documents.ts`
- `apps/desktop/src/renderer/src/billing-staff/CorrectionReversalPopup.tsx`
- `apps/desktop/src/renderer/src/billing-staff/correction-reversal.ts`
- `apps/desktop/src/renderer/src/billing-staff/PrintSettingsPopup.tsx`
- `BuyerBillPopup.tsx`, `FarmerBillPopup.tsx`, `PartyDetailsPopup.tsx`, `App.tsx`
- Reused: Phase 25–29 services, `PrintActions`, `AccountStatementPanel`, `payment-commit`

## Checks

Desktop unit tests for history/correction helpers + prior billing-staff suite: 65/65 in focused `billing-staff` run (including 10 new). Desktop typecheck passed. Electron I01–I54, LAN, physical print, sync, backup restore, and full `pnpm test:phase42` / `pnpm test:phase43` were not run.
