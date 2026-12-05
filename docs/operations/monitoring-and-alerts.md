# Monitoring and Alerts

Phase 40 local monitoring for the Polivo Market System. See [ADR 0027](../decisions/0027-monitoring-alerts-and-support-diagnostics.md).

## Topology

| Layer | Role |
| --- | --- |
| `GET /health` | Cheap liveness (process responds) |
| `GET /ready` | Workload readiness (DB open; not in recovery maintenance) |
| `GET /monitoring/status` | Authenticated operational observations (`monitoring.view`) |
| Stall-service monitoring worker | Local alert evaluation every ~30s (development) |
| In-app alerts | Open / acknowledged / resolved lifecycle |
| External delivery | **Disabled** — always reports “External delivery not configured.” |
| External telemetry | **Disabled** |

Cloud host-heartbeat ingest, cloud alert scheduler, and external providers are **PENDING**.

## Health-state meanings

| Status | Meaning |
| --- | --- |
| `healthy` | Measured and within expectations |
| `degraded` | Measured problem that may still allow partial operation |
| `unavailable` | Component cannot serve its workload |
| `blocked` | Explicit operational block (sync rejection, access, recovery) |
| `unknown` | No measurement yet (never claimed healthy) |
| `not_configured` | Feature or destination not configured |
| `maintenance` | Recovery/maintenance restriction |

An absent cloud heartbeat does **not** prove the host is powered off. Cloud outage alone does not make local billing unavailable when offline access policy permits it.

## Alert rules (local)

Development thresholds (production values PENDING):

- Sync backlog aging: pending events older than 15 minutes
- Backup overdue: local snapshot older than 48 hours

Rules include database unavailable, sync permanent rejection, configuration not applied / access blocked, backup overdue / cloud unavailable / verification failed, recovery stuck, and catalog placeholders for disk, SQLite contention, authority conflict, and print failures (activate when sampled evidence exists).

Acknowledgement does **not** resolve the condition. Suppression during maintenance is separate from resolution.

## Evaluation runtime

- Local: stall-service interval worker (independent of desktop UI remaining open)
- Overlapping evaluations skip rather than duplicate-flood
- Cloud stale-heartbeat evaluation: **PENDING** (requires cloud scheduler)

## Notification routing

- External recipients: **PENDING** (not configured)
- Support hours: **PENDING**
- In-app only until a provider is approved

## Retention

Local diagnostic/alert retention policy for production: **PENDING**. Alert incident rows persist across restarts for deduplication. Financial audit trails are never cleaned by diagnostic retention rules.

## Capabilities

- `monitoring.view`
- `monitoring.acknowledge`
- `support.export_diagnostics`

Cloud SQL allowlist migration: `20261126120000_monitoring_capabilities.sql` (push to polivo-dev when verifying live).

## Blind spots / PENDING

- External monitoring provider and telemetry export
- Production alert recipients and support hours
- Telemetry retention and production access-permission matrix
- Cloud observation storage and platform “last contact” dashboards
- Phase 38 live Storage upload / recovery-key custody / off-host media
- Phase 39 Drill C/D / live Storage download

## Beginner guidance

1. Open Desktop → Settings → Monitoring.
2. Confirm local billing availability separately from sync/cloud status.
3. If an alert is open, read the safe next action; acknowledge only to mark awareness.
4. Use Sync / Backup / Restore workspaces for approved remediation — monitoring never clears locks or skips events.
