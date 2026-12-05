# Recovery drill

Phase: 39 — Restore and host replacement  
Related: [restore-and-host-replacement.md](./restore-and-host-replacement.md), [local-and-cloud-backups.md](./local-and-cloud-backups.md)

Use a **development stall** and synthetic financial records. Do not run these drills against production data as part of routine implementation.

## Drill A — backup and same-host recovery

1. Create sales, payments, and a correction.
2. Leave a known event unsynchronized.
3. Create and verify a Phase 38 backup.
4. Record expected financial totals and event identities.
5. Prepare a recovery candidate (Desktop Restore or recovery APIs).
6. Confirm preserved unsynchronized data.
7. Run assessment / reconciliation.
8. Perform controlled test cutover.
9. Sign in with refreshed access.
10. Compare bills, balances, statements, and reports.
11. Verify synchronization does not duplicate transactions.

## Drill B — older backup

1. Create a backup.
2. Commit additional transactions; synchronize some of them.
3. Attempt recovery from the older backup.
4. Confirm missing history is detected.
5. Confirm activation remains blocked when complete replay is unsupported (current policy: no inventing reconstruction from reporting projections).

## Drill C — replacement host (often PENDING)

1. Prepare a second Windows host with independent recovery-key access.
2. Stop and isolate the old host; attest isolation.
3. Restore the candidate on the replacement.
4. Enroll with a newly generated protected key (do not copy DPAPI files).
5. Transfer authority via the recovery protocol / owner host-replace API.
6. Reconnect a terminal through trusted setup; verify fresh staff access.
7. Complete a new test sale; verify numbering and cloud parity.
8. Reconnect the retired host under control; confirm its cloud writes are rejected.

Mark Drill C **PENDING** when a second Windows host, DPAPI reopen, or live enrollment is unavailable.

## Drill D — cloud artifact recovery (often PENDING)

1. Upload a Phase 38 encrypted backup to private Storage.
2. Retrieve it through authorized private download (`/api/backup/download/authorize`).
3. Restore on an isolated recovery host.
4. Validate data and key portability.
5. Record actual recovery duration and snapshot age.

Mark Drill D **PENDING** until `stall-backups` Storage and live enrolled-host download are configured.

## Record after every drill

- Recovery source and checksum
- Validated financial boundary
- Old and new host identities
- Authority transition
- Missing or reconstructed history (or blocked)
- Verification results
- Actual recovery duration
- Remaining acceptance gaps

Retain superseded databases and divergent evidence per retention policy. Do not immediately delete the only surviving copy of divergent data.
