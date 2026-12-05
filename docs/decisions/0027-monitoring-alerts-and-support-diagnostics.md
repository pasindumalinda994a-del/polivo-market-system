# 0027 — Monitoring, Alerts, and Support Diagnostics

- Status: Accepted
- Date: 2026-11-26

## Context and source

Phase 40 (`40-monitoring-alerts-and-support-diagnostics.md`) requires health/readiness separation, operational observations, actionable alerts, and redacted support diagnostics. Foundations: Phase 34 sync workspace and diagnostic export (ADR 0023), Phase 38 backup status (ADR 0025), Phase 39 recovery state (ADR 0026), desktop connection state (ADR 0012), Fastify `x-request-id` error handling.

Unresolved product items that remain acceptance blockers (not invented here): external monitoring provider, production alert recipients and support hours, telemetry retention, production access-permission matrix for monitoring/support caps, cloud host-heartbeat storage and scheduler, private support-upload workflow.

## Decision

1. **Local-first monitoring.** Implement liveness (`GET /health`), readiness (`GET /ready`), authenticated operational status, in-process bounded metrics, structured logging with redaction, and local alert evaluation inside the stall service. Use the existing development stall and synthetic data for verification.

2. **External telemetry and delivery disabled.** No external monitoring provider is configured. Telemetry export and external alert delivery adapters exist only as honest `not_configured` paths. Do not simulate successful delivery. Session replay and automatic screenshots remain disabled.

3. **Alert evaluation runtime.** Local conditions are evaluated by a stall-service interval worker (same class of runtime as the backup worker). Cloud stale-heartbeat and service-wide evaluation require a future cloud scheduler and remain PENDING. Evaluation must not depend on a dashboard remaining open.

4. **Capabilities.** Add `monitoring.view`, `monitoring.acknowledge`, and `support.export_diagnostics`. Keep Phase 34 `sync.export_diagnostics` for sync-only exports. Owner default profiles receive the new caps. Cloud SQL allowlist must stay in sync via a forward migration.

5. **Support diagnostics.** Extend Phase 34 allowlisted export into versioned `polivo-support-diagnostics-v1` bundles with category selection and bounded time range. Preview before export; local save separate from sharing. Do not auto-upload. Exclude passwords, tokens, private keys, recovery keys, signed URLs, raw databases, and unnecessary personal/financial data. Private support upload remains unapproved and unimplemented.

6. **Boundaries.** Monitoring must not change financial state, weaken authentication, trigger migrations/repairs/enrollment/worker retries, clear recovery locks, or become authoritative for balances, permissions, host ownership, or recovery decisions. Operational logs are not the financial audit trail.

7. **Honest Phase 38–39 gaps.** Surface backup and recovery limitations accurately (including unsupported cloud-ahead reconstruction). Monitoring must not bypass recovery rules. Do not perform restore or host replacement as part of Phase 40 acceptance.

## Reasoning

Operators need truthful local status and safe diagnostics before any external provider exists. Keeping delivery and telemetry disabled avoids inventing recipients, retention, or SDK defaults. Extending Phase 34 diagnostics preserves a single allowlisted export family instead of competing formats.

## Consequences

- Local migration `022` stores alert incidents and support diagnostic export jobs.
- Cloud migration updates `polivo_capabilities_are_known` for the three new capabilities (no observation tables yet).
- Desktop Monitoring workspace shows in-app alerts and support bundle export; external delivery labeled not configured.
- Ops guides document topology, runbooks, excluded fields, and PENDING provider/retention/recipient items.

## Related implementation phases

- Phase 34 / ADR 0023 — sync reconciliation and redacted diagnostics
- Phase 38 / ADR 0025 — backup workflows
- Phase 39 / ADR 0026 — restore and host replacement
- Phase 40 — monitoring, alerts, and support diagnostics
- Phase 41 — security hardening (next)
