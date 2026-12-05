# Phase 43L — Return and stock reporting

**Date:** 2026-12-04

These reports read committed rows from migrations `025` and `026`. Previews and HTTP 409 requests are not rows, so they do not appear.

| Report | Included rows | Excluded |
|---|---|---|
| `return_register` | Committed physical returns joined to the source bills and parties | Uncommitted return operations |
| `refund_credit` | `return_credits` | Refund previews and blocked refund commits |
| `returned_stock` | `return_lots` | Lots that exist only in a preview |
| `resale` | Finalized sales with `sale_type = returned_stock_resale` | Draft resale and blocked finalize |
| `disposal` | Committed `disposal_operations` | Disposal previews and blocked commits |

Stock quantities use the committed quantity columns only. There is no cost-amount column on `return_lots`. Loaders call `computeResaleProfitLossMinor` with a null approved cost, so the result status stays undetermined. The row note is **Profit / loss: Not yet determined**. Unresolved profit, loss, rent, and stall loss are not stored or displayed as zero.

Limitations state that financial posting is still blocked, so an empty committed set is not a complete financial result. Disposal is not given a fabricated sale amount. Farmer entitlement on a returned-stock resale stays the existing zero-entitlement sale rule from Phase 43K; that zero is the entitlement rule, not a profit figure.

`income_expense` lists one recorded-commission summary from posted sale-line snapshots and then committed `expense_operations` rows. Farmer payouts are not classified as stall expenses. Packaging rent and resale profit stay limited by Decisions 02, 03, and 06. Expense posting stays limited by Decisions 01 and 07.
