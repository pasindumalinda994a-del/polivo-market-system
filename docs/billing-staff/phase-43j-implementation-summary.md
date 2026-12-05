# Phase 43J implementation summary

**Date:** 2026-12-04  
**Status:** In progress. Developer-ready for search/preview. Not financially accepted.  
**Guide:** `docs/implementation/43J-source-linked-buyer-and-farmer-returns.md`

Phase 43J adds the full technical foundation for source-linked buyer and farmer returns (Layout R, local migration `025`, domain/contracts, stall-service `/returns`, desktop `polivoReturns`). Financial **commit stays gated** on unresolved Decisions **01, 04, 06, and 07**. No interim ledger, refund, stall-loss, or stock P/L inventing. Flag stays default-off. Cashier panels unchanged.

## Readiness classification (Step 01)

| Requirement | Classification | Notes |
|---|---|---|
| Sale-line / T-bill / F-bill snapshots | REUSE | Phase 22/24/43F/43G |
| Buyer outstanding / allocations | REUSE | Phase 26 / 43H |
| Farmer payout / advance inspection (read) | REUSE | Phase 26–27 / 43H |
| Correction lineage / cancelled sources | REUSE | Phase 25 / 43I |
| Returnable qty / debt-first / commission math | NEW | `@polivo/domain` `returns.ts` |
| Return tables / operation shell | NEW | Local migration `025` |
| Search / source / returnable / preview / history APIs | NEW | `/returns*` |
| Commit posting (ledger/refund/credit/lot writes) | BLOCKED | Decisions 01/04/06/07 |
| Capability grants for returns | BLOCKED | Decision 01 |
| Stall-loss accounting | BLOCKED | Decision 04 |
| Return-lot cost basis / resale | BLOCKED / deferred | Decision 06; resale/disposal → 43K |
| Immediate refund / return credit commands | BLOCKED | Decision 07 |
| Cashier workflows | REUSE (untouched) | Flag default-off |

## Behaviour

- Dashboard Returns, posted Buyer Bill Return, issued Farmer Bill Return, and History Return open Layout R (`ReturnsPopup`).
- Search, source detail, returnable quantity, authoritative impact preview, and empty return history work through the stall service.
- Preview computes debt-first settlement, original price/commission, packaging rent refund = 0, and lists commit blockers.
- Confirm Return is UI-disabled and `POST /returns` returns HTTP 409 with structured blockers (no durable financial/stock writes).
- Resale/disposal labeled Phase 43K.

## Key files

- Migration: `packages/db-local/src/migrations/sql/025_source_linked_returns.sql`
- Domain: `packages/domain/src/returns.ts`
- Contracts: `packages/contracts/src/returns.ts`
- Repo: `packages/db-local/src/repositories/returns.ts`
- Service: `apps/stall-service/src/commands/return-commands.ts`, `http/return-routes.ts`
- Desktop: `apps/desktop/src/main/returns.ts`, preload `polivoReturns`, `ReturnsPopup.tsx`, `returns.ts`
- Entry wiring: `popup-controller.ts`, `App.tsx`, `BuyerBillPopup.tsx`, `FarmerBillPopup.tsx`, `HistoryDocumentsPopup.tsx`

## Status split

| Layer | Status |
|---|---|
| Implementation (foundation + Layout R + preview) | COMPLETE for gated scope |
| Developer readiness (search/preview/unit tests) | READY when checks pass |
| Permission readiness | BLOCKED (Decision 01) |
| Return accounting / posting | BLOCKED (Decisions 04/06/07) |
| Return stock cost basis | UNRESOLVED (Decision 06) |
| Financial acceptance / Electron J01–J54 | NOT RUN / BLOCKED |
| Phase 43K development readiness | BLOCKED until posting decisions resolve |

## Decisions required before enabling return posting

1. **Decision 01** — Approve Billing Staff capability grants for return / refund / credit / farmer-adjust / stock intake (or name exact existing caps).
2. **Decision 04** — Farmer return after partial/full payment: remaining entitlement only vs stall loss vs recoverable advance; no silent clawback.
3. **Decision 06** — Returned-stock ownership, cost-basis formula, whether farmer-only returns exist without buyer physical return.
4. **Decision 07** — Immediate refund command shape vs retain-credit mapping onto existing unapplied payment / credit model; no invented expense engine.

Until those are owner-approved and recorded under `docs/decisions/` / the 43A register, keep `commitAllowed: false`.
