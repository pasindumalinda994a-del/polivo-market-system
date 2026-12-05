
# Phase 43M — Full Integration, QA, Rollout and Phase 44 Handoff

## 1. Project Context

Project: Polivo Market System

The original Phases 01–43 established the existing working system.

Phases 43A–43L introduced the redesigned Billing Staff
workspace, updated functionalities, improved user flows
and source-linked financial extensions.

The Billing Staff redesign must integrate seamlessly
with the existing Polivo architecture.

The original Cashier functionality must remain protected.

Phase 43M is the final integration, verification,
acceptance and rollout preparation phase.

The objective is to ensure that the complete Billing Staff
workspace is functional, financially correct, secure,
reliable and ready for approved production use.

After completing Phase 43M acceptance,
resume the original Polivo roadmap from Phase 44.

Do not redesign Cashier functionality during this phase.

---

## 2. Phase Definition

| Property | Description |
|---|---|
| Phase | 43M |
| Dependencies | 43A–43L |
| Existing Foundation | Original Phases 01–43 |
| Primary Scope | Complete Billing Staff Integration |
| Layouts | D, B, F, A, H, C, R, P, V, Q, S |
| User Flow Coverage | U01–U47 |
| Implementation Strategy | Integration, Verification and Controlled Rollout |
| Next Phase | Original Phase 44 |

Phase 43M includes:

- Final business decision resolution.
- Completion of previously blocked functionality.
- Complete Billing Staff integration.
- Complete user flow verification.
- Financial reconciliation.
- Existing system regression testing.
- Authorization verification.
- Migration verification.
- Offline and LAN testing.
- Printing verification.
- Cloud synchronization verification.
- Backup and recovery verification.
- Performance and capacity verification.
- Production rollout preparation.
- Original Phase 44 handoff.

---

## 3. Required Reference Documents

Before implementation, review:

1. Polivo-Billing-Staff-Roadmap-43A-43M.md
   or the actual retained master roadmap filename.
2. Polivo-Billing-Staff-Design-Review-SI(3).html.
3. Original five Billing Staff user scenarios.
4. Test Cases Document (User Scenarios), if available.
5. Phase 43A baseline inspection.
6. Phase 43A financial safety contracts.
7. Phase 43A business decision register.
8. Phase 43A role and capability matrix.
9. Phase 43A user flow traceability matrix.
10. Phase 43A–43L implementation summaries.
11. Phase 43A–43L test results.
12. Phase 43A–43L acceptance checklists.
13. Original Polivo Roadmap Files.
14. Original Phase 41 security verification.
15. Original Phase 42 financial and failure testing.
16. Original Phase 43 performance and capacity testing.
17. Existing backup and recovery documentation.
18. Existing synchronization documentation.
19. Existing deployment documentation.
20. Existing project Cursor Rules and ADRs.

Use the latest approved design as the functional target.

Use the actual repository and implemented contracts
as the technical foundation.

Do not assume that every previous phase
has been fully implemented or accepted.

---

## 4. Previous Phase Integration Matrix

Inspect every previous Billing Staff phase.

| Phase | Functionality | Required Verification |
|---|---|---|
| 43A | Baseline and safety contracts | Baseline, decisions and traceability |
| 43B | Dashboard and popup shell | Navigation, shortcuts and role isolation |
| 43C | Buyer/farmer details | Party CRUD and temporary identities |
| 43D | Vegetable catalog and calculations | Packaging, commission and precision |
| 43E | Buyer draft entry | Durable non-posting drafts |
| 43F | Buyer finalization | Official T bills and receivables |
| 43G | Farmer bill issuance | Official F bills and source validation |
| 43H | Receipts, payouts and allocations | Correct financial settlement |
| 43I | History and corrections | Immutable financial history |
| 43J | Physical returns | Source-linked financial and stock effects |
| 43K | Refunds, resale and disposal | Credit and returned-stock integrity |
| 43L | Reports and expenses | Accurate reporting and reconciliation |

For each phase record:

- Implementation status.
- Technical acceptance status.
- Financial acceptance status.
- Developer smoke status.
- Manual QA status.
- Applicable business decision status.
- Remaining defects.
- Remaining blockers.
- Relevant Git commit.
- Relevant migration version.

Use:

    COMPLETE
    PARTIAL
    BLOCKED
    NOT IMPLEMENTED

Do not mark a phase as fully accepted
merely because its UI is implemented.

---

## 5. Phase 43M Implementation Strategy

Phase 43M must follow four distinct stages.

### Stage 01 — Integration and Blocker Resolution

- Inspect all previous implementations.
- Resolve integration conflicts.
- Identify unresolved business decisions.
- Resolve approved financial dependencies.
- Complete missing mandatory functionality.
- Preserve existing financial safety contracts.

### Stage 02 — Full QA and Regression Testing

- Execute all U01–U47 user flows.
- Execute financial lifecycle testing.
- Execute security and authorization testing.
- Execute offline, LAN and failure testing.
- Execute migration, synchronization and recovery testing.
- Execute performance testing.

### Stage 03 — Controlled Rollout Preparation

- Verify production-compatible builds.
- Verify release configuration.
- Verify migration compatibility.
- Verify operational monitoring.
- Prepare backup and recovery procedures.
- Prepare controlled pilot deployment.
- Prepare rollback procedures.

### Stage 04 — Phase 44 Handoff

- Complete the acceptance report.
- Record approved business decisions.
- Record final test evidence.
- Establish the accepted Billing Staff baseline.
- Obtain explicit project owner approval.
- Resume the original roadmap from Phase 44.

Independent integration and testing may proceed
while financial decisions remain unresolved.

Production financial activation must remain blocked
until the applicable decisions are approved.

---

## 6. Strict Implementation Scope

### In Scope

- Integration of completed Billing Staff functionalities.
- Approved completion of previously blocked workflows.
- Financial service compatibility fixes.
- Shared contract compatibility fixes.
- UI consistency fixes.
- Popup navigation fixes.
- Keyboard workflow fixes.
- Financial calculation corrections required by approved rules.
- Database migration compatibility.
- Financial reconciliation.
- Full automated and manual testing.
- Security and authorization testing.
- Offline and LAN testing.
- Cloud synchronization testing.
- Backup and recovery testing.
- Printing and export testing.
- Capacity testing.
- Controlled rollout preparation.
- Release documentation.
- Phase 44 handoff.

### Out of Scope

Do not implement:

- A redesigned Cashier workspace.
- New Cashier functionalities.
- New unrelated platform features.
- New unrelated accounting policies.
- New unrelated inventory systems.
- General-purpose ERP features.
- Unapproved financial capabilities.
- Original Phase 44 functionality.

Phase 43M may fix defects in previous phases.

Do not use Phase 43M to introduce
unrelated architectural changes.

---

## 7. Resolve Remaining Business Decisions

Review the existing Phase 43A decision register.

Do not create competing decision IDs.

The project owner must approve unresolved business
and accounting decisions before affected operations
are enabled for production use.

Do not interpret technical implementation completion
as approval of financial policy.

### Decision 01 — Role and Capability Boundary

Finalize the Billing Staff permissions for:

- Buyer and farmer management.
- Vegetable and packaging management.
- Buyer Bill finalization.
- Farmer Bill issuance.
- Buyer receipts.
- Farmer payouts.
- Advances and credit applications.
- Financial corrections.
- Bill cancellations.
- Payment reversals.
- Physical returns.
- Immediate refunds.
- Deferred refunds.
- Returned-stock resale.
- Returned-stock disposal.
- Financial reports.
- Report export.
- Document printing and reprinting.
- Daily expense posting.

Preserve the existing separation between
Billing Staff, Cashier, Owner and other roles.

Do not automatically grant administrative capabilities.

### Decision 02 — Packaging Rules

Finalize:

- Gross weight and billing weight.
- Package-specific weight deductions.
- Package rent per bag or box.
- Buyer responsibility for packaging rent.
- Historical packaging snapshots.
- Nonrefundable packaging rent during returns.
- Authorized future configuration changes.

### Decision 03 — Financial Precision and Rounding

Finalize:

- Weight precision.
- Monetary precision.
- Final-bill rounding.
- Partial return rounding.
- Payment allocation precision.
- Cost allocation precision.
- Cumulative rounding residual treatment.

Preserve exact underlying monetary information.

Do not introduce independent renderer-side rounding.

### Decision 04 — Farmer Return After Partial Payment

Finalize:

- Remaining farmer liability adjustments.
- Applied advance treatment.
- Unallocated advance treatment.
- Farmer overpayment handling.
- Recoverable overpayment treatment.
- Unrecoverable overpayment treatment.
- Approved loss treatment.

Do not invent automatic farmer recovery rules.

### Decision 05 — Incorrect Buyer or Farmer Financial Assignment

Finalize:

- Incorrect buyer assignment correction.
- Incorrect farmer assignment correction.
- Actual payer verification.
- Actual recipient verification.
- Existing payment allocation correction.
- Unrecoverable incorrect payout treatment.
- Approved stall-loss classification.

Preserve all original money movements.

### Decision 06 — Returned Stock, Resale and Cost Accounting

Finalize:

- Returned-stock ownership.
- Returned-stock intake.
- Approved acquisition cost basis.
- Resale proceeds classification.
- Resale commission treatment.
- Partial-lot cost allocation.
- Disposal cost treatment.
- Resale cancellation and repeat-return handling.
- Prevention of duplicate loss recognition.

Do not invent a temporary inventory cost.

### Decision 07 — Refund and Expense Accounting

Finalize:

- Immediate buyer refund accounting.
- Deferred buyer refund accounting.
- Buyer credit consumption.
- Cash and bank movement treatment.
- Daily expense posting.
- Approved expense classifications.
- Expense correction and reversal.
- Resale-related expense allocation.

Do not invent temporary cash or expense ledgers.

### Required Decision Record

For each decision record:

    Decision ID:
    Decision Title:
    Current Status:
    Exact Approved Business Rule:
    Approved By:
    Approval Date:
    Affected User Flows:
    Affected Service Operations:
    Required Implementation Changes:
    Required Tests:
    Remaining Restrictions:

Use the actual recorded approval.

Do not fabricate project owner approval.

---

## 8. Resolve Commit-Gated Functionality

Phases 43J–43L may contain implemented technical
foundations with intentionally blocked financial commits.

Inspect every existing commit gate.

### Required Gate Inventory

| Operation | Applicable Decisions and Dependencies |
|---|---|
| Buyer physical return | 01, 02, 03 and applicable return accounting |
| Farmer physical return | 01, 04 and applicable settlement rules |
| Fully paid farmer return | Approved stall-loss treatment |
| Immediate refund | 01, 07 |
| Return-generated credit | 01, 07 and approved source accounting |
| Returned-stock intake | 06 |
| Deferred refund | 01, 07 |
| Returned-stock resale | 01, 03, 06 |
| Returned-stock disposal | 01, 06 |
| Resale profit/loss | 06, 07 |
| Daily expense posting | 01, 07 |

The table is a dependency guide.

Inspect the actual decision gates
and operation-specific contracts.

### Activation Procedure

For each previously blocked operation:

1. Verify that the applicable decisions are approved.
2. Review the actual technical implementation.
3. Complete missing domain accounting.
4. Implement required transaction boundaries.
5. Implement required authorization.
6. Implement required synchronization support.
7. Implement required financial readers.
8. Verify idempotency.
9. Verify transaction rollback.
10. Execute positive and negative tests.
11. Reconcile the resulting financial records.
12. Enable the operation only within its approved scope.

Do not remove a commit gate merely to pass UI testing.

Do not introduce a global bypass
that activates all financial operations.

If a decision remains unresolved:

- Preserve the gate.
- Preserve the existing safe behaviour.
- Record the affected functionality as BLOCKED.
- Continue independent testing where possible.

---

## 9. Final Architecture Review

Verify the complete Billing Staff architecture.

### Desktop Application

- Existing Electron application.
- Existing Vite renderer.
- Shared Billing Staff components.
- Existing popup shell.
- Existing keyboard navigation.
- Existing IPC security boundary.
- Existing financial service client.

