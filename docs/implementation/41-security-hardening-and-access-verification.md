# 41-security-hardening-and-access-verification.md

## Objective

Review, harden, and verify the security boundaries implemented throughout the Polivo Market System.

Identify weaknesses, fix them, and add regression tests that prove unauthorized actions fail without changing business data.

Cover:

- Web authentication.
- Tenant isolation.
- Roles and capabilities.
- Local staff authentication.
- Offline access.
- Host and terminal trust.
- Electron security.
- Fastify API protection.
- Supabase database and Storage access.
- Synchronization and configuration authenticity.
- Financial mutation authorization.
- Backup, restore, and host replacement.
- Monitoring and support diagnostics.
- Secrets, dependencies, and production configuration.

Preserve the established architecture and business workflows.

This phase produces evidence of implemented controls and remaining gaps. It does not certify the system as universally secure or replace later production acceptance.

---

## 1. Inspect the repository and build the security inventory

Read:

- Repository instructions and Cursor rules.
- Architecture and security decisions.
- Role and capability definitions.
- Clerk authentication.
- Supabase schema, grants, functions, and RLS policies.
- Local authentication and offline-access decisions.
- Device enrollment and first-owner setup.
- Terminal connection and TLS trust.
- Electron main, preload, and renderer configuration.
- Financial transaction services.
- Sync ingestion and local workers.
- Configuration synchronization.
- Backup and recovery implementations.
- Monitoring, logging, and diagnostic exports.
- CI workflows and deployment configuration.

Inventory:

1. Public routes.
2. Authenticated web routes and server actions.
3. Local service routes.
4. Cloud host-authenticated routes.
5. Electron IPC methods.
6. Database functions exposed through APIs.
7. Storage buckets and object-access paths.
8. Privileged scripts and administrative tools.
9. Secrets and secure-storage dependencies.
10. Development bypasses and test-only fixtures.

Inspect installed versions before making framework-specific changes.

Use current official documentation and maintained security advisories when verifying library behavior or dependency findings.

Mark this phase `IN_PROGRESS`.

---

## 2. Create a focused threat model

Document the assets and trust boundaries.

Important assets include:

- Financial records.
- Immutable audit and outbox history.
- Staff credentials and sessions.
- Device keys.
- Tenant ownership.
- Configuration and access snapshots.
- Backup artifacts and recovery keys.
- Host authority.
- Private reports and diagnostic bundles.

Assess threats from:

- Unauthenticated internet clients.
- Untrusted browsers on the stall LAN.
- Authenticated users accessing another stall.
- Cashiers attempting privileged actions.
- Revoked staff or devices.
- Compromised renderer content.
- Stolen backup artifacts.
- Replayed signed requests.
- Stale or restored authorization state.
- Compromised dependencies or leaked credentials.

State the limits of application controls.

A person with administrative control of the host operating system may bypass application-level restrictions or read data available to that account.

Do not claim SQLite permissions or DPAPI protect against every administrator-level compromise.

Prioritize concrete, reachable weaknesses.

---

## 3. Build an executable access-control matrix

Map each sensitive operation to:

- Authentication mechanism.
- Tenant or stall scope.
- Required capability.
- Resource ownership checks.
- Current lifecycle restrictions.
- Authorization freshness.
- Required audit event.

Include:

- Membership and role changes.
- Last-owner protection.
- Host enrollment and replacement.
- Local staff management.
- Sales finalization.
- Corrections and reversals.
- Opening balances.
- Payments and allocations.
- Printing and reprinting.
- Reports and exports.
- Sync recovery actions.
- Backup creation and artifact access.
- Restore activation.
- Diagnostic export and sharing.
- Platform administration.

Use actual capabilities from the repository.

Do not infer permission from a role name alone when the application supports configurable capabilities.

Verify that platform administration does not automatically grant financial access, staff impersonation, or backup-content access.

---

## 4. Harden web authentication and session handling

Review the Clerk integration using its supported server-side verification flow.

Verify:

- Token issuer and intended audience or authorized-party checks as applicable.
- Expiry and signature validation.
- Correct development and production configuration separation.
- Protected server routes and server actions.
- Safe sign-in and invitation return paths.
- Current membership checks.
- Session invalidation behavior.
- Privileged-action reauthentication where required by policy.

