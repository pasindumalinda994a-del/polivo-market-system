# Operator acceptance checklist — Phase 42

Beginner-friendly journey using current UI labels. Record evidence for each step.
Keep real enrolled-host, two-PC LAN, physical printer, private cloud backup, and replacement-host results **separate** from automated suite passes.

| # | Action | Expected result | Evidence to record | If it fails |
| - | ------ | --------------- | ------------------ | ----------- |
| 1 | Sign in as local owner on enrolled host | Owner workspace opens | Screenshot + stall id | Check enrollment / local staff activation |
| 2 | Verify opening balances | Farmer/trader openings match expected sheet | Balance readout + date | Do not invent openings; re-prep from Accounts |
| 3 | Create farmer and buyer test records | Two farmers, two buyers visible | Short codes | Fix validation; do not reuse production parties |
| 4 | Enter multiple bag weights (32 / 28.50 / 19.25) | Total 79.75 kg; edit/remove match sheet | Weight preview | Compare to oracle weight example |
| 5 | Finalize buyer billing | Trader receivable + farmer payable match oracle | Bill number + totals | Capture request id; do not re-finalize with new key blindly |
| 6 | Generate farmer bills | Grouping only; no second payable | Farmer bill number | Check inclusion blockers |
| 7 | Record partial and complete payments | Outstanding matches oracle | R-/P- references | Preview before post |
| 8 | Record cheque handover (`001234`) | Leading zeros preserved; farmer paid | Cheque fields | Buyer cheques must be rejected |
| 9 | Correct a finalized transaction | Reverse-and-replace linked; history intact | Correction reason | Stop if farmer-bill/allocation blocks |
| 10 | Reverse a payment | Balance restored once | Reversal link | Full reverse only |
| 11 | Compare statements/reports to expected-value sheet | Totals and lines agree | Export CSV/PDF | Quiesce sync before cloud compare |
| 12 | Print and reprint | No balance change | Print job ids | Physical printer is separate evidence |
| 13 | Disconnect internet; permitted local work | Local billing still works | Offline note | Access expiry must fail closed |
| 14 | Reconnect; verify cloud parity | Common boundary matches | Sync cursor + report totals | Do not reset cursors to force green |
| 15 | Create and verify a backup | Verify PASS | Backup id + level | Wrong key must fail |
| 16 | Run an isolated restore | Candidate assess; success vs block distinguished | Journal state | Do not clear recovery locks manually |
| 17 | Supported recovery drill | Drill A/B as available; C/D may be PENDING | Drill log | Cloud-ahead must block when unsupported |
| 18 | Fresh staff and terminal access | Restricted caps deny finalize/pay/export/restore | Denial responses | Reuse Phase 41 matrix |
| 19 | Inspect monitoring + export redacted diagnostics | No secrets in bundle | Bundle filename | Monitoring failure must not undo sales |

## Expected-value sheet

Use [financial-reference-scenarios.md](./financial-reference-scenarios.md) and `tests/financial-oracle` hand-calculated examples.