### Local Stall Service

- Authoritative Fastify service.
- Existing local authentication.
- Existing device authorization.
- Existing stall isolation.
- Existing financial domain services.
- Existing report services.
- Existing transaction management.
- Existing operation-ID protection.

### Local Database

- Existing SQLite architecture.
- Existing WAL configuration.
- Existing migration system.
- Existing document counters.
- Existing financial ledgers.
- Existing synchronization outbox.
- Existing audit records.

### Cloud Platform

- Existing Next.js application.
- Existing Clerk authentication.
- Existing Supabase architecture.
- Existing tenant isolation.
- Existing cloud ingestion contracts.
- Existing financial projections.
- Existing synchronization monitoring.

Do not replace the existing architecture.

Do not create duplicate financial engines.

Do not move authoritative financial calculations
into the Desktop renderer.

---

## 10. Final Grey Box Layout Verification

Verify all approved layouts.

| Layout | Purpose | Required Verification |
|---|---|---|
| D | Main Dashboard | Six cards, search, recent lines and shortcuts |
| B | Buyer Bill | Draft, keyboard entry, finalization and settlement |
| F | Farmer Bill | Source selection, issuance and payout |
| A | Financial Allocation | Bill-to-Bill, receipts, payments and credits |
| H | History | Documents, statements, source links and reprint |
| C | Corrections | Correction, cancellation and reversal |
| R | Returns and Resale | Returns, refunds, stock, resale and disposal |
| P | Party Details | Buyer and farmer management |
| V | Vegetable Catalog | Vegetables, packaging and configuration |
| Q | Reports and Statements | Filters, reports, expenses and exports |
| S | Print Settings | Printer, paper profile and test print |

### Common Layout Requirements

- Main Dashboard remains visible behind popups.
- Only one primary popup is active.
- No unnecessary full-page navigation.
- Selected party and document context are preserved.
- Back navigation returns to the correct context.
- Closing restores focus.
- Unsaved input is protected.
- Loading, empty and error states are consistent.
- Financial restrictions are clearly communicated.
- Unauthorized information is not displayed.
- Common UI components remain reusable.

Use the existing Polivo design system.

Do not introduce competing popup architectures.

---

## 11. Final Keyboard Verification

Preserve the approved Billing Staff keyboard contract.

| Shortcut | Expected Behaviour |
|---|---|
| F10 | New Buyer Bill / safe draft toggle |
| F9 | Farmer Bill |
| F8 | History and Documents |
| F7 | Farmer Details |
| F6 | Buyer Details |
| F5 | Vegetable Catalog |
| F4 | Print Settings |
| Enter | Field navigation or focused action |
| Arrow Up/Down | Supported suggestion and row navigation |
| Tab | Next accessible control |
| Shift + Tab | Previous accessible control |
| Esc | Close deepest active UI layer |
| + | Approved previous vegetable/price recall |

### Required Tests

- Holding Enter does not duplicate transactions.
- Holding F10 does not duplicate drafts.
- F10 does not accidentally finalize a bill.
- Esc closes suggestions before the primary popup.
- Focus returns to the invoking Dashboard row.
- Keyboard shortcuts do not trigger hidden background actions.
- Existing Cashier Ctrl shortcuts remain unchanged.

Do not globally override legacy keyboard shortcuts.

---

## 12. Complete User Flow Acceptance Matrix

Use the approved U01–U47 user flow IDs.

Every user flow must have an individual
recorded acceptance result.

### Dashboard and Buyer Billing

| ID | User Flow | Layout | Expected Result |
|---|---|---|---|
| U01 | Search Dashboard cards | D | Exact matching party or bill appears |
| U02 | Create Buyer Bill draft | B | Draft persists without financial posting |
| U03 | Inline party registration or temporary code | B/P | Identity saved or resolved safely |
| U04 | Edit Buyer Bill draft | B | Draft changes persist without posting |
| U05 | Delete draft line or discard draft | B | Only selected draft scope is removed |
| U06 | Finalize Buyer Bill | B | Official T bill and source entitlements created once |
| U07 | Buyer partial/full receipt | B/A | Correct remaining balance |
| U08 | Buyer Bill-to-Bill | B/A | Selected allocations applied correctly |
| U09 | Current bill and excess payment | B/A | Excess returned or retained under approved rules |
| U10 | Apply previous buyer credit | B/A | Credit consumed once without new cash receipt |

### Farmer Billing and Settlement

| ID | User Flow | Layout | Expected Result |
|---|---|---|---|
| U11 | Prepare and issue Farmer Bill | F | Official F bill linked to exact T sources |
| U12 | Deselect farmer source before issuance | F | Original posted sale remains intact |
| U13 | Farmer partial/full payment | F/A | Correct remaining payable |
| U14 | Farmer Bill-to-Bill | F/A | Selected F obligations settled |
| U15 | Create unallocated farmer advance | F/A | Available advance recorded correctly |
| U16 | Apply existing farmer advance | F/A | No duplicate cash payout |
| U17 | Farmer cheque handover | F/A | Liability reduced at approved handover stage |

### History and Financial Adjustments

| ID | User Flow | Layout | Expected Result |
|---|---|---|---|
| U18 | Correct issued bill | H/B/F/C | Original and corrected records remain linked |
| U19 | Cancel finalized bill | H/C | Approved linked financial reversal |
| U20 | Reverse payment | H/C | Correct obligations and allocations restored |
| U21 | Reprint financial document | H | Original number preserved with REPRINT |

### Returns, Refunds and Stock

| ID | User Flow | Layout | Expected Result |
|---|---|---|---|
| U22 | Buyer draft return | B | Draft adjusted without financial return posting |
| U23 | Buyer unpaid/partial return | B/R | Source debt reduced first |
| U24 | Buyer paid return | B/R | Approved refund or buyer credit |
| U25 | Farmer return before issuance | F/R | Source-state-appropriate adjustment |
| U26 | Farmer return after advance/partial payment | F/R | Approved liability or overpayment treatment |
| U27 | Farmer return after full payment | F/R | Original payout preserved; approved loss recorded |
| U28 | Deferred refund | R/A | Available credit and cash updated once |
| U29 | Returned-stock resale | R/B | New T bill and correct stock decrement |
| U30 | Returned-stock disposal | R | Approved disposal and stock decrement |

### Reports and Printing

| ID | User Flow | Layout | Expected Result |
|---|---|---|---|
| U31 | View history and statements | H/Q | Correct running balances and source references |
| U32 | View report | Q | Authoritative filtered results |
| U33 | Export/print report | Q | Exact applied filters, totals and cutoff |
| U34 | Printer settings | S | Approved settings and nonfinancial test print |

### Buyer and Farmer Management

| ID | User Flow | Layout | Expected Result |
|---|---|---|---|
| U35 | Add buyer | P | Valid buyer record created |
| U36 | View buyer | P | Correct buyer details |
| U37 | Edit buyer | P | Existing identity preserved |
| U38 | Deactivate buyer | P | Historical records remain accessible |
| U39 | Add farmer | P | Valid farmer record created |
| U40 | View farmer | P | Correct farmer details |
| U41 | Edit farmer | P | Existing identity preserved |
| U42 | Deactivate farmer | P | Historical records remain accessible |

### Vegetable Catalog and Expenses

| ID | User Flow | Layout | Expected Result |
|---|---|---|---|
| U43 | Add vegetable/package | V | Valid catalog record created |
| U44 | View vegetable/package | V | Correct existing details |
| U45 | Edit vegetable/package | V | New configuration applies to eligible future transactions |
| U46 | Deactivate vegetable/package | V | Historical financial snapshots preserved |
| U47 | Record daily expense | Q | Approved expense and money movement recorded once |

Do not merge multiple U IDs
into one undocumented acceptance result.

Every mandatory user flow must be verified.

---

## 13. Maximum Three-Stage User Flow Requirement

Verify the approved user experience requirement:

    Every ordinary successful workflow
    must use a maximum of three navigation stages.

Examples:

### Buyer Bill

    F10 → Enter Bill Details → Finish / Finish + Print

### Farmer Bill

    F9 → Select Source Lines → Issue Farmer Bill

### Buyer Receipt

    Buyer Card → Enter Amount / Allocation → Confirm

### Farmer Payment

    Farmer Card → Enter Payment Details → Confirm

### Physical Return

    Original Bill → Enter Quantity and Review → Confirm

### Returned-Stock Resale

    Returns / Select Lot → Prepare Buyer Bill → Finish

### Report

    Report Shortcut → Select Filters and Apply

### Daily Expense

    Income/Expenses → Enter Expense → Confirm and Save

Multiple field inputs inside the same popup
count as one working stage.

Do not bypass validation or financial confirmation
to satisfy the three-stage requirement.

Exceptional recovery and dependency-resolution
operations may require additional steps.

Record those separately.

---

## 14. Original Five User Scenario Verification

Revisit the original five Billing Staff user scenarios.

Use their actual source requirements
rather than introducing replacement scenarios.

Verify that the combined U01–U47 implementation
covers their complete expected behaviour.

The combined scenario coverage must include:

- Dashboard and party/bill search.
- Buyer Bill creation and editing.
- Farmer Bill preparation and settlement.
- Buyer and farmer Bill-to-Bill payments.
- Temporary party identities.
- Keyboard-first entry.
- Financial corrections.
- Physical returns.
- Refunds and retained credits.
- Resale and disposal.
- Historical statements.
- Reports and financial reconciliation.

For every original scenario record:

    Original Scenario Reference:
    Related User Flow IDs:
    Related Layouts:
    Starting State:
    Operator Actions:
    Expected Result:
    Actual Result:
    Financial Verification:
    Acceptance Status:
    Remaining Defects:

Do not claim full scenario coverage
if the original scenario document is unavailable.

Record missing source material explicitly.

---

## 15. QA Environment Preparation

Use an isolated development or QA stall.

Do not run destructive tests against production.

### Required Test Environment

Prepare:

- One enrolled local Host PC.
- Two LAN terminals where available.
- Local SQLite database.
- Existing authorized staff accounts.
- Existing Cashier account.
- Existing Owner account.
- A second isolated stall for tenant testing.
- A supported printer.
- An isolated cloud QA environment where applicable.
- A recoverable test backup.

Use synthetic buyer and farmer records.

Do not use real customer financial information
for failure-injection testing.

### Record Environment Information

    Git Commit:
    Desktop Build:
    Local Service Build:
    Local Migration Version:
    Cloud Schema Version:
    Host Device:
    Terminal A:
    Terminal B:
    Test Stall:
    Test Staff Roles:
    Printer:
    Feature Flag Status:
    Test Start Date:

Use actual values.

Do not fabricate environment information.

---

## 16. Test Data Preparation

Create deterministic synthetic test fixtures.

### Example Parties

Buyers:

    KA — Test Buyer A
    NI — Test Buyer B
    MA — Test Buyer C

Farmers:

    SU — Test Farmer A
    RA — Test Farmer B
    SA — Test Farmer C

### Temporary Identities

Use supported temporary buyer and farmer codes.

Verify:

- Normalization.
- Code collision protection.
- Stable identity references.
- Historical search.
- Existing outstanding balance retrieval.
- No silent merging with permanent parties.

### Example Vegetables

- Carrot.
- Tomato.
- Cabbage.
- Leeks.

### Example Packages

- Tomato Box.
- Bag Type 1.
- Bag Type 2.
- Cardboard Box.

Use the approved Phase 43D configuration.

### Required Financial Fixtures

Prepare:

- Unposted buyer draft.
- Unpaid buyer bill.
- Partially paid buyer bill.
- Fully paid buyer bill.
- Buyer with multiple outstanding bills.
- Buyer with available credit.
- Farmer with eligible unissued sources.
- Issued unpaid farmer bill.
- Partially paid farmer bill.
- Fully paid farmer bill.
- Farmer with unallocated advance.
- Farmer with applied advance.
- Farmer cheque handover.
- Corrected financial document.
- Reversed payment.
- Cancelled financial document.
- Source-linked physical return.
- Return-generated credit.
- Returned-stock lot.
- Resale.
- Disposal.
- Daily expense.

