# Phase 43H — Financial reconciliation

**Status:** Contract documented. Live reconciliation NOT RUN.

## Buyer

```
New Money Provided = New-Money Allocations + Excess Returned + New Credit Retained
Total Bill Settlement = New-Money Allocations + Existing Credit Applied
```

Return-now posts New Money = Allocations (excess not ledgered). Retain-credit posts New Money = Allocations + Unapplied.

## Farmer

```
New Payout = New-Money Bill Allocations + Explicit Unallocated Advance
Advance application New Money Movement = 0
```

## Authority

Phase 26–28 ledger and statement readers remain authoritative. Layout A does not invent balances.
