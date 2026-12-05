# Phase 43E identity and catalog integration

## Identity

Reuses Phase 43C `PartyIdentitySelector` for buyer and farmer inside Layout B.

- Permanent parties may be linked to drafts.
- Temporary parties may still be created through the selector where 43C allows, but **must not** be linked to durable drafts. UI shows `TEMPORARY_DRAFT_BLOCKED_MESSAGE`; stall-service still rejects temporary parties on financial writes.
- Inline permanent registration uses `parties.register_edit`.

## Catalog and package rules

- Vegetable and package selection use existing catalog list bridges.
- Active vegetable-specific package rule supplies deduction and configured rent for preview.
- Missing rule: calculation path unavailable; zero deduction/rent is not assumed.
- Durable packaging weight = qty × deduction per package (preview engine).
- Rent totals are preview-only until Decision 02.

## Purchase history

Read-only `listTraderBills({ traderId })` when a buyer is selected. No payment or allocation actions.
