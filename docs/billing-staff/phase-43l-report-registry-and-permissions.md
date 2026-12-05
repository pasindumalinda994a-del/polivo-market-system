# Phase 43L — Report registry and permissions

**Date:** 2026-12-04

## Existing ten report IDs

Unchanged: `sales_summary`, `sales_detail`, `vegetable_sales`, `farmer_activity`, `buyer_activity`, `commission`, `payments`, `outstanding`, `vegetable_prices`, `corrections_reversals`.

Their filters, authorization, and calculations stay on the Phase 30 loaders. Cashier defaults still include `reports.view_financial` and exclude `data.export`. Billing Staff defaults still include `accounts.view` and `documents.print` and exclude `reports.view_financial` and `data.export`. `BILLING_STAFF_DEFAULT_CAPABILITIES` was not edited. Decision 01 remains unresolved, so this phase grants nothing.

## New local report IDs

| ID | Committed source | Group label (presentation only) |
|---|---|---|
| `return_register` | `physical_returns` with status `committed` | Returns |
| `refund_credit` | `return_credits` | Returns |
| `returned_stock` | `return_lots` | Returned stock |
| `resale` | `sales` where `sale_type = returned_stock_resale` and `status = finalized` | Returned stock |
| `disposal` | `disposal_operations` with status `committed` | Returned stock |
| `income_expense` | Recorded commission snapshots plus `expense_operations` | Income and expenses |

Definitions and limitations live in domain `REPORT_DEFINITIONS`. Stall-service `loadPhase43LReport` handles these IDs before the existing switch. Unknown IDs still must not be added without an explicit case: the old default remains `loadSalesReport` for the original sales-shaped types only.

## Who can open Layout Q

`destinationMode("reports")` allows the popup when the signed-in user has `reports.view_financial` or `accounts.view`. The reduced staff fixture that has neither capability still cannot open it.

- Report catalog and `polivoReports.run` run only when `reports.view_financial` is present.
- Statements run only when `accounts.view` is present.
- Export and tabular print run only when `data.export` is present.
- Expense preview does not require a new capability. Expense commit is refused for every caller, including a user who can view reports.

There is no expense capability and no `polivo.expense.*` event type.
