# Phase 43M final role and capability matrix

**Date:** 2026-12-04  
**Status:** Unchanged from [phase-43a-role-capability-matrix.md](./phase-43a-role-capability-matrix.md). Decision 01 remains **Unresolved**. No grants added or removed in 43M.

> **Superseded shell mapping (2026-12-06):** The flag column and the "Legacy / Cashier shell" rows below are historical. [ADR 0028](../decisions/0028-role-based-desktop-workspaces.md) removed `POLIVO_BILLING_STAFF_WORKSPACE` and the legacy shell; role alone selects the workspace (Owner → Billing or Cashier, Billing Staff → Billing, Cashier → Cashier placeholder). Capability grants in this document are unchanged.

## Roles in force

| Cloud / local role | Desktop shell when flag OFF | Desktop shell when flag ON |
|---|---|---|
| `billing_staff` | Legacy left-rail shell | Billing Staff workspace (F4–F10) if signed-in role matches |
| `cashier` | Legacy Cashier shell | Legacy Cashier shell (workspace must not mount) |
| `owner` | Legacy shell; may mount Billing Staff workspace when flag ON | Same |

Hiding a control is not authorization. Stall-service enforces capabilities on mutations.

## Recommended profiles (unchanged)

Billing-staff defaults still omit: `reports.view_financial`, `data.export`, `payments.receive_trader`, `payments.pay_farmer`, `payments.record_cheque`, `payments.reverse`, `bills.correct_finalized`, `bills.cancel_finalized`.

Cashier defaults still include payments and financial reports and omit finalize, reprint, catalog, and corrections.

Returns, refunds, resale, disposal, and expenses still have **no dedicated capability** because Decision 01 is unresolved and posting is gated.

## Feature flag vs authorization

`isBillingStaffWorkspaceEnabled()` / `POLIVO_BILLING_STAFF_WORKSPACE=1` only selects the workspace shell. It does **not** grant financial capabilities and does **not** remove commit gates.

## 43M verification

- Gate and permission unit tests remain green (desktop billing-staff 74/74; domain permissions covered in Phase 42/domain suites).
- Live M38/M39 staff authorization walkthrough: **NOT RUN**.
- Approved production capability matrix: **BLOCKED** pending Decision 01.