Do not treat client UI state or client-editable metadata as authority.

Do not identify owners or platform administrators by email suffix or display name.

Check that:

- Signed-out requests cannot access protected payloads.
- Stale sessions cannot bypass current membership removal.
- Tenant switching does not expose cached data from the previous tenant.
- Invitations enforce recipient, expiry, scope, and current grant authority.
- Concurrent membership changes cannot remove the final eligible owner.

Keep Clerk accounts, cloud memberships, and local staff identities distinct.

Document provider-console controls that cannot be verified from repository code.

---

## 5. Verify Supabase tenant isolation directly

Inspect every tenant-scoped table, view, function, and Storage policy.

Check:

- RLS is enabled where required.
- Policies restrict both reads and writes.
- Insert and update checks prevent changing tenant ownership.
- Views preserve the intended caller restrictions.
- Exposed functions enforce their own scope where necessary.
- Privileged functions have restricted execution grants.
- Security-definer functions use safe object resolution and controlled search paths.
- Public and anonymous roles have only intended access.
- Membership lookup policies do not create unsafe recursion or bypasses.

Test with real restricted database roles or equivalent authenticated test clients.

Do not prove RLS only through a service-role client that bypasses it.

Cover:

- Direct row access.
- Joins.
- Aggregate reports.
- RPC calls.
- Pagination and search.
- Exports.
- Object metadata and downloads.

Where privileged server clients are necessary, verify explicit authorization before every scoped operation.

Do not broadly remove server privileges without preserving legitimate ingestion and administration workflows.

---

## 6. Harden local staff authentication

Review:

- Credential hashing.
- Secret verification.
- Session generation.
- Session storage.
- Idle and absolute expiry.
- Sign-out.
- Credential reset.
- Failed-login handling.
- Staff disablement.
- Permission changes.

Use maintained password-hashing mechanisms appropriate to the approved credential design.

Short PINs require effective online attempt controls; hashing alone does not make them resistant to guessing.

Implement bounded throttling that considers account and source context without enabling trivial permanent denial of access to an entire stall.

Return safe authentication errors without exposing secret material.

Verify:

- Session tokens are unpredictable.
- Tokens are protected at rest according to the design.
- Password or PIN changes invalidate affected sessions.
- Disabled staff cannot start new sessions.
- Active sessions lose permissions when the local authorization revision changes.
- Restored sessions cannot become valid again.
- Owner setup grants are single-use and expire.
- No default production password exists.

Do not allow web sign-in to substitute for local staff authentication.

---

## 7. Verify offline-access enforcement

Review the approved Phase 15 policy and its implementation.

Separate:

- Local staff session validity.
- Trusted access-snapshot validity.
- Device authorization.
- Connectivity.
- Recovery or maintenance restrictions.

Verify expiry enforcement during:

- Normal operation.
- Service restart.
- Computer sleep and wake.
- Network loss.
- Clock changes.
- Backup restoration.
- Permission updates.

Do not extend access validity merely because the host restarted or a request was retried.

Handle clock rollback and uncertain time according to the approved policy. Do not claim a local wall clock alone prevents deliberate rollback.

Where production policy remains unresolved:

- Preserve fail-closed behavior for dependent operations.
- Keep test-only durations confined to tests.
- Report the unresolved decision as a production blocker.

Explain that cloud revocation reaches an offline host only through the established refresh and expiry mechanisms.

Do not claim immediate remote revocation while disconnected.

---

## 8. Verify authorization at mutation boundaries

Inspect every sensitive command service.

Enforce authorization close enough to commit to prevent stale checks from authorizing a later write.

Cover races involving:

- Staff disablement.
- Capability removal.
- Stall suspension.
- Host retirement.
- Recovery maintenance entry.
- Ownership transfer.

Use the repository's transaction, revision, and authorization-epoch mechanisms.

Do not rely solely on middleware that ran before a long operation.

Preserve atomicity of:

- Business mutation.
- Ledger effects.
- Required audit.
- Outbox insertion.

Check that idempotency handling does not reveal another user's protected result or bypass current authorization.

A duplicate request must not repeat financial effects, and it must still satisfy the applicable access rules.

