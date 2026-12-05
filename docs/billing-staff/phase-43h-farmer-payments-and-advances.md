# Phase 43H — Farmer payments and advances

**Status:** Implemented locally. Not accepted.

## Flows (U13–U16)

| Flow | Behaviour |
|---|---|
| U13 partial/full | Explicit farmer obligation allocations; one `P-` payout |
| U14 Bill-to-Bill | Multiple selected farmer obligations |
| U15 unallocated advance | Pay with empty allocations; full amount unapplied |
| U16 apply advance | Allocate existing unapplied farmer payment; no new cash |
| Excess payout | Rejected unless Advance mode; no silent convert |

## Issue then pay

Separate recoverable operations. Issuance success + payment failure keeps F number; retry payment only.
