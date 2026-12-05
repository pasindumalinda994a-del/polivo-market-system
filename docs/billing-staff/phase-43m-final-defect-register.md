# Phase 43M final defect register

**Date:** 2026-12-04  
**Rule:** Do not invent defects. Record blockers and known gaps honestly.

## Critical / high — open blockers (acceptance)

| ID | Severity | Summary | Status |
|---|---|---|---|
| D-01 | High (acceptance) | Decisions 01–07 unresolved; financial posts gated | Open — owner approval required |
| D-02 | High (acceptance) | No Billing Staff capability grants for payments/reports/corrections/export | Open — Decision 01 |
| D-03 | High (acceptance) | Decision 03 CONFLICT with ADR 0003 nearest-rupee | Open — owner ADR |
| D-04 | High (acceptance) | Settled-party correction path blocked (Decision 05 / ADR 0016) | Open |
| D-05 | High (acceptance) | Returned stock cost / P/L undetermined (Decision 06) | Open |
| D-06 | Medium (docs) | Original five user scenarios file missing | Open since 43A |
| D-07 | Medium (docs) | Separate Test Cases Document missing | Open since 43A |
| D-08 | Medium (ops) | Cloud migrations `20261202190000` / `20261203140000` not pushed | Open since 43C/43D |
| D-09 | Medium (ops) | Cloud copies of six 43L report IDs return `data_unavailable` | Documented incomplete |
| D-10 | Medium (QA) | Electron / LAN / print / sync / backup / installer NOT RUN for 43A–43M | Open |

## Defects introduced by 43M code changes

None. Phase 43M did not unlock gates and did not introduce a non-policy code fix requiring a defect ticket. Automated Phase 42/43 and billing-staff suites PASS.

## Resolved in 43M

None previously filed as code defects; documentation and evidence packs created.

## Approved remaining limitations (until decisions)

- Feature flag default OFF
- HTTP 409 on gated commits
- Temporary identity financial writes rejected
- Package rent / nearest-rupee preview-only
- Profit/loss text **Not yet determined**