---

## 9. Harden the Fastify local API and LAN boundary

Verify:

- Explicit bind-address configuration.
- TLS trust enforcement.
- Request-body limits.
- Schema validation.
- Pagination limits.
- Timeouts.
- Rate limits.
- Safe proxy configuration.
- Sanitized errors.
- Controlled HTTP methods and content types.

Protect against untrusted browser access to the LAN service.

Review:

- Origin handling.
- Host-header validation.
- DNS-rebinding exposure.
- Browser-triggered state-changing requests.
- WebSocket or streaming authentication, if present.

CORS is not authentication.

Do not trust a request solely because it comes from a private IP address or localhost.

Preserve legitimate Electron and enrolled-terminal connections through explicit credentials and trust rules.

Do not recommend disabling TLS verification or exposing the service through a public tunnel.

---

## 10. Harden Electron and IPC

Inspect every BrowserWindow, preload script, and IPC handler.

Verify production settings appropriate to the installed Electron version, including:

- Context isolation.
- Renderer sandboxing.
- Node integration disabled in renderers.
- Restricted navigation.
- Restricted new windows.
- Content Security Policy.
- Explicit permission handling.
- No production remote debugging exposure.

Expose narrow preload methods.

Do not expose generic:

- Filesystem access.
- Shell execution.
- SQL execution.
- Arbitrary HTTP requests.
- Dynamic IPC channel invocation.

For every privileged IPC method:

- Validate sender frame and trusted origin.
- Validate payloads.
- Enforce authorization in the service where applicable.
- Restrict files and destinations.
- Limit response data.

Validate external links before opening them through the operating system.

Do not pass untrusted strings to shell commands.

Keep enrollment, restore, printing, file export, and diagnostic IPC under the same review.

---

## 11. Verify Windows secure storage and filesystem access

Review actual Windows behavior for:

- Device private keys.
- Local session secrets.
- Recovery-key access.
- Database directory.
- Backup staging.
- Recovery staging.
- Diagnostic files.
- Service configuration.

Verify the service account can access only the required resources.

Check that ordinary unrelated Windows users cannot read protected files through inherited directory permissions.

Do not silently fall back to plaintext if secure storage fails.

Production startup must reject test-only or insecure credential providers.

Test the intended Windows account used for enrollment and service execution.

Do not copy machine-bound credential files to another host as a migration strategy.

Keep host replacement on the Phase 39 new-key enrollment path.

Document remaining installer-level ACL and service-account work for Phase 44 without marking it verified prematurely.

---

## 12. Verify signed host requests and enrollment

Review cloud endpoints for:

- Sync ingestion.
- Configuration pull and acknowledgement.
- Backup upload authorization and finalization.
- Monitoring observations.
- Recovery and host replacement.

Verify signatures bind the intended request method, target, body, and relevant replay-protection fields according to the established protocol.

Check:

- Device-to-stall binding.
- Current host authority.
- Timestamp acceptance.
- Nonce or replay handling.
- Canonicalization.
- Body tampering.
- Duplicate delivery.
- Revocation races.
- Key rotation behavior.

Transport replay protection must coexist with safe business retries.

A retried event may use a fresh authenticated request while retaining its original event identity.

Enrollment and recovery grants must be:

- Narrowly scoped.
- Time-limited.
- Single-use.
- Protected at rest.
- Absent from logs and analytics.

Reject a revoked or retired device at the relevant commit boundary.

Do not change the signing protocol without versioning and compatibility tests.

---

## 13. Verify configuration authenticity and rollback protection

Review cloud-to-host configuration delivery.

Ensure the host validates:

- Trusted source.
- Intended tenant and stall.
- Configuration domain.
- Revision.
- Base revision for deltas.
- Content integrity.
- Expiry where applicable.

Reject:

- Older revisions.
- Same revision with different content.
- Unauthorized domain changes.
- Cross-stall snapshots.
- Incomplete updates that would leave permissions inconsistent.

Apply access changes atomically with local authorization invalidation.

Do not allow an acknowledgement to claim a revision was applied before the local transaction commits.

Preserve the distinction between:

- Saved in cloud.
- Delivered to host.
- Applied locally.
- Acknowledged.

