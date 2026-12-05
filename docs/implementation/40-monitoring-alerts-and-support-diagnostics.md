# 40-monitoring-alerts-and-support-diagnostics.md

## Objective

Implement monitoring, actionable alerts, and secure support diagnostics for the Polivo Market System.

Help stall owners and authorized operators understand:

- Whether local billing is available.
- Whether terminals can reach the stall service.
- Whether synchronization is progressing.
- Whether configuration and access changes have arrived.
- Whether backups are current and verified.
- Whether recovery is blocked or incomplete.
- Which failures need action.
- What information can safely be shared with support.

Reuse existing status models from synchronization, backups, recovery, printing, and administration.

Monitoring must not change financial state, weaken authentication, or interfere with normal stall operations.

---

## 1. Review the existing implementation

Read:

- Repository instructions and Cursor rules.
- Architecture and code standards.
- Progress tracker and security decisions.
- Existing logging and error handling.
- Stall-service health endpoints.
- Desktop service connection state.
- Local authentication and offline-access policy.
- Outbox and configuration synchronization.
- Sync reconciliation and recovery interfaces.
- Printing and export workflows.
- Platform and stall administration.
- Phase 38 backup jobs and verification.
- Phase 39 recovery state machine and authority transfer.
- Existing support documentation.

Identify:

1. Existing structured logger and error codes.
2. Current health and readiness contracts.
3. Available worker and job status records.
4. Existing diagnostic export functions.
5. Approved telemetry provider, if any.
6. How tenant and device identity are authenticated.
7. Existing retention and filesystem controls.
8. Background execution available in the cloud deployment.
9. Which monitoring policy values remain undecided.

Inspect actual Phase 39 limitations.

For example, if cloud-ahead reconstruction is unsupported, display that limitation accurately. Monitoring must not introduce a bypass.

Mark this phase `IN_PROGRESS`.

Reuse existing mechanisms before adding new infrastructure.

---

## 2. Define the monitoring boundaries

Separate these categories:

| Category | Purpose |
| --- | --- |
| Health | Current availability of a component |
| Metrics | Rates, durations, counts, and resource usage |
| Logs | Structured diagnostic events |
| Alerts | Conditions requiring attention |
| Audit | Durable records of sensitive actions |
| Support diagnostics | Explicitly collected, redacted troubleshooting evidence |

Do not treat operational logs as the financial audit trail.

Do not use telemetry as an authoritative source for balances, permissions, host ownership, or recovery decisions.

Keep monitoring optional to the successful completion of a financial transaction.

A failed telemetry exporter must not roll back a sale.

Preserve existing requirements for transactional financial audit records.

---

## 3. Create shared health and observation contracts

Define validated contracts for component observations.

Include:

- Component identifier.
- Observation source.
- Status.
- Stable reason code.
- Observed time.
- Cloud received time where applicable.
- Application and schema version where useful.
- Last successful operation.
- Relevant bounded counters.
- Freshness or expiry information.

Support states such as:

- Healthy.
- Degraded.
- Unavailable.
- Blocked.
- Unknown.
- Not configured.
- Maintenance.

Adapt names to repository conventions.

Do not use “Healthy” when no measurement exists.

Distinguish:

- The host reports a problem.
- A terminal cannot reach the host.
- The cloud has not heard from the host.
- The cloud knows the host is in maintenance.

An absent heartbeat does not prove the host is powered off.

---

## 4. Implement liveness, readiness, and operational status

Keep inexpensive liveness separate from readiness.

### Liveness

Indicate that the process can respond.

Do not perform database integrity scans or external provider calls on every liveness request.

### Readiness

Report whether the component can serve its intended workload.

For the stall service, account for:

- Database availability.
- Schema compatibility.
- Maintenance or recovery locks.
- Required local configuration.
- Established access-policy constraints.

A cloud outage must not automatically make local billing unavailable when the existing offline-access policy permits operation.

### Detailed operational status

Expose authenticated, permission-scoped details for:

- Database state.
- Local access readiness.
- Worker state.
- Sync status.
- Backup status.
- Recovery state.

Do not expose paths, stack traces, tenant metadata, credentials, or detailed configuration through public health endpoints.

Monitoring checks must not trigger migrations, database repair, host enrollment, or worker retries.

---

## 5. Standardize structured logging

Extend the existing logger.

Use consistent fields such as:

