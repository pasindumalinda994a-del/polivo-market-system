
# Phase 43L — Reports, Statements, Expenses and Dashboard Reconciliation

## 1. Project Context

Project: Polivo Market System

The original Phases 01–43 established the existing working system.

Phase 43A established the baseline, implementation scope
and financial safety contracts.

Phase 43B introduced the Billing Staff Dashboard,
popup architecture, keyboard navigation and role boundary.

Phase 43C introduced Buyer and Farmer management
and the temporary identity foundation.

Phase 43D introduced vegetable catalog management,
packaging rules and financial calculation compatibility.

Phase 43E introduced Buyer Bill drafts and keyboard-first entry.

Phase 43F introduced Buyer Bill finalization,
buyer receivables and farmer source entitlements.

Phase 43G introduced Farmer Bill preparation,
official issuance and source validation.

Phase 43H introduced buyer receipts, farmer payments,
Bill-to-Bill allocations, buyer credits, farmer advances
and cheque handover.

Phase 43I introduced History, corrections,
cancellations, reversals and printing.

Phase 43J introduced source-linked buyer and farmer
return contracts and returned-stock intake foundations.

Phase 43K introduced deferred refunds, returned-stock
management, resale and disposal contracts.

Phases 43J–43K follow the Full Stack, Commit Gated approach.

Do not assume that their financial and stock posting
operations have already been activated or accepted.

Phase 43L introduces the complete Billing Staff Reports
and Statements workspace, daily expense recording
and financial Dashboard reconciliation.

The objective is to allow authorized Billing Staff
to view accurate operational and financial information,
inspect supporting documents, record daily expenses
and export or print reports without introducing
conflicting financial calculations.

Existing Cashier functionality must remain protected.

---

## 2. Phase Definition

| Property | Description |
|---|---|
| Phase | 43L |
| Dependencies | 43F–43K |
| Existing Foundation | 21, 25–30, 31–35, 40–43 |
| Primary Layout | Q — Reports and Statements |
| Supporting Layouts | D — Dashboard, H — History |
| Coverage | U31–U33, U47 |
| Implementation Strategy | Existing Report Reuse + Commit-Gated Extensions |
| Next Phase | 43M |

### Primary User Flows

- U31 — View documents and account statements.
- U32 — View financial and operational reports.
- U33 — Export and print reports.
- U47 — Record daily stall expenses.

### Related Integrations

- U01 — Dashboard search and financial status.
- U06 — Finalized buyer sales.
- U07–U10 — Buyer settlement and credits.
- U11–U17 — Farmer obligations and settlements.
- U18–U20 — Corrections, cancellations and reversals.
- U21 — Financial document printing.
- U23–U27 — Physical returns.
- U28 — Deferred refunds.
- U29 — Returned-stock resale.
- U30 — Returned-stock disposal.

Reports must reflect actual committed financial records.

Only daily expense posting introduces a new financial
mutation within the primary scope of Phase 43L.

---

## 3. Required Reference Documents

Before implementation, review:

1. Polivo-Billing-Staff-Roadmap-43A-43M.md
   or the actual retained master roadmap filename.
2. Polivo-Billing-Staff-Design-Review-SI(3).html.
3. Original five Billing Staff user scenarios.
4. Test Cases Document (User Scenarios), if available.
5. Phase 43A baseline inspection and safety contracts.
6. Phase 43A role and capability matrix.
7. Phase 43A business rule decision register.
8. Phase 43B Dashboard and popup contracts.
9. Phase 43D financial calculation contracts.
10. Phase 43F Buyer Bill finalization implementation.
11. Phase 43G Farmer Bill issuance implementation.
12. Phase 43H settlement and allocation implementation.
13. Phase 43I History and correction implementation.
14. Phase 43J return contracts and test results.
15. Phase 43K refund, resale and disposal contracts.
16. Original Phase 20 — Commission Engine.
17. Original Phase 21 — Financial Ledgers and Opening Balances.
18. Original Phase 25 — Corrections and Reversals.
19. Original Phase 26 — Payments and Allocations.
20. Original Phase 27 — Cheque Management.
21. Original Phase 28 — Statements and Outstanding Balances.
22. Original Phase 29 — Printing.
23. Original Phase 30 — Reports and Exports.
24. Original Phases 31–35 — Synchronization.
25. Original Phases 38–40 — Backup, Recovery and Monitoring.
26. Original Phases 41–43 — Security and Performance Testing.
27. Existing project Cursor Rules and ADRs.

Relevant Grey Box Layouts:

- Q — Reports and Statements.
- D — Main Dashboard.
- H — History and Documents.
- R — Returns and Resale.
- S — Print Settings.

Use the latest approved design as the functional target.

Use the actual repository implementation
as the technical foundation.

---

## 4. Implementation Strategy

### 4.1 Existing Reports

Reuse the actual Phase 30 financial report registry,
existing reporting services and existing report permissions.

Do not rebuild the reporting engine
merely to introduce Layout Q.

Existing approved report types may be integrated
and tested independently.

### 4.2 New Return-Related Reports

Implement reporting contracts and presentation for:

- Physical returns.
- Return-generated buyer credits.
- Immediate refunds.
- Deferred refunds.
- Farmer return adjustments.
- Commission reductions.
- Returned-stock lots.
- Resale.
- Disposal.
- Approved cost-based results.

Read only actual committed records.

Do not assume that Phase 43J or 43K
financial posting has been activated.

Where underlying financial contracts remain blocked,
the affected reports must clearly indicate their limitations.

### 4.3 Daily Expense Posting

Inspect whether the existing system already supports
authorized daily expense posting.

If an approved expense posting service exists:

- Reuse the existing service.
- Integrate it into Layout Q.

If no approved expense posting service exists:

- Establish the minimal technical foundation.
- Implement shared contracts.
- Implement necessary additive migrations.
- Implement service APIs.
- Implement Desktop IPC.
- Implement expense entry and validation.
- Implement an authoritative preview.
- Keep financial commit blocked until approved.

### 4.4 Commit-Gated Development

Continue the Full Stack, Commit Gated approach
for unresolved financial operations.

Do not invent temporary expense accounting,
return accounting or cost-basis rules.

Do not use synthetic fixtures as production report data.

Distinguish:

- Technical implementation.
- Developer smoke readiness.
- Financial acceptance.
- Production rollout readiness.

---

## 5. Pre-Implementation Readiness Gate

### 5.1 Existing Report Registry

Identify the actual reports currently available.

For each report, document:

- Existing report ID.
- Existing display name.
- Existing service handler.
- Existing required capability.
- Existing filters.
- Existing date semantics.
- Existing aggregation rules.
- Existing export support.
- Existing printing support.
- Existing synchronization relationships.

Do not invent report IDs or capabilities
without inspecting the existing implementation.

### 5.2 Financial Data Readiness

Verify stable authoritative references for:

- Finalized buyer bills.
- Issued farmer bills.
- Unissued farmer entitlements.
- Buyer receipts.
- Farmer payouts.
- Buyer credits.
- Farmer advances.
- Payment allocations.
- Cheque handovers.
- Opening balances.
- Corrections.
- Cancellations.
- Reversals.

### 5.3 Return and Resale Readiness

Inspect actual Phase 43J and 43K status.

Verify the availability of:

- Return records.
- Return adjustments.
- Immediate refunds.
- Deferred refunds.
- Return-generated credits.
- Farmer entitlement adjustments.
- Commission reductions.
- Returned-stock lots.
- Resale records.
- Disposal records.
- Approved cost-basis information.

Classify each dependency as:

    READY
    PARTIAL
    BLOCKED
    NOT IMPLEMENTED

### 5.4 Expense Readiness

Inspect existing support for:

- Expense categories or classifications.
- Expense amount.
- Payment method.
- Cash movement.
- Bank movement.
- Financial ledger effects.
- Expense audit records.
- Expense reversal.
- Expense document generation.
- Expense synchronization.

Do not create a competing expense ledger.

### 5.5 Readiness Outcome

Independent report development may proceed
when its source data contracts are available.

Missing return or resale functionality
must not unnecessarily block existing approved reports.

However, affected financial reports
must not be presented as complete when
their required source contracts are unavailable.

---

## 6. Business Decision Approval Gates

Review the existing Phase 43A decision register.

Do not create competing decision IDs.

### Decision 01 — Role and Capability Boundary

Verify authorization for:

- Viewing financial reports.
- Viewing operational reports.
- Viewing buyer statements.
- Viewing farmer statements.
- Viewing commission information.
- Viewing cash and bank information.
- Viewing return-related financial data.
- Viewing approved costs and losses.
- Exporting financial data.
- Printing financial reports.
- Posting daily expenses.

Report viewing and expense posting
must remain separate permissions.

### Decision 02 — Packaging Rules

Verify:

- Original package quantity.
- Original billing weight.
- Packaging rent treatment.
- Historical package snapshots.
- Nonrefundable rent during returns.

Do not recalculate historical sales
using current package settings.

### Decision 03 — Financial Precision and Rounding

Verify:

- Financial report precision.
- Statement precision.
- Aggregate rounding.
- Expense amount precision.
- Returned-stock cost allocation precision.

Do not introduce a new reporting rounding policy.

### Decision 04 — Farmer Partial Return Treatment

Verify the approved treatment of:

- Farmer entitlement reductions.
- Existing applied advances.
- Existing payouts.
- Farmer overpayments.
- Approved stall-loss adjustments.

Do not report unsupported proposed adjustments
as completed financial transactions.

### Decision 05 — Wrong-Party Financial Corrections

Verify:

- Original payment attribution.
- Corrected financial responsibility.
- Approved loss classification.
- Original and replacement document relationships.

Do not count original and replacement obligations twice.

### Decision 06 — Returned Stock and Cost Accounting

Verify:

- Returned-stock ownership.
- Approved acquisition cost basis.
- Resale accounting.
- Disposal cost treatment.
- Partial-lot cost allocation.
- Stall-loss accounting.

Profit and loss must remain undetermined
when required accounting inputs are unavailable.

### Decision 07 — Refund and Expense Accounting

Verify:

- Daily expense posting.
- Expense classification.
- Supported payment methods.
- Cash and bank ledger effects.
- Expense reversal requirements.
- Deferred refund accounting.
- Resale expense allocation.
- Duplicate expense prevention.

Do not activate new expense posting
until the applicable financial policy is approved.

---

## 7. Phase Objectives

- Implement Layout Q — Reports and Statements.
- Integrate Dashboard report shortcuts.
- Reuse the existing report registry.
- Implement report selection.
- Implement date and date-range filters.
- Implement buyer filters.
- Implement farmer filters.
- Implement vegetable filters.
- Implement supported sorting.
- Implement authoritative local report cutoffs.
- Implement stale-result indicators.
- Implement report summaries.
- Implement report detail views.
- Integrate financial document references.
- Integrate buyer statements.
- Integrate farmer statements.
- Display daily sales and bill counts.
- Display vegetable quantities and values.
- Display buyer outstanding balances.
- Display farmer entitlement and outstanding balances.
- Display commission calculations.
- Display cash, bank and cheque movements.
- Display income and expenses.
- Display corrections and reversals.
- Display return-related financial information.
- Display returned-stock balances.
- Display resale and disposal information.
- Display approved profit and loss results.
- Implement permitted report printing.
- Implement permitted report export.
- Implement daily expense entry.
- Enforce separate expense posting authorization.
- Reconcile Dashboard financial amounts.
- Preserve local and cloud reporting consistency.
- Preserve existing Cashier functionality.

---

## 8. Strict Implementation Scope

### 8.1 In Scope

- Reports and Statements popup.
- Existing report registry integration.
- Report filters.
- Report sorting.
- Report pagination.
- Authoritative report summaries.
- Report detail navigation.
- Buyer account statements.
- Farmer account statements.
- Daily sales reports.
- Bill count reports.
- Vegetable quantity reports.
- Buyer activity reports.
- Farmer activity reports.
- Outstanding balance reports.
- Commission reports.
- Cash movement reports.
- Bank movement reports.
- Cheque registers.
- Income and expense reports.
- Correction and reversal reports.
- Financial history integration.
- Return registers.
- Refund and credit reports.
- Farmer return adjustment reports.
- Returned-stock reports.
- Resale reports.
- Disposal reports.
- Approved profit and loss reports.
- Report printing.
- Report export.
- Daily expense entry.
- Approved daily expense posting.
- Dashboard reconciliation.
- Authorization.
- Expense idempotency.
- Expense transaction safety.
- Synchronization compatibility.
- Backup and recovery compatibility.
- Regression testing.

### 8.2 Out of Scope

Do not implement or redesign:

- Cashier Dashboard.
- Cashier report navigation.
- Cashier keyboard shortcuts.
- Cashier role templates.
- Unapproved staff permissions.
- New full accounting ERP.
- General-purpose accounting journals.
- Payroll management.
- Supplier purchasing.
- General warehouse management.
- Tax filing.
- New financial accounting policies.
- Unapproved return posting.
- Unapproved resale posting.
- Unapproved disposal posting.
- Original Phase 44.

### 8.3 Financial Mutation Boundary

Ordinary report operations must remain read-only
with respect to business financial records.

Viewing, filtering, printing or exporting a report
must not create a new financial transaction.

Permitted operational audit records
and print jobs may still be recorded.

Daily expense posting is a separately authorized
financial operation.

---

## 9. Inspect the Existing Repository

