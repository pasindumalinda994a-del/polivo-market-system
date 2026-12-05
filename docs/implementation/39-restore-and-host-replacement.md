# 39-restore-and-host-replacement.md

## Objective

Implement controlled database restoration and authoritative host replacement for the Polivo Market System.

Build on Phase 38 backups and the existing enrollment, synchronization, access-control, and reconciliation systems.

Support:

- Inspecting a backup before restoration.
- Restoring into an isolated candidate database.
- Validating and migrating the candidate.
- Recovering on the existing host.
- Replacing a failed or retired host.
- Reconciling restored data with cloud history.
- Preserving financial identities and document numbers.
- Re-establishing trusted staff and terminal access.
- Resuming operations only after explicit readiness checks.

Restoration must not create two authoritative hosts, replay financial effects twice, reactivate revoked access, or silently discard newer transactions.

Implement the workflows and tests. Do not perform an actual production restore as part of this implementation task.

---

## 1. Review existing code and recovery assumptions

Read:

- Repository instructions and Cursor rules.
- Architecture and security decisions.
- Financial domain rules.
- Local database migrations.
- Device enrollment and host authorization.
- Local staff authentication and session handling.
- Terminal trust and service connection.
- Cloud ingestion and outbox processing.
- Configuration and access synchronization.
- Reconciliation and recovery interfaces.
- Platform and stall administration.
- Phase 38 backup format, encryption, verification, and operational documentation.

Inspect the actual Phase 38 implementation, including any applicable ADR and migrations.

Reported Phase 38 local verification does not establish live cloud recovery or recovery-key custody.

Identify:

1. Backup format and supported versions.
2. Supported database schema versions.
3. How host identity differs from historical event identity.
4. Cloud ingestion generation and cursor rules.
5. Whether retained cloud events can reconstruct complete local transactions.
6. Whether local event history remains available after acknowledgement.
7. How document numbering survives restoration.
8. Where sessions, device trust, and configuration revisions are stored.
9. Which process can safely stop and replace the service database.
10. Which recovery policies remain unresolved.

Mark this phase `IN_PROGRESS`.

Record the recovery protocol in an ADR before implementing activation behavior.

Do not invent missing financial recovery rules.

---

## 2. Define supported recovery scenarios

Implement an explicit scenario matrix.

| Scenario | Required behavior |
| --- | --- |
| Verification only | Extract and inspect an isolated candidate; leave operations unchanged |
| Existing host, current backup | Restore under maintenance control and reconcile before reopening |
| Existing host, older backup | Detect and recover or block missing history |
| Replacement host, old host accessible | Quiesce old host, preserve latest data, transfer authority |
| Replacement host, old host unavailable | Validate available backup, fence old authority, assess missing history |
| Wrong-stall backup | Reject |
| Unsupported newer schema | Reject until compatible software is available |
| Corrupt or unauthenticated artifact | Reject |
| Missing required recovery key | Block without bypass |
| Cloud unavailable | Permit isolated preparation; block authority transfer requiring cloud coordination |

Do not treat a backup from another stall as a data-import shortcut.

Do not implement a “force restore and ignore differences” action.

Keep platform-wide cloud disaster recovery separate from routine stall restoration.

---

## 3. Preserve recovery invariants

Enforce these rules:

- Only one host may hold current cloud-authorized write authority for a stall.
- A restored candidate starts in recovery mode.
- Recovery mode disables business writes and ordinary background side effects.
- Finalized financial records retain their original identities and values.
- Existing events retain their original IDs, hashes, ordering, and transaction grouping.
- Restoration itself creates no sale, payment, opening balance, or reversal.
- Replaying accepted history must not apply financial effects twice.
- An older snapshot cannot overwrite newer cloud financial history.
- Restored access records are not automatically current authorization.
- Missing data must be reported, not inferred from balances.
- Document numbers already issued must not be reused.
- A new host receives new device credentials.

