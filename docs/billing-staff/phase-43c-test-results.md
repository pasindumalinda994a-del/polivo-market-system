# Phase 43C test results

**Date:** 2026-12-02  
**Status:** Local checks recorded. Phase not accepted.

## Passed

| Check | Result |
| --- | --- |
| `packages/domain/src/party-short-code.test.ts` | 3/3 |
| `packages/contracts/src/farmers.test.ts` | 13/13, including the old-snapshot default |
| `packages/contracts/src/buyers.test.ts` | 7/7 |
| `packages/db-local/src/repositories/parties.test.ts` | 11/11, including normalized collision and permanent-only list |
| `packages/db-local/src/connection.test.ts`, `repositories.test.ts`, `migrations/runner.test.ts` | 24/24 together with the billing-staff dashboard integration file |
| `tests/integration/stall-service.party-identity.test.ts` | 3/3: reuse, 409 collision, farmer/buyer same code, resolve 404, concurrent temporary create, opening and sale rejection `TEMPORARY_PARTY`, deactivate reason |
| `tests/integration/stall-service.farmers.test.ts` | 4/4 |
| `tests/integration/stall-service.buyers.test.ts` | included in the 12 shortcut/buyer tests below |
| `PartyIdentitySelector.test.tsx` | 3/3: two-character suggestion and Enter, inline Save, Esc temporary, dotted code |
| `BillingStaffWorkspace.test.tsx` | 4/4 |
| `billing-shortcuts.test.ts` and `billing-staff-shortcuts.test.ts` | passed with the buyer integration file, 12/12 across those three files |
| Typecheck | `@polivo/domain`, `@polivo/contracts`, `@polivo/db-local`, `@polivo/stall-service`, `@polivo/desktop` |

Existing assertions were not weakened to make these pass.

## Not run

- Promotion (C08). Not implemented.
- Live LAN, host disconnect, and offline party management (C09, C10).
- Live cloud push of `20261202190000_party_identity_classification.sql`, and `pnpm test:db-cloud`.
- Backup and restore drill (C13).
- End-to-end temporary billing. Financial writes reject a temporary id; a bill is not created with one.
- Electron click-through of F6 and F7. The renderer depends on the preload bridge, so a browser tab is not a substitute.
- Search performance bench (C15).
- Full `pnpm test:phase42` and `pnpm test:phase43`. Targeted suites above were green; the full suites were left for a later run.
- Process restart of a temporary row, and a before/after balance comparison on a historical bill (C05 persistence across restart, C06).

## C01–C16

| Case | Automated on 2026-12-02 | Still manual or not run |
| --- | --- | --- |
| C01 Buyer CRUD | Service create, list, collision, and deactivate reason | Electron F6, historical bill, balance comparison |
| C02 Farmer CRUD | Existing farmer integration plus temporary farmer create | Electron F7, entitlement comparison |
| C03 Inline and temporary identity | Selector keyboard unit tests; service reuse and dotted-code create | Focus return in Electron; bill integration |
| C04 Collision | Same-stall `KA`/`KA.` rejection; buyer and farmer `KA` both allowed | Live two-stall isolation |
| C05 Persistence | Row remains in the test database and is hidden from the default list | Process restart and second terminal |
| C06 Historical documents | Party updates do not target bill snapshot columns. Dashboard raw inserts still migrate | Explicit before/after balance comparison |
| C07 Inactive protection | Inactive rows still reserve the exact code in existing party tests. Deactivate writes a reason | Electron view-only walkthrough |
| C08 Promotion | Not implemented | Entire case |
| C09 Offline | None | Entire case |
| C10 Host disconnect | None | Entire case |
| C11 Authorization | Existing unauthorized farmer denial still passes. No new approval state was added | Live role walkthrough |
| C12 Keyboard and popup | Cashier and Billing Staff shortcut unit tests; workspace shell test | Electron F6/F7 click-through |
| C13 Backup and restore | None | Entire case |
| C14 Financial regression | Temporary sale draft and opening draft rejected with no sale row. Farmer, buyer, and dashboard integrations passed | Full Phase 42 suite |
| C15 Performance | Suggestion route is limited to 20 | Bench |
| C16 Migration | Migration 023 applied by db-local tests, including raw inserts that omit the new columns. Old contract snapshots parse | Live cloud apply |