Before writing code, identify:

- Existing report registry.
- Existing report service.
- Existing report capabilities.
- Existing report query contracts.
- Existing report result types.
- Existing report export handlers.
- Existing statement services.
- Existing outstanding balance queries.
- Existing Dashboard projection queries.
- Existing daily sales reports.
- Existing vegetable reports.
- Existing buyer and farmer reports.
- Existing commission reports.
- Existing payment method reports.
- Existing cheque reports.
- Existing cash and bank ledger readers.
- Existing income and expense records.
- Existing correction and reversal readers.
- Existing return-related contracts.
- Existing resale and disposal contracts.
- Existing print services.
- Existing financial audit records.
- Existing pagination architecture.
- Existing money and quantity types.
- Existing local and cloud report readers.
- Existing synchronization watermarks.
- Existing database migrations.
- Existing automated tests.

Classify each requirement as:

    REUSE
    ADAPT
    NEW
    CONFLICT
    BLOCKED

Use actual repository paths, services,
types, report IDs and capability names.

Do not create duplicate report calculators.

---

## 10. Billing Staff Role and Permission Boundary

Reuse:

    isBillingStaffWorkspaceEnabled()

The Billing Staff workspace must remain disabled by default.

Use the intended local staff role:

    billing_staff

### 10.1 Capability Inspection

Inspect the actual existing report capabilities.

Existing project capabilities may include:

    reports.view_financial
    data.export

Verify the actual repository definitions.

Do not assume these capabilities
are currently assigned to Billing Staff.

Identify existing permissions for:

- Operational report viewing.
- Financial report viewing.
- Account statement viewing.
- Financial report printing.
- Financial data export.
- Expense posting.
- Expense reversal.

Do not invent new capability names.

### 10.2 Separate Authorization

A user who may view a financial report
must not automatically be permitted to:

- Export the report.
- Print restricted financial data.
- Create an expense.
- Reverse an expense.
- Modify financial records.
- View another stall's reports.

Each action must use its applicable authorization.

### 10.3 Report Registry Filtering

Populate Layout Q from:

- Actual supported report registry.
- Active stall.
- Current staff capabilities.
- Applicable report availability.
- Relevant financial decision status.

Do not show restricted report totals
through an unauthorized Dashboard shortcut.

Do not disclose sensitive financial data
through a generic report endpoint.

### 10.4 Service Authorization

Every applicable report and expense request
must validate:

- Authenticated local staff session.
- Authorized device.
- Active stall.
- Required capability.
- Requested report scope.
- Applicable readiness restrictions.

Every expense mutation must additionally validate:

- Approved expense accounting.
- Working date.
- Payment method.
- Expense amount.
- Current operation identity.

Feature flags do not grant authorization.

Renderer restrictions are not sufficient.

---

## 11. Reports and Statements Popup — Layout Q

Implement Layout Q using the existing
Billing Staff popup architecture.

The Main Dashboard must remain mounted
and visible behind Layout Q.

Only one primary popup may be active.

### 11.1 Entry Points

| Entry Point | Behaviour |
|---|---|
| Dashboard — Reports | Open authorized report selector |
| Dashboard — Report Shortcut | Open Q with report preselected |
| Dashboard — Income/Expenses | Open authorized financial movement report |
| Buyer Details | Open buyer statement with party preselected |
| Farmer Details | Open farmer statement with party preselected |
| History | Open relevant statement or report context |
| Returns | Open authorized return-related report |

Do not introduce a new global keyboard shortcut
without updating the existing shortcut contract.

### 11.2 Grey Box Layout

    +---------------------------------------------------------------------+
    | REPORTS & STATEMENTS                                      Close [X]  |
    +---------------------------------------------------------------------+
    | Report: [ Buyer Outstanding                                  v ]    |
    | Period: [ From Date ] - [ To Date ]                                  |
    | Buyer:  [ KA ]     Farmer: [ All ]     Vegetable: [ All ]           |
    | Sort:   [ Date                                               v ]    |
    +---------------------------------------------------------------------+
    | Source: Local Stall Service                                         |
    | Applied Cutoff: 2026-12-04 10:30:00                                  |
    | Result Status: Current / Stale / Incomplete                          |
    +---------------------------------------------------------------------+
    | Date       | Document  | Description | Movement Rs. | Balance Rs.   |
    |------------|-----------|-------------|--------------|---------------|
    | 2026-12-01 | Opening   | Opening     | 0            | 0             |
    | 2026-12-04 | T-444444  | Sale        | 100,000      | 100,000       |
    | 2026-12-04 | Receipt   | Receipt     | -80,000      | 20,000        |
    +---------------------------------------------------------------------+
    |                                                                     |
    |                  Scrollable Report Results                          |
    |                                                                     |
    +---------------------------------------------------------------------+
    | SUMMARY                                                             |
    | Total Sales: Rs.100,000                                             |
    | Total Settled: Rs.80,000                                            |
    | Remaining Outstanding: Rs.20,000                                   |
    +---------------------------------------------------------------------+
    | Daily Expense Entry [ Authorized / Restricted ]                     |
    +---------------------------------------------------------------------+
    | Close | Reset | Apply / View Report | Print | Export                 |
    +---------------------------------------------------------------------+

This is a structural example.

Use the actual approved Layout Q design
and the existing Polivo design system.

Different report types may require different columns.

Do not force every report into a statement table.

### 11.3 Layout Requirements

- Report selector.
- Date or date-range selector.
- Relevant party filters.
- Relevant vegetable filters.
- Supported sorting.
- Applied filter summary.
- Local report cutoff.
- Result completeness status.
- Scrollable report results.
- Report summary.
- Inline report details.
- Authorized expense entry.
- Apply.
- Reset.
- Print.
- Export.
- Close.

---

## 12. Report Registry Integration

Use the actual existing report registry
as the authoritative report catalog.

Conceptually organize reports into:

| Group | Report Types |
|---|---|
| Sales | Daily sales, bill counts, sale details |
| Vegetables | Quantity, bags, value |
| Buyers | Activity, receipts, debt, credits, statements |
| Farmers | Entitlements, bills, payments, advances, statements |
| Commission | Original commission, adjustments, net commission |
| Payments | Cash, bank, cheque, allocations |
| Income/Expenses | Approved income and expense entries |
| Financial History | Corrections, cancellations, reversals |
| Returns | Physical return register and financial effects |
| Stock | Returned lots, resale, disposal |
| Profit/Loss | Approved cost-based financial results |

These groups are presentation requirements.

Do not invent unsupported report types
or claim they already exist.

Extend the registry only where required
and supported by the underlying source data.

Each report definition should identify
the applicable data scope, filters, permissions,
availability and output formats.

---

## 13. Report Filters

Support filters according to each report's contract.

Possible filters:

- Working date.
- Date range.
- As-of date.
- Buyer.
- Farmer.
- Vegetable.
- Bill number.
- Financial status.
- Payment method.
- Document type.
- Return reference.
- Return lot.
- Expense classification.
- Supported sort order.

### Requirements

- Use only filters supported by the selected report.
- Validate date ranges.
- Preserve stable party identities.
- Preserve historical identities.
- Allow inactive parties where historical data is authorized.
- Support temporary identities where financially supported.
- Preserve filters when viewing detail.
- Do not automatically change the selected report period.

Do not expose unrelated financial records
through invalid filter combinations.

---

## 14. Apply, Reset and Stale Report Behaviour

### 14.1 Apply

The Apply action must:

1. Validate selected filters.
2. Request the authoritative report.
3. Retrieve report rows and summary.
4. Capture the applied filters.
5. Capture the authoritative report cutoff.
6. Display the resulting report.

Changing a filter must not silently replace
the meaning of an existing report result.

### 14.2 Stale Result

Example:

    Applied Date Range:
        December 1–4

    Operator Changes Date Range:
        December 1–10

Until Apply is pressed:

    Displayed Results:
        December 1–4

    Result Status:
        Stale — Apply Changes

### Requirements

- Distinguish edited filters from applied filters.
- Clearly mark results as stale.
- Preserve the actual original report cutoff.
- Do not present old totals under new filter labels.
- Prevent a delayed earlier query from replacing
  a newer report result.

### 14.3 Reset

Reset must:

- Restore approved default filters.
- Clear inappropriate selections.
- Mark existing results as stale or clear them.
- Require Apply before presenting refreshed results.

### 14.4 Print and Export Safety

When results are stale:

- Disable printing and exporting until Apply.

This is the recommended safe interaction.

If the existing approved architecture supports
exporting the previous applied snapshot instead,
the old scope must be explicitly identified.

Do not export silently using unapplied filters.

---

## 15. Local Report Cutoff and Data Freshness

Desktop financial reporting must use
the authoritative local stall service.

Display:

- Data source.
- Active stall.
- Applied working-date range.
- As-of cutoff.
- Report generation time.
- Relevant completeness state.

### Example

    Data Source: Local Stall Service

    Reporting Period: 2026-12-01 to 2026-12-04

    Data Cutoff: 2026-12-04 10:30:00

    Cloud Sync: Pending

The local report remains valid for its
authoritative local data cutoff.

Do not replace it with an older cloud report
simply because internet connectivity is available.

### Cutoff Requirements

Distinguish:

- Financial transaction date.
- Working date.
- Report period.
- As-of financial cutoff.
- Report generation timestamp.
- Cloud acknowledgement watermark.

Use a consistent authoritative read boundary
or the existing supported report snapshot mechanism.

A timestamp alone does not guarantee that
different queries used the same financial dataset.

Do not claim exact snapshot consistency
unless the existing service guarantees it.

---

## 16. Report Summary and Detail Navigation

Each report should provide the appropriate:

- Summary totals.
- Record count.
- Grouped results.
- Detailed transaction rows.
- Original document references.
- Applied filters.
- Report cutoff.

### Example — Buyer Outstanding

Summary:

    Buyer KA: Rs.20,000

Select summary row.

Detail:

    T-444444
        Original Bill: Rs.100,000
        Settled: Rs.80,000
        Outstanding: Rs.20,000

### Requirements

- Use exact stable document and party IDs.
- Open detail inside Layout Q.
- Preserve report filters.
- Preserve report cutoff where supported.
- Preserve scroll position.
- Support returning to the summary.
- Validate authorization for linked documents.

Do not open a second primary popup.

Do not query unrelated financial data
merely to display a detailed row.

---

## 17. Daily Sales and Bill Count Reports

Reuse the existing approved sales report.

Display applicable:

- Working date.
- Number of finalized buyer bills.
- Number of distinct active buyer bills.
- Vegetable sale-line count.
- Total vegetable weight.
- Total package quantity.
- Gross produce value.
- Packaging rent.
- Approved financial adjustments.
- Net sales according to the existing report definition.

### Draft Exclusion

Unposted drafts must not be included
as finalized sales.

Display draft counts separately where supported.

### Example

    Finalized Buyer Bills: 10

    Unposted Drafts: 3

Expected:

    Finalized Bill Count: 10

Not:

    Finalized Bill Count: 13

### Correction and Cancellation Compatibility

Use the approved report semantics for:

- Original sales.
- Replacement documents.
- Cancelled bills.
- Reversal adjustments.
- Physical returns.

Distinguish historical document counts
from active financial transaction counts.

Do not count original and replacement bills
as two independent active sales.

---

## 18. Vegetable Quantity and Value Reports

Provide authorized reporting by vegetable identity.

### Required Information

Display applicable:

- Vegetable code.
- Vegetable name.
- Total gross weight where available.
- Total billing weight.
- Total package quantity.
- Original sale value.
- Returned quantity.
- Applicable net quantity.
- Approved net financial value.

### Example

| Vegetable | Sold Weight | Returned | Net Weight |
|---|---:|---:|---:|
| Carrot | 100 kg | 10 kg | 90 kg |
| Tomato | 80 kg | 5 kg | 75 kg |
| Total | 180 kg | 15 kg | 165 kg |

These values assume valid committed returns.

Do not include preview-only return quantities.

### Requirements

- Preserve original weight snapshots.
- Preserve vegetable identities.
- Preserve historical package quantities.
- Do not deduct package weight twice.
- Distinguish gross and net quantity definitions.
- Do not treat returned-stock resale
  as another original farmer delivery.

Preserve existing market price-history semantics.

---

## 19. Buyer Activity and Outstanding Reports

Display applicable:

- Buyer identity.
- Original buyer bills.
- Original bill totals.
- Receipts.
- Allocated settlements.
- Applied buyer credits.
- Return adjustments.
- Refunds.
- Available buyer credits.
- Current outstanding.
- Historical as-of outstanding.

### Example

    Original Buyer Bill: Rs.100,000

    Allocated Settlement: Rs.80,000

Expected:

    Remaining Outstanding: Rs.20,000

### Requirements

- Preserve original T numbers.
- Preserve actual financial allocation relationships.
- Distinguish bill balance from net buyer account position.
- Display available unallocated credit separately.
- Do not treat an available credit as an applied settlement.
- Do not count internal credit application
  as additional cash received.

---

## 20. Farmer Activity and Outstanding Reports

Display applicable:

- Farmer identity.
- Original source entitlements.
- Eligible unissued entitlements.
- Issued farmer bills.
- Original buyer bill references.
- Gross produce value.
- Original commission.
- Farmer entitlement.
- Applied advances.
- Other allocated payments.
- Cheque settlements.
- Remaining payable.
- Available unallocated advances.
- Return-related adjustments.

