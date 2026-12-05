# Phase 43G first-print verification

**Date:** 2026-12-04  
**Status:** Implemented in Layout F issued mode. Physical print not run.

## Rule

Before the first print of an issued farmer bill:

1. The bill must already be issued (official `F-` number exists).
2. The operator must check **Vegetables and quantities verified with the farmer**.
3. The checkbox is not preselected.
4. Changing preparation selection clears verification (preparation path). Issued mode starts unchecked after a fresh issue.

Preparation mode Print stays disabled. Printing a preparation as an official farmer bill is not allowed.

## Print stack

Reuse Phase 29:

- `PrintActions` with `documentKind="farmer_bill"` and the issued bill id
- Existing printer config / job / attempt lifecycle
- Print status is independent of issuance and settlement

## Failure handling

- Printer failure does **not** reverse a successfully issued bill.
- Retry uses the existing print job path.
- Do not re-issue to retry print.
- Do not create a payment from print.

Enhanced reprint workflows remain Phase 43I.
