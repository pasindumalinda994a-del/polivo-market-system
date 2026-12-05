# 42-end-to-end-financial-and-failure-tests.md

## Objective

Implement and execute a repeatable end-to-end test suite covering Polivo's financial workflows and failure recovery.

Prove that:

- Financial results match independently calculated expectations.
- Desktop, local service, database, cloud, and web reports agree at a verified common boundary.
- Retries and concurrent requests do not duplicate financial effects.
- Interrupted operations either commit completely or leave no partial financial state.
- Offline operation follows the approved access policy.
- Backup and restore preserve recoverable data and enforce safety restrictions.
- Unauthorized operations leave financial state unchanged.

Fix defects discovered by these tests and add regression coverage.

Reuse existing test infrastructure. Do not replace production rules with test-specific business behavior.

Performance and capacity benchmarking belong to Phase 43.

---

## 1. Review requirements and existing test coverage

Read:

- Repository instructions and Cursor rules.
- Approved financial rules and architectural decisions.
- Domain contracts and numeric types.
- Existing unit, integration, browser, and Electron tests.
- Local schema and transaction services.
- Commission engine.
- Sales and farmer bill workflows.
- Corrections and reversals.
- Payments, allocations, and cheque handling.
- Reports, printing, and exports.
- Sync ingestion and configuration synchronization.
- Backup and recovery implementations.
- Monitoring and Phase 41 security findings.

Identify:

1. Which business rules are approved.
2. Which scenarios already have meaningful tests.
3. Which tests use real SQLite and PostgreSQL.
4. Which scenarios use mocked external boundaries.
5. Which Windows, LAN, printer, and cloud checks remain pending.
6. Which recovery paths are implemented or deliberately blocked.
7. Whether document-number continuation has been proven.

Do not infer completion from a phase number or a passing unit-test count.

Mark this phase `IN_PROGRESS`.

---

## 2. Build a traceable test matrix

Create a matrix connecting each requirement to:

- Scenario ID.
- Preconditions.
- Test layer.
- Expected financial outcome.
- Expected audit and outbox behavior.
- Failure injection point.
- Evidence.
- Result.

Use explicit result categories:

- Passed.
- Failed.
- Blocked by prerequisite.
- Not run.
- Not applicable with explanation.

Distinguish:

- Safety behavior verified.
- Successful operation verified.

For example, blocking restoration because safe numbering is unproven verifies a guard. It does not verify an operational recovery.

Do not silently skip required tests because credentials, hardware, or policies are missing.

---

## 3. Create isolated, repeatable test environments

Use the existing monorepo tooling.

Provide separate suites for:

- Deterministic domain tests.
- Real local database and service tests.
- Cloud database and ingestion integration tests.
- Desktop and web user journeys.
- Real Windows and operator acceptance.

Use unique run identifiers for:

- Tenant and stall fixtures.
- Database directories.
- Temporary artifacts.
- Storage objects.
- Test job records.

Add preflight guards that reject destructive test execution against unapproved database paths, cloud projects, or production environments.

Do not use the operator's normal database as the default test target.

Create test databases through the real migration chain.

Keep parallel workers isolated. Tests that intentionally share a database must control their concurrency explicitly.

Cleanup must target only resources created by that run.

Do not reset a shared Supabase project or delete unrelated test stalls.

---

## 4. Define an independent financial oracle

Create a small reference model for expected financial outcomes.

Use exact decimal or scaled-integer arithmetic.

Do not derive expected values by calling the same production calculation function being tested.

Document:

- Quantity precision.
- Currency precision.
- Commission-band boundaries.
- Rounding stage and method.
- Farmer entitlement recognition.
- Buyer obligation recognition.
- Payment and allocation semantics.
- Correction and reversal treatment.
- Opening-balance treatment.

Use the approved rules from the repository.

Do not turn historical example commission bands into production policy.

Where a rule is unresolved, block only dependent expectations and report the missing decision.

The oracle should be simpler than the production implementation and independently reviewable.

Include hand-calculated examples with explicit expected values.

---

## 5. Build the canonical market-day fixture

Create a deterministic fixture containing:

