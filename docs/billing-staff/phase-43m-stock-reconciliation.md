# Phase 43M stock reconciliation

**Date:** 2026-12-04  
**Status:** BLOCKED. Returned-lot intake, resale, and disposal do not post while Decisions 01/06/07 remain unresolved.

## Expected relationships (when unblocked)

- Returned quantity ≤ original sold quantity − prior returns
- Lot available = received − resold − disposed
- Resale decrements lot once; no farmer entitlement on stall-owned resale
- Disposal decrements lot once; approved loss account only after Decision 06
- Cost of sold + disposed + remaining = approved acquisition cost basis

## Evidence

| Check | Status |
|---|---|
| Domain return/lot/resale/disposal preview math | PASS (unit) |
| Commit gates HTTP 409 | PASS (rejection) |
| Posted stock lifecycle on QA stall | BLOCKED |
| Oversell prevention live | BLOCKED / NOT RUN |
| Duplicate intake prevention live | BLOCKED / NOT RUN |

No invented stock balances. P/L remains **Not yet determined**.
