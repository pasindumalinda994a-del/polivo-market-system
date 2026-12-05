# Performance workload model

**Guide:** [`../implementation/43-performance-and-capacity-validation.md`](../implementation/43-performance-and-capacity-validation.md)  
**Status:** Explicit labeled engineering scenarios — not approved production SLOs.  
**Date:** 2026-11-27

## Confirmed product context

| Item | Source | Notes |
| ---- | ------ | ----- |
| Market scale target | Architecture §18 | 300–500 stalls must be **measured**, not assumed from stack choice |
| Business volume illustration | Phase 43 guide | ~30,000 kg in two hours describes **business volume**, not request rate |
| Local authority | Architecture | One SQLite WAL DB per stall; stall-service only |
| Terminals | Overview | Multiple LAN terminals share one stall service |
| Correctness gate | Phase 42 | Do not treat financially incorrect fast paths as capacity |

Unresolved product SLOs are recorded as **provisional engineering targets** below. Production acceptance remains awaiting confirmation.

## Volume → request amplification (assumptions)

Labeled scenario `ASSUME-KG-VOLUME-v1` (engineering illustration only):

| Assumption | Value | Label |
| ---------- | ----- | ----- |
| Target business volume | 30,000 kg / 2 h | product illustration |
| Typical bag net weight | 50 kg | `ASSUME-BAG-KG-50` |
| Bags for that volume | 600 bags | derived |
| Weight entries per bag | 1 | `ASSUME-ONE-WEIGH-PER-BAG` |
| Bags (lines) per finalized bill | 3 | `ASSUME-LINES-PER-BILL-3` |
| Finalized bills for that volume | 200 bills / 2 h ≈ **1.67 bills/min** market-wide if one stall handled all kg | derived; unrealistic for one stall |
| Operators / active stalls for volume | Prefer spread across many stalls | see scenarios |

**API amplification per finalized bill** (from implemented stall-service workflow):

| Step | Requests (typical) |
| ---- | ------------------ |
| Party / catalog search or select | 2–4 GETs (often cached in UI) |
| Draft create | 1 POST `/sales/drafts` |
| Draft edits / weight updates | 0–N PUT `/sales/drafts/:id` |
| Preview | 1 POST `.../preview` |
| Finalize | 1 POST `.../finalize` |
| Optional payment | GET obligations + POST preview + POST `/payments` |
| Outbox sync | Background worker batches (not 1:1 with finalize) |

Conservative hot-path count for finalize-only: **≈3–5 mutating/preview calls per bill**, plus reads. Do **not** equate kg or bills/min with cloud ingest events without measuring outbox group size.

Illustrative (guide): if **500 active stalls** each finalize **5 bills/min**, that is **2,500 bills/min ≈ 41.7/s** finalized bills — still not total API or sync-event rate. That illustration is scenario `S-CLOUD-500` intensity, **unverified** until measured.

## Dimensions (always report separately)

| Dimension | Meaning |
| --------- | ------- |
| Stalls configured | Provisioned / enrolled |
| Stalls concurrently active | Generating load in the run |
| Terminals per stall | Concurrent clients on one service |
| Finalized bills per minute | Business throughput |
| Draft edits / weight actions | UI/service write intensity |
| Lines per bill / weights per line | Payload size |
| Payments and allocations | Post-sale settlement load |
| Report readers | Concurrent report/export jobs |
| Backup activity | Online snapshot during billing |
| Offline backlog | Pending outbox events / transaction groups |

## Labeled scenarios