Only create committed fixtures through approved paths.

Where a financial path remains blocked,
use isolated automated test fixtures
and record live acceptance as BLOCKED.

---

## 17. Baseline Comparison Against Phase 43A

Retrieve the recorded Phase 43A baseline.

Compare:

- Original Buyer Bill creation.
- Original Farmer Bill issuance.
- Original buyer receipt.
- Original farmer payout.
- Original account statements.
- Original document numbering.
- Original financial report totals.
- Original printing behaviour.
- Original Cashier behaviour.
- Original authorization matrix.
- Original Phase 42 test results.
- Original Phase 43 performance results.
- Original synchronization behaviour.
- Original backup and recovery behaviour.

Use equivalent test fixtures and financial cutoffs.

Do not compare unrelated financial datasets.

### Comparison Table

| Area | Phase 43 Baseline | Phase 43M Result | Status |
|---|---|---|---|
| Buyer Bill | Record actual | Record actual | Pending |
| Farmer Bill | Record actual | Record actual | Pending |
| Receipts | Record actual | Record actual | Pending |
| Payouts | Record actual | Record actual | Pending |
| Statements | Record actual | Record actual | Pending |
| Document Numbers | Record actual | Record actual | Pending |
| Cashier | Record actual | Record actual | Pending |
| Synchronization | Record actual | Record actual | Pending |
| Performance | Record actual | Record actual | Pending |
| Recovery | Record actual | Record actual | Pending |

If the original baseline evidence is missing,
recover it from the existing repository or fixtures.

Do not invent baseline measurements.

---

## 18. Integrated Buyer Bill Lifecycle

Execute a complete Buyer Bill lifecycle.

Use an approved synthetic fixture.

### Step 01 — Create Draft

    Buyer: KA
    Farmer: SU
    Vegetable: Carrot
    Billing Weight: 100 kg
    Price: Rs.100/kg
    Packaging Rent: Rs.0

Expected:

    Draft Total: Rs.10,000

Verify:

- Draft has a stable internal ID.
- No official T number has been allocated.
- No buyer receivable exists.
- No farmer entitlement has been posted.

### Step 02 — Reopen Draft

Close and reopen using the approved F10 behaviour.

Expected:

- Original draft remains available.
- Party and vegetable selections remain correct.
- Original quantities and prices remain correct.

### Step 03 — Finalize Buyer Bill

Finalize the draft.

Expected:

    Official T Bill: Next valid number

    Buyer Receivable: Rs.10,000

Assuming approved commission of Rs.5/kg:

    Commission: Rs.500

    Farmer Entitlement: Rs.9,500

Verify financial and document effects occur once.

### Step 04 — Partial Receipt

Receive:

    Rs.8,000

Expected:

    Remaining Outstanding: Rs.2,000

Verify both applicable Dashboard cards
reference the same bill ID.

### Step 05 — Complete Receipt

Receive:

    Rs.2,000

Expected:

    Remaining Outstanding: Rs.0

Verify:

- Original T number remains unchanged.
- Original receipt history remains available.
- Bill appears as fully settled.
- No duplicate sale is created.

### Step 06 — Reprint

Request a deliberate reprint.

Expected:

- Same original T number.
- Original financial values.
- REPRINT label.
- Required reprint reason.
- No new financial transaction.

Retain this exact bill for the integrated
farmer settlement and physical return tests.

---

## 19. Integrated Farmer Bill Lifecycle

Continue from the source sale in Section 18.

### Step 01 — Prepare Farmer Bill

Select Farmer SU.

Verify:

    Eligible Entitlement: Rs.9,500

Confirm the exact original T sale-line reference.

### Step 02 — Issue Farmer Bill

Expected:

    Official F Bill: Next valid number

    Farmer Entitlement: Rs.9,500

Verify:

- Original source T number preserved.
- Original commission snapshot preserved.
- No duplicate farmer entitlement created.
- Same source cannot be included twice.

### Step 03 — Partial Farmer Payment

Pay:

    Rs.4,000

Expected:

    Remaining Payable: Rs.5,500

Verify original F number remains unchanged.

### Step 04 — Complete Farmer Payment

Pay:

    Rs.5,500

Expected:

    Remaining Payable: Rs.0

Verify:

- Original F number remains unchanged.
- Total payout is Rs.9,500.
- Original source relationships remain valid.
- Farmer Dashboard reflects full settlement.

### Step 05 — Print and Reprint

Verify applicable first-print confirmation
of vegetable quantities with the farmer.

Print the farmer document.

Request an authorized reprint.

Expected:

- Same original F number.
- Original T source references.
- No additional financial posting.

Retain this fully paid farmer record
for the integrated return scenario.

---

## 20. Integrated Buyer and Farmer Return Lifecycle

Continue from the same fully settled
buyer and farmer records.

Execute only after the applicable return,
loss and stock policies are approved.

### Original Financial State

    Original Buyer Bill: Rs.10,000

    Buyer Paid: Rs.10,000

    Farmer Entitlement: Rs.9,500

    Farmer Paid: Rs.9,500

    Original Sold Quantity: 100 kg

    Original Price: Rs.100/kg

    Original Commission: Rs.5/kg

### Physical Return

The buyer returns:

    10 kg

Expected:

    Gross Produce Return Value:
        10 × Rs.100 = Rs.1,000

    Commission Reduction:
        10 × Rs.5 = Rs.50

    Farmer Entitlement Portion:
        Rs.950

Because the original farmer has already been fully paid:

- Preserve the original Rs.9,500 farmer payout.
- Record the approved stall-loss treatment.
- Record the actual return reason.
- Record the applicable commission reduction once.

### Buyer Settlement

The original buyer bill is fully settled.

Expected:

    Source Debt Reduction: Rs.0

    Excess Return Value: Rs.1,000

Select:

    Keep as Buyer Credit

Expected:

    Available Buyer Credit: Rs.1,000

    Immediate Cash Refund: Rs.0

### Returned Stock

Confirm actual synthetic physical receipt of 10 kg.

Expected:

    Received Return Stock: 10 kg

    Remaining Returnable Original Sale Quantity: 90 kg

Verify:

- One return event.
- One logical stock intake.
- Original T and F references.
- Original payment history.
- Original commission snapshot.
- No duplicate farmer adjustment.
- No fabricated cash recovery.

Do not calculate a final stall profit/loss
without the approved accounting policy.

---

## 21. Debt-First Partial Return Verification

Use a separate synthetic buyer bill.

    Original Buyer Bill: Rs.10,000

    Previously Paid: Rs.8,000

    Outstanding: Rs.2,000

    Produce Return Value: Rs.3,000

Expected:

    Debt Reduction: Rs.2,000

    Remaining Outstanding: Rs.0

    Excess Return Value: Rs.1,000

Verify both supported paths using separate fixtures:

### Path A — Immediate Refund

    Refund: Rs.1,000

    New Available Credit: Rs.0

### Path B — Retained Credit

    Refund: Rs.0

    New Available Credit: Rs.1,000

Do not refund Rs.3,000
while leaving the source debt unpaid.

Do not create both a refund and credit
for the same excess amount.

---

## 22. Integrated Deferred Refund and Credit Lifecycle

Continue from the Rs.1,000 retained credit
created in Section 20.

### Deferred Refund

Refund:

    Rs.400

Expected:

    Remaining Available Credit: Rs.600

    Actual Cash Outflow: Rs.400

Verify:

- Original return remains unchanged.
- Original return quantity remains unchanged.
- Original commission reduction remains unchanged.
- Original farmer payout remains unchanged.
- No second returned-stock lot is created.

Retain the Rs.600 available credit
for the next eligible Buyer Bill.

---

## 23. Integrated Returned-Stock Resale

Continue from the 10 kg return lot
created in Section 20.

### Create Resale Draft

    Source Return Lot: Existing 10 kg lot

    Buyer: KA

    Resale Quantity: 6 kg

    Resale Price: Rs.150/kg

Expected:

    Resale Draft Value: Rs.900

Verify:

- Draft does not decrement stock.
- Draft does not create a financial obligation.
- Original return lot remains linked.

### Finalize Resale

Assuming no additional approved charges:

    New Resale Buyer Bill: Rs.900

    Remaining Return Stock: 4 kg

    New Farmer Entitlement: None

Verify a new official T number is allocated.

Do not allocate an F number.

### Apply Remaining Buyer Credit

Apply the existing Rs.600 credit.

Expected:

    Resale Bill Outstanding: Rs.300

    Available Buyer Credit: Rs.0

    New Cash Received: Rs.0

### Complete Resale Settlement

Receive:

    Rs.300

Expected:

    Resale Outstanding: Rs.0

Verify:

- Resale proceeds belong to the stall.
- Original farmer payout remains unchanged.
- Original return financial effects are not repeated.
- Credit and cash settlement remain distinguishable.

---

## 24. Integrated Returned-Stock Disposal

Continue from the same return lot.

    Original Received Quantity: 10 kg

    Resold Quantity: 6 kg

    Available Stock: 4 kg

Dispose:

    2 kg

Reason:

    Damaged vegetables unsuitable for resale.

Expected:

    Remaining Stock: 2 kg

Attempt another disposal:

    3 kg

Expected:

    Rejected.

Verify:

- Original intake remains 10 kg.
- Resold quantity remains 6 kg.
- Disposed quantity remains 2 kg.
- Available stock remains 2 kg.
- No fabricated buyer sale.
- No duplicate loss recognition.

---

## 25. Integrated Cost and Profit/Loss Verification

Use the approved cost-basis contract.

For a separate approved calculation fixture:

    Received Lot: 10 kg

    Approved Total Lot Cost: Rs.1,000

Under an approved proportional quantity method:

    Sold Quantity: 6 kg

    Sold Stock Cost: Rs.600

    Disposed Quantity: 2 kg

    Disposal Cost: Rs.200

    Remaining Quantity: 2 kg

    Remaining Inventory Cost: Rs.200

Expected Cost Reconciliation:

    Rs.600 + Rs.200 + Rs.200 = Rs.1,000

### Resale Profit Fixture

    Approved Resale Proceeds: Rs.900

    Approved Sold Stock Cost: Rs.600

    Applicable Approved Expenses: Rs.50

Expected:

    Profit: Rs.250

These are synthetic approved-policy fixtures.

Do not assume Rs.1,000 is the actual cost basis
of the integrated return in Section 20.

### Missing Cost Basis

Expected presentation:

    Cost Basis: Not Yet Determined

    Profit / Loss: Not Yet Determined

Do not substitute zero.

Do not count the original sale, refund,
farmer payout or stall loss twice.

---

## 26. Integrated Buyer Bill-to-Bill Verification

Prepare:

    Previous Buyer Bill Outstanding: Rs.20,000

    Current Buyer Bill Outstanding: Rs.10,000

Receive:

    Rs.25,000

Select explicit allocations:

    Previous Bill: Rs.20,000

    Current Bill: Rs.5,000

Expected:

    Previous Bill Outstanding: Rs.0

    Current Bill Outstanding: Rs.5,000

Verify:

- One actual receipt.
- Two approved allocation relationships.
- Original bill numbers preserved.
- No unrelated bill settlement.
- No duplicate cash movement.

### Additional Cases

- Current bill only.
- Multiple previous bills.
- Unchecked previous bills.
- Exact payment.
- Partial payment.
- Excess payment returned.
- Excess payment retained as credit.
- Existing credit application.
- Concurrent allocation.
- Duplicate request.

---

## 27. Integrated Farmer Bill-to-Bill Verification

Prepare:

    Previous Farmer Bill Payable: Rs.150,000

    Current Farmer Bill Payable: Rs.50,000

Pay:

    Rs.180,000

Select:

    Previous Bill Allocation: Rs.150,000

    Current Bill Allocation: Rs.30,000

Expected:

    Previous Bill Payable: Rs.0

    Current Bill Payable: Rs.20,000

Verify:

- One actual approved payout.
- Original F numbers preserved.
- Explicit allocation relationships.
- No duplicate farmer entitlement.
- No unrelated farmer settlement.

