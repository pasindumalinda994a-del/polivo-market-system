# Phase 43 results

**Date:** 2026-11-27  
**Guide:** [`../implementation/43-performance-and-capacity-validation.md`](../implementation/43-performance-and-capacity-validation.md)  
**Suite implementation:** complete (local automated)  
**Production capacity acceptance:** separate — hardware / LAN / enrolled-host cloud remain PENDING

## Versions / environment

| Item | Value |
| ---- | ----- |
| Application / monorepo | polivo-market-system (local workspace) |
| Node | 26.13.0 |
| OS | Windows 11 Pro 10.0.26200 |
| CPU | 11th Gen Intel Core i5-11400H @ 2.70GHz |
| RAM | ~16 GiB |
| Local SQLite | Real migrations via `@polivo/db-local` (head 022 at suite time) |
| Build mode | Vitest / test composition (`buildTestApp`), not packaged installer |
| Cloud | Reduced-scale simulation only; live enrolled-host **Not run** |

## Commands run

```powershell
$env:POLIVO_PHASE43_SMOKE='1'; pnpm exec vitest run --project performance   # 8/8
$env:POLIVO_PHASE43_SMOKE='0'; pnpm exec vitest run --project performance   # 8/8
pnpm test:phase42   # 311 fast + 15 integration
pnpm exec vitest run --project domain packages/domain/src/reports.test.ts
```

## Results table

| Scenario | Hardware / env | Dataset | Offered | Completed | Latency notes | Error rate | Peak resources | Correctness | Target comparison | Limitations |
| -------- | -------------- | ------- | ------- | --------- | ------------- | ---------- | -------------- | ----------- | ----------------- | ----------- |
| `S-LOCAL-TYPICAL` | env-local-dev | typical-stall | search×10 + finalize×8 + pay×8 (full) | all ops | finalize/search/payment p95 recorded in temp artifacts; soft budgets only | 0 | process RSS sampled | Phase 42 green after | Provisional budgets; not SLOs | Inject ≠ UI render |
| `S-LAN-MULTI-TERM` | env-local-dev | typical-stall | 4×5 finalize+search | all distinct bill numbers | concurrent finalize error rate 0 | 0 | peak outstanding ≤ terminals | unique bill numbers | Provisional | Not two-PC LAN |
| `S-LOCAL-LARGE` reports | env-local-dev | large-history | report + CSV export | 200 after cursor fix | first page + export create/poll | 0 after fix | RSS sampled | response schema valid | Provisional report budgets | PDF concurrency not load-tested |
| `S-OFFLINE-STORM` | env-local-dev | typical + synthetic outbox | backlog 120 (full) | drain reduced pending | outbox select + arrival drain | bounded rejects possible | outstanding capped | group-intact acks | drain rate measured locally | Live cloud Not run |
| Backup overhead | env-local-dev | typical-stall | snapshot+seal+overlap finalize | ok | snapshot/seal/finalize_during recorded | 0 | snapshot bytes on disk | integrity seal retained | Provisional backup budget | Upload/cutover Not run |
| `S-MIXED-SOAK` | env-local-dev | typical-stall | ~40 offers / ~45s | completed + resume | mixed lanes | 0 on resume | RSS after load vs idle | — | Not long-term stability | Short soak only |
| `S-OVERLOAD` | env-local-dev | typical-stall | staged 2→8→20/s | completed + recovery | queue_reject when outstanding ceiling | recovery errors 0 | ceiling honored | distinct keys | First missed budget = queue pressure | Stopped at ceilings |
| `S-CLOUD-300` / `500` | env-local-dev | descriptors | 24 reduced-scale | simulated accepts | synthetic delay only | 0 in simulation | n/a | n/a | **Unverified** at scale | Do not ×500 |

## Defects fixed

| Issue | Evidence | Fix |
| ----- | -------- | --- |
| `sales_summary` 500 on large-history when `nextCursor` present | Zod `too_big` on `nextCursor` (≤512) while snapshot tokens allow 4096; nested base64 cursor inflated size | Compact `{offset}.{snapshotToken}` encoding; `reportPageCursorSchema` max = snapshot max + 32; legacy cursor decode retained |

No SQLite index migration (`023`) added — `EXPLAIN QUERY PLAN` on farmers search and sales date filter used existing indexes; bottleneck was cursor contract, not missing indexes.

## Remaining release blockers (honest)

- Phase 38–42 live PENDING (LAN two-PC, enrolled-host sync/backup/recovery, printer, desktop keyboard E2E, Clerk/DPAPI production gates).
- Cloud ingest at 300–500 stalls unverified.
- Desktop keyboard→render and production-mode packaged build timings Not run.
- Long soak / representative stall PC hardware Not run.

## Evidence links

- Workload model: [workload-model.md](./workload-model.md)
- Benchmark guide: [benchmark-guide.md](./benchmark-guide.md)
- Capacity report: [capacity-report.md](./capacity-report.md)
- Code: `tests/performance/`, `scripts/phase43-benchmark.mjs`
- Cursor fix: `packages/domain/src/reports.ts`, `packages/contracts/src/reports.ts`

## Readiness for Phase 44

Automated Phase 43 suite implementation is ready to proceed to `44-windows-installers-and-service-lifecycle.md`. Do **not** treat production capacity or market-scale cloud readiness as complete while hardware, LAN, and enrolled-host gaps remain PENDING.
