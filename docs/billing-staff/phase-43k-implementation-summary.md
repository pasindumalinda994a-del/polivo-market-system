# Phase 43K implementation summary

**Date:** 2026-12-04  
**Status:** In progress. Developer-ready for credit/lot lookups and refund/resale/disposal previews. Not financially accepted.  
**Guide:** `docs/implementation/43K-deferred-refunds-returned-lots-resale-and-disposal.md`

Phase 43K extends the 43J Layout R / `polivoReturns` foundation with deferred refunds (U28), returned-lot management, resale (U29), and disposal (U30). Local migration `026`. Full Stack, **Commit Gated** — refund commit, resale finalize, and disposal commit stay blocked on Decisions **01 / 04 / 06 / 07**. No interim cost basis, expense, or P/L inventing. Flag stays default-off. Cashier panels unchanged.

## Readiness classification

| Requirement | Classification | Notes |
|---|---|---|
| 43J return search/preview/Layout R | REUSE | Migration 025 + `/returns` |
| Return credits table / available credit math | NEW | `return_credits` + domain formula |
| Deferred refund preview/commit gate | NEW | `/returns/refunds*` HTTP 409 |
| Returned lot list / qty derivation | NEW / ADAPT | Unlock 025 CHECKs; list API |
| Resale sale type + preview | NEW | `sales.sale_type`; zero farmer entitlement |
| Disposal preview/commit gate | NEW | `/returns/disposals*` HTTP 409 |
| Cost basis / P/L posting | BLOCKED | Decision 06 |
| Capability grants | BLOCKED | Decision 01 |
| Financial posting acceptance | BLOCKED | Decisions 01/04/06/07 |

## Behaviour

- Layout R modes: Buyer/Farmer Return, Deferred Refund, Returned Lots, Resale, Disposal, History.
- Credit and lot lists read through stall-service; empty until 43J posting unlocks create paths.
- Refund/resale/disposal previews compute authoritative impact; confirms disabled + service 409.
- Open Layout B from Resale carries `saleType=returned_stock_resale`; Finish stays gated.
- No durable credit consumption, stock movement, T allocation, or outbox events from blocked commits.

## Key files

- Migration: `packages/db-local/src/migrations/sql/026_deferred_refunds_returned_lots_resale_disposal.sql`
- Domain: `packages/domain/src/returns.ts` (43K helpers)
- Contracts: `packages/contracts/src/returns.ts`
- Repo: `packages/db-local/src/repositories/returns.ts`
- Service: `return-lifecycle-commands.ts`, `return-routes.ts`
- Desktop: `main/returns.ts`, preload `polivoReturns`, `ReturnsPopup.tsx`, `BuyerBillPopup.tsx`

## Status split

| Layer | Status |
|---|---|
| Implementation (foundation + Layout R/A/B gates) | COMPLETE for gated scope |
| Developer readiness (preview/unit tests) | READY when checks pass |
| Permission readiness | BLOCKED (Decision 01) |
| Refund / resale / disposal posting | BLOCKED (Decisions 01/06/07) |
| Cost basis / P/L | UNRESOLVED (Decision 06) |
| Financial acceptance / Electron K01–K58 | NOT RUN / BLOCKED |
