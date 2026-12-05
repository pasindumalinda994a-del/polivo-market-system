# 43-performance-and-capacity-validation.md

## Objective

Measure, validate, and improve Polivo Market System performance under realistic workloads.

Determine whether the system supports:

- Responsive keyboard-first billing.
- Multiple LAN terminals sharing one authoritative stall service.
- Growing SQLite datasets.
- Offline transaction accumulation and sync recovery.
- Cloud ingestion and reporting across 300–500 stalls.
- Backups, exports, and monitoring alongside normal operations.
- Controlled behavior when capacity is exceeded.

Preserve financial correctness, tenant isolation, durability, and security.

Produce reproducible measurements and an evidence-based capacity report.

Do not claim production capacity from unit tests, a single fast request, or an unrepresentative development machine.

---

## 1. Review architecture and correctness prerequisites

Read:

- Repository instructions and Cursor rules.
- Architecture and approved performance requirements.
- Numeric and financial rules.
- SQLite connection, WAL, and transaction configuration.
- Terminal connection and desktop rendering.
- Cloud ingestion and outbox worker.
- Configuration synchronization.
- Reporting and export implementations.
- Backup and recovery workflows.
- Monitoring instrumentation.
- Phase 41 security findings.
- Phase 42 test results and financial reference scenarios.
- Existing deployment and infrastructure constraints.

Identify:

1. Current performance targets.
2. Supported operating environments.
3. Expected dataset sizes and growth.
4. Existing profiling tools.
5. Known correctness failures.
6. Current cloud runtime and connection limits.
7. Pending live verification.

Do not benchmark known incorrect financial paths as successful capacity.

Independent benchmarks may continue while unrelated acceptance work remains pending, but label those limits clearly.

Mark this phase `IN_PROGRESS`.

---

## 2. Define the workload model

Create a documented workload model using confirmed requirements.

Separate:

- Stalls configured.
- Stalls concurrently active.
- Terminals per stall.
- Finalized bills per minute.
- Draft edits and weight-entry actions.
- Lines per bill.
- Weight entries per line.
- Payments and allocations.
- Report readers.
- Backup activity.
- Offline backlog.

The stated target of approximately 30,000 kg in two hours describes business volume.

Kilograms do not directly establish request count. Model the number of bags, weight entries, bills, and operators needed to represent that volume.

If assumptions are unresolved, create explicitly labeled scenarios rather than silently choosing production requirements.

For illustration only, if each of 500 active stalls finalizes five bills per minute, that represents 2,500 finalized bills per minute, approximately 41.7 per second.

That is not the total API request or sync-event rate.

Calculate actual request and event amplification from the implemented workflow.

---

## 3. Establish performance budgets

Define configurable budgets for:

- Keyboard input-to-render delay.
- Party and catalog search.
- Weight preview updates.
- Draft save.
- Bill finalization acknowledgement.
- Payment posting.
- Statement opening.
- Report summary and first page.
- Complete export generation.
- LAN reconnection.
- Sync backlog drain.
- Backup creation.
- Recovery preparation and activation.
- Memory and disk usage.

Measure p50, p95, and p99 where sample size supports them.

Include:

- Sample count.
- Error rate.
- Timeout rate.
- Measurement interval.
- Workload intensity.
- Dataset size.

Separate user-perceived duration from server processing duration.

Do not invent approved service-level objectives.

Where targets are missing, record provisional engineering targets and mark production acceptance as awaiting confirmation.

---

## 4. Build a reproducible benchmark harness

Reuse existing test and monitoring tools.

Add version-controlled workload definitions and commands for:

- Local service benchmarks.
- Desktop interaction benchmarks.
- LAN concurrency.
- Cloud ingestion.
- Web reports.
- Offline backlog recovery.
- Mixed workloads.
- Soak testing.

Record:

- Commit.
- Application versions.
- Schema versions.
- Runtime versions.
- Build mode.
- Host hardware.
- Storage type.
- Operating system.
- Network conditions.
- Cloud environment and relevant limits.
- Dataset seed.
- Workload settings.

Use production-mode application builds for acceptance measurements.

Development hot reload and debug instrumentation must not be mistaken for production behavior.

Apply explicit test-environment guards and resource ceilings.

Do not direct load generators at production by default.

---

## 5. Generate realistic synthetic datasets

Create reproducible datasets representing:

- A new stall.
- A typical operating stall.
- A large retained-history stall.
- A market with 300 stalls.
- A market with 500 stalls.

Derive row counts from documented assumptions about daily activity and retention.

Include:

- Farmers and buyers.
- Catalog records.
- Multi-line sales.
- Repeated bag weights.
- Farmer bills.
- Payments and allocations.
- Corrections and reversals.
- Audit records.
- Outbox history.
- Configuration revisions.
- Backup and monitoring metadata.

Model uneven activity.

A few busy stalls and large accounts may stress queries differently from uniformly distributed data.

Include long Sinhala names and realistic text lengths.

Use supported domain operations for representative fixtures.

If bulk loading is necessary for large history, validate the resulting dataset against the domain invariants and document what was bypassed.

Do not use invalid synthetic rows merely to inflate table sizes.

---

## 6. Verify load-generator behavior

Ensure the harness does not hide overload.

Distinguish:

- Offered work.
- Started requests.
- Completed requests.
- Rejected requests.
- Timed-out requests.
- Outstanding work.

Use arrival-driven workloads where appropriate so slower responses do not automatically reduce offered traffic and conceal queue growth.

Record scheduler lag and load-generator CPU, memory, and connection use.

Confirm the generator itself is not the bottleneck.

Use fresh request identities for distinct business operations.

Use repeated identities only in explicit retry scenarios.

Do not inflate throughput by repeatedly returning the same cached idempotent result.

---

## 7. Benchmark desktop responsiveness

Measure real user interaction paths:

- Sign-in.
- Farmer and buyer search.
- Catalog selection.
- Adding weight entries.
- Editing and removing weights.
- Keyboard navigation.
- Draft save.
- Bill finalization.
- Opening bill history.
- Viewing statements.
- Switching between large report pages.

Measure main-thread blocking and render costs.

Separate:

- Local UI work.
- IPC overhead.
- LAN or loopback request time.
- Service execution.
- Database time.

Check responsiveness while:

- Sync is active.
- A report is loading.
- A backup is running.
- Another terminal is billing.

Do not disable validation or authorization to improve input speed.

Avoid rerendering entire large lists for every keystroke when targeted updates are sufficient.

Preserve focus and keyboard behavior after optimization.

---

## 8. Benchmark local service and SQLite contention

Run concurrent workflows against one authoritative database.

Cover:

- Multiple terminals saving drafts.
- Concurrent finalizations.
- Payments and allocations.
- Report reads during billing.
- Sync reads and acknowledgement updates.
- Backup snapshots during writes.

Measure:

- Transaction duration.
- Lock-wait duration.
- Busy errors.
- Queue length.
- Request latency.
- Event-loop delay.
- CPU and memory.
- Database and WAL growth.
- Disk activity.

Verify bounded contention behavior.

Do not:

- Disable required durability settings.
- Drop audit or outbox writes.
- Split one financial transaction into unsafe partial commits.
- Open the database from renderers.
- Add competing database authorities.

Any change to WAL, checkpoint, busy-timeout, or connection behavior must be documented and tested for correctness.

---

## 9. Analyze query plans and indexes

Identify expensive queries from measurements.

Inspect plans for:

- Party search.
- Bill history.
- Outstanding balances.
- Account statements.
- Date-filtered reports.
- Outbox selection.
- Backup and recovery history.
- Cloud tenant reports.

Use representative data and real filter combinations.

Review:

- Tenant-scoped predicates.
- Composite index ordering.
- Sort operations.
- Full-table scans.
- Repeated queries.
- Unbounded result sets.
- Deep pagination.
- Expensive aggregation.

Add indexes only when evidence supports them.

Measure their impact on:

- Read latency.
- Write latency.
- Database size.
- Migration duration.

Use forward-only migrations.

Do not remove tenant predicates or weaken RLS to improve a plan.

---

## 10. Validate reporting and export capacity

Benchmark:

- Common daily summaries.
- Long account statements.
- Large bill histories.
- Wide date ranges.
- Multi-page reports.
- CSV exports.
- PDF exports with Sinhala fonts.

Measure:

- First useful result.
- Total completion time.
- Peak memory.
- Query duration.
- Generated artifact size.
- Concurrent job behavior.

Use bounded pagination, streaming, or background jobs when supported by the architecture.

Do not silently truncate reports or return incomplete exports as successful.

Preserve snapshot consistency across pages and totals.

Avoid holding long-lived database reads unnecessarily, especially where they prevent WAL cleanup.

Limit concurrent PDF generation according to measured resources.

If the deployed web runtime cannot support an export reliably, document and implement an approved execution approach rather than increasing timeouts without evidence.

---

## 11. Benchmark cloud ingestion at market scale

Use isolated tenant and host fixtures with the actual ingestion contracts.

Exercise:

- 300 active stalls.
- 500 active stalls.
- Uneven stall activity.
- Normal transaction uploads.
- Large but valid transaction groups.
- Duplicate retries.
- Concurrent configuration and monitoring traffic.

Measure:

- Accepted transaction groups per second.
- Event throughput.
- Ingestion latency.
- Database transaction duration.
- Connection usage.
- Lock contention.
- Duplicate-processing overhead.
- Rejection and timeout rates.
- Cloud projection freshness.

Keep authentication, signature verification, RLS or server authorization, and transactional grouping enabled.

Load credentials must be isolated and authorized through test fixtures, not production bypasses.

Report throughput in both business operations and events.

Do not equate a successful HTTP response with verified cloud application unless that is the endpoint's actual contract.

---

## 12. Test offline backlog and reconnect storms

Model documented outage durations and resulting backlog sizes.

Test:

- One stall reconnecting.
- Many stalls reconnecting gradually.
- A large group reconnecting together.
- Ongoing local sales while backlog drains.
- Intermittent connectivity during recovery.
- Cloud throttling.

Measure:

- Backlog age.
- Pending events and transaction groups.
- Drain rate.
- Time until caught up.
- New-event freshness.
- Retry amplification.
- CPU, memory, and database impact.

Verify:

- Backoff and jitter spread retries.
- Batch limits respect actual byte sizes.
- Complete transaction groups remain intact.
- Worker concurrency is bounded.
- One busy stall does not indefinitely starve others.
- Local billing remains responsive.
- Configuration refresh is not trapped behind a blocked financial event.

Do not increase throughput by skipping events, deleting pending history, or advancing cursors without verified receipts.

---

## 13. Test LAN conditions and terminal count

Run on actual LAN terminals where available.

Test:

- Normal network.
- Added latency.
- Packet loss.
- Temporary disconnection.
- Host restart.
- Increasing terminal concurrency.

Use controlled network impairment tools in the test environment.

Record actual terminal count and network characteristics.

Verify:

- Request timeouts are bounded.
- Reconnection does not produce retry storms.
- Lost responses preserve idempotency.
- UI status explains connection loss.
- Terminals do not accumulate unbounded requests.
- Stale financial commands are handled according to the established policy.

Do not describe multiple processes on one machine as proof of real two-PC LAN acceptance.

---

## 14. Measure backup and recovery overhead

Benchmark Phase 38–39 workflows with small, typical, and large databases.

Measure:

- Snapshot duration.
- Validation duration.
- Encryption duration.
- Temporary storage requirement.
- Cloud upload and download duration.
- Candidate preparation.
- Migration duration.
- Reconciliation.
- Cutover downtime.
- Post-restore validation.

Measure billing latency during an online backup.

Distinguish:

- Recovery preparation time.
- Actual service-unavailable time.
- Complete recovery time, including required operator steps.

Do not count a correctly blocked restore as successful recovery-time evidence.

Where numbering continuation or cloud-history reconstruction is unresolved, record the scenario as blocked.

Preserve integrity checks and recovery authorization while optimizing.

---

## 15. Run mixed workloads and soak tests

Combine realistic activity:

- Billing.
- Payments.
- Searches.
- Report reads.
- Sync uploads.
- Configuration refresh.
- Backups.
- Monitoring.
- Periodic exports.

Run a sustained test long enough to observe:

- Memory growth.
- Connection leaks.
- WAL growth.
- Unbounded queues.
- Temporary-file accumulation.
- Retry accumulation.
- Job overlap.
- Performance degradation.

Document the duration and rationale.

Include an idle period followed by renewed activity.

Check whether resources return to an expected baseline.

Do not claim long-term stability from a brief burst test.

Keep long-running test commands observable and cancellable, with progress and resource limits.

---

## 16. Validate overload behavior

Increase load in controlled stages beyond the target.

Identify:

- First missed latency budget.
- First growing queue.
- Saturating resource.
- Error-rate change.
- Maximum stable observed throughput.
- Recovery behavior after load decreases.

Verify the system:

- Rejects or delays work predictably.
- Uses bounded queues.
- Preserves financial atomicity.
- Avoids duplicate effects.
- Keeps health reporting useful.
- Recovers without manual database repair.

Distinguish overload from data corruption.

Do not keep increasing traffic after safety or cost ceilings are reached.

Stop tests on unexpected financial inconsistencies, uncontrolled disk growth, or scope violations.

---

## 17. Optimize measured bottlenecks

Prioritize changes using collected evidence.

Potential improvements include:

- Better indexes.
- Eliminating repeated queries.
- Smaller validated response payloads.
- Bounded pagination.
- Reduced renderer work.
- Shorter transaction critical sections.
- Batched nonfinancial background work.
- Controlled worker concurrency.
- Streaming exports.
- Reduced redundant polling.