### Example

    Farmer Entitlement: Rs.200,000

    Allocated Payments: Rs.50,000

Expected:

    Remaining Payable: Rs.150,000

### Requirements

- Preserve original F numbers.
- Preserve original T source references.
- Do not duplicate source entitlements
  when they are represented by issued farmer bills.
- Distinguish applied and unallocated advances.
- Preserve original payouts.
- Do not classify advance application
  as a second cash payout.

---

## 21. Buyer Account Statements — U31

Reuse the existing Phase 28 statement service.

### Statement Columns

| Column | Description |
|---|---|
| Date | Actual supported transaction date |
| Document | Original financial reference |
| Description | Financial movement type |
| Movement | Approved signed financial effect |
| Balance | Authoritative running balance |

### Example

| Date | Description | Movement | Balance |
|---|---|---:|---:|
| Dec 1 | Opening | — | 20,000 |
| Dec 2 | Buyer Bill | +10,000 | 30,000 |
| Dec 3 | Receipt | -25,000 | 5,000 |
| Dec 4 | Buyer Bill | +5,000 | 10,000 |

Expected closing balance:

    Rs.10,000

### Requirements

- Retrieve authoritative opening balance.
- Retrieve ordered financial movements.
- Preserve original bill numbers.
- Preserve original payment references.
- Display actual running balance.
- Display closing balance.
- Display statement period.
- Display as-of cutoff.
- Support authorized printing and export.

Do not calculate opening balance
from only the currently visible report page.

---

## 22. Farmer Account Statements — U31

Reuse the existing farmer statement service.

Display applicable:

- Opening balance.
- Original farmer entitlements.
- Farmer bill references.
- Payouts.
- Applied advances.
- Unallocated advances according to approved semantics.
- Cheque handover.
- Corrections.
- Reversals.
- Return adjustments.
- Running balance.
- Closing balance.

### Example

    Opening Farmer Payable: Rs.50,000

    New Farmer Entitlement: Rs.20,000

    Allocated Payout: Rs.30,000

Expected ordinary payable position:

    Rs.40,000

Use the actual authoritative statement model.

Do not add farmer bill issuance as a second
financial entitlement when the source obligation
has already been recognized.

---

## 23. Running Balance and Pagination

Statement balances must remain correct
across multiple pages.

### Example

Opening Balance:

    Rs.20,000

Page 01:

    Sale: +Rs.10,000

    Receipt: -Rs.5,000

Page 01 Closing:

    Rs.25,000

Page 02:

    Sale: +Rs.15,000

    Receipt: -Rs.20,000

Expected Page 02 Opening:

    Rs.25,000

Expected Final Closing:

    Rs.20,000

### Requirements

- Maintain deterministic financial ordering.
- Preserve authoritative opening balance.
- Preserve running balances across pages.
- Use stable ordering for equal timestamps.
- Distinguish page totals from full report totals.
- Do not restart balances at zero on every page.
- Do not calculate full report totals
  from only loaded renderer rows.

For statement sorting, preserve the approved
chronological running-balance semantics.

Do not present a reordered running balance
as a valid new financial sequence.

---

## 24. Historical As-Of Outstanding

Support existing approved historical balance queries.

### Example

December 1:

    Buyer Bill: Rs.10,000

December 2:

    Receipt: Rs.8,000

December 3:

    Valid Receipt Reversal: Rs.8,000

Expected as-of outstanding:

| Cutoff | Outstanding |
|---|---:|
| December 1 | Rs.10,000 |
| December 2 | Rs.2,000 |
| December 3 | Rs.10,000 |

The example assumes each cutoff includes
all applicable transactions for that date.

### Requirements

- Use actual historical financial movements.
- Include corrections according to approved semantics.
- Include reversals at their applicable effective dates.
- Preserve opening balance.
- Preserve original records.
- Do not use today's outstanding amount
  as a historical as-of result.

Do not fabricate a historical balance
if the required historical service contract
is unavailable.

---

## 25. Commission Reports

Reuse the existing commission report architecture.

Commission reporting must preserve original
financial calculation snapshots.

### Required Information

Display applicable:

- Source sale-line reference.
- Original buyer bill.
- Farmer.
- Vegetable.
- Original billing weight.
- Original price per kg.
- Applied commission per kg.
- Original commission amount.
- Correction adjustment.
- Cancellation adjustment.
- Physical return deduction.
- Net commission.

### Original Commission Example

    Billing Weight: 10 kg

    Price: Rs.200/kg

    Applied Commission: Rs.15/kg

Expected:

    Original Commission: Rs.150

### Commission Rule Compatibility

Use original stored commission snapshots.

For new approved calculations, preserve the existing rules:

    Below Rs.200/kg:
        Rs.5/kg commission.

    Rs.200–400/kg inclusive:
        Rs.15/kg commission.

    Above Rs.400/kg:
        Rs.50/kg commission.

Do not recalculate historical commission
using the current configuration.

---

## 26. Return Commission Reconciliation

The approved design requires
return-related commission deductions
to appear in the commission report.

### Master Roadmap Example

Original Sale:

    Billing Weight: 10 kg

    Original Price: Rs.200/kg

    Original Commission: Rs.15/kg

    Original Commission Amount: Rs.150

Full Physical Return:

    Returned Weight: 10 kg

    Commission Deduction: Rs.150

Expected:

| Component | Amount |
|---|---:|
| Original Commission | Rs.150 |
| Return Deduction | Rs.150 |
| Net Commission | Rs.0 |

### Partial Return Example

Original Commission:

    10 kg × Rs.15 = Rs.150

Returned Quantity:

    4 kg

Commission Deduction:

    4 × Rs.15 = Rs.60

Expected Net Commission:

    Rs.90

### Requirements

- Use actual committed return adjustments.
- Preserve original commission.
- Deduct applicable return commission once.
- Do not deduct it again through another report join.
- Do not subtract commission a second time
  from the buyer's refund.
- Preserve the relationship to the original source line.

If Phase 43J return posting remains gated,
verify the calculation using isolated fixtures.

Do not show hypothetical commission reductions
as actual production results.

---

## 27. Packaging Rent Reports

Where supported by the existing report registry,
display applicable:

- Original package type.
- Package quantity.
- Original rent per package.
- Total packaging rent.
- Existing approved correction adjustments.
- Net packaging rent.

### Example

    Package Quantity: 2

    Rent per Package: Rs.50

Expected:

    Total Packaging Rent: Rs.100

### Return Compatibility

Original Buyer Bill:

    Produce Value: Rs.2,100

    Packaging Rent: Rs.180

Full Produce Return:

    Rs.2,100

Expected:

    Packaging Rent Retained: Rs.180

Do not report the packaging rent
as refunded through an ordinary produce return.

Do not treat packaging rent as commission.

Use the approved accounting classification.

---

## 28. Cash Movement Reports

Reuse the existing cash ledger and report readers.

Display applicable:

### Cash Inflows

- Buyer cash receipts.
- Approved cash income.
- Actual approved cash recovery.
- Other existing authorized cash movements.

### Cash Outflows

- Farmer cash payouts.
- Farmer cash advances.
- Immediate cash refunds.
- Deferred cash refunds.
- Daily cash expenses.
- Other approved cash movements.

### Non-Cash Internal Adjustments

These must not be presented
as additional cash movement:

- Buyer credit application.
- Farmer advance application.
- Internal allocation changes.
- Credit application reversal.
- Advance application reversal.

### Example

    Buyer Cash Receipts: Rs.80,000

    Farmer Cash Payouts: Rs.50,000

    Cash Refunds: Rs.1,000

    Cash Expenses: Rs.500

Expected net cash movement:

    80,000 - 50,000 - 1,000 - 500

    = Rs.28,500

This example excludes other cash movements.

Use actual ledger entries for report totals.

Do not calculate cash movement
from gross sales totals alone.

---

## 29. Bank and Cheque Reports

Reuse existing bank and cheque services.

### Bank Report

Display applicable:

- Bank account reference.
- Transaction date.
- Financial document reference.
- Buyer receipts.
- Farmer payouts.
- Approved bank refunds.
- Approved bank expenses.
- Existing reversals.
- Applicable bank balance information.

Do not mix cash and bank transactions.

### Cheque Report

Display applicable:

- Cheque number.
- Bank.
- Cheque amount.
- Cheque date.
- Handover date.
- Farmer identity.
- Original F reference.
- Current cheque lifecycle state.

### Requirements

- Preserve leading zeros.
- Distinguish preparation from handover.
- Distinguish handover from clearance.
- Distinguish cancelled and reversed cheque states.
- Preserve the actual approved liability reduction timing.
- Do not treat cheque handover as physical cash outflow.

Do not invent a bank reconciliation engine.

---

## 30. Income and Expense Reports

Use existing approved financial classifications.

Display applicable:

- Commission income.
- Packaging-related income where approved.
- Approved resale income.
- Other existing authorized income.
- Daily stall expenses.
- Approved financial loss adjustments.
- Approved returned-stock disposal costs.
- Existing reversals.

### Important Distinction

Gross vegetable sales collected on behalf of farmers
must not automatically be classified
as stall income.

The stall's income classification must follow
the existing approved business accounting model.

Farmer payouts are not automatically
ordinary stall operating expenses.

Use the approved ledger classification.

Do not invent a total-profit formula
by subtracting every outgoing payment
from every buyer sale.

---

## 31. Corrections, Cancellations and Reversal Reports

Reuse Phase 43I financial adjustment contracts.

Display applicable:

- Original document.
- Original document number.
- Correction reference.
- Replacement reference.
- Cancellation reference.
- Reversal reference.
- Original party.
- Corrected party.
- Original financial amount.
- Corrected financial amount.
- Financial difference.
- Reason.
- Staff operator.
- Working date.
- Timestamp.

### Requirements

- Preserve original historical records.
- Distinguish original and replacement values.
- Include only approved financial effects.
- Prevent duplicate adjustment aggregation.
- Preserve actual money movement.
- Preserve source relationships.

Do not represent every historical document
as a currently active financial obligation.

---

## 32. Physical Return Register

Implement or extend reporting for
actual committed Phase 43J returns.

### Required Columns

| Column | Description |
|---|---|
| Return Reference | Stable return transaction |
| Original Bill | Source T number |
| Farmer Bill | Related F number, where applicable |
| Buyer | Original buyer identity |
| Farmer | Original farmer identity |
| Vegetable | Source vegetable |
| Returned kg | Actual committed quantity |
| Original Price | Historical price per kg |
| Return Value | Approved gross return value |
| Debt Reduction | Source bill adjustment |
| Refund | Actual completed refund |
| Credit | Created buyer credit |
| Commission Reduction | Original-rate deduction |
| Reason | Recorded return reason |
| Date | Return working date |

### Requirements

- Preserve original source relationships.
- Distinguish original sale date from return date.
- Exclude uncommitted return previews.
- Exclude blocked return requests.
- Do not count the same return
  through both buyer and farmer views.

If the return source contract is unavailable,
mark the report as restricted or unavailable.

Do not display a misleading complete zero-result report.

---

## 33. Refund and Credit Reports

Integrate the actual Phase 43H,
43J and 43K credit lifecycle.

### Required Information

- Buyer identity.
- Original credit reference.
- Credit source type.
- Original sale or receipt.
- Original physical return.
- Credit amount created.
- Credit amount applied.
- Immediate refunds.
- Deferred refunds.
- Restored credit from approved reversals.
- Current available credit.

### Example

    Return Credit Created: Rs.1,000

    Deferred Refund: Rs.400

    Credit Applied: Rs.600

Expected:

    Remaining Available Credit: Rs.0

### Requirements

- Preserve original credit references.
- Distinguish credit creation from cash refund.
- Distinguish credit application from cash receipt.
- Do not count an immediate refund as deferred refund.
- Do not count the same credit consumption twice.
- Preserve existing approved reversal effects.

---

## 34. Farmer Return and Stall-Loss Reports

Display applicable committed:

- Farmer entitlement adjustments.
- Existing payout amounts.
- Existing applied advances.
- Approved overpayment resolutions.
- Fully paid farmer return adjustments.
- Stall-borne loss references.
- Loss reasons.
- Original sale references.

### Requirements

- Preserve original farmer payouts.
- Do not report fabricated cash recovery.
- Do not invent overpayment accounting.
- Distinguish approved loss from unresolved loss.
- Prevent duplicate loss recognition.

If Decision 04 remains unresolved,
the affected farmer return results
must not appear as approved posted adjustments.

Do not convert an unresolved financial effect
into a confirmed zero amount.

---

## 35. Returned-Stock Reports

Integrate actual committed return-lot records.

### Required Columns

| Column | Description |
|---|---|
| Lot Reference | Stable returned-stock ID |
| Original Return | Original physical return |
| Original Sale | Original source T number |
| Vegetable | Vegetable identity |
| Received kg | Actual physical intake |
| Resold kg | Committed resale quantity |
| Disposed kg | Committed disposal quantity |
| Available kg | Authoritative current stock |
| Intake Date | Original stock intake date |
| Cost Basis | Approved or unresolved |

### Example

    Received: 10 kg

    Resold: 6 kg

    Disposed: 2 kg

Expected:

    Remaining Available: 2 kg

### Requirements

