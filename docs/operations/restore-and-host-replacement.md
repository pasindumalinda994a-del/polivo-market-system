# Restore and host replacement

Phase: 39 — Restore and host replacement  
Implementation: [39-restore-and-host-replacement.md](../implementation/39-restore-and-host-replacement.md)  
Decision: [0026-restore-and-host-replacement.md](../decisions/0026-restore-and-host-replacement.md)

Related: [local-and-cloud-backups.md](./local-and-cloud-backups.md), [backup-key-management.md](./backup-key-management.md), [recovery-drill.md](./recovery-drill.md), [cloud-disaster-recovery.md](./cloud-disaster-recovery.md)

## What this covers

Controlled restoration of an authenticated Phase 38 backup into an isolated candidate database, assessment against cloud history, maintenance cutover on the same host, or authoritative host replacement with new device credentials.

## Beginner operator steps

1. **Prepare** — Confirm the stall identity, recovery-key access (independent of the old Windows account when replacing a host), and that you have the correct backup.
2. **Choose scenario** — Verification only; existing-host restore; or replacement (old host accessible / unavailable).
3. **Select backup** — Prefer the newest verified artifact for that stall. Wrong-stall backups are rejected.
4. **Prepare & assess** — Desktop Backup → Restore: decrypts into an isolated candidate, migrates forward only, and produces a plain-language assessment (known missing data vs unknown coverage).
5. **Read the assessment** — “Candidate verified” is **not** “ready to resume billing.” Cloud ahead without reconstructable retained events **blocks** activation. Numbering that cannot be proven safe **blocks billing**.
6. **Replacement only** — Stop and isolate the old host. Attest isolation in the UI. Cloud revoke cannot instantly disable an offline host.
7. **Confirm plan → cutover → activate** — Bound to the plan fingerprint. Cutover preserves the prior DB+WAL/SHM, installs the candidate, invalidates restored sessions, and requires fresh sign-in.
8. **Reconnect terminals** — Use the trusted host workflow; do not trust the same IP/hostname alone; do not auto-replay queued terminal actions.
9. **Verify totals** — Bills, balances, statements, and reports against pre-recovery notes. Confirm sync does not duplicate transactions.
10. **Interrupted recovery** — Restart the stall service; the recovery journal outside the live DB resumes. Do not use a generic “retry everything.” Query durable job/authority state first.

## Capabilities

- `backups.restore` — Restore UI gate
- `recovery.inspect` / `recovery.prepare` / `recovery.authorize_restore` / `recovery.authorize_replace` / `recovery.cutover` / `recovery.view_diagnostics` / `recovery.cancel`

Host replacement also requires current **cloud owner** authorization (`POST /api/recovery/host-replace`). Do not depend only on credentials restored from the backup.

## Environment

| Variable | Purpose |
| --- | --- |
| `POLIVO_RECOVERY_ROOT` | Absolute recovery journal / candidate root (optional; defaults to `<credentialRoot>/recovery`) |

## What is not supported

- Force restore / ignore differences
- Reconstructing missing local financial history from reporting projections alone
- Copying the old host private key or DPAPI files
- Platform-wide cloud PITR as a substitute for stall restore (see cloud DR runbook)

## Acceptance gaps (honest)

Live enrolled-host download, independent recovery-key custody, second Windows host replacement drill, and terminal reconnection drills may remain **PENDING** until configured. Do not claim production recovery readiness without those results.
