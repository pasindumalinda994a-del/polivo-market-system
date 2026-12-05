# Phase 43I — Cancellation and reversal contracts

## Bill cancellation (U19)

- Uses Phase 25 `action: "reverse"` on finalized sales.
- Capability: `bills.cancel_finalized`.
- Original document remains historically available; replacement/reversal relationships come from the existing service.

## Payment reversal (U20)

- Uses `POST /payments/reversals/preview` and `POST /payments/reversals` with existing idempotent recovery (`kind: "reverse"`).
- Capability: `payments.reverse`.
- Original payment remains; reversal document is a separate posted record.
- Blocking errors from the service (credit/advance/cheque dependencies) disable Confirm. Partial reversal is not invented.
