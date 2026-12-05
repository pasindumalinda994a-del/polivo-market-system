# Phase 43M controlled rollout guide

**Date:** 2026-12-04  
**Status:** Stage 0 only is authorized by current evidence. Stages 1–3 are **BLOCKED** until Decisions 01–07 and live QA gates pass. Do not invent a remote per-stall feature flag if unsupported.

## Stage 0 — Internal development (current)

- Feature flag OFF by default (`isBillingStaffWorkspaceEnabled()`).
- Isolated development testing with synthetic fixtures.
- Automated suites recorded (Phase 42/43, billing-staff units).
- Operation-specific decision gates preserved (HTTP 409).
- Docs under `docs/billing-staff/phase-43m-*.md`.

**Stage 0 readiness:** YES for continued development. **Not** production.

## Stage 1 — Integrated QA stall (BLOCKED)

Prerequisites before starting:

- [ ] Decisions 01–07 approved and recorded
- [ ] Capability grants applied per approved matrix
- [ ] Commit gates unlocked only within approved scopes
- [ ] Isolated QA stall with backup
- [ ] U01–U47 walkthrough executed
- [ ] Financial + stock reconciliation filled with real values
- [ ] LAN, printer, sync, backup/restore executed

## Stage 2 — Approved pilot (BLOCKED)

After Stage 1 PASS and explicit owner rollout approval:

- Select one approved pilot stall
- Verify backup, versions, permissions, counters, balances, credits, advances, pending outbox
- Enable only approved workspace configuration
- Observe monitoring metrics for an owner-defined duration (do not invent duration)

Pilot checklist: guide §69 — all boxes currently unchecked for production use.

## Stage 3 — Controlled expansion (BLOCKED)

Only after explicit approval of pilot results. Use existing deployment process. Preserve tenant isolation and recovery readiness.

## Stop conditions (immediate)

See [phase-43m-rollback-guide.md](./phase-43m-rollback-guide.md) and guide §72. Unresolved mandatory financial decisions alone keep full production acceptance BLOCKED.

## Monitoring during pilot (when approved)

Reuse Phase 40 monitoring: local billing availability, financial errors, duplicates, reconciliation, document numbers, returns/stock consistency, outbox, sync, print, backup, recovery restrictions, Cashier errors, operator usability.
