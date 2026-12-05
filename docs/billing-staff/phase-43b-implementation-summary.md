# Phase 43B implementation summary

**Date:** 2026-12-02  
**Status:** In progress. Not accepted.  
**Guide:** `docs/implementation/43B-dashboard-popup-shell-keyboard-and-role-boundary.md`

Phase 43B adds a read-only Billing Staff dashboard, one popup shell, and a workspace-only F4–F10 keyboard layer. Phase 43A stays unaccepted. Phase 43C started after this summary; see the progress tracker. No capability, schema, or financial-write change was made in Phase 43B.

## Rollout

`isBillingStaffWorkspaceEnabled()` still returns true only when its override argument is true. The desktop main process passes that override when `POLIVO_BILLING_STAFF_WORKSPACE` is exactly `1`. Any other value, including an unset variable, calls the helper with no argument. The renderer receives the boolean on the connection status and does not read the environment.

The workspace mounts only when the operator is signed in, the flag is on, `accessRole` is `billing_staff`, and the session is not the local owner. Owner and cashier stay on the existing `App.tsx` shell, including `billing-shortcuts.ts`.

`accessRole` is resolved from the applied access snapshot by `local_staff.cloud_membership_id`. A local owner with no snapshot membership resolves as `owner`. An unresolved non-owner stays `null`, and the existing shell remains. This is not a new capability and not a migration.

## Read model

`GET /billing-staff/dashboard` is stall-scoped to the bound stall. It uses the existing bill-read gate (`bills.create`, `bills.edit_draft`, or `bills.finalize`). It does not grant `reports.view_financial`, `sync.view`, `monitoring.view`, or any payment capability. The query schema is strict, so a `stallId` parameter is rejected.

Amounts come from `computeTraderBillSettlement` and `computeFarmerBillSettlement` inside one transaction. The renderer formats money; it does not compute balances. A partial bill keeps one id on the paid card and the remaining card. Drafts have no bill number and are excluded from posted totals. Unissued sale lines stay unbilled. An unallocated farmer advance is not treated as a bill payment. Package rent is not stored, so recent rows report `rentSupported: false` and the cell shows Unavailable.

The working date is the UTC calendar date of the service `observedAt`. Each card uses the existing list limit: default 20, maximum 100.

## Desktop

The workspace lives under `apps/desktop/src/renderer/src/billing-staff/` and uses the existing UI package. One dialog stays in front of the mounted dashboard. F10, F9, and Returns open an unavailable shell and do not call the existing billing panel. F8–F4 mount the existing history, farmers, buyers, catalog, or print panel only when the session already has the capability. Reports stay forbidden for the default Billing Staff profile.

Local billing status comes from the desktop connection state and unauthenticated `GET /ready`. Cloud status stays unknown when the session lacks `sync.view`. The workspace does not call `/sync/status`.

## Not in this phase

Live LAN, host-loss, recovery, multi-terminal refresh, and dashboard performance runs were not executed. See [phase-43b-test-results.md](./phase-43b-test-results.md). No commit was created.
