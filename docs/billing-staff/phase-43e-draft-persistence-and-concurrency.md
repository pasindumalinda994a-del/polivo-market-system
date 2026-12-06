# Phase 43E draft persistence and concurrency

## Storage

Authoritative drafts remain Phase 22 `sales` (`status = draft`) + `sale_lines` + package weight rows on the local host SQLite database. No new migration in 43E itself; migration 028 (ADR 0029, 2026-12-06) adds `sales.draft_reference` and the per-stall `draft_sequences` counter. Renderer state is not the sole copy of accepted lines.

## Identity

- Stable draft id = sale id (UUID). It stays the API `:id` and the popup `draftId`.
- Human-readable draft reference = `D-00001` ([ADR 0029](../decisions/0029-draft-reference-numbering.md)): per-stall counter from 1, allocated inside `sale.draft.create`, never reset or reused, never a `T-` number. Display only; preserved on the finalized sale but not shown on the posted bill. Pre-028 drafts that were open were backfilled; the UI falls back to the sale id when the value is null.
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
