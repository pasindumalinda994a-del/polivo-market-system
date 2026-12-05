# Phase 43B acceptance checklist

**Date:** 2026-12-02  
**Phase status:** In progress. Not accepted.  
A box is checked only when this session produced the evidence named in [phase-43b-test-results.md](./phase-43b-test-results.md).

- [ ] Phase 43A is accepted. It is not. Decisions 01–07, the missing scenario file, the missing Test Cases Document, and live A-tests remain open.
- [x] `isBillingStaffWorkspaceEnabled()` is reused and still defaults off. The desktop main process passes the existing override only when `POLIVO_BILLING_STAFF_WORKSPACE=1`.
- [x] The workspace mounts only for a signed-in non-owner `billing_staff` session while that flag is on.
- [x] Six cards and recent lines are projected by `GET /billing-staff/dashboard`.
- [x] A partial settlement keeps one bill id on the paid and remaining cards. Covered by the domain test and the integration fixture.
- [x] Drafts are excluded from posted totals and have no bill number.
- [x] U01's read model and shell are recorded in the traceability matrix. The live U01 walkthrough is not run.
- [x] A recent row keeps sale id and sale line id. Rent displays Unavailable.
- [x] One popup shell is implemented. F10, F9, and Returns do not submit or mount the existing billing panel.
- [x] F4–F10 attach only on the Billing Staff workspace and detach on unmount. Ctrl shortcuts in `billing-shortcuts.ts` were not edited.
- [x] Failure, empty, and no-match copy are distinct. Future money and print states are fixtures.
- [x] Local readiness and cloud status are separate. Missing `sync.view` does not call `/sync/status`.
- [x] No capability was added to `BILLING_STAFF_DEFAULT_CAPABILITIES`.
- [x] The dashboard read does not insert sales, payments, ledger rows, document numbers, or outbox events in the integration fixture.
- [x] No schema migration was added.
- [ ] B04 live host, offline, and recovery behaviour. Not run.
- [ ] B10 live multi-terminal refresh. Not run.
- [ ] B14 dashboard performance against the Phase 43 dataset. Not run. Page size stays at the existing default 20 and maximum 100. No threshold was invented.
- [ ] Electron click-through of `pnpm dev:desktop`. Not run.
- [x] Phase 43C was not started.
- [x] No commit was created.

Acceptance stays partial while 43A decisions and the live checks above are open. A checkpoint needs an explicit request.
