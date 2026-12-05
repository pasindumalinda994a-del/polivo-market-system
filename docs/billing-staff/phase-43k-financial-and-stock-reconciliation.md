# Phase 43K — Financial and stock reconciliation

While commits are gated:

- Return credits table stays empty until 43J retain-credit posting unlocks
- Lot rows stay empty until 43J physical return posting unlocks
- Blocked refund/resale/disposal commands must leave credit balances and lot weights unchanged
- No outbox events for preview or blocked commits

When decisions unlock, reconcile:

- Credit available vs applications + refunds
- Lot available vs received - resold - disposed
- Resale T bills with zero farmer entitlement
- Disposal movements without revenue