Do not create a fresh tenant or stall to work around a recovery conflict.

---

## 4. Define recovery authorization

Reuse the established capability and ownership model.

Separate permissions for:

- Inspecting backup metadata.
- Preparing a candidate.
- Authorizing restoration.
- Authorizing host replacement.
- Committing a cutover.
- Viewing recovery diagnostics.
- Cancelling an uncommitted recovery.

Validate authorization server-side.

For replacement or an unusable local authentication database, use current cloud ownership and the approved recovery authorization path.

Do not depend exclusively on credentials restored from the backup.

Bind recovery authorization to:

- Recovery job ID.
- Tenant and stall.
- Backup identity and checksum.
- Intended destination host.
- Requested action.
- Expected current authority revision.
- Expiry and single-use semantics.

Recheck current authorization at sensitive transitions.

Do not introduce a universal recovery password, public admin bootstrap, or direct-SQL ownership bypass.

If the owner cannot authenticate, use the documented identity-recovery process. Do not silently grant platform administrators ownership.

---

## 5. Build a durable recovery state machine

Use a durable recovery job with states covering:

- Requested.
- Artifact acquired.
- Artifact verified.
- Candidate prepared.
- Candidate migrated.
- Data reconciliation required.
- Ready for cutover.
- Maintenance entered.
- Authority transfer pending.
- Database installed.
- Access refresh pending.
- Final validation.
- Activated.
- Blocked.
- Failed.
- Cancelled.

Adapt names to repository conventions.

Persist recovery control state outside the database that will be replaced.

Record:

- Actor and authorization.
- Source artifact identity.
- Candidate and destination identities.
- Expected authority revision.
- Validation results.
- Reconciliation evidence.
- Cutover progress.
- Failure stage.
- Allowed next actions.

Local filesystem changes and cloud authority changes cannot share one database transaction.

Implement a resumable protocol with explicit recovery for each interruption point.

Never interpret a timeout as proof that an authority change failed.

Query the durable result before retrying or compensating.

---

## 6. Acquire and inspect the backup safely

Reuse Phase 38 artifact validation and decryption.

Support:

- An authorized local artifact.
- An authorized off-host artifact.
- A private cloud artifact through the approved download flow.

Validate:

- Format version.
- Artifact size.
- Authenticated encryption.
- Manifest identity.
- File hashes.
- Tenant and stall.
- Source schema and application compatibility.
- Required companion files.
- Storage and extraction limits.

Reject unsafe paths, unexpected links, and archive expansion beyond configured limits.

Never write directly into the production database directory while extracting.

Do not accept arbitrary remote URLs for recovery downloads.

Keep recovery keys out of:

- Renderer state where avoidable.
- Command-line arguments.
- Logs.
- Audit payloads.
- Browser storage.
- Diagnostic bundles.

Use the approved secure key-access mechanism.

---

## 7. Prepare and validate the candidate database

Restore into a unique restricted staging directory.

Open the candidate only through the recovery subsystem.

Disable:

- Business APIs.
- Outbox workers.
- Configuration acknowledgements.
- Backup scheduling.
- Print dispatch.
- Payment integrations.
- Automatic enrollment.
- Any other external side effects.

Run:

- SQLite integrity checks.
- Foreign-key checks.
- Schema validation.
- Stall identity validation.
- Financial invariants.
- Document identity and sequence checks.
- Outbox transaction-group consistency.
- Snapshot boundary checks.

Compare totals using the existing exact arithmetic and report semantics.

Do not recalculate historical commissions using current rules.

Do not turn farmer bill grouping into new liabilities.

Preserve cheque payments according to the established handover rule.

A candidate that opens successfully is not yet approved for activation.

---

## 8. Migrate the candidate without changing the source backup

Preserve the original encrypted artifact unchanged.

Use forward-only migrations against a disposable candidate copy.

Before migrating:

- Confirm the source schema is supported.
- Check available disk space.
- Record the migration plan.
- Preserve a recoverable pre-migration candidate if needed.

After migrating:

- Re-run integrity and domain checks.
- Verify financial identities and values remain intact.
- Verify audit and outbox compatibility.
- Record the resulting schema version.

Reject databases newer than the running software supports.

Do not downgrade a database or edit migration history to make it appear compatible.

If migration fails, discard or quarantine the failed candidate and retain the original artifact.

---

## 9. Assess the recovery point and missing history

Produce a recovery assessment containing:

- Backup snapshot boundaries.
- Latest recoverable old-host boundaries, if available.
- Cloud committed transaction-group boundaries.
- Retained event coverage.
- Configuration and access revisions.
- Document numbering evidence.
- Known unsynchronized records.
- Unknown or unrecoverable intervals.

Compare both ordering and content identity.

Matching cursor numbers alone do not prove matching data.

Distinguish:

1. Candidate and cloud agree at a verified common prefix.
2. Candidate contains additional valid unsynchronized transactions.
3. Cloud contains transactions absent from the candidate.
4. The old host contains newer unsynchronized transactions.
5. Sources disagree on event content or lineage.
6. Coverage is insufficient to establish completeness.

Do not declare zero data loss merely because the backup decrypted successfully.

State known missing transactions separately from intervals where the number of missing transactions is unknown.

---

## 10. Reconcile restored data with cloud history

Reuse Phase 34 reconciliation mechanisms.

### Candidate contains events not yet accepted by cloud

Preserve their original:

- Event IDs.
- Transaction-group IDs.
- Source lineage.
- Sequence values.
- Payloads and hashes.

Upload only through the approved recovery authorization and ingestion path.

A replacement host may transport historical events only if the server explicitly authorizes that source lineage.

Do not rewrite historical events to pretend they originated on the new host.

### Cloud is ahead of the candidate

Recover missing local transactions only if retained authoritative records are sufficient to reconstruct all required local state deterministically.

A reporting projection is not automatically sufficient.

If complete replay is supported:

- Validate continuous coverage and dependencies.
- Apply complete transaction groups.
- Preserve identities and recorded values.
- Prevent duplicate outbox creation.
- Validate resulting local and cloud parity.

Otherwise block activation and explain which newer backup, old-host data, or reviewed recovery procedure is required.

### Cloud acknowledgement is behind or ahead

Reconcile acknowledgements against verified server receipts.

Do not advance local cursors to skip missing data.

Do not reset cloud cursors to match an older backup.

### Content or lineage conflict

Quarantine the conflict and produce a diagnostic.

Do not merge financial histories using last-write-wins.

---

## 11. Protect document numbering and idempotency

A restored sequence may be older than already issued documents.

Before enabling billing, establish a safe continuation using verified surviving records and the approved numbering model.

Check:

- Farmer bill numbers.
- Buyer bill numbers.
- Payment and receipt identifiers where applicable.
- Idempotency records.
- Document-to-financial-obligation relationships.
- Cloud and old-host evidence of later issuance.

Do not restart farmer or trader sequences at their initial values.

Do not blindly set a sequence from the maximum value in an incomplete snapshot.

Where the existing architecture cannot prove a safe continuation, block billing until a documented numbering recovery decision is made.

Preserve request idempotency evidence needed to handle client retries.

A terminal retry after recovery must not create a duplicate sale because the restored database lost the original request record.

---

## 12. Implement controlled maintenance and database cutover

Before replacing the live database:

1. Present the validated recovery plan.
2. Obtain explicit operator confirmation bound to that plan.
3. Enter durable maintenance mode.
4. Reject new financial mutations.
5. Drain or finish in-flight transactions.
6. Pause background workers.
7. Close all database connections.
8. Preserve the existing database and associated files when available.
9. Install the validated candidate.
10. Reopen in restricted recovery mode.
11. Run final checks before enabling normal operations.

