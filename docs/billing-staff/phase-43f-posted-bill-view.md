# Phase 43F posted bill view

**Date:** 2026-12-03  
**Layout:** Grey Box B (posted mode)

## Entry points

1. Successful Finish / Finish + Print inside `BuyerBillPopup`.
2. Dashboard unpaid / recent buyer bill open with `context.billId` → `getTraderBill`.

## Display

- Locked header: bill number, business date, buyer short code + name.
- Financial status from authoritative `paymentStatus`: `UNPAID` / `PARTIALLY PAID` / `FULLY PAID`.
- Read-only lines: farmer, vegetable, net weight, price, buyer pays, commission, farmer entitlement.
- Totals: bill total, settled (derived), outstanding (derived), commission.
- Print status remains on Phase 29 print attempts; it is not payment status.

## Actions

| Action | Status |
| --- | --- |
| Close | Available |
| Print / Retry Print | Available when `documents.print` via `PrintActions` |
| Receive payment | Deferred stub (43H) |
| Correction | Deferred stub (43I) |
| Return | Deferred stub (43J) |

Draft editing shortcuts do not mutate posted records. F10 save-close is unregistered in posted mode.
