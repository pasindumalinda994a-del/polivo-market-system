# Phase 43A baseline inspection

**Date:** 2026-12-02  
**Guide:** [../implementation/43A-baseline-inspection-scope-and-safety-contracts.md](../implementation/43A-baseline-inspection-scope-and-safety-contracts.md)  
**Status:** Inspection recorded. Phase 43A is not complete. No financial behavior was changed.

## Repository checkpoint

| Item           | Inspected value                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------ |
| Branch         | `development` (tracks `origin/development`)                                                      |
| HEAD           | `033f96333bcdbc4467fc0b20d7297ca48e0ed27d` (`033f963`, message `fix the ci issue 3`)             |
| Working tree   | Large uncommitted Phase 38–43 delta plus this phase. It was not discarded, staged, or committed. |
| Feature branch | Not created. Checkpoint commit was declined for this phase.                                      |

HEAD does not contain the Phase 38–43 implementation. That implementation is the dirty working tree. Treat the working tree, not `033f963` alone, as the Phase 43 build under inspection.

## Sources read

| Source                         | Result                                                                                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase guides 01–43             | Present under `docs/implementation/`. Reviewed as the original phase record in this repository.                                                                                             |
| Billing Staff roadmap          | `docs/Billing Staff F Doc/Polivo-Billing-Staff-Roadmap-43A-43M-20261130.md`                                                                                                                 |
| Latest design on disk          | `docs/Billing Staff F Doc/Polivo-Billing-Staff-Design-Review-SI (1).html`, dated 2026-11-30, layouts D/B/F/A/H/C/R/P/V/Q/S, flows U01–U47, decisions 01–08                                  |
| Design filename in the roadmap | `Polivo-Billing-Staff-Design-Review-SI(3).html` was **not** found. The file above matches the roadmap’s described content. Filename mismatch is recorded. A third version was not invented. |
| Original five user scenarios   | `Pasted markdown(1).md` was **not** found. Blocker for reconciling the five narrative scenarios. Design section 01 summarizes eight source sketches only.                                   |
| Separate Test Cases Document   | **Not found.** Blocker for a second scenario catalog.                                                                                                                                       |
| ADRs 0001–0027                 | Present under `docs/decisions/`. Financial authority for current money math is ADR 0003.                                                                                                    |
| Security matrix                | `docs/security/access-control-matrix.md`                                                                                                                                                    |
| Phase 42 and 43 result docs    | `docs/testing/phase-42-results.md`, `docs/performance/phase-43-results.md`                                                                                                                  |

## Package map

| Area                                           | Path                                                                                                                                                                       |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desktop (Electron, Vite, React)                | `apps/desktop`                                                                                                                                                             |
| Web (Next.js)                                  | `apps/web`                                                                                                                                                                 |
| Local stall service (Fastify)                  | `apps/stall-service`                                                                                                                                                       |
| Shared contracts (Zod)                         | `packages/contracts`                                                                                                                                                       |
| Financial domain                               | `packages/domain`                                                                                                                                                          |
| UI library (Tailwind, shadcn-style primitives) | `packages/ui`                                                                                                                                                              |
| Local SQLite                                   | `packages/db-local`                                                                                                                                                        |
| Supabase / cloud                               | `packages/db-cloud`, `supabase/migrations`                                                                                                                                 |
| Local staff auth                               | `apps/stall-service/src/auth`, `apps/stall-service/src/http/local-staff-routes.ts`                                                                                         |
| Sync                                           | `apps/stall-service/src/sync`, `apps/web` ingest routes                                                                                                                    |
| Backup and recovery                            | `apps/stall-service/src/backup`, `apps/stall-service/src/recovery`                                                                                                         |
| Printing                                       | `apps/stall-service/src/commands/print-commands.ts`, `packages/domain/src/printing.ts`                                                                                     |
| Automated tests                                | Vitest projects in `vitest.config.ts`; integration `tests/integration`; financial oracle `tests/financial-oracle`; performance `tests/performance`; Playwright `tests/e2e` |

