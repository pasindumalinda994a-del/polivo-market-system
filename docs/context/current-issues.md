# Current issues

## Devices page PGRST202 — missing Phase 14 RPCs (2026-11-03)

**Symptom:** Owner opens Devices → 500 with “Confirm phase 13 migrations are applied.” Log: `PGRST202 Could not find the function public.list_tenant_devices(p_tenant_id)`.

**Root cause:** Phase 14 migration `20261103180000_device_enrollment.sql` was in the repo but not applied to hosted polivo-dev. CLI had been linked to **polivo-staging** while `.env.local` targeted **polivo-dev**. Error mapper also blamed Phase 13 generically for any missing-function PostgREST error.

**Fix:**

- Relinked CLI to polivo-dev (`jvwjhvouhuvqujuinuoc`) and pushed `20261103180000`.
- Neutralized PGRST202 copy in `mapTenantRpcError` (migrations / device enrollment, not Phase 13-only).
- Devices page renders `TenantShell` unavailable instead of uncaught 500 on `SERVICE_UNAVAILABLE`.

**Operator verify:** As stall owner, open `/tenants/{tenantId}/devices` → expect HTTP 200 and empty device list (or existing devices), not 500. Keep CLI linked to the same project as `NEXT_PUBLIC_SUPABASE_URL`.

---

## Invitation accept — non-canonical email_verified claim (2026-11-03)

**Symptom:** Dileep accepts Pasindu’s invite; Clerk user email is verified, but accept 400s with “session token still reports email_verified as false.” Log:

```
hasEmail: true
hasEmailVerifiedClaim: true
emailVerifiedOk: false
emailVerifiedIsFalse: false
emailVerifiedType: 'string'
clerkPrimaryEmailStatus: 'verified'
```

**Root cause:** Session claim `email_verified` is a non-canonical string (not boolean true/false). Preflight treated that as failure even when `currentUser()` reported verified; SQL `polivo_jwt_verified_email` only accepted `true`/`t`/`1`.

**Fix:**

- Preflight trusts Clerk `currentUser()` when primary email is verified and the claim is not explicitly false; hardens quote-wrapped truthy parsing.
- Forward migration `20261103120000_soften_jwt_verified_email_claim.sql` — same rules in Postgres; pushed to polivo-dev.

**Operator verify:** As Dileep (`dileepsanjeewa122@gmail.com`), open a fresh invite from Pasindu to that exact email → Accept → expect membership on dashboard.

---

## Invitation not visible on invitee account — expected (2026-11-03)

Phase 13 has no invitee inbox / no email delivery. Owner copies `/invitations/[token]`; invitee opens that link.

---

## Hydration mismatch (`cz-shortcut-listen`) — resolved (2026-11-03)

ColorZilla injects `cz-shortcut-listen` on `<body>`. Mitigated with `suppressHydrationWarning` on `html`/`body`.

---

## Create-stall PGRST202 — resolved (wrong project) (2026-11-02)

CLI was linked to polivo-staging while `.env.local` targeted polivo-dev. Relinked and pushed through `20261102193000`.

---

## Create-stall hardening notes (2026-11-02)

- `20261102190000` — `extensions.gen_random_uuid()` under empty `search_path`.
- `20261102193000` — create-stall capability args as `json` + schema reload.

---

## Host `db:init` missing `POLIVO_LOCAL_DB_PATH` (2026-11-04)

**Symptom:** `pnpm --filter @polivo/db-local db:init` fails with `POLIVO_LOCAL_DB_PATH is required...` while Devices shows host `dev_a72c84db…` as **Pending activation**.

**Root cause:** PowerShell session had no `POLIVO_LOCAL_DB_PATH`. The provisioning ops guide used cmd-style `set VAR=...`, which does not set the variable in PowerShell. Pending activation is expected until `activate-host` runs against a local DB.

**Fix:**

- Ops guide host steps rewritten to PowerShell `$env:POLIVO_LOCAL_DB_PATH = "C:\PolivoData\stall.sqlite"` (create `C:\PolivoData` first).
- CLI missing-env error now includes PowerShell and cmd examples.

**Operator verify:**

```powershell
New-Item -ItemType Directory -Force -Path C:\PolivoData | Out-Null
$env:POLIVO_LOCAL_DB_PATH = "C:\PolivoData\stall.sqlite"
pnpm --filter @polivo/db-local db:init
```

Then `db:migrate` and `activate-host` with the one-time enrollment secret (do not authorize a second host if the pending reservation is still valid).

---

## Host `activate-host` GRANT_EXPIRED (2026-11-04)

**Symptom:** After successful `db:init` / `db:migrate` on `C:\PolivoData\stall.sqlite`, `pnpm --filter @polivo/stall-service activate-host` failed with opaque `Enrollment request failed (400).` Web log: `device.redeem_rpc_failed` → `GRANT_EXPIRED`.

**Root cause:**

- Enrollment grants default to a **15-minute** TTL. A stale `$env:POLIVO_ENROLLMENT_SECRET` from an earlier Authorize host (while `db:init` was blocked) was past `expires_at` while still `issued`.
- Browser revoke + re-authorize (`POST /devices` 201) created a new grant, but PowerShell still used the old secret.
- CLI `postJson` looked for nested `error.message` while public ApiError is top-level `{ code, message }`, so the mapped validation text never reached the operator. Mapper also collapsed `GRANT_EXPIRED` into a generic enrollment message.

**Fix:**

- `activate-host` reads top-level ApiError `message` / `code`.
- `mapTenantRpcError` returns specific copy for `GRANT_EXPIRED`, `GRANT_NOT_REDEEMABLE`, and `GRANT_NOT_FOUND`.
- Ops guide documents 15-minute TTL, clearing stale env secrets, and expired-Pending recovery.

**Operator verify:**

1. Devices: Revoke expired Pending host (or Cancel unused enrollment) if needed; **Authorize host** once; copy the new secret.
2. PowerShell: `Remove-Item Env:POLIVO_ENROLLMENT_SECRET -ErrorAction SilentlyContinue`, keep `POLIVO_LOCAL_DB_PATH` / base URL / `development`, run `activate-host` and paste the fresh secret within 15 minutes.
3. Devices should show **Activated**. Reuse `C:\PolivoData\stall.sqlite`; do not re-`db:init` unless binding requires a clean DB.

---

## Host redeem `state_revision` ambiguous — 42702 (2026-11-04)

**Symptom:** Fresh `activate-host` with a valid pasted secret returns `Unable to complete the stall administration request. (SERVICE_UNAVAILABLE)`. Web log: `device.redeem_rpc_failed` → Postgres `42702` / `column reference "state_revision" is ambiguous`.

**Root cause:** `redeem_device_enrollment_grant` (and confirm/rotate) use `RETURNS TABLE (… state_revision …)` and `SET state_revision = state_revision + 1`. PL/pgSQL OUT vars clash with `tenant_devices.state_revision`. Authorize/revoke were fine; redeem failed on the bump. Failed redeem rolls back, so the Pending grant stays `issued`.

**Fix:** Forward migration `20261104120000_fix_device_enrollment_state_revision_ambiguity.sql` — `CREATE OR REPLACE` redeem/confirm/rotate using local `v_rev` (same pattern as `revoke_tenant_device`). Pushed to polivo-dev (`jvwjhvouhuvqujuinuoc`).

**Operator verify:** Re-run `activate-host` with the same secret if still within 15 minutes; otherwise Revoke Pending → Authorize host once → activate within 15 minutes. Reuse `C:\PolivoData\stall.sqlite`. Devices should show **Activated**.

---

## Terminal enrollment redeem failed / ECONNREFUSED :3040 (2026-11-04)

**Symptom:** After host Activated, Authorize terminal + paste secret into desktop shows opaque `Terminal enrollment redeem failed.` Web log: `GRANT_NOT_REDEEMABLE`. Other Wi‑Fi PC also hits `ECONNREFUSED 127.0.0.1:3040`. `safeStorage` deprecation warnings only.

**Root cause:**

- Desktop read nested `error.message` while ApiError is top-level `{ code, message }`.
- Each Enroll click minted a new Ed25519 keypair; retries after a consumed grant failed with `GRANT_NOT_REDEEMABLE` / installation mismatch.
- Phase 14 hardcodes host accept to `http://127.0.0.1:3040` (this machine’s loopback). Another PC cannot reach the host stall-service that way.

**Fix:**

- Desktop surfaces top-level ApiError text; reuses stored keypair on mid-enrollment retry; clear message when accept cannot reach the host service.
- Ops guide: first terminal pair on the **host PC** (web + stall-service + desktop); revoke stuck terminals and use a fresh secret.

**Operator verify:**

1. Devices: revoke stuck Waiting / Pending terminals.
2. Host PC: stall-service + `pnpm dev:web` + `pnpm dev:desktop`.
3. Authorize terminal (development) → paste new secret once within 15 minutes → Devices shows terminal Activated / paired.
4. Defer other-PC pairing until LAN host bind exists.


Now: i paste the code in same pc same running code i run in another terminal desktop and and paste the secret key its run and activated the terminal. but i autorize another terminal and  try with another pc that run same code and connect with same wifi  but its not connect its give this error

Enrollment failed
Error invoking remote method 'enrollment:enrollTerminal': Error: The enrollment request could not be completed. (VALIDATION_ERROR)

