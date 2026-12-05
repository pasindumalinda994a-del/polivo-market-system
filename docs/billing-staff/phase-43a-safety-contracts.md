# Phase 43A safety contracts

**Date:** 2026-12-02  
**Authority:** These are target contracts for Phases 43B–43M. They do not replace an Accepted ADR. Where they conflict with ADR 0003 or ADR 0016, the ADR remains the posting rule until a later accepted decision says otherwise. Phase 43A did not change financial behavior.

The new workspace is off. `isBillingStaffWorkspaceEnabled()` defaults to false and is not consulted by the desktop or the stall service.

## UI contracts (for 43B onward)

### Main dashboard

The Billing Staff main dashboard stays mounted and visible behind the active popup. Workflows open as popups. Do not add a separate full-page Billing Staff workspace.

Buyer side, left: received payments; remaining outstanding; unpaid bills and drafts.  
Farmer side, right: payments made; remaining outstanding; unpaid farmers and unissued entitlements.

A partially settled bill may appear in both the paid card and the remaining card. Both rows use the same original bill id. Count the bill once. Drafts are visually distinct and are excluded from posted totals.

### Three stages

1. Open the popup from the dashboard.
2. Enter, select, edit, or review inside that popup.
3. Confirm and return to the dashboard.

Read-only work may stop at two stages. Several fields in stage 2 are still one stage. Do not skip validation, financial preview, or the service capability check to stay inside three stages. Recovery and owner-approval paths are not successful three-stage commits.

### Popup behavior

Only one primary popup is active. Related actions use inline panels or modes. The dashboard remains behind it. Failed validation keeps the input. Horizontal and vertical scrolling stay available. Focus is trapped while the popup is open and returns to the invoking control on close. A successful local commit refreshes the affected dashboard data.

### Keyboard shortcuts

Scoped to the Billing Staff workspace only, after 43B enables it:

| Shortcut        | Function                                              |
| --------------- | ----------------------------------------------------- |
| F10             | Create buyer bill, or safely save and close the draft |
| F9              | Farmer bill                                           |
| F8              | Bill history                                          |
| F7              | Farmer management                                     |
| F6              | Buyer management                                      |
| F5              | Vegetable and packaging catalog                       |
| F4              | Authorized print settings                             |
| Enter           | Select, navigate, or confirm in context               |
| Esc             | Close suggestion, then inline panel, then popup       |
| +               | Recall the previous vegetable or price in that field  |
| Tab / Shift+Tab | Move between controls                                 |
| Space           | Toggle a checkbox                                     |

The current workspace keeps `billing-shortcuts.ts` (Ctrl+N, Ctrl+B, Ctrl+L, Ctrl+S, Ctrl+R, Ctrl+Enter, Ctrl+D, Ctrl+/, Esc). Do not bind F4–F10 on the Cashier path. Ignore repeated key events so one gesture cannot post twice. The service idempotency key remains the duplicate guard.

## Financial contracts

Posted records are immutable. Corrections use linked reverse-and-replace. Drafts do not create finalized sales, receivables, farmer entitlements, posted commission, posted payments, or final document numbers.

### Weight and packaging (target)

Net weight = gross − (package quantity × deduction per package). Buyer vegetable value and farmer entitlement use that same weight. Reject a negative net. Zero net weight stays unresolved (Decision 02). Package rent = quantity × rent per package. The quantity is not money.

Current code subtracts `packaging_weight_hundredths` on the line and has no per-package rent column. That current formula stays until Decision 02 is accepted and 43D ships a snapshot.

### Buyer total and commission (target)

Vegetable value = billing weight × price per kg. Buyer bill total = sum of vegetable values + packaging rent.

Commission uses the configured versioned policy, not a rate hardcoded in the UI. The confirmed example bands match ADR 0003 and `ADR_REFERENCE_COMMISSION_BANDS`: below Rs.200 → Rs.5/kg; Rs.200–400 inclusive → Rs.15/kg; above Rs.400 → Rs.50/kg. Example: 10 kg at Rs.200 → Rs.2,000 gross, Rs.150 commission, Rs.1,850 farmer entitlement before other approved charges. Each posted line keeps `applied_commission_rate_per_kg_minor` and `applied_commission_amount_minor`.

### Rounding (current rule remains)

Storage is integer paisa and integer hundredths of a kilogram. Line products use bigint half-up (`roundHalfUpRatio`). ADR 0003 sums those line amounts and does **not** round the final bill to the nearest rupee. The design example Rs.200.80 → Rs.201 is Decision 03 and is not in force. Do not use binary floating point for money.

### Bill-to-bill (target)

Buyer example: bill Rs.100,000, received Rs.80,000, remaining Rs.20,000, same bill id on both dashboard cards. Farmer example: entitlement Rs.200,000, paid Rs.50,000, remaining Rs.150,000, same farmer bill id. The operator chooses each bill and amount. Unselected bills stay unchanged. Unallocated farmer advances are distinct from allocated advances. Applying an advance does not create another cash payout. Buyer settlement does not pay the farmer. Overpayment is an explicit refund or credit only after Decision 07. Until then, ADR 0003 customer credit remains the implemented remainder.

### Temporary short codes (target)

`KA` and `KA.` are one normalized identity per stall and party type. The dot is not a second person. A buyer and a farmer may both use `KA`. The identity survives restart and is visible to authorized LAN terminals. It is not a normal permanent master row, and it must not orphan ledger rows. Today `sales.trader_id` and farmer allocations require permanent `traders` and `farmers` rows. 43C must add a compatible identity before temporary billing is enabled.

### Corrections, returns, and printing (target)

