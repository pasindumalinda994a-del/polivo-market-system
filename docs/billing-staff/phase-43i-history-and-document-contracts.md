# Phase 43I — History and document contracts

Layout H browses existing financial documents only. It does not create financial transactions.

## Sources

| Document | Service |
|---|---|
| Buyer / farmer bills | `GET /bill-history`, `GET /bill-history/:billType/:billId` via `polivoBillCorrections` |
| Receipts / payouts / reversals | `GET /payments`, `GET /payments/:id` via `polivoPayments` |
| Account statements | Phase 28 `polivoAccounts.getStatement` |

## Filters

- Search: bill number, short code, party name (client filter over service results).
- Date: business-date from/to where the list APIs accept them.
- Type: buyer bill, farmer bill, receipt, payout, reversal, or all — only types returned by existing APIs.

## Preview

Shows original amounts, correction/payment status, activity/audit lines, allocations on payment detail, and linked replacement ids when present. Print status remains independent of settlement.