- Two isolated stalls.
- Owner, cashier, and restricted staff.
- At least two farmers and two buyers.
- Multiple vegetables.
- Approved package types.
- Multiple bag-weight entries.
- Zero and nonzero opening balances.
- Sales at commission boundaries.
- Partial and full payments.
- Farmer payouts.
- A cheque payout with a leading-zero cheque number.
- A finalized correction.
- A payment reversal.
- Unsynchronized transactions.

Use stable synthetic identifiers and a controlled business date.

Include the established weight-entry example:

- 32.00 + 28.50 + 19.25 = 79.75 kg.
- Replace 28.50 with 30.00: 81.25 kg.
- Remove 19.25: 62.00 kg.

Apply tare or other weight rules only if they are implemented and approved.

Do not add category overrides, lorry owners, unsupported inventory accounting, or an unapproved cheque lifecycle.

Record expected balances after every financial step.

---

## 6. Test setup and access through real user flows

Create at least one complete journey through:

1. Web sign-in.
2. Authorized stall creation or selection.
3. Host authorization and enrollment.
4. First local owner setup.
5. Local staff creation.
6. Terminal connection.
7. Local sign-in.
8. Permission-controlled operation.

Use fixtures to accelerate focused tests, but do not use direct database seeding as the sole evidence that onboarding works.

Verify:

- Web membership does not automatically create a desktop password.
- Local staff cannot access another stall.
- Revoked devices cannot connect through the normal path.
- Restricted users cannot finalize, correct, pay, export, or restore without the applicable capability.
- Permission changes invalidate stale authority as designed.

Reuse Phase 41 coverage rather than duplicating every security test.

---

## 7. Test keyboard-first sales and buyer billing

Exercise the actual desktop interface through the preload and service boundaries.

Cover:

- Party selection.
- Vegetable and package selection.
- Price entry.
- Repeated weight entry.
- Editing and removing draft lines.
- Keyboard navigation and submission.
- Draft save and reload.
- Validation errors.
- Finalization.
- Reopening the finalized document.

Verify:

- Draft edits have no finalized financial effect.
- Finalization creates the expected buyer obligation.
- Farmer entitlement is recognized at the approved event.
- Commission uses the recorded rule snapshot.
- Bill identity and numbering are unique within their defined scope.
- Required audit and outbox records commit atomically.
- Repeated submission returns the existing outcome without duplication.

Test legitimate identical purchases with different request identities. They must not be incorrectly deduplicated merely because their amounts match.

Do not count a renderer-only mock as an end-to-end billing test.

---

## 8. Test commission precision and historical consistency

Cover:

- Values immediately below, at, and above each approved boundary.
- Fractional weights.
- Fractional prices where supported.
- Multiple lines with rounding-sensitive values.
- Minimum and maximum allowed inputs.
- Invalid negative or excessive values.
- Invalid numeric formats and non-finite values.
- Very large values within the supported numeric range.

Verify the approved rounding stage rather than accepting a tolerance for unexplained differences.

After finalization, change the applicable commission configuration and verify:

- Existing documents keep their original calculation snapshot.
- Reprints and reports preserve historical values.
- New transactions use the newly applicable configuration.
- Corrections follow the approved correction policy.

Do not allow current settings to silently rewrite prior financial history.

---

## 9. Test farmer bills and obligation identity

Finalize buyer sales involving multiple farmers.

Generate farmer bills using the actual grouping workflow.

Verify:

- Each source sale appears only where permitted.
- Farmer bills retain traceable source identities.
- Grouping does not create a second farmer obligation.
- Repeated generation does not duplicate the bill or entitlement.
- Already billed sources cannot be included again improperly.
- Partial or selective grouping follows approved rules.
- Statements and outstanding balances remain correct before and after grouping.

Check the configured initial farmer and trader numbering on a fresh isolated fixture.

Do not expect initial numbers when testing a restored or existing stall.

Verify that payments refer to canonical obligations consistently across source sales and grouped documents.

---

## 10. Test corrections, cancellations, and reversals

Cover:

- Draft correction.
- Finalized reverse-and-replace or the approved equivalent.
- Finalized cancellation.
- Repeated reversal request.
- Correction after partial payment.
- Correction after farmer bill generation.
- Correction after synchronization.
- Correction across a reporting-date boundary.

Verify:

- Original finalized records remain traceable.
- Reversal and replacement identities are linked.
- Financial effects are applied once.
- Existing payments and allocations follow the approved correction rules.
- No payment is silently deleted or moved.
- History and effective balances use the intended semantics.
- Audit and outbox records describe the complete operation.

If a scenario is deliberately unsupported, verify rejection before any partial mutation.

Do not implement a new correction policy merely to make the scenario pass.

---

## 11. Test payments, allocations, and opening balances

Cover:

- Buyer cash receipt.
- Buyer bank receipt.
- Farmer cash payout.
- Farmer bank payout.
- Farmer cheque handover.
- Partial payment.
- One payment allocated across multiple obligations.
- Multiple payments allocated to one obligation.
- Allocation correction or reversal where supported.
- Payment reversal.
- Opening-balance preparation and posting.
- Opening-balance correction.
- Explicit zero opening balance.

Verify:

- Payment records the money movement once.
- Allocation does not create another money movement.
- Allocation cannot exceed approved limits.
- Outstanding balances match the oracle.
- Reversal restores the appropriate balance once.
- Opening balances are not double-counted as current-period sales.
- Unsupported overpayments or advances are rejected.

For cheque payout:

- Preserve leading zeros in the cheque number.
- Recognize payment at physical handover according to the approved rule.
- Do not require an invented clearance or maturity transition.
- Do not support buyer cheques unless that workflow is explicitly approved.

---

## 12. Test concurrency and idempotency

Use controlled barriers to make competing requests overlap.

Cover:

- Two terminals finalizing the same draft.
- Two requests using the same idempotency key and payload.
- The same key with different payloads.
- Two payments competing for the same remaining balance.
- Two allocations competing for the same capacity.
- Correction racing payment.
- Permission revocation racing finalization.
- Maintenance entry racing a financial command.

Assert the allowed committed outcomes from the business rules.

Verify:

- No over-allocation.
- No duplicate financial effects.
- No duplicate document identity.
- No partial audit or outbox state.
- No unauthorized commit after the applicable authority boundary.

Do not rely on arbitrary sleeps to create races.

Use deterministic coordination and bounded timeouts.

---

## 13. Inject failures around local transaction commits

Build test-only failure injection at meaningful boundaries:

- Before transaction start.
- After initial business writes.
- Before ledger insertion.
- Before audit insertion.
- Before outbox insertion.
- Immediately before commit.
- Immediately after commit.
- After commit but before the response reaches the client.

For each pre-commit failure, verify complete rollback.

For each post-commit response failure:

- Reconnect or restart.
- Retry the same request safely.
- Confirm the original result.
- Confirm exactly one financial effect.

Use actual subprocess termination for selected crash tests.

An exception caught inside the same process does not prove process-crash recovery.

Keep injection hooks unavailable in production builds and inaccessible through ordinary network requests.

Do not claim process termination proves resilience to every power-loss or hardware failure mode.

---

## 14. Test offline operation and interrupted connections

Distinguish:

- Internet unavailable while LAN works.
- One terminal disconnected from the host.
- Host service stopped.
- Local access policy expired.
- Cloud reachable but authorization rejected.

Verify:

- Permitted offline billing works through the local service.
- A disconnected terminal does not become a second database authority.
- Unsaved draft behavior is accurate and recoverable where supported.
- A lost response does not cause duplicate submission.
- Service restart preserves committed records.
- Access expiry blocks the correct operations.
- Reconnection does not replay stale terminal actions without reconciliation.

Use a controlled test clock for expiry tests.

Do not change the host operating-system clock in a shared environment.

Production policy must remain fail-closed when unresolved; test fixtures must not silently become production defaults.

---

## 15. Test sync delivery, ordering, and recovery

Run local transactions through the real outbox and ingestion path.

Cover:

- Normal upload.
- Cloud unavailable.
- Timeout before cloud commit.
- Cloud commit followed by lost response.
- Duplicate batch.
- Out-of-order delivery.
- Missing predecessor.
- Partial transaction-group submission.
- Same event identity with different content.
- Unsupported event version.
- Revoked host.
- Stale worker or concurrent worker attempt.
- Restart before local acknowledgement persistence.

Verify:

- Only complete committed transaction groups become visible.
- Replays do not duplicate projections.
- Invalid events are not silently skipped.
- Local acknowledgement advances only through the verified accepted prefix.
- Retry preserves original identities and payloads.
- Worker failure does not block permitted local billing.

