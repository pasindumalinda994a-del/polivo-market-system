# Phase 43J — Financial reconciliation

Until commit is enabled, reconciliation expectations for posted returns are N/A.

Preview invariants to hold in tests:

1. Packaging rent refunded = 0
2. Debt reduction ≤ source outstanding and ≤ return value
3. Excess = return value − debt reduction
4. Commission reduction uses original rate only
5. Farmer entitlement portion = gross − commission
6. `commitAllowed` is always false while Decisions 01/04/06/07 remain open
