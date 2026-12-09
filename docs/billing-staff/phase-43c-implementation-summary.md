# Phase 43C implementation summary

**Date:** 2026-12-02  
**Status:** In progress. Not accepted.  
**Guide:** `docs/implementation/43C-buyer-farmer-details-and-temporary-identity.md`

Phase 43C adds Buyer Details and Farmer Details inside the Phase 43B popup, and a temporary-identity foundation on the existing party tables. Phase 43A and Phase 43B stay unaccepted. Phase 43D, cashier screens, cashier shortcuts, capability grants, and financial calculations were not changed. The Billing Staff flag stays default-off.

## Identity

Local migration `023_party_identity_classification.sql` adds `registration_classification` and a stored `normalized_code` on `farmers` and `traders`. Existing rows stay permanent. Displayed `short_code` is not rewritten. The reservation key is the trimmed code in uppercase, with one trailing dot removed. `KA` and `KA.` cannot both exist for the same stall and party type. Buyer and farmer namespaces stay separate. Inactive rows keep the reservation.

`parsePartyShortCode` in `@polivo/domain` is the only parser. Permanent create rejects a temporary-form code. Temporary create is `POST /farmers/temporary` and `POST /buyers/temporary`, still gated by `parties.register_edit`. The same code returns the existing temporary row. A unique conflict re-reads the winner. Default lists return permanent rows only.

Promotion is not implemented. The later policy is a same-row change: the same id and reservation key stay, classification becomes permanent, the displayed code drops the trailing dot, and the existing approval rule still applies. There is no merge endpoint.

## Financial boundary

Temporary rows satisfy today's foreign keys. Non-posting sale drafts may reference temporary ids; sale finalization, sale corrections, payments, farmer-bill preview and issue, and opening-balance writes still return `TEMPORARY_PARTY`. Statement reads may still resolve the id. No posted sale, payment, entitlement, or opening balance is created by identity work. Temporary posting stays pending beyond Phase 43E draft linkage.

## Desktop

F6 and F7 in the Billing Staff dialog mount `PartyDetailsPopup`. The legacy sidebar `FarmersPanel` and `BuyersPanel`, and the cashier billing combobox, are unchanged. The popup searches permanent parties, edits contact fields, and deactivates only after a reason. That reason is stored on `audit_events.reason`. The reason stays optional on the API so the legacy panels keep working. Inactive rows are view-only. The Statement control appears only when `accounts.view` is already granted and does not show balances.

`PartyIdentitySelector` sits in the same popup and is not mounted on the cashier bill. Two characters open suggestions. Enter or Tab on a highlighted row commits it. An unknown code without a trailing dot opens inline registration. Enter there calls the permanent create. Esc on that layer prepares the temporary identity. A code that already ends in one dot skips the panel. Esc on suggestions only closes the list.

## Sync

Snapshot events stay `polivo.farmer.*` and `polivo.buyer.*` version 1. New writes include `registrationClassification` and `normalizedCode`. Older queued payloads still parse because those fields default or stay optional. Cloud migration `20261202190000_party_identity_classification.sql` adds the same columns and records them after the existing apply call. It does not add an event type. Live push to polivo-dev was not run.

## Not in this phase

Promotion, live LAN, live cloud push, backup restore, Electron F6/F7 click-through, and end-to-end temporary billing were not run. See [phase-43c-test-results.md](./phase-43c-test-results.md). No commit was created.
