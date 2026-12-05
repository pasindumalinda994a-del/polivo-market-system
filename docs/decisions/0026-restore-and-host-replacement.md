# 0026 — Restore and Host Replacement

- Status: Accepted
- Date: 2026-11-25

## Context and source

Phase 39 (`39-restore-and-host-replacement.md`) requires controlled database restoration and authoritative host replacement on Phase 38 backups and Phases 14/31–34 enrollment, sync, and reconciliation. Foundations: ADR 0021 (stream generation, host possession ingest), ADR 0023 (no force-sync / no invented cloud projection repair), ADR 0025 (encrypted artifacts, verify ≠ restore), ADR 0010/0013 (credentials and offline revoke lag).

Unresolved product items that remain acceptance blockers (not invented here): production retention/RTO/RPO, recovery-key custody procedure, live Storage download on enrolled hosts.

## Decision

1. **Control plane outside the live database.** Durable recovery job state, maintenance lock, and cutover progress live under a recovery root (`POLIVO_RECOVERY_ROOT` or `<credentialRoot>/recovery/`) plus cloud recovery-job rows for authority transfer. Local SQLite that will be replaced is never the sole journal. Service restart resumes from the journal; a timeout is never proof that an authority change failed — query durable cloud/local results first.

2. **Scenario matrix.** Support verification-only; existing-host current/older backup; replacement with old host accessible or unavailable; reject wrong-stall, unsupported-newer schema, corrupt/unauthenticated artifacts, and missing recovery key. Cloud unavailable allows isolated preparation but blocks authority transfer that requires cloud coordination. No “force restore and ignore differences.” Platform-wide cloud disaster recovery is a separate runbook, not stall restore.

3. **Capabilities.** Keep `backups.restore` for the restore UI gate. Add granular `recovery.inspect`, `recovery.prepare`, `recovery.authorize_restore`, `recovery.authorize_replace`, `recovery.cutover`, `recovery.view_diagnostics`, `recovery.cancel`. Enforce server-side. Replacement or unusable local auth uses current cloud ownership and a bound recovery authorization (job id, tenant/stall, backup identity+checksum, destination host, action, expected authority revision, expiry, single-use). No universal recovery password or platform-admin ownership bypass.

4. **Candidate isolation.** Decrypt/extract only into a unique staging directory. Open candidates only through the recovery subsystem with business APIs, outbox/config/backup workers, print, and enrollment side effects disabled. Forward-only migrate a disposable copy; never modify the encrypted source artifact; never downgrade or edit migration history. Reject schema newer than the running software. Failed migration discards/quarantines the candidate and retains the artifact.

5. **Assessment and reconciliation.** Classify equal verified prefix, candidate ahead, cloud ahead, old-host ahead, content/lineage conflict, or insufficient coverage. Matching cursors alone are not proof. **Cloud ahead:** reporting projections and incomplete retained events are not a reconstruct path (ADR 0021/0023). Detect and **block activation**; do not invent financial reconstruction. **Candidate ahead:** preserve original event IDs, groups, hashes, and lineage; upload only under recovery-authorized ingest. No LWW merge; no cursor skip/reset.

6. **Document numbering.** Never restart sequences at seeds; never blindly set `MAX(local)+1` on an incomplete snapshot. Derive a safe continuation only from verified surviving local documents plus cloud issuance evidence. If a safe floor cannot be proven, **block billing** until a later numbering-recovery ADR.

7. **Cutover.** Explicit operator confirmation bound to the validated plan; durable maintenance mode rejects financial mutations at the transaction boundary; drain/pause workers; close connections; preserve existing DB+WAL+SHM; promote candidate with crash-safe same-volume procedure; reopen in restricted recovery mode; never attach stale WAL to the candidate. Rollback: before authority transfer and before new business writes, abandon candidate / reopen prior DB only if authority remains valid. After authority transfer or new writes, do not auto-reactivate the old host or swap back; treat reversal as a new recovery operation.

8. **Host replacement.** Destination generates a new device key (Windows secure storage), new `installation_id` stream, and proves possession. Do not copy the old host private key. Atomic cloud authority update with expected `state_revision` fences the prior host and activates the destination so two hosts cannot both hold write authority (resolves revoked-host slot CR-11). Stream generation advances only via this authorized transition with an explicit predecessor relationship. Historical event lineage is not rewritten to the new host.

9. **Offline old host.** Cloud revocation cannot instantly disable an isolated host. Require explicit operator isolation attestation before replacement activation. Fail closed without claiming technical prevention of offline double operation. When a retired host returns: reject stale authority, show retired-host state, preserve divergent local data for investigation, do not auto-merge or erase.

10. **Access and terminals.** Before activation: invalidate restored sessions/refresh tokens/pending grants; refresh trusted access; apply revocations; re-establish auth epoch; require fresh sign-in. Terminals reconnect via existing trust workflow; reject stale sessions; quarantine pre-recovery pending mutations; no silent TLS trust by IP/hostname; no automatic replay of queued terminal actions.

## Reasoning

Restoration must not create two authoritative hosts, replay financial effects twice, reactivate revoked access, or silently discard newer transactions. Fail-closed cloud-ahead and numbering rules avoid inventing financial recovery that product has not approved. Separating the recovery journal from the replaced database makes cutover and crash recovery deterministic.

## Consequences

- Local migration `021` records post-cutover recovery receipts / auth-epoch markers inside the live DB after promote; job control remains primarily on the filesystem (+ cloud).
- Cloud migration updates capability allowlist, recovery jobs, host-replacement/fence RPCs, and authorized backup download sessions.
- Stall-service recovery subsystem + desktop guided Restore flow; ops guides for restore, drills, and cloud DR runbook.
- Production recovery readiness remains blocked until real drills, independent key custody, and Storage download are verified.

## Related implementation phases

- Phase 14 / ADR 0010 — device credential storage
- Phase 15 / ADR 0013 — offline access durations and revoke lag
- Phase 31 / ADR 0021 — cloud sync ingestion and stream generation
- Phase 34 / ADR 0023 — sync reconciliation (no invented projection repair)
- Phase 38 / ADR 0025 — backup artifacts
- Phase 39 — restore and host replacement
