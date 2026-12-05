# Phase 43E implementation summary

**Date:** 2026-12-03  
**Status:** In progress. Not accepted. Draft-only.  
**Guide:** `docs/implementation/43E-buyer-draft-and-keyboard-first-bill-entry.md`

Phase 43E adds the Billing Staff Buyer Bill popup (Layout B) for keyboard-first draft create, edit, save, reopen, line remove, and whole-draft discard. It reuses Phase 22 `/sales/drafts` and `polivoSalesBilling`. No new capability, no new migration, and no finalize path in the popup. Temporary-party draft linkage stays blocked. Package-rule rent and nearest-rupee totals remain non-authoritative previews (Decisions 02/03). The Billing Staff flag stays default-off. Cashier `BillingPanel` and cashier shortcuts were not changed.

## Popup shell

F10 opens popup type `buyer_bill` inside the Phase 43B dialog. `destinationMode` now allows `buyer_bill` when the session has `bills.create` or `bills.edit_draft`. `App.tsx` mounts `BuyerBillPopup` with dashboard context (`draftId`, `workingDate`, `partyId`). The dashboard stays mounted behind the dialog.

## Draft lifecycle

- New F10 open does not create a durable draft until a permanent buyer is confirmed.
- Create uses `POST /sales/drafts` with idempotency.
- Line add/edit/remove uses full `PUT /sales/drafts/:id` replace with `expectedRevision`.
- Discard uses `POST /sales/drafts/:id/abandon` after confirmation.
- F10 on an active Buyer Bill validates, saves, and closes; save failure keeps the popup open.
- Incomplete line entry is guarded and is not auto-accepted on close.
- Stale revision surfaces a conflict message and an authoritative reload action.

## Calculation

Live line preview uses Phase 43D `calculatePackageRulePreview` (rent included for display only). Durable lines store Phase 22 weight rows plus `packagingWeightHundredths` from the package deduction. ADR 0003 `previewDraft` remains available for trader-pays review. Finish / Finish+Print / payment actions are disabled.

## Checks

Desktop unit tests: popup-controller, buyer-bill-draft, buyer-bill-keyboard, BillingStaffWorkspace (15 tests). Desktop typecheck passed. Electron F10 click-through, LAN handoff, live offline, backup restore, and full Phase 42/43 suites were not run.
