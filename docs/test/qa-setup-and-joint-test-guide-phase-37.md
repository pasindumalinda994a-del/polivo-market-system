# Polivo QA setup and joint test guide (through Phase 37)

## Who uses which login (quick map)

| Account | Use for | Do **not** use for |
| --- | --- | --- |
| Clerk emails (Gmail accounts above) | Browser only: `http://localhost:3000` — stall dashboard, Devices, Members, Permissions, Setup, reports, platform admin | Desktop POS / billing |
| Local staff codes (e.g. `OWNER1`, `CASH1`) | Desktop Electron app after the host is activated and local staff is set up | Web dashboard |

**Rule:** A Clerk web membership does **not** create a desktop login. Inviting someone as web cashier does **not** let them sign into desktop until local staff is activated on that stall’s host.

---

# Part 1 — Set up the QA laptop

Start from: QA has already pulled the latest `development` branch.

## 1. Install the right tools

Open **Windows PowerShell**. Check versions:

```powershell
node --version
pnpm --version
```

You need:

- Node.js **26.x** (`>=26.13.0` and `<27`) — prefer **26.13.0**
- pnpm **12.16.1**

If pnpm is missing or wrong:

```powershell
corepack enable
corepack prepare pnpm@12.16.1 --activate
pnpm --version
```

## 2. Install project dependencies

```powershell
cd "C:\path\to\polivo-market-system"
pnpm install
pnpm run doctor
```

`doctor` should pass. If it fails, fix Node/pnpm first.

## 3. Get the same cloud credentials as the developer laptop

QA must use the **same Clerk + Supabase development project** as you, or the shared stalls/accounts will not appear.

1. On the developer laptop, open `apps/web/.env.local` (this file is **not** in git).
2. Securely copy those values to the QA laptop (chat/USB/password manager — **never commit** them).
3. On QA:

```powershell
cd "C:\path\to\polivo-market-system"
Copy-Item apps\web\.env.example apps\web\.env.local
# Then edit apps\web\.env.local and paste the developer’s real values
```

Also copy stall-service env if the developer uses sync URLs; minimum for local host work:

```powershell
Copy-Item apps\stall-service\.env.example apps\stall-service\.env
```

You will fill `POLIVO_LOCAL_DB_PATH` in the next step.

## 4. Build shared packages (required on a fresh machine)

`dist/` folders are not committed. From the repo root:

```powershell
pnpm --filter @polivo/contracts build
pnpm --filter @polivo/domain build
pnpm --filter @polivo/db-local build
pnpm --filter @polivo/db-cloud build
pnpm --filter @polivo/ui build
```

Or simply:

```powershell
pnpm build
```

(longer; builds apps too)

## 5. Create a local database for QA’s host work

Use a path **outside** the git repo. Pick a clear name so stalls never share a file:

```powershell
New-Item -ItemType Directory -Force -Path C:\PolivoData | Out-Null
$env:POLIVO_LOCAL_DB_PATH = "C:\PolivoData\qa-host.sqlite"
pnpm --filter @polivo/db-local db:init
pnpm --filter @polivo/db-local db:migrate
```

Edit `apps/stall-service/.env` and set the same absolute path:

```text
POLIVO_LOCAL_DB_PATH=C:\PolivoData\qa-host.sqlite
POLIVO_LISTEN_MODE=loopback
HOST=127.0.0.1
PORT=3040
```

For later LAN tests only, you will change listen mode (Part 2).

## 6. Start the three apps (three PowerShell windows)

All commands from the **repo root**.

**Window A — web**

```powershell
pnpm dev:web
```

Confirm: browser → `http://localhost:3000` shows the public Polivo site.  
Sign in at `http://localhost:3000/sign-in` with a QA Clerk account (e.g. `dileepsanjeewa257@gmail.com`) and open `/dashboard`. You should see stalls you belong to (e.g. **TEST Stall D-B**).

**Window B — stall service**

```powershell
$env:POLIVO_LOCAL_DB_PATH = "C:\PolivoData\qa-host.sqlite"
pnpm dev:service
```

Confirm health:

```powershell
curl.exe -k https://127.0.0.1:3040/health
```

Expect JSON like: `"service":"polivo-stall-service","status":"ok"`.

**Window C — desktop**

```powershell
pnpm dev:desktop
```

Confirm: Electron window opens. Until enrolled, you should see **Terminal enrollment** / service-not-configured style messaging. That is normal on a fresh machine.

### Quick “same build as developer” checklist

| Check | Pass when |
| --- | --- |
| Branch | `development`, latest pull |
| `pnpm run doctor` | Passes |
| Web | `localhost:3000` loads; Clerk sign-in works |
| Service | `curl.exe -k https://127.0.0.1:3040/health` → `ok` |
| Desktop | Electron window opens |

