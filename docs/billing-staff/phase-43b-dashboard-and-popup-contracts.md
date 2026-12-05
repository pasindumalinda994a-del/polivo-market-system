# Phase 43B dashboard and popup contracts

**Date:** 2026-12-02

## Session

`GET /local-auth/session` includes `accessRole`: `owner`, `billing_staff`, `cashier`, or `null`. Desktop connection status also includes `billingStaffWorkspaceEnabled`.

The workspace mounts only when all of these are true:

- the operator is signed in
- `billingStaffWorkspaceEnabled` is true
- `accessRole` is `billing_staff`
- `isLocalOwner` is false

## Dashboard read

`GET /billing-staff/dashboard`

Authorization: an existing bill capability (`bills.create`, `bills.edit_draft`, or `bills.finalize`). Cashier default capabilities do not include these, so a cashier is rejected.

Query fields, all optional except the bounded `limit`:

- `limit` — default 20, maximum 100
- `buyerReceivedSearch`, `buyerRemainingSearch`, `buyerOpenSearch`
- `farmerPaidSearch`, `farmerRemainingSearch`, `farmerOpenSearch`
- matching `*Cursor` fields and `recentCursor` — non-negative integer offsets

Search is case-insensitive on short code, finalized bill number, and draft id when that id is the stored reference. One card's search does not change another card's rows. An unknown query key, including `stallId`, fails validation. The route always uses the bound stall.

Response:

- `stallId`, `observedAt`, `workingDate` (`observedAt` sliced to `YYYY-MM-DD`)
- `distinctBuyerBillCount` and `distinctFarmerBillCount` — finalized active buyer bills and finalized farmer bills, not the sum of card rows
- `buyerReceived`, `buyerRemaining`, `buyerOpen`
- `farmerPaid`, `farmerRemaining`, `farmerOpen`
- `recentLines`

Paid rows carry `billId`, party, bill number, `fully_paid` or `partially_paid`, and settled minor units. Remaining rows use the same `billId` and `partially_paid`. Open rows are `draft`, `unpaid_bill`, or `unissued_entitlement`. Drafts have a null bill number and a null amount. Unissued rows have a null bill number. Recent lines include sale id, sale line id, and `rentSupported: false`.

A read does not insert sales, payments, allocations, ledger rows, document numbers, or outbox events.

## Header status

Local billing uses the connection state plus `GET /ready`:

| Condition | Label |
| --- | --- |
| `ready` and reason `READY` while signed in | Available |
| Signed in and readiness not yet loaded | Connecting |
| Unreachable host, readiness failure, or `DATABASE_UNAVAILABLE` | Host unavailable |
| `RECOVERY_MAINTENANCE` | Recovery restricted |
| Not signed in | Authorization required |

Cloud sync is a separate indicator. Without `sync.view` it stays Unknown. A host failure does not rewrite that restricted state into "local billing is down," and an offline internet path is not queried.

Refresh runs about every 10 seconds while the workspace is mounted, plus a short delay after search edits. A newer request generation ignores an older response. Search text stays in dashboard state.

## Popup

One primary popup. Context holds type, mode, invoking control id, party id, bill id, draft id, sale id, sale line id, and working date.

Lifecycle: `closed` → `opening` → `loading` → `ready` → `closing`, plus `unavailable`, `forbidden`, `error`, and `stale`.

Close with the button, Esc, or F10 when the buyer-bill shell is the active popup. Esc closes the deepest layer. Unsaved primary input blocks that close. This phase does not collect a new financial form, so the workspace passes `unsaved: false`. Embedded history, party, catalog, and print panels can still unmount their own unsaved edits when the dialog closes.

F10, F9, and Returns are unavailable shells. They do not submit, save a draft, or mount `BillingPanel`. F8–F4 mount the existing panel only when the session already has the matching capability. Reports require `reports.view_financial`, which the Billing Staff default profile does not have, so the control explains the restriction.

Shared copy covers loading, empty, no match, ready, forbidden, maintenance, host unavailable, cloud offline, stale, conflict, unknown outcome, print failed, success, and unimplemented. A failed fetch uses the error copy and is not shown as an empty list. Money and print outcomes in that copy are fixtures until a later phase posts or prints.