---

## 28. Advance and Cheque Verification

### Farmer Advance

Create an approved unallocated advance:

    Rs.20,000

Apply:

    Rs.15,000

Expected:

    Remaining Available Advance: Rs.5,000

Verify the application creates:

    New Cash Payout: Rs.0

### Cheque Handover

Prepare an approved farmer cheque.

Verify:

- Cheque number.
- Leading zeros.
- Bank information.
- Cheque date.
- Physical handover confirmation.
- Original F bill allocation.

Expected:

- Farmer liability reduces at the approved handover stage.
- Cheque preparation alone does not settle the liability.
- Cheque handover is not classified as physical cash outflow.
- Original cheque lifecycle remains traceable.

---

## 29. Finalized Correction Verification

Execute approved correction scenarios.

### Incorrect Farmer

Prepare a Buyer Bill containing multiple farmers.

Correct only one eligible source sale line.

Expected:

- Correct farmer assignment.
- Unrelated farmer lines unchanged.
- Original buyer identity unchanged.
- Original financial document preserved.
- No duplicate entitlement.

### Incorrect Buyer

Prepare an eligible Buyer Bill
with the wrong buyer assignment.

Correct the whole bill.

Expected:

- Correct active buyer obligation.
- Original financial history preserved.
- Farmer source relationships remain valid.

### Existing Settlement Dependency

Prepare a partially paid bill.

Verify who actually paid.

Expected:

- No automatic transfer of actual money.
- Approved allocation correction only.
- Unsupported financial dependencies block the operation.

### Other Approved Corrections

Verify:

- Vegetable.
- Weight.
- Price.
- Package quantity.
- Packaging information.

Historical financial snapshots must remain reproducible.

---

## 30. Cancellation and Payment Reversal Verification

Test:

- Eligible unpaid Buyer Bill cancellation.
- Buyer cancellation with existing receipt.
- Buyer cancellation with issued farmer source.
- Eligible Farmer Bill cancellation.
- Buyer receipt reversal.
- Farmer payout reversal.
- Bill-to-Bill reversal.
- Credit application reversal.
- Advance application reversal.
- Approved cheque reversal.

### Expected Behaviour

- Original records remain available.
- Appropriate linked adjustments exist.
- Active obligations reconcile.
- Original allocations are preserved historically.
- Unsupported dependencies remain blocked.
- No false money recovery is recorded.

Cancelling a farmer document must not incorrectly
remove a valid underlying source entitlement.

Payment reversal must not automatically
restore returned-stock quantities.

---

## 31. Final Packaging Calculation Verification

Use approved historical packaging configurations.

### Example A — Tomato Box

    Gross Weight: 25 kg

    Package Quantity: 1

    Approved Weight Deduction: 4 kg

    Packaging Rent: Rs.180

Expected:

    Billing Weight: 21 kg

    Buyer Packaging Rent: Rs.180

### Example B — Bag Type 1

    Gross Weight: 25 kg

    Approved Weight Deduction: 0 kg

    Packaging Rent: Rs.100

Expected:

    Billing Weight: 25 kg

    Buyer Packaging Rent: Rs.100

### Example C — Per-Package Rent

    Package Quantity: 2

    Rent per Package: Rs.50

Expected:

    Total Packaging Rent: Rs.100

Use actual approved package rules.

### Historical Compatibility

Change an eligible package configuration.

Create a new bill.

Verify:

- New bill uses the applicable new rule.
- Historical bill retains its original rule.
- Historical reports retain original financial values.

---

## 32. Final Commission Verification

Verify the approved commission engine.

| Price per kg | Commission per kg |
|---|---:|
| Below Rs.200 | Rs.5 |
| Rs.200–400 inclusive | Rs.15 |
| Above Rs.400 | Rs.50 |

Test boundary prices:

    Rs.199.99
    Rs.200
    Rs.400
    Rs.400.01

Use supported monetary precision.

### Commission Fixture

    Billing Weight: 10 kg

    Price: Rs.200/kg

Expected:

    Produce Value: Rs.2,000

    Commission: Rs.150

    Farmer Entitlement: Rs.1,850

### Full Return Fixture

    Original Commission: Rs.150

    Return Commission Deduction: Rs.150

Expected:

    Net Commission: Rs.0

Verify deductions occur once.

Do not deduct commission a second time
from the gross buyer return value.

---

## 33. Financial Precision Verification

Verify the approved financial precision policy.

### Final-Bill Rounding Fixture

    Line 01: Rs.100.40

    Line 02: Rs.100.40

    Unrounded Total: Rs.200.80

Under the approved nearest-rupee final-total policy:

    Final Bill Total: Rs.201

Do not round each line separately to Rs.100
and produce an incorrect Rs.200 total.

Verify:

- Fractional weight calculations.
- Monetary precision.
- Final-bill rounding.
- Partial settlement.
- Partial return.
- Multiple return accumulation.
- Credit application.
- Advance application.
- Cost allocation.
- Final residual handling.

Use the approved Decision 03 contract.

---

## 34. Temporary Identity Verification

Verify both permanent and temporary identities.

### Required Tests

- Create permanent buyer.
- Create permanent farmer.
- Use existing short code.
- Inline registration.
- Temporary dot-code selection.
- Cancel inline registration.
- Reopen draft with temporary identity.
- Search historical temporary identity.
- Retrieve previous available balances where supported.
- Detect collisions with active permanent codes.
- Detect collisions with inactive permanent codes.
- Resolve promotion without silent merging.
- Preserve tenant isolation.
- Preserve buyer/farmer identity separation.

### Example

A temporary buyer has an existing balance:

    Rs.5,000

The next-day lookup must follow
the approved temporary identity reuse policy.

Do not silently create an unrelated identity
that hides the previous financial balance.

Do not create fake permanent party records.

---

## 35. Dashboard Financial Reconciliation

Verify the six primary Dashboard cards.

### Buyer Cards

- Received/settled amounts.
- Remaining outstanding.
- Unpaid buyers and drafts.

### Farmer Cards

- Paid/settled amounts.
- Remaining payable.
- Unpaid farmers and eligible unissued obligations.

Use the approved labels and semantics.

### Buyer Example

    Original Bill: Rs.100,000

    Settled: Rs.80,000

    Remaining: Rs.20,000

Both partial representations must reference
the same stable bill ID.

### Farmer Example

    Original Entitlement: Rs.200,000

    Settled: Rs.50,000

    Remaining: Rs.150,000

Verify the appropriate cards.

### Requirements

- Do not double-count partial bill representations.
- Drafts contribute zero to posted financial totals.
- Genuine unissued farmer obligations remain represented.
- Available credits remain separate.
- Unallocated advances remain separate.
- Internal allocations are not new cash movements.
- Local billing availability remains separate from cloud sync.

---

## 36. Complete Financial Reconciliation

At a common authoritative cutoff, reconcile:

### Buyer Financial Records

- Opening balances.
- Original buyer obligations.
- Corrections.
- Returns.
- Receipts.
- Applied credits.
- Refunds.
- Outstanding balances.
- Available buyer credits.

### Farmer Financial Records

- Opening balances.
- Original source entitlements.
- Issued farmer bills.
- Eligible unissued entitlements.
- Payouts.
- Applied advances.
- Available advances.
- Approved return adjustments.
- Outstanding farmer liabilities.

### Cash and Bank Records

- Actual receipts.
- Actual payouts.
- Actual advances.
- Actual refunds.
- Actual expenses.
- Approved reversals.
- Supported account balances.

### Commission Records

- Original commission.
- Correction adjustments.
- Cancellation adjustments.
- Return deductions.
- Net commission.

### Stock Records

- Actual returned-stock intake.
- Committed resale quantities.
- Committed disposal quantities.
- Available stock.
- Approved allocated costs.

Do not create new financial adjustments
merely to force incorrect reports to reconcile.

Fix the underlying defect.

---

## 37. Reports and Statements Verification

Verify all approved report types.

- Daily sales.
- Bill counts.
- Vegetable quantities.
- Buyer activity.
- Buyer outstanding.
- Farmer activity.
- Farmer entitlements.
- Farmer payable.
- Commission.
- Packaging rent where supported.
- Cash.
- Bank.
- Cheque.
- Income and expenses.
- Corrections.
- Reversals.
- Physical returns.
- Refunds.
- Credits.
- Returned stock.
- Resale.
- Disposal.
- Approved profit/loss.
- Buyer statements.
- Farmer statements.

### Required Checks

- Correct report registry.
- Correct permissions.
- Correct filters.
- Correct date range.
- Correct authoritative cutoff.
- Correct summary totals.
- Correct detailed rows.
- Correct opening balance.
- Correct running balances across pages.
- Correct closing balance.
- Correct historical as-of balances.
- Correct source references.
- Correct stale-result behaviour.
- Correct export scope.
- Correct print scope.

Do not include previews or blocked operations
in committed financial totals.

---

## 38. Daily Expense Verification

Use a synthetic cash expense.

    Description: Test market cleaning expense

    Amount: Rs.500

    Payment Method: Cash

After one approved posting:

    Expense Report Increase: Rs.500

    Cash Reduction: Rs.500

Retry using the same logical operation ID.

Expected:

    Expense Count: 1

    Total Expense Increase: Rs.500

    Total Cash Reduction: Rs.500

### Authorization Test

Sign in as a user with report viewing permission
but without expense posting permission.

Expected:

- Permitted reports remain available.
- Expense posting is rejected.
- Direct service requests are rejected.
- No financial record is created.

Verify the approved expense correction/reversal policy.

Do not mark actual expense acceptance as PASS
while Decisions 01 or 07 remain unresolved.

---

## 39. Complete Printing Verification

Use an actual supported printer where available.

Test:

- Buyer Bill original print.
- Farmer Bill original print.
- Buyer receipt.
- Farmer payment document.
- Advance document.
- Approved refund document.
- Return document.
- Resale Buyer Bill.
- Account statement.
- Financial report.
- Deliberate reprint.
- Test print.

Verify:

- Sinhala rendering.
- English labels where applicable.
- Correct official document numbers.
- Original financial values.
- Paper alignment.
- Paper width.
- Margins.
- Readable numeric values.
- REPRINT annotation.
- Required reprint reason.
- Historical document compatibility.

### Print Failure

Disconnect or disable the test printer.

Finalize an eligible synthetic financial document.

Expected:

- Financial transaction remains committed.
- Print failure is displayed separately.
- Original financial number remains unchanged.

Restore printer availability.

Retry printing.

Expected:

- No duplicate financial transaction.
- No duplicate payment.
- No additional official financial number.

---

## 40. Report Export Verification

Test existing authorized export formats.

Verify:

- Applied report type.
- Applied filters.
- Selected date range.
- Report cutoff.
- Correct stall.
- Correct complete filtered dataset.
- Correct financial totals.
- Sinhala text encoding.
- Spreadsheet-compatible text safety.
- Appropriate report completeness information.

### Stale Results

Apply a report.

Change filters without applying.

Attempt export.

Expected:

- Unsafe export is blocked.

Or:

- Existing approved prior-snapshot export
  explicitly identifies the old applied scope.

Do not silently export different financial totals
under the old displayed cutoff.

---

## 41. Authorization and Security Testing

Re-run applicable original Phase 41 security tests.

Verify actual authorized and denied actions for:

- Billing Staff.
- Cashier.
- Stall Owner.
- Other existing relevant staff roles.

Use actual local staff accounts.

Do not simulate authorization solely
by hiding renderer buttons.

### Required Negative Tests

Attempt unauthorized:

- Financial report access.
- Report export.
- Buyer finalization.
- Farmer issuance.
- Payment posting.
- Correction.
- Cancellation.
- Reversal.
- Physical return.
- Refund.
- Credit application.
- Resale.
- Disposal.
- Expense posting.
- Printer preference changes.

Verify direct API and IPC requests.

Expected:

- Authoritative service rejects the request.
- No unauthorized financial information is exposed.
- No unauthorized financial mutation occurs.

### Permission Loss

Open a financial workflow.