- Use actual committed stock movements.
- Exclude resale drafts.
- Exclude disposal previews.
- Preserve lot ownership.
- Preserve original stock intake.
- Prevent negative stock representation.
- Preserve approved historical stock adjustments.

---

## 36. Returned-Stock Resale Reports

Display applicable:

- Resale T bill number.
- Original return lot.
- Original return reference.
- New buyer.
- Vegetable.
- Resale quantity.
- Resale price.
- Resale financial total.
- Actual allocated buyer payments.
- Remaining buyer outstanding.
- Approved cost of sold quantity.
- Approved applicable expenses.
- Profit/loss status.

### Example

    Resale Quantity: 6 kg

    Resale Price: Rs.150/kg

Expected Resale Value:

    Rs.900

If the buyer has paid Rs.400:

    Actual Settlement: Rs.400

    Outstanding: Rs.500

Do not display Rs.900 as cash received.

### Farmer Entitlement Protection

Stall-owned returned-stock resale
must not create a new farmer entitlement.

The resale report must preserve
that financial classification.

Do not classify the resale value
as new original farmer produce income.

---

## 37. Returned-Stock Disposal Reports

Display applicable:

- Return lot reference.
- Original return.
- Vegetable.
- Disposed quantity.
- Disposal reason.
- Disposal working date.
- Staff operator.
- Remaining stock.
- Approved allocated disposal cost.
- Approved loss treatment.

### Requirements

- Display actual committed disposal movements.
- Do not fabricate sale revenue.
- Do not report disposal as a buyer sale.
- Do not create duplicate loss entries.
- Preserve original returned-stock history.

If the disposal cost is unresolved:

    Cost / Loss: Not Yet Determined

Do not substitute a zero value.

---

## 38. Approved Profit and Loss Reports

Use only approved cost-based financial results.

### Resale Profit/Loss Formula

    Resale Profit / Loss =
        Approved Resale Proceeds
        - Approved Cost of Sold Quantity
        - Applicable Approved Expenses

### Master Roadmap Example

    Resale Proceeds: Rs.900

    Approved Sold Stock Cost: Rs.600

    Applicable Expenses: Rs.50

Expected:

    Profit = Rs.250

### Loss Example

    Resale Proceeds: Rs.500

    Approved Sold Stock Cost: Rs.600

    Applicable Expenses: Rs.50

Expected:

    Loss = Rs.150

### Requirements

- Use the approved proceeds recognition policy.
- Use the cost allocated to the sold quantity.
- Preserve expense source references.
- Distinguish revenue from cash collection.
- Prevent duplicate expense deduction.
- Prevent duplicate original return loss recognition.
- Preserve disposal cost treatment separately.

Do not present this resale formula
as a complete stall-wide income statement.

A full stall-wide profit/loss report
requires an approved broader accounting contract.

---

## 39. Missing Cost Basis and Incomplete Reports

When the required cost basis is unavailable:

    Cost Basis: Not Yet Determined

    Profit / Loss: Not Yet Determined

Do not display:

    Cost: Rs.0

or:

    Profit: Full Resale Value

unless those amounts are supported
by the approved financial contract.

### Report Completeness States

Use an appropriate authoritative distinction:

    AVAILABLE

    NO MATCHING COMMITTED RECORDS

    PARTIAL

    BLOCKED

    NOT SUPPORTED

These are conceptual presentation states.

Reuse existing application status conventions.

### Important

Distinguish:

- A valid report with zero matching records.
- A report whose required data is unavailable.
- A report affected by unresolved accounting.
- A report whose source operation is not activated.

For partial results:

- Identify which report components are incomplete.
- Display supported values separately.
- Do not present an incomplete subtotal
  as a complete overall financial total.
- Disable exports or printing where completeness
  cannot be represented accurately.

---

## 40. Daily Expense Entry — U47

Implement the Daily Expense Entry area
inside Layout Q.

This is a separately authorized financial workflow.

### User Flow

    Dashboard → Income/Expenses

    Enter Expense Details

    Confirm and Save Expense

### Required Fields

- Expense date.
- Description.
- Amount.
- Payment method.
- Staff operator.

Additional fields may be supported
only where approved by the existing expense contract:

- Expense category.
- Bank account.
- Payment reference.
- Supporting document reference.
- Related resale or return lot reference.

Do not invent mandatory expense categories.

### Grey Box Layout

    +-----------------------------------------------------------+
    | DAILY EXPENSE ENTRY                                      |
    +-----------------------------------------------------------+
    | Date:          [ Current Working Date                 ]   |
    | Description:   [ Market cleaning expense             ]   |
    | Amount:        [ Rs.500                              ]   |
    | Payment Method:[ Cash                              v ]   |
    | Operator:      [ Current Authenticated Staff - Locked]   |
    +-----------------------------------------------------------+
    | Financial Impact                                         |
    | Expense Amount: Rs.500                                   |
    | Cash Movement: -Rs.500                                   |
    | Accounting Status: Approved / Blocked                    |
    +-----------------------------------------------------------+
    | Back | Preview | Confirm and Save                        |
    +-----------------------------------------------------------+

The example is synthetic.

The actual financial impact must come
from the approved expense posting service.

---

## 41. Expense Authorization

Viewing income and expense reports
must not automatically permit expense posting.

### Required Behaviour

An authorized report-only user may:

- Open Layout Q.
- View permitted expense reports.
- Inspect authorized expense details.

The same user must not automatically:

- Create a new expense.
- Modify an existing expense.
- Reverse an existing expense.
- Change expense accounting classifications.

### Decision 01

If an additional expense capability is required:

- Obtain explicit approval.
- Use the existing capability conventions.
- Document the role matrix changes.
- Enforce the capability in the local service.
- Add positive and negative authorization tests.

### Decision 07

If expense accounting is unresolved:

- Keep Confirm and Save disabled.
- Return a structured blocked error
  from direct service and IPC requests.
- Preserve independently testable expense entry.
- Do not create financial transactions.

---

## 42. Expense Validation

Validate:

- Staff session.
- Device authorization.
- Active stall.
- Required expense capability.
- Approved expense accounting.
- Valid working date.
- Required description.
- Positive amount.
- Supported monetary precision.
- Supported payment method.
- Approved financial account reference where required.
- Current service readiness.
- Unique logical operation identity.

Reject:

- Empty description.
- Negative amount.
- Unsupported zero amount.
- Invalid numeric amount.
- Unsupported payment method.
- Unauthorized backdated expense.
- Unauthorized financial account.
- Unresolved accounting policy.
- Cross-stall request.

Use the approved financial precision types.

Do not trust renderer-supplied operator identity
or financial impact values.

---

## 43. Cash Expense Posting

### Master Roadmap Example

    Expense Description:
        Market cleaning expense

    Expense Amount:
        Rs.500

    Payment Method:
        Cash

Suppose the existing cash balance is:

    Rs.20,000

After one valid approved expense posting:

    Cash Balance: Rs.19,500

    New Expense Entry: Rs.500

Expected:

- One expense transaction.
- One applicable cash outflow.
- One expense report entry.
- One approved audit record.

### Requirements

- Record the actual expense.
- Record the actual payment method.
- Preserve the expense description.
- Preserve the authenticated operator.
- Preserve the expense date.
- Preserve the financial operation reference.
- Update the relevant reports after commit.

Do not create a buyer bill or farmer bill.

Do not create a fake farmer payout
to represent an operating expense.

---

## 44. Bank Expense Posting

Support bank expenses only where
the existing approved contract allows them.

### Example

    Expense Amount: Rs.1,000

    Payment Method: Bank Transfer

Expected ordinary financial impact:

    Bank Outflow: Rs.1,000

    Physical Cash Outflow: Rs.0

### Requirements

- Validate the approved bank account reference.
- Preserve the actual payment reference.
- Preserve transaction date.
- Record actual authorized financial movement.
- Keep cash and bank classifications separate.

Do not assume a transfer occurred
merely because the operator selected Bank Transfer.

Do not introduce unsupported payment methods.

---

## 45. Expense Preview and Confirmation

Before expense posting, retrieve
the authoritative financial impact preview.

Display:

- Expense date.
- Description.
- Amount.
- Payment method.
- Applicable account.
- Financial movement.
- Relevant accounting classification.
- Existing restrictions.

### Preview Safety

The preview must not:

- Create an expense transaction.
- Reduce cash.
- Reduce bank balance.
- Modify financial reports.
- Consume a financial document number.
- Create a financial outbox event.

### Explicit Confirmation

Example:

    Record Rs.500 cash expense.

    Description: Market cleaning expense.

    Cash Outflow: Rs.500.

Require explicit Confirm and Save.

Do not automatically post an expense
when an amount is entered.

---

## 46. Atomic Expense Posting

Reuse existing approved financial transaction boundaries.

For an applicable atomic expense operation:

1. Validate staff session.
2. Validate device authorization.
3. Validate active stall.
4. Validate expense capability.
5. Validate applicable business decisions.
6. Validate service readiness.
7. Validate expense date.
8. Validate description.
9. Validate amount.
10. Validate payment method.
11. Validate financial account where applicable.
12. Revalidate the approved preview.
13. Create the expense record.
14. Record approved ledger effects.
15. Record the applicable cash or bank movement.
16. Preserve audit information.
17. Persist required outbox events.
18. Persist the operation result.
19. Commit the transaction.

These are conceptual logical responsibilities.

Use the actual existing financial architecture.

### Atomicity Requirements

If expense posting fails before commit:

- No partial expense record remains.
- No incorrect cash movement remains.
- No incorrect bank movement remains.
- No orphan financial adjustment remains.
- No uncommitted financial outbox event remains.

---

## 47. Expense Idempotency

Every expense submission must have
a stable logical operation identity.

### Master Roadmap Test

Submit:

    Cash Expense: Rs.500

Retry the same logical operation.

Expected:

    Expense Count: 1

    Total New Expenses: Rs.500

    Cash Reduction: Rs.500

Incorrect:

    Expense Count: 2

    Total New Expenses: Rs.1,000

    Cash Reduction: Rs.1,000

### Requirements

- Reuse existing operation-ID mechanisms.
- Return the original committed result on valid retry.
- Reject operation-ID reuse with different inputs.
- Protect against duplicate mouse submission.
- Protect against repeated Enter.
- Protect against network retries.
- Protect against local service restart.

Do not rely exclusively on disabled buttons.

---

## 48. Expense Correction and Reversal Boundary

Inspect the existing approved expense reversal contract.

If expense reversal is already supported:

- Preserve its existing authorization.
- Preserve its original financial reference.
- Preserve the original expense.
- Reuse the existing reversal service.

Do not directly overwrite a posted expense.

Do not hard-delete a posted expense.

Do not fabricate recovered cash.

If expense reversal is unsupported:

- Keep the unsupported mutation unavailable.
- Record the financial lifecycle dependency.
- Do not activate a new expense posting feature
  without an approved correction and recovery policy.

Do not redesign the complete Phase 43I
financial reversal architecture.

---

## 49. Expense and Resale Cost Integration

Where approved by Decision 07,
existing expense records may be linked
to returned-stock or resale operations.

### Example

    Resale Value: Rs.900

    Approved Sold Stock Cost: Rs.600

    Approved Transport Expense: Rs.50

Expected Resale Profit:

    Rs.250

### Requirements

- Preserve the original expense ID.
- Preserve the applicable resale or lot relationship.
- Use an approved expense allocation policy.
- Deduct the applicable expense only once.
- Do not create another expense transaction
  merely to include it in the resale report.

If an expense is already included
in the approved stock cost basis,
do not deduct it a second time.

---

## 50. Report Export — U33

Reuse the existing Phase 30 export architecture.

Only expose currently supported output formats.

Do not introduce additional export formats
without verifying the actual implementation
and project requirements.

### Export Requirements

An exported report must preserve:

- Report type.
- Stall identity.
- Applied date range.
- Applied filters.
- Data source.
- Report cutoff.
- Relevant column headings.
- Financial and quantity precision.
- Full filtered result set.
- Report totals.
- Applicable report completeness information.

### Exact Report Scope

If the displayed report contains:

    Buyer: KA

    Period: December 1–4

    Outstanding: Rs.20,000

The export must represent
the same approved report scope.

Do not export all buyers
when the displayed report is filtered to KA.

Do not export only the currently visible page
when the action represents a full filtered report.

---

## 51. Export Snapshot Consistency

Printing and exporting must match
the applied report result.

### Required Behaviour

Use the existing supported mechanism for:

- Stable report snapshot.
- Applied report query reference.
- Data cutoff.
- Result version.
- Equivalent consistent read boundary.

If the underlying report changes
after the operator views it:

- Export the approved existing snapshot where supported.

Or:

- Require refreshing and reviewing the report again.

Do not silently export newer financial totals
under an older displayed cutoff.

Do not claim exact export consistency
if the existing service cannot guarantee it.

---

## 52. Export Authorization and Data Safety

Reuse existing export capabilities,
including data.export where applicable.

Verify actual repository capability definitions.

### Requirements

- Validate the requested report.
- Validate stall scope.
- Validate current export authorization.
- Validate the applied report filters.
- Preserve authorized data scope.
- Prevent cross-stall data disclosure.
- Prevent restricted hidden-column export.
- Protect sensitive financial information.

For spreadsheet-compatible exports,
apply the existing safe handling of user-entered text
to prevent spreadsheet formula injection.

Preserve Sinhala text encoding.

Use the approved file export mechanism.

Do not automatically upload exported reports
to an external service.

