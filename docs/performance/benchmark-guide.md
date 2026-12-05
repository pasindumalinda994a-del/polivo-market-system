# Performance benchmark guide

**Guide:** [`../implementation/43-performance-and-capacity-validation.md`](../implementation/43-performance-and-capacity-validation.md)  
**Workload model:** [`workload-model.md`](./workload-model.md)

## Purpose

Reproducible local benchmarks for stall-service, SQLite contention, reports, sync backlog simulation, backup overhead, mixed soak, overload, and reduced-scale cloud fixtures. Production capacity requires representative Windows hardware and authorized staging evidence — local green runs are not production acceptance.

## Commands

From the repository root:

| Command | Purpose |
| ------- | ------- |
| `pnpm test:phase43:smoke` | Bounded smoke (`POLIVO_PHASE43_SMOKE=1`); CI-friendly |
| `pnpm test:phase43` | Full performance project (larger datasets / soak) |
| `pnpm bench:phase43` | Same as full via `scripts/phase43-benchmark.mjs --full` |
| `pnpm test:phase42` | Financial correctness regression after optimizations |

Artifacts:

- Per-run JSON under the OS temp Phase 43 run directory (`artifacts/` inside the temp root).
- Runner metadata under `artifacts/performance/` (gitignored).
- Retention: delete local artifacts when finished; do not commit credentials, customer DBs, or unsanitized traces.

## Environment guards

- Disposable SQLite paths only (`phase43-` / temp markers).
- `POLIVO_ALLOW_PRODUCTION_LOAD` must not be set for default runs.
- Cloud ingest never targets production URLs by default.
- Resource ceilings: max outstanding requests, generator RSS, run duration (`tests/performance/helpers/env-guards.ts`).

## Workload definitions

Versioned JSON under `tests/performance/workloads/`:

- `local-typical.json` — `S-LOCAL-TYPICAL`
- `contention.json` — `S-LAN-MULTI-TERM` (process concurrency ≠ two-PC LAN)
- `mixed-soak.json` — `S-MIXED-SOAK`
- `overload.json` — `S-OVERLOAD`
- `cloud-scale.json` — `S-CLOUD-300` / `S-CLOUD-500` descriptors + reduced-scale simulation

## Suite map

| File | Covers |
| ---- | ------ |
| `stall-service.phase43-local-service.test.ts` | Search, finalize, payment latencies |
| `stall-service.phase43-contention.test.ts` | Concurrent injectors / unique bill numbers |
| `stall-service.phase43-reports-exports.test.ts` | Report first page, CSV export, `EXPLAIN QUERY PLAN` |
| `stall-service.phase43-sync-backlog.test.ts` | Outbox select + arrival-driven drain |
| `stall-service.phase43-backup-recovery.test.ts` | Snapshot/seal + finalize during backup |
| `stall-service.phase43-mixed-soak.test.ts` | Mixed lanes + idle + resume |
| `stall-service.phase43-overload.test.ts` | Staged overload + recovery |
| `stall-service.phase43-cloud-scale.test.ts` | 300/500 descriptors; reduced-scale simulation |

## Measurement rules

- Record offered / started / completed / rejected / timed-out / outstanding.
- Prefer arrival-driven load so slow responses do not shrink offered traffic.
- Fresh idempotency keys per distinct business operation.
- Keep auth, signatures (where applicable), audit, and outbox enabled.
- Separate measured values from extrapolations in results docs.
- Do not claim two-PC LAN or enrolled-host 300–500 capacity from single-process benches.

## CI

`.github/workflows/ci.yml` runs **`pnpm test:phase43:smoke` only**. No fragile wall-clock assertions. Full benches remain manual/local or authorized staging.
