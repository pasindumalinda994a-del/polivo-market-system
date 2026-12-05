# 38-local-and-cloud-backup-workflows.md

## Objective

Implement reliable local and cloud backup workflows for the Polivo Market System.

Protect the authoritative stall database, including financial records that have not yet synchronized, while allowing normal stall operations to continue.

Provide:

- Consistent SQLite snapshots.
- Versioned backup manifests.
- Encrypted backup artifacts.
- Local and off-host backup destinations.
- Reliable private cloud uploads.
- Scheduling, retries, retention, and verification.
- Clear backup status and authorized operator actions.
- An isolated verification workflow that prepares for restoration.

Actual production restoration, database replacement, and host replacement belong to Phase 39.

Synchronization is not a backup. A cloud reporting replica is not a complete replacement for the authoritative stall database.

Implement this phase in the existing repository using its approved architecture and security conventions.

---

## 1. Inspect the repository and existing decisions

Read:

- Repository instructions and Cursor rules.
- Project overview and architecture.
- Code standards and security decisions.
- Progress tracker.
- Local database schema and migration implementation.
- Stall-service startup and shutdown.
- Device enrollment and secure credential storage.
- Local staff authentication and permissions.
- Financial transactions and immutable audit records.
- Outbox processing and synchronization.
- Configuration synchronization.
- Existing filesystem and Electron IPC boundaries.
- Platform and stall administration.
- Existing backup or recovery code.

Identify:

1. The actual SQLite driver and supported backup mechanism.
2. The configured authoritative database path.
3. WAL settings and connection ownership.
4. Required non-database files.
5. Current host identity and stream-generation handling.
6. Secret storage and Windows account dependencies.
7. Existing scheduling and background-job infrastructure.
8. Approved storage provider and deployment runtime.
9. Available backup permissions.
10. Any approved retention or recovery policies.

Consult official documentation for the installed driver and chosen storage SDK when implementing their APIs.

Do not replace established infrastructure unnecessarily.

Mark this phase `IN_PROGRESS`.

Keep earlier pending installer, enrollment, and public-launch checks visible without treating them as reasons to skip implementable backup work.

---

## 2. Establish backup boundaries

Keep three distinct protection workflows:

| Workflow | Protects | Does not automatically protect |
| --- | --- | --- |
| Local stall snapshot | Authoritative SQLite data at a consistent point | Host disk failure when stored on that same disk |
| Off-host encrypted stall backup | A recoverable copy of the local snapshot | Transactions committed after its snapshot |
| Cloud platform backup | Cloud database and separately covered cloud assets | Unsynchronized local transactions |

Cloud platform protection must account for:

- Tenant and membership records.
- Device enrollment and revocation records.
- Configuration revisions.
- Sync inbox, receipts, and projection data.
- Administrative audit records.
- Backup catalog metadata.
- Storage objects through a separate supported mechanism.
- External identity-provider dependencies.

Do not imply that one provider backup covers all of these automatically.

A whole-platform database restore is not a routine per-stall recovery mechanism.

Document coverage and gaps explicitly.

---

## 3. Define the backup policy contract

Create or extend validated policy contracts for:

- Enabled destinations.
- Automatic backup cadence.
- Allowed execution windows.
- Maximum backup duration.
- Concurrency limits.
- Retry behavior.
- Disk-space safety thresholds.
- Retention rules.
- Verification frequency.
- Backup freshness thresholds.
- Cloud upload limits.
- Recovery key identifiers.

Reuse approved values.

If production values are undecided:

- Support validated configuration.
- Use explicitly labeled development fixtures for tests.
- Show “Backup policy configuration required.”
- Do not silently invent production retention or recovery targets.
- Do not enable destructive pruning without an approved policy.

Distinguish:

- Recovery point objective: acceptable data loss.
- Recovery time objective: acceptable recovery duration.
- Measured backup age.
- Measured verification duration.

Do not claim recovery objectives have been met before a recovery drill demonstrates them.

---

## 4. Define backup permissions and trust boundaries

Use the established capability model.

Cover separate authorization for:

- Viewing backup status.
- Starting a backup.
- Managing backup policy.
- Changing destinations.
- Accessing an encrypted backup artifact.
- Running isolated verification.
- Pruning eligible backups.

Reuse existing capabilities where suitable; otherwise add narrowly scoped capabilities through normal migrations and role configuration.

Enforce authorization in the stall service and cloud server.

Do not rely on hidden UI controls.

Rules:

- Only the stall service opens the authoritative SQLite database.
- Desktop renderers cannot read database files or secret stores.
- Terminals cannot supply unrestricted host filesystem paths.
- Cloud backup endpoints use the existing enrolled-host authentication.
- Web members cannot download another stall's backups.
- Platform administration does not automatically grant backup-content access.
- Background jobs run under an explicit service policy.

Treat a backup as highly sensitive even when encrypted. It may contain personal data, financial history, and local authentication verifiers.

---

## 5. Define the versioned backup format

Design a documented, versioned backup package.

Include the authoritative SQLite snapshot and any required approved companion files.

The format must preserve:

- Tenant and stall identifiers.
- Source host and stream-generation identifiers.
- Backup identifier.
- Backup format version.
- Application and database schema versions.
- Snapshot start and completion times.
- Relevant transaction or outbox boundaries read from the snapshot.
- Configuration revisions represented in the snapshot.
- File sizes and integrity hashes.
- Encryption format and recovery-key identifier.
- Included and excluded file inventory.

The snapshot must include committed:

- Financial records and ledger entries.
- Opening balances.
- Corrections and reversals.
- Payment allocations.
- Local staff and access configuration.
- Document numbering state.
- Audit records.
- Unsynchronized outbox events.
- Synchronization checkpoints.

Inspect actual storage rather than assuming every required item is in SQLite.

Explicitly exclude unnecessary:

- Temporary files.
- Caches.
- Crash dumps.
- Application binaries.
- Provider service-role credentials.
- Raw private keys.
- Reusable enrollment grants.

Keep sensitive manifest details inside the authenticated encrypted package where practical.

Any external header must contain only the minimum information needed for decryption, routing, and validation.

---

## 6. Implement consistent SQLite snapshot creation

Use the installed SQLite driver's supported consistent backup mechanism.

Do not copy the live database file with ordinary filesystem operations while WAL writes are active.

Do not treat copying the database, WAL, and SHM files independently as a consistent backup.

The snapshot workflow must:

1. Acquire the backup-job lock.
2. Validate the configured destination.
3. Check available capacity.
4. Create a restricted staging location.
5. Produce a consistent snapshot through SQLite.
6. Close the destination connection cleanly.
7. Inspect the completed snapshot.
8. Read its manifest boundaries from that snapshot.
9. Continue to packaging only after validation succeeds.

Allow normal billing to continue within measured resource limits.

Handle busy databases with bounded waiting, retry, and cancellation.

Avoid a long financial write transaction solely to perform backup work.

Do not force a checkpoint or database shutdown unless the selected driver requires a documented procedure and its operational impact is acceptable.

Record that snapshot start and finish times bracket the operation; neither timestamp alone proves an exact financial cutoff.

---

## 7. Validate the snapshot before publishing it

Open the snapshot separately from the live database.

Run appropriate integrity checks, including:

- SQLite integrity validation.
- Foreign-key consistency where applicable.
- Expected schema and migration metadata.
- Tenant and stall identity.
- Required tables and format compatibility.
- Financial invariants already defined by the domain.
- Outbox ordering and completeness according to the established stream model.

Reuse existing reconciliation and validation logic.

Do not invent new accounting formulas or recalculate historical commissions.

Validation must not:

- Modify the live database.
- Repair the snapshot silently.
- Run sync workers.
- Dispatch payments.
- Print documents.
- Contact production APIs.

If validation fails:

- Mark the attempt failed.
- Preserve existing successful backups.
- Record a redacted diagnostic.
- Remove or quarantine staging files according to policy.

Never label an invalid snapshot as a successful backup.

---

## 8. Implement encryption and recovery-key handling

Use an established authenticated-encryption library and a versioned format.

Do not implement custom cryptography.

Protect:

- Snapshot content.
- Sensitive manifest fields.
- Required companion files.
- Integrity metadata against substitution.

Bind backup identity and relevant scope metadata into authenticated encryption.

Design recovery before selecting key storage.

A key protected only by the original Windows account or machine can make an otherwise valid backup unusable after host loss.

Therefore:

- Use the approved independently recoverable key-management design.
- Record key identifiers and versions.
- Separate protected operational key access from recovery custody.
- Never include an unprotected recovery key beside its backup.
- Never log keys or passphrases.
- Never send keys to analytics.
- Preserve access to old key versions while retained backups require them.

If a passphrase-based recovery design is already approved, use a suitable maintained password-based key derivation implementation.

Do not introduce it as an undocumented alternative.

