# Phase 43K — Stock disposal contracts

Disposal (U30) records approved destruction/spoilage of returned-lot quantity with a required reason.

## APIs

- Preview: `POST /returns/disposals/preview`
- Commit: `POST /returns/disposals` → HTTP 409

## Rules

- Partial or full disposal against available quantity only
- No buyer bill, revenue, or farmer entitlement
- Cost/loss posting blocked until Decision 06
- Preview creates no stock movements
