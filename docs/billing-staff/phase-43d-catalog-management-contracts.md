# Phase 43D catalog management contracts

**Date:** 2026-12-03  
**Capability:** existing `catalog.manage`. No new grant.

Billing Staff F5 uses the existing vegetable and package-type routes:

| Action | Route |
| --- | --- |
| Search vegetables | `GET /vegetables` |
| Create vegetable | `POST /vegetables` |
| Update name | `PATCH /vegetables/:id` |
| Deactivate or activate | `PATCH /vegetables/:id/status` |
| Search package types | `GET /package-types` |
| Create package type | `POST /package-types` |
| Update name | `PATCH /package-types/:id` |
| Deactivate or activate | `PATCH /package-types/:id/status` |

Short code is set on create and is not editable. Deactivate sets `is_active` to false. Rows are not deleted. Search and revision conflicts stay on the Phase 19 handlers.

Desktop IPC remains `polivoVegetables` and `polivoPackageTypes`. The cashier sidebar still uses `CatalogPanel`. The Billing Staff dialog uses `BillingStaffCatalogPopup`.

The feature flag does not grant `catalog.manage`. A session without that capability sees the restricted state and the service rejects the write.