For every optimization:

1. Record the baseline.
2. Explain the bottleneck.
3. Make a focused change.
4. Run correctness and security regressions.
5. Repeat the relevant benchmark.
6. Record benefits and tradeoffs.

Any cache must retain tenant, permission, filter, and freshness boundaries.

Do not introduce stale authorization or misleading financial totals through caching.

Avoid architectural rewrites without evidence that simpler improvements are insufficient.

---

## 18. Recheck financial correctness after load

Run the Phase 42 oracle and reconciliation checks after each significant workload.

Verify:

- Expected committed sales.
- Buyer obligations.
- Farmer entitlements.
- Commission snapshots.
- Payments and allocations.
- Corrections and reversals.
- Document identities.
- Audit and outbox completeness.
- Local-cloud parity at a verified common boundary.

Count submitted, committed, rejected, and retried operations separately.

Check underlying identities as well as totals.

Matching totals alone can hide offsetting duplicates and omissions.

A fast run with incorrect financial results fails performance acceptance.

---

## 19. Produce capacity and resource estimates

Report measured capacity within the tested environment.

Include:

- Sustainable observed workload.
- Terminal count.
- Active stalls.
- Dataset sizes.
- Peak resource usage.
- Storage growth per business day.
- Backup storage growth.
- Sync and backup network volume.
- Cloud request and connection demand.
- Operating margin below observed saturation.

Separate measured values from extrapolations.

State assumptions and uncertainty for every extrapolation.

Do not multiply a single-stall result by 500 and present it as verified market capacity.

If estimating costs, use verified provider information and the actual planned configuration. Do not invent prices or subscription limits.

Recommend an initial operating envelope and escalation thresholds based on evidence.

---

## 20. Integrate repeatable performance checks

Add stable, bounded regression checks to the existing workflow.

Use controlled runners for meaningful comparisons.

Avoid fragile wall-clock assertions on highly variable shared CI machines.

Separate:

- Fast query or workload smoke checks.
- Controlled benchmark runs.
- Windows hardware acceptance.
- Authorized staging load tests.
- Long soak tests.

Retain sanitized benchmark artifacts with:

- Run configuration.
- Raw measurements.
- Percentile summaries.
- Errors.
- Resource observations.
- Correctness results.

Set retention limits for large traces.

Do not expose credentials, private records, or raw production databases in artifacts.

---

## 21. Publish results and operator guidance

Add or update:

- `docs/performance/workload-model.md`
- `docs/performance/benchmark-guide.md`
- `docs/performance/capacity-report.md`
- `docs/performance/phase-43-results.md`

Adapt paths to existing conventions.

Provide a results table containing:

- Scenario.
- Hardware and environment.
- Dataset.
- Offered workload.
- Completed workload.
- Latency percentiles.
- Error rate.
- Peak resource use.
- Correctness result.
- Target comparison.
- Limitations.

Document:

- Recommended host specifications based on measurements.
- Supported tested terminal count.
- Expected backup and recovery durations.
- Safe export concurrency.
- Sync recovery expectations.
- Capacity warning thresholds.
- Remaining untested conditions.

Keep manual infrastructure changes and paid service upgrades identified as operator decisions.

Update the progress tracker honestly.

## Acceptance criteria

This phase is complete when:

- Workload assumptions are explicit.
- Performance targets are approved or clearly marked provisional.
- Benchmarks are reproducible.
- Desktop and LAN responsiveness are measured.
- SQLite contention and dataset growth are evaluated.
- Cloud capacity is tested at the intended scale or clearly marked unverified.
- Reconnect storms, mixed workloads, and overload are exercised.
- Backup and recovery overhead is measured without weakening safeguards.
- Identified bottlenecks are fixed or documented.
- Financial and security regressions pass after optimization.
- Capacity conclusions distinguish measurements from estimates.
- Remaining hardware, cloud, policy, and recovery gaps are visible.

Production capacity readiness requires representative hardware and cloud evidence. A passing local benchmark alone is insufficient.

## Required completion response

After implementation and validation, report:

1. Workload model and assumptions.
2. Hardware, datasets, and environments tested.
3. Latency, throughput, and error results.
4. Local, LAN, and cloud bottlenecks.
5. Offline backlog and reconnect-storm results.
6. Backup, recovery, and soak-test results.
7. Optimizations and before/after measurements.
8. Financial and security regression results.
9. Supported tested capacity and remaining production gaps.
10. Readiness for `44-windows-installers-and-service-lifecycle.md`.