Remove or revoke the applicable test permission
through the approved mechanism.

Attempt confirmation.

Expected:

- Stale authorization is rejected.
- No financial mutation occurs.

Preserve existing session and device security.

---

## 42. Tenant Isolation Testing

Prepare two isolated stalls:

    Stall A

    Stall B

Attempt to use Stall A staff authorization
to access Stall B records.

Test:

- Buyer.
- Farmer.
- Vegetable configuration.
- Draft.
- Buyer Bill.
- Farmer Bill.
- Receipt.
- Payout.
- Credit.
- Advance.
- Return.
- Return lot.
- Resale.
- Disposal.
- Expense.
- Report.
- Export.
- Financial document.
- Print job.
- Operation result.

Expected:

- Cross-stall access rejected.
- No unauthorized data disclosure.
- No cross-stall financial mutation.
- No cross-stall stock mutation.

Test both renderer paths and direct service requests.

Verify existing cloud tenant isolation
and RLS policies remain effective.

---

## 43. Offline Internet Verification

Disconnect internet connectivity.

Keep the local Host PC and LAN available.

Verify approved local functionality:

- Local staff authentication under existing policy.
- Dashboard.
- Party management.
- Catalog lookup.
- Buyer drafts.
- Buyer finalization.
- Farmer issuance.
- Authorized receipts and payouts.
- Authorized corrections.
- Approved returns.
- Approved refunds.
- Approved resale and disposal.
- Approved expenses.
- Statements.
- Reports.
- Local printing.

Expected:

- Local billing remains available where permitted.
- Cloud synchronization remains pending.
- Financial transactions remain authoritative locally.
- No dependency on immediate cloud response.

Do not bypass existing offline authorization restrictions.

Reconnect internet.

Verify pending synchronization resumes safely.

---

## 44. LAN and Host Failure Verification

Disconnect a terminal from the authoritative Host PC.

Verify:

- Actual connectivity failure is displayed.
- Unsafe financial writes remain blocked.
- Entered input remains preserved.
- Existing cached reports are marked stale.
- No independent terminal-side ledger is created.
- No independent official document number is allocated.

### Unknown Outcome Scenario

Submit a valid financial operation.

Simulate LAN loss after service commit
but before the terminal receives confirmation.

Reconnect.

Expected:

- Original operation ID remains available.
- Original committed result is resolved.
- No duplicate financial posting occurs.

Repeat for applicable:

- Buyer finalization.
- Farmer issuance.
- Buyer receipt.
- Farmer payout.
- Return.
- Refund.
- Resale.
- Disposal.
- Expense.

Use controlled failure-injection tests.

---

## 45. Two-Terminal Concurrent Operation Testing

Use Terminal A and Terminal B
against the same authoritative host.

Test:

1. Concurrent creation of the same normalized party code.
2. Concurrent editing of the same draft.
3. Concurrent finalization of the same buyer draft.
4. Concurrent inclusion of the same farmer source.
5. Concurrent buyer payment.
6. Concurrent farmer payout.
7. Concurrent credit application.
8. Concurrent advance application.
9. Correction versus payment.
10. Cancellation versus payment.
11. Concurrent return against the same source.
12. Return versus farmer payout.
13. Refund versus credit application.
14. Concurrent refund.
15. Concurrent returned-stock resale.
16. Resale versus disposal.
17. Duplicate expense submission.

Expected:

- Only compatible operations commit.
- Incompatible stale requests are rejected.
- No duplicate financial effects.
- No duplicate farmer entitlements.
- No negative available credit.
- No excess returned quantity.
- No negative returned-stock balance.
- Original financial history remains intact.

Do not rely on renderer-only locking.

---

## 46. Transaction Atomicity Testing

Use existing failure-injection mechanisms.

For applicable atomic operations,
simulate failure during:

- Financial document creation.
- Document-number allocation.
- Buyer receivable creation.
- Farmer entitlement creation.
- Payment allocation.
- Credit consumption.
- Advance consumption.
- Correction creation.
- Reversal creation.
- Return quantity recording.
- Refund creation.
- Returned-stock intake.
- Resale stock decrement.
- Disposal movement.
- Expense posting.
- Ledger effect persistence.
- Audit persistence.
- Outbox persistence.
- Operation-result persistence.

Expected:

- Failed atomic transaction rolls back.
- No partial financial document remains.
- No orphan financial adjustment remains.
- No inconsistent stock movement remains.
- No duplicated balance remains.
- No uncommitted financial outbox event remains.

Where operations intentionally use separate commits,
verify their documented recoverable intermediate states.

Do not describe independent transactions
as a single atomic operation.

---

## 47. Idempotency Verification

Verify durable operation identity protection.

Test duplicate submission through:

- Double-click.
- Repeated Enter.
- Renderer retry.
- API retry.
- IPC retry.
- Network timeout.
- Local service restart.
- Pending synchronization replay.

### Expected Behaviour

The same valid logical operation
returns its original committed result.

It must not create:

- Another Buyer Bill.
- Another Farmer Bill.
- Another receipt.
- Another payout.
- Another correction.
- Another reversal.
- Another return.
- Another refund.
- Another credit.
- Another stock lot.
- Another resale.
- Another disposal.
- Another expense.

Reject operation-ID reuse with different inputs.

Verify financial effects and stock effects occur once.

---

## 48. Existing Phase 43 Database Upgrade Verification

Prepare an isolated copy of a populated
pre-redesign Phase 43 database.

The fixture must include:

- Existing buyers and farmers.
- Existing vegetables and packages.
- Existing unposted drafts.
- Existing finalized buyer bills.
- Existing farmer bills.
- Existing unpaid bills.
- Existing partially paid bills.
- Existing opening balances.
- Existing receipts and payouts.
- Existing cheque records.
- Existing historical document snapshots.
- Existing print jobs.
- Existing audit records.
- Existing document counters.
- Existing pending outbox events.

### Upgrade Process

1. Verify the source backup.
2. Record original database migration version.
3. Record original financial totals.
4. Record original document numbers.
5. Upgrade using the actual approved migration sequence.
6. Start the upgraded local stall service.
7. Verify database health.
8. Verify migrated financial records.
9. Verify the Billing Staff workspace.
10. Verify existing Cashier functionality.

Expected:

- No original financial record is lost.
- No original financial amount is incorrectly changed.
- No original ID is unexpectedly replaced.
- No historical bill number is changed.
- No existing pending outbox event is lost.
- All required foreign-key relationships remain valid.
- Existing drafts remain safe and usable.
- New document numbering continues correctly.

Do not reset the existing database.

Do not introduce destructive migrations.

---

## 49. Legacy Client Compatibility

Verify supported old-client behaviour
against the upgraded service and database.

Test:

- Existing legacy financial reads.
- Existing legacy financial writes.
- Existing normal Buyer Bill finalization.
- Existing farmer entitlement creation.
- Existing receipt and payout workflows.
- Existing reports.
- Existing printing.

### New Record Compatibility

Pay special attention to:

- Temporary identity records.
- New packaging snapshots.
- Source-linked return records.
- Return-generated credits.
- Returned-stock resale sale types.
- Disposal records.
- New expense records.

Old clients must not misinterpret
new financial record types.

Where compatibility cannot be guaranteed:

- Reject incompatible operations safely.
- Require the supported compatible client version.
- Preserve existing financial records.

Do not silently process resale
as an ordinary farmer-owned sale.

---

## 50. Cloud Synchronization Verification

Reuse the existing outbox and ingestion architecture.

### Test Lifecycle

1. Disconnect internet.
2. Create approved synthetic local transactions.
3. Verify local financial results.
4. Verify pending outbox records.
5. Reconnect internet.
6. Allow the existing synchronization process to run.
7. Verify cloud acknowledgements.
8. Verify acknowledged event relationships.
9. Retry pending or previously submitted events.
10. Verify local/cloud reconciliation.

### Required Event Relationships

Verify applicable:

- Buyer sale.
- Farmer entitlement.
- Farmer bill.
- Receipt.
- Payout.
- Credit.
- Advance.
- Correction.
- Reversal.
- Physical return.
- Refund.
- Return lot.
- Resale.
- Disposal.
- Expense.

### Expected Behaviour

- Each logical event is ingested once.
- Event dependencies remain valid.
- Tenant isolation remains effective.
- Original financial IDs remain stable.
- Original T/F relationships remain valid.
- Cloud projections match equivalent local data.
- Pending synchronization is clearly identified.

Do not repeat financial posting
to recover synchronization failures.

---

## 51. Local and Cloud Financial Reconciliation

Compare equivalent acknowledged financial cutoffs.

Verify:

- Buyer receivables.
- Buyer outstanding.
- Buyer credits.
- Farmer liabilities.
- Farmer payable.
- Farmer advances.
- Receipts.
- Payouts.
- Commission.
- Returns.
- Refunds.
- Returned-stock quantities.
- Resale.
- Disposal.
- Expenses.

### Required Evidence

    Local Financial Cutoff:

    Cloud Acknowledgement Watermark:

    Pending Events:

    Local Total:

    Cloud Total:

    Difference:

    Difference Explanation:

    Reconciliation Status:

A difference caused by an unacknowledged local
transaction does not automatically indicate corruption.

However, unexplained differences remain failures.

Do not claim parity unless equivalent data
and cutoffs have actually been verified.

---

## 52. Backup Verification

Reuse the original Phase 38 backup architecture.

Create an approved encrypted backup
of the upgraded isolated QA stall.

Verify the backup contains the applicable:

- Original financial records.
- New Billing Staff records.
- Historical party identities.
- Original and replacement documents.
- Existing financial allocations.
- Credits and advances.
- Returns and refunds.
- Return lots.
- Resale and disposal records.
- Expense records.
- Financial operation identities.
- Document counters.
- Pending outbox events.

Verify the existing backup format,
encryption and integrity checks.

Do not invent a second backup format.

Do not use production credentials or secrets
in ordinary QA logs.

---

## 53. Restore and Host Replacement Verification

Reuse the original Phase 39 restore
and host replacement architecture.

Test:

- Verification-only restore.
- Restore into an isolated environment.
- Approved replacement-host scenario.
- Database migration compatibility.
- Restored device restrictions.
- Restored financial record relationships.
- Restored document-number continuation.
- Pending outbox recovery.
- Cloud-ahead protection.
- Recovery quarantine where applicable.

### Expected Behaviour

- Original financial documents remain reproducible.
- Existing buyer balances reconcile.
- Existing farmer liabilities reconcile.
- Available credit remains correct.
- Available advance remains correct.
- Returnable quantities remain correct.
- Returned-stock balances remain correct.
- Expense history remains correct.
- Official document numbers continue safely.

Do not restore a stale production backup
over newly committed financial records.

Do not use destructive database rollback
as an ordinary feature rollback procedure.

---

## 54. Monitoring and Recovery Restriction Verification

Preserve the original Phase 40 monitoring architecture.

Verify relevant status information:

- Local database health.
- Local billing availability.
- Device authorization.
- Staff authorization.
- Service readiness.
- Pending synchronization.
- Backup status.
- Printing status.
- Recovery restrictions.

Test the existing recovery maintenance restriction.

Where applicable:

    recovery_maintenance

Expected:

- Affected financial writes remain blocked.
- Actual restriction reason is displayed.
- Owner or authorized operator can identify the problem.
- Unauthorized roles cannot bypass the restriction.

For Billing Staff without synchronization permission,
preserve the expected Unknown state.

Do not display fabricated synchronization success.

---

## 55. Complete Cashier Regression Testing

Cashier redesign is outside the scope
of Phases 43A–43M.

Verify the existing Cashier workflow
against the recorded Phase 43A baseline.

### Required Regression Areas

- Existing Cashier Dashboard.
- Existing navigation.
- Existing Ctrl keyboard shortcuts.
- Existing buyer billing.
- Existing farmer billing.
- Existing receipts.
- Existing payouts.
- Existing payment allocations.
- Existing credit and advance handling.
- Existing cheque handling.
- Existing corrections.
- Existing reversals.
- Existing statements.
- Existing reports.
- Existing print functionality.
- Existing permissions.

