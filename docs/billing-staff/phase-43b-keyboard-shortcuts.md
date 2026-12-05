# Phase 43B keyboard shortcuts

**Date:** 2026-12-02

These keys are registered only while the Billing Staff workspace is mounted. They are removed on unmount, sign-out, and when the rollout flag is off. They are not registered on the cashier or owner shell.

`billing-shortcuts.ts` is unchanged. Ctrl chords, including Ctrl+F5, are ignored by the new matcher so the existing billing map still owns them.

| Key | Action while no popup is open | Action while a popup is open |
| --- | --- | --- |
| F10 | Open the buyer-bill unavailable shell | Close that shell when it is the active popup. Otherwise ignored |
| F9 | Open the farmer-bill unavailable shell | Ignored |
| F8 | History, if a bill capability is already present; otherwise forbidden | Ignored |
| F7 | Farmers, if `parties.register_edit` is already present; otherwise forbidden | Ignored |
| F6 | Buyers, same party capability | Ignored |
| F5 | Catalog, if `catalog.manage` is already present. `preventDefault` stops a workspace reload | Ignored |
| F4 | Print settings, if `documents.print` is already present | Ignored |
| Esc | No popup to close | Close the deepest layer. An unsaved primary layer stays open |
| Returns button | Unavailable shell | Does not open a second popup |
| Reports button | Forbidden for the default Billing Staff profile | Does not open a second popup |

Repeated keys (`event.repeat`), composition, and Ctrl, Alt, or meta chords are ignored. F4–F10 do not open a second popup. Focus stays inside the dialog and returns to the invoking control when the popup closes. Search text remains on the dashboard.