---

# Before Part 2 — limitations and decisions (read together)

These are real constraints in the current Phase 37 build:

### A. One authoritative host per stall

Each stall may have **only one** activated host. Host replacement is **Phase 39** (not ready).

- If **Polivo Test Stall A** already has an Activated host on the **developer** laptop, you **must not** Authorize host again on the QA laptop for Stall A.
- Same for **TEST Stall D-B**: activate host only on the laptop that will own that stall’s SQLite forever for this test cycle.

**Practical recommendation for your two configs:**

| Stall | Host laptop (runs `stall-service` + SQLite) | Terminal role |
| --- | --- | --- |
| Polivo Test Stall A | Keep on **developer** laptop if already Activated there | Pair terminal **on that host PC** |
| TEST Stall D-B | **QA** laptop if not yet activated; else keep wherever it is already Activated | Pair terminal **on that host PC** |

If you still want “QA laptop = host for Stall A”, you must first confirm Devices shows **no** usable Activated host for Stall A (or accept revoke + data-left-behind risk). Do not invent a second host.

### B. Terminal pairing is loopback-only (blocks true second-PC enroll)

Desktop enrollment always posts accept to `https://127.0.0.1:3040`, and the service **rejects non-loopback** clients for `/enrollment/terminals/accept`.

So:

1. **Pair this terminal** must be done on the **same PC** that runs stall-service.
2. Formal “second Windows PC as enrolled terminal” is still **PENDING** in the progress tracker.
3. What you *can* test today on two laptops: host LAN listener + firewall + `/health` from the other PC; full POS on the **host’s** paired desktop; web on either laptop.

### C. Separate data and credentials

| Stall | Suggested DB path on its host | Host credentials |
| --- | --- | --- |
| Stall A | e.g. `C:\PolivoData\stall-a.sqlite` on Dev | Default under that Windows user’s `.polivo\host-credentials` |
| TEST Stall D-B | e.g. `C:\PolivoData\stall-db.sqlite` on QA | Separate machine / path — never reuse Stall A’s SQLite |

Never point two stalls at one SQLite file. Never copy another stall’s host credential folder.

### D. Live sync / installer caveats

- Live enrolled-host cloud sync smoke is still **PENDING** for several phases — local billing can work without sync URLs.
- Phase 37 downloads: expect **“Desktop downloads are not available yet.”** That is correct for this build.
- Use `pnpm` development apps, not installers.

### E. Same Wi‑Fi for LAN checks

Both laptops on the same private network. Allow Windows Firewall TCP **3040** only when testing LAN mode.

---

# Part 2 — Test the current build together

Work **one stall configuration at a time**. Finish host setup for that stall before switching.

---

## Configuration order (adjusted for the current build)

### Config 1 — Polivo Test Stall A  
**Host: developer laptop · Terminal pairing: on developer laptop · QA joins via web + LAN health**

*(If Stall A’s host is already on Dev, this matches the product’s single-host rule. If you truly need QA as Stall A host, resolve Devices/host first — see limitation A.)*

### Config 2 — TEST Stall D-B  
**Host: QA laptop · Terminal pairing: on QA laptop · Developer joins via web + LAN health**

---

## Shared prep (both of you)

1. Agree you are on the same `development` commit.
2. Both run `pnpm dev:web` with the same `.env.local` cloud project.
3. Decide staff secrets you will use for local `OWNER1` / `CASH1` (write them down securely; not Clerk passwords).

---

## Configuration 1 — Polivo Test Stall A

### 1A. Confirm cloud ownership (web)

| Who | Laptop | Login | What to do | Pass |
| --- | --- | --- | --- | --- |
| Developer | Dev | Clerk `pasindumalinda994a@gmail.com` | Open Stall A → **Devices** | Stall visible; note host status |
| QA | QA | Clerk `dileepsanjeewa257@gmail.com` (or invited member) | Open dashboard | Either no Stall A access, or read-only as invited — do **not** authorize a second host |

Optional web cashier check:

| Who | Laptop | Login | What to do | Pass |
| --- | --- | --- | --- | --- |
| Developer or QA | Either | Clerk `pasindumalinda0056@gmail.com` | Sign in → Stall A | Can open allowed web areas; **cannot** use desktop with this email alone |

### 1B. Host PC: service + local owner (developer laptop)