The final mutation gate must be enforced at the transaction boundary, not only in the UI.

Use the stall-service lifecycle or a narrowly scoped recovery runner.

Do not add a second general-purpose process that opens the active database concurrently.

Handle SQLite WAL and SHM files as part of the stopped database's file set.

Never attach stale WAL files from the old database to the restored candidate.

Use a crash-safe same-volume promotion or equivalent documented procedure.

Keep the recovery journal and maintenance lock effective across service restarts.

Do not run `db:init`, reset commands, or destructive schema setup against an existing stall.

---

## 13. Transfer host authority safely

Implement replacement as a coordinated transition using the existing device-enrollment model.

The destination host must:

- Generate its own device key.
- Store credentials through the approved Windows secure-storage path.
- Prove possession during enrollment.
- Be bound to the intended recovery job and stall.

Do not copy the old host's private key or DPAPI-protected credential files.

Use an atomic cloud authority update with an expected revision or equivalent concurrency control.

Ensure competing replacement requests cannot both become authoritative.

Define separate concepts for:

- Historical event lineage.
- Current authorized uploading device.
- Current business-write authority.
- Any new stream or authority generation.

Do not automatically reset event sequence values when the physical host changes.

A new generation, if required, needs an explicit verified predecessor relationship and ingestion support.

Fence the previous host at the cloud transaction commit boundary.

Recheck authority when applying sync groups, publishing configuration acknowledgements, and finalizing backup uploads where relevant.

---

## 14. Address the offline old-host limitation

Cloud revocation cannot instantly disable an isolated host.

Make this limitation explicit in the replacement workflow.

Require evidence that the old host has been stopped or isolated before authorizing ordinary operations on its replacement.

For an unavailable or lost host:

- Record the incident and operational isolation steps.
- Apply the approved offline-access expiry policy.
- Require the approved recovery decision before activation.
- Do not claim technical prevention of offline double operation without a mechanism that actually provides it.

If the relevant policy remains unresolved, fail closed on replacement activation while allowing isolated preparation.

When the old host returns:

- Reject its stale cloud authority.
- Show a retired-host state.
- Prevent it from resuming ordinary service after learning of retirement.
- Preserve any divergent local data for investigation.
- Do not automatically upload or merge that divergent history.

Do not erase the old host merely because a replacement exists.

---

## 15. Refresh staff access and terminal trust

A backup may contain old sessions, permissions, and credentials.

Before activation:

- Invalidate restored staff sessions.
- Invalidate restored refresh tokens and pending grants.
- Refresh current trusted access configuration.
- Apply current revocations.
- Re-establish the authentication epoch.
- Require fresh staff sign-in.
- Reconcile local staff mappings through the approved identity model.

Do not equate Clerk membership with a desktop login.

Credential or permission changes that occurred after the snapshot may not exist in cloud records.

Where currency cannot be established, require controlled owner review or credential reset through the approved provisioning mechanism before enabling affected staff.

Do not create default recovery passwords.

For terminals:

- Reconnect through the existing trusted-host workflow.
- Verify the intended stall and new host identity.
- Re-authorize device trust where required.
- Reject stale sessions.
- Revalidate cached configuration.
- Quarantine pre-recovery pending mutations for explicit reconciliation.

Do not silently trust a new TLS identity just because it uses the same IP address or hostname.

Do not automatically replay queued terminal actions after replacement.

---

## 16. Handle rollback and post-cutover failures

Define rollback boundaries explicitly.

Before authority transfer and before new business writes:

- A failed candidate can be abandoned.
- The prior database may be reopened only after verifying that authority and access remain valid.

After authority transfer:

- Do not reactivate the old host automatically.
- A reversal of authority requires its own authorized coordinated transition.

After new financial writes on the restored host:

- Do not swap back to the older database.
- Preserve new transactions and perform another recovery assessment.
- Treat rollback as a new recovery operation.

On partial failure:

