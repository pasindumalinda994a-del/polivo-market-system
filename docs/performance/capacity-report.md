# Capacity report

**Date:** 2026-11-27  
**Environment class:** `env-local-dev` (developer Windows host)  
**Not:** production capacity certification

## Measured operating envelope (this host)

| Dimension | Measured | Notes |
| --------- | -------- | ----- |
| Host | Windows 11 Pro 10.0.26200; i5-11400H; ~16 GiB RAM; Node 26.13.0 | Single developer machine |
| Local stall service | Search / finalize / payment paths exercised with error rate 0 on typical-stall | Service inject timings; not desktop keyboard→render |
| Concurrent injectors | 4 terminals × 5 ops (full) with distinct finalize keys | Process-level; **not** two-PC LAN proof |
| Reports | `sales_summary` + CSV export after large-history seed | First-page + export create/poll |
| Sync backlog | Arrival-driven local outbox drain with group-intact acks | Simulated network delay; enrolled-host Not run |
| Backup | Online `sqlite.backup()` snapshot + seal; finalize during overlap | Cloud upload / cutover downtime Not run |
| Mixed soak | ~45 s mixed lanes + idle + resume (full) | Not multi-hour stability claim |
| Overload | Staged arrivals with bounded outstanding; recovery at 1/s | Queue rejects recorded when ceiling hit |
| Cloud 300/500 | Descriptors built; reduced-scale (8) simulated accepts | **Unverified** at market scale |

## Recommended initial envelope (evidence-based, provisional)

Until representative hardware and staging ingest exist:

1. Operate **one authoritative stall-service per stall** with SQLite WAL as designed.
2. Treat **2–4 concurrent billing clients on one host** as locally exercised (process injectors); confirm physical LAN separately.
3. Keep **report/export concurrency low** (single export job at a time on stall host until measured otherwise).
4. Do **not** size cloud ingest from single-stall × 500.
5. Escalation thresholds (provisional): rising finalize p95, growing outbox age, backup overlapping billing degradation, RSS climb without idle recovery — investigate before adding terminals or stalls.

## Extrapolations (explicitly labeled)

| Claim | Status |
| ----- | ------ |
| 300 active stalls sustainable ingest | **Extrapolation only** — descriptors exist; live staging Not run |
| 500 active stalls sustainable ingest | **Unverified** |
| 30,000 kg / 2 h market throughput | Business volume illustration; not measured as request rate on this host |
| Desktop keyboard p95 ≤ 50 ms | **Not run** (no Electron keyboard harness timing) |

## Storage / network

| Item | Observation |
| ---- | ----------- |
| Storage growth / busy day | Document per deployment from backup sizes; not claimed from this session’s temp DBs |
| Backup artifact size | Snapshot byte length recorded in run artifacts; seal preserves integrity checks |
| Sync network volume | Not measured against live cloud |

## Remaining gaps

- Physical two-PC LAN + impairment tools
- Enrolled-host cloud ingest at 300/500
- Desktop keyboard→render main-thread timing
- Production-mode packaged builds on target stall PCs
- Long soak (≥ hours) and paid cloud cost estimates (no invented prices)
