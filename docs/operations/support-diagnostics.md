# Support Diagnostics

Phase 40 redacted support diagnostic bundles. Extends Phase 34 sync diagnostics (`polivo-sync-diagnostics-v1`) into `polivo-support-diagnostics-v1`.

## What is included

Allowlisted categories (operator-selected):

- `health` — component observations and operational restrictions
- `sync` — counters, blocked reasons, Phase 34 export reference
- `configuration` — revision / apply metadata
- `backup` — job summaries (no recovery keys, no paths with secrets)
- `recovery` — stage summary without keys or artifact secrets
- `printing` — sampled status when available
- `alerts` — incident summaries
- `bounded_logs` — bounded redacted markers (not financial audit)

Also: application/schema versions, collection time range, included/excluded inventory.

## What is excluded

Passwords, PINs, session tokens, authorization headers/cookies, Clerk tokens, device private keys, enrollment grants, recovery keys/passphrases, signed storage URLs, database connection strings, provider credentials, raw request/response bodies, SQL bind values with business data, farmer/buyer PII, bill line items, bank details, cheque numbers, raw database files, full environment dumps, process memory dumps.

## Workflow

1. Preview categories and time window (`POST /monitoring/diagnostics/preview`).
2. Export (`POST /monitoring/diagnostics/export`) — creates a local DB-backed export job.
3. Desktop save dialog writes JSON to a path chosen by the operator.
4. **Sharing with support is a separate, unapproved workflow** in this phase (private upload PENDING).

Capability: `support.export_diagnostics`.

## Security notes

- Creation does not auto-upload.
- Case ID is not authorization.
- Platform administrators do not receive bundle access by default.
- Redaction reduces exposure; bundles are still sensitive.

## Beginner guidance

1. Open Monitoring → Support diagnostics.
2. Select categories; Preview to confirm excluded inventory.
3. Export and save locally.
4. Escalate using runbooks without sending passwords, recovery keys, or database files.
