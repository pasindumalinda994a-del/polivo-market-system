# Phase 43G source eligibility contracts

**Date:** 2026-12-04  
**Status:** Reused Phase 24 contracts. No schema change.

## Authoritative reads

| Operation | Contract | Notes |
| --- | --- | --- |
| List eligible lines | `GET /farmer-sales` / `listFarmerSalesQuerySchema` | Filters: `farmerId`, `inclusionStatus`, `businessDateFrom`/`To`, optional vegetable/trader |
| Preview selection | `POST /farmer-bills/preview` / `farmerBillPreviewRequestSchema` | Requires `sourceLineIds`; optional `businessDate` for issuance date |
| Load issued bill | `GET /farmer-bills/:id` / `farmerBillRecordSchema` | Includes linked line snapshots and T bill numbers |

## Eligibility rules (unchanged)

- Only finalized buyer-sale lines with farmer entitlement snapshots are listed.
- `inclusionStatus: "unbilled"` is the Layout F preparation default.
- Already included lines remain excluded from new selections by Phase 24 inclusion protection.
- Original buyer bill numbers (`traderBillNumber`) travel with each source row.
- Weights, unit prices, commission amounts, and farmer receives amounts are stored snapshots — not recomputed from current policy.

## Layout F client behaviour

- Changing the source-date filter reloads eligible rows and drops selections that are no longer visible.
- Hidden/out-of-filter lines are never issued silently.
- Review Source lists selected T references before Confirm Issue.