- Timestamp.
- Severity.
- Component.
- Environment.
- Application version.
- Stable event or error code.
- Request or job correlation ID.
- Duration.
- Sanitized outcome.

Include tenant or device identifiers only where operationally necessary and access-controlled.

Validate incoming correlation identifiers or replace them with generated values. Do not trust them as authorization or allow arbitrary unbounded values.

Record useful boundaries:

- Request completed or failed.
- Worker started, stopped, or blocked.
- Retry scheduled.
- Configuration applied or rejected.
- Backup stage changed.
- Recovery stage changed.
- Printer submission failed or became uncertain.

Do not log every keystroke, weight entry, or successful polling request by default.

Apply bounded message sizes and sanitize control characters.

---

## 6. Redact sensitive information at collection time

Use allowlisted diagnostic fields and centralized redaction.

Exclude:

- Passwords and PINs.
- Session tokens.
- Authorization headers and cookies.
- Clerk tokens.
- Device private keys.
- Enrollment and first-owner grants.
- Recovery keys and passphrases.
- Signed storage URLs.
- Database connection strings.
- Provider credentials.
- Raw request and response bodies.
- SQL bind values containing business data.
- Farmer and buyer names, phone numbers, and addresses.
- Bill line items, bank details, and cheque numbers.
- Raw local database files.

Sanitize nested errors, URLs, query strings, filenames, and filesystem paths.

Review automatic SDK collection, including breadcrumbs, console capture, network capture, screenshots, and session replay.

Keep session replay and automatic screenshots disabled unless separately approved and configured to protect sensitive screens.

Do not assume a third-party SDK's default settings meet project requirements.

Add tests using recognizable fake secrets to verify they never appear in collected output.

---

## 7. Add bounded operational metrics

Measure useful system behavior without copying financial data.

Cover:

### Stall service

- Request rate and error rate.
- Financial command duration.
- SQLite busy or locked errors.
- Transaction failures.
- Event-loop delay.
- Memory usage.
- Database and WAL size.
- Available disk capacity.

### Desktop and terminals

- Service connection failures.
- Reconnection attempts.
- Renderer failures.
- Local authentication failure categories.
- Printing failures and uncertain outcomes.

### Synchronization

- Pending outbox count.
- Oldest pending event age.
- Last successful upload.
- Accepted transaction groups.
- Retry rate.
- Permanent blocked reason.
- Configuration pull and apply status.

### Backup and recovery

- Latest local snapshot age.
- Latest off-host copy age.
- Latest verified cloud backup age.
- Verification outcome and duration.
- Failed or stalled jobs.
- Recovery maintenance duration.
- Blocked recovery reason.

### Cloud services

- API latency and error rate.
- Ingestion failures.
- Projection or reconciliation failures.
- Database connection pressure.
- Export failures.
- Backup upload authorization and finalization failures.

Do not use party IDs, bill IDs, request IDs, or arbitrary URLs as metric labels.

Use bounded route templates and error categories.

Keep per-stall operational observations in scoped records rather than creating unbounded time-series labels.

---

## 8. Keep monitoring overhead controlled

Use bounded buffers, sampling, batching, and rotation.

Define limits for:

- Log file size.
- Total diagnostic disk usage.
- In-memory telemetry queues.
- Offline telemetry retention.
- Upload batch size.
- Concurrent uploads.
- Diagnostic generation duration.

Never create an unlimited telemetry backlog while offline.

When limits are reached:

- Drop or aggregate eligible diagnostic telemetry according to policy.
- Record dropped-item counters when possible.
- Preserve important local status.
- Do not delete financial audit records or outbox events.

Avoid expensive aggregate queries on every status refresh.

Use existing indexes and maintained job state.

Monitoring shutdown flushes must have a time limit.

Provider failures must not create recursive logging storms.

---

## 9. Implement authenticated host observations

If cloud administration needs host health, add or extend a lightweight heartbeat or observation endpoint.

Reuse enrolled-host authentication.

Bind observations to the server-verified:

- Tenant.
- Stall.
- Host identity.
- Current authority generation.

Reject forged cross-stall observations.

Apply:

- Payload validation.
- Rate and size limits.
- Replay protection through the established authentication protocol.
- Server receipt timestamps.
- Bounded field values.
- Version compatibility.

Keep operational observations separate from the financial outbox.

Observation delivery must not be blocked behind a poison financial event, but it must not become a channel for bypassing financial ingestion rules.