Cloud configuration must not become an unrestricted channel for modifying local financial history.

---

## 14. Harden reports, printing, and exported content

Review untrusted text flowing into:

- HTML.
- PDF templates.
- Print templates.
- CSV files.
- Filenames.
- Search queries.
- Diagnostic displays.

Use parameterized database queries and safe output encoding.

Verify CSV formula-injection protections.

For PDF and print rendering:

- Escape user-controlled values.
- Restrict remote resource loading.
- Prevent arbitrary local-file access.
- Apply time and size limits.
- Avoid untrusted executable HTML.
- Preserve approved local fonts and assets.

Check that exports revalidate authorization and tenant scope.

Long-running export jobs must not serve protected results after access is revoked.

Keep private export objects out of public buckets.

Do not automatically retry uncertain physical printing as a security or recovery shortcut.

---

## 15. Verify backup, restore, and support protections

Review Phase 38–40 controls.

### Backups

Verify:

- Authenticated encryption.
- Recovery-key separation.
- Private Storage access.
- Immutable artifact identity.
- Checksums and size validation.
- Restricted staging.
- Retention permission.
- Cross-stall access rejection.

### Restore and host replacement

Verify:

- Candidate isolation.
- Current recovery authorization.
- Maintenance enforcement.
- Crash-safe cutover.
- New host credentials.
- Authority fencing.
- Restored-session invalidation.
- Missing-history blocking.
- Safe rollback boundaries.

Preserve unsupported reconstruction blocks. Do not turn a security review into a force-restore feature.

### Support diagnostics

Verify:

- Allowlisted contents.
- Secret redaction.
- Explicit sharing.
- Private storage.
- Expiring access.
- Current download authorization.
- Audited support access.

Do not add remote shell, generic database access, or impersonation for troubleshooting.

---

## 16. Review secrets and production configuration

Create a classified configuration inventory.

For each setting, identify whether it is:

- Public application configuration.
- Server secret.
- Host secret.
- Recovery secret.
- Test-only setting.

Verify secrets do not appear in:

- Browser bundles.
- Electron renderer bundles.
- Source maps available publicly.
- Logs.
- Diagnostic bundles.
- CI output.
- Committed environment files.
- Example configuration values.
- Build artifacts.

Run secret scanning using available approved tooling.

Do not print discovered secret values in reports.

If exposure is found:

- Identify the affected credential type and location.
- Remove unsafe usage.
- Document rotation and history-remediation requirements.
- Do not claim deletion from the current file revokes the credential.

Add production startup validation for forbidden insecure settings.

Development conveniences must not be enabled by an ambiguous environment fallback.

Preserve a documented, safe local development path.

---

## 17. Review dependencies and CI security

Inspect:

- Runtime dependencies.
- Electron and Node compatibility.
- Lockfile consistency.
- Package installation scripts.
- CI permissions.
- Third-party workflow actions.
- Artifact publication.
- Secret availability to pull-request jobs.

Use current advisories to assess actual exposure.

Do not blindly apply major-version upgrades or automatic force fixes.

For each relevant finding:

1. Identify affected code and deployment.
2. Assess reachability.
3. Apply a compatible fix.
4. Run affected tests.
5. Record unresolved exposure.

Keep CI credentials least-privileged.

Untrusted pull-request code must not receive deployment or signing secrets.

Use reproducible dependency installation and approved action pinning practices.

Release signing and updater enforcement remain Phase 45 work; record their security requirements without pretending signed releases already exist.

---

## 18. Add a security verification suite

Use separate tenants, users, devices, and local staff fixtures.

Test direct APIs and database access rather than only UI visibility.

Include:

- Unauthenticated access.
- Cross-tenant read and write attempts.
- Object ID substitution.
- Unauthorized capability grants.
- Last-owner concurrency.
- Expired and revoked sessions.
- Permission removal during a pending mutation.
- Invalid and replayed signed requests.
- Retired-host ingestion.
- Enrollment grant reuse.
- Configuration rollback.
- Production insecure-mode rejection.
- IPC sender and payload rejection.
- Path traversal.
- Unsafe URLs and redirects.
- Export scope and revocation.
- Backup and diagnostic download isolation.
- Restore authority conflicts.
- Log and telemetry redaction.