If recovery-key custody is unresolved, implement the interfaces and tests but report production recovery readiness as blocked.

Do not export device authentication private keys to solve backup portability.

Host identity recovery belongs to Phase 39.

---

## 9. Publish local backup artifacts safely

Write artifacts to a configured, authorized destination.

Use:

1. Restricted staging files.
2. Snapshot validation.
3. Encryption.
4. Encrypted artifact hashing.
5. Flush and close.
6. Atomic publication on the destination filesystem where supported.
7. Durable catalog update.

For cross-volume destinations, write and verify a temporary destination object before promoting it. Do not assume a rename across volumes is atomic.

Use unique backup identifiers and collision-resistant filenames without customer names.

Prevent:

- Path traversal.
- Overwriting unrelated files.
- Writing into the live database location.
- Following unexpected symlinks or reparse points.
- Concurrent publication to the same filename.
- Treating partial files as completed backups.

Restrict plaintext staging access and remove it promptly.

Do not claim secure deletion is guaranteed on modern storage. Document the need for appropriate host and volume protection.

A failure to copy to an external destination must not invalidate an already verified local artifact.

Show each destination's result separately.

---

## 10. Implement private cloud backup upload

Reuse the approved cloud provider and existing trusted-host authentication.

Keep cloud storage credentials on the server.

Use an authorized upload session bound to:

- Tenant and stall.
- Enrolled host.
- Backup identifier.
- Expected artifact size.
- Encrypted artifact checksum.
- Server-selected object location.
- Expiry and publication state.

Do not accept arbitrary storage paths or tenant identifiers as authority.

Prefer direct upload to private object storage through narrowly scoped upload authorization when appropriate for artifact size and hosting limits.

Avoid proxying large artifacts through a web runtime that cannot reliably handle them.

The workflow must:

1. Authorize an upload session.
2. Upload the encrypted artifact.
3. Resume or retry safely.
4. Verify stored object size and checksum using supported provider capabilities.
5. Commit the catalog record only after verification.
6. Return a durable completion receipt.
7. Record the receipt locally.

Do not treat an object-store ETag as a SHA-256 checksum unless the provider explicitly guarantees that interpretation for the operation.

Handle duplicate requests idempotently.

The same backup identifier with different content must fail.

Use immutable object identities. Ordinary upload permission must not overwrite or delete prior backups.

Recheck relevant authorization at finalization. An upload completed through an already issued URL must not bypass revocation checks on catalog publication.

---

## 11. Implement durable jobs and retries

Represent backup work with durable states such as:

- Queued.
- Snapshotting.
- Validating.
- Encrypting.
- Local artifact ready.
- Cloud upload pending.
- Uploading.
- Cloud object verified.
- Failed.
- Cancelled.

Adapt names to existing conventions.

Track local creation and cloud delivery separately.

A verified local artifact with a failed upload remains a valid local backup.

Provide:

- One active snapshot operation per authoritative database.
- Bounded upload concurrency.
- Timeouts.
- Backoff with jitter.
- Retry classification.
- Crash recovery.
- Cancellation between safe stages.
- Redacted error codes.
- Idempotent cloud receipt recovery.

Do not retry permanent authorization, integrity, or format errors indefinitely.

After a crash, reconcile:

- Staging files.
- Published local artifacts.
- Job records.
- Cloud upload sessions.
- Cloud catalog receipts.

Do not delete an artifact merely because the local job record was not updated before a crash.

---

## 12. Add automatic scheduling without disrupting billing

Run scheduling in the stall service.

It must not depend on an open desktop window.

Respect the configured policy and host availability.

Handle:

- Service restart.
- Computer sleep and wake.
- Clock changes.
- Missed execution windows.
- Destination unavailability.
- Disk pressure.
- Cloud outages.

Coalesce missed schedules into bounded catch-up work instead of launching every missed job.

Prevent overlapping snapshots.

Throttle expensive hashing, compression, verification, and upload work where needed.

Measure billing responsiveness during backup activity.

Backup failures should not roll back financial transactions.

Low-disk conditions must follow the existing database safety policy. Do not silently keep generating staging files until financial writes fail.

Never delete the live database, audit trail, or pending outbox to make space.

---

## 13. Implement conservative retention and cleanup

Treat local and cloud retention separately.

Prune only artifacts that:

- Are recognized by the backup catalog.
- Are complete.
- Have passed the required verification level.
- Are eligible under the approved policy.
- Are not pinned, held, or involved in active verification.
- Are not required to preserve the minimum retained recovery set.

