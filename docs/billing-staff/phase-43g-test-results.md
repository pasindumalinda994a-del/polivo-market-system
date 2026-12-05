# Phase 43G test results

**Date:** 2026-12-04  
**Status:** Local unit/typecheck subset recorded. Not accepted.

| Case | Focus | Result |
| --- | --- | --- |
| Unit — issue preconditions | Temporary / inactive / empty / capability gates | PASS |
| Unit — selection helpers | Toggle, select unbilled, vegetable summary, net price | PASS |
| Unit — confirm summary | Advances zero; T bill list; remaining payable | PASS |
| Unit — settlement labels | Unpaid / partial / full without inventing partial amounts | PASS |
| Unit — popup-controller | `farmer_bill` existing/forbidden; F9 open/close | PASS |
| Unit — workspace / buyer finalize regressions | Existing Billing Staff tests | PASS (bundled 28/28 with above) |
| Desktop typecheck | `@polivo/desktop` | PASS |
| G01 U11 prep + issuance | Electron | NOT RUN |
| G02 U12 remove selection | Electron | NOT RUN |
| G03 Multiple buyer bills → one farmer bill | Electron | NOT RUN |
| G04 Commission snapshot | Electron | NOT RUN |
| G05 Packaging/weight snapshot | Electron | NOT RUN |
| G06 Entitlement duplication prevention | Electron / integration | NOT RUN |
| G07 Duplicate issuance / operation ID | Electron / integration | NOT RUN |
| G08 Concurrent overlapping sources | LAN | NOT RUN |
| G09 Invalid eligibility | Electron | NOT RUN |
| G10 Farmer + date filtering | Electron | NOT RUN |
| G11 Vegetable summary | Electron | NOT RUN |
| G12 First-print verification | Electron / physical print | NOT RUN |
| G13 Printer failure + retry | Physical print | NOT RUN |
| G14 Advance/settlement display | Electron | NOT RUN |
| G15 Issued read-only | Electron | NOT RUN |
| G16 Dashboard unissued→issued | Electron | NOT RUN |
| G17 Unknown issuance outcome | Electron | NOT RUN |
| G18 Atomic rollback | Integration | NOT RUN |
| G19 Temporary farmer identity | Blocked by product gate | BLOCKED |
| G20 Offline issuance | Electron | NOT RUN |
| G21 LAN host failure | LAN | NOT RUN |
| G22 Auth + tenant isolation | Integration | NOT RUN |
| G23 Sync + report reconciliation | Enrolled host | NOT RUN |
| G24 Backup/restore | Operator | NOT RUN |
| G25 Cashier + feature-flag regression | Electron | NOT RUN |
| G26 No automatic payment | Electron | NOT RUN |
| G27 F numbering (prep does not consume) | Electron | NOT RUN |
| G28 Performance/capacity | Bench | NOT RUN |
| `pnpm test:phase42` | Full suite | NOT RUN |
| `pnpm test:phase43` | Full suite | NOT RUN |

Local helper coverage does not replace G01–G28 acceptance.
