# Phase 43K — Deferred refund contracts

Deferred refund (U28) refunds cash against an existing available return credit. It is not a second physical return.

## Formula

`Available Credit = Original Credit - Valid Applications - Valid Completed Refunds`

## Contracts

- List: `GET /returns/credits`
- Preview: `POST /returns/refunds/preview`
- Commit: `POST /returns/refunds` → HTTP 409 blocked until Decisions 01 and 07

## Rules

- Cash-primary method only (`refundMethod: cash`)
- Partial and full refunds reduce available credit only after approved commit
- Must not re-reduce returnable quantity, create lots, or adjust farmer entitlements
- Preview creates no durable rows
- Commit gated: `decision_01_capability`, `decision_07_refund_and_return_credit`