| ID | Intent | Configured stalls | Concurrent active | Terminals/stall | Dataset | Notes |
| -- | ------ | ----------------- | ----------------- | --------------- | ------- | ----- |
| `S-LOCAL-NEW` | Cold / empty stall | 1 | 1 | 1 | `new-stall` | Baseline empty DB |
| `S-LOCAL-TYPICAL` | One operating-day profile | 1 | 1 | 1–2 | `typical-stall` | Primary local bench |
| `S-LOCAL-LARGE` | Retained history stress | 1 | 1 | 2–4 | `large-history` | Query plans + contention |
| `S-LAN-MULTI-TERM` | Multi-terminal on one host service | 1 | 1 | 2–4 | `typical-stall` or `large-history` | Process concurrency ≠ two-PC LAN proof |
| `S-CLOUD-300` | Market-scale ingest | 300 | up to 300 | n/a | `market-300` | Auth/signatures on; mark unverified if reduced-scale only |
| `S-CLOUD-500` | Upper market-scale ingest | 500 | up to 500 | n/a | `market-500` | Same honesty rule |
| `S-OFFLINE-STORM` | Reconnect + backlog drain | 1–N | reconnecting | 1 | backlog fixture | Arrival-driven retries |
| `S-MIXED-SOAK` | Sustained mixed work | 1 | 1 | 2 | `typical-stall` / `large-history` | Bounded duration |
| `S-OVERLOAD` | Staged beyond target | 1 | 1 | rising | `typical-stall` | Stop on safety ceilings |

Desktop keyboard→render and physical two-PC LAN are separate acceptance dimensions; automated service benches do not substitute for them.

## Provisional engineering budgets

**Status:** provisional — awaiting product approval. Not approved SLOs.

| Metric | Provisional p95 | Unit | Notes |
| ------ | --------------- | ---- | ----- |
| Keyboard input-to-render | 50 | ms | UI main-thread; desktop harness PENDING if Not run |
| Party / catalog search | 150 | ms | Service + DB; UI separate |
| Weight preview update | 100 | ms | Service preview path |
| Draft save | 200 | ms | POST/PUT draft |
| Bill finalization acknowledgement | 500 | ms | Service finalize ack |
| Payment posting | 500 | ms | POST `/payments` |
| Statement opening | 750 | ms | First useful statement page |
| Report summary / first page | 1_000 | ms | First useful result |
| Complete CSV export | 5_000 | ms | Bounded page/export; size-dependent |
| Complete PDF export | 15_000 | ms | Sinhala fonts; concurrency limited |
| LAN reconnection | 3_000 | ms | Until usable; LAN PENDING |
| Sync backlog drain (local stall) | scenario | events/s | Report measured drain rate |
| Backup creation (typical DB) | 30_000 | ms | Snapshot+seal; billing must stay usable |
| Recovery preparation | scenario | ms | Prep ≠ cutover downtime |
| Stall-service RSS (typical) | 512 | MiB | Soft ceiling for soak observation |
| Local DB + WAL growth / busy day | document | MiB/day | Measured per run |

Always report: sample count, error rate, timeout rate, measurement interval, workload intensity, dataset size. Separate **user-perceived**, **server processing**, and **database** durations when instrumented.

## Dataset profiles

| Dataset ID | Intent | Seeding |
| ---------- | ------ | ------- |
| `new-stall` | Bound DB + binding only | Domain/DB init |
| `typical-stall` | Catalog, openings, ~one day sales/payments | Supported HTTP domain ops |
| `large-history` | Many parties, multi-day sales, uneven busy accounts, long Sinhala names | Domain ops; bulk SQL only if documented + invariant-checked |
| `market-300` / `market-500` | Isolated multi-stall ingest fixtures | Test fixtures; not production tenants |

Uneven activity is intentional: a few busy traders/farmers stress search and statements differently from uniform rows.

## Environment classes

| Class | Use |
| ----- | --- |
| `env-local-dev` | Developer machine; not production capacity proof |
| `env-ci-smoke` | Bounded smoke; no fragile wall-clock gates |
| `env-windows-hw` | Representative Windows host acceptance (PENDING until run) |
| `env-staging-cloud` | Authorized staging ingest (PENDING / never production by default) |

## Honesty rules

1. Do not multiply single-stall results by 300 or 500 and call it verified market capacity.
2. Separate measured values from extrapolations; state assumptions.
3. Keep authentication, signatures, audit, outbox, and durability enabled.
4. A fast run with incorrect financial results **fails** performance acceptance.
5. Label cloud 300/500 and LAN two-PC as **unverified** until representative evidence exists.
