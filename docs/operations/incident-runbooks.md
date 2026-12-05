# Incident Runbooks (Monitoring)

Concise first-response guides linked from Phase 40 alerts. Reuse approved Sync / Backup / Restore actions. Diagnostics must not reset sync, skip events, rewrite balances, clear maintenance locks, force host activation, reset credentials, change firewall rules, disable TLS validation, delete backups, or auto-reprint uncertain documents.

## local-database-unavailable

1. **Means:** Stall service cannot use the local SQLite database.
2. **Still available:** Nothing that depends on local DB; terminals cannot bill.
3. **Safe checks:** Confirm service process is running; verify database path env; review startup logs for open/verify errors.
4. **Authorized actions:** Restart stall service; restore/recovery only via Phase 39 Restore workspace with proper authority.
5. **Evidence:** Correlation IDs from service logs; support diagnostic `health` category.
6. **Escalate when:** Database will not open after restart or integrity concerns appear.

## sync-backlog

1. **Means:** Pending outbox events are aging without progress (development threshold 15 minutes).
2. **Still available:** Local billing typically continues.
3. **Safe checks:** Sync workspace upload vs configuration status; idle with zero pending is not a failure.
4. **Authorized actions:** Retry upload / refresh config via Sync workspace (`sync.retry` / `sync.recover` as applicable).
5. **Evidence:** Support bundle `sync` category; blocked group error codes only.
6. **Escalate when:** Permanent rejection or stream/authority conflict.

## sync-permanent-rejection

1. **Means:** A group is permanently blocked.
2. **Still available:** Local billing; later groups may wait behind the block.
3. **Safe checks:** Review blocking error code in Sync workspace.
4. **Authorized actions:** Approved recovery plans only — never skip/delete/reset cursor.
5. **Evidence:** Redacted sync diagnostics.
6. **Escalate when:** Payload/hash conflicts need support review.

## configuration-not-applied / access-configuration-blocked

1. **Means:** Access/config snapshot not applied, pending ack, blocked, or expired.
2. **Still available:** Offline access policy may still allow local operation until snapshot age limits.
3. **Safe checks:** Sync workspace configuration panel; membership refresh on web.
4. **Authorized actions:** Configuration refresh/ack retry.
5. **Evidence:** Configuration revision metadata in support bundle.
6. **Escalate when:** Refresh repeatedly fails after cloud is reachable.

## backup-overdue

1. **Means:** Local snapshot older than development threshold (48h) or policy missing.
2. **Still available:** Billing; distinguish local vs cloud vs off-host.
3. **Safe checks:** Backup workspace policy configured?; last local success time.
4. **Authorized actions:** Configure policy; Back up now; verify.
5. **Evidence:** Backup job summaries (no recovery keys).
6. **Escalate when:** Create/verify fails repeatedly. Live Storage upload may still be PENDING.

## backup-cloud-unavailable

1. **Means:** Cloud destination unavailable or unverified while local may continue.
2. **Still available:** Local backups if policy allows.
3. **Safe checks:** Keep local copies current; do not invent Storage configuration.
4. **Authorized actions:** Retry upload only when Storage is configured.
5. **Evidence:** Destination status in Backup workspace.
6. **Escalate when:** Production cloud protection is required and Storage remains unconfigured.

## backup-verification-failed

1. **Means:** Latest verification did not pass.
2. **Still available:** Prior artifacts may still exist; do not assume recoverability.
3. **Safe checks:** Verification level/message in Backup workspace.
4. **Authorized actions:** Re-verify; create a new backup; never treat verify as restore.
5. **Evidence:** Verification outcome fields only.
6. **Escalate when:** Repeated fail after new backup.

## recovery-stuck

1. **Means:** Recovery maintenance, restricted state, or billing blocked for numbering.
2. **Still available:** Whatever the recovery plan allows; financial writes may be rejected.
3. **Safe checks:** Restore workspace plain-language status; Phase 39 limitations (e.g. cloud-ahead unsupported) remain accurate.
4. **Authorized actions:** Continue approved recovery steps only; never clear locks from diagnostics.
5. **Evidence:** Recovery stage summaries without keys.
6. **Escalate when:** Authority transfer uncertain or Drill C/D required.

## monitoring-delivery

1. **Means:** External alert delivery is not configured (expected in Phase 40).
2. **Still available:** In-app alerts.
3. **Safe checks:** Confirm Monitoring shows “External delivery not configured.”
4. **Authorized actions:** None until a provider and recipients are approved.
5. **Evidence:** Delivery state `not_configured`.
6. **Escalate when:** Product chooses a provider and production recipients.