### Role Isolation

Enable the Billing Staff workspace
using the approved test configuration.

Sign in as Cashier.

Expected:

- Cashier continues using the existing Cashier interface.
- New Billing Staff F4–F10 workflow handlers
  do not interfere with Cashier.
- Existing financial services remain compatible.
- Existing permissions remain unchanged.

Do not force Cashier to use the new workspace.

---

## 56. Feature Flag Verification

Preserve the existing feature flag:

    isBillingStaffWorkspaceEnabled()

Development configuration:

    POLIVO_BILLING_STAFF_WORKSPACE=1

### Feature Flag OFF

Expected:

- Existing authorized legacy screens remain available.
- Existing Cashier functionality remains available.
- Existing financial records remain intact.
- New financial data remains protected.
- Unsupported legacy operations are rejected safely.

### Feature Flag ON

Expected:

- Intended Billing Staff role receives the new workspace.
- Other roles retain their approved interfaces.
- Financial permissions remain independently enforced.
- Unresolved operation-specific commit gates remain effective.

### Important

The workspace feature flag is not
a financial authorization mechanism.

Enabling the workspace must not automatically
enable every blocked financial operation.

Keep the default OFF configuration
until explicit rollout approval.

---

## 57. Re-run the Original Phase 42 Test Suite

Locate the actual original Phase 42
financial and failure-testing suite.

Execute the complete applicable suite.

Verify the original expected:

- Financial calculation correctness.
- Transaction atomicity.
- Financial reconciliation.
- Idempotency.
- Authorization.
- Tenant isolation.
- Payment allocation.
- Failure recovery.
- Offline behaviour.
- Synchronization.
- Printing failure handling.

Do not replace the original Phase 42 suite
with a smaller smoke test.

Record pre-existing failures separately
from newly introduced regressions.

Do not modify expected financial values
merely to make tests pass.

---

## 58. Re-run the Original Phase 43 Capacity Profile

Locate the actual original Phase 43
performance and capacity test configuration.

Use its recorded:

- Dataset size.
- Workload profile.
- Terminal count.
- Transaction frequency.
- Financial operation mix.
- Latency thresholds.
- Error thresholds.
- Database contention thresholds.
- Synchronization requirements.

Do not invent replacement acceptance thresholds.

### Test the Complete Updated Workload

Include applicable:

- Dashboard queries.
- Buyer drafts.
- Buyer finalization.
- Farmer issuance.
- Payment allocations.
- Party lookup.
- Vegetable lookup.
- Financial corrections.
- Returns.
- Refunds.
- Returned-stock operations.
- Reports.
- Expenses.
- Printing.
- Synchronization.

### Required Measurements

- Operation latency.
- Relevant percentile latency.
- Successful operation count.
- Failed operation count.
- Duplicate operation count.
- Database contention.
- Memory usage.
- Report response time.
- Dashboard refresh time.
- Outbox processing.
- Synchronization lag.

Compare against the original recorded baseline.

If the original thresholds are unavailable,
record performance acceptance as BLOCKED
until an equivalent approved baseline is established.

---

## 59. UI Performance and Operator Usability

Verify the updated workspace remains practical
during real wholesale market operations.

Test:

- Rapid buyer entry.
- Rapid farmer selection.
- Short-code suggestions.
- Keyboard-only entry.
- Repeated vegetable and price recall.
- Large Buyer Bill line tables.
- Large Farmer Bill source tables.
- Large Dashboard card results.
- Large history queries.
- Large financial reports.
- Multiple successive popup operations.

### Requirements

- No unnecessary full-page reloads.
- No visible duplicate submission.
- No excessive focus loss.
- No unexpected input clearing.
- No duplicate popup layers.
- No uncontrolled query requests.
- No unbounded renderer-side dataset loading.
- No unnecessary long database locks.

Verify the actual operator experience.

Do not declare usability acceptance
based only on successful compilation.

---

## 60. Full Phase 43M Test Matrix

In addition to U01–U47,
execute the following integration test groups.

| ID | Test | Expected Result |
|---|---|---|
| M01 | Previous phase audit | Accurate status for 43A–43L |
| M02 | Business decision verification | Approved decisions traceable |
| M03 | Commit-gate verification | Unapproved operations remain blocked |
| M04 | Complete U01–U47 walkthrough | Every flow individually recorded |
| M05 | Layout integration | All 11 layouts remain compatible |
| M06 | Keyboard verification | Correct focus and scoped shortcuts |
| M07 | Buyer lifecycle | Draft, issue, partial, complete and reprint |
| M08 | Farmer lifecycle | Source, issue, partial, complete and print |
| M09 | Buyer Bill-to-Bill | Correct explicit allocations |
| M10 | Farmer Bill-to-Bill | Correct explicit allocations |
| M11 | Buyer credit | Correct available credit consumption |
| M12 | Farmer advance | No duplicate cash payout |
| M13 | Cheque handover | Correct lifecycle and liability |
| M14 | Finalized correction | Original financial history preserved |
| M15 | Bill cancellation | Approved linked financial effects |
| M16 | Payment reversal | Correct original allocation restoration |
| M17 | Buyer partial return | Debt-first settlement |
| M18 | Buyer fully paid return | Approved refund or credit |
| M19 | Farmer pre-issuance return | Correct source adjustment |
| M20 | Farmer partial return | Approved overpayment treatment |
| M21 | Fully paid farmer return | Original payout and approved loss preserved |
| M22 | Deferred refund | Credit consumed and refund recorded once |
| M23 | Returned-stock resale | New T bill; no farmer entitlement |
| M24 | Returned-stock disposal | Correct quantity and approved loss |
| M25 | Cost allocation | Sold, disposed and remaining costs reconcile |
| M26 | Profit/loss | Approved formula and missing-cost handling |
| M27 | Packaging calculations | Approved snapshots and rent |
| M28 | Commission boundaries | Correct historical commission |
| M29 | Financial precision | Approved rounding and residual handling |
| M30 | Temporary identities | Stable history and collision protection |
| M31 | Dashboard reconciliation | Same-scope authoritative amounts |
| M32 | Statements | Correct opening, movement and closing |
| M33 | Reports | Accurate filtered committed data |
| M34 | Daily expenses | One expense and one financial effect |
| M35 | Report export | Exact authorized filters and cutoff |
| M36 | Financial printing | Original numbers and readable output |
| M37 | Printer failure | Financial transaction remains committed |
| M38 | Role authorization | Approved permissions only |
| M39 | Permission loss | Stale authorization rejected |
| M40 | Tenant isolation | No cross-stall access |
| M41 | Internet offline | Approved local workflows remain available |
| M42 | LAN failure | Unsafe writes blocked |
| M43 | Unknown operation outcome | Original operation safely resolved |
| M44 | Two-terminal concurrency | Incompatible conflicts rejected |
| M45 | Transaction rollback | No partial financial or stock effects |
| M46 | Duplicate request | One logical operation |
| M47 | Host-service restart | Durable committed records preserved |
| M48 | Database upgrade | Original financial records preserved |
| M49 | Legacy client compatibility | Existing workflows protected |
| M50 | Synchronization replay | No duplicate ingestion |
| M51 | Cloud reconciliation | Equivalent acknowledged totals reconcile |
| M52 | Backup creation | Approved backup remains valid |
| M53 | Restore verification | Financial and stock relationships preserved |
| M54 | Document-number continuation | No duplicate official numbers |
| M55 | Recovery maintenance | Existing restrictions enforced |
| M56 | Cashier regression | Original functionality unchanged |
| M57 | Feature flag OFF | Existing authorized system remains available |
| M58 | Feature flag ON | Intended Billing Staff workspace only |
| M59 | Original Phase 42 suite | Applicable original tests pass |
| M60 | Original Phase 43 capacity | Recorded performance requirements pass |
| M61 | Production-compatible build | All applicable packages build correctly |
| M62 | Installer upgrade | Existing installation and data preserved |
| M63 | Controlled rollout readiness | Release prerequisites verified |
| M64 | Rollback rehearsal | Safe rollback without financial data loss |
| M65 | Phase 44 handoff | Accepted baseline and documentation complete |

These are expanded integration test IDs.

Preserve existing project test identifiers
and map these cases into the existing tracker.

---

## 61. Test Result Classification

Use the following statuses.

### PASS

The required test was actually executed
and the expected result was verified.

### FAIL

The test was executed
but the expected result was not achieved.

### BLOCKED

The test could not be completed because of:

- Unresolved business decision.
- Missing required capability.
- Missing accounting contract.
- Missing required implementation.
- Missing dependency.
- Unsafe environment.
- Relevant prerequisite failure.

### NOT RUN

The test has not been executed.

Examples:

- Live printer unavailable.
- Second LAN terminal unavailable.
- Cloud QA environment unavailable.
- Performance suite not executed.

### Important

A successful commit-gate rejection test
does not mean the underlying financial workflow passed.

Example:

    Return Commit Gate Test: PASS

    Actual Financial Return Acceptance: BLOCKED

Record these results separately.

Do not mark unexecuted tests as PASS.

---

## 62. Automated Regression Testing

Discover and execute actual repository commands.

Run applicable:

- Lint.
- Type checking.
- Unit tests.
- Integration tests.
- End-to-end tests.
- Shared contract tests.
- Desktop build.
- Local service build.
- Web build.
- Database migration tests.
- Authentication tests.
- Device authorization tests.
- Staff capability tests.
- Tenant isolation tests.
- Buyer billing tests.
- Farmer billing tests.
- Financial calculation tests.
- Commission tests.
- Packaging tests.
- Financial precision tests.
- Payment allocation tests.
- Credit and advance tests.
- Cheque lifecycle tests.
- Correction and reversal tests.
- Return tests.
- Refund tests.
- Stock movement tests.
- Resale tests.
- Disposal tests.
- Expense tests.
- Report tests.
- Statement tests.
- Export tests.
- Printing tests.
- Idempotency tests.
- Transaction rollback tests.
- Concurrency tests.
- Synchronization tests.
- Backup and recovery tests.
- Cashier regression tests.
- Original Phase 41–43 suites.

Use actual package scripts and repository conventions.

Do not invent successful command outputs.

---

## 63. Beginner-Friendly Manual Developer Smoke Test

This is the minimum local development verification.

It is not a replacement for full acceptance.

### Setup

1. Start the existing local stall service.
2. Apply required migrations.
3. Open PowerShell in the approved project directory.
4. Enable the workspace:

       $env:POLIVO_BILLING_STAFF_WORKSPACE = "1"

5. Start or restart Desktop using the existing commands.
6. Sign in using the intended local Billing Staff role.
7. Verify the actual permissions.
8. Use synthetic financial records.

### Smoke 01 — Dashboard

Verify:

- Stall name.
- Working date.
- Six Dashboard cards.
- Recent sale lines.
- Local billing status.
- Cloud synchronization status.

### Smoke 02 — Party and Catalog

- Press F6 and inspect Buyers.
- Press F7 and inspect Farmers.
- Press F5 and inspect Vegetable Catalog.

Create or select safe synthetic test records.

### Smoke 03 — Buyer Bill

- Press F10.
- Enter Buyer Bill lines.
- Save the draft.
- Reopen the draft.
- Finalize through an approved path.

### Smoke 04 — Farmer Bill

- Press F9.
- Select the source farmer.
- Verify original T source lines.
- Issue an approved Farmer Bill.

### Smoke 05 — Settlements

- Test partial buyer receipt.
- Test partial farmer payout.
- Verify Dashboard balances.

If blocked, verify the restriction.

### Smoke 06 — History

- Press F8.
- Search the T number.
- Search the F number.
- Inspect original documents.
- Verify linked payments.

### Smoke 07 — Returns

Open an eligible source bill.

Verify:

- Original sold quantity.
- Previous returned quantity.
- Remaining returnable quantity.
- Return preview.
- Applicable financial commit gate.

If approved, execute a synthetic return.

### Smoke 08 — Refund and Stock

Verify:

- Deferred refund preview.
- Returned-lot lookup.
- Resale preview.
- Disposal preview.
- Applicable commit restrictions.

