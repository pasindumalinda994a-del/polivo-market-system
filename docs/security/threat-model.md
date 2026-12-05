# Polivo Threat Model

Phase 41 security inventory. Application controls reduce reachable abuse; they do not protect against a host OS administrator with full control of the stall machine.

## Trust boundaries

| Boundary | Trusted side | Untrusted side |
|----------|--------------|----------------|
| Internet → `@polivo/web` | Clerk-verified human sessions; host Ed25519 possession for machine routes | Anonymous browsers, stolen cookies without live membership |
| Web → Supabase | User JWT under RLS; privileged service role only after server authorization | Direct Postgres/Storage clients without grants |
| LAN → stall-service | HTTPS + device proof + local staff session | Untrusted browsers on the stall LAN, revoked terminals |
| Electron renderer → main | Narrow preload bridges; `isTrustedIpcSender` | Compromised or navigated renderer content |
| Stall-service → SQLite | Single process owns the DB | Other local processes without file ACL protection |
| Host → cloud APIs | Signed host requests bound to activated device | Replay, revoked hosts, cross-stall payloads |

A person with administrative control of the host OS may bypass application restrictions or read data available to that account. SQLite file permissions and Windows DPAPI do not stop every administrator-level compromise.

## Important assets

- Financial records (sales, bills, payments, ledger, sequences)
- Immutable audit and outbox history
- Local staff credentials and sessions
- Device private keys and TLS material
- Tenant ownership and membership state
- Configuration and access snapshots
- Backup ciphertext and recovery keys
- Host authority (active host device)
- Private reports and diagnostic bundles
- Cloud reporting copies and sync inbox

## Threat actors and prioritized threats

| Actor | Example attacks | Primary controls |
|-------|-----------------|------------------|
| Unauthenticated internet client | Hit protected APIs, scrape reports | Clerk `proxy.ts` + `requireApiUser`; host routes require Ed25519 |
| Untrusted LAN browser | CSRF/DNS-rebinding against stall-service | TLS; device proof binds method+path; private IP alone is not auth |
| Authenticated user on another stall | Cross-tenant read/write | Membership checks; Supabase RLS; host device↔tenant binding |
| Cashier without privileged caps | Corrections, reverse payments, restore, diagnostics | Capability checks at stall-service command/HTTP boundary |
| Revoked staff or device | Reuse session or terminal key | Session invalidation; offline expiry; revoke-at-commit for hosts |
| Compromised renderer | Abuse IPC / open shell | Context isolation, sandbox, no Node in renderer, sender checks |
| Stolen backup artifact | Decrypt offline | Authenticated encryption + separate recovery key custody |
| Replayed signed request | Duplicate ingest or config ack | Body hash + signed-at skew + server idempotency / revision checks |
| Stale authorization | Mutation after capability removal | Authorize near commit; access revision / session epoch |
| Compromised dependency or leaked secret | Supply chain / credential reuse | Lockfile, audit, classified config, rotation runbook |

## Limits of application controls

- Offline hosts learn cloud revocation only through refresh and snapshot expiry (ADR 0013). Immediate remote kill while disconnected is not claimed.
- Platform administrators are not financial operators (ADR 0024).
- External monitoring delivery and private support upload remain disabled/unapproved (ADR 0027).
- Installer ACLs (Phase 44) and release signing (Phase 45) are not yet production controls.
- Live Clerk→Supabase JWT RLS verification and real Windows ACL evidence remain operator gates.

## Security inventory (summary)

### Public web routes

Marketing (`/`, `/features`, `/downloads`, `/setup`, `/support`, `/privacy`, `/terms`), Clerk sign-in/up, trusted `/api/downloads/*`.

### Authenticated web (Clerk)

Dashboard, tenants, invitations, onboarding, platform admin, tenant APIs under `/api/tenants/*`, `/api/auth/session`, `/api/invitations/accept`, `/api/platform/*`, owner `/api/recovery/host-replace`.

### Host-authenticated cloud routes (Ed25519, not Clerk)

`/api/device-enrollment/*`, `/api/local-staff/*/redeem`, `/api/sync/*`, `/api/config/*`, `/api/backup/upload/*`, `/api/backup/download/authorize`, `/api/recovery/numbering-boundary`.

### Local stall-service routes

`/health`, `/ready` (liveness/readiness); connection/enrollment; local-staff; farmers/buyers/catalog/commission; accounts; sales/farmer billing; corrections; payments; print; reports; sync; config; backup; recovery; monitoring. Mutations require device proof + session + capability except narrow loopback enrollment/redeem paths.

### Electron IPC namespaces

`polivoEnrollment`, `polivoConnection`, `polivoHostSetup`, `polivoStaffAdmin`, `polivoFarmers`, `polivoBuyers`, `polivoVegetables`, `polivoPackageTypes`, `polivoCommissionPolicy`, `polivoAccounts`, `polivoSalesBilling`, `polivoFarmerBilling`, `polivoBillCorrections`, `polivoPayments`, `polivoPrint`, `polivoReports`, `polivoSync`, `polivoConfigSync`, `polivoBackup`, `polivoRecovery`, `polivoMonitoring`.

### Privileged / test-only surfaces

- `SUPABASE_SECRET_KEY` privileged web client (server-only after explicit auth)
- Stall-service `testing/test-auth.ts` and `fixture-routes.ts` (test composition only)
- `POLIVO_SYNC_ALLOW_INSECURE_HTTP`, `POLIVO_BACKUP_ALLOW_DEV_POLICY_FIXTURE`, `POLIVO_SECURE_STORAGE=simulated` (development; rejected in production/staging startup)
