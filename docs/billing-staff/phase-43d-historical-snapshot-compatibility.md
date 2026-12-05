# Phase 43D historical snapshot compatibility

**Date:** 2026-12-03  
**Status:** Existing posted snapshots kept. New rule ids are not written onto sale lines.

## What posted lines already store

Finalized `sale_lines` keep gross weight, packaging weight, net weight, price, line amount, commission rate, commission amount, policy and band ids, trader amount, and farmer amount. Farmer bill issue sums those stored values and does not recalculate them. Catalog edits do not write price history. Price history remains finalized sale lines.

## What Phase 43D adds

`vegetable_package_rules` is configuration for future previews. An edit stores the previous and new values on the audit row and in the outbox payload. The old sale line is not updated.

Sale lines did not gain new snapshot columns. Writing a rule id, rent, or deduction onto a posted line would change the financial record before Decision 02 says that posting is allowed. Older rows are not backfilled from today's catalog.

## What a restore includes

The table is inside the SQLite file, so the existing full-database backup copies it after migration `024` has been applied. A live backup and restore was not run. The cloud migration `20261203140000` is not pushed, so a host that uploads the new event before that migration is applied would not have a cloud reader for it.

## Legacy callers

Cashiers and existing sale finalize still send explicit `packaging_weight_hundredths`. They do not read `vegetable_package_rules`. Disabling the Billing Staff flag leaves those rows in place.
