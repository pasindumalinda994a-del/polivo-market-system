# Phase 43D rounding and precision policy

**Date:** 2026-12-03  
**Status:** Proposal only. ADR 0003 remains in force. Decision 03 is unresolved.

## Current posted behavior

Money is integer paisa. Weight is integer hundredths of a kilogram. `roundMoneyTimesWeight` half-up rounds each price × weight product and each commission to paisa. `calculateSaleBillWithPolicy` sums those line amounts. It does not round the bill to a rupee. Phase 43D did not change that function.

## Proposal, not posted

`roundBillTotalToNearestRupee` and `previewBuyerBillTotals` round one bill total to the nearest rupee after the lines are summed.

```
Rs.100.40 + Rs.100.40 = Rs.200.80
nearest-rupee proposal = Rs.201.00
```

An exact half rupee uses the existing half-up rule: Rs.100.50 proposes Rs.101.00. Rs.100.49 proposes Rs.100.00. The result is marked `authoritative: false`. The catalog popup shows the unrounded line total as the figure current posting would use, and shows the nearest-rupee figure as unused until Decision 03 is accepted.

No rounding residual account was added. The difference is not assigned to the farmer, the commission, or the packaging rent.

## Still unresolved

The owner has not chosen half-up versus half-even for a posted bill, and has not named which ledger account absorbs the paisa. Until Decision 03 is accepted, a rounded-rupee figure must not be treated as the payable total.