---

## 53. Report Printing — U33

Reuse Phase 29 and Phase 43I printing services.

### Required Printed Information

- Stall identity.
- Report name.
- Reporting period.
- Applied filters.
- Report cutoff.
- Relevant report rows.
- Report summary.
- Page numbering where supported.
- Report completeness information where relevant.

### Requirements

- Print the applied authorized report.
- Preserve original financial references.
- Preserve relevant Sinhala labels.
- Preserve financial precision.
- Use the approved paper profile.
- Support safe print-job retry.

Do not create a financial transaction
when printing a report.

Do not allocate a T or F number
for an ordinary report print.

If report printing fails,
retry only the appropriate print operation.

---

## 54. Dashboard Report Shortcuts

Integrate the existing Dashboard shortcuts
with Layout Q.

### Conceptual Shortcut Mapping

| Dashboard Shortcut | Selected Report |
|---|---|
| Daily Sales | Daily sales |
| Vegetable Activity | Vegetable report |
| Buyer Outstanding | Buyer debt |
| Farmer Outstanding | Farmer payable |
| Commission | Commission report |
| Income/Expenses | Income and expense report |
| Cash/Bank/Cheque | Applicable payment method report |
| Returns | Return register |
| Returned Stock | Returned-stock report |

Use the actual approved Dashboard controls.

Do not unnecessarily redesign the six primary cards.

Do not introduce a large duplicate reporting Dashboard.

Each shortcut must preserve:

- Selected report type.
- Relevant party context where applicable.
- Default approved working date.
- Current staff authorization.

Restricted report shortcuts must not expose
unauthorized financial information.

---

## 55. Dashboard Buyer Reconciliation

The Dashboard and reports must use compatible
authoritative financial definitions.

### Example

    Buyer Bill: T-444444

    Original Total: Rs.100,000

    Settled: Rs.80,000

    Outstanding: Rs.20,000

Dashboard:

    Received Card: Rs.80,000

    Remaining Card: Rs.20,000

Both cards reference the same stable bill ID.

### Report Requirements

The buyer outstanding report must show:

    Outstanding: Rs.20,000

The settlement report must correctly identify:

    Allocated Settlement: Rs.80,000

### Important

If the settlement includes buyer credit:

- Do not classify the entire settled amount
  as new cash received.
- Distinguish cash receipts from allocations.

Do not sum two Dashboard representations
as two independent bills.

---

## 56. Dashboard Farmer Reconciliation

### Example

    Farmer Bill: F-111111

    Original Entitlement: Rs.200,000

    Settled: Rs.50,000

    Remaining Payable: Rs.150,000

Dashboard:

    Paid Card: Rs.50,000

    Remaining Card: Rs.150,000

Expected farmer outstanding report:

    Rs.150,000

### Requirements

- Preserve the same original F bill ID.
- Distinguish applied advances from new payouts.
- Distinguish cheque settlement from physical cash.
- Preserve unallocated advances separately.
- Preserve eligible unissued farmer entitlements.
- Prevent duplicate farmer liability recognition.

---

## 57. Dashboard and Report Cutoff Reconciliation

Dashboard current amounts may differ
from a historical report.

This does not automatically indicate
a financial defect.

### Example

Historical Report Cutoff:

    10:00

Buyer Outstanding:

    Rs.20,000

New Receipt at 10:15:

    Rs.5,000

Current Dashboard Outstanding:

    Rs.15,000

Both results may be correct
for their respective financial cutoffs.

### Requirements

When reconciling:

- Compare the same stall.
- Compare the same party scope.
- Compare the same financial definitions.
- Compare the same transaction cutoff.
- Compare the same active obligation rules.
- Compare equivalent return and reversal treatment.

Do not change authoritative financial records
merely to force mismatched report scopes to agree.

Do not expose a new financial repair command
through Dashboard reconciliation.

---

## 58. Local and Cloud Reconciliation

Desktop reports must reflect authoritative local data.

Cloud reporting may lag behind local operations.

### Example

Local Buyer Outstanding:

    Rs.20,000

Cloud Buyer Outstanding:

    Rs.25,000

Pending Local Receipt:

    Rs.5,000

The difference may be explained
by an unacknowledged local transaction.

### Requirements

- Preserve local data freshness information.
- Preserve cloud acknowledgement information.
- Compare equivalent financial event boundaries.
- Identify pending synchronization events.
- Identify missing or incompatible cloud projections.
- Do not overwrite local totals with stale cloud totals.
- Do not report an unexplained difference as verified.

Compare local reports with acknowledged cloud data
at the same cutoff.

If the current architecture cannot reconstruct
an equivalent acknowledged local snapshot,
record the reconciliation limitation.

Do not fabricate exact parity.

---

## 59. Offline Reporting Behaviour

Preserve the existing offline-first architecture.

### Internet Unavailable

When the authoritative local host remains available
and authorization permits:

- Existing approved reports remain available.
- Buyer statements remain available.
- Farmer statements remain available.
- Local report printing remains available.
- Local report export remains available.
- Approved daily expense posting may remain available.

Cloud synchronization remains separate.

Do not require internet connectivity
for an existing locally supported report.

### LAN Host Unavailable

- Display the actual host connection error.
- Disable new authoritative report queries.
- Disable expense posting.
- Preserve current filter selections.
- Mark any displayed cached results as stale.
- Preserve the original result cutoff.

Do not display cached results
as verified current financial balances.

---

## 60. Recovery and Maintenance Restrictions

Reuse existing service readiness restrictions,
including the actual recovery maintenance contract.

Financial expense posting must remain blocked when:

- Financial database writes are unsafe.
- Recovery maintenance prohibits writes.
- Staff authorization is invalid.
- Device authorization is invalid.
- Financial readiness is insufficient.

Read-only report availability must follow
the existing approved recovery policy.

Do not assume that every maintenance state
permits financial reads.

Display the actual restriction reason.

Do not bypass recovery safeguards.

---

## 61. Unknown Expense Outcomes

A request timeout does not prove
that expense posting failed.

### Requirements

- Preserve the original expense operation ID.
- Preserve original input.
- Resolve the authoritative operation result.
- Retrieve the original committed expense if available.
- Prevent another independent expense submission.

If expense posting succeeded
but the report refresh failed:

- Preserve the original expense.
- Retry only the report refresh.

If synchronization failed:

- Retry synchronization only.

If printing failed:

- Retry printing only.

Do not record another Rs.500 expense
to recover a failed UI response.

---

## 62. Keyboard and Popup Behaviour

Preserve existing Phase 43B contracts.

### Layout Q Behaviour

- Report selector is keyboard-accessible.
- Date filters are keyboard-accessible.
- Apply is keyboard-accessible.
- Report rows support keyboard navigation.
- Enter opens the selected detail where appropriate.
- Tab and Shift+Tab preserve accessible focus.
- Esc closes the deepest active UI layer.
- Closing restores Dashboard focus.

### Expense Entry Behaviour

- Enter moves through supported input fields.
- Enter may move to financial preview.
- Posting requires explicit confirmation.
- Repeated Enter cannot duplicate expenses.
- Unsaved expense input is protected.

### Existing Shortcut Protection

Do not modify existing Cashier shortcuts.

Preserve existing Billing Staff F4–F10 mappings.

Do not globally redefine Ctrl-based shortcuts.

---

## 63. Maximum Three-Stage User Flows

### U31 — Documents and Statements

    Step 01:
    History / Party Details

    Step 02:
    Select Statement and Review

### U32 — View Report

    Step 01:
    Dashboard Report Shortcut

    Step 02:
    Select Filters and Apply

### U33 — Export or Print Report

    Step 01:
    Dashboard → Reports

    Step 02:
    Select Report, Filters and Cutoff

    Step 03:
    Export or Print

### U47 — Daily Expense

    Step 01:
    Dashboard → Income/Expenses

    Step 02:
    Enter Date, Description, Amount and Method

    Step 03:
    Confirm and Save

All ordinary workflows must remain within
a maximum of three navigation stages.

Field inputs within one popup
do not count as separate navigation stages.

Do not bypass authorization or financial validation
to satisfy the three-stage requirement.

---

## 64. Database and Migration Safety

Prefer existing report and financial storage.

Ordinary read-only report integration
should not require new financial tables.

Potential compatibility requirements include:

- Missing expense record storage.
- Expense financial references.
- Expense operation identity.
- Approved expense classification.
- Expense audit metadata.
- Return reporting indexes.
- Stock reporting indexes.
- Existing report query indexes.

These are conceptual requirements.

Introduce migrations only where
actual repository inspection demonstrates a need.

### Migration Requirements

- Use the next available migration version.
- Prefer additive changes.
- Preserve existing financial records.
- Preserve existing opening balances.
- Preserve buyer and farmer identities.
- Preserve existing allocation relationships.
- Preserve existing expense records.
- Preserve original financial snapshots.
- Preserve return and stock records.
- Preserve official document counters.
- Preserve pending outbox events.
- Preserve backup and recovery compatibility.

Do not create materialized financial totals
without a verified consistency strategy.

Do not introduce destructive migrations.

---

## 65. Local Service and IPC Contracts

Reuse existing report and financial service contracts.

### Conceptual Operations

| Operation | Responsibility |
|---|---|
| List authorized reports | Retrieve permitted report registry |
| Run report | Retrieve authoritative filtered results |
| Read report detail | Retrieve authorized supporting rows |
| Read statement | Retrieve authoritative account statement |
| Export report | Export the applied report scope |
| Print report | Print the applied report |
| Preview expense | Validate proposed expense |
| Commit expense | Execute approved expense posting |
| Resolve operation | Retrieve original expense result |
| Read reconciliation | Retrieve approved comparison information |

Use actual repository naming conventions.

Do not introduce duplicate APIs
when existing handlers already support the operation.

### Conceptual Report Request

    {
      reportId,
      filters,
      sort,
      pageReference,
      requestedCutoff
    }

### Conceptual Report Result

    {
      reportId,
      appliedFilters,
      source,
      cutoff,
      generatedAt,
      completenessStatus,
      rows,
      summary,
      totalCount,
      pageReference,
      reportSnapshotReference
    }

### Conceptual Expense Request

    {
      workingDate,
      description,
      amount,
      paymentMethod,
      approvedAccountReference,
      approvedPreviewReference,
      operationId
    }

These are illustrative contracts.

Do not force incompatible request shapes
onto existing services.

Staff and stall identity must be resolved
from the authorized service context.

---

## 66. Synchronization Compatibility

Reuse the existing local outbox
and cloud ingestion pipeline.

### Expense Synchronization

Where approved expense posting is introduced,
preserve applicable:

- Expense ID.
- Financial operation ID.
- Stall identity.
- Expense date.
- Expense description.
- Expense amount.
- Payment method.
- Financial account reference.
- Ledger relationships.
- Audit information.

### Reporting Compatibility

Ensure compatible readers for:

- Original sales.
- Farmer entitlements.
- Payments and allocations.
- Corrections and reversals.
- Committed returns.
- Approved refunds.
- Committed resale.
- Committed disposal.
- Approved expenses.

Do not introduce unsupported financial events
to production before compatible ingestion is ready.

Report queries must not create financial synchronization events.

---

## 67. Backup and Recovery Compatibility

Verify that existing backups preserve
the records required for report reproducibility.

Include applicable:

- Original buyer bills.
- Original farmer bills.
- Source entitlements.
- Opening balances.
- Financial allocations.
- Payments.
- Credits.
- Advances.
- Cheque records.
- Corrections.
- Reversals.
- Returns.
- Refunds.
- Returned-stock movements.
- Resale records.
- Disposal records.
- Approved cost information.
- Approved expenses.
- Operation identities.
- Audit records.

### Restore Verification

After restoring an isolated backup:

- Existing statements reconcile.
- Original source references remain valid.
- Outstanding balances remain correct.
- Financial movement totals remain correct.
- Approved expenses remain available.
- Returned-stock balances remain correct.
- Supported historical reports remain reproducible.

Do not perform destructive recovery testing
against production financial data.

---

## 68. Cashier and Legacy Compatibility

Preserve all existing Cashier functionality.

Verify:

- Existing Cashier Dashboard.
- Existing Cashier navigation.
- Existing Cashier report access.
- Existing Cashier report permissions.
- Existing Cashier report filters.
- Existing Cashier export functionality.
- Existing Cashier print functionality.
- Existing Cashier keyboard shortcuts.
- Existing financial report calculations.

### Shared Service Requirements

- Preserve valid existing report requests.
- Preserve existing report IDs where compatible.
- Preserve existing report meanings.
- Preserve existing authorization checks.
- Preserve existing financial calculation contracts.

Do not force Cashier to use Layout Q.

Do not remove existing report functionality
from legacy screens.

### Feature Flag OFF

When the Billing Staff workspace is disabled:

- Existing approved screens remain available.
- Existing financial records remain intact.
- Existing reports remain accessible.
- Existing Cashier behaviour remains unchanged.

---

## 69. Performance and Large Report Handling

Use the established original Phase 43
performance and capacity requirements.

Reports must not unnecessarily interfere
with active billing operations.

### Requirements

- Use bounded report queries.
- Use appropriate pagination.
- Use authoritative summary aggregation.
- Avoid loading entire financial history
  into the Desktop renderer.