Drafts use draft routes. Finalized rows are not overwritten or deleted. Farmer wrong-party corrections are line-scoped and buyer wrong-party corrections are bill-scoped only after Decision 05. Until then, ADR 0016 blockers stay.

Returns, refunds, resale, and disposal do not post until Decisions 04, 06, and 07 are accepted. Do not disguise a return as a draft edit or a sale deletion. Packaging rent is not refundable in the target rule. Commission on returned kilograms is removed once from the commission report, not also subtracted again from the buyer refund.

Printing is separate from posting. A printer failure must not reverse a post, create a payment, create a bill, or take another number. Reprint keeps the original number, shows `REPRINT`, and keeps attempt history. Existing sequences are not reset. Example numbers `T-444444` and `F-111111` are not new starting numbers.

## Database and API compatibility

### Tables inspected

Parties: `farmers`, `traders`. Catalog: `vegetables`, `package_types`. Commission: `commission_band_sets`, `commission_bands`, `commission_policies`. Drafts and sales: `sales` (`draft | finalized | cancelled`), `sale_lines`, `sale_line_package_weights`, `sale_farmer_allocations`, `trader_bills`. Farmer documents: `farmer_bills`, `farmer_bill_lines`. Openings and ledger: `opening_balance_drafts`, `party_accounts`, `ledger_postings`, `ledger_entries`. Payments: `payments`, `payment_allocations`, `payment_sequences`. Corrections: `sale_correction_operations`. Print: `stall_print_identity`, `print_jobs`, `print_attempts`. Audit and idempotency: `audit_events`, `command_idempotency`. Sync: `sync_outbox`, `sync_stream_state`. Backup and recovery: `backup_*`, `recovery_*`.

No return, refund, resale, disposal, expense, or temporary-party table exists. Phase 43A adds none.

Future migrations must preserve financial rows, document snapshots, ids, `bill_sequences`, pending outbox rows, and ledger links. They must be additive and recoverable. Do not reset a database to simplify development.

### API operations (existing callers stay compatible)

| Operation                                     | Route                                                                        | Capability                                                                                     | Idempotency                                   | Tests present             |
| --------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------- | ------------------------- |
| Draft create, read, replace, abandon, preview | `/sales/drafts`                                                              | `bills.create`, `bills.edit_draft`                                                             | Draft id and revision                         | Sales billing integration |
| Finalize                                      | `POST /sales/drafts/:id/finalize`                                            | `bills.finalize`                                                                               | `GET /sales/finalizations/:idempotencyKey`    | Phase 22 and Phase 42     |
| Farmer issue                                  | `POST /farmer-bills/issue`                                                   | `bills.finalize`                                                                               | `GET /farmer-bills/issuances/:idempotencyKey` | Phase 24 and Phase 42     |
| History and correction                        | `/bill-history`, `/sales/corrections`                                        | `bills.correct_finalized`, `bills.cancel_finalized`                                            | `GET /sales/corrections/:idempotencyKey`      | Phase 25 and Phase 42     |
| Payments                                      | `/payments`, `/payments/allocate`, `/payments/reversals`                     | `payments.receive_trader`, `payments.pay_farmer`, `payments.record_cheque`, `payments.reverse` | `GET /payments/operations/:idempotencyKey`    | Phase 26–27 and Phase 42  |
| Parties, catalog, commission                  | `/buyers`, `/farmers`, `/vegetables`, `/package-types`, `/commission-policy` | `parties.register_edit`, `catalog.manage`, `commission.manage`                                 | Revision on the row                           | Phase 17–20               |
| Statements and reports                        | `/accounts/...`, `/reports`                                                  | `accounts.view`, `reports.view_financial`, `data.export`                                       | Export job id                                 | Phase 28–30 and Phase 35  |
| Print                                         | `/print/jobs`, `/print/attempts/*`                                           | `documents.print`, `documents.reprint`                                                         | Attempt id                                    | Phase 29                  |

Every financial write already runs in the stall service, checks session, stall, device, capability, and record revision, and uses a SQLite transaction plus `command_idempotency`. A timed-out client must read the operation by its existing key before submitting a new financial command. Concurrent allocation must not over-allocate. Those mechanisms stay. This phase added no endpoint.

### Sync, backup, and recovery

Financial events already on the v2 apply path: `polivo.sale.finalized`, `polivo.trader_bill.issued`, `polivo.farmer_bill.issued`, `polivo.payment.posted`, `polivo.payment.allocation_created`, `polivo.payment.reversed`, `polivo.sale.reversed`, `polivo.sale.corrected`. Master data uses v1 snapshot events (`polivo.farmer.*`, `polivo.buyer.*`, `polivo.vegetable.*`, `polivo.package_type.*`, `polivo.commission_policy.activated`). Unknown event types must not be acknowledged as applied.

Any later durable change must say how it affects local storage, the outbox, cloud ingestion, cloud projections, old and new readers, report reconciliation, backup creation, backup restoration, and version compatibility. Do not send an unsupported financial event to production. Do not recompute historical reports with a new formula.

Local billing may continue when the internet is down and the host is authorized. Sync stays pending and is shown separately from local readiness. If the terminal cannot reach the host, financial commits stay disabled. An unknown result is resolved from the operation id before another submit. Recovery and maintenance restrictions stay behind the mutation gate. Billing Staff cannot bypass an unsafe numbering continuation.

### Tenant isolation

Cross-stall reads and writes are rejected by local `stall_id` predicates and by cloud RLS. Test Stall A and Test Stall B were not created in this phase. Synthetic isolation tests already exist under `packages/db-cloud/src/test/isolation`. A live two-stall operator check is pending in the test-results document.
