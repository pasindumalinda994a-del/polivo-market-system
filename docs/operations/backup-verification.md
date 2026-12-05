# Backup verification

Phase: 38 — Local and cloud backup workflows  
Related: [local-and-cloud-backups.md](./local-and-cloud-backups.md), [backup-key-management.md](./backup-key-management.md)

## Verification vs restoration

Verification proves an artifact can be decrypted and that a snapshot opens with structural integrity checks. It does **not** restore over the live database, recreate a host, or reconcile sync identities. Full host recovery drills belong to Phase 39.

## Verification levels (Phase 38)

1. **Local artifact created and checked** — encrypted artifact published; ciphertext hash recorded.
2. **Cloud object verified** — catalog finalize after size/checksum checks (Storage configured).
3. **Downloaded and decrypted successfully** — package opens with the intended recovery key.
4. **Database integrity verified** — isolated temp extract; `PRAGMA integrity_check`; foreign-key check; manifest boundaries readable.

Phase 38 may establish the first four. A full recovery drill is **not** claimed from checksum or SQLite integrity alone.

## Isolated verification rules

- Extract into a temporary directory with size/path limits.
- Reject unsafe paths, unexpected links, and excessive expansion.
- Do not start the application service, sync workers, print jobs, or payments.
- Do not contact production APIs during local integrity verification.
- Clean up temporary files after the run.
- Record success/failure with redacted diagnostics (no keys, no raw staff secrets).

## Operator UI language

Use precise status phrases:

- “Local backup created.”
- “Cloud upload pending.”
- “Cloud object verified.”
- “Recovery verification failed.”
- “Backup policy configuration required.”

## Warning for Phase 39

Restoring an older database can also restore old sessions, permissions, device state, and synchronization checkpoints. Phase 39 must reconcile those safely before operational use.