For rejected financial operations, assert:

- No business mutation.
- No ledger change.
- No outbox event.
- No sequence consumption unless explicitly required by the approved design.
- Only appropriate security audit evidence.

Add successful authorized cases to ensure hardening does not break legitimate workflows.

---

## 19. Perform controlled security acceptance

Use development or staging systems with synthetic data.

1. Sign in as Stall A owner.
2. Attempt to access Stall B resources through direct requests.
3. Verify reports, exports, backups, and diagnostics remain isolated.
4. Sign in as restricted local staff.
5. Attempt privileged financial and administrative actions.
6. Revoke a capability and verify stale screens cannot execute it.
7. Disable a staff account and verify session behavior.
8. Test approved offline expiry behavior.
9. Test a revoked terminal.
10. Test host credential loading under the real Windows service account.
11. Verify another Windows account cannot read protected files.
12. Verify production configuration rejects insecure test providers.
13. Test a tampered host request and reused grant.
14. Verify Electron navigation and IPC restrictions.
15. Inspect a generated diagnostic bundle for planted fake secrets.
16. Confirm authorized billing, printing, synchronization, and backup still work.
17. Confirm recovery restrictions remain enforced.

Use bounded tests. Do not run destructive scans against production or third-party services.

Record mock, local, staging, and real Windows results separately.

Pending external-provider and hardware checks remain pending.

---

## 20. Record findings and production gates

Create a security findings register containing:

- Finding ID.
- Affected component.
- Preconditions.
- Impact.
- Evidence.
- Severity.
- Fix.
- Regression test.
- Remaining limitation.
- Owner.
- Verification status.

Use statuses such as:

- Fixed and verified.
- Fixed, live verification pending.
- Blocked by policy.
- Blocked by external configuration.
- Deferred to a named later phase.

Do not mark a finding accepted solely because fixing it is inconvenient.

Do not report “no vulnerabilities” based only on a dependency scan or passing tests.

Explicitly identify unresolved production gates, including where applicable:

- Offline-access policy.
- Real secure-storage verification.
- Host replacement fencing.
- Recovery-key custody.
- Provider account protection.
- Installer permissions.
- Release signing.
- Required live tenant-isolation tests.

Development may continue where safe while production remains blocked.

---

## 21. Update documentation and handoff

Add or update:

- `docs/security/threat-model.md`
- `docs/security/access-control-matrix.md`
- `docs/security/security-verification.md`
- `docs/security/findings-register.md`
- `docs/operations/credential-rotation.md`

Adapt paths if equivalent documents already exist.

Document:

- Trust boundaries.
- Role and capability enforcement.
- Offline revocation limitations.
- Secret storage and rotation.
- Safe environment configuration.
- Security test commands.
- Incident evidence handling.
- Remaining production requirements.

Update the progress tracker honestly.

Preserve manual provider-console tasks as operator work. Do not claim they were completed through code changes.

## Acceptance criteria

This phase is complete when:

- Sensitive operations have explicit server-side authorization.
- Tenant isolation is tested through realistic restricted clients.
- Local sessions and offline access follow approved policy.
- Financial mutations enforce current authority at commit.
- Electron and IPC expose only necessary privileges.
- LAN access does not rely on network location alone.
- Host signatures, revocation, and configuration revisions are verified.
- Backup, restore, and support paths preserve their security boundaries.
- Secrets and test bypasses are excluded from production exposure.
- Relevant dependency findings are assessed and addressed.
- Security regression tests pass.
- Live verification gaps and production blockers are documented.

Do not claim production security readiness while required policy, Windows, provider, or recovery checks remain unresolved.

## Required completion response

After implementation, report:

1. Security findings and fixes.
2. Main files, migrations, and configuration changes.
3. Access-control and tenant-isolation results.
4. Local authentication and offline-policy status.
5. Electron, LAN, and Windows protection results.
6. Sync, backup, recovery, and diagnostics verification.
7. Dependency and secret-scanning findings.
8. Automated tests and live acceptance results.
9. Manual actions and unresolved production gates.
10. Readiness for `42-end-to-end-financial-and-failure-tests.md`.