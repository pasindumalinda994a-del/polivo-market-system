# Security Verification

Commands, results, and acceptance checklist for Phase 41. Separate mock/local results from live Windows and provider evidence.

## Related documents

- [threat-model.md](./threat-model.md)
- [access-control-matrix.md](./access-control-matrix.md)
- [findings-register.md](./findings-register.md)
- [../operations/credential-rotation.md](../operations/credential-rotation.md)
- [../operations/environment-configuration.md](../operations/environment-configuration.md)
- [../operations/web-authentication.md](../operations/web-authentication.md)

## Automated commands

```bash
# Production insecure-config rejection + related unit tests
pnpm exec vitest run --project stall-service apps/stall-service/src/config.security.test.ts
pnpm exec vitest run --project stall-service apps/stall-service/src/monitoring/redaction.test.ts
pnpm exec vitest run --project desktop apps/desktop/src/main/reports-ipc-safety.test.ts
pnpm exec vitest run --project web apps/web/src/lib/auth/redirects.test.ts

# Integration: config gates + backup/monitoring denials + fixture absence
pnpm exec vitest run --project integration tests/integration/stall-service.config.test.ts
pnpm exec vitest run --project integration tests/integration/stall-service.security-denials.test.ts

# Existing financial capability denials (no ledger/outbox on reject) — payments suite
pnpm exec vitest run --project integration tests/integration/stall-service.payments.test.ts

# Cloud tenant isolation (simulated JWT roles; not live Clerk)
pnpm test:db-cloud

# Dependency assessment (do not print secrets)
pnpm audit --prod
```

## Local verification results (2026-11-26)

| Suite | Result |
|-------|--------|
| stall-service `config.security` + monitoring redaction | Pass |
| web `redirects` (host-replace Clerk-protected) | Pass |
| desktop report IPC safety | Pass |
| integration config + security-denials | Pass |
| `pnpm audit --prod` | No known vulnerabilities found |
| Pattern secret scan (sources; `.env*` excluded) | Only intentional fake markers in redaction/support tests |
| `@polivo/stall-service` / `@polivo/web` typecheck | Pass |

Broader financial denial coverage remains in existing domain integration tests (payments, corrections, accounts). Full `pnpm test` / e2e matrix was not re-run for every package in this phase session.

## Controlled acceptance checklist (§19)

Use development/staging with synthetic data. Record mock vs local vs Windows separately.

1. Stall A owner cannot access Stall B via direct requests — **local**: covered by db-cloud isolation; **live Clerk**: PENDING
2. Reports/exports/backups/diagnostics isolation — **local**: capability denials + RLS reporting tests; **live**: PENDING
3. Restricted local staff cannot run privileged financial/admin actions — **local**: payments/staff suites + security-denials
4. Revoke capability; stale UI cannot execute — **local**: session/cap refresh tests; **operator UI**: PENDING
5. Disable staff; session behavior — **local**: local-staff integration
6. Offline expiry — **local**: ADR 0013 policy tests; **hardware sleep/wake**: PENDING
7. Revoked terminal — **local**: device proof paths; **physical**: PENDING
8. Host credentials under real Windows service account — PENDING
9. Other Windows account cannot read protected files — PENDING (Phase 44 ACLs)
10. Production config rejects insecure providers — **local**: config.security / config integration Pass
11. Tampered host request / reused grant — **local**: ingest/enrollment tests; **live harness**: PENDING
12. Electron navigation/IPC restrictions — **local**: smoke prefs + IPC sender convention + report IPC tests
13. Diagnostic bundle planted fake secrets — **local**: redaction + `assertNoFakeSecrets` Pass
14. Authorized billing/printing/sync/backup still work — rely on existing phase suites; full operator smoke PENDING
15. Recovery restrictions remain enforced — recovery mutation-gate tests; live drills PENDING

## Incident evidence handling

- Prefer redacted support diagnostics (`support.export_diagnostics`).
- Do not paste private keys, recovery passphrases, session secrets, or signed URLs into tickets.
- Follow [credential-rotation.md](../operations/credential-rotation.md) after exposure.

## Production readiness

Phase 41 does **not** certify production security readiness while the production gates in the findings register remain open. Development may continue where safe.
