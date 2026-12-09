# Phase 43E identity and catalog integration

## Identity

Reuses Phase 43C `PartyIdentitySelector` for buyer and farmer inside Layout B.

- Permanent and temporary parties may be linked to durable drafts (stable trader/farmer IDs on `sales` / `sale_lines`).
- Temporary create still uses the dotted-code path from 43C (`fg.`); undotted unknown codes keep the registration popup.
- Finish / financial posting still rejects temporary buyers and line farmers (`TEMPORARY_FINALIZE_BLOCKED_MESSAGE` / stall-service `TEMPORARY_PARTY`).
- Inline permanent registration uses `parties.register_edit`.

## Catalog and package rules

- Vegetable and package selection use existing catalog list bridges.
- Active vegetable-specific package rule supplies deduction and configured rent for preview.
- Missing rule: calculation path unavailable; zero deduction/rent is not assumed.
- Durable packaging weight = qty × deduction per package (preview engine).
- Rent totals are preview-only until Decision 02.

## Purchase history

Read-only `listTraderBills({ traderId })` when a buyer is selected. No payment or allocation actions.
