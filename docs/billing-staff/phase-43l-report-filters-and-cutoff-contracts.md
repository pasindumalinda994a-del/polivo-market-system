# Phase 43L — Report filters and cutoff contracts

**Date:** 2026-12-04

## Filter contract

Activity-range reports, including the six new IDs, still require `fromBusinessDate` and `toBusinessDate` through `reportQuerySchema`. `outstanding` still requires `asOfBusinessDate` and a farmer or buyer id. Unsupported filters are rejected by `assertFiltersAllowed`.

| Report | Supported filters |
|---|---|
| `return_register`, `returned_stock`, `resale` | dates, farmer, buyer, vegetable, sort |
| `refund_credit` | dates, buyer, sort |
| `disposal` | dates, vegetable, sort |
| `income_expense` | dates, sort |

Apply is the only action that commits the draft into the request. The cutoff shown is the response `snapshot.recordingCutoffAt` from the service that ran the query. Layout Q does not invent a second cutoff.

## Empty versus blocked versus failed

| Condition | `emptyReason` / status | Meaning |
|---|---|---|
| Query throws | error on the popup | Not an empty report |
| Committed set has no rows and no blocking limitation | `no_activity` / empty | Real empty committed set |
| Posting, cost, or rent limitation is present | incomplete | Empty or partial rows are not a complete financial result |
| Cloud Phase 43L ID | `data_unavailable` / unavailable | Local source was not queried in the cloud |
| Draft differs from the applied set | stale | Print and Export stay off |

## Cutoff comparison

`compareDashboardReportCutoff` returns a numeric match only when stall, party, definition, and cutoff are the same. A later dashboard cutoff against an older report sets `amountsMatch` to null and `repair` to false. Both figures can be correct. This phase adds no repair command and does not change `GET /billing-staff/dashboard` card math.
