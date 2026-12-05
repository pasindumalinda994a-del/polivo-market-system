# Phase 43H — Buyer receipts and credits

**Status:** Implemented locally. Not accepted.

## Flows (U07–U10)

| Flow | Behaviour |
|---|---|
| U07 partial/full | Explicit allocations on posted Layout B; one `R-` receipt |
| U08 Bill-to-Bill | Multiple selected trader bills in one post |
| U09 current-bill-only | Focus bill preselected; prior bills unchecked stay unpaid |
| U09 overpayment | Explicit choice: return_now (net retained) or retain_credit (unapplied) |
| U10 apply credit | `POST /payments/allocate` on existing unapplied trader payment; no new cash |

## Decision gates

- Decision 01: `payments.receive_trader` required; not granted to billing_staff defaults.
- Decision 07: no new cash-refund command; return_now maps to posted amount = allocated total.

## Temporary identity

Settlement blocked for temporary buyers.
