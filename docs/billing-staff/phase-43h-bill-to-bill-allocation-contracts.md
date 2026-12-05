# Phase 43H — Bill-to-Bill allocation contracts

**Status:** Implemented locally. Not accepted.

## Classification

| Requirement | Classification | Notes |
|---|---|---|
| Explicit bill selection | ADAPT | Reuses `ObligationAllocationTable` + explicit allocation inputs |
| Authoritative preview | REUSE | `POST /payments/preview`, allocate preview |
| Commit with fingerprint | REUSE | Phase 26 post/allocate + idempotency |
| Oldest-first auto settle | BLOCKED for Billing Staff | Preview may still propose elsewhere; Layout A never commits `proposeOldestFirst` |
| Same-party only | REUSE | Service enforces party scope |
| After-balance display | ADAPT | Renderer shows preview remaining; commit revalidates |

## Modes

- `buyer_receipt`, `buyer_credit_apply`, `farmer_payout`, `farmer_advance`, `farmer_advance_apply`, `farmer_cheque`

## Invariants

- Unchecked bills receive zero allocation.
- Allocation amount ≤ remaining outstanding.
- Renderer after-balances are not trusted for posting.
- Maximum three-stage flow: entry → confirm → result.
