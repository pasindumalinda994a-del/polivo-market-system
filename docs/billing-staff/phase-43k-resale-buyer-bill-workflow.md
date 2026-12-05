# Phase 43K — Resale Buyer Bill workflow

Resale (U29) sells from a returned lot to a new buyer via Layout R → Layout B.

## Sale type

`returned_stock_resale` on `sales.sale_type` with `source_return_lot_id`.

## Financial behaviour

- Proceeds = resale unit price × quantity
- Farmer entitlement = **0** (do not re-create original farmer share)
- Official T number allocated only on approved finalize
- Stock decrement must be atomic with finalize (when unblocked)

## Gates

Preview: `POST /returns/resale/preview`  
Finalize: `POST /returns/resale/finalize` → HTTP 409 (`decision_01_capability`, `decision_06_returned_stock`)

Layout B Finish is disabled when `saleType=returned_stock_resale`.
