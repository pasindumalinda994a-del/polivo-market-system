# Security Findings Register

Phase 41 register. Statuses: `Fixed and verified` | `Fixed, live verification pending` | `Blocked by policy` | `Blocked by external configuration` | `Deferred to a named later phase`.

Do not treat “no vulnerabilities” from a dependency scan alone as a clean bill of health.

| ID | Component | Preconditions | Impact | Evidence | Severity | Fix | Regression | Remaining limitation | Owner | Status |
|----|-----------|---------------|--------|----------|----------|-----|------------|----------------------|-------|--------|
| SEC-41-001 | Web Clerk path classification | Broad `/api/recovery/*` and `/api/backup/*` bypass | Owner host-replace skipped middleware Clerk gate (route still called `requireApiUser`) | Code review of `redirects.ts` vs `host-replace.ts` | Medium | Narrow bypass to host-signed paths only; keep `/api/recovery/host-replace` protected | `redirects.test.ts` | Provider console session claims still operator-managed | Engineering | Fixed and verified |
| SEC-41-002 | Stall-service production config | `POLIVO_DEPLOYMENT_ENVIRONMENT=production` with insecure flags | Simulated storage / HTTP ingest / backup fixture could run on a “production” host | Config review | High | `assertProductionSecurityConfig` + DPAPI require on non-development | `config.security.test.ts`, `stall-service.config.test.ts` | Real DPAPI reopen evidence still PENDING | Engineering | Fixed, live verification pending |
| SEC-41-003 | Backup/monitoring capability denials | Restricted staff session | Privileged backup/monitoring/support without caps | Route inventory | Medium | Existing capability gates confirmed; added denial suite | `stall-service.security-denials.test.ts` | Live enrolled-host operator checklist PENDING | Engineering | Fixed and verified |
| SEC-41-004 | Offline revocation | Disconnected host | Cloud revoke not instant offline | ADR 0013 | Info | Documented; fail-closed durations retained | Offline policy tests | Not immediate remote kill | Product/Eng | Blocked by policy |
| SEC-41-005 | Windows file ACLs / service account | Ordinary Windows users | Possible inherited ACL read of DB/creds | Phase 14–16 notes | Medium | Document; do not claim verified | — | Installer ACL work | Phase 44 | Deferred to Phase 44 |
| SEC-41-006 | Release signing / updater | Unsigned desktop builds | Tampered installer risk | Roadmap | Medium | Record requirements only | — | No signed releases yet | Phase 45 | Deferred to Phase 45 |
| SEC-41-007 | Live Clerk→Supabase RLS | Production JWT claims | Policy tests use simulated JWT | Progress tracker | Medium | Keep isolation suite; require live verification | `pnpm test:db-cloud` | Environment-dependent | Operator | Blocked by external configuration |
| SEC-41-008 | Recovery-key custody | Cloud backup decrypt | Key exposure | Phase 38–39 | High | Ops custody process (not invented here) | — | Operator PENDING | Operator | Blocked by policy |
| SEC-41-009 | Host replacement fencing / drills | Second host + live Storage | Incomplete DR proof | Phase 39 | High | Preserve fail-closed; drills C/D PENDING | Recovery unit tests | Live PENDING | Operator | Fixed, live verification pending |
| SEC-41-010 | Dependency advisories | Production install | Reachable CVE risk | `pnpm audit --prod` (2026-11-26) | Info | No known production vulnerabilities reported | Re-run on lockfile change | Audit is point-in-time | Engineering | Fixed and verified |
| SEC-41-011 | Secret scanning | Committed env or keys | Credential leak | Pattern scan excluding `.env*` (fake markers only in redaction tests) | Info | No live secrets found in scanned sources | Support bundle `assertNoFakeSecrets` | History remediation if past leaks | Engineering | Fixed and verified |
| SEC-41-012 | CI secrets on untrusted PRs | Fork PRs | Secret exfiltration | `ci.yml` web-e2e skips fork/Dependabot | Low | Preserve least privilege | — | No CodeQL job yet | Engineering | Fixed and verified |
| SEC-41-013 | LAN auth by network location | Browser on stall LAN | Mistaken trust | Architecture | Medium | Device proof required; documented | Local staff / command tests | Physical two-PC LAN PENDING | Engineering | Fixed, live verification pending |
| SEC-41-014 | Provider console hardening | Clerk/Supabase dashboards | Misconfiguration | Ops docs | Medium | Document operator checklist | — | Cannot verify from repo alone | Operator | Blocked by external configuration |

## Production gates (unresolved)

- Real Windows DPAPI / Electron `safeStorage` reopen evidence
- Offline-access operational confirmation on target hardware
- Live Clerk JWT RLS verification
- Recovery-key custody and off-host media
- Host replacement Drill C/D + live Storage download
- Installer permissions (Phase 44)
- Release signing (Phase 45)
- External monitoring provider / private support upload (unapproved)
- Provider account MFA and dashboard access reviews
