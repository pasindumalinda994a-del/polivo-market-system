# Phase 43F financial posting and idempotency

**Date:** 2026-12-03

## Posting path

Billing Staff Finalize calls the same Phase 22 `sale.finalize` command used by Cashier:

1. Validate revision + calculation fingerprint inside the service transaction.
2. Allocate next `T-` trader bill number.
3. Persist finalized sale lines and trader bill.
4. Post buyer receivable / commission / farmer allocations via existing ledger posting.
5. Record idempotent operation result and outbox events.

Default new bill payment status remains unpaid. No receipt is created.

## Idempotency

- Desktop generates one `finalize` client id per attempt and stores it in finalize recovery before the HTTP call.
- Retries with the same key reuse the committed result.
- Held Enter / double Confirm are guarded by `EnterSubmitGuard` and `finalizeInFlightRef`.
- Ambiguous failures keep recovery metadata and call `lookupFinalization` instead of submitting a new key.

## Gates that remain blocked

| Gate | Effect |
| --- | --- |
| Decision 02 packaging | Rent preview only; ADR 0003 path posts without new package-rule rent ledger effects |
| Decision 03 nearest rupee | Preview only; final total is ADR trader-pays |
| Temporary identity | UI rejects finalize; draft linkage already blocked in 43E |

## Atomicity note

Secondary failures (print UI, sync delivery) do not reverse a committed sale. Retry only the secondary path.
