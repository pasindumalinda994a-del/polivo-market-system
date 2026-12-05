# Phase 43B test results

**Date:** 2026-12-02  
**Status:** Local checks recorded. Live checks not run. This is not phase acceptance.

## Commands that passed

`pnpm exec vitest run --project domain --project desktop --project stall-service --project integration billing-staff billing-shortcuts staff-activation permissions`

12 files, 36 tests, all passed:

- Domain classification: fully paid stays on the paid card; a partial bill uses one id for 8,000,000 settled and 2,000,000 remaining; unpaid stays off those cards; drafts do not contribute to posted totals.
- Domain rollout and permissions: the flag is default off; Billing Staff defaults still omit payment, report, and sync capabilities.
- Stall-service role resolution: snapshot `billing_staff` resolves; a missing membership stays null; a local owner without a snapshot resolves as `owner`.
- Desktop gate: flag on mounts for `billing_staff` or `owner` (including local owner). Flag off, cashier, and a null role do not mount. Header shows Owner vs Billing Staff.
- Desktop shortcuts: F4–F10 and Esc match once, ignore Ctrl and key repeat, and detach.
- Popup controller: one shell, F10 toggles the buyer shell, a second function key is ignored, Esc closes one layer, unsaved input blocks the primary close, reports stay forbidden.
- Status and copy: host readiness maps to Available, Connecting, Host unavailable, Recovery restricted, and Authorization required. Missing `sync.view` stays Unknown. A failed load is not an empty list.
- Workspace render: the partial bill number appears on both cards, the recent row keeps sale and line ids, the Rent cell is Unavailable, a failed fetch does not show "No matching bills found", and F10/F8 stay one shell and unregister on unmount.
- Existing `billing-shortcuts.test.ts`: 4 passed, file unchanged.
- Integration: a Billing Staff capability set can read the fixture (buyer 10,000,000 / 8,000,000 / 2,000,000; farmer 20,000,000 / 5,000,000 / 15,000,000; fully paid; two drafts with the same short code; unpaid bill; unissued line; unallocated advance not on the farmer paid card). A stall-2 bill is absent. `?stallId=stall-2` returns 400. A cashier returns 403. Sales, payments, allocations, ledger rows, outbox rows, bill rows, and sequence totals are unchanged by the reads.

Typecheck passed after rebuilding `@polivo/domain`, `@polivo/contracts`, and `@polivo/db-local`:

- `pnpm --filter @polivo/stall-service typecheck`
- `pnpm --filter @polivo/desktop typecheck`
- `pnpm --filter @polivo/domain typecheck`

`pnpm exec vitest run --project contracts connection.test.ts` passed 3/3, including the session fields `accessRole` and `billingStaffWorkspaceEnabled`.

## Page size

Dashboard cards use the existing list limit: default 20, maximum 100 (`PAGINATION_DEFAULT_LIMIT` / `PAGINATION_MAX_LIMIT`). That is the bound against the Phase 43 list convention. No new unbounded query was added.

## Not run

These were not executed. No timing, LAN, or host-loss threshold is claimed.

- **B01** live dashboard search on a signed-in desktop.
- **B04** offline internet, host disconnect, restore, and recovery restriction on a live terminal.
- **B10** two-terminal refresh.
- **B14** dashboard load, search, popup, and refresh against the Phase 43 dataset. No measurement was recorded.
- **Electron click-through.** `pnpm dev:desktop` is not a browser page. The workspace stays off unless the main process is restarted with `POLIVO_BILLING_STAFF_WORKSPACE=1` and the signed-in role is `billing_staff` or `owner`. That manual pass was not done (owner retest listed in `docs/context/current-issues.md`).
- Browser verification of the Electron renderer was not possible with the available page tools.

### Owner gate parity (2026-12-02)

Desktop unit tests updated: owner mounts with the flag on; cashier does not; header shows `Owner` for an owner session. Desktop typecheck re-run after the gate change. Live owner click-through still pending.

Preview: set `POLIVO_BILLING_STAFF_WORKSPACE=1` for the Electron main process and restart the desktop. Unset it to return to the default-off shell (owner StaffAdmin / Sync / Backup return). The variable does not change financial records.
