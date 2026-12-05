# Phase 43G farmer bill workflow

**Date:** 2026-12-04  
**Status:** Implemented locally. Not accepted.  
**Flows:** U11 prepare and issue; U12 remove selection before issue.

## Opening

| Entry | Behaviour |
| --- | --- |
| F9 | Opens Layout F preparation with dashboard `workingDate` as default source filter |
| Dashboard farmer card | Opens preparation with `partyId` / `saleLineId` / `billId` context |
| Issued card with `billId` | Opens read-only issued mode via `GET /farmer-bills/:id` |

One primary popup only. Esc closes the deepest layer first.

## Preparation (U11)

1. Select a farmer (Phase 43C `PartyIdentitySelector` when `parties.register_edit` is present; otherwise farmer search combobox).
2. Load unbilled eligible lines with optional source-date filter (`working_date` default, `all`, or custom).
3. Toggle individual lines or Select all unbilled. Remove Selection clears the set without changing source sales (U12).
4. Vegetable summary and financial summary update from selected stored snapshots.
5. Issue Bill → authoritative preview → in-popup Confirm Issue.
6. Successful issue allocates `F-######`, links source lines, refreshes the dashboard via `onDraftMutated`, and switches to issued mode.

## Issued mode

- Lines, commission, T references, and entitlement totals are read-only.
- Settlement status comes from existing `paymentStatus`.
- Applied advances display as Rs.0 until Phase 43H wires authoritative advance reads.
- Payment / method / post-payment balance fields remain deferred stubs.

## Boundaries

- No automatic payment on issue or print.
- Temporary farmer issuance blocked.
- Inactive farmer issuance blocked.
- Cashier full-page farmer bills remain available outside the Billing Staff flag.
