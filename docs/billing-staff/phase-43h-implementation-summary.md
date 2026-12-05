# Phase 43H implementation summary

**Date:** 2026-12-04  
**Status:** In progress. Not accepted.  
**Guide:** `docs/implementation/43H-buyer-and-farmer-bill-to-bill-receipts-payments-and-advances.md`

Phase 43H wires Billing Staff Layout A (Bill-to-Bill allocation) into Layout B and Layout F on the existing Phase 26–29 payment, allocation, cheque, statement, and print stack. No new capability grants. No new migration. No second payment or ledger engine.

## Behaviour

- Layout A (`BillToBillAllocation`) supports buyer receipt, buyer credit apply, farmer payout, farmer advance, advance apply, and farmer cheque handover.
- Explicit bill selection only. Unchecked obligations stay unchanged. Billing Staff confirm path never uses `proposeOldestFirst`.
- Authoritative preview via `POST /payments/preview` or allocate preview; commit uses existing idempotent `polivoPayments` recovery.
- Overpayment (Decision 07 unresolved): **Return now** posts allocated amount only; **Retain credit** posts entered amount with unapplied remainder. No new refund command.
- Temporary-party settlement stays blocked. Fully paid bills reject further bill-specific allocation (advance-only payout remains available for farmers).
- Decision 01 unresolved: posting buttons require session `payments.receive_trader` / `payments.pay_farmer` / `payments.record_cheque`. Billing Staff defaults still omit these; owner/cashier with caps can exercise paths.
- Feature flag stays default-off. Cashier `PaymentsPanel` and `billing-shortcuts.ts` were not changed.
- Dashboard refresh uses existing `onDraftMutated` → workspace refresh after local commit. Print uses Phase 29 `payment_receipt` / bill print; print retry does not re-post.

## Key files

- `apps/desktop/src/renderer/src/billing-staff/BillToBillAllocation.tsx`
- `apps/desktop/src/renderer/src/billing-staff/bill-to-bill-settlement.ts`
- `apps/desktop/src/renderer/src/billing-staff/BuyerBillPopup.tsx`
- `apps/desktop/src/renderer/src/billing-staff/FarmerBillPopup.tsx`
- `apps/desktop/src/renderer/src/App.tsx` (capability props)
- Reused: `payment-commands`, `polivoPayments`, `ObligationAllocationTable`, `payment-commit`, Phase 29 `PrintActions`

## Checks

Desktop unit tests for settlement helpers + prior billing-staff helpers: 35/35 in focused run including new settlement tests. Desktop typecheck passed. Electron H01–H44, LAN concurrency, physical print, sync, backup restore, and full `pnpm test:phase42` / `pnpm test:phase43` were not run.