- Stay in maintenance or restricted recovery mode.
- Preserve all evidence.
- Show the last confirmed state.
- Offer only actions safe for that state.

If local installation succeeds but cloud finalization is uncertain, query the recovery job and authority records before proceeding.

Do not use a generic “retry everything” action for cutover.

---

## 17. Build the restore and replacement interface

Extend the existing Backup and Sync workspaces.

Provide a guided sequence:

1. Choose recovery scenario.
2. Select authorized backup.
3. Verify and prepare candidate.
4. Review recovery assessment.
5. Resolve blocking differences.
6. Confirm host and database destination.
7. Enter maintenance.
8. Perform cutover.
9. Refresh access and terminal trust.
10. Validate and activate.

Show:

- Stall and host identity.
- Backup time and verified boundary.
- Known missing data.
- Unknown coverage.
- Cloud comparison result.
- Schema compatibility.
- Key availability.
- Old-host isolation requirement.
- Current authority revision.
- Irreversible transition points.
- Required operator action.

Use plain language.

Separate “Candidate verified” from “Ready to resume billing.”

Keep dangerous operations out of ordinary cashier screens.

Do not expose arbitrary filesystem browsing, shell execution, or SQL through the interface.

---

## 18. Keep platform-wide recovery separate

Create an operator runbook for cloud platform disaster recovery.

Include:

- Suspending ingestion and affected administrative writes.
- Recording the intended provider restore point.
- Restoring into an isolated environment first where supported.
- Verifying tenant data and row-level security.
- Accounting for separately protected Storage objects.
- Re-establishing current enrollment and revocation authority.
- Reconciling surviving host histories against restored cloud receipts.
- Invalidating stale sessions, grants, and upload authorizations.
- Reviewing external Clerk identity dependencies.
- Staged reopening with parity checks.

Do not automatically restore an entire cloud project to recover one stall.

If a cloud rollback loses accepted events that hosts have already pruned, report the missing recovery source and block unsupported claims of complete recovery.

Do not assume database rollback also rolls back object storage, identity providers, or host state.

This runbook must not execute a production provider restore during implementation.

---

## 19. Test restoration and interruption points

Add automated tests for:

### Artifact and candidate safety

- Wrong recovery key.
- Corrupt artifact.
- Wrong stall.
- Unsafe extraction paths.
- Unsupported schema.
- Migration failure.
- Integrity failure.
- No side effects during isolated validation.

### Data and synchronization

- Equal verified local/cloud prefix.
- Candidate ahead with unsynchronized transactions.
- Cloud ahead with complete replay coverage.
- Cloud ahead without sufficient reconstruction data.
- Different payload under the same event identity.
- Lost acknowledgement after successful ingestion.
- Preserved transaction-group atomicity.
- No duplicate balances, payments, allocations, or bills.
- Safe document numbering and request idempotency.

### Authority and access

- Unauthorized restore attempt.
- Permission revoked before cutover.
- Two concurrent host replacements.
- Old host upload racing authority transfer.
- Revoked host reconnecting.
- Restored stale staff sessions.
- Restored outdated staff permissions.
- Terminal trust mismatch.
- Expired recovery authorization.

### Crash recovery

Inject interruption:

- During extraction.
- During candidate migration.
- After maintenance begins.
- After existing database preservation.
- During candidate promotion.
- After cloud authority transfer.
- Before local activation receipt.
- After activation but before UI acknowledgement.

Verify every restart reaches a deterministic safe state.

A failed test must never silently reopen billing.

---

## 20. Run a combined Phase 38–39 recovery drill

Use a development stall and synthetic financial records.

### Drill A — backup and same-host recovery

1. Create sales, payments, and a correction.
2. Leave a known event unsynchronized.
3. Create and verify a Phase 38 backup.
4. Record expected financial totals and event identities.
5. Prepare a recovery candidate.
6. Confirm preserved unsynchronized data.
7. Run reconciliation.
8. Perform controlled test cutover.
9. Sign in with refreshed access.
10. Compare bills, balances, statements, and reports.
11. Verify synchronization does not duplicate transactions.

