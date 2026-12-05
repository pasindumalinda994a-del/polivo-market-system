# Phase 43D test results

**Date:** 2026-12-03  
**Environment:** local Windows workspace. Synthetic databases only.  
**Local migration exercised:** `024` via `initializeNewDatabase`.  
**Cloud migration:** `20261203140000` written, not pushed.  
**Git commit:** not created.

| ID | Result | Evidence |
| --- | --- | --- |
| D02 four package examples | PASS as a unit calculation | `package-rule-preview.test.ts`. Box net 21 kg, rent Rs.180, buyer Rs.2,280. Bag type 1 rent Rs.100, buyer Rs.2,600. Zero-rent examples buyer Rs.2,500. |
| D03 quantity and negative net | PASS as a unit calculation | Two packages at Rs.50 rent to Rs.100. Two × 4 kg deduction on 25 kg nets 17 kg. 5 kg with 8 kg deduction throws. Not coerced to zero. |
| D04 commission boundaries | PASS against `calculateCommission` and the ADR reference policy | 10 kg at Rs.199, 200, 400, and 401 yields Rs.50, 150, 150, and 500. Rs.200 yields farmer entitlement Rs.1,850. Fractional edges Rs.199.99, 200.00, 400.00, and 400.01 select the same bands. Renderer does not hardcode the rates. |
| D05 rounding | PASS as a non-authoritative proposal | `previewBuyerBillTotals([10040, 10040])` is unrounded 20080 and nearest 20100. Rs.100.49 proposes Rs.100. Rs.100.50 proposes Rs.101. `authoritative` and `postingEnabled` are false. Posted sale calculator was not changed, so historical posting integrity was not re-proven here. |
| D07 buyer and farmer parity | PASS as a unit calculation | Tomato box: net 21 kg, buyer Rs.2,280, commission Rs.105, farmer Rs.1,995. Rent is not deducted from the farmer. |
| D08 preview does not post | PASS on the service | Integration test saved a rule, previewed, and compared `sales`, `sale_lines`, `ledger_entries`, `trader_bills`, and `sync_outbox` counts. They did not change. |
| D09 revision conflict | PASS on one database | A second save with revision 1 after a successful update returns 409. The stored deduction stays at the first update. Two live terminals were not used. |
| D11 unauthorized and other stall | PASS on the service | A principal without `catalog.manage` receives 403. A vegetable id inserted for another stall returns 404. |
| D01, D06, D10, D12, D13, D14, D15 live, D16, D17 | NOT RUN as live or full-suite checks | Automated neighbors passed: catalog repository, vegetable integration, package-type integration, commission, and sale-calculation. Combined run of those files plus the new tests: 8 files, 38 tests. Full `pnpm test:phase42` and `pnpm test:phase43` were not run. Electron F5, LAN, backup restore, and performance benches were not run. |

Typecheck passed for `@polivo/domain`, `@polivo/contracts`, `@polivo/db-local` (via build), `@polivo/stall-service`, and `@polivo/desktop`. ESLint passed on the new source files.