Handle clock skew and out-of-order observations.

Use server receipt time to determine cloud freshness. Do not let delayed historical telemetry make a host appear currently reachable.

Retired-host observations must not overwrite the current host's status.

---

## 10. Define alert policies and lifecycle

Create configurable alert rules using approved thresholds.

Each rule must define:

- Signal.
- Scope.
- Severity.
- Evaluation window.
- Trigger threshold.
- Recovery threshold.
- Minimum duration.
- Cooldown.
- Routing.
- Runbook link.
- Behavior when observations are missing.

Use hysteresis or equivalent stabilization to avoid repeated alert flapping.

Support lifecycle states such as:

- Open.
- Acknowledged.
- Resolved.

Treat notification suppression as separate from condition state.

Acknowledging an alert does not mean the problem is fixed.

Use stable deduplication keys based on rule and scope.

Persist relevant lifecycle state so restarts do not produce a flood of duplicate alerts.

Record threshold and routing changes in the audit trail.

Development fixtures may use shortened thresholds, but production values must be explicitly configured.

---

## 11. Implement actionable alert rules

Cover conditions such as:

- Local database unavailable.
- Disk capacity approaching unsafe levels.
- Repeated SQLite contention.
- Sync backlog aging without progress.
- Permanent ingestion rejection.
- Required configuration not applied.
- Access configuration expired or blocked.
- Backup overdue.
- Cloud backup unavailable while local backups continue.
- Backup verification failure.
- Recovery stuck or blocked.
- Host authority conflict.
- Repeated print submission failures.
- Web or ingestion service error-rate increase.
- Monitoring exporter or alert delivery failure.

Distinguish normal idle periods from failures.

No sales does not mean synchronization is broken.

No recent cloud contact does not prove local billing has stopped.

Backup freshness must distinguish local, off-host, and cloud copies.

A printer spooler acceptance does not prove physical printing succeeded.

During planned maintenance, suppress expected notifications through a scoped, time-limited maintenance window while keeping the underlying state visible.

Do not suppress unrelated security or integrity failures.

---

## 12. Add reliable alert delivery

Use existing approved notification infrastructure where available.

Do not add a new provider solely because one is convenient.

Implement a delivery adapter with:

- Durable delivery state.
- Idempotency where supported.
- Bounded retries.
- Backoff.
- Provider timeout handling.
- Delivery failure visibility.
- Environment separation.

Do not claim exactly-once notification delivery when the provider cannot guarantee it.

Distinguish:

- Queued.
- Accepted by provider.
- Delivered, if confirmed.
- Failed.
- Delivery unknown.

Messages should contain only:

- Severity.
- A safe stall reference where appropriate.
- Problem summary.
- Observation time.
- Recommended next step.
- Link to the authenticated operational screen.

Do not include sensitive diagnostic attachments automatically.

Do not allow clients to supply arbitrary webhook URLs or recipients.

Bind routing to authorized configuration, and recheck relevant access before delivering tenant-specific information.

If external notifications are not configured, show in-app alerts and “External delivery not configured.”

Do not simulate successful delivery.

---

## 13. Choose a real alert evaluation runtime

Implement evaluation using infrastructure that actually exists.

Local conditions may be evaluated by the stall service.

Cloud stale-heartbeat and service-wide conditions require a cloud scheduler or suitable worker that runs independently of user page visits.

Do not depend on:

- An owner keeping a dashboard open.
- An in-memory timer inside a short-lived serverless request.
- A failed host reporting its own absence.

Use an approved scheduler or deployment-compatible worker.

Document the required execution interval, authentication, concurrency control, and retry behavior.

Ensure overlapping evaluation runs do not create duplicate incidents.

Provide an external uptime check for cloud liveness through approved infrastructure when configured.

Do not expose the stall's LAN service publicly for monitoring.

---

## 14. Build operational status interfaces

Extend existing desktop and web workspaces.

### Desktop

Show:

- Local service availability.
- Current operational restrictions.
- Upload and configuration status separately.
- Backup protection status.
- Recovery state.
- Printer issues.
- Active alerts.
- Last observation time.
- Safe next actions.

Prioritize urgent issues without interrupting every billing action with repeated modal dialogs.

### Stall web administration

Show only authorized stall observations.

Include freshness labels such as:

“Last host report received…”

Avoid “Live” when information is delayed.

