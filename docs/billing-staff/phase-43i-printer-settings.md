# Phase 43I — Printer settings (Layout S)

F4 opens `PrintSettingsPopup` inside the Billing Staff popup (not the full legacy Settings stack for this destination).

## Controls

- System printer selection (terminal-local).
- Paper profile: `thermal-80mm-test` / `a4-paged-test` (uncalibrated).
- Stall print identity name/address.
- Save Preferences via `polivoPrint.setConfig` / `setStallIdentity`.
- Test Print uses `documentKind: "test_page"` — nonfinancial.

Capability gate: `documents.print` (and related settings caps already used by `destinationMode("print_settings")`).
