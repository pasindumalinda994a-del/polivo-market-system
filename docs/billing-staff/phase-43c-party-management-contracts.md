# Phase 43C party-management contracts

**Date:** 2026-12-02  
**Status:** In progress. Not accepted.

Buyer and farmer management reuse the Phase 17 and Phase 18 services. The capability remains `parties.register_edit`. No new capability was added. Status is still only active or inactive. There is no pending-approval state and no hard delete.

## Reads

`GET /farmers` and `GET /buyers` default to `classification=permanent`. The optional query accepts `permanent`, `temporary`, or `all`. Cashier search and the legacy panels omit the parameter, so they keep the permanent list.

`GET /farmers/identity-suggestions` and `GET /buyers/identity-suggestions` require at least two characters and return at most 20 rows. Each row carries `registrationClassification`, so the selector can label Registered and Temporary separately.

`GET /farmers/identity-resolve` and `GET /buyers/identity-resolve` return one normalized match or 404. They do not insert a row.

## Writes

`POST /farmers` and `POST /buyers` reject a code whose only trailing character is a dot (`TEMPORARY_SHORT_CODE`). They also reject a code whose normalized key is already reserved, including by an inactive row.

`PATCH /farmers/:id` and `PATCH /buyers/:id` still edit name, contact, and locality. The short code is read-only after create in the new popup. Master edits do not rewrite `trader_short_code`, `farmer_short_code`, or the display-name snapshots on historical bills.

`PATCH /farmers/:id/status` and `PATCH /buyers/:id/status` accept an optional `reason` of 1–200 characters. When present, `writeAuditAndOutbox` stores it on `audit_events.reason`. The Billing Staff popup requires a reason before it sends the request. The legacy panels can omit it.

## Desktop

The Billing Staff F6 and F7 dialog content is `PartyDetailsPopup`. The legacy sidebar panels stay mounted on the existing shell. Success and field errors stay in the popup. List refresh ignores a stale response.

The Statement button is shown only when the session already has `accounts.view` and a party is selected. It does not render balance figures in this popup.