### Drill B — an older backup

1. Create a backup.
2. Commit additional transactions.
3. Synchronize some of those transactions.
4. Attempt recovery from the older backup.
5. Confirm missing history is detected.
6. Recover only through a supported complete replay path.
7. Otherwise confirm activation remains blocked.

### Drill C — replacement host

1. Prepare the second Windows host.
2. Verify access to the recovery key independently of the old host.
3. Stop and isolate the old host.
4. Restore the candidate on the replacement.
5. Enroll with a newly generated protected key.
6. Transfer authority through the recovery protocol.
7. Reconnect a terminal through trusted setup.
8. Verify fresh local staff access.
9. Complete a new test sale.
10. Verify numbering and cloud parity.
11. Reconnect the retired host under controlled conditions.
12. Confirm its cloud writes are rejected.

### Drill D — cloud artifact recovery

1. Upload a Phase 38 encrypted backup.
2. Retrieve it through authorized private access.
3. Restore it on the isolated recovery host.
4. Validate data and key portability.
5. Record actual recovery duration and snapshot age.

Mark unavailable cloud, Windows secure-storage, second-host, or terminal checks as PENDING.

Do not replace real recovery evidence with mock results.

These drills validate backup and recovery. Broader production reliability verification continues in the later security, failure-testing, performance, and rollout phases.

---

## 21. Document operations and completion

Add or update:

- `docs/operations/restore-and-host-replacement.md`
- `docs/operations/recovery-drill.md`
- `docs/operations/cloud-disaster-recovery.md`
- The recovery architecture decision.
- Project progress and acceptance tracking.

Provide beginner-friendly operator instructions for:

- Preparing a recovery.
- Identifying the correct stall and backup.
- Understanding known and unknown data loss.
- Stopping and isolating the old host.
- Retrieving recovery keys securely.
- Running candidate verification.
- Confirming cutover.
- Reconnecting terminals.
- Verifying financial totals.
- Handling interrupted recovery.
- Escalating missing-history conflicts.

Record:

- Recovery source and checksum.
- Validated financial boundary.
- Old and new host identities.
- Authority transition.
- Missing or reconstructed history.
- Verification results.
- Actual recovery duration.
- Remaining acceptance gaps.

Retain superseded databases and recovery evidence according to the approved retention policy.

Do not immediately delete the only surviving copy of divergent data.

## Acceptance criteria

This phase is complete when:

- Recovery starts from an authenticated, validated backup.
- Candidates remain isolated until activation.
- Schema migration does not modify the source artifact.
- Missing history and incompatible lineage are detected.
- Financial effects and document identities remain correct.
- Host replacement uses new protected credentials.
- Cloud authority cannot be assigned concurrently to two hosts.
- Offline old-host limitations are explicitly enforced through the approved recovery policy.
- Stale sessions and access snapshots cannot regain authority.
- Cutover and restart behavior are crash-safe.
- Rollback boundaries are enforced.
- The interface accurately distinguishes preparation, cutover, and activation.
- Relevant automated tests pass.
- Real recovery drills and pending checks are recorded honestly.

Production recovery readiness requires successful real backup retrieval, independent key access, host replacement, terminal reconnection, and financial reconciliation.

## Required completion response

After implementation, report:

1. Supported recovery scenarios.
2. Main files, migrations, and architectural decisions.
3. Candidate validation and migration behavior.
4. Missing-history detection and supported replay paths.
5. Host authority transfer and old-host fencing.
6. Staff access and terminal trust handling.
7. Crash recovery and rollback boundaries.
8. Automated test and recovery-drill results.
9. Manual prerequisites and unresolved blockers.
10. Readiness for `40-monitoring-alerts-and-support-diagnostics.md`.