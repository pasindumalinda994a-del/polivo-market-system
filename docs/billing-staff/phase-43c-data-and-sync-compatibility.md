# Phase 43C data and sync compatibility

**Date:** 2026-12-02  
**Status:** In progress. Not accepted.

## Local database

Migration `packages/db-local/src/migrations/sql/023_party_identity_classification.sql` is additive.

- `registration_classification TEXT NOT NULL DEFAULT 'permanent'`, checked to `permanent` or `temporary`.
- `normalized_code` is `GENERATED ALWAYS AS` the reservation expression `STORED NOT NULL`.
- Unique indexes: `ux_farmers_stall_normalized_code` and `ux_traders_stall_normalized_code` on `(stall_id, normalized_code)`.

Existing rows backfill as permanent because of the column default. Displayed `short_code` is not rewritten, so Phase 17 case-preserving reads stay valid. Raw inserts that omit the new columns still succeed: classification defaults to permanent, and the generated column fills the key. Two raw inserts that share a reservation key fail the unique index.

Historical bill columns (`trader_short_code`, `farmer_short_code`, and stored display names) are not updated by party edits.

## Contracts

`farmerRecordSchema` and `buyerRecordSchema` add `registrationClassification` with default `permanent`, and optional `normalizedCode`. An already queued snapshot that lacks both fields still parses. New writes always include both fields. Event types and version stay `polivo.farmer.*` / `polivo.buyer.*` version 1. There is no new event type.

## Cloud

`supabase/migrations/20261202190000_party_identity_classification.sql` adds the same columns to `public.farmers` and `public.traders`, backfills `normalized_code`, and adds unique indexes on `(tenant_id, stall_id, normalized_code)`.

`polivo_sync_record_party_identity` updates those two columns from the party object on the existing farmer and buyer snapshot events. A missing classification stays `permanent`. A missing `normalizedCode` is derived from the short code. The function is called from `apply_sync_ingestion_group` immediately after `polivo_sync_apply_event`. The apply function itself is not copied and is not renamed, so `sale.corrected` can still call it by name.

Live push to polivo-dev was not run. Cloud database tests were not run against this migration. A unique-index failure on existing cloud rows must be recorded and must not be merged.
