# Phase 43F acceptance checklist

**Date:** 2026-12-03  
**Status:** Not accepted.

## Implementation present

- [x] Finish / Finish + Print controls on Layout B
- [x] Confirmation uses ADR 0003 preview totals with Received Now = 0
- [x] Finalize reuses Phase 22 `finalizeDraft` + recovery
- [x] Posted Layout B for new finalize and dashboard `billId` reopen
- [x] Print via Phase 29 `PrintActions` after commit
- [x] Temporary finalize blocked in UI
- [x] Decisions 02/03 packaging rent and nearest-rupee not posted
- [x] No new capability grants / migrations
- [x] Flag remains default-off

## Still required for acceptance

- [ ] Electron smoke: registered-party Finish → unpaid T bill
- [ ] Electron smoke: Finish + Print and safe print retry
- [ ] Duplicate / concurrent finalize protection live check
- [ ] Dashboard draft→posted refresh live check
- [ ] Farmer source entitlement visible on Card after finalize
- [ ] LAN host-down / offline host-up checks
- [ ] Backup/restore of posted bill
- [ ] Cashier regression click-through
- [ ] Phase 43A–43E acceptance (still open)
- [ ] Decision 02 / 03 owner resolution before packaging/rounding posting
- [ ] Temporary-identity financial path decision before enabling temp finalize

Do not mark unrun live checks PASS.
