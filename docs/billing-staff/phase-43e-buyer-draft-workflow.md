# Phase 43E buyer draft workflow

## Create (U02)

1. Enable the Billing Staff workspace (`POLIVO_BILLING_STAFF_WORKSPACE=1`).
2. Press F10 or **F10 New bill**.
3. Select a permanent buyer (inline registration allowed via `parties.register_edit`).
4. Enter farmer, vegetable, package, gross, price, quantity, rent.
5. Add line — draft is created/updated on the host.
6. Save Draft or F10 to save and close. Dashboard unpaid/draft cards refresh.

## Edit (U04)

1. Open a draft card (stable `draftId`) or recent-line context that opens Layout B.
2. Select a line and Edit (or double-click).
3. Change fields and Update line — same `lineId` is preserved on save.
4. Close and reopen; values load from `GET /sales/drafts/:id`.

## Remove / discard (U05) and draft return (U22)

- **Delete line** removes only the selected line via draft replace.
- **Discard draft** requires confirmation, then abandon. Cancel keeps the draft.
- Pre-finalization “return” is draft edit/remove only — no return, refund, or ledger event.

## Out of scope here

Finalize, T-number allocation, print official bill, payment posting, Bill-to-Bill allocation (footer foundation only).