### Platform administration

Show permitted operational metadata across stalls:

- Version distribution.
- Last contact.
- Sync and backup issue counts.
- Recovery incidents.
- Service error patterns.

Do not expose financial totals, personal records, raw diagnostic bundles, or support access merely because a user is a platform administrator.

Provide accessible filters and clear empty, stale, and unavailable states.

---

## 15. Implement support diagnostic bundles

Extend the existing Phase 34 diagnostic export instead of building a competing format.

Create a versioned, allowlisted bundle containing appropriate:

- Application and schema versions.
- Sanitized operating-system details.
- Component health observations.
- Stable error codes.
- Recent bounded redacted logs.
- Sync counters and blocked reasons.
- Configuration revision metadata.
- Backup job summaries.
- Recovery stage summaries.
- Relevant correlation IDs.
- Collection time range.
- Included and excluded content inventory.

Do not include raw databases, full environment variables, process memory dumps, secrets, business documents, or arbitrary directories.

Provide a preview before export.

Allow the user to choose a bounded time range and approved diagnostic categories.

Generate the bundle in a restricted staging location and clean up temporary files.

Use the approved Electron main-process save flow or authenticated web export path.

Saving locally and sharing with support are separate actions.

Do not upload a bundle automatically when it is created.

---

## 16. Secure support sharing and access

If private support upload is approved, implement it through a dedicated authorized workflow.

Require an explicit sharing action and bind it to:

- Tenant and stall.
- Bundle ID and checksum.
- Allowed content categories.
- Support case or purpose.
- Expiry.
- Intended access scope.

Use private storage, short-lived access, size limits, and immutable object identities.

Recheck current permission when authorizing upload and download.

Record:

- Bundle creation.
- Sharing authorization.
- Upload completion.
- Support access.
- Expiry or deletion.

Do not use permanent public links.

Do not treat possession of a case ID as authorization.

Keep support access narrower than platform administration.

Do not implement remote shell access, arbitrary SQL execution, staff impersonation, or a generic remote-command channel.

Redacted diagnostics reduce exposure but do not make every bundle safe for public sharing.

---

## 17. Add safe diagnostic checks and runbooks

Provide bounded checks for:

- Service connection.
- Database readiness.
- Schema compatibility.
- Required configuration presence.
- Secure credential availability without revealing contents.
- Cloud endpoint connectivity.
- Sync progress.
- Backup destination availability.
- Recovery maintenance state.

Do not run full integrity scans automatically on every support-screen visit.

Explicit expensive checks require permission, resource limits, and visible progress.

Diagnostics must not:

- Reset synchronization.
- Skip rejected events.
- Rewrite balances.
- Clear maintenance locks.
- Force host activation.
- Reset credentials.
- Change firewall rules.
- Disable TLS validation.
- Delete backups.
- Automatically reprint uncertain documents.

Link each alert to a concise runbook containing:

1. What the condition means.
2. What remains available.
3. Safe first checks.
4. Actions requiring an authorized operator.
5. Evidence to collect.
6. Escalation criteria.

Reuse approved recovery and retry actions from earlier phases.

---

## 18. Implement retention and monitoring security

Define separate retention for:

- Local diagnostic logs.
- Cloud observations.
- Metrics.
- Alert history.
- Notification delivery records.
- Support bundles.
- Security and financial audit records.

Do not apply diagnostic cleanup rules to the financial audit trail.

Enforce tenant isolation in:

- Database queries.
- Row-level security.
- API authorization.
- Cache keys.
- Storage access.
- Export generation.

Protect source maps and release artifacts used for error decoding through the provider's approved access controls.

Keep server upload credentials out of browser and Electron bundles.

Treat client telemetry as untrusted input.

Prevent:

- Forged severity escalation.
- Oversized stack traces.
- Log injection.
- Arbitrary remote fetches.
- Cross-tenant incident access.
- Alert spam through repeated client submissions.

Use forward-only migrations for new operational records and capabilities.

---

## 19. Add automated tests

Cover:

### Health and freshness

- Local billing remains available during a permitted cloud outage.
- Recovery maintenance reports the correct restriction.
- Missing observations become unknown or stale.
- Delayed observations do not refresh current reachability.
- Retired hosts cannot replace active-host status.
- Clock skew does not produce misleading ages.

### Logging and privacy