| Who | Laptop | Login | What to do | Pass |
| --- | --- | --- | --- | --- |
| Developer | Dev | — | `pnpm dev:web` + `pnpm dev:service` with Stall A’s `POLIVO_LOCAL_DB_PATH` | `/health` = ok |
| Developer | Dev | Clerk owner | Devices → environment **development** → if host not Activated: **Authorize host**, copy secret (15 min) | Secret shown once |
| Developer | Dev | — | `pnpm --filter @polivo/stall-service activate-host` (paste secret; `POLIVO_ENROLLMENT_BASE_URL=http://localhost:3000`) | Devices shows host **Activated** |
| Developer | Dev | Clerk owner | Setup → **Issue local owner setup grant** | Grant secret shown once |
| Developer | Dev | — | `pnpm --filter @polivo/stall-service staff-cli setup-owner OWNER1` (paste grant + choose local secret) | Completes without auth error |
| Developer | Dev | — | `pnpm dev:desktop` → **Pair this terminal** with Devices → **Authorize terminal** secret | Pairing state **paired**, trust pins present |
| Developer | Dev | Desktop | Configure host `127.0.0.1` port `3040` → **Verify host** | Verified stall name = Polivo Test Stall A |
| Developer | Dev | Desktop `OWNER1` + local secret | Sign in | Workspace opens as owner |

If Stall A already had host + OWNER1 from earlier work, skip activate/setup and only verify service + desktop sign-in.

### 1C. Optional local cashier on Stall A

Web cashier `pasindumalinda0056@gmail.com` still needs a **local** staff row. On the **host** (Dev):

1. Owner opens Members; copy that user’s `membershipId` (or use your known `mem_…`).
2. Run `activate-staff` for `CASH1` linked to that membership (see `docs/operations/local-staff-authentication-and-offline-access.md`).
3. Desktop: sign out → sign in as `CASH1`.

| Who | Laptop | Login | Pass |
| --- | --- | --- | --- |
| Developer | Dev | Desktop `CASH1` | Signs in; restricted nav vs `OWNER1` (e.g. Farmers often owner/billing-only) |

### 1D. LAN smoke (QA laptop as “other PC”, not enrolled terminal)

On **Dev** host, stop service, set in `.env` or shell:

```powershell
$env:POLIVO_LISTEN_MODE = "lan"
$env:HOST = "<Dev-LAN-IPv4>"   # e.g. 192.168.1.10 — ipconfig
$env:POLIVO_LOCAL_DB_PATH = "C:\PolivoData\stall-a.sqlite"
pnpm dev:service
```

Firewall (Dev, Private profile):

```powershell
New-NetFirewallRule -DisplayName "Polivo Stall Service HTTPS" -Direction Inbound -Protocol TCP -LocalPort 3040 -Action Allow -Profile Private
```

| Who | Laptop | Login | What to do | Pass |
| --- | --- | --- | --- | --- |
| QA | QA | — | `curl.exe -k https://<Dev-LAN-IP>:3040/health` | Same `ok` JSON |
| Developer | Dev | Desktop (already paired) | Optionally set host address to LAN IP → Verify | Still verifies Stall A |
| Both | — | — | Do **not** try “Pair this terminal” on QA for Stall A | Would fail loopback accept (expected limitation) |

### 1E. Feature pass on Stall A (host desktop + web)

Run on **Dev** desktop as `OWNER1` unless noted. QA can watch / drive web on either laptop with Clerk owner.

| # | Area (phase) | Who / login | Steps | Pass |
| --- | --- | --- | --- | --- |
| 1 | Public site (37) | Either / none | Open `/`, `/features`, `/how-it-works`, `/downloads`, `/setup` | Pages load; downloads say not available yet |
| 2 | Onboarding/setup (37) | Owner Clerk | Stall A → `/tenants/.../setup` | Readiness milestones show; no duplicate stall |
| 3 | Devices (14) | Owner Clerk | Devices list | One Activated host; terminals as expected |
| 4 | Members / Permissions (13/33) | Owner Clerk | Review members; Permissions save if needed | Save succeeds; delivery may say waiting for host |
| 5 | Farmers / Buyers (17–18) | Desktop `OWNER1` | Create/search one farmer and one buyer | Rows persist after refresh |
| 6 | Catalog / commission (19–20) | Desktop `OWNER1` | Add vegetable + package; open commission preview | Saves / preview works |
| 7 | Opening balances (21) | Desktop `OWNER1` | Set a small opening balance if UI available | Posts without error |
| 8 | Buyer bill (22–23) | Desktop `OWNER1` | Keyboard billing → finalize one small bill | Bill number issued (trader sequence) |
| 9 | Farmer bill (24) | Desktop `OWNER1` | Issue one farmer bill | `F-` style bill |
| 10 | Correction (25) | Desktop `OWNER1` | History → eligible reverse/replace if available | Completes or correctly blocks |
| 11 | Payments / cheque (26–27) | Desktop `OWNER1` | Cash or bank receipt; farmer cheque path if ready | Posts; buyer cheque rejected if tried |
| 12 | Statement (28) | Desktop `OWNER1` | Open account statement / outstanding | Balances look consistent with bills |
| 13 | Print (29) | Desktop `OWNER1` | Print/Preview with test profile | Job recorded (physical printer optional) |
| 14 | Local reports (30) | Desktop `OWNER1` | Run a report / export if capable | File or view appears |
| 15 | Sync UI (32–34) | Desktop `OWNER1` | Open Sync workspace | Status honest (may be not configured / pending live smoke) |
| 16 | Web reports (35) | Owner Clerk | Tenant reports | Loads cloud copy or empty/freshness message — no crash |
| 17 | Platform admin (36) | Clerk `hellopolivo@gmail.com` if platform admin | `/platform` if entitled | Directory loads or clear deny |
| 18 | Outage | Developer | Stop `dev:service` → desktop | “Stall host unavailable”; sign-out still locks |