Execute actual posting only if approved.

### Smoke 09 — Reports and Expenses

Open Reports.

Verify:

- Buyer statement.
- Farmer statement.
- Commission report.
- Date filters.
- Report cutoff.
- Export restriction.
- Expense preview.
- Expense commit status.

### Smoke 10 — Printing

Press F4.

Verify approved printer preferences.

Perform a nonfinancial test print
if hardware is available.

### Smoke 11 — Cashier

Sign in as Cashier.

Verify the original interface and shortcuts.

### Smoke Completion

Record actual results.

Return the feature flag to OFF
when the new workspace is not being tested.

A successful smoke test establishes
local technical readiness only.

---

## 64. Defect Management

Record every discovered issue.

### Defect Template

    Defect ID:
    Related Phase:
    Related User Flow:
    Related Layout:
    Related Test:
    Severity:
    Environment:
    Reproduction Steps:
    Expected Result:
    Actual Result:
    Financial Impact:
    Data Integrity Impact:
    Security Impact:
    Root Cause:
    Proposed Fix:
    Files Changed:
    Retest Result:
    Regression Result:
    Final Status:

### Severity Classification

Critical:

- Financial corruption.
- Duplicate money movement.
- Incorrect financial balances.
- Duplicate document numbers.
- Lost financial records.
- Cross-stall data disclosure.
- Authorization bypass.
- Unsafe recovery.
- Unrecoverable stock inconsistency.

High:

- Mandatory workflow unavailable.
- Existing Cashier functionality broken.
- Incorrect financial reporting.
- Incorrect payment allocation.
- Incorrect historical record relationships.
- Broken required offline behaviour.

Medium:

- Significant usability defect.
- Incorrect focus restoration.
- Incorrect stale-result presentation.
- Recoverable nonfinancial workflow issue.

Low:

- Minor visual inconsistency.
- Noncritical label or spacing issue.

Critical and high-severity defects must be resolved
before full production acceptance.

Any accepted lower-severity limitation
must be explicitly documented and approved.

---

## 65. Full QA Evidence Requirements

For every executed test record applicable:

- Test ID.
- User flow ID.
- Phase.
- Layout.
- Git commit SHA.
- Desktop build version.
- Local service build version.
- Database migration version.
- Cloud schema version.
- Environment.
- Test stall.
- Staff role.
- Staff identity.
- Device identity.
- Terminal identity.
- Applicable business decision status.
- Original document ID.
- Original T number.
- Original F number.
- Payment reference.
- Allocation reference.
- Correction reference.
- Reversal reference.
- Return reference.
- Refund reference.
- Credit reference.
- Return lot reference.
- Resale reference.
- Disposal reference.
- Expense reference.
- Operation ID.
- Ledger references.
- Outbox references.
- Applied report filters.
- Report cutoff.
- Expected result.
- Actual result.
- Before financial values.
- After financial values.
- Before stock quantities.
- After stock quantities.
- Screenshots or relevant logs.
- PASS / FAIL / BLOCKED / NOT RUN.
- Defect reference.
- Retest result.

Do not include passwords, private keys,
device secrets or sensitive production data.

---

## 66. Production-Compatible Build Verification

Use the existing release build process.

Verify applicable:

- Desktop application build.
- Local stall-service build.
- Shared packages.
- Web application build.
- Windows installer.
- Required runtime dependencies.
- Required migrations.
- Environment configuration.
- Existing printer integration.
- Existing device enrollment.
- Existing local authentication.
- Existing synchronization compatibility.

Do not introduce a new deployment architecture.

Do not modify production environment variables
without explicit approval.

### Version Compatibility

Document:

    Desktop Version:

    Local Service Version:

    Web Version:

    Local Migration Version:

    Cloud Migration Version:

    Shared Contract Version:

    Minimum Compatible Client Version:

Use actual project versioning conventions.

---

## 67. Windows Installation and Upgrade Verification

Test in an isolated Windows environment
using the existing supported installer.

Verify:

- Clean installation where applicable.
- Upgrade from the existing Phase 43 installation.
- Existing local database location.
- Existing enrolled host configuration.
- Existing terminal configuration.
- Existing device authorization.
- Existing printer configuration.
- Existing local staff authentication.
- Existing financial history.
- Existing pending synchronization.
- Existing backup settings.

Expected:

- Existing data is not removed.
- Existing stall identity remains valid.
- Existing financial documents remain accessible.
- Existing counters continue safely.
- Required migrations execute correctly.
- Existing Cashier functionality remains available.

Do not use uninstall/reinstall
as a substitute for verifying a real upgrade.

---

## 68. Controlled Rollout Strategy

Prepare a staged rollout.

Do not automatically deploy to every stall.

### Rollout Stage 0 — Internal Development

- Feature flag OFF by default.
- Isolated development testing.
- Synthetic financial fixtures.
- Applicable automated tests.
- Operation-specific decision gates preserved.

### Rollout Stage 1 — Integrated QA Stall

- Complete U01–U47 walkthrough.
- Complete financial reconciliation.
- Complete LAN testing.
- Complete printer testing.
- Complete cloud synchronization testing.
- Complete backup and restore testing.
- Complete performance verification.

### Rollout Stage 2 — Approved Pilot

After required financial and production gates pass:

- Select an explicitly approved pilot stall.
- Verify current backup.
- Verify compatible host and terminal versions.
- Verify staff permissions.
- Enable only the approved workspace configuration.
- Verify initial billing and financial reconciliation.
- Observe approved operational metrics.
- Record pilot issues.

### Rollout Stage 3 — Controlled Expansion

Only after explicit approval
of the pilot results:

- Expand using the existing supported deployment process.
- Verify each applicable stall configuration.
- Preserve tenant isolation.
- Preserve recovery readiness.
- Monitor financial and synchronization integrity.

The rollout stages are proposed operational safeguards.

Use the actual project deployment capabilities.

Do not invent a remote per-stall feature flag
if the current system does not support it.

---

## 69. Pilot Stall Acceptance Checklist

Before enabling the new workspace
for an approved pilot stall:

- [ ] Required business decisions approved.
- [ ] Mandatory financial workflows verified.
- [ ] Staff capabilities approved.
- [ ] Host enrolled and authorized.
- [ ] Terminal versions compatible.
- [ ] Database migration verified.
- [ ] Existing encrypted backup verified.
- [ ] Existing document counters recorded.
- [ ] Existing buyer balances recorded.
- [ ] Existing farmer balances recorded.
- [ ] Existing available credits recorded.
- [ ] Existing advances recorded.
- [ ] Existing pending outbox status recorded.
- [ ] Local billing readiness verified.
- [ ] Printer readiness verified.
- [ ] Cashier remains operational.
- [ ] Monitoring is available.
- [ ] Rollback procedure documented.
- [ ] Authorized operator understands the workflow.
- [ ] Explicit rollout approval recorded.

Do not activate a pilot merely because
the Desktop application builds successfully.

---

## 70. Rollout Monitoring

During an approved pilot,
monitor applicable:

- Local billing availability.
- Financial operation errors.
- Duplicate operation attempts.
- Buyer and farmer reconciliation.
- Document-number continuation.
- Payment allocation correctness.
- Returnable quantity consistency.
- Returned-stock consistency.
- Expense posting correctness.
- Database health.
- Pending outbox events.
- Synchronization failures.
- Printer failures.
- Backup status.
- Recovery restrictions.
- Existing Cashier errors.
- Operator-reported usability issues.

Use existing monitoring capabilities.

Do not fabricate monitoring results.

Define pilot duration and acceptable operational
thresholds with the project owner.

Do not invent an acceptance duration.

---

## 71. Safe Rollback Strategy

Prepare rollback instructions before rollout.

### Immediate Stop Conditions

Stop affected new operations when:

- Financial records become inconsistent.
- Duplicate financial posting is detected.
- Incorrect official document numbering occurs.
- Unauthorized financial access is detected.
- Stock becomes inconsistent.
- Required synchronization integrity fails.
- Existing Cashier functionality is broken.
- Recovery safeguards fail.

### Workspace Rollback

Where supported:

1. Stop new affected workflow submissions.
2. Resolve pending or unknown financial operations.
3. Disable the Billing Staff workspace feature flag.
4. Restore the approved legacy interface.
5. Preserve all committed financial records.
6. Preserve pending synchronization events.
7. Verify financial reconciliation.
8. Verify existing Cashier functionality.
9. Record the actual failure.

### Application Rollback

Only deploy an older application version
if it is compatible with the upgraded database
and newer financial record types.

Otherwise use the approved
forward-compatible maintenance or recovery path.

### Database Rollback

Do not automatically downgrade database migrations.

Do not overwrite current financial data
with an older backup.

Do not discard committed transactions
to simplify rollback.

Use the existing approved recovery procedures.

---

## 72. Release Stop Conditions

Full production acceptance must remain BLOCKED
if any of the following exists:

- Unresolved mandatory financial decision.
- Unapproved financial capability.
- Required financial workflow not implemented.
- Required financial workflow not verified.
- Incorrect buyer outstanding balance.
- Incorrect farmer payable balance.
- Incorrect actual money movement.
- Duplicate financial posting.
- Duplicate returned-stock intake.
- Oversold stock.
- Duplicate official document number.
- Lost historical document.
- Authorization bypass.
- Tenant isolation failure.
- Unsafe migration.
- Unsafe recovery.
- Unexplained local/cloud financial difference.
- Required Phase 42 regression failure.
- Required Phase 43 performance failure.
- Critical or high-severity unresolved defect.
- Existing Cashier regression.

Do not use a successful build,
a successful smoke test or a working UI
as a substitute for production acceptance.

---

## 73. Final Phase 43M Acceptance Checklist

### Previous Phase Acceptance

- [ ] 43A baseline and safety contracts verified.
- [ ] 43B Dashboard and popup shell verified.
- [ ] 43C party management verified.
- [ ] 43D catalog and calculations verified.
- [ ] 43E Buyer Bill drafts verified.
- [ ] 43F buyer finalization verified.
- [ ] 43G farmer issuance verified.
- [ ] 43H settlement and allocations verified.
- [ ] 43I history and corrections verified.
- [ ] 43J physical returns verified.
- [ ] 43K refunds, resale and disposal verified.
- [ ] 43L reports and expenses verified.

### User Experience

- [ ] All approved layouts verified.
- [ ] U01–U47 individually verified.
- [ ] Original user scenarios covered.
- [ ] Dashboard remains visible.
- [ ] Popup architecture remains consistent.
- [ ] Keyboard-first workflows remain functional.
- [ ] Normal workflows use at most three stages.
- [ ] Focus restoration works.
- [ ] Input is preserved safely.
- [ ] Error and restriction states are understandable.

### Financial Integrity

- [ ] Buyer obligations reconcile.
- [ ] Farmer entitlements reconcile.
- [ ] Buyer receipts reconcile.
- [ ] Farmer payouts reconcile.
- [ ] Buyer credits reconcile.
- [ ] Farmer advances reconcile.
- [ ] Cheque lifecycle reconciles.
- [ ] Corrections preserve original history.
- [ ] Cancellations preserve original history.
- [ ] Payment reversals reconcile.
- [ ] Physical returns reconcile.
- [ ] Refunds reconcile.
- [ ] Commission reductions reconcile.
- [ ] Packaging rent remains correct.
- [ ] Returned-stock quantities reconcile.
- [ ] Resale accounting reconciles.
- [ ] Disposal accounting reconciles.
- [ ] Approved cost allocation reconciles.
- [ ] Approved profit/loss reconciles.
- [ ] Expense accounting reconciles.
- [ ] Reports and statements reconcile.

### Financial Safety

- [ ] All applicable business decisions approved.
- [ ] Required permissions approved.
- [ ] Financial previews remain non-posting.
- [ ] Duplicate operations are prevented.
- [ ] Atomic operations roll back correctly.
- [ ] Concurrent operations remain safe.
- [ ] Unknown outcomes resolve safely.
- [ ] Official document numbers remain unique.
- [ ] No original financial record is destroyed.

