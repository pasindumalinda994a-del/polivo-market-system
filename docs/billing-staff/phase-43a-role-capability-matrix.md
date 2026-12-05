# Phase 43A role and capability matrix

**Date:** 2026-12-02  
**Sources:** `packages/domain/src/permissions.ts`, `packages/db-cloud/src/types.ts`, `apps/desktop/src/preload/index.ts`, `apps/desktop/src/renderer/src/App.tsx`, `docs/decisions/0009-tenant-onboarding-and-roles.md`, `docs/security/access-control-matrix.md`, design decision 07 in the 2026-11-30 design HTML.

Grants below are the **recommended starting profiles**. They are not auto-applied production policy. Local enforcement uses the signed capability snapshot. A local owner receives the full `PERMISSION_CAPABILITIES` catalog through `effectiveLocalCapabilities`. Cloud owners store an empty capability list by design (ADR 0009). Hiding a desktop control is not authorization. Stall-service checks the capability on the mutation path.

No grant was added or removed in Phase 43A.

## How Billing Staff and Cashier are distinguished

They are already different roles.

| Layer                           | Billing Staff                                                                                        | Cashier                                                                                            |
| ------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Cloud membership `access_role`  | `billing_staff`                                                                                      | `cashier`                                                                                          |
| Desktop activation `accessRole` | `billing_staff`                                                                                      | `cashier`                                                                                          |
| Recommended local capabilities  | Draft, finalize, parties, catalog, commission, opening prepare, print and reprint, arrival inventory | Receive trader payments, pay farmers, record cheques, view financial reports, view accounts, print |
| Desktop shell                   | Same left-rail views as cashier                                                                      | Same left-rail views as billing staff                                                              |

There is no separate Cashier shell and no separate Billing Staff shell. `App.tsx` does not branch navigation on `accessRole`. Action buttons consult the session capability list. The service rejects a missing capability with `Missing capability: …`.

A rename of Cashier to Billing Staff is not required and was not done.

`stall_admin` and `market_admin` are **not** roles in `MembershipAccessRole`. The cloud roles are `owner | billing_staff | cashier`. Platform administration is a separate `platform_administrators` row (ADR 0024), not a stall financial role.

## Recommended profile compared with design decision 07

Design decision 07 says Billing Staff may view sales, balance, and profit reports; print; export; reprint; correct and cancel finalized bills; process returns and refunds; reverse payments; and record expenses. The current recommended billing-staff profile does **not** include those payment, report, export, correction, or expense capabilities. Returns, refunds, and expenses have no capability yet because the operations do not exist.

| Design 07 action                                         | Capability that enforces it today                                                 | In billing-staff defaults | In cashier defaults | Local owner |
| -------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------- | ------------------- | ----------- |
| Create and edit buyer drafts                             | `bills.create`, `bills.edit_draft`                                                | Yes                       | No                  | Yes         |
| Finalize a buyer bill                                    | `bills.finalize`                                                                  | Yes                       | No                  | Yes         |
| Change selling price on a bill                           | `bills.change_selling_price`                                                      | Yes                       | No                  | Yes         |
| Prepare and issue a farmer bill                          | `bills.finalize` (farmer issue route)                                             | Yes                       | No                  | Yes         |
| Register or edit buyers and farmers                      | `parties.register_edit`                                                           | Yes                       | No                  | Yes         |
| Manage vegetables and packages                           | `catalog.manage`                                                                  | Yes                       | No                  | Yes         |
| Manage commission                                        | `commission.manage`                                                               | Yes                       | No                  | Yes         |
| View accounts                                            | `accounts.view`                                                                   | Yes                       | Yes                 | Yes         |
| Prepare opening balances                                 | `accounts.opening_prepare`                                                        | Yes                       | No                  | Yes         |
| Post or correct openings                                 | `accounts.opening_post`, `accounts.opening_correct`                               | No                        | No                  | Yes         |
| Print                                                    | `documents.print`                                                                 | Yes                       | Yes                 | Yes         |
| Reprint                                                  | `documents.reprint`                                                               | Yes                       | No                  | Yes         |
| View financial reports                                   | `reports.view_financial`                                                          | No                        | Yes                 | Yes         |
| Export                                                   | `data.export`                                                                     | No                        | No                  | Yes         |
| Receive buyer payments                                   | `payments.receive_trader`                                                         | No                        | Yes                 | Yes         |
| Pay farmers                                              | `payments.pay_farmer`                                                             | No                        | Yes                 | Yes         |
| Record cheques                                           | `payments.record_cheque`                                                          | No                        | Yes                 | Yes         |
| Reverse a payment                                        | `payments.reverse`                                                                | No                        | No                  | Yes         |
| Correct a finalized sale                                 | `bills.correct_finalized`                                                         | No                        | No                  | Yes         |
| Cancel a finalized sale                                  | `bills.cancel_finalized`                                                          | No                        | No                  | Yes         |
| Returns, refunds, resale, disposal                       | No capability                                                                     | No                        | No                  | No          |
| Daily expenses                                           | No capability                                                                     | No                        | No                  | No          |
| Backup, recovery, sync admin, monitoring, support export | `backups.*`, `recovery.*`, `sync.*`, `monitoring.*`, `support.export_diagnostics` | No                        | No                  | Yes         |

This is Decision 01. Do not extend billing-staff grants, and do not remove cashier grants, until the owner accepts a profile. Correction approval is already stricter than the design: ADR 0016 blocks correction when a farmer bill includes the line or when a payment allocation exists, and the correction capabilities are owner-only in the recommended profiles.

## Security boundaries that stay

- Stall scope is on local rows (`stall_id`) and on cloud RLS membership.
- Local staff sign-in is separate from Clerk. Device enrollment and session validation stay in front of financial routes.
- Offline access follows ADR 0011 and ADR 0013 (fail closed; approved durations).
- Revoked devices are rejected at cloud apply and recovery boundaries.
- Recovery and maintenance use `GET /recovery/mutation-gate`. Billing must not bypass it.
- Platform administrators do not receive local financial sessions (ADR 0024).
- Cloud tenant administration stays server-side.

## Rollout boundary added in this phase

`isBillingStaffWorkspaceEnabled()` in `packages/domain/src/billing-staff-rollout.ts` returns false unless a test passes `true`. It is not read by the desktop shell or by any financial route. Existing screens, Ctrl shortcuts, and posted records stay available. Turning the helper off cannot delete a posted transaction because the helper does not touch storage. No new transaction type was added, so an older client has no new write to attempt.

Phase 43B is the first phase allowed to consult the helper before showing a new workspace. Unfinished money operations stay on the existing service or remain unavailable. They must not show a successful placeholder.
