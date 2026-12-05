# Phase 43L — Reports and statements workflow

**Date:** 2026-12-04

Layout Q is `ReportsStatementsPopup`, mounted from `App.tsx` when the Billing Staff popup type is `reports`. The legacy Cashier Reports nav still renders `ReportsPanel`. The dashboard stays mounted behind one primary popup. No new F-key was added.

## Entry points

Each entry sets a preset on popup context and replaces the current popup so only one shell remains:

- Dashboard **Reports** opens Q with no report forced.
- Shortcut buttons set a report type and do not display amounts. They stay disabled without `reports.view_financial`.
- Buyer Details and Farmer Details **Open in Reports** set `outstanding` plus the party and `statementPartyKind` (`farmer` or `trader`).
- History **Open report** sets `corrections_reversals`.
- Returns **Return register** sets `return_register`.

## Apply, Reset, and stale results

Filters follow the selected definition. Apply stores that filter set and runs the report. Editing a field after Apply sets the on-screen status to stale and disables Print and Export. Reset restores the default dates and sort and clears the result. A newer response cannot replace the screen after a later Apply, because each request carries a generation counter.

## Statements

When a party and party kind are on the context and the user has `accounts.view`, Q renders `AccountStatementPanel` with the existing staff key. Opening, running, and closing balances, the as-of date, and pagination come from `polivoAccounts`. Layout Q does not recompute them.

## Result labeling

`reportResultStatus` maps a failed query to `error`, a stale filter set to `stale`, `data_unavailable` or `access_denied` to `unavailable`, and a limitation that says blocked, not yet determined, or incomplete to `incomplete`. `no_activity` without those limitations is `empty`. The popup shows the source, `recordingCutoffAt`, and the limitations or `emptyReason` from the report DTO.

A row source reference selects detail inside this popup. It does not open a second shell.
