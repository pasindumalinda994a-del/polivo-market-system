# Phase 43D packaging rule contracts

**Date:** 2026-12-03  
**Status:** Proposed under Decision 02. Not an accepted ADR. Not used by sale posting.

## Storage

`vegetable_package_rules` holds the current rule for one stall, one vegetable, and one package type.

| Column | Meaning |
| --- | --- |
| `deduction_weight_hundredths` | Kilograms deducted per package, in hundredths |
| `rent_per_package_minor` | Buyer rent per package, in paisa |
| `revision` | Optimistic concurrency counter |
| `is_active` | Whether a new preview may use the rule |

There is no deduction or rent column on `package_types`. There is no fallback from a vegetable rule to a package-type default.

## Routes

All of these require `catalog.manage`, a device proof, and a staff session.

| Action | Route |
| --- | --- |
| List rules for a vegetable | `GET /vegetables/:vegetableId/package-rules` |
| Create or update | `PUT /vegetables/:vegetableId/package-rules/:packageTypeId` |
| Deactivate or activate | `PATCH .../status` |

Create sends `expectedRevision: null`. Update sends the revision the operator loaded. A stale revision returns conflict. The unique key prevents a second current row for the same vegetable and package.

A blank editor field is not saved. Staff must enter `0` when the deduction or rent is explicitly zero.

## Sync

Saved and status-changed events use schema version `1`. The payload contains `rule`, `previous` (null on create), and `stallId`. The cloud apply function upserts the current rule when `20261203140000` is applied. That migration is not pushed.

## What a rule change does not do

It does not rewrite `sale_lines`, ledger rows, printed documents, or price history. Posted lines keep the packaging weight and commission they already store.