- Avoid uncontrolled report refresh requests.
- Avoid N+1 source document queries.
- Avoid unnecessarily long database transactions.
- Preserve existing SQLite concurrency architecture.
- Preserve responsiveness during report generation.
- Use existing query cancellation mechanisms where available.

### Export Performance

Large exports must use the existing supported
bounded or streamed export mechanism.

Do not block ongoing billing
through unnecessary export processing.

Measure actual performance against
the existing Phase 43 baseline.

Do not invent new performance acceptance thresholds.

---

## 70. Common UI States

| State | Expected Behaviour |
|---|---|
| Loading Registry | Retrieve authorized report types |
| No Authorized Reports | Explain permission restriction |
| Filters Ready | Allow report selection |
| Loading Report | Display loading state |
| Report Ready | Display authoritative results |
| No Matching Records | Display valid empty result |
| Stale Filters | Require Apply |
| Stale Data | Display actual result cutoff |
| Partial Report | Identify incomplete components |
| Blocked Report | Display actual dependency |
| Cost Basis Unresolved | Display undetermined profit/loss |
| Exporting | Preserve applied report scope |
| Export Failed | Display actual failure |
| Print Pending | Display existing print status |
| Print Failed | Offer safe retry |
| Expense Ready | Display authorized expense fields |
| Expense Invalid | Explain input validation |
| Expense Preview | Display proposed financial impact |
| Expense Blocked | Display applicable decision restriction |
| Expense Posting | Prevent duplicate submission |
| Expense Committed | Display actual committed result |
| Forbidden | Explain authorization restriction |
| Host Unavailable | Prevent unsafe actions |
| Maintenance | Display service readiness restriction |
| Unknown Outcome | Resolve original expense operation |
| Sync Pending | Preserve authoritative local result |

Do not represent a failed query
as a valid empty report.

Do not represent unavailable financial amounts
as confirmed zero values.

---

## 71. Audit Requirements

### Report Operations

Preserve applicable existing audit information for:

- Staff identity.
- Stall identity.
- Report type.
- Applied filter scope.
- Report cutoff.
- Export operation.
- Print operation.
- Timestamp.

Use existing audit conventions.

Do not introduce unnecessary financial audit noise
for ordinary read-only report navigation.

### Expense Operations

Preserve:

- Expense ID.
- Financial operation ID.
- Stall ID.
- Staff identity.
- Device identity.
- Working date.
- Description.
- Amount.
- Payment method.
- Approved account reference.
- Financial ledger references.
- Existing financial document reference.
- Transaction timestamp.
- Approved classification.

Display timestamps according to the approved format:

    YYYY-MM-DD HH:mm:ss

Do not fabricate expense evidence
or actual money movement.

---

## 72. Financial Reporting Safety Invariants

Phase 43L must guarantee:

1. Reports use authoritative financial records.
2. Report viewing creates no business financial transaction.
3. Drafts are excluded from posted sales totals.
4. Original and replacement obligations are not duplicated.
5. Farmer entitlements are not counted twice.
6. Available credit is distinct from applied credit.
7. Unallocated advances remain separate.
8. Credit application creates no new cash receipt.
9. Advance application creates no new cash payout.
10. Cheque handover is not physical cash outflow.
11. Historical commission snapshots remain preserved.
12. Return commission deductions are counted once.
13. Nonrefundable packaging rent remains preserved.
14. Preview-only returns do not enter production totals.
15. Blocked financial operations do not enter posted reports.
16. Resale drafts do not enter committed resale totals.
17. Returned-stock quantities reflect committed movements.
18. Missing cost basis remains unresolved.
19. Profit and loss are not fabricated.
20. Approved expenses are deducted once.
21. Original return losses are not duplicated.
22. Running balances remain correct across pages.
23. Historical as-of balances remain correct.
24. Applied report filters remain identifiable.
25. Stale results are clearly identified.
26. Export matches its approved report scope.
27. Printing matches its approved report scope.
28. Report viewing does not grant expense permission.
29. Duplicate expense posting is prevented.
30. Blocked expense posting creates no financial effect.
31. Failed expense transactions leave no partial effects.
32. Unknown expense outcomes resolve safely.
33. Local and cloud reports use comparable cutoffs.
34. Tenant isolation remains effective.
35. Existing Cashier functionality remains protected.

Use these invariants in automated regression tests.

---

## 73. User Flow Mapping

| ID | Functionality | Layout | Phase 43L Status |
|---|---|---|---|
| U31 | Statements and document history | H/Q | Complete reporting integration |
| U32 | View report | Q | Implement and verify |
| U33 | Export and print report | Q | Implement and verify |
| U47 | Daily expense entry | Q | Implement with applicable commit gate |
| U01 | Dashboard search and status | D | Reconciliation regression |
| U21 | Financial document reprint | H | Preserve existing functionality |
| U34 | Print settings | S | Preserve existing functionality |

### Return-Related Dependencies

| ID | Functionality | Reporting Integration |
|---|---|---|
| U23 | Buyer unpaid/partial return | Return and debt reports |
| U24 | Buyer paid return | Refund and credit reports |
| U25 | Farmer pre-issuance return | Entitlement reports |
| U26 | Farmer partial return | Farmer adjustment reports |
| U27 | Fully paid farmer return | Approved stall-loss reports |
| U28 | Deferred refund | Refund and credit reports |
| U29 | Resale | Resale and approved cost reports |
| U30 | Disposal | Stock and approved loss reports |

Do not mark dependent financial flows as complete
merely because their reporting interfaces exist.

---

## 74. Required Development Order

### Step 01 — Inspect Dependencies

- Inspect actual Phases 43F–43K.
- Inspect financial decision gates.
- Inspect existing report registry.
- Inspect report capabilities.
- Inspect existing expense support.
- Record available and blocked dependencies.

### Step 02 — Implement Layout Q

- Reuse existing popup shell.
- Implement report selector.
- Implement authorized report registry integration.
- Implement report filters.
- Implement Apply and Reset.
- Implement stale-result behaviour.
- Implement report cutoff presentation.

### Step 03 — Integrate Existing Reports

- Daily sales.
- Vegetable quantities.
- Buyer activity.
- Farmer activity.
- Outstanding balances.
- Commission.
- Payment methods.
- Income and expenses.
- Corrections and reversals.

### Step 04 — Integrate Statements

- Buyer statement.
- Farmer statement.
- Opening balances.
- Running balances.
- Closing balances.
- Pagination.
- Historical as-of balances.
- Linked document navigation.

### Step 05 — Integrate Return-Related Reports

- Physical return register.
- Refund and credit reports.
- Farmer adjustments.
- Commission reductions.
- Returned-stock reports.
- Resale reports.
- Disposal reports.

Keep unavailable source operations clearly identified.

### Step 06 — Implement Approved Cost Reporting

- Cost-basis status.
- Sold stock cost.
- Disposal cost.
- Approved applicable expenses.
- Approved resale profit/loss.
- Incomplete result handling.

Do not invent accounting rules.

### Step 07 — Implement Print and Export

- Existing report export.
- Existing report printing.
- Applied filter consistency.
- Cutoff consistency.
- Authorization.
- Full filtered result handling.

### Step 08 — Implement Expense Entry

- Expense fields.
- Expense validation.
- Authoritative preview.
- Required financial contracts.
- Necessary migration where approved.
- Expense service integration.
- IPC integration.
- Decision gates.
- Idempotency.

### Step 09 — Integrate Dashboard

- Report shortcuts.
- Buyer report reconciliation.
- Farmer report reconciliation.
- Cash and expense updates.
- Return-related report context.

### Step 10 — Verify Financial Safety

- Report read-only behaviour.
- Expense authorization.
- Expense posting gates.
- Duplicate expense protection.
- Transaction rollback.
- Unknown outcomes.
- Tenant isolation.

### Step 11 — Verify Compatibility

- Existing Cashier reports.
- Existing financial statements.
- Existing synchronization.
- Existing backup and recovery.
- Existing performance baseline.

### Step 12 — Complete QA

- Execute Phase 43L tests.
- Execute affected regression tests.
- Update the traceability matrix.
- Document remaining decisions.
- Establish Phase 43M readiness.

---

## 75. Mandatory Master Roadmap Verification

Preserve the original master roadmap acceptance scenarios.

Map the following expanded test IDs
into the existing test tracker.

Do not overwrite or renumber existing test IDs.

### L01 — Reports Workspace

Open Reports from the Dashboard.

Expected:

- Layout Q opens.
- Dashboard remains visible.
- Authorized report types are displayed.
- Selected report shortcut opens the correct report.
- Filters and cutoff are visible.
- Detail opens inside the same popup.

### L02 — Daily Cash Expense

Use an approved synthetic expense fixture:

    Expense: Rs.500

    Method: Cash

Post one authorized expense.

Retry using the same operation identity.

Expected:

    New Expense Entries: 1

    Cash Reduction: Rs.500

    Total New Expense Amount: Rs.500

If Decision 01 or Decision 07 remains unresolved,
verify the commit gate and record successful
financial posting acceptance as BLOCKED.

### L03 — Report-Only Authorization

Sign in using a role with report viewing permission
but without expense posting permission.

Expected:

- Authorized reports remain available.
- Expense posting remains unavailable.
- Direct service requests are rejected.
- No financial record is created.

### L04 — Return Commission Reconciliation

Fixture:

    Original Commission: Rs.150

    Valid Return Deduction: Rs.150

Expected:

    Net Commission: Rs.0

Verify the deduction occurs exactly once.

If return posting remains blocked,
use an isolated approved test fixture.

Do not mark actual return-to-report
end-to-end acceptance as PASS.

### L05 — Export and Print Consistency

Apply:

    Buyer: KA

    Date Range: Selected Test Period

    Outstanding: Rs.20,000

Export the applied report.

Print the applied report where hardware is available.

Expected:

- Same authorized report scope.
- Same applied filters.
- Same data cutoff.
- Same financial totals.
- Complete filtered data according to the output contract.

### L06 — Statement and Outstanding Reconciliation

Verify:

- Opening balance.
- Ordered movements.
- Running balances across pages.
- Closing balance.
- As-of outstanding before reversal.
- As-of outstanding after reversal.

Expected:

    Opening Balance + Signed Financial Movements
        = Closing Balance

Use the existing authoritative statement sign conventions.

### L07 — Local and Cloud Reconciliation

Compare local and acknowledged cloud reports
at an equivalent financial cutoff.

Expected:

- Equivalent approved financial totals.
- Pending synchronization differences identified.
- Missing financial dependencies reported.
- No false parity claim.

### L08 — Cashier Report Regression

Disable the Billing Staff workspace feature flag.

Sign in using the existing Cashier role.

Verify:

- Existing report navigation.
- Existing report permissions.
- Existing report totals.
- Existing export behaviour.
- Existing print behaviour.

Expected:

    Existing Cashier report functionality remains unchanged.

---

## 76. Expanded Phase 43L Test Cases

Use a dedicated development or QA stall.

Use synthetic financial records.

Do not introduce production-accessible fake data
to test financial reports.

