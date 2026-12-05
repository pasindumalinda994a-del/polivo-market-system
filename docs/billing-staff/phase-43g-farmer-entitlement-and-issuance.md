# Phase 43G farmer entitlement and issuance

**Date:** 2026-12-04  
**Status:** Reused Phase 24 issuance. Layout F UI gate added.

## Entitlement math

Phase 43G does not introduce a second calculator.

- Gross vegetable value = sum of stored `saleAmountMinor`
- Commission = sum of stored `commissionAmountMinor`
- Farmer entitlement = sum of stored `farmerReceivesMinor`
- Net price after commission (display) = floor(`farmerReceivesMinor * 100 / netWeightHundredths`) when weight &gt; 0

Domain aggregation remains `aggregateFarmerBillSourceLines` in `@polivo/domain`. Preview/issue fingerprinting remains Phase 24.

## Issuance

| Step | Service |
| --- | --- |
| Preview | `buildFarmerBillPreview` → `POST /farmer-bills/preview` |
| Issue | `runIssueFarmerBillCommand` → `POST /farmer-bills/issue` with `Idempotency-Key` |
| Replay | `GET /farmer-bills/issuances/:idempotencyKey` |

Effects (unchanged Phase 24):

- Allocate next official `F-` number from the existing farmer sequence.
- Insert `farmer_bills` / `farmer_bill_lines` with historical snapshots.
- Mark source lines included.
- Queue `polivo.farmer_bill.issued`.
- Do **not** re-post the farmer payable ledger entitlement.
- Do **not** create a payment, advance, or allocation.

## UI gates

`checkFarmerBillIssuePreconditions` blocks:

- Missing host / session / `bills.finalize`
- Temporary farmer identities
- Inactive farmers
- Empty selection

Decisions 02 and 03 remain unresolved; Layout F does not post packaging rent or nearest-rupee rounding.