Exercise Phase 34 retry and reconciliation controls.

Do not reset cursors or generate new event identities to make a failed test succeed.

---

## 16. Compare local and cloud financial results

Establish a verified common committed boundary before comparison.

For deterministic parity tests, quiesce the fixture or use supported snapshot semantics.

Do not compare a growing local dataset with an older cloud projection and call the difference corruption.

Compare:

- Sales gross.
- Weight totals.
- Commission.
- Farmer entitlement.
- Buyer receivables.
- Farmer payables.
- Cash and bank movements.
- Allocations and outstanding amounts.
- Corrections and reversals.
- Opening balances.
- Party statements.
- Document counts and identities.

Check both totals and underlying records.

Matching grand totals can conceal duplicated and missing transactions that offset each other.

Use matching date, business timezone, scope, and inclusion rules.

Do not invent historical snapshot support if current cloud projections cannot answer an arbitrary past boundary.

---

## 17. Test reports, prices, printing, and exports

Verify summary and detail consistency across:

- Local reports.
- Cloud reports.
- Account statements.
- CSV exports.
- PDF exports.
- Printable bills.

Cover:

- Multi-page results.
- Empty results.
- Filter changes.
- Stale-result indicators.
- Date boundaries.
- Sinhala text.
- Exact numeric formatting.
- Leading-zero identifiers.
- Spreadsheet formula-like text.

For price reports, verify the approved minimum, maximum, and average calculations.

When there are no new sales, verify carried-forward prices retain their original observation date and do not imply new volume.

For printing:

- Initial print.
- Reprint.
- Printer unavailable.
- Spooler rejection.
- Unknown submission outcome.
- Application restart during an attempt.

Printing and reprinting must not change financial balances.

Record physical printer acceptance separately from simulated or spooler-level checks.

---

## 18. Test backup, restore, and host replacement together

Run Phase 38–39 workflows against the canonical fixture.

Cover:

- Consistent backup during billing.
- Backup containing committed unsynchronized events.
- Missing destination.
- Interrupted encryption or upload.
- Wrong key.
- Tampered artifact.
- Wrong-stall backup.
- Unsupported schema.
- Current candidate restoration.
- Older candidate with missing history.
- Replacement-host authority transfer.
- Stale sessions after restoration.
- Retired host reconnecting.

Verify document-number continuation from surviving evidence.

Keep separate tests for:

1. Complete evidence permits safe activation.
2. Missing evidence blocks activation.
3. Verification-only cancellation leaves the active database and its prior readiness unchanged.
4. Interrupted cutover retains the required maintenance restriction.

Do not clear recovery locks manually or weaken numbering checks to get a green test.

If cloud-ahead reconstruction is unsupported, verify the block and mark successful recovery for that scenario unsupported.

A complete same-host and replacement-host success path must remain independently tracked.

---

## 19. Test resource failures and monitoring behavior

In isolated test processes or volumes, cover:

- SQLite busy contention.
- Read-only destination.
- Disk-capacity failure.
- Backup storage failure.
- Monitoring provider failure.
- Logging queue exhaustion.
- Export timeout.
- Cloud rate limiting.
- Invalid external response.
- Job cancellation and restart.

Do not fill the developer's main disk to simulate storage exhaustion.

Verify:

- Financial transactions remain atomic.
- Low-space safety follows the existing policy.
- Monitoring failure does not fail a committed sale.
- Errors are actionable and redacted.
- Alerts distinguish local operation from cloud freshness.
- Acknowledgement does not falsely resolve an active incident.
- Retrying background jobs does not repeat business effects.

Check that failure artifacts contain no secrets.

---

## 20. Add deterministic generated scenarios

Extend coverage with seeded, reproducible operation sequences where useful.

Generate valid sequences of:

- Sales.
- Payments.
- Allocations.
- Corrections.
- Reversals.
- Retries.
- Sync interruptions.

Compare against the independent reference model after each step.

Assert invariants such as:

- No duplicate operation effect.
- No unauthorized negative outstanding balance.
- Allocation conservation.
- Historical record immutability.
- Complete transaction-group visibility.
- Ledger balance where the approved ledger model requires it.

Record the random seed and minimize failing sequences.

Keep a failing seed as a regression case.

