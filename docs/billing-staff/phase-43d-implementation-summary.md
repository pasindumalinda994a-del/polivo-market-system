# Phase 43D implementation summary

**Date:** 2026-12-03  
**Status:** In progress. Not accepted. Financial posting is blocked.  
**Guide:** `docs/implementation/43D-vegetable-catalog-package-rules-and-financial-calculation-compatibility.md`

Phase 43D adds the Billing Staff vegetable and packaging catalog popup, vegetable-specific package rules, and a read-only calculation preview. Phases 43A, 43B, and 43C stay unaccepted. No capability was granted. The Billing Staff flag stays default-off. Cashier `CatalogPanel`, cashier shortcuts, and `calculateSaleBillWithPolicy` were not changed.

## Catalog popup

F5 still opens popup type `catalog` inside the Phase 43B dialog. The billing-staff branch now renders `BillingStaffCatalogPopup`. The legacy sidebar still renders `CatalogPanel`. The popup searches vegetables or package types, filters active and inactive rows, and creates, renames, and deactivates through the existing catalog routes. The unit is kilograms. Short codes stay immutable.

## Package rules

Local migration `024_vegetable_package_rules.sql` adds `vegetable_package_rules`. One current row exists per stall, vegetable, and package type. Deduction is weight hundredths per package. Rent is paisa per package. Explicit zero is stored only when staff save it. A missing row is not treated as zero. Updates require `expectedRevision`. Audit `change_details_json` stores the previous and new rule. Outbox events are `polivo.vegetable_package_rule.saved` and `polivo.vegetable_package_rule.status_changed`, schema version `1`.

Cloud migration `20261203140000_vegetable_package_rules.sql` adds the reporting table and an apply function. It is not pushed.

## Preview

`POST /catalog/calculation-preview` requires `catalog.manage`. It loads the saved rule, rejects a stale revision, an inactive vegetable, package type, or rule, and a negative net. Commission and farmer entitlement are included only when the session already has `commission.manage` and an active policy exists. The handler does not write a sale, bill, ledger row, document number, or outbox event.

`calculateSaleBillWithPolicy` is unchanged. New bills still use explicit packaging weight and do not add rent. Decision 02 and Decision 03 stay unresolved, so this preview is not a posting path.

## Checks

Domain preview 6/6, package-rule repository 1/1, catalog-rules integration 2/2, plus existing catalog, commission, and sale-calculation tests in the same run: 8 files, 38 tests passed. Stall-service and desktop typecheck passed. Live Electron F5, LAN, cloud push, backup restore, and the Phase 42 and Phase 43 suites were not run.