| ID | Test | Expected Result |
|---|---|---|
| L09 | Report registry filtering | Only permitted supported reports are available |
| L10 | Dashboard shortcut | Correct report is preselected |
| L11 | Date-range filtering | Correct authorized reporting period |
| L12 | Buyer filter | Only the selected buyer's records |
| L13 | Farmer filter | Only the selected farmer's records |
| L14 | Vegetable filter | Correct vegetable identity scope |
| L15 | Invalid date range | Validation error; no misleading report |
| L16 | Filter change after Apply | Old results clearly marked stale |
| L17 | Reset filters | Defaults restored safely |
| L18 | Delayed query response | Older response cannot replace newer results |
| L19 | Report detail navigation | Correct source IDs and preserved filters |
| L20 | Large paginated report | Correct full totals and bounded queries |
| L21 | Daily sales count | Drafts excluded from posted sales |
| L22 | Replacement bill counting | No duplicate active sales |
| L23 | Vegetable quantities | Original billing weight and bags preserved |
| L24 | Buyer partial settlement | Correct original bill and remaining amount |
| L25 | Farmer partial settlement | Correct original F bill and payable |
| L26 | Farmer entitlement issuance | No duplicate liability |
| L27 | Opening balance | Correct authoritative opening amount |
| L28 | Paginated running balance | Running balance remains correct across pages |
| L29 | Historical outstanding | Correct as-of financial position |
| L30 | Buyer credit application | No additional cash income |
| L31 | Farmer advance application | No additional cash outflow |
| L32 | Unallocated advance | Separate from bill-specific settlement |
| L33 | Cheque report | Leading zeros and lifecycle preserved |
| L34 | Historical commission | Original commission snapshot used |
| L35 | Partial return commission | Correct proportional deduction |
| L36 | Full return commission | Original commission minus return equals zero |
| L37 | Packaging rent return | Rent remains nonrefundable |
| L38 | Correction report | Original and replacement references preserved |
| L39 | Reversal report | Original payment and reversal remain linked |
| L40 | Physical return register | Only committed source-linked returns |
| L41 | Blocked return exclusion | No hypothetical financial adjustment in totals |
| L42 | Immediate refund report | Actual completed refund represented once |
| L43 | Deferred refund report | Correct linked credit consumption |
| L44 | Available credit report | No duplicate applications or refunds |
| L45 | Farmer loss report | Approved loss only; original payout preserved |
| L46 | Returned-stock report | Received minus sold and disposed reconciles |
| L47 | Resale report | Revenue and payment settlement distinguished |
| L48 | Disposal report | No fabricated sales revenue |
| L49 | Missing cost basis | Profit/loss displayed as undetermined |
| L50 | Approved resale profit | Rs.900 - Rs.600 - Rs.50 = Rs.250 |
| L51 | Duplicate expense deduction | Same expense deducted once |
| L52 | Duplicate loss prevention | Original return loss not duplicated |
| L53 | Report completeness | Missing contracts clearly identified |
| L54 | Valid empty report | True empty result distinguished from unavailable |
| L55 | Cash expense | One approved cash outflow |
| L56 | Bank expense | Approved bank outflow; no cash outflow |
| L57 | Invalid expense amount | Rejected without durable effects |
| L58 | Missing expense description | Rejected |
| L59 | Unsupported payment method | Rejected |
| L60 | Expense preview | No financial mutation |
| L61 | Duplicate expense | One transaction and one financial movement |
| L62 | Blocked expense commit | Structured error; no financial records |
| L63 | Expense rollback | No partial ledger or cash effects |
| L64 | Unknown expense outcome | Resolve original operation |
| L65 | Expense refresh failure | Retry report refresh, not expense posting |
| L66 | Export permission denial | Unauthorized export rejected |
| L67 | Filtered export | Exact applied report scope |
| L68 | Large export | All filtered rows according to contract |
| L69 | Stale export attempt | Blocked or explicitly approved prior snapshot |
| L70 | Export data change | No silent cutoff or total mismatch |
| L71 | Sinhala export | Correct text encoding |
| L72 | Spreadsheet text safety | User text cannot become unsafe formulas |
| L73 | Report printing | Correct filtered rows and totals |
| L74 | Printer failure | Retry print only |
| L75 | Cross-stall report request | Rejected |
| L76 | Cross-stall expense request | Rejected |
| L77 | Dashboard buyer reconciliation | Same-scope balances match |
| L78 | Dashboard farmer reconciliation | Same-scope balances match |
| L79 | Different cutoff comparison | Difference explained, not falsely repaired |
| L80 | Internet offline | Authorized local reports remain available |
| L81 | LAN host failure | Stale results identified; writes blocked |
| L82 | Recovery restriction | Existing readiness contract enforced |
| L83 | Cloud parity | Equivalent acknowledged data reconciles |
| L84 | Backup and restore | Supported reports remain reproducible |
| L85 | Feature flag OFF | Existing approved screens remain available |
| L86 | Cashier regression | Existing report behaviour unchanged |
| L87 | Report read-only safety | No business financial mutation |
| L88 | Keyboard confirmation | No duplicate expense posting |
| L89 | Report performance | Existing workload baseline remains satisfied |
| L90 | Concurrent billing and reporting | Billing correctness remains protected |

For each test record:

    PASS
    FAIL
    BLOCKED
    NOT RUN

Gate-rejection verification must remain separate
from successful financial posting verification.

---

## 77. Required Regression Testing

Discover and execute actual repository test commands.

Run applicable:

- Lint.
- Type checking.
- Unit tests.
- Integration tests.
- Desktop build.
- Local service build.
- Shared report contract tests.
- Report registry tests.
- Report filter tests.
- Financial report tests.
- Statement tests.
- Opening balance tests.
- Outstanding balance tests.
- Buyer finalization tests.
- Farmer entitlement tests.
- Payment allocation tests.
- Credit and advance tests.
- Cheque lifecycle tests.
- Commission tests.
- Packaging tests.
- Correction and reversal tests.
- Return reporting tests.
- Refund reporting tests.
- Resale and disposal reporting tests.
- Approved cost calculation tests.
- Expense tests.
- Financial precision tests.
- Expense idempotency tests.
- Transaction rollback tests.
- Authorization tests.
- Tenant isolation tests.
- Export tests.
- Printing tests.
- Synchronization tests.
- Database migration tests.
- Backup and recovery tests.
- Cashier regression tests.
- Applicable Phase 41–43 performance tests.

Do not modify existing expected financial results
merely to hide regressions.

Record pre-existing failures separately.

---

## 78. Simple Developer Smoke Test

This smoke test establishes minimum development
readiness before Phase 43M.

It does not replace full financial acceptance.

### Setup

1. Start the existing local stall service.
2. Apply required migrations using existing commands.
3. Enable the Billing Staff workspace:

       $env:POLIVO_BILLING_STAFF_WORKSPACE = "1"

4. Start or restart Desktop.
5. Sign in using the intended local staff role.
6. Verify existing report permissions.
7. Verify applicable business decision status.

Do not grant missing financial permissions
merely to complete the smoke test.

Use a dedicated development or QA stall.

### Smoke 01 — Reports Popup

Open:

    Dashboard → Reports

Verify:

- Layout Q opens.
- Dashboard remains visible.
- Authorized report types appear.
- Apply and Reset work.

### Smoke 02 — Buyer Statement

Prepare or select an authorized synthetic buyer fixture:

    Buyer Bill: Rs.100,000

    Settled: Rs.80,000

Expected:

    Outstanding: Rs.20,000

Verify:

- Original T number.
- Running balance.
- Statement cutoff.
- Dashboard reconciliation.

If the new settlement path is gated,
use an existing approved settlement fixture.

### Smoke 03 — Farmer Statement

Prepare or select an authorized farmer fixture:

    Farmer Entitlement: Rs.200,000

    Settled: Rs.50,000

Expected:

    Remaining Payable: Rs.150,000

Verify:

- Original F number.
- Original source relationships.
- No duplicate entitlement.
- Dashboard reconciliation.

### Smoke 04 — Stale Filters

1. Select a date range.
2. Press Apply.
3. Change the date range without applying it.

Expected:

    Stale — Apply Changes

Verify the previous result is not mislabeled
as a result for the new date range.

### Smoke 05 — Export

Apply a report filtered to one buyer.

Export using the existing approved format.

Verify:

- Correct buyer.
- Correct date range.
- Correct cutoff.
- Correct financial totals.

If the staff user lacks export permission,
verify safe rejection.

### Smoke 06 — Commission Report

Use an approved source fixture:

    Original Commission: Rs.150

If a valid full return is committed:

    Return Deduction: Rs.150

    Net Commission: Rs.0

If Phase 43J remains commit-gated:

- Verify the original commission report.
- Verify isolated return calculation fixtures.
- Verify incomplete report presentation.
- Record actual return-report integration as BLOCKED.

### Smoke 07 — Daily Expense

Use one of the following tracks.

#### Track A — Expense Accounting or Permission Unresolved

Enter:

    Description: Test cleaning expense

    Amount: Rs.500

    Method: Cash

Verify:

- Input validation works.
- Proposed impact is displayed appropriately.
- Confirm and Save remains blocked.
- Direct commit requests are rejected.
- Cash balance remains unchanged.
- Expense count remains unchanged.

#### Track B — Applicable Decisions Approved

Record:

    Cash Expense: Rs.500

Expected:

    Expense Report Increase: Rs.500

    Cash Reduction: Rs.500

Retry the same logical operation.

Expected:

    One expense entry only.

    Total Cash Reduction: Rs.500.

### Smoke 08 — Return and Resale Reports

Inspect the supported Phase 43J–43K reports.

If underlying operations remain gated:

- Verify appropriate blocked or unavailable states.
- Verify no hypothetical results appear.
- Verify profit/loss remains undetermined where required.

If actual approved committed records exist:

- Reconcile return quantities.
- Reconcile buyer credits.
- Reconcile refunds.
- Reconcile stock balances.
- Reconcile resale.
- Reconcile disposal.
- Reconcile approved cost-based results.

### Smoke 09 — Cashier Regression

Disable the Billing Staff workspace.

Verify existing Cashier report functionality.

### Smoke Completion

Record actual results.

Return the feature flag to OFF
when the new workspace is not being tested.

Do not mark full LAN, printer, cloud,
backup or performance acceptance as PASS
unless the corresponding tests were executed.

---

## 79. Full Manual QA Checklist

### Reports Workspace

- [ ] Layout Q opens.
- [ ] Dashboard remains visible.
- [ ] Only one primary popup is active.
- [ ] Report registry respects permissions.
- [ ] Dashboard shortcuts preselect correct reports.
- [ ] Report selector works.
- [ ] Date filters work.
- [ ] Buyer filters work.
- [ ] Farmer filters work.
- [ ] Vegetable filters work.
- [ ] Apply works.
- [ ] Reset works.
- [ ] Stale results are clearly identified.
- [ ] Report cutoff is visible.
- [ ] Summary and detail navigation works.

### Existing Financial Reports

- [ ] Daily sales are correct.
- [ ] Posted bill counts are correct.
- [ ] Drafts remain excluded.
- [ ] Vegetable quantities are correct.
- [ ] Buyer balances are correct.
- [ ] Farmer balances are correct.
- [ ] Commission totals are correct.
- [ ] Packaging rent is correct.
- [ ] Cash movements are correct.
- [ ] Bank movements are correct.
- [ ] Cheque states are correct.
- [ ] Credit and advance classifications are correct.

### Statements

- [ ] Buyer statements work.
- [ ] Farmer statements work.
- [ ] Opening balances are correct.
- [ ] Running balances are correct.
- [ ] Closing balances are correct.
- [ ] Pagination preserves balances.
- [ ] Historical as-of balances are correct.
- [ ] Original financial references are accessible.

### Return-Related Reports

- [ ] Committed returns are identifiable.
- [ ] Preview-only returns are excluded.
- [ ] Refunds are classified correctly.
- [ ] Available credits are correct.
- [ ] Commission deductions are counted once.
- [ ] Farmer return effects are accurate.
- [ ] Returned-stock balances reconcile.
- [ ] Resale is separately identified.
- [ ] Disposal is separately identified.
- [ ] Approved costs are represented correctly.
- [ ] Missing costs remain unresolved.
- [ ] Incomplete report states are accurate.

### Expense Entry

- [ ] Authorized expense entry is available.
- [ ] Required fields are validated.
- [ ] Operator identity is authoritative.
- [ ] Payment method is validated.
- [ ] Preview is non-posting.
- [ ] Report-only users cannot post expenses.
- [ ] Unapproved expense posting is blocked.
- [ ] Approved cash expense posts once.
- [ ] Approved bank expense is classified correctly.
- [ ] Duplicate expense posting is prevented.
- [ ] Unknown outcomes resolve safely.
- [ ] Expense report and financial movements reconcile.

### Export and Printing

- [ ] Export permission is enforced.
- [ ] Applied filters are preserved.
- [ ] Applied cutoff is preserved.
- [ ] Exported totals match the approved report.
- [ ] Full filtered result handling is correct.
- [ ] Stale exports are prevented.
- [ ] Sinhala text remains correct.
- [ ] Report printing preserves scope.
- [ ] Printer failure creates no financial effect.

### Reconciliation and Compatibility

- [ ] Dashboard buyer amounts reconcile.
- [ ] Dashboard farmer amounts reconcile.
- [ ] Local/cloud differences are explained.
- [ ] Equivalent acknowledged cutoff reconciliation works.
- [ ] Existing Cashier reports remain operational.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Tenant isolation remains effective.
- [ ] Offline reports remain correct.
- [ ] Recovery restrictions remain effective.
- [ ] Backup and restore remain compatible.
- [ ] Existing performance requirements remain satisfied.
- [ ] Feature flag remains disabled by default.

---

## 80. QA Evidence Requirements

For every executed test, record applicable:

- Test case ID.
- Related user flow ID.
- Git commit SHA.
- Environment.
- Local database migration version.
- Cloud schema version.
- Test stall.
- Staff role.
- Staff identity.
- Terminal identifier.
- Applicable business decision status.
- Report ID.
- Report source.
- Applied filters.
- Applied date range.
- Report cutoff.
- Report generation time.
- Report completeness status.
- Expected record count.
- Actual record count.
- Expected financial totals.
- Actual financial totals.
- Opening balance.
- Closing balance.
- Original bill references.
- Payment allocation references.
- Return references.
- Refund references.
- Return lot references.
- Expense ID.
- Expense operation ID.
- Actual cash or bank effect.
- Export file reference.
- Print-job reference.
- Synchronization watermark.
- Relevant logs or screenshots.
- PASS / FAIL / BLOCKED / NOT RUN.
- Defect or blocker.
- Retest result.

Do not mark unexecuted tests as PASS.

Distinguish synthetic fixture verification
from actual committed transaction integration.

---

## 81. Required Deliverables

Follow existing repository documentation conventions.

Create or update documents equivalent to:

1. phase-43l-implementation-summary.md
2. phase-43l-report-registry-and-permissions.md
3. phase-43l-reports-and-statements-workflow.md
4. phase-43l-report-filters-and-cutoff-contracts.md
5. phase-43l-return-and-stock-reporting.md
6. phase-43l-expense-posting-contracts.md
7. phase-43l-export-and-printing-contracts.md
8. phase-43l-dashboard-reconciliation.md
9. phase-43l-local-cloud-reconciliation.md
10. phase-43l-test-results.md
11. phase-43l-acceptance-checklist.md

Update the existing Phase 43A traceability matrix.

Record:

- U31 reporting integration status.
- U32 implementation status.
- U33 implementation status.
- U47 implementation status.
- Existing report services reused.
- New report types introduced.
- Report capability requirements.
- Expense capability requirements.
- Report cutoff contract.
- Stale-result handling.
- Expense accounting status.
- Return reporting status.
- Refund reporting status.
- Resale reporting status.
- Disposal reporting status.
- Profit/loss accounting status.
- Export and print results.
- Dashboard reconciliation results.
- Local and cloud reconciliation results.
- Database migration changes.
- Synchronization changes.
- Existing Cashier compatibility.
- Remaining blockers.
- Dependencies for Phase 43M.

Reuse existing project trackers and ADRs
instead of creating unnecessary duplicate documentation.

---

## 82. Acceptance Criteria

### 82.1 Technical Implementation

- [ ] Actual Phase 43F–43K dependencies inspected.
- [ ] Existing report registry inspected.
- [ ] Layout Q implemented.
- [ ] Dashboard shortcuts integrated.
- [ ] Report selection implemented.
- [ ] Report filters implemented.
- [ ] Apply and Reset implemented.
- [ ] Stale-result behaviour implemented.
- [ ] Authoritative report cutoff displayed.
- [ ] Summary and detail navigation implemented.
- [ ] Existing statements reused.
- [ ] Existing approved reports integrated.
- [ ] Report permissions enforced.
- [ ] Export permissions enforced.
- [ ] Expense entry implemented.
- [ ] Applicable expense commit gates enforced.
- [ ] Applicable technical regression tests pass.

### 82.2 Financial Reporting Acceptance

- [ ] Daily sales reconcile.
- [ ] Buyer outstanding balances reconcile.
- [ ] Farmer outstanding balances reconcile.
- [ ] Opening and closing balances reconcile.
- [ ] Historical as-of balances reconcile.
- [ ] Running balances reconcile across pages.
- [ ] Commission amounts reconcile.
- [ ] Cash and bank movements reconcile.
- [ ] Cheque reporting follows approved semantics.
- [ ] Existing correction and reversal reports reconcile.
- [ ] Approved return-related reports reconcile.
- [ ] Approved refund reports reconcile.
- [ ] Approved returned-stock reports reconcile.
- [ ] Approved resale and disposal reports reconcile.
- [ ] Approved profit/loss calculations reconcile.
- [ ] Unresolved financial results remain accurately identified.

### 82.3 Expense Acceptance

Requires applicable approved Decisions 01 and 07.

- [ ] Expense posting permission is approved.
- [ ] Expense accounting is approved.
- [ ] Expense preview is authoritative.
- [ ] Expense commit is atomic.
- [ ] Rs.500 cash expense reduces cash once.
- [ ] Duplicate expense is prevented.
- [ ] Expense report increases once.
- [ ] Report-only staff cannot post expenses.
- [ ] Expense correction/reversal policy is supported.
- [ ] Unknown outcomes resolve safely.

### 82.4 Export and Printing Acceptance

- [ ] Export preserves applied filters.
- [ ] Export preserves the approved cutoff.
- [ ] Export totals match the approved report.
- [ ] Report printing preserves approved scope.
- [ ] Unauthorized export is rejected.
- [ ] Unauthorized printing is rejected.
- [ ] Stale results are handled safely.
- [ ] Printing creates no financial transaction.

### 82.5 Production Acceptance

- [ ] Existing Cashier functionality remains operational.
- [ ] Existing Cashier report access remains correct.
- [ ] Existing financial permissions remain effective.
- [ ] No unapproved capability changes exist.
- [ ] Tenant isolation remains effective.
- [ ] Recovery restrictions remain effective.
- [ ] Synchronization compatibility is verified.
- [ ] Equivalent local/cloud reports reconcile.
- [ ] Backup and restore are verified.
- [ ] Existing performance requirements are satisfied.
- [ ] Required QA evidence is recorded.
- [ ] Feature flag remains disabled by default.

Do not declare full Phase 43L acceptance
while required financial dependencies remain blocked.

Record independent technical completion separately
from complete financial and production acceptance.

---

## 83. Completion Report

After implementing Phase 43L,
provide the following completion report.

### Phase Status

- Technical Implementation: COMPLETE / INCOMPLETE
- Developer Smoke: PASS / FAIL / NOT RUN
- Existing Report Integration: PASS / FAIL / BLOCKED
- Financial Report Acceptance: PASS / FAIL / BLOCKED
- Return Reporting: READY / PARTIAL / BLOCKED
- Expense Posting: READY / BLOCKED
- Export Readiness: READY / BLOCKED
- Printing Readiness: READY / BLOCKED
- Dashboard Reconciliation: PASS / FAIL / BLOCKED
- Local/Cloud Reconciliation: PASS / FAIL / BLOCKED
- Production Rollout: READY / BLOCKED
- Phase 43M Development Readiness: READY / BLOCKED

### Implementation Summary

Describe:

- Layout Q.
- Existing report registry integration.
- Dashboard report shortcuts.
- Report filters.
- Report cutoff.
- Stale-result handling.
- Report summary and detail navigation.
- Buyer statements.
- Farmer statements.
- Commission reports.
- Payment method reports.
- Income and expense reports.
- Correction and reversal reports.
- Return reports.
- Refund and credit reports.
- Returned-stock reports.
- Resale and disposal reports.
- Approved profit/loss reporting.
- Daily expense entry.
- Expense accounting and permission gates.
- Report printing.
- Report export.
- Dashboard reconciliation.
- Local/cloud reconciliation.

### Files Changed

List:

- Files created.
- Files updated.
- Existing components reused.
- Existing report services reused.
- Existing financial services reused.
- Shared contracts updated.
- Database migrations.
- IPC changes.
- Synchronization changes.
- Capability matrix changes.
- Tests created or updated.

### Report Verification

Provide actual verified values:

    Report Type:

    Stall:

    Applied Filters:

    Applied Date Range:

    Report Cutoff:

    Report Completeness:

    Opening Balance:

    Total Sales:

    Total Buyer Receipts:

    Total Buyer Outstanding:

    Total Farmer Entitlements:

    Total Farmer Settlements:

    Total Farmer Payable:

    Original Commission:

    Commission Return Deductions:

    Net Commission:

    Cash Movement:

    Bank Movement:

    Total Expenses:

    Total Refunds:

    Available Buyer Credits:

    Available Farmer Advances:

    Returned Stock:

    Resold Stock:

    Disposed Stock:

    Remaining Returned Stock:

    Approved Profit / Loss:

Do not invent financial values.

Use unavailable or unresolved where appropriate.

### Expense Verification

Provide:

    Expense Description:

    Expense Amount:

    Payment Method:

    Expense Operation ID:

    Expense Record ID:

    Financial Balance Before:

    Financial Balance After:

    Expense Report Before:

    Expense Report After:

    Retry Result:

    Number of Expense Records Created:

    Applicable Decision Status:

### Business Decision Status

Report the actual status of Decisions 01–07.

For every unresolved decision identify:

- Exact unresolved question.
- Affected report.
- Affected financial operation.
- Current blocking behaviour.
- Required approval.
- Tests remaining blocked.
- Dependencies for final acceptance.

### Testing Results

Provide:

- Automated tests executed.
- Manual tests executed.
- Passed tests.
- Failed tests.
- Blocked tests.
- Unexecuted tests.
- Statement reconciliation.
- Commission reconciliation.
- Expense posting results.
- Duplicate expense results.
- Export results.
- Printing results.
- Dashboard reconciliation.
- Local/cloud reconciliation.
- Backup and recovery results.
- Performance measurements.
- Existing Cashier regression results.

### Manual Tasks

Provide simple beginner-friendly instructions
for any manual tasks I must complete.

Separate:

1. Essential developer smoke tests.
2. Business decisions requiring approval.
3. Actual approved financial posting tests.
4. Live printing tests.
5. LAN and synchronization tests.
6. Backup and recovery tests.
7. Full Phase 43M acceptance prerequisites.

Do not request unnecessary Supabase,
Clerk or other external configuration.

---

## 84. Readiness for Phase 43M

Phase 43M is the final integrated acceptance phase
for the Billing Staff workspace.

Phase 43M covers the complete U01–U47 user flow matrix
and all approved Grey Box Layouts.

Before starting Phase 43M, verify:

### Previous Phase Readiness

- [ ] Phase 43A contracts are documented.
- [ ] Phase 43B Dashboard is implemented.
- [ ] Phase 43C party management is implemented.
- [ ] Phase 43D catalog and calculation contracts are implemented.
- [ ] Phase 43E Buyer Bill drafts are implemented.
- [ ] Phase 43F buyer finalization is implemented.
- [ ] Phase 43G farmer issuance is implemented.
- [ ] Phase 43H settlement integration is implemented.
- [ ] Phase 43I history and adjustment integration is implemented.
- [ ] Phase 43J return contracts are implemented.
- [ ] Phase 43K refund and stock contracts are implemented.
- [ ] Phase 43L report and expense contracts are implemented.

### Reporting Readiness

- [ ] Authorized report registry works.
- [ ] Report cutoffs are authoritative.
- [ ] Statement balances reconcile.
- [ ] Existing reports reconcile.
- [ ] Applicable return reports reconcile.
- [ ] Applicable stock reports reconcile.
- [ ] Export and print scopes are verified.
- [ ] Dashboard financial amounts reconcile.
- [ ] Expense posting gates are verified.

### Financial Decision Readiness

- [ ] Decision 01 status is documented.
- [ ] Decision 02 status is documented.
- [ ] Decision 03 status is documented.
- [ ] Decision 04 status is documented.
- [ ] Decision 05 status is documented.
- [ ] Decision 06 status is documented.
- [ ] Decision 07 status is documented.
- [ ] Blocked financial commands remain unavailable.
- [ ] Actual unresolved decisions are traceable to test cases.

### Technical Readiness

- [ ] Existing Cashier functionality remains protected.
- [ ] Existing financial records remain intact.
- [ ] Existing synchronization remains compatible.
- [ ] Existing backup and recovery remain compatible.
- [ ] Existing tenant isolation remains effective.
- [ ] Existing readiness restrictions remain effective.
- [ ] Relevant automated regression tests pass.
- [ ] Actual manual QA status is recorded.

### Important Phase 43M Boundary

Independent integration planning,
regression testing and available workflow testing
may proceed with documented financial blockers.

However, Phase 43M full acceptance requires
all mandatory Billing Staff financial workflows
to be approved, enabled and verified.

Do not treat blocked return, refund, resale,
disposal or expense operations as completed
simply because their UI and commit gates work.

Do not resume the original Phase 44
as though the Billing Staff redesign
has been fully accepted while mandatory
financial workflows remain blocked.

Any reduced-scope release or deferred acceptance
requires an explicit approved roadmap change.

---

## 85. Final Instructions

Implement Phase 43L only.

Do not automatically begin Phase 43M.

Do not automatically begin the original Phase 44.

Reuse the existing Phase 30 report registry.

Reuse existing authoritative report services.

Reuse existing account statement services.

Reuse existing financial document and print services.

Do not create competing financial reporting engines.

Do not create duplicate financial ledgers.

Do not redesign Cashier functionality.

Do not modify existing Cashier keyboard shortcuts.

Do not grant unapproved staff capabilities.

Do not grant expense posting through report permission.

Do not expose unauthorized financial information.

Do not bypass export authorization.

Do not bypass print authorization.

Do not include unposted drafts in sales totals.

Do not count original and replacement obligations twice.

Do not duplicate farmer entitlements.

Do not classify available credits as applied payments.

Do not classify internal credit applications
as additional cash receipts.

Do not classify advance applications
as additional cash payouts.

Do not classify cheque handover
as physical cash outflow.

Do not recalculate historical financial values
using current configuration.

Do not duplicate commission deductions.

Do not refund packaging rent through report calculations.

Do not count preview-only returns as posted returns.

Do not fabricate committed refund records.

Do not fabricate returned-stock quantities.

Do not classify resale drafts as completed sales.

Do not fabricate disposal revenue.

Do not invent returned-stock acquisition cost.

Do not display unresolved cost as zero.

Do not fabricate profit or loss.

Do not duplicate approved expenses.

Do not duplicate original stall losses.

Do not display incomplete reports as complete.

Do not display failed queries as valid empty results.

Do not silently change applied report filters.

Do not mislabel historical report cutoffs.

Do not export data outside the approved report scope.

Do not silently export newer totals
under an older report cutoff.

Do not calculate running balances
from only the visible page.

Do not replace authoritative local reports
with stale cloud totals.

Do not force Dashboard and historical report totals
to match when their cutoffs differ.

Do not invent interim expense accounting.

Do not post expenses without approved permissions
and accounting contracts.

Do not create duplicate expense transactions.

Do not repeat expense posting to retry printing.

Do not repeat expense posting to retry synchronization.

Do not repeat expense posting to refresh a report.

Do not bypass authorization or recovery restrictions.

Do not introduce destructive database migrations.

Keep affected financial commits blocked
until their applicable decisions are approved.

Complete all independently testable functionality.

Keep the existing system operational.

Keep the Billing Staff workspace disabled by default.

Clearly separate:

- Technical implementation completion.
- Developer smoke readiness.
- Financial acceptance.
- Production rollout readiness.

Resolve regressions before declaring completion.

Create a Phase 43L development checkpoint
using existing version-control conventions
after the applicable technical gate passes.

Do not label that checkpoint as full financial acceptance
while required dependencies remain blocked.

Next Phase:

43M — Integrated Acceptance, Full Billing Staff Regression
Testing and Original Phase 44 Handoff
