# Phase 43L — Export and printing contracts

**Date:** 2026-12-04

## Tabular reports

Print and Export call the existing Phase 30 path: `polivoReports.createExport` then `saveExport`. Both controls require:

- `data.export`
- a successful applied report
- filters that still match the applied set
- a result that did not fail

If any condition is missing, the control is disabled and the export API is not called. The export uses the applied filters and the snapshot already returned by the report run. Stale drafts are not exported.

Billing Staff defaults do not include `data.export`. Decision 01 does not grant it in this phase. Cashier defaults also exclude `data.export`; the Cashier panel is unchanged.

## Statements

Statement print stays on the Phase 29 `documents.print` path inside `AccountStatementPanel`. It is separate from `data.export`. Layout Q does not add a second statement renderer.

## What print does not do

Printing and export do not post an expense, a return, a payment, or a correction. They read the report or statement that was already authorized.

Physical printer output was not run. Export denial is covered by the disabled control and the existing Phase 30 permission on the service. A live export file was not produced in this phase.
