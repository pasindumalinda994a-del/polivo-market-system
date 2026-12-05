# Phase 43M rollback guide

**Date:** 2026-12-04  
**Rule:** Prepare rollback before rollout. Do not use uninstall/reinstall as the only upgrade verification. Do not downgrade migrations automatically. Do not overwrite current financial data with an older backup as ordinary rollback.

## Immediate stop conditions

Stop new affected Billing Staff operations when:

- Financial records become inconsistent
- Duplicate financial posting is detected
- Incorrect official document numbering occurs
- Unauthorized financial access is detected
- Stock becomes inconsistent
- Required synchronization integrity fails
- Existing Cashier functionality is broken
- Recovery safeguards fail

## Workspace rollback (supported today)

1. Stop new affected workflow submissions.
2. Resolve pending or unknown financial operations.
3. Disable Billing Staff workspace: ensure `POLIVO_BILLING_STAFF_WORKSPACE` is unset and restart Desktop so `isBillingStaffWorkspaceEnabled()` is false.
4. Restore the approved legacy Cashier / left-rail interface.
5. Preserve all committed financial records.
6. Preserve pending synchronization events.
7. Verify financial reconciliation on remaining records.
8. Verify Cashier functionality.
9. Record the actual failure in the defect register.

## Application rollback

Deploy an older application version only if it is compatible with the upgraded database and newer financial record types (`023`–`027` and new return/expense tables). Otherwise use the approved forward-compatible maintenance or Phase 39 recovery path.

## Database rollback

- Do not automatically downgrade migrations.
- Do not discard committed transactions to simplify rollback.
- Use Phase 38/39 backup and restore procedures for disaster recovery only, never as a silent “undo last market day” tool over newer posts.

## Current rehearsal status

M64 Rollback rehearsal: **NOT RUN** (no pilot activation). Procedure documented for Stage 0 safe flag-off path.
