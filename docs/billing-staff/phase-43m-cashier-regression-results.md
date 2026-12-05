# Phase 43M Cashier regression results

**Date:** 2026-12-04  
**Scope:** Cashier redesign is out of scope. Verify existing Cashier against Phase 43A baseline. Do not change Cashier shortcuts.

| Area | Status | Notes |
|---|---|---|
| Cashier Dashboard / navigation | NOT RUN live | Architecture: cashier does not mount Billing Staff workspace |
| Ctrl keyboard shortcuts | PASS (inspect + unit) | Billing Staff F4–F10 scoped to workspace mount only |
| Buyer / farmer / payments / corrections / reports / print | NOT RUN live Electron | Services reused; no intentional Cashier UI change in 43A–43M |
| Permissions unchanged | PASS inspect | No grant removals for cashier in 43M |
| Feature flag OFF | PASS unit | Legacy screens remain |
| Feature flag ON + Cashier sign-in | PASS unit | Cashier stays on legacy shell |
| M56 Cashier regression | NOT RUN full manual | Automated shell isolation PASS |

Cashier regression acceptance: **PARTIAL** (unit isolation) / **NOT RUN** (full operator checklist). No Cashier FAIL observed in automated suites.
