# Phase 43G source linkage and idempotency

**Date:** 2026-12-04  
**Status:** Reused Phase 24 linkage and command idempotency.

## Source linkage

Each issued farmer bill line stores:

- `saleLineId` / `saleId`
- Original `traderBillId` / `traderBillNumber` when present
- Vegetable, package, weight, price, commission, and farmer-receives snapshots
- Commission policy/version/band ids when present on the sale line

Duplicate inclusion of the same `saleLineId` is rejected by Phase 24 inclusion checks. Concurrent overlapping selections surface as conflicts; Layout F refreshes eligible sales and returns to preparation.

## Idempotency and recovery

| Mechanism | Location |
| --- | --- |
| HTTP `Idempotency-Key` | `POST /farmer-bills/issue` |
| Command type | `farmer_bill.issue` v1 |
| Desktop recovery file | `userData/billing-recovery/farmer-bill-issue-in-flight.json` via `polivoFarmerBilling.setIssueRecovery` |
| Outcome lookup | `lookupIssuance(idempotencyKey)` |

Layout F behaviour:

- Writes recovery before calling issue.
- Clears recovery after a definite success or definite pre-commit conflict.
- Keeps recovery and enters `outcome_unknown` when the failure is ambiguous (timeout / in-use key).
- Resolve Issuance reuses the same key; it does not mint a second F number.

## Selection fingerprint

Confirm Issue sends `expectedSelectionFingerprint` from the reviewed preview. A stale selection fingerprint fails closed without partial issue.
