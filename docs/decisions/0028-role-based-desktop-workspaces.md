# 0028 — Role-Based Desktop Workspaces

- Status: Accepted
- Date: 2026-12-06

## Context and source

Phases 43A–43M introduced the Billing Staff workspace behind `isBillingStaffWorkspaceEnabled()` / `POLIVO_BILLING_STAFF_WORKSPACE=1`. The Electron renderer kept the Phase 07 left-rail `AppShell` (ADR 0015) as the fallback for cashier sessions, unresolved roles, and every session when the flag was off. One `App.tsx` page mixed host setup, terminal enrollment, staff sign-in, the owner's `StaffAdminPanel`, and nine legacy views.

The owner instruction recorded in `docs/context/current-issues.md` (2026-12-06) is: there must be one role-driven model, not two shells. Owner sees the Billing workspace and the Cashier workspace (cashier functions to be built later); Billing Staff sees the Billing workspace only; Cashier sees the Cashier workspace only. Host configuration and desktop sign-in must follow the same model.

## Decision

1. **Role selects the shell.** After sign-in, `GET /local-auth/session` `accessRole` decides the workspace:

   | `accessRole` | Workspace |
   |---|---|
   | `owner` | Billing workspace by default; may switch to the Cashier workspace |
   | `billing_staff` | Billing workspace only |
   | `cashier` | Cashier workspace only |
   | `null` (membership not in applied access snapshot) | No workspace. A "No role assigned" screen with Switch staff / Sign out |

   The pure resolver lives in `apps/desktop/src/renderer/src/shell/resolve-desktop-screen.ts`.

2. **Owner workspace switch.** The account (profile) menu offers "Switch to Cashier workspace" / "Switch to Billing workspace" to the owner only. The choice is remembered per device in renderer `localStorage` (non-sensitive). Other roles see no switch entry.

3. **Staff administration.** `StaffAdminPanel` (add cashier / billing staff, capability activation) is reachable only through an owner-only **Staff** entry in the account menu, opening the `staff_admin` popup inside the Billing workspace. `destinationMode("staff_admin")` is `existing` only when `isLocalOwner` is true. No capability is granted.

4. **Pre-sign-in screens.** Host activation, terminal enrollment, and host address verification live on a dedicated **Setup** screen (`shell/SetupScreen.tsx`); staff code / secret sign-in lives on a dedicated **Sign-in** screen (`shell/SignInScreen.tsx`) with a "Change host connection" link back to Setup. The connection, enrollment, and session IPC handlers are unchanged and stay in `App.tsx` / the main process.

5. **Legacy shell removed.** The nine-view left-rail page is deleted from `App.tsx`. `AppShell` is always mounted with `hideSidebar` and empty navigation on desktop; the top strip carries the connection `StatusIndicator` only. The legacy panel components remain in the repository because the Billing workspace popups reuse them.
   Amendment 2026-12-06: the top strip is rendered only on the Setup and Sign-in screens. Signed-in workspaces hide it; the shared `AccountMenu` trigger shows the stall name over the role label beside the profile icon.

6. **Flag removed.** `POLIVO_BILLING_STAFF_WORKSPACE`, `readBillingStaffWorkspaceEnabled`, `isBillingStaffWorkspaceEnabled`, and the `billingStaffWorkspaceEnabled` field on `desktopConnectionStatusSchema` are removed. There is no fallback shell to select.

7. **Cashier placeholder.** `cashier/CashierWorkspace.tsx` renders the shared header (Local/Cloud status, account menu) and an empty state only. It exposes no financial action. Cashier functionality is a later phase.

8. **Capabilities still authorize.** Role only selects the shell (ADR 0009). Stall-service enforces capabilities on every mutation; hiding a control is not authorization.

## Reasoning

- One role-driven model is simpler to reason about, test, and support than a flag plus two shells.
- The flag's only purpose was to fall back to the legacy shell; once that shell is gone the flag is dead configuration.
- Keeping setup and sign-in as separate screens stops a signed-in workspace from sharing a page with enrollment and credential forms.
- Putting Staff admin behind an owner-only menu entry preserves the only owner administration path without re-introducing a left rail.
- A visible cashier placeholder prevents a cashier from silently landing in the billing shell and makes the pending scope explicit.

## Consequences

- Supersedes ADR 0015 §1 (left-rail `AppShell` as the desktop shell). The desktop shell is now full-width per workspace with no sidebar.
- Supersedes the 43B role table and 43M §55/§56 statements that "Cashier keeps the legacy shell" and "flag default-off". Those guides remain as historical records; `phase-43m-final-role-capability-matrix.md` carries a pointer to this ADR.
- The `ui-context.md` "Application shell" and "Desktop billing" bullets now reference this ADR for desktop.
- The owner's legacy Payments, Farmers, Buyers, Catalog, Settings, and Reports pages are no longer reachable as pages; their functionality is reached through the Billing workspace F-key popups (F4 Settings carries the full settings stack). StaffAdmin moves to the account menu.
- Cashier users have no operational surface until the Cashier workspace phase ships. This is a deliberate, visible gap, not a regression hidden behind a shell.
- Phase 43A–43M acceptance status is unchanged. Decisions 01–07 and all financial commit gates remain as recorded.

## Related

- [`0009-tenant-onboarding-and-roles.md`](./0009-tenant-onboarding-and-roles.md)
- [`0015-desktop-billing-chrome.md`](./0015-desktop-billing-chrome.md) (partially superseded)
- [`../context/ui-context.md`](../context/ui-context.md)
- [`../context/current-issues.md`](../context/current-issues.md)
- [`../billing-staff/phase-43m-final-role-capability-matrix.md`](../billing-staff/phase-43m-final-role-capability-matrix.md)
- [`../implementation/43B-dashboard-popup-shell-keyboard-and-role-boundary.md`](../implementation/43B-dashboard-popup-shell-keyboard-and-role-boundary.md)
- [`../implementation/43M-full-integration-qa-rollout-and-phase-44-handoff.md`](../implementation/43M-full-integration-qa-rollout-and-phase-44-handoff.md)
