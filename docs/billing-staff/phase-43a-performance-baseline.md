# Phase 43A performance baseline

**Date:** 2026-12-02  
**Purpose:** Record the Phase 43 measurements that later Phase 43M regression compares against. Thresholds already written in [../performance/phase-43-results.md](../performance/phase-43-results.md) and [../performance/workload-model.md](../performance/workload-model.md) stay as they are. This phase does not publish new budgets.

## This session

| Item     | Value                                                                       |
| -------- | --------------------------------------------------------------------------- |
| Command  | `pnpm test:phase43`                                                         |
| Mode     | `full` (`POLIVO_PHASE43_SMOKE=0`)                                           |
| Started  | `2026-12-02T07:15:32.731Z`                                                  |
| Result   | PASS. 8 files, 8 tests, 38.45s wall time for the Vitest performance project |
| Node     | `v26.13.0`                                                                  |
| OS       | Windows `10.0.26200`                                                        |
| CPU      | 11th Gen Intel Core i5-11400H @ 2.70GHz, 12 logical processors              |
| RAM      | 16,867,041,280 bytes total; 3,847,503,872 bytes free at start               |
| Metadata | `artifacts/performance/run-meta-1796195732732.json`                         |
| Smoke    | Not run. Full mode passed.                                                  |

The eight tests that passed, matching the existing harness:

| Test file                                                         | What it measures                                               |
| ----------------------------------------------------------------- | -------------------------------------------------------------- |
| `tests/performance/stall-service.phase43-local-service.test.ts`   | Search, finalize, and payment latency on the typical-stall set |
| `tests/performance/stall-service.phase43-contention.test.ts`      | Concurrent finalize and search, distinct bill numbers          |
| `tests/performance/stall-service.phase43-reports-exports.test.ts` | `sales_summary` first page and CSV export job                  |
| `tests/performance/stall-service.phase43-sync-backlog.test.ts`    | Pending outbox selection and bounded drain                     |
| `tests/performance/stall-service.phase43-backup-recovery.test.ts` | Snapshot, seal, and finalize during backup                     |
| `tests/performance/stall-service.phase43-mixed-soak.test.ts`      | Mixed lanes, idle, resume                                      |
| `tests/performance/stall-service.phase43-overload.test.ts`        | Staged arrival rate and queue pressure                         |
| `tests/performance/stall-service.phase43-cloud-scale.test.ts`     | Reduced-scale 300/500 descriptor simulation                    |

The runner does not print p95 milliseconds to the console. Per-operation samples remain inside the test process. The 2026-11-27 table in `docs/performance/phase-43-results.md` is still the narrative baseline: local search/finalize/payment, four-way contention, large-history reports, offline drain, backup overlap, short soak, overload ceilings, and a reduced cloud simulation. This 2026-12-02 run confirms that suite still passes on this PC. It does not replace those notes and it does not turn provisional budgets into service levels.

## Not measured again

- Application startup to first window.
- Dashboard card load. The six-card dashboard does not exist yet.
- Desktop keyboard to rendered bill.
- Physical printer.
- Two-PC LAN.
- Enrolled-host cloud at 300–500 stalls.
- Packaged production build.

Those remain **Not run**, as already stated in the Phase 43 results. Phase 43M must compare against the existing provisional budgets, not against a guess from this wall-clock total.
