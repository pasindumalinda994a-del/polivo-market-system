# Phase 43L — Local and cloud reconciliation

**Date:** 2026-12-04

Desktop reports stay on the local stall service. The six Phase 43L report IDs are explicit cases in `apps/stall-service/src/commands/phase43l-report-commands.ts`. They are not handled by `loadSalesReport`.

Cloud `loadReport` returns before `resolveOrCreateReportSnapshot` and before any sales, payment, or ledger query when the type is one of those six. The response has:

- empty rows and empty totals
- `rowCountEstimate: 0`
- `emptyReason: "data_unavailable"`
- the definition limitations plus a limitation that cloud reporting does not query return, stock, or expense tables and does not substitute sales totals

The cloud snapshot cutoff on that response is a local token with a zero posting sequence. It is not a committed-data cutoff and it is not repaired toward the stall. No cloud migration and no sync event type were added.

Differing dashboard and historical totals are valid when cutoffs differ. Live enrolled-host parity was not run. There is no repair command.
