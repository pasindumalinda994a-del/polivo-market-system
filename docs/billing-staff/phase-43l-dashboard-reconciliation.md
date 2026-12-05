# Phase 43L — Dashboard reconciliation

**Date:** 2026-12-04

`GET /billing-staff/dashboard` card math is unchanged. The six cards still show the amounts they showed before this phase. Shortcut buttons do not display those amounts and do not fetch report totals when `reports.view_financial` is absent.

`compareDashboardReportCutoff` in `packages/domain/src/report-reconciliation.ts` is the comparison used by tests:

- Same stall, same party, same definition, and same cutoff: `amountsMatch` is numeric equality and `repair` is false.
- Any of those four differs: `amountsMatch` is null, `comparable` is false, and `repair` is false.
- The explanation states that both figures can be correct and that no repair is applied.

A later dashboard cutoff against a historical report is a valid difference. This phase does not add a repair command, a sync rewrite, or a dashboard recompute.
