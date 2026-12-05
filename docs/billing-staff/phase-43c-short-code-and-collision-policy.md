# Phase 43C short-code and collision policy

**Date:** 2026-12-02  
**Status:** In progress. Not accepted.

`parsePartyShortCode` in `@polivo/domain` is the policy. The stall service calls it inside the existing immediate transaction. The stored `normalized_code` is a generated column that uses the same reservation expression, so a raw insert that omits the column still receives a key.

## Accepted forms

| Entered | Classification | Displayed | Reservation key |
| --- | --- | --- | --- |
| `KA` or `ka` | permanent | trimmed text as entered | `KA` |
| `KA.` or `ka.` | temporary | trimmed text, including the one trailing dot | `KA` |
| `ab_12.3-x` | permanent | `ab_12.3-x` | `AB_12.3-X` |

An internal dot stays part of a permanent code. The temporary form is only a single trailing dot after a base that matches `[A-Za-z0-9][A-Za-z0-9_-]*`.

## Rejected forms

Empty text, whitespace, `.`, `..`, more than one trailing dot, a base that itself contains a dot when the code ends in `.` (such as `A.B.`), characters outside the current short-code alphabet, and length over 32.

## Reservation

Uniqueness is `(stall_id, normalized_code)` on each table. The older exact `(stall_id, short_code)` unique index remains, so displayed case is still stored as entered.

- `KA` and `KA.` cannot both exist for the same stall and party type.
- `ka` and `KA` also collide, without rewriting a stored display code.
- Buyer `KA` and farmer `KA` remain allowed. The namespaces are separate tables.
- An inactive row keeps the reservation. There is no silent reuse.
- If migration 023 cannot create the unique index because two existing rows share a key, stop and record the rows. Do not merge them. The local development databases used for the 2026-12-02 tests did not hit that collision.

Permanent create rejects a temporary-form code before insert. Temporary create is the only path that stores a trailing-dot code.
