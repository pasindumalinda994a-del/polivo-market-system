# Phase 43F test results

**Date:** 2026-12-03  
**Git evidence:** local working tree (commit SHA not recorded in this pass)

| ID | Case | Result | Evidence |
| --- | --- | --- | --- |
| Unit | finalize preconditions / confirm summary / settlement labels | PASS | `buyer-bill-finalize.test.ts` |
| Unit | popup-controller buyer_bill with `bills.finalize` | PASS | `popup-controller.test.ts` |
| Unit | draft helpers / keyboard / workspace shell | PASS | existing 43E suites |
| Typecheck | `@polivo/desktop` | PASS | `pnpm --filter @polivo/desktop typecheck` |
| F01 | Zero-payment finalize Electron walkthrough | NOT RUN | |
| F02 | Finish+Print + printer failure | NOT RUN | |
| F03 | Duplicate / concurrent / timeout | NOT RUN | |
| F04 | Posted read-only + unauthorized + recovery | NOT RUN | |
| F05 | Sync / Cashier reconciliation | NOT RUN | |
| F06 | Packaging Decision 02 posting | BLOCKED | Decision 02 unresolved; path remains ADR 0003 |
| F07 | Rounding Decision 03 posting | BLOCKED | Decision 03 unresolved; nearest-rupee preview only |
| F08–F25 | Remaining guide F-cases | NOT RUN | |
| Regression | Cashier BillingPanel | NOT RUN this pass | No intentional Cashier code changes |
| Backup / restore | Posted bill survival | NOT RUN | |
| `pnpm test:phase42` / `pnpm test:phase43` | Full suites | NOT RUN | |

Automated desktop billing-staff subset for this pass: **22/22 passed** (finalize + popup-controller + draft + keyboard + workspace).
