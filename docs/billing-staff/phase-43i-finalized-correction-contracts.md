# Phase 43I — Finalized correction contracts

Corrections reuse Phase 25 exact reverse-and-replace (`POST /sales/corrections/preview`, `POST /sales/corrections`).

## Rules

- Capability: `bills.correct_finalized` (absent from billing-staff defaults; Decision 01 unresolved).
- Original values are read-only in Layout C; proposed buyer id, line farmer ids, and line prices are editable where the sale replacement payload supports them.
- Farmer assignment is line-scoped; buyer assignment is whole-bill.
- Preview must succeed and remain fingerprint-fresh before Confirm.
- ADR 0016 blockers (farmer-bill inclusion, payment allocations, etc.) disable Confirm with the service message.
- Stall-loss accounting for unrecoverable wrong farmer payouts is BLOCKED (no invented expense account).

## Payer verification

When correcting buyer identity on a partially or fully paid bill, Confirm requires an unchecked-by-default “Actual payer has been verified” control. Verification is appended to the correction reason string (no new schema).
