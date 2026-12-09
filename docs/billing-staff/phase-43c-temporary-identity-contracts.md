# Phase 43C temporary-identity contracts

**Date:** 2026-12-02  
**Status:** In progress. Not accepted.

Temporary identity is a classification on the existing `farmers` and `traders` rows. There is no second party table and no row that pretends to be a normal registered party.

## Create

`POST /farmers/temporary` and `POST /buyers/temporary` require `parties.register_edit` and the existing idempotency key. The command types are `farmer.temporary_create` and `buyer.temporary_create`, version 1. A successful insert still emits `polivo.farmer.created` or `polivo.buyer.created` version 1, and the audit action `farmer.created` or `buyer.created`. Reuse of an existing temporary row returns that row and does not write a second audit event.

The displayed code keeps one trailing dot. The initial display name is the typed name when the inline panel has one, otherwise the displayed code. The row stays active and is excluded from the default master list.

A code that does not end in exactly one trailing dot is rejected. A normalized key already held by a permanent row returns 409.

## Selector

`PartyIdentitySelector` is mounted only inside the Buyer Details and Farmer Details popup.

- Two characters open suggestions. Arrow keys move the highlight. Enter, or Tab while the list is open, commits the highlighted row.
- An unknown code without a trailing dot pushes the `inline` layer and does not insert a row.
- Enter in that panel calls the permanent create API.
- Esc on that layer closes it and calls temporary create. It does not create a permanent row.
- A code that already ends in `.` skips the panel and resolves or creates the temporary identity.
- Esc on the suggestion list only closes the list.
- Esc with no extra layer still closes the popup.
- A repeated create for the same normalized code returns the existing temporary row.

## Billing

A temporary id may be linked to a non-posting sale draft. It is rejected with `TEMPORARY_PARTY` before sale finalization, sale correction, payment, farmer-bill preview, farmer-bill issue, or opening-balance write. Statement reads may still resolve the id. End-to-end temporary posting is not part of this phase.

## Promotion

Promotion is not implemented. The later same-row policy is:

- keep the same id
- keep the same reservation key
- flip `registration_classification` to `permanent`
- drop the trailing dot from the displayed short code
- keep the existing approval rule, which today is immediate active/inactive and not a pending state

There is no merge endpoint.
