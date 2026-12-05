# Phase 43I — Party correction and allocation resolution

## Farmer correction

Line-level farmer id edits go through the sale replacement payload. If a farmer bill already includes the line, Phase 25 blocks the operation (ADR 0016). Do not silently rewrite farmer bill membership.

## Buyer correction

Whole-bill trader id change. Settled bills require actual-payer verification. Do not invent automatic payment transfers or refunds when the incorrect buyer paid.

## Allocation resolution

When preview reports `blocked_payment_allocation` or excess settlement, Confirm stays disabled. Operators must use approved existing payment reverse / allocate paths; Layout C does not invent reallocation policy.
