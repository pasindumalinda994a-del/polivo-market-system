# 0025 — Local and Cloud Backup Workflows

- Status: Accepted
- Date: 2026-11-24

## Context and source

Phase 38 (`38-local-and-cloud-backup-workflows.md`) requires consistent SQLite snapshots, encrypted artifacts, local and cloud destinations, scheduling/retention/verification, and operator status—without production restore (Phase 39). Foundations: ADR 0007 (`node:sqlite` / `sqlite.backup`), ADR 0010 (credentials outside SQLite), Phases 31–34 host possession auth. Open product items: production retention/RTO/RPO and recovery-key custody remain unresolved in the progress tracker.

## Decision

1. **Snapshot mechanism.** Use `import { backup } from "node:sqlite"` against the live authoritative connection. Do not copy live `.sqlite`/`-wal`/`-shm` with ordinary filesystem copy.

2. **Package format.** Versioned encrypted package `polivo-backup-v1`: AES-256-GCM ciphertext over a tar-like payload (SQLite snapshot + internal manifest JSON). Authenticated associated data binds backup id, tenant id, stall id, and format version. External header carries only decryption/routing/validation minimums (format version, backup id, recovery-key id, ciphertext size, ciphertext SHA-256).

3. **Recovery keys.** Data-encryption key (DEK) is wrapped by a passphrase-derived key via Node `scrypt` (same family as staff verifiers). Recovery must remain possible after original Windows-account loss. Operational unwrap cache may use DPAPI/`SecureStorageAdapter`; never store an unprotected recovery key beside the artifact; never export device authentication private keys for portability. Production readiness is blocked until operator custody procedure is approved.

4. **Policy.** Validated policy contracts support destinations, cadence, windows, retries, disk thresholds, retention, verification frequency, and freshness thresholds. No silent production retention/RTO/RPO defaults. Until configured, show “Backup policy configuration required.” and disable destructive pruning.

5. **Cloud upload.** Private Supabase Storage bucket `stall-backups`. Host Ed25519 possession authorizes upload sessions bound to tenant/stall/host/backup id/size/checksum; server selects object path; finalize verifies size/checksum then commits catalog. Credentials stay on the web server. Prefer signed direct upload; do not treat ETag as SHA-256 unless the provider guarantees it.

6. **Capabilities.** `backups.view`, `backups.create`, `backups.manage_policy`, `backups.manage_destinations`, `backups.verify`, `backups.prune`, and existing `backups.restore` (Phase 39 restore UI only). Enforce in stall-service and cloud; no Restore button in Phase 38.

7. **Boundaries.** Local artifact success and cloud delivery are tracked separately. Sync is not backup. Cloud platform DB protection is documented separately and is not stall recovery. Isolated verification may decrypt and open a snapshot offline; it must not restore over production or contact production APIs.

## Reasoning

Operators need recoverable off-host copies of unsynchronized financial data. Using the official backup API preserves consistency under WAL. Separating recovery custody from host DPAPI avoids unusable backups after host loss. Explicit “policy required” avoids inventing retention that product has not approved.

## Consequences

- Local migration `020` stores policy, jobs, artifact catalog, destinations, verification results, retention holds, and a backup-job lock.
- Cloud migrations add capability allowlist updates, backup catalog tables, upload-session RPCs, and Storage bucket notes.
- Desktop Backup workspace surfaces status and authorized actions without Restore.
- Ops guides document coverage gaps, key custody blockers, and Phase 39 inputs.
- Live enrolled-host upload, off-host media, and recovery-key custody remain acceptance blockers until configured.

## Related implementation phases

- Phase 09 / ADR 0007 — local SQLite driver
- Phase 14 / ADR 0010 — device credential storage
- Phase 31–34 — host possession authentication patterns
- Phase 38 — local and cloud backup workflows
- Phase 39 — restore and host replacement
