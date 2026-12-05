# Phase 43D acceptance checklist

**Date:** 2026-12-03  
**Implementation:** incomplete for acceptance.  
**Acceptance:** blocked.  
**Financial rollout:** blocked until Decision 02 and Decision 03 are accepted.

- [x] Existing vegetable and package-type services are reused.
- [x] F5 still opens the catalog popup inside the existing dialog.
- [x] Layout V is implemented as `BillingStaffCatalogPopup`. Live Electron confirmation is not run.
- [x] Vegetable and package create, update, and deactivate stay on the existing routes.
- [x] Referenced catalog rows are deactivated, not deleted.
- [x] Vegetable-specific deduction and rent can be saved.
- [x] Missing rules are rejected. Explicit zero is allowed only when saved.
- [x] Negative net weight is rejected by the preview.
- [x] Buyer and farmer preview values share one net weight. Commission uses `calculateCommission`.
- [x] Nearest-rupee rounding is unit-tested and marked non-authoritative.
- [ ] Ledger rounding residual is unresolved (Decision 03).
- [x] Preview does not create financial records in the integration test.
- [x] Historical sale lines are not rewritten and are not backfilled.
- [x] No new capability is granted. The flag stays default-off.
- [ ] Cashier workflows were not re-run live. Their code paths were not edited.
- [ ] Synchronization was not pushed or exercised live.
- [ ] Backup and restore were not run.
- [ ] LAN conflict was not run on two terminals.
- [ ] Manual QA checklist in the guide was not clicked through in Electron.
- [ ] Phase 43D is not accepted.

Phase 43E can use the preview contract for vegetable selection, package selection, gross weight, quantity, and rent display. It must not post a bill with the new rule or the nearest-rupee total until Decision 02 and Decision 03 are accepted.
