# Phase 43H — Financial idempotency and concurrency

**Status:** Implemented locally. Not accepted.

## Reuse

- Operation idempotency keys on post/allocate via existing command runner.
- Desktop `commitWithRecovery` + `payment-commit-recovery` for unknown outcomes.
- Preview fingerprint must match at commit; stale previews rejected by service.
- Concurrent oversettlement: first commit wins; second fails with authoritative balance errors.

## Billing Staff rules

- Enter never posts; only Review → Confirm posts.
- Print retry never re-posts money.
- Unknown outcome stage requires Resolve before a new operation id.
