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