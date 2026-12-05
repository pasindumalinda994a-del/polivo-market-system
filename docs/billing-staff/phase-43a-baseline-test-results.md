# Phase 43A baseline test results

**Date:** 2026-12-02  
**Git commit:** `033f96333bcdbc4467fc0b20d7297ca48e0ed27d`  
**Branch:** `development`  
**Working tree:** dirty Phase 38–43 changes preserved. This phase was not committed.  
**Environment:** Windows `10.0.26200`, Node `v26.13.0`, local workspace. No production database. No secrets recorded.  
**Test stall:** none created. Synthetic data stays inside existing Vitest databases.  
**Staff role:** not signed in on a live desktop.  
**Fixture IDs / bill numbers / operation IDs:** not assigned outside the existing Phase 42 and Phase 43 suites.

A row is PASS only when this session executed it and the command exited 0. Prior tracker claims are not reused as this session’s PASS.

## Commands this session

| Command                                                                                                                           | Result                                                                                                                                                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm exec vitest run --project domain packages/domain/src/billing-staff-rollout.test.ts packages/domain/src/permissions.test.ts` | PASS. 2 files, 11 tests                                                                                                                                                                                                                                |
| `pnpm exec vitest run --project desktop apps/desktop/src/renderer/src/billing/billing-shortcuts.test.ts`                          | PASS. 1 file, 4 tests                                                                                                                                                                                                                                  |
| `pnpm --filter @polivo/domain typecheck`                                                                                          | PASS                                                                                                                                                                                                                                                   |
| `pnpm exec eslint` on the four touched TypeScript files                                                                           | PASS                                                                                                                                                                                                                                                   |
| `pnpm test:phase42`                                                                                                               | PASS. Fast 313 tests (54 files). Integration 15 tests (5 files). The fast count is 2 above the 2026-11-27 record of 311 because this phase added two rollout tests in the domain project. Financial assertions were not edited. Integration stayed 15. |
| `pnpm test:phase43`                                                                                                               | PASS. Mode `full` (`POLIVO_PHASE43_SMOKE=0`). 8 files, 8 tests, 38.45s. Metadata: `artifacts/performance/run-meta-1796195732732.json`                                                                                                                  |

## Not run this session

| Command or check                                                                         | Status                                                                    |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `pnpm test:phase43:smoke`                                                                | Not run. The full performance project passed.                             |
| `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`                                 | Not run for the whole repo.                                               |
| `pnpm test:e2e:web`, `pnpm test:e2e:desktop`, `pnpm test:db-cloud`                       | Not run.                                                                  |
| Phase 41 security denial file `tests/integration/stall-service.security-denials.test.ts` | Not run. The 2026-11-26 local verification remains the last recorded run. |
| Live desktop, LAN, printer, enrolled-host sync, backup restore                           | Not run.                                                                  |

## Phase 43A cases

### A01 — Existing application and role verification

- **Result:** BLOCKED
- **Expected:** Start the stall service and desktop, sign in each role, and confirm current access.
- **Actual:** Not started. Roles and capabilities were read from code and recorded in [phase-43a-role-capability-matrix.md](./phase-43a-role-capability-matrix.md). The shortcut regression locked the existing Ctrl map.
- **Issue:** Needs a running host and staff accounts.

### A02 — Existing buyer and farmer financial workflow

- **Result:** BLOCKED for a live walkthrough. Automated market-day coverage PASS inside `pnpm test:phase42`.
- **Expected:** Synthetic sale, farmer issue, payments, print, sync, and local/cloud cutoff.
- **Actual:** `tests/integration/stall-service.phase42-market-day.test.ts` passed as part of the 15 integration tests (oracle across openings, sales, payments, and cheque; commission snapshot after a policy change). No live print, no live sync, no cutoff totals copied out.
- **Issue:** Do not treat the suite as a desktop or cloud-parity PASS.

### A03 — Backup, recovery, security, and performance

- **Result:** PARTIAL
- **Expected:** Backup, verify, restore on a disposable database; Phase 41, 42, and 43 suites.
- **Actual:** Phase 42 backup tests passed inside the integration run (`creates a consistent snapshot…`, `verifies maintenance gate blocks business writes`). Phase 43 backup measurement passed inside the 8 performance tests. No restore onto a second database was performed. Phase 41 was not re-run. Performance PASS is recorded in [phase-43a-performance-baseline.md](./phase-43a-performance-baseline.md).
- **Issue:** No verified operator backup of a QA stall exists.

### A04 — Complete user-scenario coverage

- **Result:** PASS as an inspection record. Source gaps remain blockers for later phases.
- **Expected:** Map U01–U47, record conflicts and missing documents.
- **Actual:** [phase-43a-user-flow-traceability-matrix.md](./phase-43a-user-flow-traceability-matrix.md) has one row per U01–U47. `Pasted markdown(1).md` and a separate Test Cases Document were not found and are named in that file.
- **Issue:** Missing narrative sources. Decisions 01–07 stay unresolved.

### A05 — Tenant isolation

- **Result:** BLOCKED
- **Expected:** Stall A cannot read or post Stall B data.
- **Actual:** Not executed against two stalls. Existing cloud isolation tests were not re-run. Local routes are stall-scoped in code; that reading is not a PASS.

### A06 — Existing offline behaviour

- **Result:** BLOCKED
- **Expected:** Bill with internet down, then sync; block commits when the host is unreachable.
- **Actual:** Network was not disconnected. No sync status screenshot.

### A07 — Existing financial idempotency

- **Result:** PASS for the automated suite only.
- **Expected:** One operation, one financial result, under retry.
- **Actual:** `tests/integration/stall-service.phase42-concurrency.test.ts` and `tests/integration/stall-service.phase42-failure-injection.test.ts` passed inside `pnpm test:phase42` (same key returns one effect; different payload conflicts; after-commit retry recovers; crash before commit leaves no partial write).
- **Issue:** No extra manual retry was performed outside that suite.

### A08 — Cashier regression and rollout isolation

- **Result:** BLOCKED for a live Cashier sign-in. Code boundary PASS.
- **Expected:** Cashier screens and shortcuts unchanged; new workspace isolated; no new grants.
- **Actual:** `billing-shortcuts.test.ts` asserts the Ctrl map and rejects F-key chords. `billing-staff-rollout.test.ts` asserts the helper defaults off and the recommended profiles are unchanged. No desktop sign-in.

### A09 — Financial baseline reconciliation

- **Result:** BLOCKED for a recorded cutoff.
- **Expected:** Write down outstanding, sales, commission, payments, and the cutoff.
- **Actual:** No QA stall totals were captured. The Phase 42 market-day test compares its own synthetic fixture with the oracle and passed. Those fixture numbers were not copied here, and they are not a future regression baseline for a persistent stall.

## Manual steps still required

Do these on a disposable development stall. Do not point `POLIVO_LOCAL_DB_PATH` at a database you need to keep, and do not restore over it.

1. Start the stall service from the repo root with `pnpm dev:service`, using a new absolute SQLite path.
2. Start the desktop with `pnpm dev:desktop`.
3. Sign in as the local owner, then as a billing-staff account, then as a cashier account. Open Billing, Farmer bills, Payments, and Reports. Confirm a cashier can open Payments and a billing-staff account is still governed by the existing capability snapshot.
4. On the synthetic stall only, create a buyer sale, finalize it, record a payment the signed-in role is allowed to post, issue the farmer bill, and pay the farmer. Print or preview. Write the bill numbers, payment ids, and totals into a copy of this file.
5. Create a backup from the desktop Backup panel. Verify it. Restore only into a second empty folder. Compare counts with the source. Delete the restored copy when finished.
6. Disconnect the PC from the internet, leave the stall service running, and finalize one more synthetic bill. Reconnect and use Sync to confirm one upload. Then stop the stall service and confirm the desktop will not finalize.
7. Repeat a cross-stall read only after a second synthetic stall exists. Expect rejection.

Until those steps are done, A01, A02’s live half, A03’s restore, A05, A06, A08’s live half, and A09 stay blocked.
