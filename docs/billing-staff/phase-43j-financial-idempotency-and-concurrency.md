# Phase 43J — Financial idempotency and concurrency

## Preview

- `previewFingerprint` = SHA-256 of canonical impact material including source revision
- Stale revision / stale fingerprint → `CONFLICT`

## Commit (when unblocked later)

- `return_operations.client_operation_id` UNIQUE per stall
- Re-check returnable quantity inside the write transaction
- Unknown outcome: resolve by `operationId` — do not assume failure and retry blindly

## Current gate

`POST /returns` always returns blocked payload (HTTP 409) without inserts, so concurrency races cannot create duplicate financial effects today.