- Nested secrets are redacted.
- Query strings and signed URLs are sanitized.
- Fake personal data does not appear in bundles.
- Log messages and queues remain bounded.
- Unsafe diagnostic paths are rejected.

### Alerts

- Trigger and recovery windows.
- Hysteresis.
- Deduplication.
- Restart persistence.
- Acknowledgement without false resolution.
- Maintenance expiry.
- Delivery retries.
- Provider acceptance versus confirmed delivery.
- Unauthorized routing changes.
- Evaluation-run concurrency.

### Authorization

- Cross-stall status access fails.
- Forged host observations fail.
- Unprivileged diagnostic export fails.
- Platform metadata access does not imply bundle access.
- Expired support links fail.
- Revoked permissions prevent new downloads.

### Resilience

- Monitoring provider outage.
- Offline telemetry limits.
- Disk-full logging behavior.
- Alert-delivery failure without recursive alerts.
- Diagnostic cancellation and cleanup.
- Monitoring failure does not change financial outcomes.

Run existing financial and synchronization regression checks affected by instrumentation.

---

## 20. Perform development acceptance

Use synthetic data and test recipients.

1. Open desktop operational status.
2. Confirm local service and cloud status are separate.
3. Disconnect internet access.
4. Confirm permitted local billing continues.
5. Create an unsynchronized test transaction.
6. Verify backlog status and age.
7. Reconnect and confirm progress clears the condition correctly.
8. Simulate a backup destination failure.
9. Confirm local and cloud backup status remain distinct.
10. Exercise a blocked recovery state without overriding it.
11. Trigger a controlled test error.
12. Verify its correlation ID and redacted log.
13. Trigger an alert using development thresholds.
14. Acknowledge it and confirm the condition remains visible.
15. Recover the condition and verify resolution.
16. Test external delivery if configured.
17. Generate and inspect a diagnostic bundle.
18. Verify no secrets or financial records are included.
19. Test authorized sharing and expiry if implemented.
20. Restart the service and verify incident state and bounded queues.
21. Confirm another tenant cannot access the observations or bundle.

Record which checks used:

- Automated fixtures.
- A real local service.
- An enrolled host.
- A real external provider.
- A separate terminal.

Keep earlier backup and recovery acceptance gaps explicitly pending.

---

## 21. Update documentation and completion status

Add or update:

- `docs/operations/monitoring-and-alerts.md`
- `docs/operations/support-diagnostics.md`
- `docs/operations/incident-runbooks.md`
- Environment configuration examples.
- Progress tracker.
- Relevant architecture decisions.

Document:

- Collected fields and excluded data.
- Monitoring topology.
- Health-state meanings.
- Alert rules and thresholds.
- Evaluation runtime.
- Notification recipients and routing ownership.
- Retention.
- Support-sharing permissions.
- Known blind spots.
- Manual provider configuration.
- Pending live acceptance.

Provide beginner-friendly guidance for:

- Understanding local versus cloud availability.
- Reading stale status.
- Responding to a backup alert.
- Finding an error reference.
- Exporting a diagnostic bundle.
- Sharing it through the approved channel.
- Escalating without sending passwords or database files.

Do not mark the complete system production-ready based on monitoring installation alone.

## Acceptance criteria

This phase is complete when:

- Health, metrics, logs, alerts, and audit records have clear boundaries.
- Status reflects observed evidence and its freshness.
- Local operation is not unnecessarily coupled to cloud monitoring.
- Telemetry is bounded and redacted before export.
- Sync, backup, recovery, and printing conditions are represented accurately.
- Alerts have stable lifecycle, deduplication, and actionable runbooks.
- Alert evaluation runs independently of dashboard visits.
- Notification outcomes are reported honestly.
- Diagnostic bundles use allowlisted content and explicit sharing.
- Tenant and support-access boundaries are enforced.
- Monitoring failures do not corrupt or block financial work.
- Relevant tests pass.
- Manual configuration and real-provider acceptance gaps are documented.

## Required completion response

After implementation, report:

1. What was implemented.
2. Main files, migrations, and capabilities changed.
3. Health and freshness behavior.
4. Metrics and redaction coverage.
5. Alert rules, evaluation runtime, and delivery behavior.
6. Diagnostic bundle contents and sharing controls.
7. Performance and failure-isolation results.
8. Automated tests and live acceptance results.
9. Manual setup and remaining blockers.
10. Readiness for `41-security-hardening-and-access-verification.md`.