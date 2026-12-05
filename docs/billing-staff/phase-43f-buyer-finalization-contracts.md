# Phase 43F buyer finalization contracts

**Date:** 2026-12-03  
**Status:** Implemented against existing Phase 22 contracts. Not a new API surface.

## Reused operations

| Operation | Existing contract |
| --- | --- |
| Preview | `POST /sales/drafts/:id/preview` → `SalePreviewResponse` |
| Finalize | `POST /sales/drafts/:id/finalize` with `expectedRevision`, `expectedCalculationFingerprint`, idempotency key |
| Resolve | `GET /sales/finalizations/:idempotencyKey` |
| Read posted | `GET /trader-bills/:id` → `TraderBillRecordDto` |
| Desktop recovery | `setFinalizeRecovery` / `getFinalizeRecovery` / `clearFinalizeRecovery` |

## UI contract (Layout B)

| Mode | Behaviour |
| --- | --- |
| `draft` | Existing 43E editing. Finish enabled when `bills.finalize`, durable sale id, ≥1 line, no dirty entry. |
| `confirm` | Shows buyer, date, draft ref, line count, billing weight, vegetable subtotal, package qty, packaging-rent preview, ADR final total, Received Now = 0, outstanding = final total. |
| `pending` | Blocks duplicate submit and draft edits. Closing does not cancel a submitted TX. |
| `outcome_unknown` | Keeps operation id; Resolve calls lookup / draft / recent bill recovery. |
| `posted` | Read-only bill header, lines, settlement label from `paymentStatus`. |

## Capability gates

- Finalize: `bills.finalize` (existing).
- Finish + Print: also `documents.print` (existing).
- Feature flag does not grant capabilities.

## Explicit non-contracts

- No client-supplied totals as authoritative.
- No temporary-party finalize path.
- No Decision 02 packaging-rent posting.
- No Decision 03 nearest-rupee posting.
- No automatic payment or F-number allocation.