Do not delete the last usable backup because its nominal retention age has passed.

Do not remove a local backup on the assumption that its cloud upload succeeded.

Do not delete keys still required by retained backups.

Use:

- Explicit eligibility calculation.
- Audited deletion decisions.
- Bounded deletion batches.
- Idempotent retry handling.
- Per-object failure reporting.
- Destination-scoped credentials.

Handle orphaned temporary files and unfinished uploads through a separate cleanup policy.

If object lock or versioning is supported and approved, integrate it without claiming those features exist when they are not configured.

Do not automatically weaken retention during storage pressure.

---

## 14. Add isolated recoverability verification

Implement a verification job that:

1. Selects an authorized backup.
2. Retrieves the artifact when testing cloud storage.
3. Verifies its encrypted checksum.
4. Decrypts it using the intended recovery mechanism.
5. Extracts it into an isolated temporary directory.
6. Rejects unsafe paths, unexpected links, and excessive expansion.
7. Validates the manifest and file hashes.
8. Opens the snapshot without starting the application service.
9. Runs structural and domain consistency checks.
10. Records the result and cleans up.

Apply resource and size limits.

Keep network access and automatic background jobs disabled.

Do not restore over the current database.

Distinguish verification levels:

- Local artifact created and checked.
- Cloud object verified.
- Downloaded and decrypted successfully.
- Database integrity verified.
- Full recovery drill completed.

Phase 38 may establish the first four.

A full host recovery drill belongs to Phase 39 and must not be claimed based only on checksum or SQLite integrity checks.

---

## 15. Build the backup management interface

Add a backup workspace within the existing desktop administration UI.

Show:

- Last successful local snapshot.
- Last successful off-host copy.
- Last verified cloud upload.
- Last recoverability verification.
- Snapshot age.
- Configured schedule.
- Destination availability.
- Storage usage where measurable.
- Active job and progress.
- Recovery-key configuration status.
- Actionable errors.

Provide authorized actions for:

- Back up now.
- Retry cloud upload.
- Verify a backup.
- View backup history.
- Manage permitted policy settings.
- Pin or unpin a backup if supported.
- Prune eligible artifacts through the approved workflow.

Do not expose a production Restore button in this phase.

Keep the status language precise:

- “Local backup created.”
- “Cloud upload pending.”
- “Cloud object verified.”
- “Recovery verification failed.”
- “Backup policy configuration required.”

Do not reduce separate destination failures to a single misleading green indicator.

If web administration displays backup metadata, show its last received time. The cloud cannot reliably know the current state of an offline host.

---

## 16. Cover cloud platform backup operations

Document and integrate the chosen provider's actual supported backup processes.

Account for:

- Database backup availability.
- Point-in-time recovery if configured.
- Retention.
- Operator access.
- Storage object protection.
- Encryption and recovery credentials.
- External identity-provider dependencies.
- Export or recovery testing where supported.

Do not assume a subscription tier or provision a paid feature silently.

Do not build a custom platform-wide database backup service if managed protection already meets the approved requirements.

Where additional exports are required, use a trusted operational runtime with appropriate privileges. Never expose database-owner credentials through the web application or host.

Record provider protection status as:

- Verified configured.
- Configuration pending.
- Unsupported.
- Not yet verified.

Document that restoring cloud enrollment, membership, or revocation records to an earlier point creates security and synchronization concerns that Phase 39 must address.

---

## 17. Add migrations, audit events, and diagnostics

Use forward-only migrations for required:

- Backup policies.
- Local job state.
- Artifact catalogs.
- Cloud upload sessions.
- Verification results.
- Retention holds.
- Audit records.

Preserve compatibility with existing databases.

Audit:

- Manual backup requests.
- Policy and destination changes.
- Recovery-key reference changes.
- Artifact access authorization.
- Cloud publication.
- Verification results.
- Retention deletions.
- Administrative failures.

Do not log:

- Recovery keys.
- Passphrases.
- Signed upload or download URLs.
- Private database contents.
- Raw staff credential material.

Backup metadata must not alter business ledgers, bill numbering, financial outbox semantics, or synchronization checkpoints.

Avoid a feedback loop where every backup status change automatically triggers another backup.

---

## 18. Test consistency, security, and failure recovery

Use synthetic data covering:

- Finalized sales.
- Farmer and buyer bills.
- Opening balances.
- Payments and allocations.
- Cheque handover records.
- Corrections and reversals.
- Local staff configuration.
- Unsynchronized outbox events.