electron) 'safeStorage.decryptString' is deprecated and will be removed. Please use 'safeStorage.decryptStringAsync' instead.
Error occurred in handler for 'enrollment:enrollTerminal': Error: Enrollment secret was not recognized. (VALIDATION_ERROR)
    at enrollTerminal (file:///E:/Polivo%20Market%20System/polivo-market-system/apps/desktop/out/main/index.js:157:9)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)       
Error occurred in handler for 'enrollment:enrollTerminal': Error: Enrollment secret is no longer valid (revoked, cancelled, or already used). (VALIDATION_ERROR)
    at enrollTerminal (file:///E:/Polivo%20Market%20System/polivo-market-system/apps/desktop/out/main/index.js:157:9)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)       
Error occurred in handler for 'enrollment:enrollTerminal': Error: The enrollment request could not be completed. (VALIDATION_ERROR)
    at enrollTerminal (file:///E:/Polivo%20Market%20System/polivo-market-system/apps/desktop/out/main/index.js:157:9)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)


## Local staff `setup-owner` — Authentication required (2026-11-07)

**Symptom:** After a successful browser `POST /api/tenants/{tenantId}/local-staff/setup-grant`, host `pnpm --filter @polivo/stall-service staff-cli setup-owner OWNER1` fails with `{"ok":false,"error":"Authentication required."}` after pasting the setup grant secret and choosing a local owner secret.

**Root cause:** `staff-cli` redeems at `POST /api/local-staff/setup-grants/redeem` with the one-time setup grant only (no Clerk cookie). `isProtectedPath` treated all `/api/*` as Clerk-protected except `/api/device-enrollment/`, so `proxy.ts` returned 401 before the machine redeem route ran. The owner secret and staff code were unrelated.

**Fix:** Exempt `/api/local-staff/setup-grants/redeem` in `isProtectedPath` (same machine-endpoint pattern as device enrollment). Keep `POST /api/tenants/{tenantId}/local-staff/setup-grant` Clerk + owner protected. Unit tests cover redeem public / authorize protected.

**Operator verify:**

1. Ensure web is running (`pnpm dev:web`) and migration `20261104180000_local_staff_setup_grants` is applied.
2. As owner, issue a **fresh** setup grant (previous secret is fine if redeem never consumed it; issue a new one if unsure).
3. PowerShell with `POLIVO_LOCAL_DB_PATH` set to the stall DB; prefer prompt for the setup grant secret:

```powershell
$env:POLIVO_LOCAL_DB_PATH = "C:\PolivoData\acceptance-01\stall.sqlite"
$env:POLIVO_ENROLLMENT_BASE_URL = "http://localhost:3000"
pnpm --filter @polivo/stall-service staff-cli setup-owner OWNER1
```

4. Expect `{"ok":true,"staffId":"..."}`. Do not set `POLIVO_SECURE_STORAGE=simulated` for this path.

**Note:** Desktop staff sign-in after redeem was later unblocked by ADR 0013 production offline durations (see below).

## Local staff `activate-staff` — capabilities JSON / PowerShell (2026-11-07)

**Symptom:** `staff-cli activate-staff ... '[\"payments...\"]' ...` prompts for the secret, then fails with `Unexpected token 'p', "[payments.r"... is not valid JSON`. Logged argv shows capabilities as `[payments.receive_trader,...]` (inner quotes stripped).

**Root cause:** Bash-style single-quoted JSON through **PowerShell → pnpm → cmd** loses the `"` around capability ids. `JSON.parse` ran on invalid text before `activateLocalStaff` / `areKnownCapabilities`. Membership id and secret were unrelated.

**Fix:** `parseCapabilitiesArgv` accepts valid JSON arrays and recovers shell-mangled `[cap1,cap2]` / comma lists; clearer errors point at Windows quoting. Ops guide documents escaped multi-cap PowerShell examples. Capability catalog and auth checks unchanged.

**Operator verify** (`POLIVO_LOCAL_DB_PATH` set; local owner already set up):

```powershell
pnpm --filter @polivo/stall-service staff-cli activate-staff CASH1 mem_127e740cc9f34c80a80cab4ce7f20749 "[\"payments.receive_trader\",\"payments.pay_farmer\",\"payments.record_cheque\",\"reports.view_financial\"]" 1 "Cashier One"
```

Expect `{"ok":true,"staffId":"..."}`. Desktop sign-in requires ADR 0013 production offline policy (see below).

## Desktop staff sign-in — Stall access needs an online refresh (2026-11-07) — resolved for acceptance

**Symptom:** After successful `setup-owner` / `activate-staff`, desktop sign-in showed **Action failed / Stall access needs an online refresh.**

**Root cause:** Composition defaulted to ADR 0011 `productionFailClosedOfflineAccessPolicy`, which refuses every new session until product durations were approved. Credentials and device proof were unrelated.

**Fix:** ADR [0013](../decisions/0013-local-staff-offline-access-durations.md) — production policy **2h idle / 12h absolute / 7d snapshot / first login offline allowed**. Trusted permission refresh grants replace argv-only `refresh-permissions`. Composition default is `createProductionOfflineAccessPolicy`. Fail-closed object kept for explicit tests only.

**Acceptance (2026-11-08):** Operator-reported Phase 14–16 single-PC checklist included successful local staff desktop sign-in under the production policy. Treat this login blocker as **resolved for acceptance**.

**Still open for full production readiness (not this blocker):** real DPAPI/`safeStorage` reopen evidence; offline cloud-revoke lag until Phase 33; two-PC LAN (documented in ADR 0013 / ops / progress tracker).

## OWNER1 cannot access Farmers — empty owner snapshot (2026-11-09)

**Symptom:** Signed in as local owner `OWNER1`, Farmers shows “Farmers unavailable — This staff account does not include `parties.register_edit`.”

**Root cause:** Cloud first-owner setup grant and owner permission refresh deliberately return `capabilities: []` (ADR 0009 — cloud ownership is not an operational capability grant). `setupFirstLocalOwner` stored that empty array as the local snapshot. Phase 17 Farmers UI and `/farmers` routes require `parties.register_edit`, and local auth/session only read the snapshot — they did not expand `is_local_owner` to the operational catalog.

**Fix:**

- Domain helper `effectiveLocalCapabilities`: local owner → full `PERMISSION_CAPABILITIES`; others → snapshot.
- Wired into `createLocalStaffAuthorizationAdapter` and `GET /local-auth/session`.
- Cloud / stored owner snapshots remain `[]`; expansion is enforcement-time only.

**Operator verify:**

1. Restart or keep running stall-service with the updated code (no DB wipe / remigration).
2. Desktop: Sign out OWNER1 → Sign in again (session must refresh capabilities).
3. Open Farmers → expect list + Add Farmer available; create a synthetic farmer (e.g. `TF1` / Test Farmer A).
4. Sign in as a cashier without `parties.register_edit` → Farmers still unavailable.

## Phase 21 — Farmer account “Device proof is invalid” (2026-11-10)

**Symptom:** Creating and listing farmers works, but opening a farmer’s account shows “Device proof is invalid.” Expected for a new farmer: balance Rs. 0.00, Settled, Not opened. Blocked opening-balance testing.

**Root cause:** Account routes authorized device proofs against Fastify **route templates** (e.g. `/accounts/:partyKind/:partyId/balance`) while the desktop client signed the **concrete** path (e.g. `/accounts/farmer/<id>/balance`). Ed25519 verification failed. Farmer routes already used concrete paths, so CRUD worked on the same session. Integration tests used the test auth adapter and did not exercise real path-bound proofs. A secondary client issue appended movement query strings into the signed path.

**Fix:**

- Stall-service `account-routes.ts`: bind authorize/command proof paths to concrete request paths (farmer/buyer pattern). Verification unchanged — not weakened.
- Desktop `accounts.ts`: drop `encodeURIComponent` on opaque ids; pass movements `limit`/`cursor` via `query:` so they are not part of the signed path.
- No database reset or re-enrollment required.

**Operator verify:**

1. Restart stall-service (so updated routes load) and restart/reload desktop. *(Done 2026-11-10: service restarted on `C:\PolivoData\acceptance-01\stall.sqlite`; desktop relaunched.)*
2. Sign in as staff with `accounts.view` (owner after re-sign-in is enough).
3. Farmers → Select a farmer with no ledger history → account panel should show **Rs. 0.00**, **Settled**, **Not opened** (not “Device proof is invalid”). Acceptance DB farmer `P21F1` has zero `party_accounts` / drafts / ledger rows.
4. Optionally open movements; should load without device-proof errors.

**Automated verify (2026-11-10):** `tests/integration/stall-service.accounts-openings.test.ts` — real Ed25519 device proofs: concrete balance/movements paths return Settled / not_opened / empty movements; signing the Fastify template path still returns 401 “Device proof is invalid.”

## Buyer finalize stuck on “Still checking…” after account-not-ready (2026-11-11)

**Symptom:** Buyer billing shows “Still checking whether the bill was finalized” after initially failing with “Farmer account is not ready for operational posting.” Completing the farmer’s opening and retrying does not clear it. `GET /sales/finalizations/:key` returns 404; `GET /sales/drafts/:id` returns 200 (still draft). Status remains unconfirmed.

**Root cause:** Desktop wrote finalize recovery metadata **before** POST. Finalize rejected with CONFLICT before commit (no idempotency row). The conflict branch always called `resolveFinalization`; lookup 404 + draft still present set `finalization_outcome_unknown` and **never cleared** recovery. Remount re-entered the trap from `userData/billing-recovery/finalize-in-flight.json`. Opening the farmer account fixed the server gate only.

**Fix:**

- Classify completed finalize failures: clear recovery on definite pre-commit rejects (account not ready, stale calculation, validation); keep recovery + lookup only for ambiguous outcomes (timeout/network, idempotency key already in use, already-finalized races).
- Helpers in `apps/desktop/src/renderer/src/billing/finalize-failure.ts`; wired in `BillingPanel.tsx`.

**Operator unblock (already stuck before this fix):**

1. Quit desktop fully.
2. Delete or empty `%APPDATA%\<desktop app userData>\billing-recovery\finalize-in-flight.json`.
3. Relaunch, sign in, open the draft, ensure farmer (and buyer) accounts are opened, Review → Finalize.

**Operator verify (after update):**

1. Restart/reload desktop with the new build.
2. Draft a bill whose farmer account is **not** opened → Finalize → expect the account-not-ready message and return to review (not “Still checking…”).
3. Open the farmer account → same draft Review → Finalize → bill issues; recovery file cleared.
4. Timeout/network simulation (if available) should still enter the check-finalization path.

---

## Phase 24 — Cannot open Farmer bills (2026-11-11)

**Symptom:** Buyer billing opens, but clicking the second sidebar icon (**Farmer bills**) does nothing. Phase 24 UI unreachable.

**Root cause:** `FarmerBillingPanel` and the nav item (`id: "farmer-bills"`) were implemented, but `App.tsx` `onNavigate` used a hardcoded allowlist that omitted `farmer-bills`, so `setActiveView` never ran.

**Fix:** Navigate via a type-safe `DesktopView` membership check (`isDesktopView`) so all registered views, including `farmer-bills`, switch correctly.

**Operator verify:**

1. Reload/restart desktop (`pnpm dev:desktop`).
2. Sign in with billing capabilities.
3. Click **Farmer bills** in the left rail → expect the farmer sales / bill workspace (not stuck on Billing).
4. If unsigned or missing `bills.*`, the panel still opens but may show its host/permission empty state — that is separate from the nav no-op.

## Phase 27 migration 013 — FOREIGN KEY constraint failed (2026-11-11) — resolved

**Symptom:** On acceptance DB with existing Phase 26 payments:

```powershell
$env:POLIVO_LOCAL_DB_PATH = "C:\PolivoData\acceptance-01\stall.sqlite"
pnpm --filter @polivo/db-local db:migrate
```

failed with `Migration "013" (cheque_payments_and_handover) failed and was rolled back: FOREIGN KEY constraint failed`.

**Root cause:** The migration runner wraps each migration in `BEGIN IMMEDIATE`. SQLite ignores `PRAGMA foreign_keys = OFF` inside an open transaction, so FK enforcement stayed ON. The original 013 rebuilt `payments` then `DROP TABLE payments` while `payment_allocations` still referenced it. Empty/fresh DBs passed; acceptance data did not. Rollback meant 013 was never recorded, so rewriting the unapplied SQL was safe.

**Fix:** Rewrote `013_cheque_payments_and_handover.sql` to copy into `payments_new` + `payment_allocations_new`, drop the **child** table first, then the parent, rename both, and recreate indexes/triggers — without relying on mid-transaction FK disable. Added a db-local regression test that seeds a payment+allocation under migrations through 012, then applies 013.

**Operator verify (done 2026-11-11):** Rebuilt `@polivo/db-local`, re-ran migrate on `C:\PolivoData\acceptance-01\stall.sqlite` → `013` newly applied; `db:status` shows pending `[]`. Restart stall-service + desktop before Phase 27 cheque smoke. 


---

## Desktop white screen — Phase 29 `node:crypto` in `@polivo/domain` (2026-11-12) — resolved

**Symptom:** `pnpm dev:desktop` opened a full white screen. Console:

```
Uncaught Error: Module "node:crypto" has been externalized for browser compatibility.
Cannot access "node:crypto.createHash" in client code.
    at printing.ts:1:28
```

**Root cause:** Phase 29 `packages/domain/src/printing.ts` imported `node:crypto` for `hashPrintPayload` and re-exported it from the `@polivo/domain` barrel. The Electron renderer already imports that barrel for billing/weight/commission helpers, so Vite evaluated `printing.ts` in browser context and crashed before React mounted.

**Fix:**

- Domain keeps browser-safe `buildPrintPayloadHashMaterial` (stable JSON only).
- Stall-service `print-commands.ts` hashes with local `createHash("sha256")` (same pattern as sale/payment fingerprints).
- Domain barrel no longer imports Node builtins for printing.

**Operator verify (done 2026-11-12):** Rebuilt `@polivo/domain`; domain printing tests + stall-service print-commands tests passed; service/desktop typecheck clean. Running `pnpm dev:desktop` HMR-reloaded renderer panels without the `node:crypto` crash.



---

## Settings → Printing — Invalid stall print identity response (2026-11-12) — resolved

**Symptom:** Settings → Printing showed `Invalid stall print identity response.` on Save and after reopen; name/address stayed empty. Stall-service logged `GET`/`PUT` `/print/stall-identity` → 200.

**Root cause:** Stall-service returns `{ identity: { displayName, address, updatedAt } | null }`. Desktop main `parseStallPrintIdentity` expected a flat body with top-level `displayName` and `configured`, so every successful HTTP response failed client-side parsing. PUT could still write SQLite; the UI never accepted the body.

**Fix:**

- Shared `upsertStallPrintIdentityRequestSchema` / `stallPrintIdentityResponseSchema` in `@polivo/contracts`.
- Stall-service uses those schemas (no local duplicates).
- Desktop maps nested `identity` to UI fields (`configured = identity !== null`).
- Parse failures return `INVALID_RESPONSE` (not `SERVICE_UNAVAILABLE`); Printing settings surfaces load errors and applies saved identity after Save.

**Operator verify (dev checks 2026-11-12):** Rebuilt `@polivo/contracts`; contracts printing tests (5) + stall-service print-commands (14) passed; stall-service + desktop typecheck clean. Restart/reload desktop main (Electron) so `printing.ts` picks up the nested parser, then Settings → Printing → save name/address → reopen → fields should persist.



## Desktop `spawn UNKNOWN` — Device Guard / WDAC blocks `electron.exe` (2026-11-12) — open (policy)

**Symptom:** `pnpm dev:desktop` builds main + preload and starts Vite (`http://localhost:5173/`), then fails before the Electron window:

```
error during start dev server and electron app:
Error: spawn UNKNOWN
    at ChildProcess.spawn (node:internal/child_process:486:11)
    at startElectron (.../electron-vite/.../lib-DoUt4oMD.js:287:16)
```

**Not the cause:** Phase 30 report code, missing `path.txt`, or “Electron uninstall”. Main/preload compile successfully; `apps/desktop/node_modules/electron` resolves to `electron@45.1.0` with `dist/electron.exe` present (~250 MB).

**Root cause:** Windows **Device Guard / WDAC** (user-mode Code Integrity **enforced**) blocks launching the Electron binary. Direct evidence:

- `Start-Process` / `cmd` → `An Application Control policy has blocked this file` / `blocked by your organization's Device Guard policy`
- `Get-AuthenticodeSignature` on `electron.exe` → `NotSigned` (does not meet **Enterprise signing level**)
- `Win32_DeviceGuard`: `CodeIntegrityPolicyEnforcementStatus = 2`, `UsermodeCodeIntegrityPolicyEnforcementStatus = 2`
- Event log `Microsoft-Windows-CodeIntegrity/Operational` Id **3033/3077**: `node.exe` / `powershell.exe` attempted to load `...\electron@45.1.0\...\dist\electron.exe` that **did not meet the Enterprise signing level requirements**

Node `spawn UNKNOWN` (`errno: -4094`) is the opaque wrapper around that CreateProcess / Code Integrity denial.

**Tried (insufficient without policy change):**

1. Cleared `ELECTRON_EXEC_PATH`; no leftover Electron processes
2. Forced Electron re-download via `node node_modules/electron/install.js` (binary restored; still blocked)
3. `Unblock-File` on `dist\*` (Mark-of-the-Web only — does not bypass WDAC)
4. Copy to `C:\PolivoData\tools\electron-dist` — still blocked by the same Enterprise signing rule

**Remediation (operator / IT — required to run desktop again):**

1. Ask IT for a **WDAC / Application Control** exception so local Electron can run, for example:
   - Allow publisher / path for  
     `...\node_modules\.pnpm\electron@45.1.0\node_modules\electron\dist\electron.exe`  
     (and DLLs in that `dist` folder), or
   - A developer supplemental policy that permits Electron / Node toolchain binaries under this repo
2. After the policy update, verify:
   ```powershell
   & ".\node_modules\.pnpm\electron@45.1.0\node_modules\electron\dist\electron.exe" --version
   pnpm --filter @polivo/desktop exec electron --version
   pnpm dev:desktop
   ```
3. Do **not** treat this as a Phase 30 application bug; stall-service and web can continue while desktop is blocked.

**Operator verify (pending policy allow):** Electron `--version` prints; `pnpm dev:desktop` opens a window without `spawn UNKNOWN`. 

## `supabase link` — invalid key `local_smtp` (2026-11-13) — resolved

**Symptom:**

```powershell
pnpm exec supabase link --project-ref jvwjhvouhuvqujuinuoc
```

failed with:

```text
failed to parse config: decoding failed due to the following error(s):

'' has invalid keys: local_smtp
```

(Earlier attempt with a full `https://….supabase.co` URL as `--project-ref` failed separately with `Invalid project ref format` — use the bare ref `jvwjhvouhuvqujuinuoc` only.)

**Root cause:** `supabase/config.toml` had `[local_smtp]`, introduced for CLI ≥ 2.108. The repo pins `supabase@2.54.11` in root `package.json`, which still expects `[inbucket]` and rejects `local_smtp` before any network/link step. A prior CodeRabbit follow-up renamed inbucket→local_smtp without upgrading the CLI pin.

**Fix:** Renamed `[local_smtp]` back to `[inbucket]` (`enabled = false`) in `supabase/config.toml`, with a comment not to switch again until the CLI pin is ≥ 2.108.

**Operator verify:**

```powershell
pnpm exec supabase --version
# expect 2.54.11 (workspace pin)

pnpm exec supabase link --project-ref jvwjhvouhuvqujuinuoc
# may prompt for login / access token; should parse config successfully

# Then, when ready for Phase 31 remote apply on polivo-dev:
# pnpm exec supabase db push   # or project-specific push flow per ops guide
```



## `supabase db push` — redeem 42P13 return type (2026-11-13) — resolved

**Symptom:** Linked to polivo-dev (`jvwjhvouhuvqujuinuoc`), `pnpm exec supabase db push` listed five pending migrations and failed on the first:

```text
Applying migration 20261108120000_redeem_expected_role_and_audit_execute.sql...
NOTICE: function public.redeem_device_enrollment_grant(text,text,text,text,text,text) does not exist, skipping
ERROR: cannot change return type of existing function (SQLSTATE 42P13)
Row type defined by OUT parameters is different.
```

**Root cause:** Remote already had a **7-arg** `redeem_device_enrollment_grant` whose `RETURNS TABLE` differed from what `20261108120000` creates (no `error_code`). Postgres rejects changing OUT/return row type via `CREATE OR REPLACE`. The migration only `DROP`ped the **6-arg** overload (already gone on polivo-dev). Sibling migrations `20261108140000` / `20261108150000` already drop the 7-arg before recreate. Failed apply did not record `081200` in schema history.

**Fix:** Patched still-unapplied `20261108120000_redeem_expected_role_and_audit_execute.sql` to also `DROP FUNCTION IF EXISTS … (text×7)` before `CREATE OR REPLACE`, then re-pushed all five pending migrations to polivo-dev.

**Operator verify (done 2026-11-13):** `pnpm exec supabase db push --yes` applied all five with no 42P13; `migration list --linked` shows local=remote for `081200`/`081400`/`081500`/`13120000`/`13120100`; dry-run reports remote up to date. Final redeem shape is from applied `20261108150000` (7-arg + `error_code`, `service_role` execute).



NOW:
## Phase 32: Cloud sync blocked on sale correction — fixed (awaiting operator Retry now)

**Symptom (observed):** Desktop sync `blocked` with `VALIDATION_FAILURE — Invalid payload for polivo.sale.corrected.` Cursor stuck at acknowledged `24` (local tail `52`, pending `29`). Web `POST /api/sync/ingest` returned HTTP 200 with `accepted: false` / `committedCursor: '24'`. Local billing still worked.

**Root cause:** Upload-time enricher for `polivo.sale.corrected` built nested `replacement` via `buildSaleV2Payload` but passed `replacement.summary = { saleId, postingId }` only. Cloud `syncSaleCorrectedV2PayloadSchema` requires `replacement.summary` to be a full `saleFinalizedEventPayloadSchema` (`traderBillId`, `billNumber`, totals, commission ids, fingerprint, `lineCount`, …). Normal `polivo.sale.finalized` was fine because its thin outbox already carried the full summary.

**Fix (code, 2026-11-13):**
- `buildSaleV2Payload` reconstructs a complete sale-finalized summary from local immutable sale + trader-bill rows (lookup hints only).
- Enriched financial v2 payloads are validated locally with the same contracts schemas before upload (`ENRICHMENT_FAILED` if incomplete).
- Regression: `apps/stall-service/src/sync/enrich.test.ts` — thin `polivo.sale.corrected` → `syncSaleCorrectedV2PayloadSchema` success with full `replacement.summary`.
- Outbox rows were **not** rewritten; no cursor skip/reset.

**Operator retest (do this next — do not reset DB):**
1. Restart web + stall-service so the enricher fix is loaded.
2. Desktop Settings → Cloud sync → **Retry now**.
3. Expect block to clear, pending to drain, cursor to advance past the correction toward local tail.
4. Confirm cloud reporting shows the correction/replacement once (no duplicates) and later farmers/events after the correction also sync.

**Unit verification:** `pnpm exec vitest run --project stall-service apps/stall-service/src/sync/enrich.test.ts` passed. Live Retry-now confirmation still pending operator.


NOW:
## Phase 32: Sync blocked — missing chequeNumber in payment payload — fixed (awaiting operator Retry now)

**Symptom (observed after sale.corrected fix):** Desktop sync `blocked` with
`ENRICHMENT_FAILED — Invalid enriched payload for polivo.payment.posted at summary.chequeNumber: Invalid input: expected string, received undefined`
Cursor still at acknowledged `24` (pending `29`, local tail `52`). Failure is **local enrich/validate before upload** — Retry HTTP 200 does not mean ingest ran. No new cloud ingest for this failure.

**Root cause:** Legacy Phase 26 cash thin outbox rows omit cheque metadata keys (`chequeNumber`, `issuingBankLabel`, `chequeDate`, `physicalHandoverDate`, `recognitionBasis`). Enricher passed `summary` through unchanged; `paymentPostedEventPayloadSchema` requires each as `string | null`. Zod treats omitted keys as `undefined`. The nested `payment` snapshot from DB was fine; only `summary` failed. Current writers already emit `?? null`; older queued cash events (e.g. seq ~32) do not. Cheque events with complete thin payloads (e.g. `001234`) were already OK.

**Fix (code, 2026-11-13):**
- `buildPaymentPostedSummary` rebuilds the wire summary from the immutable `payments` row + thin allocation/tenant hints.
- Cash/bank → cheque fields explicitly `null`; cheque → DB values with leading zeros preserved; never empty-string fabrication.
- Regression in `apps/stall-service/src/sync/enrich.test.ts`: legacy cash missing keys → nulls; cheque `001234` preserved; both pass `syncPaymentPostedV2PayloadSchema`.
- Outbox rows were **not** rewritten; no cursor skip/reset.

**Operator retest (do this next — do not reset DB):**
1. Restart web + stall-service so the enricher fix is loaded.
2. Desktop Settings → Cloud sync → **Retry now**.
3. Expect block to clear, pending to drain, cursor to advance past seq ~32 toward local tail.
4. Confirm cloud payment data matches local (cash null cheque fields; cheque keeps `001234`) without duplicates.

**Unit verification:** `pnpm exec vitest run --project stall-service apps/stall-service/src/sync/enrich.test.ts` passed (3/3). Live Retry-now confirmation still pending operator.


NOW:
## Phase 33 — Cannot save role permissions — fixed (awaiting operator retest)

**Symptom:** Owner save of role permissions including `catalog.manage` failed with
`Could not save — One or more permissions are not recognized.`
Desktop staff showed Catalog unavailable until a successful save + Phase 33 pull/apply.

**Root cause:** Cloud SQL `public.polivo_capabilities_are_known` was frozen at the Phase 13 allowlist
(`supabase/migrations/20261102180000_tenant_onboarding_and_roles.sql`) and omitted post–Phase-13
capabilities that `@polivo/domain` `PERMISSION_CAPABILITIES` already exposes (`catalog.manage`,
`commission.manage`, `accounts.*`, `documents.*`). Web/domain `normalizeCapabilitySet` accepted the
payload; `update_permission_profile` rejected it as `UNKNOWN_CAPABILITY`. Billing-staff / cashier
“Apply recommendations” hit the same gate.

**Fix (cloud, 2026-11-14):**
- Forward migration `20261114120000_sync_known_permission_capabilities.sql` replaces
  `polivo_capabilities_are_known` so the allowlist matches `PERMISSION_CAPABILITIES` exactly.
- Pushed to linked **polivo-dev** (`supabase db push --linked` — applied successfully).
- Domain + ops notes: keep SQL allowlist in sync when adding capabilities
  (`packages/domain/src/permissions.ts`, `docs/operations/tenant-onboarding-and-access-management.md`).

**Operator retest (do this next):**
1. Web (Owner) → Permissions → add `catalog.manage` (or Apply recommendations for billing staff) → Save.
2. Expect save success; confirm the role profile stores the new caps and Phase 33 publishes/bumps access if applicable.
3. Desktop → Refresh config / wait for pull → Catalog available for that mapped staff after apply.
4. Negative check: inventing a fake capability still fails with unrecognized-permission messaging.
5. Continue Phase 33 acceptance: remove `catalog.manage` → next protected catalog write denied while staff remains signed in.

**Verification so far:** Migration applied on polivo-dev. Domain↔SQL allowlist parity check (28/28 caps, zero missing/extra). Domain `permissions.test.ts` 5/5 passed. Live web save → pull → apply confirmation still pending operator.

NOW:
## Phase 33: Web permission changes do not reach desktop staff — fixed (awaiting operator retest)

**Symptom:** Saving role permissions on the web updated only the role template, not existing memberships.
Desktop staff retained previous permissions. Direct membership API updates worked. Catalog UI could also stay
open mid-session until sign-out even after a successful membership-driven apply.

**Root cause:**
- `update_permission_profile` updated `tenant_permission_profiles` and published access, but Phase 33 local
  apply only writes `membership.capabilities` onto mapped `local_staff` rows.
- Desktop kept login-time capabilities in main/renderer memory and did not re-call `/local-auth/session`
  after access apply.

**Fix (2026-11-14):**
- Forward migration `20261114140000_permission_profile_cascade_memberships.sql`: profile save cascades
  capabilities onto all memberships with that `access_role`, bumps `capabilities_revision`, then publishes.
  Pushed to linked **polivo-dev**.
- Desktop: refresh session capabilities while signed in (10s poll + visibility) and after Access configuration
  Refresh; main also re-reads session after config refresh.
- Ops + Permissions UI copy clarify that Save applies to all members of that role.

**Operator retest:**
1. Permissions → Cashier → change a capability → Save (no console membership PATCH).
2. Host pull/ack → web shows Applied on a new revision.
3. Mapped CASH1 local snapshot matches; Catalog/UI gates update **without** sign-out.
4. Remove `catalog.manage` via Permissions → next vegetable write denied while still signed in.

**Verification so far:** Migration applied on polivo-dev. Focused apply + onboarding cascade tests added;
live Permissions → CASH1 retest PENDING operator.


NOW:
## Phase 35 — Sales report fails to load — fixed (awaiting operator retest)

**Symptom (observed):** Polivo Test Stall A → Sales (`2026-11-12`–`2026-11-19`) showed freshness OK, then `Report unavailable — Unable to load this report`. `sales_summary` returned HTTP 500 with `CloudReportError: vegetable_code must be a non-empty string.`

**Root cause:** Pre–Phase-35 synced `sale_lines` lacked denormalized `vegetable_short_code` / `vegetable_display_name`. `list_report_sale_lines` did `COALESCE(..., '')`, and the strict mapper rejects empty strings — so the first legacy line crashed the whole report. Intermittent `config.pull` 503 / `Unable to verify host device` in the same terminal is unrelated noise.

**Fix (2026-11-19):**
- Forward migration `20261119130000_backfill_sale_line_report_snapshots.sql`: backfill vegetable/farmer snapshots (+ net weight when package weights exist); harden RPC with `vegetables` / allocation / `farmers` catalog COALESCE (never prefer empty snapshots).
- Pushed to linked **polivo-dev**.
- Mapper unit tests: empty `vegetable_code` still throws; catalog-fallback code maps successfully. `pnpm --filter @polivo/db-cloud test` 22/22; `pnpm test:db-cloud` 43/43.

**Operator retest (do this next):**
1. Restart or refresh `pnpm dev:web` if it was already running.
2. Stall A → Sales → date range `2026-11-12` to `2026-11-19`.
3. Expect HTTP 200 and report rows (not 500 / Report unavailable).
4. Spot-check one vegetable code/name against the local desktop sales report.

**Previous terminal evidence (pre-fix):**

Terminal output
PS C:\Users\pasin\Documents\System Projects\polivo-market-system> pnpm dev:web
$ pnpm --filter @polivo/web dev

$ next dev --port 3000
▲ Next.js 16.4.6 (Turbopack)
- Local:         http://localhost:3000
- Network:       http://10.229.247.116:3000
- Environments: .env.local
✓ Ready in 488ms
✓ Running next.config.ts took 43ms

Attention: Clerk collects telemetry data from its SDKs when connected to developmentinstances.
The data collected is used to inform Clerk's product roadmap.
To learn more, including how to opt-out from the telemetry program, visit: https://clerk.com/docs/telemetry.

 GET /tenants/ten_dac04cc73ab44a7f952026465726c52c/sales 200 in 5.1s (next.js: 1704ms, proxy.ts: 739ms, application-code: 2.7s)
[browser] Clerk: Clerk has been loaded with development keys. Development instances have strict usage limits and should not be used when deploying your application to production. Learn more: https://clerk.com/docs/deployments/overview (https://helping-snail-7458.clerk.accounts.dev/npm/@clerk/clerk-js@6/dist/clerk.browser.js:40:1032)      
 GET /api/tenants/ten_dac04cc73ab44a7f952026465726c52c/freshness 200 in 3.0s (next.js: 828ms, proxy.ts: 17ms, application-code: 2.2s)
 GET /api/tenants/ten_dac04cc73ab44a7f952026465726c52c/freshness 200 in 3.0s (next.js: 825ms, proxy.ts: 18ms, application-code: 2.2s)
api.route.failed {
  name: 'CloudReportError',
  message: 'vegetable_code must be a non-empty string.'
}
 GET /api/tenants/ten_dac04cc73ab44a7f952026465726c52c/reports/sales_summary?fromBusinessDate=2026-11-12&toBusinessDate=2026-11-19 500 in 3.6s (next.js: 893ms, proxy.ts:19ms, application-code: 2.7s)
api.route.failed {
  name: 'CloudReportError',
  message: 'vegetable_code must be a non-empty string.'
}
 GET /api/tenants/ten_dac04cc73ab44a7f952026465726c52c/reports/sales_summary?fromBusinessDate=2026-11-12&toBusinessDate=2026-11-19 500 in 3.7s (next.js: 895ms, proxy.ts:18ms, application-code: 2.8s)
 POST /api/config/pull 200 in 1329ms (next.js: 85ms, proxy.ts: 11ms, application-code: 1233ms)
 POST /api/config/pull 200 in 2.2s (next.js: 5ms, proxy.ts: 22ms, application-code: 2.2s)
 POST /api/config/pull 200 in 1325ms (next.js: 30ms, proxy.ts: 11ms, application-code: 1284ms)
 POST /api/config/pull 200 in 1358ms (next.js: 5ms, proxy.ts: 6ms, application-code:1347ms)
 POST /api/config/pull 200 in 1904ms (next.js: 5ms, proxy.ts: 7ms, application-code:1892ms)
 POST /api/config/pull 200 in 3.1s (next.js: 5ms, proxy.ts: 5ms, application-code: 3.0s)
 POST /api/config/pull 200 in 1610ms (next.js: 4ms, proxy.ts: 7ms, application-code:1598ms)
config.device_lookup_failed { message: 'TypeError: fetch failed' }
api.route.failed {
  name: 'WebAuthError',
  code: 'SERVICE_UNAVAILABLE',
  message: 'Unable to verify host device.',
  httpStatus: 503
}
 POST /api/config/pull 503 in 8.1s (next.js: 5ms, proxy.ts: 5ms, application-code: 8.1s)
 POST /api/config/pull 200 in 797ms (next.js: 4ms, proxy.ts: 16ms, application-code:776ms)
config.device_lookup_failed { message: 'TypeError: fetch failed' }
api.route.failed {
  name: 'WebAuthError',
  code: 'SERVICE_UNAVAILABLE',
  message: 'Unable to verify host device.',
  httpStatus: 503
}
 POST /api/config/pull 503 in 24ms (next.js: 5ms, proxy.ts: 10ms, application-code: 9ms)
config.device_lookup_failed { message: 'TypeError: fetch failed' }
api.route.failed {
  name: 'WebAuthError',
  code: 'SERVICE_UNAVAILABLE',
  message: 'Unable to verify host device.',
  httpStatus: 503
}
 POST /api/config/pull 503 in 28ms (next.js: 5ms, proxy.ts: 15ms, application-code: 9ms)
config.device_lookup_failed { message: 'TypeError: fetch failed' }
api.route.failed {
  name: 'WebAuthError',
  code: 'SERVICE_UNAVAILABLE',
  message: 'Unable to verify host device.',
  httpStatus: 503
}
 POST /api/config/pull 503 in 23ms (next.js: 4ms, proxy.ts: 10ms, application-code: 9ms)
config.device_lookup_failed { message: 'TypeError: fetch failed' }
api.route.failed {
  name: 'WebAuthError',
  code: 'SERVICE_UNAVAILABLE',
  message: 'Unable to verify host device.',
  httpStatus: 503
}
 POST /api/config/pull 503 in 32ms (next.js: 4ms, proxy.ts: 19ms, application-code: 8ms)
config.device_lookup_failed { message: 'TypeError: fetch failed' }
api.route.failed {
  name: 'WebAuthError',
  code: 'SERVICE_UNAVAILABLE',
  message: 'Unable to verify host device.',
  httpStatus: 503
}
 POST /api/config/pull 503 in 23ms (next.js: 5ms, proxy.ts: 10ms, application-code: 9ms)
config.device_lookup_failed { message: 'TypeError: fetch failed' }
api.route.failed {
  name: 'WebAuthError',
  code: 'SERVICE_UNAVAILABLE',
  message: 'Unable to verify host device.',
  httpStatus: 503
}
 POST /api/config/pull 503 in 31ms (next.js: 6ms, proxy.ts: 17ms, application-code: 9ms)
 POST /api/config/pull 200 in 1617ms (next.js: 5ms, proxy.ts: 7ms, application-code:1605ms)
 POST /api/config/pull 200 in 809ms (next.js: 5ms, proxy.ts: 5ms, application-code: 799ms)
 POST /api/config/pull 200 in 1486ms (next.js: 5ms, proxy.ts: 14ms, application-code: 1467ms)
 POST /api/config/pull 200 in 2.1s (next.js: 4ms, proxy.ts: 20ms, application-code: 2.0s)
 POST /api/config/pull 200 in 796ms (next.js: 5ms, proxy.ts: 6ms, application-code: 786ms)

Dashboard error (pre-fix)
Report unavailable
Unable to load this report.


NOW:
## Simplify stall and cashier setup — implemented (2026-11-23)

**Problem:** Owners still needed PowerShell for DB path / `activate-host` / `setup-owner` / `activate-staff`, and Members hid `membershipId`.

**Implementation (reuse-first, no second enrollment backend):**

| Area | Change |
|---|---|
| Desktop Host PC setup | Default `C:\PolivoData\stall.sqlite`; `host-bootstrap` init/migrate/`activateHost`; remembered path + next-step status |
| Desktop Create local owner | Wraps `staff-cli setup-owner` with setup-grant + owner secret (env-driven; no interactive PowerShell) |
| Desktop Add cashier | Local-owner `POST /local-auth/activate-staff` + candidates from applied access snapshot; Members copy membership ID |
| Devices / Setup copy | Point host/terminal secrets at Desktop actions |
| Dashboard / tenant CTAs | Owners → Continue setup; non-owners → Desktop staff guidance; local owner/host-online remain honestly `unknown` from cloud |
| Pair / verify | Accept uses configured host address/port; verified stall name emphasized |

**Security invariants preserved:** stall-service owns SQLite; setup-owner remains host-local; enroll crypto unchanged; invite ≠ desktop credentials.

**Operator verify:**

1. Devices → Authorize host → Desktop **Activate this PC as host** (default DB path).
2. Start stall-service with the same `POLIVO_LOCAL_DB_PATH`.
3. Setup → Issue local owner setup grant → Desktop **Create local owner**.
4. Devices → Authorize terminal → Desktop **Pair this terminal** → Verify host (confirm stall name) → Sign in.
5. Members → invite cashier → accept → Copy membership ID → Desktop (as owner) **Activate local staff**.
6. Sign in as cashier; billing gates follow capabilities.

**CLI remains fallback** for recovery (`host-bootstrap`, `activate-host`, `staff-cli`).

**Automated checks:** focused contracts / local-staff / readiness tests after this change; live enrolled-host smoke still operator-run.


NOW:
## New billing staff missing from Desktop membership dropdown — fixed (2026-11-23)

**Symptom:** Newly accepted billing staff appear on web Members but not in Desktop **Add cashier / billing staff → Membership**, even after **Refresh memberships**.

**Root cause:**
1. `accept_tenant_invitation` inserted the cloud membership but never called `polivo_publish_access_config`, so hosts had nothing new to pull.
2. Desktop **Refresh memberships** only re-read the local applied access snapshot; it did not run config pull/apply.

**Fix:**
- Forward migration `20261123150000_publish_access_on_invitation_accept.sql` — publish access snapshot after successful accept.
- Desktop **Refresh memberships** now calls Access configuration refresh (`POST /config/refresh`) then re-lists activation candidates.
- Ops/onboarding notes updated.

**Operator verify:**
1. Apply migration to polivo-dev (`supabase db push` while linked).
2. Restart/reload web + stall-service + desktop.
3. Members → invite billing staff → accept with that account.
4. Desktop (local owner) → **Refresh memberships** → new membership appears in the dropdown.
5. Activate local staff → sign in as that staff.

**Temporary workaround (if migration not applied yet):** Permissions → Save (or membership capability edit) to force a publish, then Settings → Access configuration → Refresh now, then Refresh memberships.


NOW:
## Phase 38 — “Back up now” gives no visible result — fixed (awaiting operator retest)

**Status** Fixed in code (2026-11-25); operator Desktop retest still pending  
**Environment** Polivo Test Stall A, Windows desktop, local stall-service

### Symptom (observed)

Clicking **Back up now** with an unconfigured policy returned `POST /backup/create → 200` (`state: "queued"`). Desktop refreshed once with no status text. After the worker failed, **Active job** showed `None` and **Last local snapshot** stayed `—`. No operator-visible reason.

### Root cause

1. Create enqueue had **no policy gate**; the worker then failed with `POLICY_REQUIRED` before any snapshot.
2. `getActiveBackupJob` correctly excludes `failed`, so the failed job vanished from Active job.
3. Workspace already returned `policyRequiredMessage`, but Desktop never rendered it, never showed create/job outcome, and never surfaced the failed job.

Recovery-key custody messaging remains an honest Phase 38 PENDING item; it was not the hard blocker for this click.

### Fix (code, 2026-11-25)

- Stall-service `POST /backup/create`: fail-fast conflict when policy is missing/unconfigured (unless `POLIVO_BACKUP_ALLOW_DEV_POLICY_FIXTURE`), instead of silent queue. Worker `POLICY_REQUIRED` guard retained.
- Workspace status: `lastFailedJob` (id, errorCode, errorMessage, completedAt) from latest failed `backup_jobs` row; contracts schema + `getLastFailedBackupJob`.
- Desktop Backup panel: always show `policyRequiredMessage`; disable **Back up now** when `!policyConfigured`; show create message / job progress; poll `/backup/workspace` until the job settles; render Last failed job; prefer stall-service error body message on create failure.

### Operator retest (do this next)

1. Restart stall-service + Desktop so the fix is loaded.
2. Sign in as `OWNER1` → **Backup** with unconfigured policy.
3. Expect visible **Backup policy configuration required** and a disabled **Back up now** (no silent None / dash).
4. After a policy is configured (or labeled dev fixture enabled for local test), click **Back up now** again: expect queued → completed (snapshot time + history) or a specific failure under Last failed job / error banner, without PowerShell.

### Verification so far

- `pnpm --filter @polivo/contracts build` + backup contracts tests 6/6
- `pnpm --filter @polivo/db-local build`
- `pnpm --filter @polivo/stall-service typecheck`
- `pnpm --filter @polivo/desktop typecheck`  
Live Desktop click confirmation still pending operator. Recovery-key custody remains separate Phase 38 PENDING.

NOW:
## Phase 38 — Desktop asks for backup policy configuration without showing how to complete it — fixed (awaiting operator retest)

**Status** Fixed in code (2026-11-25); operator Desktop retest still pending  
**Environment** Polivo Test Stall A, Windows Desktop, signed in as `OWNER1`

### Symptom (observed)

After the prior “Back up now” visibility fix, Backup correctly showed “Backup policy configuration required.” and disabled **Back up now**, but offered no configure action or procedure. Recovery-key custody messaging remained separate and honest.

### Root cause

Stall-service already exposed `PUT /backup/policy` (`backups.manage_policy`), but Desktop had no `putPolicy` IPC and `canManagePolicy` only gated Pin/Unpin. Phase 38 §15 “Manage permitted policy settings” was unimplemented in the UI. The dev policy fixture env does not write DB `configured`, so it could not reopen the Desktop path alone.

### Fix (code, 2026-11-25)

- Desktop `putPolicy` IPC → `PUT /backup/policy` (main/preload/types).
- Backup panel: when unconfigured, show guidance (local artifacts under `POLIVO_BACKUP_ROOT` or `<db-dir>/backups`; off-host/cloud/production retention/custody not claimed) and **Configure backup policy** for `backups.manage_policy`.
- Saves a local-only starter policy (`configured: true`, `destinationsEnabled: ["local"]`, retention with null day/count + `preserveMinimumUsableSet`, `recoveryKeyId: null`).
- After save, workspace refresh clears the policy banner and enables **Back up now**.

### Operator retest (do this next)

1. Restart stall-service + Desktop so the fix is loaded.
2. Sign in as `OWNER1` → **Backup** on an unconfigured stall.
3. Expect policy required guidance + **Configure backup policy**.
4. Click Configure → policy banner clears; **Back up now** enables.
5. Click **Back up now** → snapshot time + history, or a specific failure message.
6. Recovery-key custody may still say not configured (expected).

### Verification so far

- `pnpm --filter @polivo/desktop typecheck` passed.  
Live Desktop configure → backup confirmation still pending operator.


NOW:
## Phase 38 — Backup setup and verification feedback — fixed (awaiting operator retest)

**Status** Fixed in code (2026-11-25); operator Desktop retest still pending  
**Environment** Polivo Test Stall A, Windows Desktop, signed in as `OWNER1`

### Symptom (observed)

1. After an earlier `POLICY_REQUIRED` failure and a later successful backup, **Last failed job** stayed red with “Backup policy configuration required,” competing with the successful snapshot as if setup were still the current outcome.
2. **Verify selected** for `4f53f9cf…` updated “Last recoverability verification” timestamp only; history kept saying “Local backup created.” with no PASS/FAIL, level, or message.

### Root cause

1. `lastFailedJob` always surfaces the newest failed row with no demotion when a later snapshot succeeds; Desktop rendered it as a peer primary status.
2. Desktop `onVerify` ignored `{ level, success, message }` and only refreshed; history labeled `localState` only; workspace exposed verification time without success/level/message (even though `backup_verifications` stores them).

Configure CTA from the prior fix already covers unconfigured policy setup; remaining confusion was stale failure framing + verify presentation.

### Fix (code, 2026-11-25)

- Desktop: **Latest outcome** line; demote older / resolved `POLICY_REQUIRED` failures to **Earlier failure** (secondary copy).
- Desktop `onVerify`: clear prior status; show `Verification PASS/FAIL — {level}. {message}`; history rows show `verify: {level|not run}`.
- Workspace `lastVerification` (`success`, `level`, `message`, `createdAt`, `backupId`) from `getLatestBackupVerification`; panel renders PASS/FAIL beside timestamp.

### Operator retest (do this next)

1. Restart stall-service + Desktop.
2. With an earlier policy-required failure and a later successful backup: expect Latest outcome = success; Earlier failure secondary (not a stuck configure alert).
3. Select a backup → **Verify selected** → immediate PASS/FAIL with level + message; history shows verification level; Last recoverability verification shows PASS/FAIL (not timestamp alone).

### Verification so far

- contracts backup tests 6/6; db-local build; stall-service + desktop typecheck.  
Live Desktop confirmation still pending operator.

NOW:
## Phase 38 — Retry cloud upload stays pending — fixed (awaiting operator retest)

**Status** Fixed in code (2026-11-25); live Storage retest pending  
**Environment** Polivo Test Stall A; local backup + integrity verify already passed

### Symptom (observed)

**Retry cloud upload** left the job at Cloud upload pending forever. Desktop showed pending; no object appeared in Storage.

### Root cause

1. `retryCloudUpload` inserted `state: "cloud_upload_pending"` while `pump()` only runs `queued` jobs → retry never entered `runJob`.
2. Stuck pending jobs remained “active” and blocked further work.
3. No stall-service authorize → PUT → finalize client; finalize URL was never passed into the worker. `CLOUD_UPLOAD_NOT_WIRED_IN_WORKER` was latent dead code (unreachable while pump skipped the job).

### Fix (code, 2026-11-25)

- Retry inserts as `queued`; pump reclaim re-queues stuck `cloud_upload_pending` jobs on each wake.
- Host client `cloud-upload.ts`: signed authorize → PUT ciphertext → finalize; rejects missing URLs (`CLOUD_UPLOAD_URLS_NOT_CONFIGURED`) and placeholder `*.polivo.invalid` Storage URLs (`BACKUP_STORAGE_NOT_CONFIGURED`).
- Worker wired with authorize + finalize URLs; success → `cloud_object_verified` / artifact `cloud: verified`; failures durable on job + artifact.
- Desktop retry polls until settled and shows verified or failure reason.

### Operator retest (do this next)

1. Restart stall-service + Desktop with enroll host, authorize/finalize URLs, private `stall-backups` bucket, and `POLIVO_BACKUP_STORAGE_CONFIGURED=1` on web when expecting a real signed URL.
2. Select a verified local backup → **Retry cloud upload**.
3. Expect Desktop `cloud: verified`, catalog finalize, and the same backup ID object in the bucket — or a clear failure (not silent pending).
4. Without Storage/URLs: expect a specific error code/message on Last failed job.

### Verification so far

- cloud-upload unit tests 3/3; stall-service + desktop typecheck; db-local build.  
Live enrolled-host Storage upload confirmation still pending operator.


NOW:
## Phase 38 — Cloud upload fails for verified local backups — fixed (awaiting operator retest)

**Status** Fixed in code (2026-11-26); live Retry retest pending  
**Environment** Polivo Test Stall A; backups `6e9b2e0d…` / `beecfcfe…` passed local verify

### Symptom (observed)

**Retry cloud upload**: authorize succeeded, then failed with `Local artifact size does not match the recorded ciphertext length.`

### Root cause

Uploader compared the **full on-disk package** size to DB `ciphertextByteLength`, which records only the **inner AES-GCM payload**. Local verify parses via `openBackupPackage` and checks the inner slice, so verify passed and upload failed.

### Fix (code, 2026-11-26)

- Shared `inspectBackupPackage()` in crypto (header + inner ciphertext bounds).
- Cloud upload: parse package, assert inner length/hash vs recorded fields, **PUT full `artifactBytes`**.
- Authorize/finalize bodies unchanged (still send inner ciphertext metadata).

### Operator retest (do this next)

1. Restart stall-service + Desktop.
2. Select an existing verified local backup → **Retry cloud upload**.
3. Expect no false size mismatch; proceed to PUT/finalize → `cloud: verified`, or a real Storage/config error.

### Verification so far

- crypto + cloud-upload unit tests; stall-service typecheck. Live Retry confirmation still pending operator.


NOW:
## Phase 39 — Restore blocked at document-number check — fixed (awaiting operator retest)

**Status** Fixed in code (2026-11-26); operator Restore retest pending  
**Environment** Polivo Test Stall A; recovery job `ca158919…` → `data_reconciliation_required`

### Symptom (observed)

Restore assess stopped at `data_reconciliation_required` with only a generic “cannot prove safe document-number continuation” message. Operator could not tell which of farmer/trader/payment evidence was missing vs conflicting.

### Root cause

1. `evaluateDocumentNumberingEvidence` fail-closed when cloud maxima were null, without recording candidate/live values or classifying missing vs conflict.
2. Production `fetchCloudBoundary` is still unwired, so cloud maxima are always null in live assess — typically **missing_cloud**, not a local conflict.
3. Desktop Restore showed only `plainLanguageSummary`, not per-sequence evidence. Cutover correctly stayed blocked (ADR 0026).

### Fix (code, 2026-11-26)

- Contracts: per-sequence `documentNumbering.evidence` (`status`, `candidateNext`, `liveNext`, `cloudMax`, `detail`).
- Assess classifies farmer/trader/payment; proven flags stay fail-closed; message lists unproven sequences.
- Desktop shows evidence + blockingReasons; Confirm/cutover disabled while `!activationAllowed` or state is `data_reconciliation_required`.
- Did **not** invent a numbering floor or wire a half-baked cloud MAX fetch.

### Operator retest (do this next)

1. Restart stall-service + Desktop.
2. Restore → Prepare & assess on a local backup.
3. Expect `data_reconciliation_required` until cloud numbering evidence exists, but Desktop must show each sequence status (e.g. `missing_cloud`) with candidate/live/cloud values.
4. Confirm cutover stays disabled / blocked.

### Verification so far

- contracts recovery tests; assess numbering unit tests; stall-service + desktop typecheck. Live Restore UI confirmation still pending operator.


## Phase 39 — Prepare & assess generic INTERNAL_ERROR (2026-11-26)

**Status** Fixed in code (2026-11-26); operator Restore retest pending  
**Environment** Polivo Test Stall A; overlapping recovery job often in `data_reconciliation_required`

### Symptom (observed)

Prepare & assess showed “An unexpected error occurred.” No recovery job ID; Cancel stayed disabled.

### Root cause

1. Recovery workflow threw plain `Error` for operator failures (especially active non-terminal job). Non-`AppError` throws become scrubbed `INTERNAL_ERROR`.
2. Desktop only set `recoveryJob` after assess succeeded and never called `polivoRecovery.getWorkspace`, so Cancel could not hydrate a stuck job.
3. Prepare soft-fails as HTTP 200 with `state: failed`/`blocked`; Desktop still called assess.
4. Secondary: journals assessed before `documentNumbering.evidence` could fail workspace Zod parse.

### Fix (code, 2026-11-26)

- Workflow maps known failures to `conflictError` / `notFoundError` / `validationError` with exposed messages (active job includes id + Cancel guidance).
- Journal `safeParse`s assessment; outdated → null + “Stored assessment is outdated; run Prepare & assess again.”
- Desktop hydrates recovery workspace; sets job after start; stops on prepare failed/blocked; cutover still requires successful assessment with `activationAllowed`.

### Operator retest (do this next)

1. Restart stall-service + Desktop with an existing `data_reconciliation_required` job.
2. Open Restore: expect job id hydrated and Cancel enabled; Prepare & assess must show CONFLICT (or clear text with job id), not generic INTERNAL_ERROR.
3. Cancel, then Prepare & assess again: assessment/evidence appears; cutover stays blocked while numbering unproven.
4. Confirm prepare failure does not silently proceed into assess.

### Verification so far

- stall-service recovery journal tests 4/4 (incl. stale assessment); stall-service + desktop typecheck passed. Live Restore confirmation still pending operator.


## Phase 39 — Stuck recovery job showed no numbering evidence (2026-11-26)

**Status** Fixed in code (2026-11-26); operator Restore retest pending  
**Environment** Polivo Test Stall A; recovery job `ca158919…` → `data_reconciliation_required`

### Symptom (observed)

Prepare & assess correctly reported the existing job (CONFLICT / job id). Same-host restore stayed blocked before cutover, and the recovery screen did not show which farmer/trader/payment numbering evidence was missing vs conflicting.

### Root cause

1. Evidence UI only renders after a successful `assess` payload is in Desktop state.
2. Journals assessed before `documentNumbering.evidence` are nulled on read → hydrate shows the job with **no assessment**.
3. Prepare & assess always called `start` first; with an active job it stopped on CONFLICT and **never re-assessed**, so evidence never refreshed.

### Fix (code, 2026-11-26)

- Desktop continues/re-assesses a hydrated non-terminal job (skip `start`; assess-only when candidate already prepared).
- On `start` CONFLICT, hydrate then continue prepare/assess on the active job.
- Prepare & assess enabled when a recovery job is hydrated even without a newly selected backup.
- Cutover still requires `activationAllowed`; no numbering floor / `fetchCloudBoundary` invented.

### Operator retest (do this next)

1. Restart stall-service + Desktop with job `ca158919…` (or any `data_reconciliation_required` job).
2. Open Restore → Prepare & assess: expect per-sequence evidence (typically `missing_cloud` + candidate/live/cloud), not only CONFLICT text.
3. Confirm cutover stays disabled while numbering unproven.
4. Fresh path (no active job): start → prepare → assess still works.

### Verification so far

- desktop typecheck passed. Live Restore confirmation still pending operator.


## Phase 39 — Cloud numbering boundary unwired (missing_cloud) (2026-11-26)

**Status** Fixed in code (2026-11-26); requires cloud migration push + operator Restore retest  
**Environment** Polivo Test Stall A; job `ca158919…`; candidate/live Farmer 111114, Trader 444457, Payment 100003

### Symptom (observed)

Prepare & assess showed per-sequence evidence, but all three sequences were `missing_cloud` with empty cloud columns. Same-host restore stayed at `data_reconciliation_required`.

### Root cause

Production never wired `fetchCloudBoundary`. Assess always received null cloud maxima → fail-closed `missing_cloud`, even when cloud `farmer_bills` / `trader_bills` / `payments` may hold issued numbers.

### Fix (code, 2026-11-26)

- Migration `20261126180000_host_stall_numbering_boundary.sql`: host RPC returns max issued numeric bill/reference numbers (`0` when empty).
- Host-signed `POST /api/recovery/numbering-boundary`; stall-service client + `fetchCloudBoundary` wired into recovery assess.
- Proven requires `candidateNext > cloudMax` (max issued). Transport/RPC failure still yields null → `missing_cloud`. No manual numbering floor.

### Operator retest (do this next)

1. Push migration `20261126180000` to polivo-dev.
2. Restart web + stall-service + Desktop (ensure `POLIVO_SYNC_INGEST_URL` so numbering URL defaults).
3. Prepare & assess job `ca158919…`: expect non-null cloud columns (or `0` if no issued docs), not perpetual unwired `missing_cloud`.
4. If cloud max issued ≥ candidate next → `conflict_cloud_ahead` and cutover stays blocked; if candidate next is strictly ahead and other gates pass, numbering may prove.

### Verification so far

- contracts recovery 5/5; stall-service assess/journal/cloud-boundary 14/14; web redirects 10/10; typecheck contracts/stall-service/web/desktop. Live Restore still pending operator (migration push required).


<!-- NOW:
Phase 39 — Cloud numbering boundary wired in code; push migration `20261126180000` and re-assess job ca158919… Keep cutover blocked until numbering proven. -->

## Owner screen matches Billing Staff dashboard (2026-12-02) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-02); operator Desktop retest pending  
**Environment** Desktop with `POLIVO_BILLING_STAFF_WORKSPACE=1`

### Symptom (observed)

With the Billing Staff workspace preview flag on, a signed-in owner still saw the legacy left-rail shell. Only `billing_staff` (and not local owner) mounted the six-card dashboard.

### Root cause

`shouldMountBillingStaffWorkspace` required `accessRole === "billing_staff"` and `isLocalOwner === false`. Local owner sessions resolve as `accessRole: "owner"` with `isLocalOwner: true`, so both halves of the gate blocked them.

### Fix (code, 2026-12-02)

- Gate mounts for signed-in `owner` or `billing_staff` while the flag is on. Cashier and unresolved roles stay on the legacy shell.
- Workspace header shows `Owner` or `Billing Staff` from `accessRole`.
- No capability grants, financial writes, or schema changes. Owner-only surfaces (StaffAdmin, Sync, Backup, Monitoring, full Payments page) return when the flag is unset.

### Operator retest (do this next)

1. Restart Desktop with `POLIVO_BILLING_STAFF_WORKSPACE=1` set for the Electron main process.
2. Sign in as local owner → expect the six-card dashboard with header **Owner**.
3. Reports may open for owner (existing `reports.view_financial`); F10/F9 remain unavailable shells and do not post bills.
4. Sign in as cashier with the flag still on → expect the legacy shell, not the dashboard.
5. Unset the variable, restart Desktop, sign in as owner → expect the legacy owner shell with StaffAdmin again.

### Verification so far

- Desktop gate + workspace label unit tests; desktop typecheck. Live Desktop click confirmation still pending operator.

## Settings popup includes full Settings stack (2026-12-05) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-05); earlier 2026-12-02 note claimed this but F4 still mounted print-only until now  
**Environment** Desktop with `POLIVO_BILLING_STAFF_WORKSPACE=1`

### Symptom (observed)

Owner and billing staff F4 Settings popup only showed print settings. Commission, sync, backup, and monitoring from the legacy Settings page were missing while the dashboard workspace replaced that page. Operator: “Owner cant see exist all settings.”

### Root cause

F4 open gate allowed any settings-related capability, but `App.tsx` `print_settings` still rendered `PrintSettingsPopup` only. `renderSettingsStack` existed for legacy `#settings`, unreachable under `hideSidebar`.

### Fix (code, 2026-12-05)

- Shared `SettingsWorkspaceStack` (commission, sync, backup, monitoring, printing) used by F4 and legacy Settings with the same capability props.
- No new grants. StaffAdmin stays outside this popup.

### Operator retest (do this next)

1. Restart Desktop with `POLIVO_BILLING_STAFF_WORKSPACE=1`.
2. Sign in as owner → F4 Settings → expect commission, sync, backup, monitoring, and printing.
3. Sign in as billing staff → F4 Settings → expect commission and printing authorized; sync/backup/monitoring restricted by existing panel gates.
4. Esc returns to the dashboard. No financial post from Settings.

### Verification so far

- settings-workspace-stack unit tests 2/2; desktop typecheck. Live Desktop click confirmation still pending operator.

## Hide sidebar on dashboard workspace (2026-12-02) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-02); operator Desktop retest pending  
**Environment** Desktop with `POLIVO_BILLING_STAFF_WORKSPACE=1`

### Symptom (observed)

With the Billing Staff / Owner dashboard mounted, the left AppShell rail still showed Billing, Payments, Settings, and related items. Those clicks did not change the page because the workspace replaced legacy views. Navigation already lived on the F4–F10 bar.

### Root cause

43B mounted the dashboard inside `AppShell` without turning off the rail.

### Fix (code, 2026-12-02)

- `AppShell` accepts `hideSidebar`. When true, the aside and mobile nav strip are omitted; connection status moves to a slim top strip.
- Desktop passes `hideSidebar` and empty navigation while the workspace is mounted, and omits the generic “Desktop workspace” header.
- Cashier and flag-off sessions keep the full left rail.

### Operator retest (do this next)

1. Restart Desktop with `POLIVO_BILLING_STAFF_WORKSPACE=1`.
2. Sign in as owner or billing staff → no left sidebar; dashboard and F4–F10 still work.
3. Sign in as cashier with the flag on, or unset the flag and sign in as owner → left sidebar returns.

### Verification so far

- Desktop `AppShell.hideSidebar` unit test; ui + desktop typecheck. Live Desktop click confirmation still pending operator.

## Billing Staff dashboard layout polish (2026-12-05) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-05); operator Desktop retest pending  
**Environment** Desktop with `POLIVO_BILLING_STAFF_WORKSPACE=1`

### Symptom (observed)

Billing Staff / Owner dashboard felt like a tall scrollable prototype: small 960×720 window, F-keys mixed with report shortcuts at the bottom, recent bills showed up to 20 rows in a tall scroll box.

### Root cause

1. `BrowserWindow` used fixed 960×720 with no work-area sizing.
2. Phase 43B grey-box put F10–F4, Returns, Reports, and report shortcuts in one bottom nav.
3. Shared dashboard `limit: 20` drove both cards and recent lines; UI had no 3-row preview cap.
4. `AppShell` main scrolled the whole page while cards used large fixed min-heights.

### Fix (code, 2026-12-05)

- Desktop window sizes to primary display work area and maximizes on create.
- `AppShell` with `hideSidebar` locks to viewport height (`overflow-hidden` main).
- Workspace is a one-screen flex column: top main menu (F10–F4 + Returns), flex card grid, recent bills (3 latest rows), bottom reports bar.
- Status detail folded into StatusIndicator `title`; card heights share the middle flex region. Card query limit stays 20.

### Operator retest (do this next)

1. Restart Desktop with `POLIVO_BILLING_STAFF_WORKSPACE=1`.
2. Expect maximized / work-area window; dashboard fits without outer page scroll.
3. Top: F10–F4 + Returns. Bottom: Reports + report shortcuts.
4. Recent bills shows at most three rows.
5. Cashier / flag-off still use the legacy shell with left rail.

### Verification so far

- Desktop BillingStaffWorkspace + AppShell.hideSidebar unit tests (7/7); ui + desktop typecheck passed. Live Desktop click confirmation still pending operator.

## Billing Staff buyer create blocked by recovery maintenance (2026-12-05) — fixed (awaiting operator retest)

**Status** Cleared on host (2026-12-05); operator Desktop bill-create retest pending  
**Environment** Test Stall A; Desktop Billing Staff / Owner; acceptance DB

### Symptom (observed)

F10 New bill → short code `DAS` → Enter → name `dasanayake` → Enter →  
**Stall is in recovery maintenance mode. Financial mutations are rejected until activation completes.**

### Root cause

Leftover Phase 39 recovery job `ca158919-9998-4762-ada2-a8bc23e9498e` was stuck at **`final_validation`** after cutover had already promoted the candidate DB. `maintenance.lock.json` remained under the host recovery root, so `assertBusinessWritesAllowed` rejected `POST /buyers` (`buyer.create`) before any SQLite write. This was expected ADR 0026 safety, not a Billing Staff or temporary-party bug. Cancel is not the path mid-cutover; **Activate** is.

### Fix (ops, 2026-12-05)

- Diagnosed: active job at `final_validation`, `activationAllowed: true`, numbering proven, `billingBlockedForNumbering: false`, lock present with `reason: recovery_cutover`.
- Completed approved `activateRecovery` for that job (clear lock → state `activated`; recovery mode off).
- Verified: `GET /ready` → `READY`; mutation gate allows business writes. No gate bypass; lock not deleted by hand.

### Operator retest (do this next)

1. Restart Desktop (and stall-service if workers were paused); sign in fresh as owner/billing staff (cutover invalidates old sessions).
2. F10 → short code `DAS` → name → Enter → expect buyer create to succeed (or only normal validation errors).
3. Confirm Local billing is not “Recovery restricted.”

### Verification so far

- Activate completed; lock cleared; `/ready` READY; mutation-gate writes allowed. Live F10 buyer-create click confirmation still pending operator.

## Missing packaging rule on Buyer Bill draft (2026-12-05) — fixed messaging (awaiting operator F5 setup)

**Status** Clearer Draft error in code (2026-12-05); operator must still create packaging rules via F5  
**Environment** Billing Staff F10 Layout B after recovery gate cleared

### Symptom (observed)

Create a sale line in F10 → **Draft error** / **Missing packaging rule. Calculation path unavailable.**

### Root cause

Phase 43D `vegetable_package_rules` (migration 024) has **no seed rows**. Layout B refuses to accept a line until an **active** rule exists for the selected vegetable + package type. Missing ≠ zero. Stall-service draft APIs do not enforce this; the gate is client-side in `BuyerBillPopup`. Decision 02 still unresolved — do not invent default deduction/rent.

### Fix (code, 2026-12-05)

- Draft error / preview now names the vegetable + package short codes and points to **F5 Catalog** (save deduction kg + rent; use 0 only when intentional).
- Package-rule **list failure** uses a distinct “Could not load packaging rules…” message instead of pretending the rule is missing.
- Fail-closed gate unchanged; no auto-seeded rules.

### Operator retest (do this next)

1. Confirm migration **024** on the stall DB (`db:migrate` / `db:status`).
2. F5 Catalog → each vegetable you bill → for each package type used in F10 → enter deduction + rent → Save.
3. F10 → same veg + package → accept line → expect no missing-rule Draft error.
4. Ensure signed-in staff has `catalog.manage` so rules can load and save.

### Verification so far

- `buyer-bill-draft` unit tests 6/6 (incl. new message helpers). Live F5 rule create + F10 line accept still pending operator.

## Cannot add packaging rules in F5 (TV19 + bg1) (2026-12-05) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-05); operator must still Save rule once per veg×package  
**Environment** Billing Staff F5 Catalog / F10 Layout B

### Symptom (observed)

F10: **No packaging rule for TV19 + bg1…** Operator saw Active vegetable/package rows but could not add packaging rules.

### Root cause

1. Packaging rules are saved only via per-row **Save rule** under **Vegetables → edit vegetable**, not via footer **Save** (name only) or the Packaging category.
2. Package column showed display name (`bag1`) without short code (`bg1`), and blank fields are not zero.
3. Failed rule list / missing bridge failed silently; successful save did not upsert local state (retry felt broken).
4. Caution: catalog note listed **TB19** while F10 used **TV19** — rules must match the same vegetable short code.

### Fix (code, 2026-12-05)

- F5: clearer steps; footer **Save name**; package column `shortCode — displayName`; surface list/bridge errors; upsert rule after save; `onRulesChanged` bumps epoch.
- F10: refetch package rules when `packageRulesEpoch` changes; missing-rule copy points at **Save rule** and reselect vegetable.
- No auto-seeded zero rules (Decision 02).

### Operator retest (do this next)

1. Restart Desktop. F5 → **Vegetables** → click **TV19** (same code as F10, not TB19).
2. For **bg1** row: enter deduction + rent (e.g. `0` / `0.00` if intentional) → **Save rule** → expect “Packaging rule saved” / Save rev N.
3. F10 → TV19 + bg1 → accept line → no missing-rule Draft error.

### Verification so far

- buyer-bill-draft + BillingStaffWorkspace tests 12/12; desktop typecheck. Live F5 Save rule + F10 accept still pending operator.



## Billing Staff chrome: logout, dedupe stall, drop logo (2026-12-05) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-05); operator must restart Desktop and confirm strip + header  
**Environment** Billing Staff workspace (`POLIVO_BILLING_STAFF_WORKSPACE=1`)

### Symptom (observed)

- No logout on billing workspace (Sign out lived only in legacy sidebar branch).
- Top strip: `Polivo Test Stall A · Polivo Test Stall A`.
- Header: Owner + `Polivo Test Stall A · 2026-12-05` and compact Polivo BrandMark.

### Fix (code, 2026-12-05)

- `statusArea` when billing workspace mounted: StatusIndicator only (account actions moved to profile menu — see profile chrome below).
- `statusLabel` dedupes when staff display name equals stall name.
- BrandMark removed from workspace header; stall name not repeated in the date line.

### Operator retest

Superseded by profile chrome retest below.

### Verification so far

- connection-status-label + BillingStaffWorkspace tests; desktop typecheck. Live Electron chrome pending profile chrome retest.

## Billing Staff profile chrome (2026-12-05) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-05); operator must restart Desktop and confirm header + account menu  
**Environment** Billing Staff workspace (`POLIVO_BILLING_STAFF_WORKSPACE=1`)

### Symptom (observed)

Dashboard needed a profile icon account menu (stall, user/role, Switch staff, Sign out), main menu on the left, and working date in the middle. Switch staff / Sign out previously lived as always-visible top-strip buttons.

### Root cause

Post-logout chrome put account actions on the AppShell strip and stacked role + date above a full-width F-key row. No profile/account menu existed.

### Fix (code, 2026-12-05)

- Workspace header: left F10–F4 + Returns; center Working date; right Local/Cloud status + profile icon.
- Profile `DropdownMenu`: stall name, staff display name, role (Owner / Billing Staff), Switch staff, Sign out.
- Billing `statusArea` strip: connection StatusIndicator only (no duplicate account buttons).
- Cashier still does not mount this workspace; role labels are Owner / Billing Staff only.

### Operator retest (do this next)

1. Restart Desktop with `POLIVO_BILLING_STAFF_WORKSPACE=1`; sign in as owner or billing staff.
2. Header: F-keys left; Working date centered; profile icon right (no Polivo logo; stall not in the date line).
3. Top strip: connection label only — no Switch staff / Sign out buttons.
4. Click profile icon → stall name, staff name, role, Switch staff, Sign out; both actions work.

### Verification so far

- BillingStaffWorkspace + AppShell.hideSidebar + connection-status-label 11/11; desktop typecheck. Live Electron chrome still pending operator.

## Role-based desktop workspaces replace legacy shell + flag (2026-12-06) — fixed (awaiting operator retest)

**Status** Implemented in code (2026-12-06) per [ADR 0028](../decisions/0028-role-based-desktop-workspaces.md); operator Desktop retest pending  
**Environment** Desktop; no `POLIVO_BILLING_STAFF_WORKSPACE` variable (removed)

### Symptom (observed)

Owner instruction: the legacy (left-rail) workspace is not wanted. Owner must see the Billing workspace and the Cashier workspace (cashier functions later); Billing Staff sees Billing only; Cashier sees Cashier only. Host configuration and desktop sign-in must follow that model.

### Root cause

`App.tsx` mounted the new workspace only when `POLIVO_BILLING_STAFF_WORKSPACE=1` and role was owner/billing staff; everything else (flag off, cashier, unresolved role) fell back to one legacy page that also hosted setup, enrollment, sign-in, and StaffAdmin. No cashier workspace existed and the owner had no way to switch.

### Fix (code, 2026-12-06)

- `shell/resolve-desktop-screen.ts`: `setup` (not paired / not verified) → `sign_in` → role: owner → billing (or saved cashier preference), billing_staff → billing, cashier → cashier, null → `no_role`.
- New screens: `SetupScreen` (host setup, enrollment, verify host, retry), `SignInScreen` (staff code + secret, "Change host connection"), `NoRoleScreen` (Switch staff / Sign out).
- `CashierWorkspace` placeholder: shared header (Local/Cloud status, account menu) + "not available yet" empty state; no financial controls.
- Shared `AccountMenu`: stall, staff, role; owner-only **Staff** (opens `StaffAdminPanel` via `staff_admin` popup, owner-gated in `destinationMode`) and **Switch to Cashier/Billing workspace** (remembered per device).
- Legacy nine-view page, `buildNavigation`, `DESKTOP_VIEWS`, flag read, `isBillingStaffWorkspaceEnabled`, and the `billingStaffWorkspaceEnabled` contract field removed. `AppShell` always `hideSidebar`.
- No capability, stall-service, or schema change.

### Operator retest (do this next)

1. Restart Desktop **without** `POLIVO_BILLING_STAFF_WORKSPACE` set. Unpaired terminal → Setup screen (host setup + enrollment). Paired + verified → Sign-in screen.
2. Sign in as **owner** → Billing workspace, header role Owner. Account menu shows **Staff**, **Switch to Cashier workspace**, Switch staff, Sign out. Staff → StaffAdmin popup loads candidates. Switch to Cashier → Cashier placeholder; restart Desktop and sign in again → lands on Cashier (remembered); switch back to Billing.
3. Sign in as **billing staff** → Billing workspace, role Billing Staff; account menu has no Staff / Switch workspace entries.
4. Sign in as **cashier** → Cashier workspace placeholder only; no F-key menu; no Staff / Switch entries.
5. Staff whose membership is not in the access snapshot → "No stall role is assigned" screen with Switch staff / Sign out.
6. Sign-in screen → "Change host connection" → Setup screen with Verify host and "Continue to sign-in".

### Verification so far

- Desktop vitest 35 files / 136 tests (resolver, AccountMenu, CashierWorkspace, popup-controller `staff_admin`, existing workspace/settings/hideSidebar suites); contracts + domain vitest 57 / 333; desktop, contracts, domain typecheck; eslint on changed files. Live Electron click-through pending operator.

## Draft reference shows raw UUID (2026-12-06) — fixed (awaiting operator retest)

**Status** Implemented in code (2026-12-06) per [ADR 0029](../decisions/0029-draft-reference-numbering.md); operator must run migration 028 and retest  
**Environment** Billing Staff F10 Layout B, dashboard "Unpaid / drafts" card, recent lines

### Symptom (observed)

Owner: "draft id is too much lengthy; I need a custom unique id for drafts, same like bill number." The Draft reference header, finalize confirm summary, dashboard draft rows, and fallback popup context all showed the 36-character sale UUID.

### Root cause

A 43E buyer draft is a `sales` row with `status='draft'` and no human-readable number. The renderer used `saleId` as the reference (`BuyerBillPopup.tsx`), the dashboard query selected `s.id AS draft_reference`, and `phase-43e-draft-persistence-and-concurrency.md` recorded "Stable draft id = sale id". The 43E guide only gave `D-00001` as an example, and bill numbering must never be assumed, so the format needed an owner decision (taken 2026-12-06: `D-00001`, store-only after finalize).

### Fix (code, 2026-12-06)

- Migration `028_sale_draft_reference.sql`: `sales.draft_reference`, partial unique index per stall, new `draft_sequences` counter seeded at 1, backfill of open drafts in creation order.
- db-local `ensureDraftSequenceForStall` / `allocateNextDraftSequence`; `insertSaleDraft` stores the reference; dashboard draft rows use `COALESCE(draft_reference, id)`; recent lines expose `draftReference`.
- domain `formatDraftReference` (`D-` + 5-digit pad); contracts `draftReferenceSchema` on draft record / list / preview / recent line.
- stall-service `sale.draft.create` allocates inside the command transaction; update/abandon/finalize leave it untouched; no sync or recovery change.
- Renderer: Layout B header + confirm show `D-…` (fallback sale id for pre-028 drafts, "Unsaved draft" before first save); dashboard draft rows `KA D-00012`; recent lines `billNumber ?? draftReference ?? saleId`; popup context carries `draftReference` for immediate display.

### Operator retest (do this next)

1. Stop stall-service; run `db:migrate` on the stall DB (expect `028` applied); start stall-service and Desktop; sign in as owner or billing staff.
2. F10 → buyer → accept a line → Save → header **Draft reference** shows `D-0000N` (not a UUID). Esc → dashboard "Unpaid / drafts" row shows `KA D-0000N`.
3. Reopen that row → same `D-0000N`. Create a second draft → `D-0000N+1`. Abandon it → next draft skips to `N+2` (no reuse).
4. Finalize a draft → confirm summary shows the `D-` reference; posted view shows **Bill No** `T-…` only (no draft reference line).
5. Any draft saved before migration 028 that was still open shows a backfilled `D-` value; finalized or cancelled legacy rows are unaffected.

### Verification so far

- db-local vitest (runner backfill test, repositories draft sequence + unique index, sales) 17/17; domain bill-numbers 4/4; contracts 30 files / 171 tests; integration `sales-billing` + `billing-staff-dashboard` 6/6 (D-00001 on create, idempotent replay, no reuse after abandon, preserved on finalized row, dashboard `D-` + legacy fallback); desktop buyer-bill-draft / buyer-bill-finalize / BillingStaffWorkspace / popup-controller 30/30; contracts, domain, db-local build; stall-service + desktop typecheck. Live Electron click-through pending operator. 

## F10 Party not found keyboard flow (2026-12-08) — fixed (awaiting operator retest)

**Status** Implemented in code (2026-12-08); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B buyer short code

### Symptom (observed)

Unknown buyer short code should open a **Party not found** popup with Name autofocused; Enter should save a permanent buyer even with a blank name (short code only; details later via F6); Esc should cancel without saving and move focus to Farmer short code.

### Root cause

Phase 43C `PartyIdentitySelector` opened an inline panel (no autofocus), required a non-blank name for permanent create, and mapped Esc to temporary create (broken for undotted codes and blocked on F10 drafts). Farmer stayed disabled without a buyer, and `focusTarget("farmer")` never focused the farmer input. Two selectors also raced over a single Escape handler/layer slot.

### Fix (code, 2026-12-08)

- F10 buyer selector uses `registrationMode="popup"`: Dialog titled Party not found, Name autofocused; blank Name saves with `displayName = short code` (no contract/DB change); Esc cancels with no create and calls `onCancelRegistration` → focus Farmer.
- Farmer short-code input is focusable without a selected buyer; draft/line guards still require a permanent buyer. Explicit trailing-dot temporary path unchanged; F6/F7/F9 keep inline/Esc-temporary.
- Party layer Escape/layer registration is owner-scoped so a sibling selector cannot steal or clear the active registration handler.

### Operator retest (do this next)

1. Restart Desktop; F10 → type an unused buyer short code → Enter → Party not found popup with Name focused.
2. Enter with blank Name → buyer saved (name equals short code); focus moves to Farmer. Edit name later in F6 if needed.
3. Repeat with another unused code → Esc → no buyer created; focus on Farmer short code; draft still cannot save without a buyer.
4. Confirm F6/F7/F9 unknown-code flow still uses the inline panel / Esc temporary behavior.

### Verification so far

- PartyIdentitySelector unit tests (suggestions, inline Save, inline Esc temporary, popup blank-name Save, popup Esc cancel, sibling Escape ownership). Live Electron click-through pending operator.

## F10 Party not found white screen — Maximum update depth (2026-12-08) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-08); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B; unknown buyer short code → Party not found

### Symptom (observed)

Open Buyer Bill, type an unknown buyer short code, Enter → white screen. Console: `Maximum update depth exceeded` (Radix `compose-refs` / `setRef` during mutation).

### Root cause

`identityClient()` in BuyerBillPopup (and FarmerBillPopup) allocated a new bound adapter object every render. Opening Party not found called `layers.setLayer("inline")`, which updated workspace popup state and re-rendered the bill. The new `client` identity retriggered the selector layer effect (cleanup `setLayer(null)` + re-register), looping until React aborted. Esc→Farmer also failed on a second cancel because `setFocusTarget("farmer")` was a no-op when already `"farmer"`.

### Fix (code, 2026-12-08)

- Return the stable preload bridge from `identityClient` (F10 + F9).
- Selector layer effect no longer depends on `client` identity (reads via ref); suggest cleanup invalidates in-flight requests.
- Esc cancel imperatively focuses Farmer after Radix dialog close (deferred `focus()`).

### Operator retest (do this next)

1. Restart Desktop; F10 → unused buyer code → Enter → Party not found (no white screen); Name focused.
2. Esc → Farmer short code focused; repeat with another unused code → Esc → Farmer focused again.
3. Blank-name Enter still saves permanent buyer with displayName = short code.

### Verification so far

- BillingStaffWorkspace F10 stability regression (Party not found + repeated Esc focus, render cap); PartyIdentitySelector suite; desktop typecheck. Live Electron confirmation pending operator.


## F10 Farmer Party not found like buyer (2026-12-08) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-08); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B farmer short code

### Symptom (observed)

Buyer Party not found popup worked on F10. Farmer unknown short code still used the old inline panel; operator wanted the same popup behavior as buyer.

### Root cause

Only the buyer `PartyIdentitySelector` was wired with `registrationMode="popup"`. Farmer kept Phase 43C inline registration. `commitFarmer` set `focusTarget("vegetable")` but the focus effect never focused Vegetable.

### Fix (code, 2026-12-08)

- F10 farmer selector uses `registrationMode="popup"` (Name autofocus, blank name → short code as displayName, Esc cancels with no create).
- Esc cancel focuses Vegetable via `vegetableInputRef` (deferred past Radix close).
- Focus effect handles `vegetable` so successful farmer commit also lands on Vegetable.

### Operator retest (do this next)

1. Restart Desktop; F10 → known or new buyer → Farmer short code unknown → Enter → Party not found popup with Name focused (same as buyer).
2. Esc → no farmer created; Vegetable focused.
3. Unknown farmer + blank Name Enter → farmer saved with displayName = short code; focus moves to Vegetable.

### Verification so far

- BillingStaffWorkspace F10 farmer Party not found regression (dialog, Esc→Vegetable, blank-name create) + prior buyer Esc suite; desktop typecheck. Live Electron confirmation pending operator.


## F10 packaging rules follow vegetable × package type (2026-12-08) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-08); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B + F5 Catalog packaging rules

### Symptom (observed)

Owner: rules should change according to packaging type (Deduction/package · Rent/package · Rule); package choice should follow each vegetable so vegetable and rule align; especially the rule must change with packaging type.

### Root cause

F10 listed **all** active package types, not only packages with an active `vegetable_package_rules` row for the selected vegetable. Typed rent was not cleared when vegetable/package changed, so a previous package’s override could stick. Package-rule list responses had no generation guard, so a slow prior vegetable fetch could overwrite the current vegetable’s rules. Configured deduction/rent were not shown as readable values when the package changed. F5 Rule column only showed the Save button, not Missing vs Saved.

### Fix (code, 2026-12-08)

- F10 package picker offers only active package types that have an **active** rule for the selected vegetable; empty state points at F5 Save rule.
- Changing vegetable or package clears rent override / rent-confirm; configured **Deduction/package** and **Rent/package** display from the active rule and update immediately with package selection.
- Package-rule fetch clears prior rules, tracks the vegetable id the rules belong to, and ignores stale list responses.
- F5 Rule column shows **Missing** or **Saved rev N** beside Save (no schema / no auto-seeded defaults; Decision 02 unchanged).

### Operator retest (do this next)

1. Restart Desktop. F5 → select a vegetable → save two package rows with **different** deduction/rent → Rule shows Saved rev N.
2. F10 → select that vegetable → package list shows only those saved packages (not every active package type).
3. Switch package → Deduction/package and Rent/package labels change; blank rent uses the new package’s configured rent (old typed rent does not stick).
4. Select another vegetable that has different values for the same package type → no cross-vegetable leak; vegetable with no rules shows the F5 empty hint.

### Verification so far

- buyer-bill-draft 9/9 (filter helpers + empty-veg message); desktop typecheck; eslint/prettier on touched files. Live Electron confirmation pending operator.

## F5 vegetable tab packaging drafts leak + visibility (2026-12-08) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-08); operator Desktop retest pending  
**Environment** Billing Staff F5 Vegetables packaging rules + F10 Layout B

### Symptom (observed)

Owner: cannot see packaging rules change on the vegetable tab; vegetable → packaging type → rule should map clearly; buyer billing should pick vegetable then only packages that have a rule for that vegetable.

### Root cause

F5 merged `ruleDrafts` across vegetables (`{ ...current, ...drafts }`), so switching vegetable A → B kept A’s deduction/rent values on packages that were Missing for B. The Rule status text could say Missing while the fields still showed A’s numbers. Configured count / Saved-first ordering were absent. F10 already filtered packages by active rules but did not show a packages-with-rules hint until the combobox was opened.

### Fix (code, 2026-12-08)

- F5: clear and **replace** rule drafts on vegetable select/reload (no merge); clear preview and selected package row.
- F5: show `Configured: N / M packages`; sort Saved rules before Missing rows.
- F10: after vegetable rules load, show `Packages with rules: bg1, bx1` (or the empty→F5 message). Existing package filter + Deduction/Rent labels unchanged.
- Helpers in `vegetable-package-rule-ui.ts` (build drafts, sort, count, hint label). Decision 02 unchanged (no auto-seed, no rent posting).

### Operator retest (do this next)

1. Restart Desktop. F5 → veg A → Save rule on bg1 with distinct deduction/rent → Configured count increases; row shows Saved.
2. Switch to veg B (no bg1 rule) → bg1 shows blank Missing (not veg A’s numbers); Configured count updates; Saved rows (if any) appear first.
3. F10 → select veg A → see `Packages with rules: …`; package picker only those codes; switch package → Deduction/Rent labels change.

### Verification so far

- vegetable-package-rule-ui 4/4 + buyer-bill-draft 9/9; desktop typecheck; eslint/prettier on touched files. Live Electron confirmation pending operator.

## F5 dual-side rules + F10 no rent override (2026-12-08) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-08); operator Desktop retest pending  
**Environment** Billing Staff F5 Vegetables/Packaging + F10 Layout B

### Symptom (observed)

Owner: F5 Packaging should create packages and add/edit/remove rules; Vegetables should assign packaging per vegetable; F10 should map package+rule from vegetable code and must not enter Packaging rent on the bill.

### Root cause

Rules UI lived only under F5 Vegetables; Packaging was master CRUD only; Remove rule was never wired (status API unused). F10 still had a Packaging rent override input and always required a manual package pick even when only one active rule existed. Decision 02 proposed no line-level override.

### Fix (code, 2026-12-08)

- F5 Vegetables: assign packaging matrix unchanged + **Remove** (deactivate via rule status); Saved = active only; re-save reactivates inactive rows.
- F5 Packaging: edit package → vegetable×rule matrix (Save/Remove) via new `GET /package-types/:id/vegetable-rules` + `listByPackageType` bridge; package master CRUD unchanged.
- F10: removed Packaging rent input/confirm; preview always uses F5 rule rent; qty Enter accepts; auto-select package when exactly one active rule; picker kept for 2+. Decision 02 posting unchanged (rent preview-only).

### Operator retest (do this next)

1. Restart Desktop. F5 Packaging → New package → edit → Save rule on a vegetable → Configured count updates; Remove → Missing.
2. F5 Vegetables → same vegetable shows Saved for that package; Remove there clears F10 eligibility.
3. F10 → vegetable with one rule → package auto-fills; Deduction/Rent labels show; no Packaging rent field; qty Enter accepts.
4. F10 → vegetable with two rules → pick package; rent still from rule only.

### Verification so far

- db-local package-rules 2/2; vegetable-package-rule-ui 6/6 + buyer-bill-draft 8/8 + buyer-bill-keyboard 3/3; desktop typecheck; eslint/prettier on touched files. Live Electron confirmation pending operator.

## Stall-service missing listPackageTypeVegetableRules export (2026-12-08) — fixed

**Status** Fixed (2026-12-08)  
**Environment** `pnpm dev:service` after F5 dual-side packaging rules

### Symptom (observed)

`pnpm dev:service` crashed at `catalog-rule-routes.ts:14` with  
`SyntaxError: The requested module '@polivo/db-local' does not provide an export named 'listPackageTypeVegetableRules'`.

### Root cause

Source already exported `listPackageTypeVegetableRules`, but `@polivo/db-local` resolves only through stale `dist/`. Stall-service `tsx` loaded the old build.

### Fix (2026-12-08)

- Rebuilt `@polivo/db-local` so dist exports the symbol.
- Confirmed stall-service boots past the import and listens on HTTPS `127.0.0.1:3040`.
- Hardened `apps/stall-service` `dev` script to run `pnpm --filter @polivo/db-local build` before `tsx watch`.

### Operator note

Restart `pnpm dev:service` (and Desktop) if a previous crash left the terminal stopped. F5/F10 packaging operator retest from the dual-side rules section above remains pending.

## F5 Vegetables & Packaging UX split (2026-12-08) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-08); operator Desktop retest pending  
**Environment** Billing Staff F5 Vegetables / Packaging catalog popup

### Symptom (observed)

Owner: Packaging and Vegetables both showed the same full Missing/Saved matrix + preview, so workflows felt conflicting. Wanted package-first (add packaging + add vegetable rules) vs vegetable-first (add vegetable + select package types) without duplicate editors.

### Root cause

Dual-side rule panels listed every peer as Missing/Saved with identical chrome; footer said generic New; preview appeared on both sides.

### Fix (code, 2026-12-08)

- Vegetables edit: **Packages for this vegetable** — configured rows only + **Add package type** select; preview only when a saved rule row is selected.
- Packaging edit: **Vegetables for this package** — configured rows only + **Add vegetable** select; no preview block; note that rules are the same veg×package edge.
- Footer: **New vegetable** / **New package type**; stopPropagation on rule inputs/actions. Helpers `configuredPeers` / `peersWithoutActiveRule`. APIs unchanged.

### Operator retest (do this next)

1. Restart Desktop. F5 Vegetables → edit veg → Add package type → Save rule → only that package in the table; Configured count updates.
2. Switch to Packaging → same package → vegetable appears Saved; Add vegetable for another veg.
3. Remove on either side → other category / F10 eligibility updates. Preview only on Vegetables after selecting a Saved row.

### Verification so far

- vegetable-package-rule-ui 7/7; desktop typecheck; eslint/prettier on touched files. Live Electron confirmation pending operator.


## F10 focus farmer input after Add line (2026-12-08) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-08); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B line entry

### Symptom (observed)

After Enter on Package qty / Add line, focus did not return to the farmer short-code input. Keyboard stayed on qty (or nowhere useful).

### Root cause

`acceptLine` called `setFocusTarget("farmer")` but `clearLineEntry(true)` kept the committed farmer **chip**, so `PartyIdentitySelector` (and `farmerInputRef`) were unmounted. Phase 43E §25 expects the previous farmer **code in an editable input**, selected, with focus moved there.

### Fix (code, 2026-12-08)

- After successful accept (and draft reopen with lines): clear farmer chip, remount farmer selector with `initialQuery` = previous short code, focus + `select()`.
- Mid-line chip after `commitFarmer` unchanged. Buyer chip unchanged.

### Operator retest (do this next)

1. Restart Desktop; F10 → complete a line → Enter on Package qty.
2. Expect farmer short-code input focused with previous code selected (no Farmer chip); Enter reuses farmer → Vegetable; typing replaces farmer.

### Verification so far

- PartyIdentitySelector initialQuery + BillingStaffWorkspace post-accept farmer focus; desktop typecheck. Live Electron confirmation pending operator.

## F10 vegetable + recall — remove button (2026-12-08) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-08); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B vegetable entry

### Symptom (observed)

Owner: remove "Recall vegetable (+)" button; typing `+` in the vegetable input should recall the previous vegetable.

### Root cause

Phase 43E §26 already specifies `+` in Vegetable; recall lived only on a ghost button. `ReferenceCombobox` had no parent key hook, so `+` typed into the query.

### Fix (code, 2026-12-08)

- `ReferenceCombobox` optional `onKeyDown` (honors `defaultPrevented`).
- Vegetable field: `+` / `=` → `handlePlusInVegetable`; empty recall shows non-error info.
- Removed "Recall vegetable (+)" button.

### Operator retest (do this next)

1. Restart Desktop; F10 → accept one line → farmer reuse → Vegetable focused.
2. Press `+` → previous vegetable (and package) restore; Gross focused. No Recall button.
3. Before any accepted line, `+` in Vegetable → "No previous vegetable to recall."

### Verification so far

- ReferenceCombobox onKeyDown + BillingStaffWorkspace vegetable + recall; desktop typecheck. Live Electron pending operator.

## F10 Price / kg recall parity (2026-12-08) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-08); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Price / kg

### Symptom (observed)

Owner: Price / kg recall should work like vegetable (`+` with clear feedback).

### Root cause

Price already filled from session recall on `+`, but empty `+` was silent and no previous-price hint was shown (43E §27 wants a displayed suggestion that `+` accepts).

### Fix (code, 2026-12-08)

- Empty price `+` → "No previous price to recall."
- Successful `+` fills price and focuses Package qty; no auto-fill on vegetable select.
- Owner follow-up: do **not** show `Previous: … — press +` under the Price input (hint removed).

### Operator retest (do this next)

1. Restart Desktop; F10 → before any line, Price `+` → info only; no Previous text under the field.
2. Accept a line with price 100 → next line Price `+` fills `100.00` and focuses qty.

### Verification so far

- BillingStaffWorkspace price fill/empty (no under-field hint); desktop typecheck. Live Electron pending operator.

## One open buyer bill per working date (2026-12-08) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-08); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B, working date 2026-12-08

### Symptom (owner)

One working buyer bill per buyer on a working date. Example: bill for `ks` with 2 lines, Shift back to buyer select, bill for `hh` with 1 line, Shift and select `ks` again. `ks` must reopen the same bill with the 2 lines, not start a new empty bill.

### Root cause

No Shift action. Change was disabled once a line existed, and selecting a buyer only stored the party in memory. Draft create did not look for an open draft for that buyer and business date, so F10 New bill always started another draft.

### Fix (code, 2026-12-08)

- Shift on the buyer chip saves accepted lines, leaves that draft in the database, and returns to buyer select. It does not move those lines onto another buyer. A half-typed line is dropped. No draft is created when there are no accepted lines.
- Selecting a buyer loads the open draft for that buyer and the popup working date (prefer the latest draft that already has lines). Otherwise the bill stays blank until the first accepted line.
- `GET /sales/drafts` accepts optional `businessDate`.
- Draft create conflicts when an open draft already exists for that buyer and date, and does not insert. Draft update conflicts only when the buyer or date would land on a different open draft. A create conflict in the popup loads that draft and does not write the new lines over it.

### Assumption

This rule is for **open drafts**. A Finished (posted) bill is not reopened by Shift, and a new draft can still be started for that buyer on the same date. Lines are not merged across drafts. A posted bill is not overwritten.

### Operator retest (do this next)

1. Restart Desktop. F10 → select `ks` → add 2 lines → Shift. Buyer short-code input is back. `ks` still has an open draft with those 2 lines.
2. Select `hh` → add 1 line. That draft is `hh` only.
3. Shift → type `ks` → select `ks`. The same `ks` bill opens with the 2 lines. No second `ks` draft for this working date.
4. Finish is unchanged: a posted bill is not reopened by this Shift path.

### Verification so far

- db-local sales repository 3/3 (list by date + findOpenSaleDraftId ignores finalized).
- Desktop buyer-bill-draft + BuyerBillPopup Shift/reopen/conflict + BillingStaffWorkspace 24/24.
- stall-service sales-billing integration 5/5 (second create conflicts, retarget conflicts, same-draft update stays, date filter).
- Desktop and stall-service typecheck. ESLint and Prettier on touched files.
- Live Electron confirmation pending operator.

## Amount received today, before print (2026-12-08) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-08); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B, Confirm Finish and Confirm Finish + Print

### Symptom (owner)

No field to enter Amount received today on the buyer bill before the bill prints. Confirm showed Received now stuck at Rs.0.

### Root cause

The confirm screen rendered Received now as text from `receivedNowMinor: 0`. The amount box existed only after the bill was posted, on Receive payment. Finish did not post a receipt.

### Fix (code, 2026-12-08)

- Confirm replaces that frozen figure with **Amount received today**. Outstanding after finalization is the ADR bill total minus the typed amount.
- Blank or 0 finishes the bill unpaid. Finish + Print still prints. No payment call.
- A positive amount must be at most the ADR bill total. Partial amounts are allowed. More than the bill total is rejected on this screen.
- When the amount is greater than 0: finalize with the existing sale command, post a cash receipt allocated only to the new bill (business date is the bill date), then open the posted bill and print for Finish + Print.
- If the receipt fails, the bill stays posted, print does not run, and the error stays on the posted bill so Receive payment can be used.
- If `payments.receive_trader` is missing, the field is visible and disabled with the existing missing-capability message. Finish and print still work at Rs.0. This change does not grant the capability.
- The printed buyer bill still shows the bill total only.

### Operator retest (do this next)

1. Restart Desktop. Open a buyer bill with lines and choose Finish + Print.
2. Leave Amount received today blank or 0 and confirm. The bill posts unpaid and prints. The paper still shows the bill total only.
3. On another bill, enter a partial cash amount at or under the bill total and confirm. The bill posts, a cash receipt is recorded against that bill, then it prints.
4. An amount above the bill total cannot be confirmed. Extra money still goes through Receive payment after the bill exists.

### Verification so far

- `resolveAmountReceivedToday`: blank and 0 stay unpaid; a partial amount reduces outstanding; an amount above the bill total is rejected.
- Confirm screen renders the input. Finish + Print with 0 does not call payments. A valid amount finalizes, posts cash for this bill, then prints. Without `payments.receive_trader` the field is disabled and finish still prints at Rs.0.
- Desktop buyer-bill-finalize + amount-received confirm 17/17. Desktop typecheck. ESLint and Prettier on touched files.
- Live Electron confirmation pending operator. 

## Temporary parties on buyer drafts (2026-12-08) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-08); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B

### Symptom (owner)

Entering a dotted temporary code such as `fg.` (no party popup) showed Draft error: “Temporary parties cannot be linked to buyer drafts yet…”.

### Root cause

43E deliberately gated temporary draft linkage in the UI (`TEMPORARY_DRAFT_BLOCKED_MESSAGE`) and in stall-service draft create/update (`rejectTemporaryForFinancialWrite` via `validateDraftReferences`). Temporary identity create already worked; the draft could not hold the temporary ID.

### Fix (code, 2026-12-08)

- Draft create/update allows active temporary buyers and farmers; finalize and other financial writes still reject with `TEMPORARY_PARTY`.
- F10 commit/save/accept no longer block temporary parties; farmer classification is preserved on accept, reload, and line edit.
- Finish still blocks when the buyer or any accepted-line farmer is temporary; the draft stays editable.

### Operator retest (do this next)

1. Restart Desktop. F10 → enter buyer `fg.` (no Party not found popup) → add a line → draft saves.
2. Shift and reopen `fg.` → same draft lines return.
3. Finish remains blocked with the temporary finalize message; no `T-` bill or receipt.
4. Undotted unknown `fg` still opens the registration popup (permanent path unchanged).

### Verification so far

- stall-service party-identity integration 3/3 (temporary draft create 201; finalize still `TEMPORARY_PARTY`).
- Desktop buyer-bill-draft + buyer-bill-finalize 25/25 (temporary line detection + finalize blocked).
- Desktop and stall-service typecheck.
- Live Electron confirmation pending operator. 


## Auto working farmer bill visibility + `GET /farmer-bills/:id` path fix (2026-12-09) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-09); operator Desktop retest pending  
**Environment** Billing Staff Dashboard (`Farmers → Unpaid / unissued`) + F9 Farmer Bill + stall-service

### Symptom (owner)

When creating a buyer bill, no farmer bill appeared automatically and the operator could not see any farmer bill created according to the buyer bill.

### Root cause

1. Buyer bill creation/finalization intentionally does not auto-issue `F-` `farmer_bills` rows (Phase 24 / ADR 0016: one farmer bill aggregates multiple buyer bills and early `F-` issuance blocks buyer-bill correction).
2. Dashboard `loadFarmerOpen` listed one bare row per finalized `sale_line` with `billNumber: null` and `draftReference: null` (showing only duplicate farmer short-code chips), and ignored open buyer drafts (`status = 'draft'`).
3. `GET /farmer-bills/:id` passed literal `path: "/farmer-bills/:id"` to `authorizeAnyBillRead` instead of the concrete `/farmer-bills/${billId}`, breaking Ed25519 path-binding when opening an issued farmer bill by ID.
4. Opening F9 from the dashboard did not pass the row's `businessDate` and left unbilled lines unticked.

### Fix (code, 2026-12-09)

- Fixed `GET /farmer-bills/:id` in `apps/stall-service/src/http/farmer-billing-routes.ts` to authorize with concrete path `/farmer-bills/${billId}`.
- Grouped `loadFarmerOpen` in `packages/db-local/src/repositories/billing-staff-dashboard.ts` into one working row per `(farmer, business_date)` (`Unissued · N lines` for finalized unbilled lines; `Pending · D-…` for farmers who only have open buyer drafts on that date).
- Added read-only `pendingDraftLines` to `GET /farmer-sales` (`@polivo/contracts`, `@polivo/db-local`, `farmer-billing-routes.ts`); `items` and `summary` remain finalized-only so draft lines cannot be issued.
- Updated `BillingStaffWorkspace.tsx` (`OpenButton` passes row `businessDate` into `openDestination`) and `FarmerBillPopup.tsx` (auto-selects all unbilled finalized lines on load; displays a read-only "Pending from open buyer drafts" panel when open buyer drafts exist).

### Operator retest (do this next)

1. Restart stall-service (`pnpm dev:service`) and Desktop.
2. F10 → create a buyer draft (`D-…`) with lines for farmer `FA` (do not Finish yet). Dashboard **Farmers → Unpaid / unissued** shows one `FA` row with `Pending · D-…`. Clicking it opens F9 with the read-only pending draft line and **Issue Bill** disabled.
3. Finish the buyer bill (`T-…`). Dashboard **Farmers → Unpaid / unissued** updates to one `FA` row with `Unissued · N lines` (even with multiple lines/buyer bills for `FA` on that date).
4. Click that `FA` row → F9 opens with all unbilled lines pre-selected and **Issue Bill** enabled → confirm to issue `F-111111`.
5. Click the issued `F-111111` row from the dashboard → opens cleanly without a device-proof error.

### Verification so far

- Built `@polivo/contracts` and `@polivo/db-local`.
- Integration tests: `stall-service.farmer-billing.test.ts` + `stall-service.billing-staff-dashboard.test.ts` 6/6 (concrete path-binding on `GET /farmer-bills/:id`, `pendingDraftLines`, grouped `farmerOpen`).
- Desktop Vitest: `farmer-bill-popup.test.tsx` + `farmer-bill-issue.test.ts` + `BillingStaffWorkspace.test.tsx` 25/25.
- Typecheck passed for `@polivo/contracts`, `@polivo/db-local`, `@polivo/stall-service`, `@polivo/desktop`; ESLint clean on touched files.
- Live Electron confirmation pending operator.

## Farmer bill `unrecognized_keys: pendingDraftLines` (2026-12-09) — fixed (restart Desktop)

**Status** Fixed (2026-12-09); restart `pnpm dev:desktop` required  
**Environment** Running Electron Desktop (HMR only) talking to restarted `pnpm dev:service`

### Symptom (owner)

Opening a farmer bill showed:  
`Farmer bill error: [ { "code": "unrecognized_keys", "keys": [ "pendingDraftLines" ], "path": [], "message": "Unrecognized key: \"pendingDraftLines\"" } ]`

### Root cause

`packages/contracts/dist/farmer-billing.js` already included `pendingDraftLines`, and `tsx watch` restarted `pnpm dev:service` so `GET /farmer-sales` began returning it. However, `pnpm dev:desktop` (`electron-vite dev`) only hot-reloaded the React renderer; Electron's **main process** (`apps/desktop/src/main/farmer-billing.ts`) stayed running with the **old** `@polivo/contracts` `z.strictObject` schema cached in Node.js memory.

### Fix (code, 2026-12-09)

- Hardened `apps/desktop/package.json` and `apps/stall-service/package.json` `"dev"` scripts to build `@polivo/contracts` on startup.
- Updated `apps/desktop/src/main/farmer-billing.ts` to use `safeParse` and return a readable `CONTRACT_MISMATCH` message instructing a Desktop/service restart instead of dumping raw Zod JSON.
- Added `listFarmerSalesResponseSchema` coverage in `packages/contracts/src/farmer-billing.test.ts`.

### Operator step

1. Stop and restart `pnpm dev:desktop` (Ctrl+C, then `pnpm dev:desktop`) so Electron's main process loads the rebuilt `@polivo/contracts/dist`.
2. Re-open F9 Farmer Bill (or click the farmer row in **Farmers → Unpaid / unissued**) and confirm the error is gone.

## 36. Issue Farmer Bill directly from open buyer drafts (2026-12-09)

**Status** Fixed (2026-12-09); restart `pnpm dev:service` and `pnpm dev:desktop` if running  
**Owner report**

> Pending from open buyer drafts (1)  
> Read-only — finish the buyer bill to include in F- issuance  
> D-00011 · jk — jk · TV19 — Test Carrot 21  
> 30.00 kg gross · 1 bags · 200.00/kg · 2026-12-09  
> dont not show like this show in table because some times user have to finalize the farmer bill before complete buyer bill

### Root cause

Open buyer-draft lines (`status = 'draft'`) were previously excluded from `GET /farmer-sales` `items` and shown in a read-only box below the F9 table, blocking early `F-` issuance before the buyer bill finished.

### Fix (code, 2026-12-09)

- **Contracts & DB (`@polivo/contracts`, `@polivo/db-local`):** Added `sourceStatus` (`"finalized" | "draft"`) and `draftReference` to `farmerSaleLineRowSchema` / `farmerBillPreviewLineSchema`, added `loadDraftFarmerSaleLinesByIds`, `listLockedFarmerBilledSaleLines`, and `snapshotFarmerBilledDraftLine`, and updated `replaceSaleDraftWithExpectedRevision` so locked farmer-billed draft lines are preserved during draft edits without FK crashes.
- **Stall service (`farmer-bill-commands.ts`, `farmer-billing-routes.ts`, `sale-commands.ts`):**
  - `GET /farmer-sales` now computes active-policy net weight, sale amount, commission, and farmer net for unbilled buyer-draft lines and returns them directly in `items` and `summary` (with `pendingDraftLines: []`).
  - `POST /farmer-bills/preview` and `POST /farmer-bills/issue` allow issuing official `F-` bills directly from open buyer draft lines, snapshotting calculated values onto `sale_lines` and posting the farmer's ledger entitlement **once**.
  - Buyer draft edits reject removing or modifying any locked farmer-billed line with `409 Conflict` naming the `F-` bill number, while allowing new unlocked lines to be added; abandoning a draft with locked lines returns `409 Conflict`.
  - Finalizing the buyer bill (`T-`) reuses locked line snapshots, posts the full buyer receivable, and skips re-posting farmer ledger entries for already-posted lines so farmer ledgers are never double-posted.
- **Payments & Dashboard (`payments.ts`, `billing-staff-dashboard.ts`):** Enabled immediate farmer payout eligibility for lines included on an early-issued `F-` bill even while the buyer bill is still a draft, and unified `loadFarmerOpen` into one `unissued_entitlement` row per `(farmer, business_date)`.
- **Desktop UI (`FarmerBillPopup.tsx`, `farmer-bill-issue.ts`):** Removed the separate read-only pending drafts box; draft lines render directly in the main F9 table with `D-… (Draft)` in the **Original buyer bill** column, auto-selected and ready for **Issue Bill**.

### Verification

- Rebuilt `@polivo/contracts` and `@polivo/db-local`.
- Typecheck passed across `@polivo/contracts`, `@polivo/db-local`, `@polivo/stall-service`, and `@polivo/desktop`.
- Vitest passed: `stall-service.farmer-billing.test.ts`, `stall-service.billing-staff-dashboard.test.ts`, `stall-service.sales-drafts.test.ts`, `farmer-billing.test.ts`, and `farmer-bill-popup.test.tsx` (22/22 passed).
- ESLint & Prettier clean on all modified files.

## 37. F10 blank Buyer Bill close shows “Select a buyer before saving.” (2026-12-09) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-09); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Buyer Bill popup

### Symptom (owner)

Pressing `F10` to open Buyer Bill and pressing `F10` again without typing anything did not close the popup and instead showed:
`Draft error — Select a buyer before saving.`

### Root cause

`BuyerBillPopup.saveAndClose()` unconditionally called `saveDraft()`, which requires `buyer !== null` and sets `Draft error: Select a buyer before saving.` even when the popup is blank/unchanged. The same unconditional save also fired redundant `PUT /sales/drafts/:id` updates on unchanged reopened drafts, created empty 0-line drafts when a buyer was selected with no lines, and omitted `busy`/`loading` from the `onRegisterSaveClose` effect dependency array.

### Fix (code, 2026-12-09)

- Added pure `resolveBuyerBillCloseAction` in `apps/desktop/src/renderer/src/billing-staff/buyer-bill-draft.ts`:
  - Returns `"noop"` while `busy || loading`.
  - Returns `"close_directly"` when `!dirty && !entryDirty` (fresh blank popup or unchanged reopened draft) or when `saleId === null && lineCount === 0 && !entryDirty` (buyer picked with zero accepted lines — avoids creating an empty 0-line draft).
  - Returns `"save_and_close"` when `entryDirty` (preserves unsaved line input with the existing validation message) or when dirty draft changes need durable saving.
- Updated `BuyerBillPopup.tsx`: `saveAndClose()` uses `resolveBuyerBillCloseAction`, closes directly without error or API call on `"close_directly"`, includes `busy` and `loading` in `onRegisterSaveClose` dependencies, keeps the explicit **Save draft** button calling `saveDraft()` directly, and keeps **Back / F10 save & close** enabled when `"close_directly"` applies.

### Operator retest (do this next)

1. Press `F10` to open Buyer Bill, then press `F10` again without typing anything → popup closes immediately with no error.
2. Press `F10`, click **Save draft** without selecting a buyer → still shows `Select a buyer before saving.`.
3. Press `F10`, type into an in-progress line (e.g. Gross kg), press `F10` → stays open with `Finish or clear the in-progress line before saving the draft.`.
4. Open an existing draft from the dashboard, make no edits, press `F10` → closes cleanly without saving.

### Verification so far

- Vitest: `buyer-bill-draft.test.ts`, `BillingStaffWorkspace.test.tsx`, `buyer-bill-shift.test.tsx`, `buyer-bill-amount-received.test.tsx`, `popup-controller.test.ts` — 5 files, 41/41 passed.
- `@polivo/desktop` typecheck, ESLint, and Prettier check all passed.
- Live Electron confirmation pending operator.

## 38. F10 multi-package vegetable gets stuck on Vegetable input (2026-12-09) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-09); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B line entry

### Symptom (owner)

When typing/selecting a vegetable with 1 package type, the package auto-mapped and focus moved directly to **Gross kg**. When selecting a vegetable with 2+ package types, focus stayed stuck on the **Vegetable** input and pressing Enter did not advance to **Package** or **Gross kg**.

### Root cause

`BuyerBillPopup.tsx` included `"package"` in `FocusTarget` and called `setFocusTarget("package")` on vegetable change, but had no `packageInputRef`, did not pass `inputRef` to the Package `ReferenceCombobox`, and had no `focusTarget === "package"` branch in the focus `useEffect`. Single-package vegetables only appeared to work because the auto-map effect later called `setFocusTarget("gross")`.

### Fix (code, 2026-12-09)

- Added `packageInputRef` in `apps/desktop/src/renderer/src/billing-staff/BuyerBillPopup.tsx`, passed `inputRef={packageInputRef}` to the Package `ReferenceCombobox`, and added the `focusTarget === "package"` branch to the focus `useEffect`.
- Removed the premature `setFocusTarget("package")` from Vegetable `onChange` so 1-package vegetables do not flash the Package dropdown before rules load.
- Updated the `rulesReadyForVegetable` effect: when `activeRules.length > 1`, sets `focusTarget("package")` and imperatively focuses `packageInputRef` so the Package combobox opens with the eligible packages ready for immediate keyboard selection; when `activeRules.length === 1`, auto-maps the package and focuses `grossRef`.
- Updated Package `ReferenceCombobox` `onChange` to imperatively focus `grossRef` alongside `setFocusTarget("gross")` so selecting a package always advances to **Gross kg**.

### Operator retest (do this next)

1. Open F10 Buyer Bill, select a buyer and farmer, then type/select a vegetable with **2+ active package types**.
2. Expect focus to move immediately to **Package** with the eligible packages listed; press `ArrowDown` / `Enter` (or type package code + `Enter`) → focus moves to **Gross kg**.
3. Select a vegetable with **1 active package type** → package auto-maps and focus moves directly to **Gross kg** without flashing Package.

### Verification so far

- Vitest: `BillingStaffWorkspace.test.tsx`, `buyer-bill-draft.test.ts`, `buyer-bill-keyboard.test.ts`, `vegetable-package-rule-ui.test.ts` — 4 files, 38/38 passed.
- `@polivo/desktop` typecheck, ESLint, and Prettier check all passed.
- Live Electron confirmation pending operator.

## 39. Buyer bill bill-level “Man rent” deduction (2026-12-09) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-09); restart `pnpm dev:service` and `pnpm dev:desktop` (and run local DB migration if needed)  
**Environment** Billing Staff F10 Layout B Buyer Bill draft, Confirm Finish, Posted Bill, Print

### Requirement (owner-confirmed 2026-12-09)

Add a bill-level **Man rent** input on the Buyer Bill draft that decreases the Buyer Bill total / buyer receivable only; Farmer entitlement and Stall commission remain unchanged (stall bears the deduction).

### Implementation (code, 2026-12-09)

- **Local DB (`@polivo/db-local`):** Added migration `029_sale_man_rent.sql` (`sales.man_rent_minor` and `trader_bills.man_rent_minor`, `INTEGER NOT NULL DEFAULT 0 CHECK (man_rent_minor >= 0)`) and updated `packages/db-local/src/repositories/sales.ts` to read/write `man_rent_minor`.
- **Contracts (`@polivo/contracts`):** Added `manRentMinor` (default `0`) to `createSaleDraftRequestSchema`, `updateSaleDraftRequestSchema`, `saleDraftRecordSchema`, `salePreviewResponseSchema`, and `traderBillRecordSchema`.
- **Stall service (`apps/stall-service/src/commands/sale-commands.ts`):**
  - Persists `manRentMinor` on draft create/update and includes it in the SHA-256 `calculationFingerprint`.
  - Validates `manRentMinor <= totalSaleAmountMinor` (preview returns `readyToFinalize: false` with `MAN_RENT_EXCEEDS_TOTAL`; finalize rejects with `409 Conflict`).
  - Computes `totalTraderPaysMinor = totalSaleAmountMinor - manRentMinor`, posts the reduced buyer `trader_receivable` ledger entry, and stores `manRentMinor` + reduced `totalAmountMinor` on `trader_bills` while leaving commission and farmer entitlements unchanged.
- **Printing (`@polivo/domain`):** Updated `print-view-model-render.ts` to show `Subtotal`, `Man rent (-)` and `Bill total` on printed Buyer Bills when `manRentMinor > 0`.
- **Desktop UI (`@polivo/desktop`):** Added `parseManRentInput` and `netBuyerTotalMinor` in `buyer-bill-draft.ts`, wired the **Man rent (-)** input in `BuyerBillPopup.tsx` draft summary (persisted on save, restored on reload, reset on Shift/Discard), and displayed `Man rent (-)` on Confirm Finish and Posted Bill views.

### Operator retest (do this next)

1. Run local DB migration (`pnpm --filter @polivo/stall-service db:migrate` if your host DB does not auto-migrate on start) and restart `pnpm dev:service` and `pnpm dev:desktop`.
2. Open F10 Buyer Bill, add a line, enter a **Man rent (-)** amount → verify **Buyer total** decreases by that amount.
3. Click **Finish** / **Finish + Print** → verify **Final total (ADR 0003)** and posted **Bill total** reflect `subtotal - man rent`, while Farmer bill entitlement and commission stay unchanged.
4. Enter a Man rent larger than the subtotal → verify inline error and preview/finalize block.

### Verification so far

- Built `@polivo/contracts`, `@polivo/db-local`, and `@polivo/domain`.
- Tests passed: `packages/db-local` `sales.test.ts` (3/3); `tests/integration/stall-service.sales-billing.test.ts` (6/6); desktop Vitest (`buyer-bill-draft`, `buyer-bill-finalize`, `buyer-bill-amount-received`, `buyer-bill-shift`, `BillingStaffWorkspace` — 5 files, 51/51).
- Typecheck passed for `@polivo/stall-service` and `@polivo/desktop`; ESLint & Prettier clean on all modified files.
- Live Electron confirmation pending operator.

## 40. Buyer bill per-line “Man rent” deduction (2026-12-09) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-09); run `pnpm --filter @polivo/db-local db:migrate` (migration `030_sale_line_man_rent.sql`) and restart `pnpm dev:service` and `pnpm dev:desktop`  
**Environment** Billing Staff F10 Layout B Buyer Bill line entry, Draft lines table, Draft summary, Confirm Finish, Posted Bill, Print

### Requirement (owner-confirmed 2026-12-09)

Move **Man rent** from a bill-level input to a **per-line** field on Buyer Bill lines. Each line's Man rent reduces only that line's buyer payable (`line.traderPaysMinor = line.saleAmountMinor - line.manRentMinor`), and the bill-level `manRentMinor` is the sum of line Man rents (`totalTraderPaysMinor = totalSaleAmountMinor - totalManRentMinor`). Farmer entitlement and Stall commission remain unchanged.

### Implementation (code, 2026-12-09)

- **Local DB (`@polivo/db-local`):** Added additive migration `030_sale_line_man_rent.sql` (`sale_lines.man_rent_minor INTEGER NOT NULL DEFAULT 0 CHECK (man_rent_minor >= 0)`); kept `029_sale_man_rent.sql` untouched and `sales.man_rent_minor` / `trader_bills.man_rent_minor` storing the bill-level sum. Updated `packages/db-local/src/repositories/sales.ts` to read/write `sale_lines.man_rent_minor`.
- **Contracts (`@polivo/contracts`):** Added `manRentMinor` (default `0`) to `saleDraftLineInputSchema`, `saleDraftLineRecordSchema`, `salePreviewLineBreakdownSchema`, and `finalizedSaleLineSchema`.
- **Stall service (`apps/stall-service/src/commands/sale-commands.ts`):**
  - Maps per-line `manRentMinor`, stores the summed `totalManRentMinor` on `sales.man_rent_minor`, and includes per-line `manRentMinor` in `calculationFingerprint`.
  - Validates per-line `lineManRentMinor <= line.saleAmountMinor` (preview returns `readyToFinalize: false` with `MAN_RENT_EXCEEDS_LINE_TOTAL` + `lineIndex`; finalize rejects with `409 Conflict`).
  - Computes net per-line `traderPaysMinor = line.saleAmountMinor - lineManRentMinor`, stores net per-line `trader_pays_minor` and summed `man_rent_minor` on `trader_bills`, posts `totalTraderPaysMinor` to the buyer's `trader_receivable` ledger entry, and leaves farmer entitlements and commission unchanged.
- **Desktop UI (`@polivo/desktop`):**
  - Updated `buyer-bill-draft.ts` (`BuyerBillAcceptedLine.manRentMinor`, `BuyerBillLineDraftInput.manRentText`, per-line validation `0 <= manRentMinor <= vegetableValueMinor`, and `summarizeBuyerBillLines(lines)` summing line `manRentMinor`).
  - Updated `BuyerBillPopup.tsx`: moved **Man rent (-)** input into Line Entry row 2 (`Gross kg` → Enter → `Price / kg` → Enter → `Package qty` → Enter → `Man rent (-)` → Enter → `acceptLine()`), added a **Man rent** column to the Draft lines table, restored/reset `manRentText` on edit/clear, and replaced the draft summary input with a read-only summed **Man rent (-)** total. Confirm Finish, Posted Bill, and Print continue showing total `Man rent (-)` when `> 0`.

### Operator retest (do this next)

1. Run `pnpm --filter @polivo/db-local db:migrate` (applies `030_sale_line_man_rent.sql`) and restart `pnpm dev:service` and `pnpm dev:desktop`.
2. Open F10 Buyer Bill, enter a line: `Gross kg` → `Enter` → `Price / kg` → `Enter` → `Package qty` → `Enter` → focus lands on **Man rent (-)** (blank = `0`, or type an amount) → `Enter` accepts the line.
3. Verify the Draft lines table shows each line's **Man rent** and net **Total**, and the Draft summary shows the summed **Man rent (-)** and reduced **Buyer total**.
4. Enter a Man rent larger than a line's subtotal → verify inline error blocks adding the line.
5. Click **Finish** / **Finish + Print** → verify Confirm Finish, Posted Bill, and Print show the summed `Man rent (-)` and reduced `Bill total`, while Farmer entitlement and commission remain unchanged.

### Verification so far

- Rebuilt `@polivo/contracts` and `@polivo/db-local`.
- Tests passed: `packages/db-local` `sales.test.ts` (3/3); `tests/integration/stall-service.sales-billing.test.ts` (6/6); desktop Vitest (`buyer-bill-draft.test.ts` + `BillingStaffWorkspace.test.tsx`, 29/29).
- Typecheck passed for `@polivo/stall-service` and `@polivo/desktop`; ESLint & Prettier clean on all modified files.
- Live Electron confirmation pending operator.

## 41. Buyer bill `unrecognized_keys: ["manRentMinor"]` + `Stale draft` after per-line Man rent update (2026-12-09) — resolved (restart `pnpm dev:desktop`)

**Status** Resolved in code & runtime guidance (2026-12-09); **stop and restart `pnpm dev:desktop`** so Electron's main process loads the rebuilt `@polivo/contracts`  
**Environment** Billing Staff F10 Layout B Buyer Bill draft save (`PUT /sales/drafts/:saleId`)

### Root cause

1. `apps/desktop/electron.vite.config.ts` externalizes `@polivo/contracts` for the Electron main process (`externalizeDepsPlugin()`), so Node caches `@polivo/contracts/dist/sales-billing.js` at startup and does **not** reload it on Vite renderer HMR.
2. After rebuilding `@polivo/contracts` and restarting `pnpm dev:service`, the still-running `pnpm dev:desktop` hot-reloaded only the renderer (`BuyerBillPopup.tsx`).
3. `PUT /sales/drafts/:id` succeeded on `stall-service` (advancing SQLite draft revision `1 → 2` and returning `lines[0].manRentMinor`), then failed `saleDraftRecordSchema.parse(...)` in Electron's stale main process with `unrecognized_keys: ["manRentMinor"]`.
4. Because `BuyerBillPopup` kept its local revision at `1`, the next save sent `expectedRevision: 1` against DB revision `2`, producing `409 Conflict` (`Stale draft: Sale draft revision conflict or draft is not editable.`).

### Fix (code, 2026-12-09)

- Added `parseHostJson` in `apps/desktop/src/main/sales-billing.ts` so `2xx` host responses that fail JSON/schema validation return `code: "CONTRACT_MISMATCH"` with a clear operator message (`"Desktop app and stall service schemas are out of sync. Restart the desktop app."`) instead of surfacing raw Zod JSON under `SERVICE_UNAVAILABLE`.
- Added unit tests in `apps/desktop/src/main/sales-billing.test.ts` (3/3 passed).

### Operator action

- Fully stop and restart `pnpm dev:desktop`, then retest F10 Buyer Bill with `Man rent = 0` and `Man rent = 10` (click **Reload authoritative draft** if resuming the draft saved at revision 2).

## 42. Esc in F10 “Party not found” popup closes both Party not found and Buyer Bill (2026-12-09) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-09); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Buyer Bill popup (`PartyIdentitySelector` in `popup` mode)

### Symptom (owner)

Pressing `F10` to open Buyer Bill, typing an unregistered buyer short code (e.g. `uy`), pressing `Enter` to open the **Party not found** popup, and then pressing `Esc` to cancel saving the party closed **both** the **Party not found** popup and the underlying **Buyer bill** popup.

### Root cause

1. In `apps/desktop/src/renderer/src/billing-staff/PartyIdentitySelector.tsx`, the nested **Party not found** `<DialogContent>` `onEscapeKeyDown` handler (invoked by Radix `useEscapeKeydown` on `document` in the capture phase) called `event.preventDefault()` and `cancelRegistration()` (`setInline(false)`), but did **not** call `event.stopPropagation()`.
2. In Electron (Chromium), after the native `document` capture listener returned, Blink ran a microtask checkpoint before continuing propagation to `window`, flushing React's `setInline(false)` and running `PartyIdentitySelector`'s `useEffect` cleanup (`layers.setLayer(null, ownerId)`), which removed `"inline"` from `popup.layers`.
3. The same `Escape` `keydown` event then bubbled to `window`'s `createBillingStaffShortcutListener` in `BillingStaffWorkspace.tsx`, saw `popup.layers = ["primary"]` with `unsaved = false`, and closed the Buyer Bill popup (`CLOSED_POPUP`).

### Fix (code, 2026-12-09)

- Added `event.stopPropagation()` to `<DialogContent aria-label="Party not found">` `onEscapeKeyDown` in `apps/desktop/src/renderer/src/billing-staff/PartyIdentitySelector.tsx` so `Escape` handled by the nested dialog does not bubble to the workspace `window` shortcut listener.
- Added regression tests in `apps/desktop/src/renderer/src/billing-staff/BillingStaffWorkspace.test.tsx` verifying `Escape` does not reach `window`, closes only **Party not found** (for both buyer and farmer), keeps the Buyer Bill dialog open with no unsaved-guard message, and still allows a subsequent `Escape` to close a clean Buyer Bill popup.

### Operator retest (do this next)

1. Press `F10` to open Buyer Bill, type an unregistered buyer code (e.g. `uy`), press `Enter` → **Party not found** popup opens.
2. Press `Esc` → only **Party not found** closes; Buyer Bill stays open and the unregistered buyer is not saved.
3. Press `Esc` a second time on the clean Buyer Bill → Buyer Bill closes normally.

### Verification so far

- Vitest: `BillingStaffWorkspace.test.tsx`, `PartyIdentitySelector.test.tsx`, `popup-controller.test.ts`, `billing-staff-shortcuts.test.ts` — 4 files, 35/35 passed.
- `@polivo/desktop` typecheck, ESLint, and Prettier check all passed.
- Live Electron confirmation pending operator.

## 43. Buyer billing calculation (vegetable packaging rent + bag qty + man rent + commission) & reopen rent reset (2026-12-09) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-09); run `pnpm --filter @polivo/db-local db:migrate` (migration `031_sale_packaging_rent.sql`) and restart `pnpm dev:service` and `pnpm dev:desktop`  
**Environment** Billing Staff F10 Layout B Buyer Bill draft, reopen, Confirm Finish, Posted Bill, Print, Recent bills dashboard

### Symptom (owner)

Buyer billing calculation was inconsistent across vegetable packaging rent, commissions, buyer totals, and man rent, and reopening the same buyer bill draft reset packaging rent to `0` (and bag quantity to `1`).

### Root cause

1. `buyer-bill-draft.ts` (`buildBuyerBillLine` / `toSaleDraftLines`) collapsed entered `packageQuantity` into a single `weights.rows` row and did not persist `packageQuantity` or `rentPerPackageMinor`. On reopen, `acceptedLineFromSaleDraftLine` derived `packageQuantity = Math.max(line.weights.length, 1)` (always `1`) and hardcoded `rentPerPackageMinor: 0` / `totalPackagingRentMinor: 0`.
2. `summarizeBuyerBillLines` omitted `packagingRentMinor` from `netBuyerTotalMinor` (`vegetableSubtotal - manRent`), contradicting each line's `buyerLineTotalMinor` (`vegetableValue + packagingRent - manRent`).
3. `stall-service` (`sale-commands.ts`) and SQLite (`sale_lines`, `sales`, `trader_bills`) did not persist or include packaging rent in preview, finalization, buyer `trader_receivable` ledger posting, printed buyer bills, or the dashboard's Recent bills table.

### Fix (code, 2026-12-09 — owner-confirmed formula)

Confirmed formula (exact paisa/cents per ADR 0003):
- `netWeight = grossWeight - (packageQty × deductionPerPackage)`
- `vegetableValue = round(netWeight × pricePerKg)`
- `packagingRent (+) = packageQty × rentPerPackage`
- `buyerLinePayable = vegetableValue + packagingRent - manRent` (with `0 <= manRent <= vegetableValue + packagingRent`)
- `commission = bandRatePerKg × netWeight` and `farmerEntitlement = vegetableValue - commission` (unchanged by packaging rent or man rent)

Changes:
- **Local DB (`@polivo/db-local`):** Added additive migration `031_sale_packaging_rent.sql` (`package_quantity`, `rent_per_package_minor`, `packaging_rent_minor` on `sale_lines`; `packaging_rent_minor` on `sales` and `trader_bills`) and updated `sales.ts` and `billing-staff-dashboard.ts` (`loadRecentLines`).
- **Contracts (`@polivo/contracts`):** Added `packageQuantity`, `rentPerPackageMinor`, and `packagingRentMinor` across `sales-billing.ts` schemas and `packagingRentMinor` / `rentSupported: z.boolean()` on `billingStaffRecentLineSchema`.
- **Stall service & Printing (`apps/stall-service`, `@polivo/domain`):** Updated `sale-commands.ts` to compute/persist packaging rent on draft create/update, include `packageQuantity` and `packagingRentMinor` in `calculationFingerprint`, calculate `traderPaysMinor = saleAmountMinor + packagingRentMinor - manRentMinor` in preview/finalize/ledger while keeping commission & farmer entitlement unchanged, and updated `print-view-model-render.ts` to show `Subtotal`, `Packaging rent (+)`, `Man rent (-)`, and `Bill total`.
- **Desktop UI (`@polivo/desktop`):** Updated `buyer-bill-draft.ts`, `buyer-bill-finalize.ts`, `BuyerBillPopup.tsx`, `BillingStaffWorkspace.tsx`, and `billing-editor.ts` to persist/rehydrate bag quantity and packaging rent on reopen, align Draft summary **Buyer total** with line totals and authoritative preview/finalize totals, show authoritative **Packaging rent (+)** on Draft/Confirm/Posted views, and display packaging rent in Recent bills.

### Operator retest (do this next)

1. Run `pnpm --filter @polivo/db-local db:migrate` (applies `031_sale_packaging_rent.sql`) and fully restart `pnpm dev:service` and `pnpm dev:desktop`.
2. Open F10 Buyer Bill, add a multi-bag line (e.g. `Qty = 3`, `Gross = 75 kg`, rule deduction `4 kg/bag`, rule rent `180/bag`, `Price = 100/kg`, `Man rent = 100`) → verify `Net = 63 kg`, `Vegetable subtotal = 6,300`, `Packaging rent (+) = 540`, `Man rent (-) = 100`, and both line Total and Buyer total = `6,740`.
3. Close/save and reopen the same buyer draft → verify `Bags = 3`, `Rent = 540`, `Man rent = 100`, and `Buyer total = 6,740` remain intact (no reset to `0` or `1`).
4. Click **Finish** → verify Confirm Finish, Posted Bill, and Print show `Packaging rent (+)`, `Man rent (-)`, and `Bill total = 6,740`, while Farmer bill entitlement and commission stay based on `6,300` (`63 kg × 100`).

### Verification so far

- Rebuilt `@polivo/contracts`, `@polivo/db-local`, and `@polivo/domain`.
- Tests passed: `@polivo/db-local` `sales.test.ts` (3/3); integration `stall-service.sales-billing.test.ts` + `stall-service.billing-staff-dashboard.test.ts` (10/10); desktop Vitest `buyer-bill-draft.test.ts` + `buyer-bill-finalize.test.ts` + `BillingStaffWorkspace.test.tsx` (47/47).
- Typecheck passed for `@polivo/stall-service` and `@polivo/desktop`; ESLint & Prettier clean on all modified files.
- Live Electron confirmation pending operator. 

## 44. Buyer Bill F10 / Esc blocked by an unfinished line (2026-12-10) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-10); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Buyer Bill line entry, F10 / Back / F10 save & close, Esc

### Symptom (owner)

With a half-typed line (any line-entry field touched), F10 showed `Draft error: Finish or clear the in-progress line before saving the draft.` and Esc showed `Unsaved billing input is still open. Save or discard it before closing.` The owner had to clear the line by hand before closing.

### Root cause

`BuyerBillPopup.tsx` sets `entryDirty` on any line-entry edit. `resolveBuyerBillCloseAction` returned `save_and_close` for `entryDirty`, and `saveDraft()` rejected it. The Esc path (`closeDeepestLayer` in `popup-controller.ts`) treated `entryDirty` as unsaved and blocked. Radix dismisses the Buyer Bill dialog on Escape before the window listener runs, so the Esc decision must be made in `DialogContent` `onEscapeKeyDown`.

### Fix (code, 2026-12-10)

- `buyer-bill-draft.ts`: `resolveBuyerBillCloseAction` returns `confirm_drop_entry` when `entryDirty` (noop while busy/loading). New pure `resolveBuyerBillEscapeAction` returns `dismiss_confirm`, `clear_entry`, or `noop`.
- `BuyerBillPopup.tsx`: F10 / Back with an unfinished line opens a centered nested `<Dialog>` popup (**Unfinished line**) with `Keep editing` (Esc / cancel) and `Drop line and close` (autofocused via `onOpenAutoFocus`, Enter). `onEscapeKeyDown` calls `preventDefault()` + `stopPropagation()` so Esc closes only the nested popup and returns focus to Gross kg (`onCloseAutoFocus`) without bubbling to Buyer Bill. Drop clears only the unfinished line, then saves accepted lines (if any) and closes. Esc directly on Buyer Bill clears the unfinished line and shows `In-progress line cleared. Press Esc again to close.` Accepted lines are never dropped. **Save draft** stays strict. New required prop `onRegisterEscapeEntry`.
- `BillingStaffWorkspace.tsx`: `DialogContent` `onEscapeKeyDown` calls the popup's escape handler on the primary Buyer Bill and calls `preventDefault` when it consumes Esc. Second Esc follows the existing close path (guard only if accepted lines are unsaved).
- `App.tsx` passes `onRegisterEscapeEntry` through `renderExistingPanel`.

### Operator retest (do this next)

1. Open F10 Buyer Bill with no buyer → F10 closes immediately (no error).
2. F10, type into Gross kg, press F10 → **Unfinished line** prompt appears; no red Draft error.
3. Press Enter (Drop line and close) → popup closes; nothing is saved for the unfinished line.
4. F10, type into Gross kg, press F10, then **Keep editing** (or Esc) → prompt closes, typed value kept.
5. F10, type into Gross kg, press Esc → line clears with the status message; press Esc again → popup closes.
6. Add an accepted line, then with a new unfinished line press Esc twice → first Esc clears the new line, second Esc closes. Accepted line remains saved.

### Verification so far

- Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff` — 21 files, 140/140 passed.
- Desktop typecheck passed; ESLint and Prettier clean on touched files.
- Live Electron confirmation pending operator.

NOW:
now we cany close using f10 or esc billing popup when without completing a line its show this errors
when click f10
Draft error
Finish or clear the in-progress line before saving the draft.

when click esc
Unsaved billing input is still open. Save or discard it before closing.

I need this to clear UX some times we have to close the billing pop up withlout completing the line what do you suggest better ux

## 45. Buyer Bill keyboard Shift key & ArrowLeft/ArrowRight recent drafts switcher (2026-12-10) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-10); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Buyer Bill draft, Buyer selection

### Requirement (owner)

Bind Buyer Bill's **Shift** action to the keyboard `Shift` key so tapping `Shift` focuses the Buyer field, and when the Buyer field is focused, `ArrowLeft` / `ArrowRight` move through the latest open draft bills and `Enter` loads the selected draft.

### Fix (code, 2026-12-10)

- `buyer-bill-draft.ts`: Added pure `stepDraftCarouselIndex` helper for wrap-around `ArrowRight` / `ArrowLeft` navigation.
- `PartyIdentitySelector.tsx`: Added optional `onInputKeyDown` and `onQueryChange` props so the Buyer selector can handle empty-query arrow/Enter draft selection without affecting Farmer, F6, F7, or F9.
- `BuyerBillPopup.tsx`:
  - Added a standalone `Shift` tap listener (`keydown` → cancel on any other key / click / blur → trigger on `Shift` `keyup`) so `Shift + K`, `Shift + =` (`+` recall), and `Shift + Tab` keep working normally. When a buyer is selected, tapping `Shift` runs `shiftBuyer()` (saves accepted lines and focuses Buyer short code); when no buyer is selected, tapping `Shift` focuses Buyer short code and refreshes open drafts.
  - Added a compact single-row **Open drafts** switcher under Buyer short code (loading all open drafts latest-first across pages via `listDrafts({ limit: 100, cursor })`). Shows `Open drafts (N)` when idle and only the single active draft (`1 / N · D-00012 · Kamal (3 lines)`) while browsing via `ArrowDown` / `ArrowRight` / `ArrowUp` / `ArrowLeft`, with `Enter` (or click) loading the active draft via `getDraft` + `applyLoadedDraft`. Typing any character resets the switcher to idle and resumes normal buyer search.

### Operator retest (do this next)

1. Open F10 Buyer Bill, select a buyer, add a line, then tap and release `Shift` (standalone) → current bill saves, Buyer short code is focused, and **Latest drafts** pills appear below.
2. Press `Shift + K` or `Shift + =` while entering a line → does **not** trigger Shift.
3. With Buyer short code focused and empty, press `ArrowRight` / `ArrowLeft` → highlight moves across the latest draft bills; press `Enter` → highlighted draft loads and focus moves to Farmer.

### Verification so far

- Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff` — 21 files, 142/142 passed.
- Desktop typecheck passed; ESLint and Prettier clean on touched files.
- Live Electron confirmation pending operator.

## 46. Buyer Bill post-accept Farmer, Vegetable, and Package fields not cleared (2026-12-10) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-10); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Buyer Bill line entry

### Symptom (owner)

After adding a line in Buyer Bill and pressing Enter, focus moved to **Farmer**, but the previous vegetable (and package) text remained visible and the **Farmer** input remained prefilled with the previous farmer's short code.

### Root cause

1. In `apps/desktop/src/renderer/src/billing/ReferenceCombobox.tsx`, `selectOption` stored `formatOption(option)` into `query`, and `displayValue` used `editing || !value ? query : formatOption(value)`. When `BuyerBillPopup` cleared `vegetable` and `packageType` to `null`, `!value` became true and `displayValue` fell back to the stale `query`.
2. In `apps/desktop/src/renderer/src/billing-staff/BuyerBillPopup.tsx`, `prepareNextLineFarmerEntry` seeded `farmerSeedQuery` with `previousFarmerShortCode` (old Phase 43E §25 behavior).

### Fix (code, 2026-12-10)

- `ReferenceCombobox.tsx`: Derived `displayValue` purely as `editing ? query : value ? formatOption(value) : ""` and reset `query` to `""` in `selectOption` so clearing `value` to `null` from the parent always displays a blank input with zero extra effects.
- `BuyerBillPopup.tsx`: Updated `prepareNextLineFarmerEntry()` to clear `farmerSeedQuery` (`""`) and focus a blank Farmer input after accepting a line or reopening a draft, and cleared `packagesWithRulesLabel` in `clearLineEntry()`. (`+` recall memory for Vegetable and Price/kg remains available when explicitly pressed.)

### Operator retest (do this next)

1. Open F10 Buyer Bill, select a buyer, enter a complete line (Farmer, Vegetable, Package, Gross kg, Price, Qty, Man rent), and press `Enter`.
2. Verify focus moves to **Farmer** and **Farmer**, **Vegetable**, and **Package** are all blank (`""`).
3. Optional: after selecting a farmer, press `+` in Vegetable or Price/kg → previous recall still works on demand.

### Verification so far

- Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing/ReferenceCombobox.test.tsx src/renderer/src/billing-staff` — 22 files, 146/146 passed.
- Desktop typecheck, ESLint, and Prettier all clean.
- Live Electron confirmation pending operator.

## 47. Buyer Bill numeric inputs allow invalid keyboard inputs & Enter advance (2026-12-10) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-10); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Buyer Bill line entry (**Gross kg**, **Price / kg**, **Package qty**, **Man rent (-)**)

### Symptom (owner)

**Gross kg**, **Price / kg**, and **Package qty** accepted English letters and invalid characters, and pressing `Enter` moved focus to the next field even when the current field was empty or invalid.

### Root cause

`BuyerBillPopup.tsx` rendered these fields as plain text `<Input>` controls without key/value filtering and unconditionally moved focus on `Enter` without validating the field value first.

### Fix (code, 2026-12-10)

- `buyer-bill-draft.ts`: Added pure helpers `isAllowedDecimalInput` (`/^\d*(\.\d{0,2})?$/`), `isAllowedWholeNumberInput` (`/^\d*$/`), `shouldBlockNumericKeyDown`, `validateGrossKgForAdvance`, `validatePriceForAdvance`, and `validatePackageQtyForAdvance`.
- `BuyerBillPopup.tsx`:
  - **Gross kg**, **Price / kg**, and **Man rent (-)** (`inputMode="decimal"`): block invalid printable keys at `onKeyDown` and reject invalid edits/pastes in `onChange` while preserving `+`/`=` recall on **Price / kg**, navigation keys, and modifier shortcuts.
  - **Package qty** (`inputMode="numeric"`): accepts whole numbers only (blocks letters, `.`, `-`, and non-digits).
  - Pressing `Enter` in **Gross kg**, **Price / kg**, or **Package qty** validates the field first and keeps focus on the field with an inline error when empty, `0`, or invalid.

### Operator retest (do this next)

1. Open F10 Buyer Bill and try typing letters (`abc`), `-`, or extra `.` into **Gross kg**, **Price / kg**, and **Package qty** → characters are prevented from entering.
2. Verify decimals (e.g. `12.5`, `150.25`) work in **Gross kg** and **Price / kg**, while `.` is blocked in **Package qty**.
3. Press `Enter` on empty or `0` in **Gross kg**, **Price / kg**, or **Package qty** → focus stays on that field with an inline error and does not jump to the next field.
4. Verify `+` recall in **Price / kg** still recalls the previous price.

### Verification so far

- Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff` — 21 files, 144/144 passed.
- Desktop typecheck, ESLint, and Prettier all clean.
- Live Electron confirmation pending operator.

NOW:
Issue  – Numeric Input Fields Allow Invalid Keyboard Inputs
The Gross Kg, Price, and Package Qty input fields currently allow users to enter English letters.

When a letter is entered into the Gross Kg field and the Enter key is pressed, the focus moves to the Price field even though the Gross Kg field contains an invalid value.

Expected Behaviour:
- The Gross Kg, Price, and Package Qty fields should accept numeric values only.
- Gross Kg and Price fields should support decimal values.
- The Package Qty field should accept whole numbers only.
- Invalid characters should be prevented from being entered at the input level.
- If an input field contains an invalid value, pressing the Enter key should not move the focus to the next field.

## 48. Buyer Bill column-click line edit focus & direct Enter update (2026-12-10) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-10); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Buyer Bill Draft lines table & line editing

### Requirement (owner)

Clicking a specific column in a Buyer Bill draft line row should load that line into the top entry fields and automatically focus that exact column's input field, and pressing `Enter` while editing should update the line immediately instead of stepping through the remaining input fields.

### Fix (code, 2026-12-10)

- `BuyerBillPopup.tsx`:
  - Extended `loadLineIntoEntry(line, target = "gross")` to focus and select the matching top input for each column (`Farmer`, `Vegetable`, `Pkg`, `Gross`/`Net`/`Total` → Gross kg, `Price` → Price / kg, `Qty`/`Rent` → Package qty, `Man rent` → Man rent (-)). Clicking `Farmer` switches Farmer to an editable input seeded with the line's farmer short code; other columns keep the Farmer chip selected.
  - Wired `onClick` on `<TableRow>` for row selection only, and `onDoubleClick` on each Draft lines `<TableCell>` to enter edit mode (**Update line**) focused on that exact column.
  - Updated `removeSelectedLine()` to clear line entry if the removed line was currently being edited.
  - Updated `Enter` handling in **Gross kg**, **Price / kg**, and **Package qty**: when `editingLineId !== null`, `Enter` validates the field and calls `acceptLine()` immediately to update the line (new-line entry when `editingLineId === null` keeps sequential field progression).

### Operator retest (do this next)

1. Open F10 Buyer Bill with at least 1 accepted draft line.
2. Click the **Price** cell in the Draft lines table → line loads into top inputs and **Price / kg** is focused and selected.
3. Type a new price and press `Enter` → line updates immediately without moving to **Package qty** or **Man rent (-)**.
4. Click the **Qty** or **Man rent** cell → that exact input is focused and selected, and `Enter` updates immediately.
5. Add a brand-new line → `Enter` still advances sequentially (`Gross kg` → `Price / kg` → `Package qty` → `Man rent (-)` → add).

### Verification so far

- Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff` — 21 files, 144/144 passed.
- Desktop typecheck, ESLint, and Prettier all clean.
- Live Electron confirmation pending operator.

## 49. Buyer Bill inline per-row line delete button (2026-12-10) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-10); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Buyer Bill Draft lines table

### Requirement (owner)

Add a direct line delete button on each Draft lines row so operators can delete any line in one click without selecting the row and moving to the sidebar first.

### Fix (code, 2026-12-10)

- `BuyerBillPopup.tsx`:
  - Extracted `removeLineById(lineId)` (shared by both the inline row button and the existing sidebar **Delete line** button), which persists the remaining lines via `persistLines`, clears `selectedLineId` / `editingLineId` if matching, refreshes `adrPreview`, and shows `"Line removed. Draft saved."`.
  - Added a narrow trailing action column after **Total** with a compact `Trash2` icon button (`aria-label="Delete line <veg>"`, `title="Delete line"`, `stopPropagation()` on click and double-click).

### Operator retest (do this next)

1. Open F10 Buyer Bill with 1 or more accepted lines.
2. Click the trash icon button at the end of any row → that line is removed immediately, totals update, and the draft saves.

### Verification so far

- Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff` — 21 files, 144/144 passed.
- Desktop typecheck, ESLint, and Prettier all clean.
- Live Electron confirmation pending operator.

## 50. Buyer Bill keyboard Delete key & Delete line confirmation popup (2026-12-10) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-10); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Buyer Bill Draft lines table

### Requirement (owner)

Keyboard `Delete` key should delete the selected draft line, and all draft-line deletions (inline row trash button, sidebar **Delete line** button, and keyboard `Delete` key) should open a centered confirmation popup before removing the line.

### Fix (code, 2026-12-10)

- `BuyerBillPopup.tsx`:
  - Added `deleteConfirmLine` state and a centered nested `@polivo/ui` `<Dialog>` (`Delete line`, `max-w-md`) displaying the line summary (`farmerShortCode · vegetableShortCode · gross kg · buyerLineTotalMinor`) with **Cancel** and autofocused destructive **Delete line** button (so `Enter` confirms immediately).
  - Isolated `Esc` inside the confirmation popup (`onEscapeKeyDown` with `preventDefault()` + `stopPropagation()`) so `Esc` closes only the confirmation dialog without closing Buyer Bill.
  - Guarded standalone `Shift` tap while `deleteConfirmLine !== null`.
  - Routed the inline row `Trash2` button, sidebar **Delete line** button, and keyboard `Delete` key through `requestDeleteLine(line)` so every deletion confirms first.
  - Made Draft lines `<TableRow>` focusable (`tabIndex={0}`) and added a `window` `keydown` listener for `Delete` in draft mode when a line is selected and no nested dialog is open (ignoring `<input>`, `<textarea>`, `<select>`, and `contentEditable` targets).
  - Moved `const mutationsBlocked` declaration above the keyboard hooks so all handlers share the same initialized flag.

### Operator retest (do this next)

1. Open F10 Buyer Bill with 1 or more accepted lines.
2. Click the trash icon button at the end of a row → **Delete line** confirmation popup opens; press `Esc` → popup closes and Buyer Bill stays open with the line intact.
3. Focus any text input (e.g., **Gross kg**) and press `Delete` → edits text normally and does NOT open the confirmation popup.
4. Click a Draft lines row to select it, then press keyboard `Delete` → **Delete line** popup opens with **Delete line** focused; press `Enter` → line is removed, totals update, and the draft saves.

### Verification so far

- Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff` — 21 files, 144/144 passed.
- Desktop typecheck, ESLint, and Prettier all clean.
- Live Electron confirmation pending operator.

## 51. Buyer Bill Vegetable & Package dropdown full list, instant filter, and arrow navigation (2026-12-10) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-10); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Buyer Bill Vegetable & Package comboboxes

### Requirement (owner)

Focusing the **Vegetable** field should cleanly show all current active vegetables (`shortCode` + `displayName`), typing or selecting a vegetable should filter/select immediately without lag and cleanly hand off to **Package** (auto-selecting when 1 active rule exists, or focusing and opening the **Package** dropdown with only that vegetable's eligible packages when 2+ active rules exist), and `ArrowUp` / `ArrowDown` should navigate smoothly through the options.

### Fix (code, 2026-12-10)

- `ReferenceCombobox.tsx`:
  - Added `blurTimerRef` cleanup on `onFocus`, option selection, clear, and unmount so rapid focus transitions never close a newly opened dropdown.
  - Added optional `debounceMs` prop (default `300`, set to `0` in Buyer Bill) and derived `effectiveQuery` immediately when `debounceMs <= 0` or the query is blank, eliminating 300 ms debounce lag and stale-query flashes.
  - Wired `ArrowDown` and `ArrowUp` to open the dropdown when closed, step cleanly across options, and call `scrollIntoView({ block: "nearest" })` on the highlighted option row.
  - Styled option rows as a clean two-part `shortCode` (monospace bold) + `displayName` row with clear active highlight (`bg-bg-selected`).
- `BuyerBillPopup.tsx`:
  - Added paginated active catalog loaders (`loadAllActiveVegetables` and `loadAllActivePackages`, `limit: 100` + `nextCursor` loop, refreshed on mount and `packageRulesEpoch`) with `filterAndRankReferenceOptions` (ranking exact `shortCode` → `shortCode` prefix → `shortCode` contains → `displayName`).
  - Memoized `searchVegetables` and `searchPackages` with `useCallback` so unrelated re-renders never reset the dropdown highlight back to index 0 mid-arrow-navigation, and returned `stale: true` while `packageRules` are mid-flight to avoid flashing `"No matches"`.
  - Passed `debounceMs={0}` to the Vegetable and Package `<ReferenceCombobox>` fields while preserving 1-rule auto-map to **Gross kg** and 2+-rule auto-focus to **Package**.

### Operator retest (do this next)

1. Open F10 Buyer Bill, select a buyer and farmer, and focus **Vegetable** → dropdown opens immediately showing all active vegetables (`code` + `name`) with no 20-item cutoff or `"Searching…"` flash.
2. Use `ArrowDown` / `ArrowUp` to move through the vegetable list → highlight moves smoothly and scrolls long lists into view; or type a vegetable code and press `Enter` immediately.
3. Select a vegetable with 2+ packaging rules → focus moves cleanly to **Package**, dropdown opens showing only that vegetable's active packages, and `ArrowDown` / `ArrowUp` + `Enter` selects the package and advances to **Gross kg**.
4. Select a vegetable with 1 packaging rule → package auto-selects and focus advances directly to **Gross kg**.

### Verification so far

- Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing/ReferenceCombobox.test.tsx src/renderer/src/billing-staff` — 22 files, 149/149 passed.
- Desktop typecheck, ESLint, and Prettier all clean.
- Live Electron confirmation pending operator.

## 52. Buyer Bill Vegetable & Package dropdown "No matches" fix and instant synchronous full list (2026-12-10) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-10); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Buyer Bill Vegetable & Package comboboxes

### Requirement (owner)

Focusing an empty **Vegetable** or **Package** input must never show `"No matches"`; instead, it should immediately display all active vegetables (or all active packages configured for the selected vegetable) in a clean, professional dropdown.

### Fix (code, 2026-12-10)

- `ReferenceCombobox.tsx`:
  - Removed `onBlur` query pollution (`setQuery(formatOption(value))` → `setQuery("")` + `setEditing(false)`) and cleared `query` on `onFocus` when `!editing`, so accepting a line and resetting `value` to `null` never leaves a stale `"CODE — Name"` query behind.
  - Checked `if (result.stale) return;` before `setSearching(false)` and tracked `hasResolved` so loading/stale states never flash `"No matches"`.
  - Restricted `"No matches"` strictly to non-empty filter queries (`activeFilterText.length > 0`); empty inputs show `"Loading…"` while loading or a contextual `emptyMessage` if the catalog truly has 0 items.
  - Added synchronous `options` mode (`options`, `optionsLoading`, `optionsError`, `filterOptions`, `emptyMessage`) with `useMemo` filtering for frame-0 rendering on focus, plus elevated dropdown styling (`shadow-lg`, compact monospace code pill + aligned display name, crisp `bg-bg-selected` highlight).
- `BuyerBillPopup.tsx`:
  - Wired both **Vegetable** and **Package** `<ReferenceCombobox>` fields directly to synchronous `options` mode (`allActiveVegetables` and `eligiblePackagesForVegetable`) with `filterAndRankReferenceOptions`, explicit loading/error states, and contextual `emptyMessage` copy.

### Operator retest (do this next)

1. Open F10 Buyer Bill, select a buyer and farmer, and focus **Vegetable** without typing → all active vegetables appear immediately with clean code badges and names; `"No matches"` never appears.
2. Complete a line (`Add line`), select a farmer for line 2, and focus **Vegetable** again → all active vegetables appear immediately (never `"No matches"`).
3. Select a vegetable with 2+ packaging rules → **Package** focuses and immediately shows all packages configured for that vegetable cleanly (never `"No matches"`).
4. Type a non-matching string (e.g., `ZZZ`) → `"No matches"` appears only while the non-matching filter is typed; clearing the input immediately restores the full list.

### Verification so far

- Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing/ReferenceCombobox.test.tsx src/renderer/src/billing-staff` — 22 files, 150/150 passed.
- Desktop typecheck, ESLint, and Prettier all clean.
- Live Electron confirmation pending operator.

## 53. Buyer Bill popup date filter (default Today, Today-only creation) (2026-12-10) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-10); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Buyer Bill popup

### Requirement (owner)

Add a date filter to the Buyer Bill popup that defaults to Today (`context.workingDate`), filters **Open drafts**, buyer draft lookup, and **Purchase history** by the selected date, and always creates brand-new bills on Today's working date (past/other dates only filter and open existing bills).

### Fix (code, 2026-12-10)

- `BuyerBillPopup.tsx`:
  - Added `billDateFilter` state defaulting to Today (`context.workingDate`), with a compact `<input type="date" aria-label="Filter date">` and a quick **Today** reset button in the Draft details header.
  - Filtered `loadRecentDrafts` (`listDrafts({ businessDate: activeDateFilter })`) by the selected date and added an explicit `"No open drafts for <date>."` notice when filtering another date with zero open drafts.
  - Updated `commitBuyer` to look up an existing draft on `activeDateFilter`; if found, it opens that draft with its stored `businessDate`; if none exists on a non-Today date, it starts a new bill on **Today** (`context.workingDate`) with a clear status notice. Updated `ensureDraft` so brand-new draft creation always uses `context.workingDate`.
  - Filtered `loadHistory` (`listTraderBills({ traderId, limit: 10, businessDateFrom, businessDateTo })`) by `activeDateFilter`, refreshing automatically whenever the buyer or filter date changes, with `"No buyer bills on <date>."` when empty.

### Operator retest (do this next)

1. Open F10 Buyer Bill → **Date** defaults to Today and **Open drafts** shows Today's open drafts.
2. Change **Date** to an earlier date → **Open drafts** and **Purchase history** filter to that date, and a **Today** button appears.
3. Select a buyer who has an open draft on that earlier date → that existing draft opens; select a buyer with no draft on that earlier date → a new bill starts on **Today** with a status notice.
4. Click **Today** → filter resets to Today and lists refresh for Today.

### Verification so far

- Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff` — 21 files, 145/145 passed.
- Desktop typecheck, ESLint, and Prettier all clean.
- Live Electron confirmation pending operator.

## 54. Buyer Bill date stepper, unified Bills & Drafts finder, and interactive Purchase history UX (2026-12-11) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-11); operator Desktop retest pending  
**Environment** Billing Staff F10 Layout B Buyer Bill popup

### Requirement (owner)

Improve the Buyer Bill date and buyer bill filtering UX so operators can quickly step dates, filter open drafts and finalized bills by date and buyer, and open bills cleanly with professional UI quality.

### Fix (code, 2026-12-11)

- `buyer-bill-draft.ts`: Added pure `stepIsoDate`, `filterDraftItemsByQuery`, and `filterTraderBillsByQuery` helpers with unit tests in `buyer-bill-draft.test.ts`.
- `BuyerBillPopup.tsx`:
  - Replaced the bare date input in the Draft details header with a segmented date control (`Previous day`, date picker, `Next day`, and `Today` reset) with a clear `state-info` tint when filtering a past date.
  - Added a **Bills** trigger button (with live open-draft count badge) and made the inline `Open drafts (N)` pill clickable to open a unified **Find buyer bills & drafts** dialog featuring date stepping, instant buyer/reference search, and segmented **Open drafts** / **Finalized bills** tabs (while preserving `ArrowLeft`/`ArrowRight` + `Enter` draft cycling on the empty Buyer input).
  - Added a one-click **Open draft** header pill when a selected buyer has an open draft on a newly chosen past date.
  - Upgraded the right-sidebar **Purchase history** with a `Date` / `All` scope toggle and clickable finalized bill rows that open the bill directly in `posted` view.

### Operator retest (do this next)

1. Open F10 Buyer Bill and use `<` / `>` in the top date bar to step backward/forward by day → past-date highlight and `Today` button appear cleanly; `>` disables at Today.
2. Click **Bills** (or `Open drafts (N)`) → **Find buyer bills & drafts** opens; type a buyer name, code, or bill ref to filter both **Open drafts** and **Finalized bills**, and click any row to open it.
3. Select a buyer and toggle **Purchase history** between **Date** and **All**, then click any finalized bill row → bill opens directly in posted view.

### Verification so far

- Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff` — 21 files, 148/148 passed.
- Desktop typecheck passed; ESLint and Prettier clean on touched files.
- Live Electron confirmation pending operator.


## 55. Billing Workspace header date filter (Today / stepped date / All dates) (2026-12-11) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-11); operator Desktop + stall-service restart & retest pending  
**Environment** Billing Staff Workspace header (`Working date · YYYY-MM-DD`) and `GET /billing-staff/dashboard`

### Requirement (owner)

Add an interactive date filter to the Billing Workspace `Working date · YYYY-MM-DD` header control with clean UX/UI so operators can filter the workspace cards, bill counts, and Recent bills by date.

### Fix (code, 2026-12-11)

- `packages/contracts/src/billing-staff-dashboard.ts`: Added optional `businessDate: z.union([calendarDateSchema, z.literal("today")]).optional()` to `billingStaffDashboardQuerySchema` (omitting `businessDate` preserves all-dates backward compatibility; `"today"` resolves server-side to `observedAt.slice(0, 10)`). Rebuilt `@polivo/contracts`.
- `packages/db-local/src/repositories/billing-staff-dashboard.ts`: Added optional `businessDate` filtering across `distinctBuyerBillCount`, `distinctFarmerBillCount`, all 6 buyer/farmer cards (`buyerReceived`, `buyerRemaining`, `buyerOpen`, `farmerPaid`, `farmerRemaining`, `farmerOpen`), and `recentLines`, while keeping response `workingDate` strictly equal to server `observedAt.slice(0, 10)`. Rebuilt `@polivo/db-local`.
- `apps/stall-service/src/http/billing-staff-dashboard-routes.ts` & `apps/desktop/src/main/billing-staff-dashboard.ts`: Resolved `"today"` server-side from the captured `observedAt` timestamp and forwarded `businessDate` through the desktop main-process query allow-list.
- `apps/desktop/src/renderer/src/billing-staff/BillingStaffWorkspace.tsx`:
  - Replaced the static `Working date · YYYY-MM-DD · HH:mm` pill with an interactive segmented control (`<` Previous day, `<input type="date">`, `>` Next day disabled at Today, `Today` quick reset when on a past/all view, `All` toggle for all-time open/remaining balances, and the live 24-hour `<time>` clock).
  - Defaulted workspace view to `"today"` with immediate refresh on date changes (debounced search unchanged), `dateFilterRef`-bound 10-second polling, clear visual states (`state-info` tint on past dates, `bg-selected` on `All dates`, plus a subtle date pill in the Recent bills header), and preserved Today (`dashboard.workingDate`) as `context.workingDate` for `F10 New bill`.

### Operator retest (do this next)

1. Restart `stall-service` and `pnpm dev:desktop` so the rebuilt `@polivo/contracts`, `@polivo/db-local`, and Electron main process are active.
2. Open the Billing Workspace → header `Working date` defaults to Today (`>` disabled) and filters counts, all 6 cards, and Recent bills to Today.
3. Click `<` or pick an earlier date → pill highlights in blue (`state-info`), **Today** reset appears, and dashboard data filters to that date; pressing `F10 New bill` still posts new bills to Today.
4. Click **All** → shows all-time open/remaining/settled bills across dates; click **Today** → snaps back to Today.

### Verification so far

- Built `@polivo/contracts` and `@polivo/db-local`.
- Integration tests: `pnpm exec vitest run tests/integration/stall-service.billing-staff-dashboard.test.ts` — 4/4 passed.
- Desktop Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff` — 21 files, 149/149 passed.
- Typecheck: `@polivo/stall-service` and `@polivo/desktop` clean; ESLint and Prettier clean on all touched files.
- Live Electron confirmation pending operator (requires restarting `stall-service` + `pnpm dev:desktop`).

## 56. Recent bills shows the three latest lines (2026-12-11) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-11); operator Desktop retest pending  
**Environment** Billing Staff Workspace Recent bills

### Requirement (owner)

Recent bills should show the latest bill lines, and it should show the latest 3.

### Root cause

The table already sliced the dashboard response to 3 rows, but `loadRecentLines` ordered each bill's lines by `line_order ASC`. The first three rows were the earliest lines of the newest finalized bill, so a bill with more than three lines hid the line just entered.

### Fix (code, 2026-12-11)

- `packages/db-local/src/repositories/billing-staff-dashboard.ts`: `loadRecentLines` now orders by `COALESCE(s.finalized_at, s.updated_at) DESC, sl.line_order DESC, sl.id DESC`. The date filter still scopes which lines are eligible. Open drafts stay on the Open cards. Rebuilt `@polivo/db-local`.

### Operator retest (do this next)

1. Restart `stall-service` so the rebuilt `@polivo/db-local` is active.
2. Open the Billing Workspace on Today with a finalized bill that has four or more lines.
3. Recent bills shows that bill's last three lines, newest line first, and no earlier line from that bill until those three are shown.

### Verification so far

- Rebuilt `@polivo/db-local`.
- Integration tests: `pnpm exec vitest run tests/integration/stall-service.billing-staff-dashboard.test.ts` — 5/5 passed, including the newest four-line bill returning lines 4, 3, then 2.
- Desktop Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff/BillingStaffWorkspace.test.tsx` — 26/26 passed.
- ESLint and Prettier clean on touched files.
- Live Electron confirmation pending operator (requires restarting `stall-service`). 


## 57. Temporary party financial finalization, settlement, and code-reuse lock (2026-12-11) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-11); operator Desktop + stall-service restart & retest pending  
**Environment** Billing Staff F10 Buyer Bill, F9 Farmer Bill, Payments/Settlement, and `stall-service`

### Requirement (owner)

Finishing a Buyer Bill with a temporary buyer or temporary farmer previously failed with `"Temporary parties cannot be finalized yet. Use a registered buyer and farmer, or wait for temporary financial linkage."` Temporary buyer and farmer codes must support full bill finalization and payment settlement, remain locked while the bill is incomplete (until buyer cash is cleared in **Received payments** / farmer is paid in **Paid to farmers**), and become reusable for another bill once cleared.

### Fix (code, 2026-12-11)

- `packages/db-local`:
  - Added `ensurePartyAccountOpenedZero` in `repositories/ledger.ts` so temporary walk-in parties automatically receive an idempotent `opened_zero` ledger account without a manual imported opening balance.
  - Added `findUnsettledTemporaryBuyerActivity` (open draft or active `unpaid`/`partially_paid` finalized `trader_bill`) and `findUnsettledTemporaryFarmerActivity` (active `unpaid`/`partially_paid` finalized `farmer_bill`) in `repositories/parties.ts`.
  - Removed the `blocked_temporary_party` eligibility block in `repositories/returns.ts`. Rebuilt `@polivo/db-local`.
- `apps/stall-service`:
  - Added `ensureTemporaryPartyAccountReady`, `assertTemporaryBuyerReusableForNewDraft`, and `assertTemporaryFarmerReusableForDraftLine` in `commands/party-identity.ts`.
  - Auto-opened `opened_zero` accounts on temporary buyer/farmer creation/reuse (`buyer-commands.ts`, `farmer-commands.ts`) and as a fallback in `sale-commands.ts`, `farmer-bill-commands.ts`, `payment-commands.ts`, and `sale-correction-commands.ts` (manual opening-balance writes in `opening-balance-commands.ts` remain blocked with `TEMPORARY_PARTY`).
  - Lifted temporary-party financial blocks in sale finalization, farmer bill preview/issuance, payment preview/posting, and sale corrections, while enforcing the `409 Conflict` code-reuse lock until bills are fully paid.
- `apps/desktop`:
  - Lifted temporary-party finalize, farmer-bill issue, and settlement blocks in `buyer-bill-finalize.ts`, `farmer-bill-issue.ts`, `FarmerBillPopup.tsx` (also passing `classification: "all"` in farmer search so temporary farmers are searchable in F9), and `bill-to-bill-settlement.ts`.

### Operator retest (do this next)

1. Restart `stall-service` and `pnpm dev:desktop` so the rebuilt `@polivo/db-local` and updated `stall-service` are active.
2. Open F10 Buyer Bill, enter a temporary buyer code (e.g., `T1.`) and/or temporary farmer code (e.g., `F1.`), add a line, and click **Finish** → bill finalizes cleanly without the temporary-party error.
3. While `T1.`'s finalized bill is still unpaid or partially paid, try starting a new draft with `T1.` → blocked with a conflict message naming the unsettled bill.
4. Receive full payment for `T1.` (moves to **Received payments** / `fully_paid`) → starting a new bill with `T1.` now succeeds cleanly.
5. Open F9 Farmer Bill for `F1.`, issue the farmer bill → trying to reuse `F1.` on a new draft while unpaid is blocked; once paid in full (**Paid to farmers**), `F1.` can be reused on a new bill.

### Verification so far

- Rebuilt `@polivo/db-local`.
- Integration tests: `pnpm exec vitest run tests/integration/stall-service.party-identity.test.ts tests/integration/stall-service.payments.test.ts` — 2 files, 13/13 passed (covering auto `opened_zero`, temporary finalize, unpaid/partial buyer lock, buyer full-pay unlock & reuse, temporary farmer bill issue, unpaid farmer lock, farmer full-pay unlock & reuse, and manual opening-balance rejection).
- Desktop Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff` — 21 files, 149/149 passed.
- Typecheck: `@polivo/stall-service` and `@polivo/desktop` clean; `@polivo/db-local` tests passed; ESLint clean on all touched files.
- Live Electron confirmation pending operator (requires restarting `stall-service` + `pnpm dev:desktop`).


## 58. Auto-open party accounts on first operational posting & Buyer/Farmer popup UX upgrade (2026-12-11) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-11); operator Desktop + stall-service restart & retest pending  
**Environment** Billing Staff F10 Buyer Bill, F6 Buyer Details, F7 Farmer Details, and `stall-service`

### Requirement (owner)

Finalizing a Buyer Bill with **Amount received today** for a newly registered buyer or farmer failed with `"Buyer account is not ready for operational posting."` Daily market stalls register many new permanent and temporary buyers/farmers, so newly created parties must work immediately on billing without manual opening-balance setup, and the Buyer/Farmer popups (F6, F7, and F10 inline registration) should be fast and easy to use.

### Fix (code, 2026-12-11)

- `apps/stall-service`:
  - Generalized `ensurePartyAccountReadyForPosting` in `commands/party-identity.ts` and wired it into `sale-commands.ts` (`executeFinalizeSale`), `farmer-bill-commands.ts` (`executeIssueFarmerBill` for draft lines), `sale-correction-commands.ts`, and `payment-commands.ts` (`evaluatePayment` / `postPayment`) so any active permanent or temporary party whose account is still `not_opened` automatically completes `opened_zero` inside the operational transaction.
  - Preserved `not_opened` on initial `POST /buyers` and `POST /farmers` creation so ADR 0014 pre-system opening balances remain available before first operational posting.
- `apps/desktop`:
  - `PartyIdentitySelector.tsx`: Upgraded the F10 `"Party not found"` popup with a monospace short-code badge, one-click **"Use as Temporary (`CODE.`)"** button alongside **Save**, and clear amber/neutral **Temporary** vs **Registered** suggestion badges.
  - `PartyDetailsPopup.tsx` (F6 Buyer Details & F7 Farmer Details): Redesigned with a top search bar, segmented `All` / `Registered` / `Temporary` filter tabs, `Active only` / `Active & Inactive` selector, prominent **+ New buyer / farmer** CTA, full clickable directory rows showing Contact/Locality + Type/Status badges, and a clean right-hand quick-create/edit card with a **Registered** vs **Temporary (walk-in)** toggle (auto-appending `.` for temporary codes, Enter-to-save, and removing the redundant bottom selector and stale `"Billing with it stays unavailable"` copy).

### Operator retest (do this next)

1. Restart `stall-service` (`pnpm dev:service`) and `pnpm dev:desktop`.
2. In F10 Buyer Bill, type a brand-new buyer code (not yet registered) → popup offers **Save** (Registered) or **Use as Temporary (`CODE.`)**; add a line, click **Finish**, enter **Amount received today**, and click **Confirm Finish** → finalizes and posts the cash receipt immediately with no `"account is not ready"` error.
3. Open **F6 Buyers** or **F7 Farmers** → switch between **All / Registered / Temporary**, click any row to inspect/edit, or use the right-hand **New buyer / farmer** card to create a Registered or Temporary party directly.

### Verification so far

- Integration tests: `pnpm exec vitest run tests/integration/stall-service.party-identity.test.ts tests/integration/stall-service.accounts-openings.test.ts tests/integration/stall-service.payments.test.ts` — 3 files, 17/17 passed (including newly registered permanent buyer/farmer auto-opening on finalize + immediate cash receipt).
- Desktop Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff` — 22 files, 150/150 passed (including new `PartyDetailsPopup.test.tsx`).
- Typecheck: `@polivo/stall-service` and `@polivo/desktop` clean; ESLint clean on all touched files.
- Live Electron confirmation pending operator (requires restarting `stall-service` + `pnpm dev:desktop`).

## 59. Farmer Bill Issue Bill click does nothing (2026-12-11) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-11); operator Desktop retest pending  
**Environment** Billing Staff F9 Farmer Bill

### Requirement (owner)

Clicking **Issue Bill** on the Farmer Bill popup did nothing. The preparation screen stayed in place and the action controls locked.

### Root cause

**Issue Bill** previews the selection and switches to the **Review farmer bill** screen. The source-line reload effect ran for every view except the issued bill, so entering review immediately called `listSales` again. That reload cleared `preview` and `confirmSummary` while `viewMode` stayed `"confirm"`. The review screen only renders when all three are set, so the popup fell back to the preparation layout with mutations still blocked.

### Fix (code, 2026-12-11)

- `FarmerBillPopup.tsx`: Reload eligible source lines only while `viewMode === "preparation"`. Confirm, pending, and outcome-unknown no longer wipe the review. **Back to Preparation** still refreshes the list. **Issue Bill** shows **Reviewing…** and stays disabled while the preview request is in flight.

### Operator retest (do this next)

1. Reload the desktop app (`pnpm dev:desktop`). Stall-service does not need a restart for this fix.
2. Open F9, select a farmer with unbilled lines, and click **Issue Bill**. The button shows **Reviewing…**, then **Review farmer bill** stays on screen with **Confirm Issue** enabled.
3. Click **Back to Preparation**. **Issue Bill** is enabled again and the source lines remain editable.
4. Click **Issue Bill**, then **Confirm Issue**, to issue the bill.

### Verification so far

- Desktop Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff/farmer-bill-popup.test.tsx` — 4/4 passed, including the review screen surviving the post-click sales reload and **Back to Preparation** re-enabling **Issue Bill**.
- ESLint and Prettier clean on `FarmerBillPopup.tsx` and `farmer-bill-popup.test.tsx`.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 60. Farmer Bill has no visible advance payment (2026-12-11) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-11); operator Desktop retest pending  
**Environment** Billing Staff F9 Farmer Bill

### Requirement (owner)

The Farmer Bill had no visible place to record an advance payment.

### Root cause

The preparation screen's action rail had no advance control. **Record advance** existed only after the bill was issued, as a half-width extra-small button, and the settlement screen itself required an issued bill. An unallocated farmer advance does not need a bill.

### Fix (code, 2026-12-11)

- `FarmerBillPopup.tsx`: Added a full-width **Record advance** button on the preparation rail. With a selected farmer and `payments.pay_farmer`, it opens the existing unallocated `farmer_advance` flow (`focusBillId` null). Close or a successful post returns to preparation; posting does not issue a bill. On the issued bill, **Record advance** and **Apply advance** are full-width buttons. Without the pay capability the button stays visible and disabled.

### Operator retest (do this next)

1. Reload the desktop app (`pnpm dev:desktop`). Stall-service does not need a restart for this fix.
2. Open F9 and select a farmer. **Record advance** is on the action rail before issuing.
3. Click it, enter an advance amount, and use **Back** to return to the same preparation screen. Posting the advance does not issue the bill.
4. After **Confirm Issue**, **Record advance** and **Apply advance** are full-width buttons on the issued bill.

### Verification so far

- Desktop Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff/farmer-bill-popup.test.tsx` — 5/5 passed, including preparation **Record advance** opening **Advance amount (Rs.)** and the issued-bill buttons staying full width.
- ESLint and Prettier clean on `FarmerBillPopup.tsx` and `farmer-bill-popup.test.tsx`.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).


## 61. Buyer Bill and Farmer Bill tables show latest bill line on top (2026-12-11) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-11); operator Desktop + stall-service restart & retest pending  
**Environment** Billing Staff F10 Buyer Bill (Draft & Posted tables), F9 Farmer Bill (Eligible source lines & Issued bill lines tables), and `stall-service`

### Requirement (owner)

Both the Farmer Bill table and Buyer Bill table should display the latest bill line at the top.

### Root cause

- `BuyerBillPopup.tsx` rendered both Draft `lines` and `postedBill.lines` in ascending `lineOrder`, placing each newly added line at the bottom.
- `packages/db-local/src/repositories/farmer-bills.ts` ordered both `listFarmerSaleLines` and `listFarmerPendingDraftLines` with `sl.line_order ASC, sl.id ASC`, and `apps/stall-service/src/http/farmer-billing-routes.ts` appended open draft lines after all finalized lines on `GET /farmer-sales`, burying freshly entered Buyer Bill draft lines at the bottom of F9.
- `FarmerBillPopup.tsx` rendered `issuedBill.lines` in ascending `lineOrder`.

### Fix (code, 2026-12-11)

- `packages/db-local/src/repositories/farmer-bills.ts`: Selected internal `lineOrder` (`sl.line_order`) and `activityAt` (`COALESCE(s.finalized_at, s.updated_at)` / `s.updated_at`) and updated `listFarmerSaleLines` and `listFarmerPendingDraftLines` to sort newest-first (`sl.line_order DESC, sl.id DESC`). Rebuilt `@polivo/db-local`.
- `apps/stall-service/src/commands/farmer-bill-commands.ts` & `apps/stall-service/src/http/farmer-billing-routes.ts`: Forwarded internal `lineOrder` and `activityAt` for draft lines and merged finalized + draft rows on `GET /farmer-sales` (`offset === 0`) sorted together by `(businessDate DESC, activityAt DESC, lineOrder DESC, saleLineId DESC)`.
- `apps/desktop/src/renderer/src/billing-staff/BuyerBillPopup.tsx`: Rendered both Draft lines and Posted bill lines tables using `[...lines].reverse()` / `[...postedBill.lines].reverse()` while keeping canonical ascending `line_order` intact for persistence, last-line recall, sync, and printing.
- `apps/desktop/src/renderer/src/billing-staff/FarmerBillPopup.tsx`: Rendered Issued farmer bill lines using `[...issuedBill.lines].reverse()` while Preparation renders the newest-first `/farmer-sales` feed with `focusIndex` starting at row 0.

### Operator retest (do this next)

1. Restart `stall-service` (`pnpm dev:service`) and reload `pnpm dev:desktop`.
2. Open F10 Buyer Bill, add 2+ lines → each newly added line appears immediately at the top of the Draft lines table; finalize the bill → the Posted bill table also shows the latest line at the top.
3. Open F9 Farmer Bill for a farmer with multiple lines (including open Buyer Bill draft lines and finalized lines) → the most recently entered line appears at the top of Eligible farmer source lines; issue the bill → the Issued farmer bill table also shows the latest line at the top.

### Verification so far

- Rebuilt `@polivo/db-local`.
- Integration tests: `pnpm exec vitest run tests/integration/stall-service.farmer-billing.test.ts` — 4/4 passed (including multi-line `line_order DESC` and draft-vs-finalized recency ordering on `GET /farmer-sales`).
- Desktop Vitest: `pnpm --filter @polivo/desktop exec vitest run src/renderer/src/billing-staff` — 22 files, 155/155 passed (including newest-first assertions for Buyer Bill Draft/Posted and Farmer Bill Issued tables).
- Typecheck: `@polivo/stall-service` and `@polivo/desktop` clean; ESLint and Prettier clean on all touched files.
- Live Electron confirmation pending operator (requires restarting `stall-service` + reloading `pnpm dev:desktop`).


## 62. Temporary buyer Add line blocked by open-draft reuse lock (2026-12-14) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-14); operator Desktop retest pending  
**Environment** Billing Staff F10 Buyer Bill with temporary buyers

### Symptom (owner)

Adding a line on Buyer Bill for temporary buyer `gh.` showed:

> Temporary buyer gh. already has an open draft (D-00019). Complete or abandon it before starting another bill.

### Root cause

Issue #57 held temporary codes until settled, but an **open draft** was treated as a hard reuse block. Blank F10 tabs (`forceNew`) called `createDraft` with `saleId === null`; `assertTemporaryBuyerReusableForNewDraft` found `D-00019` (any date) before the normal one-open-bill check and returned a message the UI could not recover from when date-scoped `listDrafts` missed that draft. Continuing the same open draft is the correct path.

### Fix (code, 2026-12-14)

- `apps/stall-service/src/commands/party-identity.ts`: Open-draft conflicts now throw `OPEN_WORKING_BILL_CONFLICT_MESSAGE` (reopenable). Hard lock remains only for unsettled finalized trader bills.
- `BuyerBillPopup.tsx` / `buyer-bill-draft.ts`: Temporary buyers reopen any-date open drafts on select; create-conflict recovery reopens across dates, merges server lines with the pending new line, and `updateDraft`s so Add line persists. `pickOpenWorkingDraft(null)` + `mergeReopenedDraftLines` helpers added.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop` (restart `stall-service` if it was already running with the old assert).
2. Open F10 New bill, select temporary buyer `gh.` that already has open draft `D-00019` (any date) → existing draft opens; Add line saves onto that draft with no "Complete or abandon" error.
3. Confirm an unpaid finalized temporary buyer bill still blocks starting a *new* draft until fully paid.

### Verification so far

- Integration: `stall-service.party-identity.test.ts` — 5/5 passed (including reopenable open-draft conflict + same-draft update).
- Desktop Vitest: `billing-staff` — 23 files / 164 passed (temp any-date reopen + create-conflict merge save).
- Typecheck: `@polivo/desktop` and `@polivo/stall-service` clean.
- Live Electron confirmation pending operator.

## 63. Billing workspace keyboard: Shift handoff to side lists (2026-12-14) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-14); operator Desktop retest pending  
**Environment** Billing Staff three-pane workspace (Buyer / middle bill / Farmer)

### Requirement (owner)

- Stop ←/→ cycling the three panes; keep the middle bill as the normal focus home.
- **Shift** on a Buyer Bill clears the buyer and focuses the **left** Buyer Drafts list so ↑/↓ browse and Enter loads a bill.
- Same for Farmer Bill → clear farmer and focus the **right** Unpaid list.
- ←/→ only move between tabs **inside** the focused side pane (Buyer: Drafts / Remaining / Received; Farmer: Unpaid / Remaining / Paid).

### Fix (code, 2026-12-14)

- `BillingStaffWorkspace.tsx`: Removed buyer↔workspace↔farmer arrow cycling. ←/→ now cycle `buyerListTab` / `farmerListTab` only when that side is focused. Added `shiftToSideList(side)` (sets section + primary tab + DOM focus on the side pane). Opening a bill still returns focus to the middle workspace.
- `BuyerBillPopup.tsx` / `App.tsx`: After Shift (button or bare Shift), call `onShiftToSideList("buyer")`. Empty-buyer Shift still loads the inline draft carousel when no handoff callback is wired.
- `FarmerBillPopup.tsx` / `App.tsx`: Added Shift button + bare Shift (`shiftFarmer`) that clears the farmer and calls `onShiftToSideList("farmer")`.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`.
2. Open F10, select a buyer, press **Shift** (or the Shift button) → buyer clears; left Buyer Drafts is focused; ↑/↓ move the list; Enter opens the bill in the middle.
3. With the left pane focused, ←/→ switch Drafts ↔ Remaining ↔ Received (not the three panes).
4. Open F9, select a farmer, press **Shift** → farmer clears; right Unpaid list is focused; same ↑/↓ / Enter / ←/→ tab behavior.
5. Confirm middle bill stays focused by default and ←/→ do nothing at workspace level until a side pane is focused (or Shift hands off).

### Verification so far

- Desktop Vitest: `billing-staff` — 23 files / 169 passed (side-tab arrows, Shift → buyer list handoff, farmer Shift + `onShiftToSideList`).
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator.

## 64. Side-pane ↑/↓ bill browse after Shift (2026-12-14) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-14); operator Desktop retest pending  
**Environment** Billing Staff three-pane workspace side lists (Buyer Drafts, etc.)

### Symptom (owner)

Up/Down arrows should move through each bill inside a side tab (example: Buyer Drafts), but after Shift the list looked focused while arrows did nothing.

### Root cause

↑/↓ only run when `focusedSection` is buyer/farmer **and** the event target is not an editable field. Buyer Shift called `resetToBuyerSelect()` → `setFocusTarget("buyer")`, which refocused the middle Buyer short code INPUT and raced (and usually beat) `shiftToSideList`’s deferred row focus. The pane could show `data-focused="true"` while ↑/↓ were blocked by `isEditableTarget`, or stolen by the in-popup draft carousel. Selection index also reset to 0 on every dashboard poll.

### Fix (code, 2026-12-14)

- `BuyerBillPopup.tsx`: When `onShiftToSideList` is set, Shift clears the buyer **without** focusing the short-code INPUT; empty-buyer Shift only hands off to the side list.
- `BillingStaffWorkspace.tsx`: `focusSideListPane` blurs outside editables and focuses the selected row by id; ↑/↓ and side-pane mousedown keep DOM focus on the highlighted row; selection is preserved by stable `controlId` across dashboard refresh (reset to 0 only on list-tab change).

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`.
2. Open F10, select a buyer, press **Shift** → left Buyer Drafts row has keyboard focus (not the buyer input).
3. Press ↓ / ↑ → highlight moves through each draft bill; Enter opens the selected bill in the middle.
4. Click the left pane (or Farmer pane after F9 Shift) and confirm ↑/↓ still browse that tab’s rows.

### Verification so far

- Desktop Vitest: `billing-staff` — 23 files / 170 passed (Shift row focus + ↑/↓ / Enter on Buyer Drafts).
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator.

## 65. ←/→ cycle middle Open bills tabs (2026-12-14) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-14); operator Desktop retest pending  
**Environment** Billing Staff middle Open bills tab strip

### Requirement (owner)

Left/Right arrows already cycle tabs inside the focused side pane. They should also move between middle **Open bills** tabs when the workspace section is focused.

### Fix (code, 2026-12-14)

- `billing-workspace-tabs.ts`: Added `stepBillTab(state, prev|next)` with wrap-around.
- `BillingStaffWorkspace.tsx`: When `focusedSection === "workspace"` and the target is not editable, ←/→ call `stepBillTab` and reset tab layers (same as clicking a tab). Side-pane ←/→ behavior unchanged. Editable fields still skip so caret / draft carousel keep working.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`.
2. Open two buyer bills (F10 twice) so two Open bills tabs are visible.
3. Click the middle workspace (not an input) → press ← / → → active Open bills tab switches and wraps.
4. Confirm Buyer Drafts / Farmer list tabs still use ←/→ only while that side pane is focused.

### Verification so far

- Desktop Vitest: `billing-staff` — 23 files / 172 passed (`stepBillTab` wrap + middle Open bills ←/→).
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator.

## 66. Conflict-free Billing Staff keyboard layout (2026-12-14) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-14); operator Desktop retest pending  
**Environment** Billing Staff three-pane workspace (Buyer / middle Open bills / Farmer)

### Requirement (owner)

Unify chrome keys without conflicts:

| Key | Job |
|-----|-----|
| **Shift** | Move between the three **sections** (Buyer / middle / Farmer) |
| **← / →** | Move between **tabs inside** the focused section |
| **↑ / ↓** | Move through **items inside** the active tab (side lists only; middle leaves bill internals alone) |

Middle bill remains the primary work surface for typing. Party-clear Shift on a selected buyer/farmer still hands off to that side list.

### Root cause (pre-fix)

- Shift only cleared party → side list; it never cycled Buyer ↔ middle ↔ Farmer.
- `focusedSection` went stale when focus moved into the middle bill (tabbing / clicking), so ←/→ could still change **side** tabs.
- Empty-buyer Open drafts carousel reused the same arrows as side-list browse and Open bills tabs.

### Fix (code, 2026-12-14)

- `billing-workspace-keyboard.ts`: Section cycle order, chrome arrow routing, editable detection, `data-section` focus mapping.
- `BillingStaffWorkspace.tsx`: `focusin` syncs `focusedSection` from `[data-section]`; bare Shift (outside bill root / editables) advances sections; empty-bill Shift cycles via `onShiftSectionCycle`.
- `BuyerBillPopup.tsx` / `FarmerBillPopup.tsx` / `App.tsx`: `data-billing-bill-root`, party-clear vs section-cycle Shift, carousel arrows gated when `onShiftToSideList` is wired.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`.
2. Click Buyer Drafts → bare **Shift** → middle Open bills chrome focused; Shift again → Farmer Unpaid; Shift again → Buyer Drafts.
3. Open two buyer bills → focus middle (not an input) → ←/→ cycle Open bills only.
4. Click left pane → ←/→ cycle Buyer list tabs; ↑/↓ browse rows; Enter opens → middle focused.
5. Select a buyer on F10 → **Shift** still clears and lands on Buyer Drafts (party-clear).
6. With empty buyer short code focused, confirm Open drafts carousel arrows do **not** steal ←/→/↑/↓ (browse drafts from the left list instead).

### Verification so far

- Desktop Vitest: `billing-staff` — 24 files / 178 passed (section cycle router, focusin sync, Shift from side list → workspace, carousel gate).
- Typecheck: `@polivo/desktop` renderer (`tsconfig.web.json`) clean.
- Live Electron confirmation pending operator.

## 67. Open bills tabs show party short codes (2026-12-14) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-14); operator Desktop retest pending  
**Environment** Billing Staff middle Open bills tab strip

### Requirement (owner)

Middle section Open bills tabs should show the **buyer code or farmer code** as well as the draft/bill label.

### Root cause

`billTabTitle` only used `draftReference` or generics (`New buyer bill`, …). `PopupContext` had `partyId` but no short code, and side-list opens did not pass `partyShortCode` into the tab.

### Fix (code, 2026-12-14)

- `PopupContext.partyShortCode` + `billTabTitle` format `KA · D-00012` / code-only / ref-only.
- Side-list open paths seed `partyShortCode` into bill tab context.
- `onBillTabMetaChange` from Buyer/Farmer bills keeps the active tab title live when a party is selected or cleared.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`.
2. Open a Buyer Drafts row for `KA` / `D-00012` → Open bills tab reads `KA · D-00012`.
3. F10 blank tab → select buyer `KA` → tab becomes `KA` (then includes draft ref once a draft exists).
4. Open a Farmer Unpaid / issued bill → tab shows farmer short code with the farmer bill label.
5. Shift-clear party → code drops from the tab title.

### Verification so far

- Desktop Vitest: `billing-staff` — 24 files / 180 passed (title format + seeded Open bills label + live retitle).
- Typecheck: `@polivo/desktop` renderer (`tsconfig.web.json`) clean.
- Live Electron confirmation pending operator.

## 68. Section nav key: Ctrl+Left/Right instead of bare Shift (Sticky Keys) (2026-12-14) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-14); operator Desktop retest pending  
**Environment** Billing Staff three-pane workspace on Windows

### Symptom (owner)

Using **Shift** to move between Buyer / middle / Farmer sections triggers the Windows **Sticky Keys** dialog ("press the SHIFT key 5 times"), stealing focus from Polivo. Owner asked for a better section key / UX.

### Root cause

#66 bound **bare Shift** to cycle the three sections. Rapid hops hit Windows' accessibility shortcut. That is an OS conflict, not a Polivo crash.

### Fix (code, 2026-12-14)

- **Ctrl+Left / Ctrl+Right** cycle sections (wrap); bare Shift no longer moves sections.
- Bare **Shift** (and the Shift button) still **party-clear** to matching side list only.
- Empty-party bare Shift is a no-op in workspace mode (use Ctrl+arrows for sections).
- Plain Left/Right still cycle tabs inside the focused section; Up/Down still browse side lists.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`.
2. Focus Buyer Drafts then Ctrl+Right to middle Open bills; Ctrl+Right to Farmer; Ctrl+Left wraps back.
3. Press bare **Shift** several times on a side list — no Sticky Keys; section stays put.
4. Select a buyer on F10 then **Shift** still clears and lands on Buyer Drafts.
5. Confirm plain Left/Right still switch list tabs / Open bills tabs when that section is focused.

### Verification so far

- Desktop Vitest: `billing-staff` — 24 files / 180 passed (Ctrl+arrow section cycle; bare Shift side-list no-op; empty farmer Shift no-op).
- Typecheck: `@polivo/desktop` renderer (`tsconfig.web.json`) clean.
- Live Electron confirmation pending operator.

## 69. Ctrl+Left/Right section cycle while typing in bill inputs (2026-12-14) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-14); operator Desktop retest pending  
**Environment** Billing Staff three-pane workspace after opening a buyer draft

### Symptom (owner)

Ctrl+Left/Right moves sections correctly. Opening a buyer from Drafts focuses the next line to type (good). After that, Ctrl+Left/Right no longer moves the section.

### Root cause

The Ctrl+Left/Right handler in `BillingStaffWorkspace` returned early when `isEditableKeyboardTarget` was true, so focus in a bill line INPUT blocked section chrome.

### Fix (code, 2026-12-14)

- Ctrl+Left/Right always cycles sections (including when focus is in an INPUT).
- Plain Left/Right / Up/Down still skip editables so caret and list chrome stay correct.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`.
2. Ctrl+Right into the middle pane, open a Buyer Drafts row, line entry input is focused.
3. Press **Ctrl+Right** / **Ctrl+Left** — section still cycles (Farmer / Buyer / middle).
4. Confirm typing Left/Right in an input does not steal section tabs.

### Verification so far

- Desktop Vitest: `BillingStaffWorkspace` Ctrl+arrows while INPUT focused — passed; renderer typecheck clean.
- Live Electron confirmation pending operator.

## 70. Middle section focuses Farmer short code on working bill (2026-12-14) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-14); operator Desktop retest pending  
**Environment** Billing Staff three-pane workspace after Ctrl+←/→ into Open bills

### Symptom (owner)

Ctrl into the middle section left focus on Open bills chrome (tab button). On a working buyer bill the operator could not start typing the next line until they clicked Farmer short code.

### Root cause

`shiftSectionCycle` → workspace called `focusWorkspaceChrome()`, which focused `#billing-bill-tab-…` (or the pane). It never asked the active bill to focus its entry field. Opening a draft from the list already focused farmer via bill internals; re-entering middle via Ctrl+arrows did not.

### Fix (code, 2026-12-14)

- Workspace `billEntryFocusRef` + `onRegisterEntryFocus` from the active bill tab.
- Landing on workspace prefers the registered entry focus (deferred); else tab-chrome fallback.
- Buyer draft: buyer selected → Farmer short code; no buyer yet → Buyer short code.
- Farmer preparation: Farmer short code when no farmer selected yet (same start-working intent).

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`.
2. Open a working buyer bill with a buyer selected → Ctrl to Farmer pane → Ctrl back to middle → Farmer short code is focused (not the Open bills tab).
3. Blank F10 with no buyer → Ctrl away and back → Buyer short code focused.
4. Posted / no-entry bills still land on tab chrome as before.

### Verification so far

- Desktop Vitest: `BillingStaffWorkspace` “Ctrl back to middle… focuses Farmer short code” — passed; renderer typecheck clean.
- Live Electron confirmation pending operator.

## 71. Buyer bill date-only chrome; drop Shift button (2026-12-14) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-14); operator Desktop retest pending  
**Environment** Billing Staff Buyer Bill top bar

### Symptom (owner)

Draft details chrome showed draft ref (`D-00024`), date picker/stepper, **Today**, and **Bills** with a count. Buyer short-code chip also had a visible **Shift** button. Owner asked to keep bill date only (no picker) and remove Shift from that section.

### Root cause

Top-bar Draft details was a full date-filter + finder entry cluster; party-clear was exposed as both a chip button and keyboard Shift.

### Fix (code, 2026-12-14)

- Replaced Draft details with a read-only `<time>` bill date (draft business date, else working date).
- Removed date picker, Today, Bills, and draft-ref pill from the buyer bill top bar.
- Locked Open drafts / Purchase history / Bills finder listing to working date (Today).
- Removed the Shift button beside Change; bare keyboard Shift party-clear remains.
- Bills finder dialog still opens from the empty-buyer Open drafts control.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`.
2. Open a buyer bill → top bar shows only the bill date (no D-ref / date picker / Today / Bills).
3. Buyer chip has Change only (no Shift button); bare **Shift** still clears the buyer.
4. Purchase history stays on Today; draft browse is the left Buyer Drafts list (in-bill Open drafts removed in #72).

### Verification so far

- Desktop Vitest: `buyer-bill-shift` 10/10; `BillingStaffWorkspace` Shift-via-keyboard cases passed; renderer typecheck clean.
- Live Electron confirmation pending operator.

## 72. Drop Open drafts carousel; bill number on top (2026-12-14) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-14); operator Desktop retest pending  
**Environment** Billing Staff Buyer Bill top bar

### Symptom (owner)

After #71, empty-buyer state still showed **Open drafts (N)** with carousel arrows (and Bills finder behind it). Draft/bill number was missing from the top strip (date-only).

### Root cause

In-bill recent-drafts carousel remained as a second draft-browse path beside the left Buyer Drafts list; bill number was removed with the old Draft details cluster.

### Fix (code, 2026-12-14)

- Removed Open drafts carousel UI, carousel keyboard on buyer input, and the Bills finder dialog/state.
- Top identity block: primary mono bill number (`D-00024` / posted bill number / `New`) with secondary read-only date.
- Draft browse stays on the left Buyer Drafts list.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`.
2. Open a blank buyer bill → top shows **New** + date; no Open drafts (N) control.
3. Select a buyer / open a draft → top shows `D-…` + date.
4. Confirm left Buyer Drafts still opens bills; keyboard Shift still clears the buyer.

### Verification so far

- Desktop Vitest: `buyer-bill-shift` 10/10; renderer typecheck clean.
- Live Electron confirmation pending operator.


## 73. New day starts a new bill when a draft already exists (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop + stall-service restart & retest pending  
**Environment** Billing Staff new Buyer Bill (F10) and new Farmer Bill (F9)

### Symptom (owner)

Today had no bill yet. Typing `gh.` and Enter on a new buyer bill opened the previous day's draft. A new day should still start a new bill when a draft already exists for that buyer. The same rule should apply to farmers.

### Root cause

Issue #62 reopened **any** open draft for a temporary buyer, with no working-date filter. `commitBuyer` listed drafts without `businessDate`, and `assertTemporaryBuyerReusableForNewDraft` treated every open draft as the same-day conflict, so a later day's create was pulled back onto yesterday's draft.

### Fix (code, 2026-12-16)

- `BuyerBillPopup.tsx`: Buyer select and create-conflict recovery look up drafts for the working date only. A previous-day draft stays closed; Enter starts a blank **New** bill for today. The same day still reopens that day's draft.
- `party-identity.ts`: An open draft no longer blocks a temporary buyer. Same-day duplicates stay on `findOpenSaleDraftId`. An unpaid or partly paid finalized bill still blocks reuse until it is fully received.
- `parties.ts`: Unsettled finalized bills are reported before open drafts, so a draft cannot hide an unpaid posted bill.
- Farmer Bill already starts preparation for the selected working date and does not open yesterday's issued bill. A regression test locks that: today's source-line request only, no `getBill` for yesterday.

### Operator retest (do this next)

1. Restart `stall-service`, then reload `pnpm dev:desktop`.
2. New buyer bill, type `gh.` (a buyer whose only open draft is from a previous day), Enter → top shows **New** and today's date, not yesterday's `D-` number.
3. Add a line and save. Type `gh.` again the same day → today's draft reopens with that line.
4. Open yesterday from Buyer Drafts on that date → yesterday's lines are still there.
5. New farmer bill, type a farmer who has yesterday's unissued lines or an unpaid bill → preparation stays on today and does not open yesterday's issued bill.

### Verification so far

- Integration: `stall-service.party-identity.test.ts` — 5/5 passed (later-day create 201, same-day create 409, earlier draft still updates, unpaid finalized bill still 409 with the settlement message).
- Desktop Vitest: `buyer-bill-shift`, `buyer-bill-draft`, `farmer-bill-popup` — 3 files / 39 passed.
- Typecheck: `@polivo/desktop` and `@polivo/stall-service` clean. Rebuilt `@polivo/db-local`.
- Live Electron confirmation pending operator (restart `stall-service`, then reload `pnpm dev:desktop`).

## 74. Unissued farmer row opens a blank farmer bill (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff right Farmer list, Unpaid tab, unissued row

### Symptom (owner)

Selecting the right-pane farmer row `gh` / `Unissued · 6 lines` opened a farmer bill that did not show that farmer or those lines.

### Root cause

The row passed the farmer id into the new tab. Before `polivoFarmers.get` finished, the farmer bill title effect published `partyId: null`. That patch replaced the tab context, cancelled the fetch, and left preparation on an empty short-code field, so the unissued lines never loaded.

### Fix (code, 2026-12-16)

- `FarmerBillPopup.tsx`: The title effect waits until a farmer or an issued bill is loaded. A null farmer no longer clears the id that opened the tab.
- `BillingStaffWorkspace.tsx`: Click and Enter on a farmer unissued row pass `Unissued · N lines` as the tab label. The row business date was already the working date, so the source list is that day only.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. On the right Farmer list, click `gh` / `Unissued · 6 lines`.
3. The open tab reads `gh · Unissued · 6 lines`, the farmer chip shows `gh`, and those lines are in the preparation table.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` and `BillingStaffWorkspace` — 2 files / 46 passed (farmer id kept until load; unissued row opens with farmer, label, and date).
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 75. Edit a draft line from the farmer bill (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff farmer bill preparation

### Symptom (owner)

The farmer bill could not be edited. A source line should open an edit view in the same frame as Return and Bill-to-bill.

### Root cause

Preparation only selected source lines. Posted buyer sales and issued farmer bills stay immutable. A line that is still on an open buyer draft had no path from this screen into the existing draft update.

### Fix (code, 2026-12-16)

- `FarmerBillPopup.tsx`: **Edit line** opens a nested view for the focused source row. Back and Esc return to preparation and do not close the tab. Shift, Return, Pay, and Record advance keep their own guards.
- `FarmerDraftLineEdit.tsx`: A draft line loads that buyer draft and can change vegetable, package, gross kg, price, package qty, and man rent. Save sends `updateDraft` for that line and writes every other line on the draft back unchanged. The farmer on the line stays the farmer already stored. A posted source shows a lock and does not call `updateDraft`. Issued `F-` bills are unchanged.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. Open an unissued farmer row that includes a draft source. **Edit line**, change gross kg, **Save line**. The table reloads, and the buyer draft for that day has the new weight.
3. **Edit line** on a posted buyer source. The view explains the line is not changed here. History (F8) remains the correction path.
4. On an issued farmer bill, Return and Pay farmer still open, and there is no Edit line action.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` 16/16 (draft save keeps the other line, conflict does not refresh, posted source does not call `updateDraft`, Shift inside Edit line does not clear the farmer, missing `bills.edit_draft` cannot save, Return and Pay farmer still open). `BillingStaffWorkspace` 37/37.
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 76. Edit line opens over the farmer bill (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff farmer bill preparation

### Symptom (owner)

Edit line replaced the farmer bill. It should open as a popup, with the bill still on screen.

### Root cause

Issue #75 mounted the edit form in place of preparation, the same takeover used by Return and Bill-to-bill.

### Fix (code, 2026-12-16)

- `FarmerBillPopup.tsx`: **Edit line** opens a dialog over preparation. Esc and Back close the dialog and leave the farmer tab open. Shift still does not clear the farmer while the dialog is open.
- `FarmerDraftLineEdit.tsx`: The form sizes to the dialog. Draft save, the posted-source lock, and issued farmer bills are unchanged.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. On a farmer bill, **Edit line**. The form opens over the source table.
3. Save a draft line. The dialog closes and the table reloads.
4. **Edit line** on a posted source shows the lock only. Esc returns to the same bill.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` 16/16 (preparation stays mounted behind the dialog; Escape closes the dialog; Shift does not clear the farmer; draft save, conflict, posted lock, and issued Return / Pay still hold).
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 77. Edit the buyer from the farmer bill (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff farmer bill, Edit line dialog

### Symptom (owner)

The buyer should also be editable from the farmer bill.

### Root cause

Edit line could change vegetable, package, weight, price, quantity, and man rent, then always sent the loaded buyer back. The buyer is stored once on the draft (`traderId`), so the dialog had no way to choose a different buyer.

### Fix (code, 2026-12-16)

- `FarmerDraftLineEdit.tsx`: A draft line shows the buyer short-code chip. **Change** opens the buyer selector inside this dialog. Save sends the selected buyer. That moves the whole draft, including lines for other farmers. If that buyer already has an open draft on the same date, the dialog shows the conflict and writes nothing. Missing `parties.register_edit` leaves the chip read-only. A posted source stays locked and does not call `updateDraft`.
- `FarmerBillPopup.tsx`: Passes `canManageParties` into the dialog. Issued farmer bills are unchanged.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. On a draft source, **Edit line**, **Change** the buyer, and save. That draft, including its other lines, belongs to the new buyer.
3. If that buyer already has an open draft today, the dialog shows the conflict and leaves both drafts as they were.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` 18/18 (choosing another buyer sends that `traderId` and keeps both lines; a same-day conflict stays on the dialog and does not refresh; a posted source still does not call `updateDraft`).
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 78. Click a farmer line to update it (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff farmer bill preparation

### Symptom (owner)

Clicking a farmer bill line should open the update popup, with the buyer bill's update behavior.

### Root cause

A click on a source line only moved the row highlight. The update popup opened from the rail **Edit line** button, and it did not focus the column that was clicked. Enter in a number field did not save.

### Fix (code, 2026-12-16)

- `FarmerBillPopup.tsx`: A single click on a source cell opens the Edit line popup and focuses that column. Buyer focuses the buyer short code (or **Gross kg** when party registration is missing). Vegetable focuses the vegetable field. Net kg, Gross amount, Farmer net, Source bill, Sale date, and Commission focus **Gross kg**. Price and Net price focus **Price / kg**. Bags focuses **Package qty**. The checkbox still only selects the line. The rail **Edit line** button still opens the focused row on **Gross kg**. A posted source still opens the lock. Issued farmer bills are unchanged.
- `FarmerDraftLineEdit.tsx`: After the draft loads, the chosen field is focused and selected. Enter in **Gross kg**, **Price / kg**, **Package qty**, or **Man rent** saves the line. An invalid value stays on the dialog. Enter in the vegetable and buyer fields keeps their own behavior.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. On a draft source, click the price cell. The popup opens with **Price / kg** selected. Change it and press Enter.
3. Click the checkbox. The line is selected for Issue Bill, and the popup stays closed.
4. Click a posted source. The lock is shown, and the line is not saved.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` 21/21 (a price click focuses **Price / kg** and Enter saves; the checkbox does not open the popup; a posted line click shows the lock and does not call `updateDraft`).
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 79. Open the farmer update popup on double-click (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff farmer bill preparation

### Symptom (owner)

The update popup should open when a farmer source line is double-clicked.

### Root cause

Issue #78 opened the Edit line popup on a single click, so highlighting a line and updating it were the same gesture.

### Fix (code, 2026-12-16)

- `FarmerBillPopup.tsx`: A single click on a source cell only highlights the row. A double-click opens the Edit line popup and focuses that column, with the same column mapping as #78. The checkbox still only selects the line, including on a double-click. The rail **Edit line** button, the posted-source lock, and issued farmer bills are unchanged.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. On a draft source, click a line once. The row highlights and the popup stays closed.
3. Double-click the price cell. The popup opens with **Price / kg** selected. Change it and press Enter.
4. Double-click a posted source. The lock is shown, and the line is not saved.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` 22/22 (a single click highlights the row and leaves the popup closed; a price double-click focuses **Price / kg** and Enter saves; a posted double-click shows the lock and does not call `updateDraft`).
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 80. Keep the close X on the edit popup (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff farmer bill, Edit line dialog

### Symptom (owner)

The Back button on the update popup covered the close X. The X should stay.

### Root cause

The Edit line header put **Back** in the same top-right corner as the dialog close X.

### Fix (code, 2026-12-16)

- `FarmerDraftLineEdit.tsx`: Removed **Back** from the draft form and the posted-source lock. The dialog X remains, with space so the title does not run under it. Esc still closes the popup. The farmer bill rail **Back** is unchanged.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. Double-click a source line. The popup shows the X and no Back button.
3. The X and Esc both return to the farmer bill.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` 22/22 (the edit popup has **Close** and no **Back**; Shift inside the popup still does not clear the farmer).
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 81. Match the side lists to payment state (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff buyer and farmer side lists

### Symptom (owner)

Buyer Draft, Remaining, and Received, and farmer Unpaid, Remaining, and Paid, did not follow how a bill is paid. An unpaid buyer bill sat with working drafts. A half-paid bill appeared on both the paid list and the remaining list. The farmer middle list showed a half-paid bill's balance instead of an advance that can still be applied.

### Root cause

The dashboard put unpaid finalized buyer bills on the draft card, put half-paid bills on both the paid and remaining cards, and used the farmer remaining card for a bill balance rather than an unapplied farmer payment.

### Fix (code, 2026-12-16)

- Buyer tabs are **Draft** / **Credit** / **Complete**. Draft is open drafts only. Credit is finalized bills that are unpaid or half-paid. Complete is fully paid bills only. A bill is on one list.
- Farmer tabs are **Unpaid** / **Advance** / **Paid**. Unpaid keeps unissued lines, unpaid issued bills, and half-paid farmer bills. Paid is fully paid bills only. Advance lists posted farmer payments that still have money left to apply, for the same date filter. Reversed payments are left out. A click opens that farmer with no bill selected. The row is the short code and the payment reference.
- Opening a row, Shift, arrow keys, and search stay on the same controls.

### Operator retest (do this next)

1. Restart `stall-service` so it loads the rebuilt `@polivo/db-local`, then reload `pnpm dev:desktop`.
2. Draft shows working drafts. Credit shows unpaid and half-paid buyer bills. Complete shows fully paid buyer bills.
3. Farmer Unpaid still shows a half-paid farmer bill. Paid does not. Advance shows an advance that still has money left to apply, and opening it leaves Apply advance available.

### Verification so far

- Domain: `billing-staff-dashboard` 4/4 (a half-paid bill is credit only; an unpaid finalized bill is credit; a fully paid bill is the paid card only).
- Integration: `stall-service.billing-staff-dashboard.test.ts` 5/5 (the unpaid buyer bill is on Credit, the half-paid buyer bill is on Credit and not on Complete, a fully paid bill is on Complete, a half-paid farmer bill stays on Unpaid, and an unapplied farmer payment is on Advance).
- Desktop Vitest: `BillingStaffWorkspace` 38/38.
- Typecheck: `@polivo/domain`, `@polivo/contracts`, `@polivo/db-local`, `@polivo/desktop`, and `@polivo/stall-service` clean.
- Rebuilt `@polivo/domain`, `@polivo/contracts`, and `@polivo/db-local`.
- Live Electron confirmation pending operator (restart `stall-service`, then reload `pnpm dev:desktop`).

## 82. Finish a buyer bill in one amount (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff buyer bill, draft finish and credit payment

### Symptom (owner)

Finishing a buyer draft, and then paying a credit or half-paid bill, took too many steps. The amount was on a second page. A blank amount, a short amount, and the full amount should land on Credit or Complete from the open bill.

### Root cause

**Finish** replaced the open bill with a confirm page and cleared the amount. A bill already on Credit had no amount field; **Receive payment** opened the full allocation screen.

### Fix (code, 2026-12-16)

- `BuyerBillPopup.tsx`: **Amount received today** sits on the open draft next to **Finish** and **Finish + Print**. Blank, zero, or any amount under the total says **Credit**. The full amount says **Complete**. An amount above the total stays blocked. Finish uses that amount and does not open the confirm page. A submitted finish that is still pending keeps the recovery screen.
- The same amount sits on an open Credit bill. **Take payment** posts that cash on this bill only. A blank amount does not post. A short amount stays on Credit. The full outstanding amount moves the bill to Complete. **Receive payment**, **Apply credit**, **Return**, and **Correction** stay in place.
- The money rule is unchanged: the receipt cannot be more than this bill still owes.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. Open a draft, leave the amount blank, and Finish. The bill is on Credit.
3. Open that bill, enter part of the amount due, and Take payment. It stays on Credit.
4. Enter the full amount due. It moves to Complete.

### Verification so far

- Desktop Vitest: `buyer-bill-finalize` and `buyer-bill-amount-received` 23/23 (blank finishes onto Credit with no payment; a smaller amount stays on Credit and posts that cash; the full amount says Complete and posts it; an amount above the total does not finalize; a credit bill takes a short payment and a full payment the same way).
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 83. Pay a farmer bill in one amount (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff farmer bill, issue and payout

### Symptom (owner)

The farmer bill needed the same one-amount flow as the buyer bill. Issue opened a review page that posted no payment, and paying an issued bill opened the full allocation screen.

### Root cause

**Issue Bill** left preparation for **Review farmer bill**. **Pay farmer** was the only way to pay an issued bill, and that screen is for split payments and extra money.

### Fix (code, 2026-12-16)

- `FarmerBillPopup.tsx`: **Amount paid today** sits on preparation beside **Issue Bill**. Blank, zero, or any amount under the entitlement says **Unpaid**. The full entitlement says **Paid**. An amount above it stays blocked. Issue uses that amount and does not open the review page. A positive amount posts a cash payout on the new bill only. A submitted issue that is still pending keeps the recovery screen.
- An issued bill with a remaining payable uses the same amount. **Pay now** posts that cash on this bill only. A blank amount does not post. A short amount stays on **Unpaid**. The full remaining payable moves the bill to **Paid**. **Pay farmer**, **Record advance**, **Apply advance**, and **Cheque handover** stay in place.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. Open a farmer bill, leave the amount blank, and Issue Bill. The bill is on Unpaid.
3. Pay part of the amount due. It stays on Unpaid.
4. Enter the full amount due. It moves to Paid.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` and `farmer-bill-issue` 40/40 (a blank issue posts no payout and skips the review page; a short amount stays on Unpaid; the full entitlement moves to Paid; an amount above the entitlement does not issue; Pay now does the same on an issued bill).
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 84. Send the issue amount to Advance or Paid (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff farmer bill, issue

### Symptom (owner)

Issue Bill with a short payment left the bill on Unpaid and applied the money to the bill, so it never appeared on Advance. Record advance and Pay now were extra buttons and screens for the same money.

### Root cause

A short amount was posted as a payout allocated to the new bill. An allocated payment has no unapplied money, so the Advance list stays empty. The full entitlement was the only amount that moved a bill to Paid.

### Fix (code, 2026-12-16)

- `FarmerBillPopup.tsx`: **Amount paid today** stays beside **Issue Bill**. Blank says **Unpaid**. A short amount says **Advance**. The full entitlement says **Paid**. An amount above the entitlement stays blocked.
- A blank issue posts no payment, and the bill stays on **Unpaid**. A short amount posts that cash with no bill allocation, so the payment is on **Advance** and the bill stays unpaid. The full entitlement posts a cash payout on the new bill, so the bill moves to **Paid**.
- **Record advance** and **Pay now** are removed. **Pay farmer**, **Apply advance**, and **Cheque handover** stay on an issued bill.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. Open a farmer bill, leave the amount blank, and Issue Bill. The bill is on Unpaid.
3. Issue another bill with part of the entitlement. That payment is on Advance.
4. Issue with the full entitlement. The bill is on Paid.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` and `farmer-bill-issue` 38/38 (a blank issue posts no payment; a short amount posts an unapplied advance; the full entitlement pays the new bill; an amount above the entitlement does not issue; Record advance and Pay now are gone).
- Typecheck: `@polivo/desktop` clean.
- ESLint: pre-existing `react-hooks/exhaustive-deps` warnings in `FarmerBillPopup.tsx` only.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 85. Pay farmer amount white screen (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff issued farmer bill, Pay farmer

### Symptom (owner)

Typing an amount on Pay farmer turned the desktop white. The console reported `Maximum update depth exceeded`.

### Root cause

Pay farmer reported the Open bills tab unsaved as soon as the amount was non-empty, and its effect cleanup immediately reported the tab saved. The issued farmer bill then reported saved again, because unsaved is only for preparation. Each flip created a new workspace callback, so both effects ran again until React aborted.

### Fix (code, 2026-12-16)

- `BillToBillAllocation.tsx`: The settlement screen reports unsaved only when that flag changes. It clears the flag when the screen closes, and a new callback no longer clears it on each keystroke.
- `FarmerBillPopup.tsx`: An issued bill leaves the unsaved flag to Pay farmer while that screen is open. Closing Pay farmer still clears it.
- `BuyerBillPopup.tsx`: A posted buyer bill does the same while Receive payment, Apply credit, or the other settlement screens are open.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. Open an issued farmer bill and choose **Pay farmer**.
3. Type an amount. Pay farmer stays on screen, and the desktop does not go white.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` 27/27 (typing an amount on Pay farmer keeps **Amount (Rs.)** on screen and leaves the tab unsaved when the callback changes on each render).
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 86. Pay an issued farmer bill in one step (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff issued farmer bill

### Symptom (owner)

Paying an issued farmer bill took three screens. A credit buyer bill takes the amount on the open bill.

### Root cause

The issued farmer bill had no amount. **Pay farmer** replaced the bill with the settlement entry, then a confirm screen, then a result. **Take payment** on a credit buyer bill posts from the open bill and stays there.

### Fix (code, 2026-12-16)

- `FarmerBillPopup.tsx`: An issued bill with a remaining payable shows **Amount paid today** and **Pay now**. Blank does not post. A short amount says **Unpaid** and is cash on this bill only. The full remaining payable says **Paid** and moves the bill there. An amount above the remaining payable stays blocked. The bill stays on screen.
- **Pay farmer**, **Apply advance**, and **Cheque handover** stay. **Pay farmer** remains the path for a split or extra money.
- A short amount on Issue Bill is still an unapplied advance. That preparation rule is unchanged.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. Open an unpaid farmer bill, enter part of the remaining payable, and choose **Pay now**. The bill stays on screen and on Unpaid.
3. Enter the full remaining payable and choose **Pay now**. The bill moves to Paid.
4. **Pay farmer** still opens the longer settlement screen.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` 31/31 (a short payout stays on the issued bill and on Unpaid; the full remaining payable moves it to Paid; a blank amount does not post; an amount above the remaining payable does not post; Pay farmer still opens). `farmer-bill-issue` 13/13 (a short issued-bill payout stays Unpaid; the remaining payable is Paid).
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 87. Hide the amount captions (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff buyer bill and farmer bill amount fields

### Symptom (owner)

The amount fields showed `Unpaid · Blank or 0 issues the bill unpaid. A short amount is an advance.` and `Credit · Blank or 0 finishes the bill unpaid.`

### Fix (code, 2026-12-16)

- Those captions are no longer shown under **Amount paid today** or **Amount received today**. An invalid amount still shows its error. A missing payment capability still shows its message.
- Blank, short, and full amounts still post the same way.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. Open a buyer draft and a farmer bill. The amount field has no Unpaid or Credit caption under it.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` 31/31 and `buyer-bill-amount-received` 7/7.
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 88. Remove unused bill buttons (2026-12-16) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-16); operator Desktop retest pending  
**Environment** Billing Staff buyer bill and farmer bill

### Symptom (owner)

The buyer bill still showed **Save draft** and **Back / F10 save & close**. The farmer bill still showed **Select all unbilled**, **Remove Selection**, and **Review Source**. The farmer source table header had no checkbox for select all and clear.

### Fix (code, 2026-12-16)

- `BuyerBillPopup.tsx`: Those two buttons are gone. **Finish**, **Finish + Print**, and **Edit line** stay. Accepting a line still saves the draft. Esc and the tab close still leave the bill.
- `FarmerBillPopup.tsx`: **Select all unbilled**, **Remove Selection**, and **Review Source** are gone, including the Review Source dialog. **Edit line**, **Issue Bill**, **Print**, and **Back** stay.
- The farmer source table header has a checkbox. When every unbilled line is selected, it is checked and a click clears the selection. Otherwise a click selects every unbilled line. A partial selection shows the mixed state. It stays disabled when preparation is blocked or there is no unbilled line. A billed line stays unselected. A row checkbox still selects only that line.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. Open a buyer bill. **Save draft** and **Back / F10 save & close** are gone. **Finish** and **Edit line** remain.
3. Open a farmer bill. The three selection buttons and Review Source are gone. The source table header checkbox selects every unbilled line, and a second click clears them.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` 32/32, `buyer-bill-shift` 10/10, and `BillingStaffWorkspace` 34/34.
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 89. Farmer bill screens and list moves (2026-12-18) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-18); operator Desktop retest pending  
**Environment** Billing Staff farmer Unpaid, Advance, and Paid lists

### Symptom (owner)

Farmer Unpaid, Advance, and Paid did not follow the buyer split of a draft screen and a posted Credit or Complete screen. Farmer used the same preparation screen for those lists. Moving Unpaid to Advance, Advance to Paid, or Unpaid to Paid did not work, and the one-amount flow needed to stay.

### Root cause

An Advance row opened farmer preparation with no payment. Opening it could not apply the advance. Pay now and a full Issue Bill looked up the first sale line only, while Remaining payable is the sum of every line on the bill. A multi-line bill was refused, so it stayed on Unpaid. Tests passed because they mocked one fake `farmer_bill` obligation instead of the production `farmer_sale_line` rows.

### Fix (code, 2026-12-18)

- Unissued Unpaid and a new farmer bill still open preparation, with Amount paid today and Issue Bill.
- An issued Unpaid bill, including a half-paid bill, opens the issued bill. Pay now, Pay farmer, Apply advance, and Cheque handover stay. Paid opens that bill with the amount and payment actions off.
- An Advance row opens that payment. The screen shows the unapplied amount and the farmer's unpaid bills. One amount applies to the chosen bill. Preparation and Issue Bill are not on that screen.
- Full Issue Bill and Pay now allocate across every remaining sale line of the bill. A short Issue Bill still posts an unapplied advance. A short Pay now stays on Unpaid. The full remaining payable moves the bill to Paid.
- Apply advance on an issued bill uses one amount against that payment, allocated across the bill's remaining lines. A leftover stays on Advance. Applying the remaining payable moves the bill to Paid.
- Pay farmer and Cheque handover stay on the longer settlement screen.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Restart stall-service only if the Advance list itself is stale.
2. Open an unissued Unpaid row. Preparation and Issue Bill are on screen.
3. Issue with a short amount. That payment is on Advance. Open it. The advance screen is shown, not preparation.
4. Apply that advance, or Pay now the full remaining payable on an issued bill with more than one line. The bill moves to Paid.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` 35/35, `farmer-bill-issue` 14/14, and `BillingStaffWorkspace` 34/34.
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 90. Farmer bill on one list after pay or advance (2026-12-18) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-18); operator Desktop retest pending  
**Environment** Billing Staff farmer Unpaid, Advance, and Paid lists

### Symptom (owner)

The farmer bill was visible on both Unpaid and Advance. If the bill was paid or advanced, it should leave Unpaid.

### Root cause

A short Issue Bill posts cash with no allocation. The payment appeared on Advance, and Unpaid still listed every finalized farmer bill with `unpaid` or `partially_paid`. Opening Advance then showed that same unpaid bill, so the bill was on both tabs.

### Fix (code, 2026-12-18)

- Unpaid keeps unissued lines, and issued bills that still owe when that farmer has no leftover advance on the same date filter.
- While leftover advance remains, those still-owing issued bills leave Unpaid. Advance still lists the leftover payment. The Advance screen is where that bill is applied or finished.
- A blank issue with no leftover stays on Unpaid. A short Pay now allocates cash onto the bill and leaves nothing on Advance, so that still-owing bill stays on Unpaid.
- A full Issue Bill or the full remaining payable still moves the bill to Paid and off Unpaid.
- After a partial apply, a leftover keeps the bill available from Advance. If the leftover is used and the bill still owes, the bill returns to Unpaid.

### Operator retest (do this next)

1. Restart stall-service, then reload `pnpm dev:desktop`.
2. Issue a farmer bill with a blank amount. It is on Unpaid only.
3. Issue a farmer bill with a short amount. The payment is on Advance. That bill is gone from Unpaid. Open Advance and apply the leftover.
4. Pay now a short amount on an issued bill that has no leftover advance. It stays on Unpaid.
5. Pay the full remaining payable. The bill is on Paid and gone from Unpaid.

### Verification so far

- Integration: `stall-service.billing-staff-dashboard.test.ts` 6/6 (issued FA bills leave Unpaid while `P-ADV` remains; an unpaid bill with no leftover stays on Unpaid; yesterday's unpaid farmer bill stays on yesterday's Unpaid list).
- Desktop Vitest: `farmer-bill-popup` 36/36, `farmer-bill-issue` 14/14, and `BillingStaffWorkspace` 34/34.
- Typecheck: `@polivo/db-local` and `@polivo/desktop` clean.
- Rebuilt `@polivo/db-local`.
- Live Electron confirmation pending operator (restart stall-service, then reload `pnpm dev:desktop`).

## 91. Farmer Advance and Paid match buyer Credit and Complete (2026-12-18) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-18); operator Desktop retest pending  
**Environment** Billing Staff farmer Advance and Paid screens

### Symptom (owner)

Farmer Advance and Paid screens should have the table and layout of the buyer Credit and Complete bills.

### Root cause

Advance opened a stacked payment form with no bill lines. Paid opened the two-column issued Unpaid screen. Buyer Credit and Complete share one posted layout: header, fill table, totals strip, and bottom actions.

### Fix (code, 2026-12-18)

- Advance loads the selected still-owing farmer bill and shows that bill's lines table, with payment reference, farmer, date, status, available advance, remaining payable, Amount to apply, and Apply.
- If the farmer has more than one still-owing bill, the bill picker stays and the table follows the chosen bill.
- A fully paid farmer bill uses the posted Complete layout. Payment actions stay off. Close stays available.
- An issued Unpaid bill keeps Amount paid today, Pay now, and the two-column settlement rail.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. Open a buyer Credit bill and a farmer Advance. Both show a header, a lines table, totals, and the amount action.
3. Open a buyer Complete bill and a farmer Paid bill. Both show the posted table. Farmer payment actions stay off.
4. Open an issued Unpaid farmer bill. Pay now is still on that screen.

### Verification so far

- Desktop Vitest: `farmer-bill-popup` 37/37 and `BillingStaffWorkspace` 34/34.
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).


NOW: i need to improve the middle section tabs UX better balnaced and easy useage. 
mainly middle section open 6 diferrent tabs
Buyer 
Draft bill
credit bill
Complete bill

Farmer 
Unpaid bill
aadvnce bill
paid bill

i can open this each and all tabs using keyboard(ctrl , arrows , enter mainly used buttons go through each tbs) or using mouse . i need this keyboard usage user experience better work without any conflict.
That is one thing 
Other is i need when open each tab what should be active when open it as example
new draft bill- buyer code
working draft bill- farmer code
credit bill - amount recieved input
farmer unpaid bill- amount paid today input
farmer advanced bill- amount paid today

Like that think about all of this and implement better UX esy usge for this system as user cn work very sspeedly in this system.
and another thing is when i working with buyer bill then i need to add amount and finish or finish print the bill that should be has the short cut button on keyboard to esy focusing that input. 
Get idea about what i say implement this easy navigation and easy working input focusing prt better work without any conflict with the code and any other buttons in keyboard. basically this system focus keyboard useage but that focusing also should work better with mouse useage also. act as senior UXengineer and developer

## 92. Middle bill start focus and F2 amount jump (2026-12-18) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-18); operator Desktop retest pending  
**Environment** Billing Staff three-pane workspace and the six middle bill kinds

### Symptom (owner)

Opening Draft, Credit, Complete, Unpaid, Advance, or Paid did not reliably land on the field needed for the next action. Ctrl back to a side list always returned to Draft / Unpaid. Amount received / paid had no keyboard jump from line entry, and Enter on the amount did not move to Finish or the matching pay action.

### Fix (code, 2026-12-18)

- Opening a bill, switching an Open bills tab, or Ctrl-returning to the middle focuses the start field: new buyer draft Buyer short code; working buyer draft Farmer short code; Credit Amount received today; Complete Close; new farmer bill Farmer short code; Unpaid Amount paid today; Advance Amount to apply; Paid Close.
- **F2** focuses that amount field. Enter on the amount moves to Finish, Take payment, Issue Bill, Pay now, or Apply and does not post.
- Ctrl+Left / Ctrl+Right keep the current Buyer or Farmer list tab and row. Bare Shift party-clear still lands on Drafts / Unpaid.
- Open bills tabs show a Buyer or Farmer mark. Plain arrows in an amount field keep the caret. Mouse click on a field is not overwritten by delayed start focus.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop`. Stall-service does not need a restart.
2. F10. Buyer short code is focused. Open a working draft. Farmer short code is focused. F2 focuses Amount received today. Enter moves to Finish and does not finish the bill.
3. Open Credit. Amount received today is focused. Ctrl+Left returns to Buyer Credit, not Draft.
4. Open farmer Unpaid, Advance, and Paid. Unpaid and Advance land on the amount. Paid lands on Close.
5. Click an amount or line field with the mouse. Focus stays on that field.

### Verification so far

- Desktop Vitest: `billing-staff` 24 files / 231 passed, including start-focus, F2, Shift, and Ctrl Credit cases.
- Typecheck: `@polivo/desktop` clean.
- Live Electron confirmation pending operator (reload `pnpm dev:desktop`).

## 93. Stale dashboard banner hid the refresh failure (2026-12-18) — fixed (awaiting operator retest)

**Status** Fixed in code (2026-12-18); operator Desktop retest pending  
**Environment** Billing Staff three-pane workspace, `GET /billing-staff/dashboard`

### Symptom (owner)

The workspace showed **Stale data** and “These amounts are no longer confirmed. Refresh before relying on them.” The attached 15:02 screen kept the last lists, including an empty buyer Draft pane while `ss1 · D-00038` was open. The real refresh failure was not on the banner.

### Root cause

A later dashboard refresh failed after a successful load. The workspace kept the previous snapshot and set the stale flag, but the banner ignored the stored error. Desktop main also turned a contract parse failure into a generic host error.

Live check on 2026-12-18 afternoon: `GET /billing-staff/dashboard?limit=20&businessDate=today` returned 200, the acceptance DB projection parsed against the dashboard contract, and the reloaded Desktop window showed current lists with no stale banner. The 15:02 screenshot still had the pre-#88 Save draft / Back buttons, and `D-00038` is not on the current acceptance DB (draft sequence next value 33). Empty optional dashboard strings could also fail nullable contract fields; a non-`D-#####` recent-line draft reference still fails the contract.

### Fix (code, 2026-12-18)

- Empty draft, bill, and farmer strings on the dashboard projection map to absent values. A buyer draft with a blank reference falls back to the sale id. A non-empty invalid draft reference is still rejected.
- Stall-service returns the mapping or contract field path instead of a generic unexpected error.
- Desktop main reports `CONTRACT_MISMATCH` with the failing field. The stale banner keeps the last lists, shows the refresh failure, and clears after the next successful refresh.

### Operator retest (do this next)

1. Reload `pnpm dev:desktop` so the main-process dashboard parse change loads. Stall-service already reloaded during this unit.
2. Confirm Billing Staff lists load and the Stale data banner is absent.
3. If a refresh fails, the last lists stay, the banner shows the failure reason, and **Try again** or the next good poll clears it.

### Verification so far

- Desktop Vitest: `billing-staff` 24 files / 232 passed, including the later-refresh stale case; main `billing-staff-dashboard` parse 3/3.
- Integration: `stall-service.billing-staff-dashboard.test.ts` 7/7.
- Typecheck: `@polivo/desktop`, `@polivo/stall-service`, and `@polivo/db-local` clean. Rebuilt `@polivo/db-local`.
- Live host `GET /billing-staff/dashboard?limit=20&businessDate=today` still returned 200 after the service reload.
- Live Electron confirmation of the stale-banner copy pending operator (reload `pnpm dev:desktop` so the main-process parse change loads).