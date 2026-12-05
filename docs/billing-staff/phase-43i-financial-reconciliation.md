# Phase 43I — Financial reconciliation notes

- Corrections and cancellations rely on Phase 25 ledger reverse-and-replace; balances must match Phase 21 ledgers after commit.
- Payment reversals release allocations via Phase 26 and reopen obligations; statements (Phase 28) remain the read model.
- No renderer-trusted impact totals: Confirm uses service preview fingerprints.
- Idempotency: sale correction recovery keys and payment reverse recovery (`commitWithRecovery`) prevent duplicate posts on unknown outcomes.
- Dashboard refresh uses existing `onDraftMutated` / workspace refresh after local commit.
