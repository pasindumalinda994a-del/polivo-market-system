# Phase 43M business decision register

**Date:** 2026-12-04  
**Rule:** Do not create competing decision IDs. Do not fabricate project owner approval. Source of truth remains [phase-43a-business-rule-decisions.md](./phase-43a-business-rule-decisions.md).

| Decision ID | Decision Title | Current Status | Exact Approved Business Rule | Approved By | Approval Date | Affected User Flows | Affected Service Operations | Required Implementation Changes | Required Tests | Remaining Restrictions |
|---|---|---|---|---|---|---|---|---|---|---|
| 01 | Role and capability boundary | **Unresolved** | None approved | — | — | U07–U10, U13–U21, U23–U34, U47 | Payment, correction, reprint, report, export, return, refund, expense routes | Owner-approved capability list for `billing_staff` only; no cashier rename | Capability grant + denial suite | No new grants; write paths stay permission-aware / blocked |
| 02 | Packaging rules | **Unresolved** | None approved | — | — | U06, U43–U46, return rent behaviour | Finalize path, package-rule snapshot | Snapshot-on-post + rent posting only after approval | Packaging calculation + historical snapshot tests | Preview only; ADR 0003 packaging weight path remains for posts |
| 03 | Financial precision and rounding | **Unresolved. CONFLICT with ADR 0003** | None approved | — | — | U06 and all monetary totals | Finalize, payments, returns, resale | Replace “no nearest-rupee” only via accepted ADR | Rounding residual + allocation tests | Nearest-rupee preview non-authoritative; posted bills sum line paisa |
| 04 | Farmer return after partial payment | **Unresolved. BLOCKED** | None approved | — | — | U25–U27 | `POST /returns` farmer paths | Approved overpayment / advance / loss treatment | Farmer return lifecycle + reconciliation | HTTP 409 commit gate preserved |
| 05 | Incorrect buyer or farmer financial assignment | **Unresolved. CONFLICT + BLOCKED** for settled-party posting | None approved | — | — | U18–U19 settled paths | Correction/cancel when allocations or farmer bills exist | Linked remedy + loss account; keep ADR 0016 blockers until then | Settled correction suite | Do not weaken ADR 0016 blockers |
| 06 | Returned stock, resale and cost accounting | **Unresolved. BLOCKED** | None approved | — | — | U23–U24, U29–U30 | Return lot intake, resale finalize, disposal, P/L | Cost basis, ownership, disposal account | Stock + cost reconciliation | HTTP 409; P/L text **Not yet determined** |
| 07 | Refund and expense accounting | **Unresolved. BLOCKED** | None approved | — | — | U09–U10, U24, U28, U47 | Deferred refund, return credit, `POST /expenses` | Expense categories/methods; refund vs credit cash treatment | Expense + refund lifecycle | HTTP 409; no invented ledgers |

## Beginner summary for the project owner

1. **Permissions (01):** Which money and report actions may Billing Staff do? Today many payment and report actions are cashier/owner only.
2. **Packaging (02):** How package weight deduction and rent should appear on new bills.
3. **Rounding (03):** Whether the final bill should round to the nearest rupee. Current approved rule does **not**.
4. **Farmer returns after partial pay (04):** What happens if a farmer was already paid something when goods come back.
5. **Wrong party (05):** How to fix a bill after money already moved, without deleting history.
6. **Returned stock cost (06):** Who owns returned stock and how profit/loss is calculated.
7. **Refunds and expenses (07):** How cash refunds and daily expenses are recorded.

Until you approve each item in writing, the system keeps those money posts blocked.

## Effect on Phase 44

Any unresolved mandatory financial decision keeps full production acceptance and Phase 44 readiness **BLOCKED** (guide §72).