When Config 1 is done: stop Stall A service on Dev (or switch back to loopback) before Config 2 so you do not confuse ports/firewalls.

---

## Configuration 2 — TEST Stall D-B

### 2A. Host on QA laptop

| Who | Laptop | Login | What to do | Pass |
| --- | --- | --- | --- | --- |
| QA | QA | — | Ensure **separate** DB: `C:\PolivoData\stall-db.sqlite` (init/migrate if new) | File exists; not Stall A’s path |
| QA | QA | Clerk `dileepsanjeewa257@gmail.com` | Devices for TEST Stall D-B | If no Activated host: Authorize host (development) |
| QA | QA | — | `activate-host` against `http://localhost:3000` | Host **Activated** |
| QA | QA | Owner Clerk | Issue local owner setup grant | Secret once |
| QA | QA | — | `staff-cli setup-owner OWNER1` | Local owner ready |
| QA | QA | — | Authorize terminal → `pnpm dev:desktop` → Pair on **QA** | Paired + trust pins |
| QA | QA | Desktop | Verify `127.0.0.1:3040` | Stall name = TEST Stall D-B |
| QA | QA | Desktop `OWNER1` | Sign in | Workspace opens |

**Developer must not** run `activate-host` for Stall D-B on the Dev laptop.

### 2B. Optional staff for QA stall

Use QA’s extra Clerk accounts if you invite them as web members first (`dileep.sanjeewa.sl@gmail.com` / `dileepsanjeewa122@gmail.com`), then `activate-staff` on the **QA host** with the membership id. Until then, test with `OWNER1` only.

### 2C. LAN smoke (developer laptop as other PC)

Same pattern as 1D, with QA’s LAN IP and Stall D-B DB. Developer curls QA’s `:3040/health`. Do not enroll Dev desktop as Stall D-B terminal over LAN (limitation B).

### 2D. Feature pass on Stall D-B

Repeat the same feature table as 1E, but:

- Host actions on **QA** laptop / Desktop `OWNER1`
- Web owner: `dileepsanjeewa257@gmail.com`
- Confirm data created here does **not** appear in Stall A’s desktop DB (separate SQLite)

---

## If you still want “my laptop = terminal” literally

With this build you cannot finish enrollment accept from the second laptop. Closest honest options:

1. **Sit at the host PC** and use the paired desktop there as the “terminal” while the other person drives web / observes LAN health from their laptop.  
2. Record two-PC **LAN reachability** as a partial pass and keep “enrolled second-PC terminal” as **still pending** (matches the progress tracker).  
3. Wait for a later change that allows non-loopback terminal accept (not in Phase 37).

Do **not** copy Electron userData or host credential folders between laptops.

---

## End-of-session cleanup

1. Sign out of desktop on each host.  
2. Stop `dev:service` / `dev:web` / `dev:desktop`.  
3. Leave each stall’s SQLite and host credentials on its host laptop only.  
4. Note which Devices are Activated/Revoked so the next session does not Authorize a second host by mistake.

---

### Bottom line

- **Part 1** gets QA to the same runnable monorepo build: Node 26, pnpm 12.16.1, shared `.env.local`, built packages, web + service health + desktop window.  
- **Part 2** should treat each stall’s **existing Activated host** as fixed, pair terminals **only on that host PC**, use Clerk for web and `OWNER1`/`CASH1` for desktop, and treat true second-laptop enrolled terminal as a **known current-build limitation**, while still validating LAN `/health` and the Phase 17–37 feature surface on each host.
