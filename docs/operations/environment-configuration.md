# Environment Configuration

This document defines configuration boundaries for Polivo Market System. Validate configuration at the boundary where it is used. Never log secret values. Use separate development, staging, and production configuration. Do not require production credentials for local tooling.

Document each new variable when its integration is implemented. Sanitized `.env.example` files may be tracked; real environment files and credentials must not be committed. Do not invent additional Clerk, Supabase, or hosting names beyond the documented set below.

## Web Application

Clerk and Supabase development variables for phases 11–12. Phase 11 validates cloud URL/publishable-key names in `@polivo/db-cloud` user-context clients. Phase 12 wires Clerk sign-in and request-scoped Supabase access. Fill local values before running authenticated web flows. See [web-authentication.md](./web-authentication.md). CI `web-e2e` expects the same Clerk development key names as GitHub Actions secrets; see [testing-and-ci.md](./testing-and-ci.md).

| Variable                               | Required for integrations | Public | Description                                                                                            |
| -------------------------------------- | ------------------------- | ------ | ------------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`    | Yes (Clerk)               | Yes    | Clerk development publishable key. Browser-safe.                                                       |
| `CLERK_SECRET_KEY`                     | Yes (Clerk)               | No     | Clerk development secret key. Server-only.                                                             |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL`        | Yes (Clerk routes)        | Yes    | Application sign-in path. Use `/sign-in`.                                                              |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL`        | Yes (Clerk routes)        | Yes    | Application sign-up path. Use `/sign-up`.                                                              |
| `NEXT_PUBLIC_SUPABASE_URL`             | Yes (Supabase)            | Yes    | Supabase project URL. Browser-safe. Used by `@polivo/db-cloud` user-context factory.                   |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes (Supabase)            | Yes    | Supabase publishable key. Browser-safe. Used by user-context factory.                                  |
| `SUPABASE_SECRET_KEY`                  | Yes (privileged server)   | No     | Supabase privileged secret / service-role key. Server-only. Not used by authenticated dashboard reads. |
| `DATABASE_URL`                         | Yes (migrations/schema)   | No     | Postgres connection string for cloud schema and migrations. Server-only.                               |

Cloud schema, RLS, and migration operations are documented in [cloud-database-and-tenant-isolation.md](./cloud-database-and-tenant-isolation.md). Canonical SQL lives under `supabase/migrations` only.

Loading behavior:

1. Copy `apps/web/.env.example` to `apps/web/.env.local` when setting up a machine.
2. Replace placeholder values with Clerk and Supabase **development** credentials. Do not use production secrets for local work.
3. Next.js loads `.env.local` for the web app automatically. Restart `pnpm dev:web` after changing environment variables.
4. Only variables intended for browser access use the `NEXT_PUBLIC_` prefix. `CLERK_SECRET_KEY`, `SUPABASE_SECRET_KEY`, and `DATABASE_URL` must remain server-only and must not be imported into client bundles.
5. Keep `apps/web/.env.example` in Git with placeholders only. Never commit `apps/web/.env.local` or real credentials.

### Vercel staging / production (web only)

Host only `@polivo/web` on Vercel. Do not select the Electron app or stall-service as the web project.

| Setting         | Value                                                                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework       | Next.js                                                                                                                                                       |
| Root Directory  | `apps/web`                                                                                                                                                    |
| Install Command | Prefer `apps/web/vercel.json` (`cd ../.. && pnpm install --frozen-lockfile`) so the monorepo lockfile and workspace packages install from the repository root |
| Build Command   | Prefer `apps/web/vercel.json` (`pnpm run build`). That script builds `@polivo/ui` then runs `next build`                                                      |
| Node.js         | Match repository `.node-version` / root `engines.node` (currently Node.js 26.x)                                                                               |

`@polivo/ui` publishes compiled exports from `packages/ui/dist/`, which is not committed. A bare `next build` on a clean Vercel checkout fails with `Can't resolve '@polivo/ui'` unless the UI package is built first.

Keep staging and production as separate Vercel projects and separate Clerk / Supabase credentials. Do not put stall SQLite paths or desktop secrets into Vercel.

## Desktop Application

- No application environment variables are required in phase 04.
- Renderer configuration must contain no privileged credentials.
- Values exposed through Vite are visible in the built application and must be treated as public.
- Provisioned device credentials belong in secure runtime storage, not ordinary settings files.
- Do not embed cloud service credentials into the desktop application.

## Stall Service

Phase 09 requires host/port plus an absolute local SQLite path. Phase 16 adds listen mode and HTTPS TLS material for desktop connections. See [desktop-service-connection-and-lan-terminals.md](./desktop-service-connection-and-lan-terminals.md).

