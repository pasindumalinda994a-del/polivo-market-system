# Phase 43F printing integration

**Date:** 2026-12-03

## Sequence

1. Confirm Finish + Print.
2. Commit via Phase 22 finalize (same as Finish).
3. Enter posted view with committed `traderBillId`.
4. Request Phase 29 print for `documentKind: "buyer_bill"` and that document id (`classification: "initial"`).
5. On print failure, keep the posted bill and expose Retry Print through `PrintActions`.

## Rules

- Print only after successful finalization.
- Never re-finalize to retry print.
- Print status is independent of financial status.
- Requires existing `documents.print`. Missing capability disables Finish + Print but not Finish.
- Full reprint / enhanced reprint UX remains Phase 43I.

## Reuse

- `apps/desktop/src/renderer/src/printing/PrintActions.tsx`
- Existing `polivoPrint` IPC and stall-service `/print` routes
