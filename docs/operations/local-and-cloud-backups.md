# Local and cloud backups

Phase: 38 — Local and cloud backup workflows  
Implementation: [38-local-and-cloud-backup-workflows.md](../implementation/38-local-and-cloud-backup-workflows.md)  
Decision: [0025-local-and-cloud-backup-workflows.md](../decisions/0025-local-and-cloud-backup-workflows.md)

Related: [backup-key-management.md](./backup-key-management.md), [backup-verification.md](./backup-verification.md), [restore-and-host-replacement.md](./restore-and-host-replacement.md), [recovery-drill.md](./recovery-drill.md)

## What each backup contains

Encrypted `polivo-backup-v1` artifacts include:

- A consistent SQLite snapshot of the authoritative stall database (via `node:sqlite` `backup()`).
- An internal manifest (tenant/stall/host/stream identity, schema version, snapshot times, outbox/sync/config boundaries, file inventory hashes).

Committed financial records, openings, corrections, payments, allocations, local staff configuration, document numbering, audit records, unsynchronized outbox events, and sync checkpoints that exist in SQLite are included.

## What is excluded

- Temporary files, caches, crash dumps, application binaries.
- Provider service-role credentials, raw private keys, reusable enrollment grants.
- Device authentication private keys (never exported for backup portability).

## Destinations

| Kind | Purpose | Notes |
| --- | --- | --- |
| Local | Encrypted artifact under `POLIVO_BACKUP_ROOT` or `<db-dir>/backups` | Same disk as the live DB does **not** protect against host disk failure |
| Off-host | Copy of the encrypted artifact to a configured absolute root | Configure separately; failures do not invalidate a verified local artifact |
| Cloud | Private Supabase Storage bucket `stall-backups` via host upload session | Desktop **Retry cloud upload** runs authorize → PUT → finalize on the host. Requires enrolled host, authorize/finalize URLs, and `POLIVO_BACKUP_STORAGE_CONFIGURED` for a real signed URL (otherwise a clear config error). Catalog committed only after finalize. |

## Schedules

The stall-service backup worker runs without an open desktop window. Automatic cadence comes from the configured policy (`automaticCadenceMinutes`). Missed windows coalesce into bounded catch-up (one job), not a storm of every missed interval. Overlapping snapshots are prevented by a durable backup-job lock.

Until a policy is configured, the UI shows **Backup policy configuration required.** and destructive pruning is disabled. Authorized owners (`backups.manage_policy`) can use Desktop **Configure backup policy** to save a local-only starter policy (artifacts under `POLIVO_BACKUP_ROOT` or `<db-dir>/backups`). That step does not configure off-host/cloud destinations, invent production retention/RTO/RPO, or complete recovery-key custody.

## Who can access

Capabilities (stall-service enforced):

- `backups.view` — workspace status
- `backups.create` — back up now / retry cloud upload
- `backups.manage_policy` — policy and pin/unpin
- `backups.manage_destinations` — destination management
- `backups.verify` — isolated verification
- `backups.prune` — retention prune workflow
- `backups.restore` — Phase 39 Restore UI gate (see [restore-and-host-replacement.md](./restore-and-host-replacement.md); also `recovery.*` caps)

Cloud upload endpoints use enrolled-host Ed25519 possession (`/api/backup/upload/*`), Clerk-exempt. Web members cannot download another stall's backups through these host routes.

## Environment

| Variable | Purpose |
| --- | --- |
| `POLIVO_BACKUP_ROOT` | Absolute local artifact root (optional; defaults beside the DB) |
| `POLIVO_BACKUP_UPLOAD_AUTHORIZE_URL` | Host authorize URL (defaults from ingest origin) |
| `POLIVO_BACKUP_UPLOAD_FINALIZE_URL` | Host finalize URL |
| `POLIVO_BACKUP_ALLOW_DEV_POLICY_FIXTURE` | Dev-only: allow labeled development policy fixture |
| `POLIVO_BACKUP_STORAGE_CONFIGURED` | Web: enable Supabase signed upload URLs for `stall-backups` |

## Cloud platform protection (separate)

Stall backups do **not** replace cloud platform protection. Operators must account separately for:

- Tenant/membership records, enrollment/revocation, configuration revisions
- Sync inbox/receipts/projections, administrative audit, backup catalog metadata
- Storage objects (bucket lifecycle/versioning if approved)
- External identity-provider (Clerk) dependencies

Record provider status as one of: **Verified configured**, **Configuration pending**, **Unsupported**, or **Not yet verified**.

Do not assume a subscription tier or PITR feature is enabled without verification.

Restoring cloud enrollment, membership, or revocation records to an earlier point creates security and synchronization concerns that Phase 39 must address.

## Failed backups

- Failed attempts do not invalidate prior successful artifacts.
- Local success with failed upload remains a valid local backup (“Cloud upload pending.”).
- Destination failures are shown separately — never collapsed into a single green indicator.
- Low disk: do not delete the live database, audit trail, or pending outbox to make space.

## Phase 39 inputs

See the artifact format, recovery-key interface, verification tooling, and known limitations in the decision record and companion ops guides. Full host recovery drills belong to Phase 39.