| Variable                                       | Required            | Default                                  | Description                                                                                                                                                                                   |
| ---------------------------------------------- | ------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POLIVO_LISTEN_MODE`                           | No                  | `loopback`                               | `loopback` (default) or `lan`. LAN mode requires an explicit non-loopback `HOST` and HTTPS.                                                                                                   |
| `HOST`                                         | No\*                | `127.0.0.1`                              | Bind address. Loopback mode: `127.0.0.1`, `localhost`, or `::1`. LAN mode: stall host LAN IPv4 (or `0.0.0.0` only with intentional firewall scope). \*Required when `POLIVO_LISTEN_MODE=lan`. |
| `PORT`                                         | No                  | `3040`                                   | HTTPS TCP port. Must be an integer from 1 to 65535. The service does not silently switch ports when the selected port is occupied.                                                            |
| `POLIVO_LOCAL_DB_PATH`                         | Yes                 | —                                        | Absolute filesystem path to the stall SQLite database file. Must be outside the repository. Relative paths, `:memory:`, and URL-style paths are rejected.                                     |
| `POLIVO_HOST_CREDENTIAL_ROOT`                  | No                  | `%USERPROFILE%\.polivo\host-credentials` | Absolute directory for host device secrets, TLS PEMs, and stall display meta.                                                                                                                 |
| `POLIVO_TLS_KEY_PATH` / `POLIVO_TLS_CERT_PATH` | No                  | auto under credential root               | Optional explicit PEM paths; both must be set together.                                                                                                                                       |
| `POLIVO_ENROLLMENT_BASE_URL`                   | For host activation | `http://localhost:3000`                  | Base URL of `@polivo/web` for device redeem/confirm (phase 14).                                                                                                                               |
| `POLIVO_DEPLOYMENT_ENVIRONMENT`                | For host activation / security gates | `development`                     | Must match the owner-issued grant: `development`, `staging`, or `production`. Stall-service startup rejects insecure flags when `staging` or `production`.                                   |
| `POLIVO_ENROLLMENT_SECRET`                     | Optional            | —                                        | Non-interactive one-time host enrollment secret. Prefer interactive prompt. Never log.                                                                                                        |
| `POLIVO_SECURE_STORAGE`                        | Optional            | —                                        | Set to `simulated` to force non-DPAPI file storage for **development** only. Forbidden when `POLIVO_DEPLOYMENT_ENVIRONMENT` is `staging` or `production` (Windows DPAPI required).            |
| `POLIVO_SYNC_INGEST_URL`                       | For Phase 32 upload | —                                        | Full URL of `POST /api/sync/ingest`. Required for the outbox worker to upload. Local billing continues when unset.                                                                            |
| `POLIVO_CONFIG_PULL_URL`                       | For Phase 33 pull   | Derived from ingest origin               | Full URL of `POST /api/config/pull`. When unset, derived as `{ingestOrigin}/api/config/pull` if `POLIVO_SYNC_INGEST_URL` is set.                                                              |
| `POLIVO_CONFIG_ACK_URL`                        | For Phase 33 ack    | Derived from pull/ingest origin          | Full URL of `POST /api/config/ack`. Defaults to same origin as pull/ingest.                                                                                                                   |
| `POLIVO_SYNC_ALLOW_INSECURE_HTTP`              | Optional            | —                                        | Set `1`/`true` to allow `http://` ingest URLs for local development only. Forbidden when deployment environment is `staging` or `production`.                                                 |
| `POLIVO_BACKUP_ALLOW_DEV_POLICY_FIXTURE`       | Optional            | —                                        | Development-only: allow backup create without a stored policy. Forbidden when deployment environment is `staging` or `production`.                                                            |
| `POLIVO_APP_VERSION`                           | Optional            | `dev`                                    | Application version string included in monitoring observations and support diagnostics.                                                                                                       |
| External monitoring / alert delivery           | Not configured      | disabled                                 | Phase 40 keeps external telemetry export and external alert delivery disabled. Do not set invented provider credentials. See [monitoring-and-alerts.md](./monitoring-and-alerts.md).         |

Loading behavior:

1. Copy `apps/stall-service/.env.example` to `apps/stall-service/.env` when local overrides are needed.
2. On startup, `loadConfig()` in `apps/stall-service/src/config.ts` loads `apps/stall-service/.env` when that file exists, using Node.js `process.loadEnvFile`.
3. Explicit process environment variables already set in the shell take precedence over values from the file when Node merges them after load (file values do not override existing variables).
4. Invalid `HOST`, `PORT`, or `POLIVO_LOCAL_DB_PATH` values cause startup to fail with a clear error. Secret values are not printed.
5. After config load, the process opens the existing database and verifies schema compatibility. It does not create or auto-migrate the file on normal startup. Use `@polivo/db-local` `db:init` / `db:migrate` for explicit maintenance. See [local-database-and-migrations.md](./local-database-and-migrations.md).

Additional service rules:

- Service configuration is server-side.
- Runtime database, backup, and log paths belong outside the repository.
- Device credentials are created through provisioning, not committed in environment files.
- Missing required configuration must produce a clear startup error.
- Do not silently expose the service on all network interfaces.
- Do not put live SQLite, WAL, or SHM files inside the git working tree.

## General Rules

- Validate configuration at the boundary where it is used.
- Never log secret values.
- Keep development, staging, and production configuration separate.
- Do not require production credentials for local tooling or automated checks.
- Document new variables when the corresponding integration is implemented.
- Stall-service production/staging startup validation rejects `POLIVO_SYNC_ALLOW_INSECURE_HTTP`, `POLIVO_BACKUP_ALLOW_DEV_POLICY_FIXTURE`, and `POLIVO_SECURE_STORAGE=simulated`. See [credential-rotation.md](./credential-rotation.md) and [../security/security-verification.md](../security/security-verification.md).
