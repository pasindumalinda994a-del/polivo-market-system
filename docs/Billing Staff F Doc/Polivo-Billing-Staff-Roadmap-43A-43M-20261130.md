# Polivo Market System — Billing Staff Update Roadmap

**Date:** 2026-11-30  
**Starting point:** Phase 43 completed (working build, as reported by owner)  
**Execution order:** 43A → 43B → 43C → 43D → 43E → 43F → 43G → 43H → 43I → 43J → 43K → 43L → 43M → original Phase 44  
**Target:** Existing Polivo Desktop Billing Staff workspace.  
**Status:** Implementation plan; no repository changes or live tests have been performed.

## 1. Source analysis and scope

### Sources

- **Latest design:** `Polivo-Billing-Staff-Design-Review-SI(3).html`, 2026-11-30. Directly inspected. Sections 01–07, layouts D/B/F/A/H/C/R/P/V/Q/S, U01–U47, keyboard rules, state rules and eight confirmed decisions.
- **Original five user scenarios:** `Pasted markdown(1).md` (retrieved and read from the user's prior project files): Main Dashboard; Create New Bill; Bill to Bill; Farmer Bill and Farmer/Buyer Bill Update; Buyer Return Option. These are the recovered user-scenario source; a separate file literally titled `Test Cases Document (User Scenarios)` was not located. If it is a different document, import it and reconcile its requirements at 43A before implementation.
- **Polivo Roadmap Files:** available project conversation context, phase titles, documented phase acceptance summaries, and the prior roadmap artifact. The standalone original 01–43 Markdown files and the Phase 43 source checkout were not available to inspect individually. The mapping below is a documented baseline, not a claim that a particular API or schema exists. Cursor must inspect the actual files, contracts and tests in 43A.

The latest design resolves several ambiguities in the earlier scenarios: a draft is not a posted sale, print status is separate from settlement status, partial amounts appear in two dashboard cards, finalized documents are corrected through linked events rather than overwritten, and returns are not deletions. Use these newer decisions; do not silently implement a contradictory older instruction. Where a confirmed decision needs an accounting contract not yet defined (e.g., cost basis for resale), block that operation until the owner approves an explicit rule.

### In scope

- Billing Staff dashboard, search, navigation, popup layout and keyboard-first operation.
- Buyer billing (draft CRUD, finalize, unpaid/partial/paid, bill-to-bill, credit), farmer billing (source selection, issue, advance, partial/full settlement, bill-to-bill and cheques).
- Buyer/farmer details, temporary short codes, vegetable and packaging catalog, history, corrections, cancellation, reversal, print/reprint and permitted print preferences.
- Buyer/seller and farmer returns at all source states; refunds, credits, returned-stock resale/disposal; reports, statements, authorized daily expense entries.
- Minimal shared-service, local schema, cloud contract, sync, backup/restore and test changes **only when needed** to support Billing Staff data correctly.

### Out of scope

- Cashier UI, routing, keyboard controls, role grants and workflow redesign. Do not rename Cashier into Billing Staff or grant Cashier new capabilities by accident. If the existing role model cannot distinguish them, establish the approved identity mapping in 43A before enabling the new workspace.
- Owner/platform admin redesign, public website, unrelated onboarding, infrastructure rewrites, other roles and original Phase 44+.
- No financial model rewrite, destructive migration, test-data reset, or replacement of a working API just because its UI is being redesigned.

## 2. Existing roadmap dependency map

| Original phases | Existing documented foundation | New work |
|---|---|---|
| 01–07 | Monorepo, rules, tooling, contracts, CI, design system | Extend existing packages/components and tests |
| 08–11 | Financial domain, SQLite, transactions, cloud schema/tenant isolation | Compatibility and accounting gap checks |
| 12–16 | Clerk/web membership, stall/device enrollment, local staff and LAN | Local Billing Staff capability checks; role-scoped workspace |
| 17–20 | Farmer/buyer, catalog/packages, commission | P/V, temporary identities, packaging and calculation previews |
| 21–24 | Opening balances/ledgers, sales, POS, farmer generation | B/F, draft handoff, source-based issuance |
| 25–28 | Correction/reversal, payments/allocations, cheque lifecycle, statements | C/H/A, settlement and history |
| 29–30 | Printing/reprint, reports/exports | H/S/Q, print job recovery, expanded reports |
| 31–35 | Ingestion, outbox, config pull, reconcile, read-only web reports | Sync any new durable financial data and preserve freshness/parity |
| 36–37 | Administration, public site and onboarding | No UI changes; keep existing grants/onboarding working |
| 38–40 | Backup/restore, document numbering, monitoring/readiness | New data survives backups/restores; respect billing restrictions |
| 41–43 | Security, financial/failure tests, performance/capacity | Regression, role isolation, LAN/load validation |

## 3. Execution rules for Cursor AI

1. Open the existing repository, read project rules, original phase files and current package scripts. Work on a separate Billing Staff feature branch from a clean Phase 43 checkpoint. Record commit SHA, tool versions, migrations and test results. Do not discard existing user changes.
2. Implement **one phase at a time**. Before editing, list affected files/contracts, dependencies, reuse/adapt/add decisions, migrations and regression risk. Discover actual paths/capability names; the roadmap intentionally does not invent them. Reuse the existing UI system, validation, domain calculators, SQLite/Fastify service, document, ledger and sync mechanisms.
3. Keep new UI behind the existing role-specific rollout mechanism or introduce a minimal staff-only feature flag if none exists. Keep unfinished money operations disabled; don't expose placeholder success. Keep existing workflows usable until their replacements pass. Flag-off must not make newly posted records disappear or allow incompatible old clients to write unsafe data.
4. All authoritative financial writes go through the local service; renderer previews are non-authoritative. At commit enforce stall/device/session, capability, local billing readiness, latest record version, valid amounts and source links. Use transactions and existing idempotency/operation IDs; duplicate clicks, timeout retries and LAN races cannot double-post.
5. Use forward-compatible additive migrations when needed; preserve IDs, old snapshots, document counters, historical reports and pending outbox events. Any local durable change needs a cloud/reader compatibility plan, event version handling, reconciliation and backup/restore validation. Test old/new clients before rollout. No unsupported sync events should reach production.
6. Treat posted ledger/documents as immutable; use existing linked correction/reversal mechanisms. Never fake a return as a sale deletion, never calculate a second entitlement for an issued farmer bill, never move money just because a print succeeds.
7. Run phase-specific tests, impacted package tests, lint/typecheck/build and applicable Phase 41–43 regressions. Use synthetic data on a dev stall; QA records expected vs actual, commit, test ID, document/operation IDs, screenshot/log and PASS/FAIL/BLOCKED. Do not mark unexecuted tests passed.
8. End each phase with an implementation summary, files changed, migration/compatibility notes, test results and remaining blockers. Checkpoint only after the phase gate passes. If a regression occurs, fix it before proceeding; on a disposable test environment use a compatible baseline backup if needed. Never restore a stale production DB over newly posted transactions.

### Shared UI contract

- D is always mounted and visible behind a single active popup; nested work uses inline panels or modes in that same popup shell. No new standalone Billing Staff pages. Return focus to the invoking card/control. Keep the modal accessible (focus trap, keyboard, labels, clear error states, scrolling, sticky table headers/totals).
- Maximum **three navigation stages**: (1) open from D, (2) select/edit/review within one workspace, (3) confirm and return to D, or two stages for read-only tasks. Multiple field entries inside stage 2 are allowed. Never bypass review or permission for speed. Blocked/recovery/approval paths are not successful three-stage commits.
- F10 New Buyer Bill / safely save and close B; F9 Farmer Bill; F8 History; F7 Farmers; F6 Buyers; F5 Catalog; F4 Print Settings. Returns and Reports direct buttons. No shortcut collision while another popup is active. Esc closes suggestion/inline panel before popup; preserve input if save fails. Scope key handling to Billing Staff.
- Status, balances, document numbers and reports are service-derived. Local ready + internet down = local work allowed and sync pending. LAN host unavailable or service restriction = commit disabled. Distinguish loading, empty, validation, forbidden, stale, retry, unknown outcome and print failure. Never show stale balance as confirmed or enable submit while an operation is unresolved.

### Confirmed financial and identity rules (latest design §§05–07)

| Rule | Required behavior / fixture |
|---|---|
| Weight | Staff enters gross kg. Net bill kg = gross − (package count × deduction per package). Buyer vegetable value and farmer entitlement use the same bill kg. Reject impossible/negative weights; verify approved handling of zero net weight. |
| Packaging | Buyer rent = package count × per-package rent; count itself is not money. Tomato 25 kg, 1 Box: 21 kg + Rs.180 rent; Bag type 1: 25 kg + Rs.100; Bag type 2 and Cardboard box: 25 kg, Rs.0 example defaults, verify actual configuration. Staff can edit package rules with capability; changes apply forward, snapshot old rules. |
| Commission | Price/kg <200: Rs.5/kg; 200–400 inclusive: Rs.15/kg; >400: Rs.50/kg. Use configured/versioned rule, not UI hardcoding. 10 kg × Rs.200 = Rs.2,000 gross, Rs.150 commission, Rs.1,850 farmer entitlement before other approved charges. |
| Rounding | Preserve line cents; round the final bill to nearest rupee once. Rs.100.40 + Rs.100.40 = Rs.200.80 → Rs.201. Reconcile buyer/farmer/commission/ledger rounding through approved posting rules; tie rule and allocation of rounding difference must be verified in 43A/43D. No binary-float money math. |
| Temporary identity | Dot short code is history-only, not a normal master record. Stable identity scoped to stall and party type; KA and KA. cannot belong to different people within same type; a buyer and farmer may each use KA. Reusing KA. retrieves earlier bills and balances, including after restart; verify conversion/promotion if supported. |
| Partial settlement | Buyer bill 100,000, received 80,000 → received card 80,000 + outstanding card 20,000; farmer entitlement 200,000, paid 50,000 → paid card 50,000 + outstanding card 150,000. Both rows carry same bill ID; count distinct bills, not cards. Draft is not a financial total. |
| Allocations | Operator chooses each bill and amount; unchecked bills untouched. Excess buyer money explicitly refunded or retained as credit. Unallocated farmer advance separate from applied advance/partial payout; subsequent application does not create a new cash payment. |
| Return | Use original bill line, original price/rate, returned bill kg; debt first, excess refund or credit; packaging rent not refunded. Commission decreases by original commission on returned kg (e.g., Rs.150 for 10 kg at Rs.15/kg). No fixed return time limit or extra owner approval for normal authorized return. If farmer already paid in full, preserve payout, stall bears loss; record reason, source, kg, amount. Resale proceeds belong to stall. |
| Document integrity | Service assigns final T/F numbers; no reset to examples T-444444/F-111111. Farmer issuance references existing sale entitlement. Printing is independent from financial state. Reprint same document number, marked REPRINT, audit reason. |

### Approval gates (do not guess)

- Compare actual role/capability matrix to design decision 07 (Billing Staff can perform the listed reports/print/export/reprint/corrections/cancellation/returns/refunds/payment reversal/expenses). Implement least-privilege explicit grants, only for the intended role; retain owner recovery/admin boundary. Inspect existing approval requirements for corrections; if conflicts exist, document and obtain decision rather than removing safeguards silently.
- Verify packaging rules scope (vegetable-specific mapping vs existing package defaults; authorized override), weight precision, price/rent units, effective dates, rounding tie and ledger residual policy. Do not reinterpret historical sales.
- For partial farmer already paid, establish how a return changes remaining entitlement, how excess payout is accounted for, and whether there is any recoverable advance vs stall loss; never silently claw back cash. Establish exact wrong-party settled-payment remedy and documented loss posting when impossible to recover. No duplicate buyer/farmer adjustment for same physical return.
- Confirm returned-lot cost basis, allocation of costs and commission/report treatment for resale, disposal and already-paid farmer; until approved show profit/loss as undetermined and block any financial posting that requires missing policy. Confirm farmer-only return when no buyer physical return and ownership of any returned stock. No fabricated cost basis.
- Confirm expense categories/accounts, allowed payment methods and refund/credit treatment (including immediate overpayment change vs refund of already posted credit). Do not invent a cash register or cashier workflow.

## 4. Implementation phases

### 43A — Baseline inspection, scope and safety contracts

**Depends on:** Phase 43. **Foundation:** 01–43. **Layouts:** all. **Coverage:** prerequisite for U01–U47.

**Implementation**
- Read the original roadmap, design, scenario source and any additional QA document. Create a traceability table for every U ID: current screen/handler, permission, request/response, table/ledger, document, event, report, tests, gap, planned phase. Classify each as reuse, UI adaptation or new functionality.
- Inventory actual Billing Staff/Cashier identity and role grants, local vs cloud membership, host/terminal setup, migration versions, document numbering, pending sync, printer and supported reports. Record decisions in an ADR or existing project tracker. Resolve the approval gates in §3 with the owner before their affected phase.
- Capture the Phase 43 test suite and measured performance baseline; take a verified test backup. Seed test stalls A/B with buyer/farmer history, openings, partially paid bills, draft, cheques, commissions, and two LAN terminals. Record exact report cutoffs and totals before changes.
- Create feature branch, staff-only rollout boundary and phase tracker. No financial behavior changes in this phase.

| Test | Procedure | Expected result |
|---|---|---|
| A01 | Launch Phase 43 local host, desktop and terminal; sign in for each existing role | Current workflows and access matrix documented; no regressions |
| A02 | Complete sample buyer sale, farmer issue/payment, print, sync and compare reports | Source IDs, balances, documents and local/cloud cutoff recorded |
| A03 | Backup/verify/restore to disposable environment; run security and capacity tests | Recoverable baseline and actual Phase 41–43 results documented |
| A04 | Inspect each of U01–U47 and original five scenarios; compare actual code | Each has owner, gap and assigned test; unknown items explicitly blocked |

**Acceptance:** All 47 flows mapped against actual code, baseline tests pass or pre-existing failures explicitly resolved, role mapping and rollout isolation established, no destructive changes. Missing documents/financial policy are blocking for the affected work. Checkpoint 43A.

### 43B — Dashboard, popup shell, keyboard and role boundary

**Depends on:** 43A. **Foundation:** 07, 15–16, 28, 34, 39–41. **Layouts:** D and common popup. **Coverage:** U01, shared entry/exit for all flows.

**Implementation**
- Build Billing Staff dashboard with buyer left and farmer right, each three independently searchable cards. First = receipts/payouts (partial/full label), second = remaining balance after partial settlement, third = unpaid/drafts or unissued entitlement with distinct state. Show bill ID, short code, amount, and time for drafts; distinguish financial outstanding from unposted drafts. A partial bill appears twice but is counted once. Use service projections, not UI-derived balances. Separate available unapplied credits/advances from paid amounts.
- Recent bills table with source IDs, buyer, farmer, veg, kg/bags, price/rent and line total. Open exact row context, not just latest party bill. Add report shortcuts. Display stall, work date, local billing availability and cloud pending status separately.
- Implement single popup shell, focus handling and shortcuts from §3. Build common loading/error/empty/forbidden/unknown-outcome/print-result states. Register handlers only for Billing Staff; existing Cashier navigation remains unchanged. Enable only routes backed by completed services; leave unfinished routes on existing safe functionality or visibly unavailable.
- Bind card refresh after local commit, reversals and LAN changes; preserve filters and scroll. Page or virtualize large lists using existing conventions. Test at actual workstation screen sizes.

| Test | Procedure | Expected result |
|---|---|---|
| B01 / U01 | Search each card by code and bill no.; same party has two drafts | Exact matching row/ID; drafts distinguishable by time |
| B02 | Seed buyer 100k/80k and farmer 200k/50k; compare six cards | 80k/20k and 50k/150k; no double-count; draft excluded |
| B03 | Open each shortcut, use Tab/Shift+Tab/Esc, return to D | One active popup; background visible; correct return focus; no key conflict |
| B04 | Disconnect internet, then LAN; trigger recovery restriction | Local-ready offline allowed; disconnected host/recovery blocked; status explains reason |
| B05 | Try direct action as wrong role/stall; sign in to old Cashier | Service rejects unauthorized action; old Cashier screens/keys unchanged |

**Acceptance:** Six accurate cards, exact navigation and role separation, no new financial writes; accessible shell and all common failure states verified. Checkpoint 43B.

### 43C — Buyer/farmer details and temporary identity

**Depends on:** 43B. **Foundation:** 17–18, 15, 31–35. **Layouts:** P, inline B/F. **Coverage:** U03 (identity component), U35–U42.

**Implementation**
- Reuse existing buyer/farmer services for create/read/update/deactivate; show P mode with search, active/inactive, compact editor, statement link. No hard delete of referenced master; historical document snapshots remain unchanged. Respect existing validations and approvals.
- Implement suggestions after two characters, arrow/Enter selection; unrecognized code opens inline Save/Cancel. Enter registers if authorized; Esc or explicit dot uses temporary identity without permanent master registration. Reserve normalized base short code per stall and party type; KA/KA. cannot collide for different people. Preserve original displayed code. Use stable history-only identity or existing equivalent so debts, advances, corrections, returns and report links remain resolvable across days, restart and terminals. Do not create orphan ledger references. If existing schema requires a master FK, design additive compatible identity support before enabling.
- Define collision policy for inactive codes and promotion from temporary to permanent (preserve IDs and history; do not silently merge). Add service uniqueness, LAN race handling, sync representation and audit; expose only permitted master write actions.

| Test | Procedure | Expected result |
|---|---|---|
| C01 / U35–U38 | Create, find, edit, deactivate buyer with existing bill | New transactions use new details; original bill searchable; no hard delete |
| C02 / U39–U42 | Repeat for farmer | Same safety; existing entitlement preserved |
| C03 / U03 | Type two chars; Enter unknown code and Save; repeat using Esc and KA. | Focus returns to original field; temporary not listed as permanent; later lookup retrieves history |
| C04 | Two terminals attempt KA vs KA.; buyer and farmer both KA; other stall KA | Same-type collision rejected atomically; allowed type/stall separation |
| C05 | Restart host and sync/reconcile temporary identity with historical debt | Same stable identity, no duplicate or missing balance; unauthorized CRUD rejected |

**Acceptance:** Both master CRUD sets complete, historical integrity and temporary identity confirmed across devices. Do not expose temporary billing if required ledger linkage is not yet implemented. Checkpoint 43C.

### 43D — Vegetable catalog, package rules and financial calculation compatibility

**Depends on:** 43C. **Foundation:** 08–10, 19–20, 22–24. **Layouts:** V, B/F calculation components. **Coverage:** U43–U46; prerequisites for U02/U06/U11/U23–U27.

**Implementation**
- Reuse `catalog.manage` or verified equivalent; V supports vegetable and package create/read/update/deactivate. Search code/name, active status, no hard delete referenced items. Implement approved vegetable/package mapping and permitted edit of deduction/rent; avoid duplicate configuration paths. Snapshot rule/version, gross and bill kg, package quantity, deduction, rent, price, commission, currency and rounding at posting; preserve earlier documents.
- Extend existing domain calculator only for proven gaps: precise net kg, rent per package, commission boundaries, line precision and final rounding. Provide local service preview consumed by B/F. Validate gross, count, rent, price and weight precision. Do not change existing commission history or opening balances. Preserve compatibility for old callers with the old request shape; if an old client cannot safely represent the new rule, enforce a version/readiness boundary rather than silently changing its result.
- Record approved rounding treatment for ledger entries and entitlement/report parity. Add migration/backfill only for fields required, using legacy snapshots or explicit unknown values rather than fabricated history.

| Test | Procedure | Expected result |
|---|---|---|
| D01 / U43–U46 | Create/read/edit/deactivate veg and package | Historical rows remain readable; active choices update; unauthorized edit fails |
| D02 | Tomato 25 kg, one Box, price 100; then Bag1, Bag2, Cardboard | Box: net 21, veg 2100 + 180 = 2280; Bag1: 2500 + 100 = 2600; others 2500 under example zero rent |
| D03 | Two packages each rent 50; 25 kg with two 4 kg deductions; impossible deductions | Rent 100; net 17 kg; negative net rejected; count never added as currency |
| D04 | 10 kg at 199, 200, 400, 401 | Commission 50,150,150,500 respectively; 200 gross 2000/net entitlement 1850 before approved charges |
| D05 | Two lines 100.40; edit package/rate after posting | Final 201; original values unchanged; buyer, farmer, reports reconcile |
| D06 | Run previous POS/financial fixtures, old-client request and migration | No unintended shared-service or Cashier result changes |

**Acceptance:** Authorized catalog CRUD, exact approved calculations, immutable snapshots and compatibility. Any unresolved accounting rounding/weight issue blocks financial rollout. Checkpoint 43D.

### 43E — Buyer draft and keyboard-first bill entry

**Depends on:** 43C–43D, 43B. **Foundation:** 22–23, 15–16. **Layouts:** B, P inline. **Coverage:** U02–U05, U22.

**Implementation**
- B shows locked draft reference (final number only at finalize), date, buyer, line entry, table and totals. Input order buyer → farmer → vegetable → kg → price → package count → rent; package type selection integrated without extra navigation stage. Show full vegetable name; suggestions and gross/net preview. Enter from count moves to rent; next Enter with blank rent adds one line using approved default; do not treat blank as zero when selected package has configured rent without explicit policy. Held Enter or double submit cannot add twice.
- Keep buyer/date; select previous farmer code; `+` in veg recalls prior veg, `+` in price accepts shown previous price and advances. Never auto-post recalled values. After date/price entry show read-only historical buyer purchases matching context; don't import them automatically. Render top vegetable total, package count, rent and grand total; right-side Delete selected draft row, Back save/close, Finish reserved for finalization next phase.
- Draft create, reopen, edit row, remove row, explicit discard whole draft, save. F10 toggles B only; on close save durably to host for other authorized terminals. Preserve fields on failure, version check on concurrent edit, confirm discard scope. No postings, entitlements, receipts or final number consumption on drafts. Buyer draft return = edit/remove line, not a posted return.

| Test | Procedure | Expected result |
|---|---|---|
| E01 / U02,U03 | F10, choose buyer/farmer, enter veg/25kg/100, save | Draft visible in D, value 2500 before rent, no ledger posting |
| E02 / U04 | Reopen, edit quantity/price/package, save | Correct preview; updated draft only |
| E03 / U05,U22 | Remove one line; cancel whole-draft discard then confirm | Only requested scope removed; no posted return or financial event |
| E04 | Enter sequence, hold Enter, double Enter, use + recall | Exactly one line per submit, correct focus and previous value; historical rows read-only |
| E05 | F10 close, resume from second LAN terminal; conflicting save | Draft persists; stale edit rejected with input retained; no duplicate |
| E06 | Offline internet with host ready; LAN disconnect while saving | Local draft saved when possible; failed/unknown operation visibly handled, no false success |

**Acceptance:** Complete keyboard draft lifecycle with existing calculations and no financial side effects; one popup, ≤3 stages; Cashier draft behavior unchanged. Checkpoint 43E.

### 43F — Buyer finalization and posted bill view

**Depends on:** 43E. **Foundation:** 21–25, 29, 31–35. **Layouts:** B, D, H integration. **Coverage:** U06; prerequisites for U07–U10.

**Implementation**
- Bind Finish / Finish + Print to one existing authoritative sale finalization path. Validate draft version, parties, snapshot, readiness and capability; issue T number once in same transaction with ledger, source farmer entitlement, audit and outbox. If contract lacks idempotency, extend minimally with tests. No manually set document number.
- Posted B mode is read-only for line fields; expose settlement and source-linked correction/return entry points only once their phases pass. Default zero receipt creates unpaid posted bill, distinct from draft. Bind existing payment behavior only if it already satisfies the reviewed allocation semantics; otherwise enable new allocation footer in 43H. Avoid pretending independent transactions are one atomic operation; finalize and optional payment must be atomic if supported, or recoverably separate with explicit status and retry target.
- Print only after commit using existing job/document service; printer failure shows posted bill number and retry existing job. D refreshes once local commit succeeds. Existing document/history routes remain compatible.

| Test | Procedure | Expected result |
|---|---|---|
| F01 / U06 | Finalize draft with zero payment | Exactly one T bill, source entitlement, ledger/outbox; D unpaid |
| F02 | Finalize + print; printer unplugged | Posted once, print failed/pending separately; retry same job |
| F03 | Double click/timeout/retry; concurrent finalize on LAN | One bill/number/entitlement only; duplicate returns result or conflict |
| F04 | Attempt edit finalized line, unauthorized finalize, recovery restriction | Read-only; rejected at service, no financial writes |
| F05 | Sync finalization and compare prior historical data and web | Correct event once, same balances/counters/history, no old-client break |

**Acceptance:** Sale posting atomic and recoverable, no duplicate entitlement or number, existing sale and print regressions pass. Checkpoint 43F.

### 43G — Farmer bill preparation, issuance and source validation

**Depends on:** 43F. **Foundation:** 21, 24–25, 28–29. **Layouts:** F, D. **Coverage:** U11–U12.

**Implementation**
- F9 or farmer card opens preselected farmer/date/bill; focus farmer input or pay field for existing settlement. Show bill number, total kg, source buyer, vegetable code/type, kg, price/kg, after-commission price, gross, bag count, source T number, date and commission. Horizontal/vertical scrolling, sticky header/totals, veg summary lower left, bag total, entitlement, applied advances, other payments, outstanding and today pay field.
- Source eligible sale lines from posted B; support selection/deselection before issue. Deselecting is not cancelling a posted source sale. Wrong source values route to C after 43I; no direct edit of posted T data. Distinguish unissued entitlement, issued unpaid, partial and paid. Issue F with source IDs and existing entitlement; prevent double selection/issuance across terminals. Farmer first-print requires confirmation of vegetable/quantity with farmer; preserve same document on later reprint.
- Use actual farmer-bill/ledger contract; payment is handled by 43H. Retain existing opening balances separately in statement, not fabricated sale lines.

| Test | Procedure | Expected result |
|---|---|---|
| G01 / U11 | Create buyer sale with two farmers; select one farmer/date, issue F | Only eligible lines for that farmer; F linked to original T; no second entitlement |
| G02 / U12 | Deselect one line before issue, cancel/reopen | Source sale persists; unselected line remains eligible as appropriate |
| G03 | Two terminals issue same source lines | One allocation/issuance; second conflict with fresh preview |
| G04 | Verify 10kg × 200 and bag/veg summary; first-print confirmation | 2000 gross/150 commission/1850 entitlement before other approved charges; no print without check |
| G05 | Compare report, opening balance, source and history before/after issue | No duplicate farmer liability; old document numbers remain intact |

**Acceptance:** Correct farmer source selection and issued document; amount columns accurate; no duplicate liability; existing farmer issue regression passes. Checkpoint 43G.

### 43H — Buyer and farmer bill-to-bill, receipts, payments and advances

**Depends on:** 43F–43G. **Foundation:** 21, 26–29. **Layouts:** A within B/F, D. **Coverage:** U07–U10, U13–U17.

**Implementation**
- Shared allocation component with party/type, selected current/prior bills, original balances, manually entered allocation per selected bill, post-balance, received/paid amount, available credit/advance and method. Unchecked bills remain untouched. Show sum and unallocated amount, prohibit over-allocation, negative amounts, foreign party/stall, stale balances or reuse of consumed credits. Confirm preview → service commit → receipt/print; Enter moves to confirmation, not surprise payment.
- Buyer zero/unpaid, partial/full receipt, current-only and bill-to-bill; explicitly choose excess cash change/refund or retain as buyer credit; later credit use references source and produces no extra cash receipt. Keep original bill IDs, not merged synthetic debt. Support newly finalized bill + payment with the recovery semantics from 43F.
- Farmer partial/full payout, previous and current F allocation, unallocated advance and later advance application (no duplicate payout); preserve original balance/number. Cheque: string number including leading zero, bank, cheque date, handover date and physical handover confirmation; apply only on actual handover per existing lifecycle. Keep outstanding on unhanded cheque. No automatic farmer payment from buyer receipt.
- Use existing cash/bank/cheque ledger and allocation service; add contracts only for verified gaps. Validate live balance/version inside transaction, write audit/outbox once, return committed balances to dashboard; keep denied/retry states. No new Cashier till flow.

| Test | Procedure | Expected result |
|---|---|---|
| H01 / U07 | Buyer 100,000, receipt 80,000 then 20,000 | D shows 80k/20k then fully paid 100k; one bill ID |
| H02 / U08 | Old 20k + current 10k, pay 25k allocate 20k/5k | Old closed, current 5k; other bills untouched |
| H03 / U09 | Current-only; pay extra 1k; test return/change vs retained credit | Previous debt unaffected; excess explicitly accounted once |
| H04 / U10 | Apply 1k credit next day, retry/attempt reuse | Bill reduced once; no new cash; exhausted credit rejected |
| H05 / U13,U14 | Farmer 200k pay 50k, later pay remaining across selected F bills | D 50k/150k, original IDs; selected balances updated only |
| H06 / U15,U16 | Pay unallocated advance 1k, later allocate 1k | One cash payout and subsequent noncash allocation; no double deduction |
| H07 / U17 | Cheque 000123 created then physically handed over | Number unchanged; payable only reduced on handover; no duplicate handover |
| H08 | Concurrent settlement on two terminals; timeout/print failure; foreign bill attempt | At most valid remaining amount posted once; service denies invalid; retry print separate |
| H09 | Compare opening balance, receipts/payouts, statements and sync parity | Correct running balances; buyer receipt does not auto-pay farmer |

**Acceptance:** All buyer/farmer payment and advance scenarios pass with explicit allocations, correct cash movement and immutable document linkage. Checkpoint 43H.

### 43I — History, correction, cancellation, reversal and printing

**Depends on:** 43H. **Foundation:** 25, 27–30, 41. **Layouts:** H, C, S, B/F context. **Coverage:** U18–U21, U31 (history), U34.

**Implementation**
- H: search name/code/document number/date/type, list bill/payment/statement with linked original and replacement/reversal, operator, reason, timestamp `YYYY-MM-DD HH:mm:ss`, status, preview and permitted actions. F row/B posted row opens exact source C inline. Show update status/time on corrected rows and refresh related D/B/F/Q projections.
- C: original values locked; new farmer code at line level, new buyer at whole-bill level, source veg/bag/bill ID, before/after and preview of allocations/ledger effects. For buyer correction verify who actually paid; for farmer verify payout/vegetables. Use existing reversal/replacement with immutable history, permission and reason. Block unresolved payment dependencies or unapproved loss treatment; execute only approved linked remedies. Do not directly overwrite finalized number/price/party. Draft edits remain B.
- Cancellation and payment reversal show impact and linked source; restore obligations/credits and ledger consistently, protect against second reversal. Handle cheque status by existing contract. Implement role-specific authorization for confirmed design permissions without weakening existing owner/recovery safeguards.
- H reprint uses same immutable document and REPRINT label/reason; pending first print retries same job. S uses authorized printer/paper profile and test print; no financial transaction on test print. Preserve existing templates and document format unless design requires specific displayed data; ensure Sinhala text prints correctly.

| Test | Procedure | Expected result |
|---|---|---|
| I01 / U18 | Correct farmer on one line; buyer on whole bill; inspect settled-party case | Correct scope, linked replacement, before/after, source and audit; unresolved dependencies block |
| I02 / U19 | Cancel issued bill with and without allocation | Valid reversal only; existing payments reconciled or safely blocked; original preserved |
| I03 / U20 | Reverse partial receipt/payout; repeat request | Balances/cards reopen, allocations/ledger reverse once, duplicate rejected/idempotent |
| I04 / U21 | Reprint posted document and retry failed original | Same number, correct REPRINT vs first retry, reason/audit, no new financial movement |
| I05 / U31 | Search history by old/new IDs and party, open statement link | Both documents and timestamps linked; original values recoverable |
| I06 / U34 | Test print, authorized save, unauthorized save, printer failure | Correct profile, no document/ledger transaction, capability checked |

**Acceptance:** Finalized financial corrections and reversals source-linked, auditable and permission-safe; print behavior independent from settlement; old reports reconcile. Checkpoint 43I.

### 43J — Source-linked buyer and farmer returns

**Depends on:** 43D, 43F–43I; approved return accounting decisions in 43A. **Foundation:** 25–28, 30–35. **Layouts:** R, B/F/H context. **Coverage:** U23–U27; U22 remains draft edit.

**Implementation**
- First verify whether a distinct physical-return domain exists. If not, add minimal source-linked return record and ledger/event contracts: source T/line, farmer/entitlement/F link when applicable, original bill kg/price/rate/rent snapshot, cumulative returned kg, current kg, reason, actor/time, disposition, buyer adjustment, farmer adjustment/stall loss and linked refund/credit/lot. Do not use generic destructive deletion. Add atomic remaining-kg check, duplicate operation protection and ownership of physical stock; prevent double adjustments through buyer and farmer routes for same event. Reconcile cloud ingestion/readers and backup before exposure.
- R preview displays sold, previously returned, eligible kg, today kg, original price, amount, source and impact; allow partial or full returns with no artificial date window or extra owner approval for authorized ordinary return. Apply original gross vegetable value first to outstanding debt; excess explicitly refund or credit; original rent stays charged. Reverse original commission for returned kg in report using snapshot, not today's rate. Do not invent a second receipt for credit creation.
- Farmer state handling: before source posting = draft edit; posted T but F unissued = linked return/entitlement adjustment, not draft deletion. Unpaid F adjusts remaining entitlement under approved rule; advance/partial F shows paid and remainder, approved treatment of any overpayment. Fully paid farmer preserves payout and records stall loss/reason; no automatic clawback. Distinguish physical return from wrong-person correction and farmer-only return; block unsupported cases until approved accounting/stock contract exists.
- Create returned lot only for actual physical stock received; preserve source immutable, source link visible in B/F/H/D. Use service transaction and durable outbox. Enable immediate refund/credit only when existing/new settlement contracts are proven; deferred cash refund/resale/disposal in 43K.

| Test | Procedure | Expected result |
|---|---|---|
| J01 / U23 | Unpaid bill 10k return 3k; partial 10k paid 8k return 3k | Unpaid remaining 7k; partial debt 2k cleared, 1k refund or credit only |
| J02 / U24 | Fully paid buyer returns 10kg at 200, with package rent | 2000 refund or credit, no rent refund; commission report −150 from original rate |
| J03 / U25 | Farmer return before issue: compare draft T vs posted T | Draft edit no ledger; posted sale linked adjustment, original immutable |
| J04 / U26 | Farmer partial/advance, return reduces entitlement above/below paid amount | Correct remaining liability or explicit approved overpayment treatment; no unauthorized recovery |
| J05 / U27 | Farmer fully paid, buyer return | Original payout unchanged; approved stall loss linked with reason; commission reversal visible |
| J06 | Source sold 25kg, previous return 5kg, request 21kg then 4kg; race two terminals | 21 rejected; 4 accepted, 16kg remains returnable; no excess or duplicate lot |
| J07 | Old dated return, wrong stall, no capability, retry and alternate farmer route | Authorized old return permitted; wrong access rejected; same event cannot double-adjust |

**Acceptance:** Buyer/seller and farmer return states covered; source/quantity, commission, debt-first and loss rules reconcile; no unsupported return operation enabled. Checkpoint 43J.

### 43K — Deferred refunds, returned lots, resale and disposal

**Depends on:** 43J and approved cost/stock/refund accounting. **Foundation:** 22–23, 26–30, 31–35. **Layouts:** R, A, B. **Coverage:** U28–U30.

**Implementation**
- Show available return credits by original source and unconsumed amount; support deferred partial/full cash refund with linked debit of available credit and receipt/ledger movement, or use as buyer credit in B (43H). No refund of already consumed amount. Distinguish original sale/return/credit/refund document references.
- R returned lots: received, sold, disposed, remaining kg; allow select lot → B with locked source lot and permitted available kg, new buyer/price. Resale creates new T bill for stall-owned proceeds, no duplicate farmer entitlement. If standard sale requires farmer ID, extend explicit resale domain safely; do not invent fake farmer. Decrement lot atomically with sale finalization, not draft; reject race/overstock. Disposal records kg, reason, approved loss/cost and audit; no fabricated sale.
- Use approved cost basis and proportional cost per kg, expenses and original return adjustments once. Profit/loss = resale proceeds − approved cost basis of sold kg − applicable expenses. Report undetermined until cost basis approved; do not publish invented gain/loss. Ensure remaining inventory and ledger reconcile with original return. Add event/restore compatibility tests for all new records.

| Test | Procedure | Expected result |
|---|---|---|
| K01 / U28 | Return credit 1000, refund 400 later, apply remaining 600 to new bill | Refund 400 and credit use 600 each once; available 0; no extra cash receipt |
| K02 / U29 | Lot 10kg, sell 6kg to new buyer at 150 | New T, proceeds 900, stock 4kg; no second farmer entitlement |
| K03 / U30 | Dispose 2kg with reason; try dispose 3kg | 2kg remains; excessive disposal rejected; linked audit |
| K04 | Two terminals sell same last kg or refund same credit | One valid commit; no negative stock/credit |
| K05 | Approved fixture cost 600, expenses 50, proceeds 900 | Profit 250 only if approved cost applies to sold kg; missing policy shows undetermined/blocks required posting |
| K06 | Sync, restore and reconcile original sale/return/refund/resale/disposal | No missing/duplicate event; stock and amounts unchanged |

**Acceptance:** Deferred refund, credit, resale and disposal reconcile to source, inventory and accounts; approved cost basis documented and tested before complete rollout. Checkpoint 43K.

### 43L — Reports, statements, expenses and dashboard reconciliation

**Depends on:** 43H–43K, 43I. **Foundation:** 28–30, 31–35. **Layouts:** Q, D, H. **Coverage:** U31–U33, U47.

**Implementation**
- Q report selector derives from actual Phase 43 report registry and staff permissions; single popup with date range, buyer/farmer/vegetable filters, order, Apply/Reset, summary→detail, local cutoff, stale indication after filter change, export and print. Direct D shortcuts preselect report. Preserve previous supported reports and exact filter scope for exports.
- Cover daily sales/bill count, veg kg/bags/value, buyer activity/outstanding/statement, farmer activity/entitlement/payments/advance/statement, commission snapshot and return adjustment, cash/bank/cheque, income/expenses, corrections/reversals, bill history, return register, refund/credit, resale/disposal and approved gain/loss. Include opening balances and running totals. Use one authoritative ledger/read model, separate gross/net and financial/physical metrics; never double count partial cards or resale revenue.
- Daily expense entry inline Q: date, description/category, amount, method, confirmation, audit; dedicated approved expense write capability, positive valid amount, existing financial posting conventions and sync. Separate permission from report read. No edit of Cashier screens or cash register. If expense service absent, add minimal approved ledger event; no freeform mutation of reports.
- Extend cloud apply/report readers only as necessary for parity and versioning, not web redesign. Local results are authoritative for local cutoff; cloud freshness label reflects last applied cursor. Verify backup/restore and outbox compatibility for new event types.

| Test | Procedure | Expected result |
|---|---|---|
| L01 / U31,U32 | Open statement with opening balance and payments; apply each supported report filter | Correct running balance, cutoff and detail rows; stale flag until Apply |
| L02 / U33 | Print/export filtered result, no permission, empty range | Same cutoff/filter/totals; denied without capability; meaningful empty result |
| L03 | Return 10kg original commission 150, then resale/disposal | Report original 150, adjustment −150, net 0 for that returned line; gain/loss uses approved costs only |
| L04 / U47 | Enter expense 500 cash, retry same operation; unauthorized attempt | One 500 expense and corresponding ledger/cash report; unauthorized rejected |
| L05 | Compare six cards, reports, statements, local ledger and cloud at same cutoff | All match; cloud pending explicitly stale; no duplicate counts |
| L06 | Compare previous Phase 30/35 reports, exports and role permissions | All legacy fixtures pass; no unrelated UI or access changes |

**Acceptance:** All allowed existing and new reports present and accurate, expense entry authorized and auditable, local/cloud parity at same cutoff. Checkpoint 43L.

### 43M — Full integration, QA, rollout and Phase 44 handoff

**Depends on:** 43A–43L. **Foundation:** 38–43 and all prior impacted phases. **Layouts:** all. **Coverage:** U01–U47 and all original five scenarios.

**Implementation**
- Execute every test in this roadmap and the traceability matrix below; add automated domain/service/desktop tests for every money/permission/concurrency case. Run existing full Phase 41–43 regression suites, migrations, lint/typecheck/build, packaging, real printer and operator walkthrough on dev hardware. Test old/new client interoperability and staged rollout. No completion by screenshots alone.
- Walk all 47 flows, verify ≤3 navigation stages, dashboard visibility, F10/Enter/+ behavior, focus, no dead ends, no stacked modal navigation, correct Sinhala labels and legibility. Confirm every Billing Staff action is accessible by permitted mouse and keyboard path.
- Verify failure recovery with network loss, LAN loss, restart, SQLite transaction interruption, failed print, concurrent terminal, unauthorized request, sync retry, stale configuration, restore and recovery numbering restrictions. Verify backup includes new records; no unsupported old clients may post against incompatible contracts. Compare prior performance baseline and original Phase 43 acceptance thresholds (do not invent new SLA); use representative stall data and peak load, including two LAN terminals.
- Pilot with synthetic/staged stall, enable role-scoped feature only when acceptance met, verify old Cashier behavior and owner/admin workflows. Document safe flag-off/forward-fix recovery for newly posted records; do not revert schema destructively. Release notes and operator/QA guide, schema/contract versions, known issues and Phase 44 readiness checklist. Merge/checkpoint only with owner signoff.

| Test | Procedure | Expected result |
|---|---|---|
| M01 | Run U01–U47 individually, including no-access/error branches | All required cases pass; any unresolved case blocks release |
| M02 | Buyer draft → finalize → partial → full → reprint → return → credit/resale; farmer unpaid → advance → settlement → return | Documents, ledger, dashboard, inventory and reports reconcile; no duplicate postings |
| M03 | Internet loss, LAN loss, crash/timeout, printer unplug, repeat request | Safe local behavior; no double financial write; exact recovery status |
| M04 | Two terminals settle same obligation/return same kg; cross-stall/role/device checks | Atomic bounds, isolation, fail-closed permissions |
| M05 | Backup/verify/restore synthetic stall with new records, document counters and pending outbox; reconcile | All records and counters recover safely; recovery restrictions honored; no duplicate upload |
| M06 | Run Phase 41–43 security, full financial/failure and capacity suites against baseline | No regressions; meets original measured performance/acceptance targets |
| M07 | Old Cashier workflows, web read-only reporting, owner/admin setup, startup/installer smoke | Existing behavior preserved, no new role grant, compatible migration |
| M08 | Review rollout/rollback plan, operator guide, evidence and all phase gates | Signed off; no unresolved accounting/permission or critical functional blockers |

**Acceptance:** All 47 flows and all five scenarios verified with real QA evidence; existing test suites green; local/cloud ledger and reports reconcile; no regression in Cashier, security, recovery, numbering, sync or performance. Owner accepts design and accounting behavior. Only then resume original Phase 44. Do not mark Phase 44 itself completed.

## 5. QA — traceability and scenario walkthroughs

Use the IDs in the latest design as the required coverage set. Each row below is an executable operator test: start from D, perform the work inside the indicated popup/mode, confirm or read result; verify expected outcome in service data, dashboard and relevant reports. The phase tests above add negative paths and regressions. Mark each row PASS/FAIL/BLOCKED only after actual execution.

| ID | Phase | Workflow | Layout | 1. Entry | 2. Work | 3. Confirm | Expected result | Stages |
|---|---|---|---|---|---|---|---|---|
| U01 | 43B | Search cards | D | Short name / bill no. | ගැළපෙන පේළිය බලන්න | — | තත්ත්වය සහ අදාළ මුදල පෙනේ | 2 |
| U02 | 43E | New draft | B | F10 | Buyer සහ line ඇතුළත් කරන්න | Draft සුරකින්න | කෙටුම්පත නැවත විවෘත කළ හැක | 3 |
| U03 | 43C/E | Inline party registration / temporary identity | B P | F10 | අලුත් කේතය → inline ලියාපදිංචිය හෝ Esc / dot | Draft සුරකින්න | එකම bill එක හා focus රැකේ | 3 |
| U04 | 43E | Edit draft | B | Draft තෝරන්න | අගයන් වෙනස් කරන්න | සුරකින්න | හිමිකම තවම ලියා නැත | 3 |
| U05 | 43E | Remove line / discard draft | B | Draft තෝරන්න | පේළිය ඉවත් කරන්න හෝ මුළු draft අත්හරින විකල්පය තෝරන්න | වෙනස තහවුරු කරන්න | තෝරාගත් scope පමණක් ඉවත් වේ | 3 |
| U06 | 43F | Finalize buyer bill | B | F10 / draft | Lines හා එකතුව බලන්න | Finish හෝ Finish + Print | T බිල සහ source farmer lines | 3 |
| U07 | 43H | Buyer partial/full receipt | B A | Buyer tile | මුදල, ක්‍රමය හා පසු ශේෂය බලන්න | ලැබීම තහවුරු කරන්න | අර්ධ නම් කොටු දෙකක්; පූර්ණ නම් ඉතිරිය වැසේ | 3 |
| U08 | 43H | Buyer bill-to-bill | B A | Buyer bill | පෙර බිල් ටික් කර එක් එක් allocation බලන්න | තහවුරු කර receipt ගන්න | තෝරාගත් බිල්වලට පමණක් ලැබීම | 3 |
| U09 | 43H | Current-only / excess payment | B A | Buyer bill | පෙර බිල් හිස්ව තබා අතිරික්තයට ආපසු දීම හෝ බැර තෝරන්න | තහවුරු කරන්න | අතිරික්තය තේරීම අනුව ආපසු හෝ buyer credit | 3 |
| U10 | 43H | Apply prior credit | B A | Buyer bill | ආපසු ලැබීම් බැර තෝරා ප්‍රමාණය බලන්න | තහවුරු කරන්න | බැර එකවර යෙදේ | 3 |
| U11 | 43G | Prepare/issue farmer bill | F | F9 | ගොවියා, දිනය, eligible source lines තෝරන්න; අවශ්‍ය line පරීක්ෂා කරන්න | බිල නිකුත් කරන්න | F බිල හා මුල් T අංක සම්බන්ධයි | 3 |
| U12 | 43G | Deselect farmer line before issue | F | F9 | තෝරාගත් line තේරීම ඉවත් කරන්න | තේරීම සුරකින්න හෝ ආපසු | මුල් විකිණීම පවතී | 3 |
| U13 | 43H | Farmer partial/full payment | F A | Farmer tile | හිමිකම හා කලින් ගෙවූ මුදල බලා අද ගෙවීම ඇතුළත් කරන්න | තහවුරු කර print | අදාළ ගොවි ශේෂය අඩු වේ | 3 |
| U14 | 43H | Farmer bill-to-bill | F A | F9 / ඉතිරි tile | පෙර සහ අද F අංක තෝරා ගෙවීම බෙදන්න | තහවුරු කරන්න | තෝරාගත් වගකීම් පියවේ | 3 |
| U15 | 43H | Unallocated farmer advance | F A | F9 · ගොවියා | Advance mode, ක්‍රමය, මුදල බලන්න | තහවුරු කරන්න | පසුව යෙදිය හැකි advance | 3 |
| U16 | 43H | Apply prior advance | F A | ගොවි බිල | ලබාගත හැකි advance සහ බිල් තෝරන්න | යෙදීම තහවුරු කරන්න | අලුත් cash payout එකක් නොලියවේ | 3 |
| U17 | 43H | Cheque handover | F A | F9 | Cheque විස්තර, මුදල සහ භාරදීම සලකුණු කරන්න | ගෙවීම තහවුරු කරන්න | භාරදුන් විට වගකීම අඩු වේ | 3 |
| U18 | 43I | Correct finalized bill | H F C | F8 / F row | වැරදි සහ නිවැරදි අගය, හේතුව, බලපෑම බලන්න | replacement තහවුරු කරන්න | පැරණි හා නව අංක සම්බන්ධයි | 3 |
| U19 | 43I | Cancel bill | H C | F8 · බිල | අදාළ ගෙවීම් හා නිරාකරණය කළ හැකිද බලන්න | අවසර සහිත reversal තහවුරු කරන්න | මුල් ලේඛනය සමඟ reversal | 3 |
| U20 | 43I | Reverse payment | H C | F8 · receipt | හේතුව හා නැවත විවෘත වන බිල් බලන්න | Reversal තහවුරු කරන්න | cash/allocations එකවර හැරවේ | 3 |
| U21 | 43I | Reprint | H | F8 · ලේඛනය | Preview හා reprint හේතුව | Print | එකම අංකය සහ REPRINT ලේබලය | 3 |
| U22 | 43E | Buyer draft return | B | Buyer draft | වැරදි/ඉවත් කළ kg හෝ line වෙනස් කරන්න | Draft සුරකින්න | තවම විකිණීමක් post වී නැත | 3 |
| U23 | 43J | Buyer unpaid/partial return | B R | Buyer bill · Return | ලැබුණු kg, එකතුව සහ ණය/බැර බෙදීම බලන්න | Return තහවුරු කරන්න | ණය අඩුවීම හා ඉතිරි බැර වෙන් වේ | 3 |
| U24 | 43J | Buyer paid return | B R | Paid tile · Return | මුල් line, kg, හේතුව, refund හෝ තබන credit තෝරන්න | Return තහවුරු කරන්න | cash refund හෝ buyer credit | 3 |
| U25 | 43J | Farmer return before issue | F R | F9 · line | විකිණීමක් දැනටමත් post වීද බලන්න; post වී ඇත්නම් source-linked return තෝරන්න | අදාළ return හෝ draft වෙනස තහවුරු කරන්න | පැවති source sale තත්ත්වයට ගැළපෙන ප්‍රතිඵලය | 3 |
| U26 | 43J | Farmer partial/advance return | F R | ගොවි ඉතිරි tile | අදාළ kg, අඩුවන හිමිකම හා දැනට ගෙවූ මුදල බලන්න | අනුමත adjustment තහවුරු කරන්න | ඉතිරි වගකීම හෝ පැහැදිලි overpayment | 3 |
| U27 | 43J | Farmer fully paid return | F R | ගෙවූ ගොවි බිල | අදාළ kg හා කඩයට සිදු වූ පාඩුවේ හේතුව ලියන්න | අනුමත adjustment තහවුරු කරන්න | ලේඛනගත ගැළපීම; මුල් payout රැකේ | 3 |
| U28 | 43K | Deferred refund | R A | Returns · pending credit | credit තෝරා අද ගෙවන මුදල දක්වන්න | Refund තහවුරු කරන්න | භාවිත නොකළ credit හා cash යාවත්කාලීන | 3 |
| U29 | 43K | Resale | R B | Returns · lot | නව buyer, ලබාගත හැකි kg, මිල | නව අලෙවිය තහවුරු කරන්න | නව T බිල සහ lot balance | 3 |
| U30 | 43K | Disposal | R | Returns · lot | kg සහ හේතුව ඇතුළත් කරන්න | බැහැර කිරීම තහවුරු කරන්න | අදාළ ප්‍රමාණය stock එකෙන් අඩු වේ | 3 |
| U31 | 43I/L | History / statements | H Q | F8 හෝ party | ලේඛනය / statement තෝරන්න | — | running balance සහ මුල් අංකය | 2 |
| U32 | 43L | View report | Q | Report shortcut | Filters තෝරා Apply කරන්න | — | කාලසීමාව සහිත ප්‍රතිඵල | 2 |
| U33 | 43L | Export / print report | Q | Reports | වර්ගය, filters, cutoff බලන්න | Export / Print | පෙන්වූ පරාසයේ ප්‍රතිඵල | 3 |
| U34 | 43I | Print settings | S | F4 | මුද්‍රකය/කඩදාසි තෝරා test print බලන්න | සුරකින්න | අවසර ඇති සැකසුම සුරැකේ | 3 |
| U35 | 43C | Create buyer | P | F6 | නව කේතය සහ නම | සුරකින්න | සක්‍රිය ලැයිස්තුවේ පෙනේ | 3 |
| U36 | 43C | View buyer | P | F6 | කේතයෙන් සොයා පේළිය බලන්න | — | විස්තර පෙනේ | 2 |
| U37 | 43C | Edit buyer | P | F6 | පේළිය තෝරා නම/විස්තර නිවැරදි කරන්න | සුරකින්න | අලුත් entries වෙත වෙනස යෙදේ | 3 |
| U38 | 43C | Deactivate buyer | P | F6 | භාවිතය හා හේතුව බලන්න | අක්‍රිය කිරීම තහවුරු කරන්න | පරණ බිල් සෙවිය හැක | 3 |
| U39 | 43C | Create farmer | P | F7 | නව කේතය සහ නම | සුරකින්න | සක්‍රිය ලැයිස්තුවේ පෙනේ | 3 |
| U40 | 43C | View farmer | P | F7 | කේතයෙන් සොයා පේළිය බලන්න | — | විස්තර පෙනේ | 2 |
| U41 | 43C | Edit farmer | P | F7 | පේළිය තෝරා නම/විස්තර නිවැරදි කරන්න | සුරකින්න | අලුත් entries වෙත වෙනස යෙදේ | 3 |
| U42 | 43C | Deactivate farmer | P | F7 | භාවිතය හා හේතුව බලන්න | අක්‍රිය කිරීම තහවුරු කරන්න | පරණ බිල් සෙවිය හැක | 3 |
| U43 | 43D | Create vegetable/package | V | F5 | නව කේතය සහ නම | සුරකින්න | සක්‍රිය ලැයිස්තුවේ පෙනේ | 3 |
| U44 | 43D | View vegetable/package | V | F5 | කේතයෙන් සොයා පේළිය බලන්න | — | විස්තර පෙනේ | 2 |
| U45 | 43D | Edit vegetable/package | V | F5 | පේළිය තෝරා නම/විස්තර නිවැරදි කරන්න | සුරකින්න | අලුත් entries වෙත වෙනස යෙදේ | 3 |
| U46 | 43D | Deactivate vegetable/package | V | F5 | භාවිතය හා හේතුව බලන්න | අක්‍රිය කිරීම තහවුරු කරන්න | පරණ බිල් සෙවිය හැක | 3 |
| U47 | 43L | Record daily expense | Q | D · ආදායම්/වියදම් | විස්තරය, මුදල හා ක්‍රමය ඇතුළත් කරන්න | සුරකින්න | කඩේ වියදම හා cash report යාවත්කාලීන වේ | 3 |

The matrix retains the source Sinhala workflow steps and outcomes to prevent accidental changes to scenario intent; the English implementation instructions and phase-specific fixtures above define how to test them.

### Original five scenario coverage (end-to-end)

| Scenario source | Operator sequence | Primary phases | Verification |
|---|---|---|---|
| S1 Main Dashboard | Open D, search each buyer/farmer card, open a draft, settle partial and full | 43B, 43E–H, 43L | Correct six-card distribution, same ID in two partial cards, draft excluded, statements match |
| S2 Create New Bill | F10 → enter buyer/farmer (registered/unregistered/dot), vegetables, package/weight, Enter and + → save/finalize/print | 43C–F, 43H–I | Reopen on another terminal, correct totals, one bill/entitlement, read-only historical price strip, no duplicate print posting |
| S3 Bill-to-Bill | Open buyer/farmer card → select prior/current obligations and manual amounts → confirm | 43H | Buyer 100k/80k/20k; farmer 200k/50k/150k; selected bills only, over/under and advances explicit |
| S4 Farmer Bill / Update | F9 → select source rows and review veg/commission → issue/pay; separate H/F correction flow | 43G–I | Original source T IDs, all columns, farmer summary, correct party scopes, timestamp and audit, balances synchronized |
| S5 Buyer Return Option | Open paid buyer source → return with reason → refund/credit; separate next-day use/resale flow | 43J–L, 43H | Original payout preserved if farmer paid; debt-first, no rent refund, original commission reduced, next-day credit and resale correctly reported |

### Expanded functional coverage

Buyer billing: draft CRUD (U02–U06/U22), bill-to-bill and full/partial (U07–U10), posted correction/cancellation (U18–U20). Farmer billing: source selection/issue (U11–U12), advance and full/partial (U13–U17), posted changes (U18–U20). Buyer/Farmer CRUD (U35–U42). Seller/buyer return before complete, bill-to-bill, paid (U22–U24/U28–U29); farmer return before issue, advance/partial and paid (U25–U27). Catalog (U43–U46). History/reprint/settings (U21/U31/U34). Reports and expenses (U31–U33/U47). Each has phase-specific checks and negative/failure cases.

### QA evidence template (copy for each case)

| Field | Record |
|---|---|
| Test ID / U ID / Phase | |
| Build commit / local schema / cloud version | |
| Dev stall / role / terminal / fixture IDs | |
| Steps and expected result | |
| Actual result and ledger/report cutoff | |
| Bill / payment / return / event / operation IDs | |
| Screenshot, log or automated test reference | |
| PASS / FAIL / BLOCKED | |
| Defect ID / retest result / QA reviewer | |

### Final release checklist

- [ ] Phase 43 baseline and source/capability mapping verified; additional scenario document differences resolved if applicable.
- [ ] 43A–43M individual gates passed and commits recorded.
- [ ] Every U01–U47 passed, original five scenarios walked through, all Billing Staff flows ≤3 navigation stages.
- [ ] Confirmed financial rules implemented; all open accounting decisions approved and tested, no guessed postings.
- [ ] Billing Staff role and Cashier isolation verified in UI and service; direct unauthorized calls rejected.
- [ ] Old history, opening balances, bill numbers and immutable snapshots preserved.
- [ ] Financial transactions and ledger/report parity verified; local/cloud sync retry/reconcile and backup/restore passed.
- [ ] Real printer, offline/online, two-terminal race, failure/recovery and performance suites passed.
- [ ] Operator guide, QA evidence, rollout/forward-fix plan and owner signoff complete.
- [ ] Resume **original Phase 44** from the verified checkpoint; Cashier redesign remains a separate later scope.