### Compatibility

- [ ] Existing Cashier functionality remains unchanged.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Existing Cashier permissions remain unchanged.
- [ ] Feature flag OFF remains safe.
- [ ] Feature flag ON remains role-scoped.
- [ ] Existing database upgrade works.
- [ ] Existing historical documents remain readable.
- [ ] Existing printing remains compatible.
- [ ] Existing report services remain compatible.

### Offline, Security and Recovery

- [ ] Internet-offline workflow verified.
- [ ] LAN failure behaviour verified.
- [ ] Two-terminal concurrency verified.
- [ ] Staff authorization verified.
- [ ] Device authorization verified.
- [ ] Tenant isolation verified.
- [ ] Cloud synchronization verified.
- [ ] Equivalent local/cloud reconciliation verified.
- [ ] Backup verified.
- [ ] Restore verified.
- [ ] Host replacement compatibility verified.
- [ ] Recovery restrictions verified.

### Production Readiness

- [ ] Applicable automated tests pass.
- [ ] Original Phase 42 suite passes.
- [ ] Original Phase 43 capacity requirements pass.
- [ ] Production-compatible builds pass.
- [ ] Installer upgrade verified.
- [ ] Critical defects resolved.
- [ ] High-severity defects resolved.
- [ ] Remaining approved limitations documented.
- [ ] Rollout procedure documented.
- [ ] Rollback procedure verified.
- [ ] Required QA evidence recorded.
- [ ] Project owner acceptance obtained.

Do not declare full acceptance
while mandatory checklist items remain unresolved.

---

## 74. Required Deliverables

Follow existing repository documentation conventions.

Create or update documents equivalent to:

1. phase-43m-integration-summary.md
2. phase-43m-previous-phase-audit.md
3. phase-43m-business-decision-register.md
4. phase-43m-final-role-capability-matrix.md
5. phase-43m-user-flow-acceptance-matrix.md
6. phase-43m-financial-reconciliation.md
7. phase-43m-stock-reconciliation.md
8. phase-43m-security-test-results.md
9. phase-43m-offline-and-lan-test-results.md
10. phase-43m-synchronization-test-results.md
11. phase-43m-backup-and-recovery-test-results.md
12. phase-43m-cashier-regression-results.md
13. phase-43m-phase-42-regression-results.md
14. phase-43m-phase-43-performance-results.md
15. phase-43m-final-defect-register.md
16. phase-43m-manual-qa-guide.md
17. phase-43m-rollout-guide.md
18. phase-43m-rollback-guide.md
19. phase-43m-final-acceptance-checklist.md
20. phase-43m-phase-44-handoff.md

Update the existing Phase 43A traceability matrix.

Reuse existing trackers and ADRs
instead of creating unnecessary duplicate documents.

---

## 75. Final User Flow Results Report

Provide a complete result for every user flow.

Use the following structure:

| User Flow | Implemented | Automated QA | Manual QA | Financial Acceptance | Final Status |
|---|---|---|---|---|---|
| U01 | Actual | Actual | Actual | N/A or Actual | Actual |
| U02 | Actual | Actual | Actual | N/A or Actual | Actual |
| ... | ... | ... | ... | ... | ... |
| U47 | Actual | Actual | Actual | Actual | Actual |

Include all 47 user flows.

Do not omit blocked or untested flows.

### Summary

    Total Required User Flows: 47

    Passed:

    Failed:

    Blocked:

    Not Run:

The status totals must account for all 47 flows.

Do not calculate acceptance solely from
the number of passing automated tests.

---

## 76. Final Business Decision Report

Provide the actual final status.

| Decision | Subject | Status | Affected Workflows |
|---|---|---|---|
| 01 | Permissions | Actual | Actual |
| 02 | Packaging | Actual | Actual |
| 03 | Precision | Actual | Actual |
| 04 | Farmer partial returns | Actual | Actual |
| 05 | Wrong-party corrections | Actual | Actual |
| 06 | Stock and cost accounting | Actual | Actual |
| 07 | Refunds and expenses | Actual | Actual |

For every unresolved decision provide:

- Exact question requiring project owner approval.
- Existing implementation status.
- Affected financial commands.
- Affected user flows.
- Current blocking behaviour.
- Required implementation changes.
- Required retest procedure.
- Effect on Phase 44 readiness.

Use simple beginner-friendly language.

Do not make the project owner inspect source code
to understand the business decision.

---

## 77. Final Completion Report

After completing Phase 43M work,
provide the following report.

### Phase Status

- Technical Integration: COMPLETE / INCOMPLETE
- Developer Smoke: PASS / FAIL / NOT RUN
- U01–U47 Acceptance: PASS / FAIL / BLOCKED
- Financial Acceptance: PASS / FAIL / BLOCKED
- Security Acceptance: PASS / FAIL / BLOCKED
- Migration Acceptance: PASS / FAIL / BLOCKED
- Offline/LAN Acceptance: PASS / FAIL / BLOCKED
- Printing Acceptance: PASS / FAIL / BLOCKED
- Synchronization Acceptance: PASS / FAIL / BLOCKED
- Recovery Acceptance: PASS / FAIL / BLOCKED
- Cashier Regression: PASS / FAIL / BLOCKED
- Phase 42 Regression: PASS / FAIL / BLOCKED
- Phase 43 Performance: PASS / FAIL / BLOCKED
- Production Rollout: READY / BLOCKED
- Pilot Deployment: NOT STARTED / IN PROGRESS / ACCEPTED / BLOCKED
- Phase 44 Readiness: READY / BLOCKED

### Implementation Summary

Describe:

- Previous phases integrated.
- Remaining defects resolved.
- Approved financial functionality completed.
- Existing service contracts reused.
- New compatible contracts introduced.
- Financial reconciliation results.
- Security results.
- Migration results.
- Existing Cashier compatibility.
- Rollout readiness.

### Files Changed

List:

- Files created.
- Files updated.
- Shared contracts updated.
- Database migrations.
- Cloud migrations.
- Existing services modified.
- IPC changes.
- Capability matrix changes.
- Tests added.
- Tests updated.
- Documentation updated.

### Financial Verification

Provide actual verified values:

    Original Buyer Bill:

    Original Farmer Bill:

    Buyer Outstanding:

    Farmer Payable:

    Buyer Credits:

    Farmer Advances:

    Actual Cash Movement:

    Actual Bank Movement:

    Original Commission:

    Commission Adjustments:

    Net Commission:

    Physical Return Quantity:

    Immediate Refunds:

    Deferred Refunds:

    Returned Stock Received:

    Returned Stock Resold:

    Returned Stock Disposed:

    Remaining Returned Stock:

    Approved Cost Basis:

    Daily Expenses:

    Approved Profit / Loss:

    Reconciliation Cutoff:

Do not invent financial results.

### Test Summary

Provide:

- Automated tests executed.
- Automated tests passed.
- Automated tests failed.
- Manual tests executed.
- Manual tests passed.
- Manual tests failed.
- Blocked tests.
- Unexecuted tests.
- Critical defects.
- High-severity defects.
- Approved remaining limitations.
- Actual performance measurements.

### Manual Tasks Remaining

Provide a simple step-by-step list
of the remaining tasks I must complete.

Separate:

1. Business decisions.
2. Developer smoke.
3. Financial posting verification.
4. Live Desktop QA.
5. LAN QA.
6. Printer QA.
7. Cloud synchronization QA.
8. Backup and recovery QA.
9. Rollout approval.
10. Phase 44 approval.

Do not request unnecessary external configuration.

---

## 78. Phase 44 Handoff

Resume the original Polivo roadmap
from Phase 44 only after the required
Billing Staff redesign acceptance is complete.

### Required Handoff Information

    Accepted Billing Staff Baseline:

    Final Git Commit:

    Release Version:

    Desktop Build Version:

    Local Service Version:

    Web Version:

    Local Database Migration Version:

    Cloud Schema Version:

    Approved Feature Flag Configuration:

    Approved Staff Capability Matrix:

    Approved Business Decision Register:

    Final U01–U47 Acceptance Results:

    Final Financial Reconciliation:

    Original Phase 42 Results:

    Original Phase 43 Performance Results:

    Cashier Regression Results:

    Backup and Recovery Results:

    Synchronization Results:

    Approved Remaining Limitations:

    Production Rollout Status:

    Project Owner Acceptance:

    Phase 44 Readiness:

### Handoff Conditions

- All mandatory Billing Staff workflows verified.
- All applicable financial decisions approved.
- Existing system regressions resolved.
- Financial reconciliation complete.
- Security and tenant isolation verified.
- Original Phase 42 requirements satisfied.
- Original Phase 43 capacity requirements satisfied.
- Existing Cashier functionality protected.
- Required QA evidence recorded.
- Project owner acceptance obtained.

### If Phase 44 Readiness Is BLOCKED

Do not automatically begin Phase 44.

Provide:

- Exact remaining blocker.
- Affected user flow.
- Required business decision.
- Required implementation fix.
- Required verification test.
- Required approval.

Independent future planning may continue,
but do not claim the Billing Staff redesign
has received full acceptance.

Any reduced-scope release or deferred acceptance
requires an explicit approved roadmap change.

Do not invent a reduced-scope release policy.

---

## 79. Final Version-Control Checkpoint

Use the existing project version-control conventions.

Before establishing the final accepted checkpoint:

- Review the complete code diff.
- Remove unnecessary temporary debugging code.
- Verify test fixtures are isolated.
- Verify no production credentials are committed.
- Verify no destructive migration exists.
- Verify no unapproved permission grant exists.
- Verify feature flag defaults.
- Verify operation-specific financial gates.
- Verify documentation consistency.
- Verify actual test evidence.

Do not discard unrelated existing user changes.

Create the accepted Phase 43M checkpoint
only after applicable acceptance gates pass.

If only technical integration is complete,
label the checkpoint accurately as development-ready.

Do not label a financially blocked build
as fully production-ready.

---

## 80. Final Instructions

Implement Phase 43M only.

Inspect the actual repository before making changes.

Reuse the existing Polivo architecture.

Preserve the existing working system.

Resolve actual integration conflicts.

Complete mandatory unfinished functionality
only under approved business contracts.

Do not invent missing accounting rules.

Do not fabricate business decision approvals.

Do not remove financial commit gates
merely to complete a test.

Do not grant unapproved staff permissions.

Do not redesign Cashier functionality.

Do not change existing Cashier shortcuts.

Do not create duplicate financial ledgers.

Do not create duplicate financial services.

Do not create duplicate report engines.

Do not directly edit finalized financial documents.

Do not hard-delete financial history.

Do not reset existing official document counters.

Do not duplicate buyer obligations.

Do not duplicate farmer entitlements.

Do not duplicate receipts or payouts.

Do not duplicate refunds or credits.

Do not duplicate stock intake.

Do not allow excessive returned quantities.

Do not allow returned-stock overselling.

Do not create farmer entitlement for stall-owned resale.

Do not invent returned-stock cost basis.

Do not fabricate profit or loss.

Do not record false cash recovery.

Do not duplicate expenses or losses.

Do not classify internal allocations as new cash movement.

Do not include uncommitted previews in financial reports.

Do not bypass service-level authorization.

Do not bypass tenant isolation.

Do not bypass recovery restrictions.

Do not introduce destructive database migrations.

Do not use production data for destructive QA testing.

Do not overwrite committed financial records
with an older backup.

Do not deploy automatically to production.

Do not activate the Billing Staff workspace
without approved rollout readiness.

Do not fabricate test results.

Do not mark blocked tests as passed.

Do not mark unexecuted tests as passed.

Do not claim full acceptance
based only on compilation or developer smoke.

Do not begin the original Phase 44
until the required acceptance and handoff
conditions are satisfied.

Complete every independently testable requirement.

Record every remaining blocker clearly.

Keep the Billing Staff workspace disabled by default
until explicitly approved rollout.

Preserve existing Cashier functionality
for its separate future redesign.

After completing the required acceptance,
establish the final Billing Staff baseline.

Next Phase:

Original Phase 44 — Continue the Original Polivo Market System Roadmap.