No duplicate package was added.

## Technology stack (from root `package.json` and phase 04/07 records)

| Tool          | Version recorded in the repo                                            |
| ------------- | ----------------------------------------------------------------------- |
| Node.js       | `>=26.13.0 <27` (`.node-version` `26.13.0` from phase 03)               |
| pnpm          | `12.16.1`                                                               |
| TypeScript    | `5.9.3`                                                                 |
| React         | `19.3.1`                                                                |
| Next.js       | `16.4.3`                                                                |
| Electron      | `45.1.0`                                                                |
| electron-vite | `6.0.0`                                                                 |
| Vite          | `8.3.5`                                                                 |
| Fastify       | `5.12.7`                                                                |
| Zod           | `4.6.7`                                                                 |
| Tailwind CSS  | `4.3.3`                                                                 |
| Vitest        | `5.0.5`                                                                 |
| Playwright    | `1.64.1`                                                                |
| Clerk         | Web auth in `apps/web` (SDK version not re-resolved in this inspection) |
| SQLite        | Node.js `node:sqlite` (`DatabaseSync`), ADR 0007                        |
| Supabase CLI  | `2.54.11` (dev dependency)                                              |

## Schema versions

| Store        | Head on disk                                                                             |
| ------------ | ---------------------------------------------------------------------------------------- |
| Local SQLite | `packages/db-local/src/migrations/sql/022_monitoring_alerts_and_support_diagnostics.sql` |
| Cloud        | `supabase/migrations/20261126180000_host_stall_numbering_boundary.sql`                   |

A live database `user_version` was not queried. No migration was applied or reset. Production and developer database files were not opened.

## Environment requirements

Documented in `docs/operations/environment-configuration.md` and `docs/operations/local-development.md`. Names only:

- Web: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, Clerk sign-in/up URLs, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL`.
- Stall service: `POLIVO_LOCAL_DB_PATH` must be an absolute path before the service opens SQLite. Host, port, and enrollment material are described in the local-development and enrollment guides.
- Secrets, recovery keys, and `.env.local` values were not copied into this record.

## Build and test commands

Root scripts used by this phase’s baseline, without changing them:

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- `pnpm test:phase42`, `pnpm test:phase43`, `pnpm test:phase43:smoke`
- `pnpm test:e2e:web`, `pnpm test:e2e:desktop`, `pnpm test:db-cloud`

This inspection run’s actual results are in [phase-43a-baseline-test-results.md](./phase-43a-baseline-test-results.md). Commands not executed in this session stay **Not run**.

## Current implementation status

Phases 01–43 are recorded complete for local verification in `docs/context/progress-tracker.md`. Live LAN, enrolled-host cloud, physical printer, DPAPI, recovery-key custody, and packaged-build checks remain **PENDING** from Phases 14–16 and 38–43. Those pending items are preserved.

Billing today is a left-rail desktop shell in `apps/desktop/src/renderer/src/App.tsx` (`billing`, `farmer-bills`, `bill-history`, `payments`, `reports`, `farmers`, `buyers`, `catalog`, `settings`). It is not the six-card dashboard with one popup. Buyer entry uses Ctrl chords in `apps/desktop/src/renderer/src/billing/billing-shortcuts.ts`. The same navigation is shown for billing staff and cashier; the stall service enforces capabilities.

Authoritative financial writes go through stall-service command routes. The renderer is not a second ledger.

## Known issues carried forward

See `docs/context/current-issues.md` and the progress tracker. This phase did not close operator Restore, cloud backup upload, live sync parity, or numbering-boundary migration push. Those remain operator tasks.

## What this phase changed

- Default-off helper `isBillingStaffWorkspaceEnabled` in `packages/domain/src/billing-staff-rollout.ts`.
- Regression locks for the existing capability profiles and Ctrl shortcut map.
- These inspection documents.

No screen, grant, calculator, migration, or Cashier path was edited.
