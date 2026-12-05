# Phase 43J — Return source contracts

Authoritative sources are finalized `sale_lines` joined to `sales` / `trader_bills` / optional `farmer_bill_lines`.

## Eligibility

| Code | Meaning |
|---|---|
| `allowed` | Finalized, active correction status, complete snapshots |
| `blocked_not_finalized` | Draft — use Layout B (U22) |
| `blocked_cancelled` / `blocked_superseded` | Use replacement lineage |
| `blocked_corrected_use_replacement` | Point operators at replacement sale |
| `blocked_missing_snapshot` | Incomplete price/commission/weight |
| `blocked_temporary_party` | Temporary identity financial writes blocked |

## Returnable quantity

`Remaining = EffectiveSoldBillingWeight − Sum(committed physical_returns.returned_weight_hundredths)`

Quantity basis in 43J: `billing_weight` only.

## APIs

- `GET /returns/sources`
- `GET /returns/sources/:saleLineId`
- `GET /returns/sources/:saleLineId/returnable`
- `GET /returns/history`
