# Phase 43M user-flow acceptance matrix (U01–U47)

**Date:** 2026-12-04  
**Classification:** PASS / FAIL / BLOCKED / NOT RUN per guide §61.  
**Rule:** Gate-rejection PASS ≠ financial acceptance PASS. Electron live walkthroughs were not executed in 43M.

Traceability baseline: [phase-43a-user-flow-traceability-matrix.md](./phase-43a-user-flow-traceability-matrix.md).

| ID | User Flow | Layout | Automated / foundation | Live Electron / operator | Financial acceptance | Notes |
|---|---|---|---|---|---|---|
| U01 | Dashboard card search | D | PARTIAL unit/integration | NOT RUN | N/A read-only | Shell present |
| U02 | Create Buyer Bill draft | B | PASS helpers | NOT RUN | N/A non-posting | Layout B wired |
| U03 | Inline / temporary party | B/P | PASS identity tests | NOT RUN | BLOCKED for temporary financial | Temporary writes rejected |
| U04 | Edit draft | B | PASS helpers | NOT RUN | N/A | |
| U05 | Delete draft line / discard | B | PASS helpers | NOT RUN | N/A | Not a physical return |
| U06 | Finalize Buyer Bill | B | PASS helpers (ADR 0003) | NOT RUN | PARTIAL / BLOCKED nearest-rupee & rent | Decisions 02/03 |
| U07 | Buyer receipt | B/A | PASS helpers | NOT RUN | BLOCKED for billing-staff grant | Decision 01 |
| U08 | Buyer Bill-to-Bill | B/A | PASS helpers | NOT RUN | BLOCKED grant | Decision 01 |
| U09 | Current bill + excess | B/A | PASS helpers | NOT RUN | BLOCKED policy | Decision 07 |
| U10 | Apply prior credit | B/A | PASS unapplied path | NOT RUN | BLOCKED return-credit creation | Decision 07; unapplied apply reuse only |
| U11 | Issue Farmer Bill | F | PASS helpers | NOT RUN | PARTIAL permanent path | Temporary BLOCKED |
| U12 | Deselect farmer source | F | PASS helpers | NOT RUN | N/A until issue | |
| U13 | Farmer payment | F/A | PASS helpers | NOT RUN | BLOCKED grant | Decision 01 |
| U14 | Farmer Bill-to-Bill | F/A | PASS helpers | NOT RUN | BLOCKED grant | Decision 01 |
| U15 | Farmer advance | F/A | PASS helpers | NOT RUN | BLOCKED grant | Decision 01 |
| U16 | Apply farmer advance | F/A | PASS helpers | NOT RUN | BLOCKED grant | Decision 01 |
| U17 | Farmer cheque handover | F/A | PASS Phase 27 + helpers | NOT RUN | BLOCKED grant / physical | Decision 01 |
| U18 | Correct issued bill | H/C | PASS Phase 25 blockers | NOT RUN | BLOCKED settled path | Decision 05 + ADR 0016 |
| U19 | Cancel finalized bill | H/C | PASS Phase 25 | NOT RUN | BLOCKED if settled | Decision 05 |
| U20 | Reverse payment | H/C | PASS Phase 26 | NOT RUN | BLOCKED grant | Decision 01 |
| U21 | Reprint | H | PASS Phase 29 unit | NOT RUN | N/A non-financial | Physical print NOT RUN |
| U22 | Draft “return” (edit draft) | B | PASS helpers | NOT RUN | N/A | Not posted return |
| U23 | Buyer unpaid/partial return | B/R | PASS preview + commit-gate | NOT RUN | **BLOCKED** | Decisions 01/04/06/07; commit 409 PASS |
| U24 | Buyer paid return | B/R | PASS preview + gate | NOT RUN | **BLOCKED** | Decisions 06/07 |
| U25 | Farmer return before issue | F/R | PASS foundation | NOT RUN | **BLOCKED** posted path | Decision 04/06 |
| U26 | Farmer return after partial/advance | F/R | PASS gate | NOT RUN | **BLOCKED** | Decision 04 |
| U27 | Farmer return after full pay | F/R | PASS gate | NOT RUN | **BLOCKED** | Decision 04 |
| U28 | Deferred refund | R/A | PASS preview + 409 | NOT RUN | **BLOCKED** | Decisions 01/07 |
| U29 | Returned-stock resale | R/B | PASS preview + 409 | NOT RUN | **BLOCKED** | Decisions 01/06 |
| U30 | Returned-stock disposal | R | PASS preview + 409 | NOT RUN | **BLOCKED** | Decisions 01/06 |
| U31 | History and statements | H/Q | PASS helpers | NOT RUN | N/A read | |
| U32 | View report | Q | PASS Layout Q helpers | NOT RUN | BLOCKED grant for billing-staff default | Decision 01; cloud six IDs unavailable |
| U33 | Export/print report | Q | PASS wiring | NOT RUN | BLOCKED grant / physical | Decision 01 |
| U34 | Printer settings | S | PASS helpers | NOT RUN | N/A | Physical NOT RUN |
| U35 | Add buyer | P | PASS Phase 18 + 43C | NOT RUN | N/A | |
| U36 | View buyer | P | PASS | NOT RUN | N/A | |
| U37 | Edit buyer | P | PASS | NOT RUN | N/A | |
| U38 | Deactivate buyer | P | PASS | NOT RUN | N/A | |
| U39 | Add farmer | P | PASS Phase 17 + 43C | NOT RUN | N/A | |
| U40 | View farmer | P | PASS | NOT RUN | N/A | |
| U41 | Edit farmer | P | PASS | NOT RUN | N/A | |
| U42 | Deactivate farmer | P | PASS | NOT RUN | N/A | |
| U43 | Add vegetable/package | V | PASS Phase 19 + 43D | NOT RUN | N/A | |
| U44 | View catalog | V | PASS | NOT RUN | N/A | |
| U45 | Edit catalog / package rules | V | PASS | NOT RUN | BLOCKED financial posting of rent rule | Decision 02 |
| U46 | Deactivate catalog | V | PASS | NOT RUN | N/A | |
| U47 | Record daily expense | Q | PASS preview + 409 | NOT RUN | **BLOCKED** | Decisions 01/07 |

## Summary (all 47 flows)

| Metric | Count |
|---|---|
| Total required user flows | 47 |
| Passed (full live financial acceptance) | 0 |
| Failed | 0 |
| Blocked (decision / grant / settled policy) | 22 (U03 financial, U06 rent/rupee, U07–U10, U13–U20 grants/settled, U23–U30, U32–U33 grants, U45 posting, U47) |
| Not run (live Electron / operator) | 47 live walkthroughs |

Automated foundation helpers and commit-gate rejection tests passed where listed; they do **not** move a flow into financial acceptance PASS.

Original five user scenarios file remains missing (43A blocker). Narrative scenario acceptance: **BLOCKED**.