Do not use generated tests to replace readable market-day examples or real user journeys.

---

## 21. Integrate the suites into CI

Reuse Phase 06 CI conventions.

Provide clear commands for:

- Fast deterministic checks.
- Local service and database integration.
- Desktop and web journeys.
- Disposable cloud integration.
- Crash and recovery scenarios.
- Windows-specific acceptance.

Run fast required suites on pull requests.

Use suitable scheduled or explicitly invoked jobs for costly Windows, cloud, and fault-injection tests.

Keep external-provider secrets unavailable to untrusted pull-request code.

Publish sanitized:

- Test results.
- Failure summaries.
- Correlation IDs.
- Screenshots where safe.
- Logs.
- Reproduction seeds.
- Environment and version metadata.

Do not attach raw databases or credential-bearing traces to general CI artifacts.

Do not count a retry-passed flaky test as a clean first-pass success without recording the flake.

Fix race conditions instead of increasing timeouts indiscriminately.

---

## 22. Run the operator acceptance journey

Create a beginner-friendly checklist using the current UI labels.

Include:

1. Sign in as local owner.
2. Verify opening balances.
3. Create farmer and buyer test records.
4. Enter multiple bag weights.
5. Finalize buyer billing.
6. Generate farmer bills.
7. Record partial and complete payments.
8. Record cheque handover.
9. Correct a finalized transaction.
10. Reverse a payment.
11. Compare statements and reports with the expected-value sheet.
12. Print and reprint.
13. Disconnect internet and perform permitted local work.
14. Reconnect and verify cloud parity.
15. Create and verify a backup.
16. Run an isolated restore.
17. Complete a supported recovery drill.
18. Verify fresh staff and terminal access.
19. Inspect monitoring and export redacted diagnostics.

For every step provide:

- Action.
- Expected result.
- Evidence to record.
- What to do if it fails.

Keep real enrolled-host, two-PC LAN, physical printer, private cloud backup, and replacement-host results separate.

---

## 23. Fix defects and publish the evidence

For each failure:

1. Preserve a reproducible case.
2. Identify the violated requirement.
3. Fix the underlying implementation.
4. Add or improve regression coverage.
5. Rerun the affected scenario.
6. Run relevant neighboring checks.

Do not change expected values to match incorrect production behavior.

Do not weaken access or recovery controls.

Use forward-only migrations if a schema correction is necessary.

Update:

- `docs/testing/end-to-end-financial-and-failure-tests.md`
- `docs/testing/financial-reference-scenarios.md`
- `docs/testing/operator-acceptance-phase-42.md`
- `docs/testing/phase-42-results.md`

Adapt paths to existing documentation conventions.

Record:

- Commit and application versions.
- Local and cloud migration versions.
- Test environment.
- Fixtures and seed.
- Passed, failed, blocked, and unrun scenarios.
- Defects fixed.
- Remaining release blockers.
- Links to sanitized evidence.

Do not describe missing live tests as passed because their mocks passed.

## Acceptance criteria

This phase is complete when:

- Approved financial rules have independent expected-value coverage.
- A complete market-day journey passes through real application boundaries.
- Concurrency and retries preserve single financial effects.
- Pre-commit failures leave no partial financial state.
- Post-commit response loss recovers idempotently.
- Offline behavior follows the approved policy.
- Sync preserves ordering, grouping, and historical identities.
- Local and cloud records agree at a verified common boundary.
- Reports, exports, and printed documents preserve financial meaning.
- Backup and recovery success paths are distinguished from safety blocks.
- Relevant security controls remain effective.
- Tests are reproducible and integrated into CI.
- Required live acceptance gaps remain explicitly visible.

Implementation of the suite and production acceptance are separate statuses.

Unresolved data corruption, duplicate financial effects, unsafe recovery, or access-control failures are production blockers.

## Required completion response

After implementation, report:

1. Test matrix and coverage added.
2. Independent financial expectations used.
3. Main files and CI changes.
4. Financial and concurrency results.
5. Crash, offline, and synchronization results.
6. Backup and recovery results, including blocked scenarios.
7. Defects fixed.
8. Real Windows, LAN, printer, and cloud acceptance status.
9. Remaining failures and production blockers.
10. Readiness for `43-performance-and-capacity-validation.md`.