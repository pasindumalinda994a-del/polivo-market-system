# Phase 43E draft persistence and concurrency

## Storage

Authoritative drafts remain Phase 22 `sales` (`status = draft`) + `sale_lines` + package weight rows on the local host SQLite database. No new migration in 43E. Renderer state is not the sole copy of accepted lines.

## Identity

- Stable draft id = sale id.
- Working date from stall service / draft record (not renderer clock as authority).
- Optimistic concurrency via integer `revision` / `expectedRevision`.
- Create/update/abandon use idempotency keys.

## LAN handoff

Terminal A saves (F10) → Terminal B opens the same draft id from the dashboard. Same host DB; no cloud draft sync introduced for handoff.

## Conflict

Stale save returns conflict. Layout B keeps unsaved input, shows the error, and offers reload of the authoritative draft. No silent overwrite or automatic merge.

## Offline / host failure

- Host available, internet down: local draft work continues.
- Host unavailable: durable mutations disabled; no false “saved”.
- Unknown outcome: pending guard blocks overlapping submits; resolve before retry.