Test:

### Snapshot correctness

- Backup during concurrent billing.
- Database with committed data still in WAL.
- Consistent financial and outbox boundaries.
- Integrity validation failure.
- No ledger or numbering changes caused by backup.

### Filesystem failures

- Insufficient space.
- Missing external drive.
- Permission denied.
- Interrupted snapshot.
- Interrupted encryption.
- Crash before and after artifact publication.
- Unsafe destination paths.
- Cleanup of incomplete staging files.

### Cloud failures

- Offline host.
- Timeout and partial upload.
- Duplicate completion request.
- Size or checksum mismatch.
- Revoked host.
- Cross-stall artifact access.
- Uploaded object without a catalog receipt.
- Catalog receipt not yet recorded locally.

### Recovery and retention

- Wrong or missing recovery key.
- Tampered artifact or manifest.
- Unsupported format version.
- Recovery with the approved independent key mechanism.
- Retention protecting the final usable backup.
- Pinned backup protection.
- Cloud failure preventing unsafe local pruning.
- Verification without production network activity.

Verify that backup activity stays within the agreed responsiveness budget.

---

## 19. Perform development acceptance

Use a development stall and synthetic records.

1. Create a sale and payment.
2. Leave at least one event unsynchronized.
3. Create a local backup.
4. Verify the artifact and manifest.
5. Confirm the snapshot includes the unsynchronized event.
6. Create another sale during a second backup.
7. Verify the second snapshot is internally consistent.
8. Confirm the live database remains usable.
9. Copy an encrypted artifact to a separate destination.
10. Upload through the real enrolled-host cloud path when available.
11. Download and independently verify that cloud artifact.
12. Test an unavailable destination and a network interruption.
13. Restart the service during a controlled test job.
14. Confirm recovery does not publish incomplete artifacts.
15. Run retention against disposable test backups.
16. Verify unauthorized staff and other tenants cannot access artifacts.
17. Confirm no backup action changed financial balances.

Record real Windows account, secure key access, separate-media, and enrolled-host upload checks independently.

Mocks do not establish those acceptance results.

If cloud configuration is unavailable, complete local acceptance and mark real cloud verification pending.

Do not claim off-host disaster protection when all tested artifacts remain on the same physical disk.

---

## 20. Document recovery inputs and completion

Add or update:

- `docs/operations/local-and-cloud-backups.md`
- `docs/operations/backup-key-management.md`
- `docs/operations/backup-verification.md`

Document:

- What each backup contains.
- What is excluded.
- How schedules work.
- Where artifacts are stored.
- Who can access them.
- How recovery keys are retained.
- How verification differs from restoration.
- How retention and holds work.
- How to respond to failed backups.
- Which cloud platform assets require separate protection.

Provide Phase 39 with:

- Versioned artifact specification.
- Compatibility rules.
- Snapshot identity and stream metadata.
- Required companion-file inventory.
- Recovery-key interface.
- Verification tooling.
- Known limitations.
- Pending host-replacement and synchronization decisions.

Explicitly warn in the recovery documentation that restoring an older database can also restore old sessions, permissions, device state, and synchronization checkpoints. Phase 39 must reconcile those safely before operational use.

Update the progress tracker honestly.

## Acceptance criteria

This phase is complete when:

- SQLite backups use a supported consistent snapshot mechanism.
- Committed unsynchronized financial data is preserved.
- Backups are validated before publication.
- Encrypted artifacts have an independently recoverable key design.
- Local and cloud results are tracked separately.
- Cloud objects remain private and tenant-scoped.
- Jobs survive retries and process interruption safely.
- Retention preserves the required recovery set.
- Operators can see backup age, verification status, and failures.
- Isolated verification cannot mutate or contact the production system.
- Financial operations remain correct during backup activity.
- Tests pass and live acceptance gaps are documented.
- Cloud platform protection coverage is explicitly recorded.

Production backup readiness additionally requires approved policies, configured recovery-key custody, an off-host destination, and successful real recovery verification.

## Required completion response

After implementation, report:

1. What was implemented.
2. Main files and migrations changed.
3. Backup contents and exclusions.
4. Snapshot consistency approach.
5. Encryption and recovery-key design.
6. Local and cloud destination behavior.
7. Scheduling, retention, and verification behavior.
8. Tests and live acceptance results.
9. Manual configuration and remaining blockers.
10. Readiness for `39-restore-and-host-replacement.md`.