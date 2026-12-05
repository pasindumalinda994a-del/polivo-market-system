
# Phase 43G — Farmer Bill Preparation, Issuance and Source Validation

## 1. Project Context

Project: Polivo Market System

The original Phases 01–43 established the existing working system.

Phase 43A established the baseline, scope and safety contracts.

Phase 43B introduced the Billing Staff Dashboard, popup architecture,
keyboard navigation and role boundary.

Phase 43C introduced Buyer and Farmer management and the
temporary identity foundation.

Phase 43D established the vegetable catalog, packaging rules
and financial calculation compatibility.

Phase 43E introduced Buyer Bill draft management
and keyboard-first bill entry.

Phase 43F introduced buyer bill finalization,
posted buyer bill views and farmer source entitlements.

Phase 43G implements the new Farmer Bill preparation,
source-line validation, official farmer bill issuance
and read-only issued Farmer Bill view.

The objective is to allow Billing Staff to select a farmer,
retrieve the farmer's eligible vegetable sales, verify the
original financial calculations and issue an official farmer bill.

The Main Dashboard must remain mounted and visible
behind the Farmer Bill popup.

Farmer bill issuance must not create the same financial
entitlement twice.

Issuing a farmer bill must not automatically pay the farmer.

Payment posting, advances, Bill-to-Bill allocation and
cheque handover belong to Phase 43H.

---

## 2. Required Reference Documents

Before implementation, review:

1. Polivo-Billing-Staff-Roadmap-43A-43M-20261130.md
   or the actual retained master roadmap filename.
2. Polivo-Billing-Staff-Design-Review-SI(3).html
3. Original five Billing Staff user scenarios.
4. Test Cases Document (User Scenarios), if available.
5. Phase 43A baseline inspection and safety contracts.
6. Phase 43A role and capability matrix.
7. Phase 43A business rule decision register.
8. Phase 43B implementation and acceptance reports.
9. Phase 43C implementation and acceptance reports.
10. Phase 43D implementation and acceptance reports.
11. Phase 43E implementation and acceptance reports.
12. Phase 43F implementation and acceptance reports.
13. Original Phase 20 — Commission Engine.
14. Original Phase 21 — Financial Ledgers and Opening Balances.
15. Original Phase 22 — Sales and Buyer Billing Service.
16. Original Phase 24 — Farmer Sales and Bill Generation.
17. Original Phase 25 — Corrections and Reversals.
18. Original Phase 26 — Payments and Allocations.
19. Original Phase 27 — Cheque Management.
20. Original Phase 28 — Statements and Outstanding Balances.
21. Original Phase 29 — Printing and Reprint Management.
22. Existing synchronization and recovery documentation.
23. Existing project Cursor Rules and ADRs.

Relevant Grey Box Layouts:

- D — Main Dashboard.
- F — Farmer Bill.
- A — Future Bill-to-Bill and Payment Allocation.
- B — Original Buyer Bill source references.
- H — Historical Documents.
- C — Future Corrections and Reversals.

Relevant user flows:

- U11 — Prepare and issue Farmer Bill.
- U12 — Remove selected farmer source line before issuance.

Future dependencies:

- U13 — Farmer partial and full payment.
- U14 — Farmer Bill-to-Bill settlement.
- U15 — Unallocated farmer advance.
- U16 — Apply previous farmer advance.
- U17 — Farmer cheque handover.
- U18 — Issued bill correction.
- U25–U27 — Farmer returns.

Use the latest design as the target specification.

Use the actual existing repository as the technical foundation.

The current expanded roadmap separates farmer bill issuance
from payments and advances. Do not follow an older combined
phase definition if it conflicts with this phase boundary.

---

## 3. Dependencies

### Required Previous Phase

Phase 43F — Buyer Finalization and Posted Bill View.

Phase 43G requires correctly finalized buyer sales
and their existing farmer source entitlements.

### Existing Phase Foundations

| Phase | Existing Foundation |
|---|---|
| 08 | Business and financial domain rules |
| 09–10 | SQLite and transactional data access |
| 15 | Local staff authentication |
| 16 | Local host and LAN terminals |
| 17 | Farmer management |
| 18 | Buyer management |
| 19 | Vegetable and packaging catalog |
| 20 | Configurable commission engine |
| 21 | Financial ledgers and opening balances |
| 22 | Buyer sale finalization |
| 24 | Farmer entitlement and bill generation |
| 25 | Corrections and reversals |
| 26 | Payment allocation |
| 27 | Cheque management |
| 28 | Statements and outstanding balances |
| 29 | Printing and financial documents |
| 30 | Reports and exports |
| 31–35 | Cloud synchronization |
| 38–40 | Backup, recovery and monitoring |
| 41–43 | Security, financial and performance testing |

Reuse existing services and components.

Do not rebuild the existing farmer bill generation
or financial ledger architecture unnecessarily.

---

## 4. Pre-Implementation Readiness Gate

### 4.1 Phase 43F Developer Smoke

Before starting Phase 43G, verify at least one
successfully finalized synthetic buyer bill.

Example:

    Buyer: KA
    Farmer: SU
    Vegetable: Carrot
    Net Billing Weight: 10 kg
    Price per kg: Rs.200
    Packaging Rent: Rs.0
    Commission per kg: Rs.15

Expected financial values:

    Buyer Bill Total: Rs.2,000
    Buyer Outstanding: Rs.2,000
    Commission: Rs.150
    Farmer Source Entitlement: Rs.1,850

Verify:

- An official T bill number exists.
- Stable source sale line IDs exist.
- The farmer identity is linked correctly.
- The buyer identity is linked correctly.
- The original vegetable weight is preserved.
- The original vegetable price is preserved.
- The original commission rate is preserved.
- The original commission amount is preserved.
- The farmer entitlement is correct.
- No official F number has been allocated.
- No farmer payment has been created.
- The source entitlement can be retrieved.

Use an approved financial calculation configuration.

### 4.2 Existing Farmer Bill Service

Verify the existing Phase 24 implementation supports:

- Farmer-specific source-line retrieval.
- Eligible sale-line selection.
- Farmer bill issuance.
- Official farmer bill numbering.
- Source-line-to-farmer-bill linkage.
- Duplicate issuance prevention.
- Historical farmer bill retrieval.
- Existing farmer balance reconciliation.

Document any missing or incompatible contract.

### 4.3 Business Decision Gate

Review the existing Phase 43A decision register.

In particular:

- Decision 01 — Role and capability boundary.
- Decision 02 — Packaging rules.
- Decision 03 — Financial precision and rounding.

Do not renumber existing decision IDs.

Do not reinterpret previously posted sale values
using unapproved calculation rules.

Existing valid historical source lines may be processed
using their approved stored financial values.

Block any new issuance calculation or adjustment
that depends on an unresolved financial policy.

### 4.4 Temporary Farmer Identity Gate

Verify whether temporary farmer identities
have safe financial linkage.

A temporary farmer must have an authoritative identity
linked to the source entitlement.

If temporary farmer bill issuance is unsupported:

- Keep the affected issuance path unavailable.
- Preserve the original source records.
- Do not register a fake permanent farmer.
- Do not create an unlinked farmer bill.
- Record the dependency.

Registered-farmer development may continue independently.

### 4.5 Development Versus Full Acceptance

Independent Phase 43G implementation may begin
when the required source-sale contracts are verified.

Outstanding full-system LAN, cloud, printer,
backup or performance acceptance tests must remain
recorded as BLOCKED or NOT RUN.

Do not activate production functionality
before its required acceptance criteria have passed.

---

## 5. Phase Objectives

- Implement Layout F — Farmer Bill popup.
- Implement F9 navigation.
- Integrate farmer short-code selection.
- Implement farmer-specific source-line retrieval.
- Implement date-based source filtering.
- Display eligible finalized vegetable sale lines.
- Preserve original buyer bill references.
- Display original commission calculations.
- Support source-line selection and deselection.
- Implement vegetable and package summaries.
- Implement authoritative farmer entitlement previews.
- Support safe farmer bill preparation.
- Issue an official farmer bill.
- Allocate a unique official F bill number.
- Prevent duplicate source-line inclusion.
- Prevent duplicate financial entitlement creation.
- Implement read-only issued farmer bill views.
- Display authoritative existing settlement status.
- Integrate the first-print verification requirement.
- Integrate existing farmer bill printing.
- Refresh the Dashboard after issuance.
- Prepare reusable settlement context for Phase 43H.
- Preserve existing Cashier workflows.

---

## 6. Strict Implementation Scope

### 6.1 In Scope

- Farmer Bill popup.
- F9 navigation.
- Farmer selection.
- Working-date and source-date selection.
- Eligible source-line queries.
- Source-line selection.
- Source-line deselection.
- Source document inspection.
- Farmer bill preparation.
- Farmer entitlement preview.
- Vegetable summary.
- Package quantity summary.
- Original commission display.
- Original price-after-commission display.
- Farmer bill issuance.
- Official farmer bill numbering.
- Source-line linkage.
- Read-only issued farmer bill mode.
- Existing settlement status presentation.
- Authorized existing advance information display.
- Farmer verification before first print.
- Existing farmer bill document printing.
- Print failure handling.
- Idempotent issuance.
- Concurrent source selection protection.
- Dashboard integration.
- Offline and LAN compatibility.
- Synchronization compatibility.
- Backup and recovery compatibility.
- Automated and manual regression testing.

### 6.2 Out of Scope

Do not implement or redesign:

- Cashier Dashboard.
- Cashier workflows.
- Cashier keyboard shortcuts.
- Cashier permissions.
- New staff financial permission grants.
- Buyer bill redesign.
- New buyer payment posting.
- New farmer payment posting.
- Farmer Bill-to-Bill payment allocation.
- New advance payouts.
- Advance allocation.
- Cheque creation or handover.
- Finalized financial corrections.
- Bill cancellation.
- Payment reversals.
- Physical farmer returns.
- Physical buyer returns.
- Refunds.
- Returned-stock resale or disposal.
- Daily expense recording.
- New financial reports.
- Original Phase 44.

Existing authorized legacy operations must remain available.

Phase 43G must not automatically create a payment
when a farmer bill is issued or printed.

---

## 7. Inspect the Existing Repository

Before writing code, inspect the actual implementation.

Identify:

- Existing farmer management components.
- Existing farmer bill components.
- Existing farmer bill generation service.
- Existing farmer source entitlement model.
- Existing source sale-line relationships.
- Existing source eligibility rules.
- Existing farmer payable ledger.
- Existing farmer bill number generator.
- Existing source-line inclusion constraints.
- Existing commission snapshots.
- Existing packaging snapshots.
- Existing farmer entitlement calculations.
- Existing advance and payment relationships.
- Existing farmer statements.
- Existing outstanding balance queries.
- Existing farmer financial documents.
- Existing printing templates.
- Existing print-job lifecycle.
- Existing audit records.
- Existing operation-ID mechanisms.
- Existing concurrency protection.
- Existing synchronization events.
- Existing database migrations.
- Existing backup and recovery requirements.
- Existing automated tests.

Classify each requirement as:

- REUSE
- ADAPT
- NEW
- CONFLICT
- BLOCKED

Use actual repository paths, service names and capabilities.

Do not invent API endpoints, database tables
or financial domain responsibilities.

Do not create a second farmer ledger.

Do not create a second farmer bill numbering system.

---

## 8. Billing Staff Role and Permission Boundary

Reuse the existing Billing Staff workspace feature flag:

    isBillingStaffWorkspaceEnabled()

The feature flag must remain disabled by default.

Use the existing authenticated Billing Staff role:

    billing_staff

### 8.1 Capability Inspection

Identify the actual existing capabilities required for:

- Reading farmer identities.
- Reading eligible farmer source lines.
- Preparing farmer bills.
- Issuing farmer bills.
- Reading issued farmer bills.
- Viewing farmer balances.
- Viewing existing advance information.
- Reading source buyer bill information.
- Printing issued farmer bills.
- Retrying existing print jobs.

Use the existing capability matrix.

Do not invent capability names.

Do not grant additional permissions.

### 8.2 Service Authorization

Every durable farmer bill issuance operation
must validate:

- Authenticated local staff session.
- Authorized device.
- Active stall.
- Existing required capability.
- Existing offline authorization policy.
- Current service readiness.
- Applicable working-date restrictions.
- Farmer identity.
- Source-line ownership.
- Source-line eligibility.
- Current financial record state.

Feature flags do not grant authorization.

Client-side visibility is not sufficient.

The authoritative local stall service must enforce
all required authorization checks.

### 8.3 Deferred Financial Permissions

Do not grant new permission to:

- Pay farmers.
- Record advances.
- Apply advances.
- Allocate payments.
- Confirm cheque handover.
- Reverse payments.
- Correct finalized bills.
- Process returns.

Preserve existing legitimately granted capabilities
and existing authorized legacy workflows.

---

## 9. Farmer Bill Popup — Layout F

Implement Grey Box Layout F using the reusable
popup architecture introduced during Phase 43B.

### 9.1 Navigation

| Dashboard Control | Shortcut | Behaviour |
|---|---|---|
| Farmer Bill | F9 | Open new farmer bill preparation |
| Farmer Unissued Entitlement | Select row | Open preparation with farmer context |
| Farmer Unpaid Bill | Select row | Open issued farmer bill |
| Farmer Remaining Balance | Select row | Open exact issued farmer bill |
| Farmer Paid Bill | Select row | Open read-only issued farmer bill |

The Main Dashboard must remain visible behind the popup.

Only one primary popup may be active.

Do not navigate to a separate full-page Farmer Bill screen.

### 9.2 Grey Box Layout

    +---------------------------------------------------------------------+
    | FARMER BILL                                              Close [X]  |
    +---------------------------------------------------------------------+
    | Farmer: [ SU - Sunil ]       Source Date: [ Today           v ]     |
    | Farmer Bill No: [ Not Issued - Locked ]      Total Weight: 100 kg   |
    +---------------------------------------------------------------------+
    | Select | Buyer | Veg Code / Type | kg | Price | Net Price | Gross  |
    |--------|-------|-----------------|----|-------|-----------|--------|
    |   [x]  | KA    | CA - Carrot     | 50 | 100   | 95        | 5,000  |
    |   [x]  | NI    | CA - Carrot     | 50 | 100   | 95        | 5,000  |
    +---------------------------------------------------------------------+
    | Bags | Original Buyer Bill | Sale Date  | Commission               |
    |------|---------------------|------------|--------------------------|
    | 2    | T-444444            | 2026-12-04 | 250                      |
    | 2    | T-444445            | 2026-12-04 | 250                      |
    +---------------------------------------------------------------------+
    |                                                                     |
    |               Scrollable Eligible Source Lines                     |
    |                                                                     |
    +---------------------------------------------------------------------+
    | VEGETABLE SUMMARY          | FARMER FINANCIAL SUMMARY               |
    | Carrot: 100 kg             | Gross Vegetable Value: Rs.10,000      |
    | Total Bags: 4              | Commission: Rs.500                    |
    |                            | Farmer Entitlement: Rs.9,500          |
    |                            | Applied Advances: Rs.0                |
    |                            | Other Settlements: Rs.0                |
    |                            | Remaining Payable: Rs.9,500            |
    +---------------------------------------------------------------------+
    | Today's Payment: [ Deferred until Phase 43H ]                       |
    | Payment Method:  [ Deferred until Phase 43H ]                       |
    | Post-Payment Balance: [ Deferred until Phase 43H ]                  |
    +---------------------------------------------------------------------+
    | [ ] Vegetables and quantities verified with the farmer             |
    +---------------------------------------------------------------------+
    | Back | Remove Selection | Review Source | Issue Bill | Print      |
    +---------------------------------------------------------------------+

This is a structural example.

The actual source table must be one continuous horizontally
scrollable table containing all required columns.

The values are synthetic example data.

Use the latest approved design for final positioning,
spacing, labels and interaction behaviour.

### 9.3 Layout Requirements

- Farmer selector at the top.
- Date selector.
- Read-only farmer bill number.
- Total selected billing weight.
- Scrollable source-line table.
- Source selection checkboxes.
- Clear selected-line state.
- Fixed or sticky table headers.
- Vegetable summary.
- Total package quantity.
- Farmer entitlement summary.
- Authorized existing advance information.
- Existing settlement information.
- Remaining payable amount.
- First-print verification control.
- Clear issuance and printing actions.
- Keyboard-accessible controls.

Use existing Polivo design system components.

Keep the interface compact and optimized
for fast daily market operations.

---

## 10. Farmer Bill Modes

Layout F must support separate preparation
and issued-document modes.

### 10.1 Preparation Mode

Used when:

- F9 opens a new farmer bill.
- An unissued entitlement is selected from the Dashboard.

Available actions:

- Select farmer.
- Select source date or authorized date range.
- Retrieve eligible source lines.
- Select source lines.
- Deselect source lines.
- Inspect original buyer bill references.
- Review entitlement preview.
- Issue Farmer Bill.

The official F number remains unallocated.

### 10.2 Issued Mode

Used when:

- A farmer bill has been successfully issued.
- An existing farmer bill is selected.

Available actions:

- Read original farmer bill details.
- Inspect linked source buyer bills.
- View authoritative financial status.
- View authorized existing settlement information.
- Print using existing authorized functionality.
- Retry an existing print job.
- Close the popup.

Issued bill fields and source membership are read-only.

### 10.3 Pending and Restricted Modes

Support:

- Loading.
- Preparing.
- Review required.
- Issuing.
- Issued.
- Stale source selection.
- Forbidden.
- Host unavailable.
- Unknown issuance outcome.
- Print pending.
- Print failed.

These are presentation states.

Do not introduce unnecessary financial lifecycle states.

---

## 11. Farmer Selection

Reuse the Phase 43C identity selector.

### 11.1 Opening Through F9

When F9 is pressed:

1. Open Layout F.
2. Focus the Farmer field.
3. Allow short-code or name search.
4. Resolve the selected farmer.
5. Retrieve authorized eligible source lines.

### 11.2 Opening Through Dashboard

When a farmer entitlement row is selected:

- Preserve the exact farmer identity.
- Prefill the Farmer field.
- Preserve applicable source context.
- Retrieve the corresponding authorized eligible records.

When an issued farmer bill is selected:

- Preserve the exact farmer bill ID.
- Open the issued mode.
- Do not create a new farmer bill.
- Do not select another bill based only on farmer code.

### 11.3 Farmer Autocomplete

Support existing:

- Two-character suggestions.
- Short-code search.
- Name search.
- Arrow-key navigation.
- Enter selection.
- Stable identity resolution.

Use existing authorized historical identity rules.

### 11.4 Inactive Farmer Handling

An inactive farmer may still have
valid historical financial obligations.

Do not exclude an existing liability merely because
the farmer is currently inactive.

Use the existing approved policy for:

- Viewing historical bills.
- Issuing bills against existing entitlements.
- Later settlement of outstanding obligations.

Do not allow new unauthorized sale assignment
to an inactive farmer.

---

## 12. Working Date and Source-Date Filtering

Use the authoritative local stall service working date.

Distinguish:

- Source sale date.
- Farmer bill issuance date.
- Finalization timestamp.
- Future payment date.

Do not overwrite the original source sale date.

### 12.1 Default Date

When opening a new Farmer Bill:

- Default to the current working date for source filtering.
- Preserve the existing approved date-selection conventions.
- Display the selected date clearly.

### 12.2 Historical Source Selection

Support selecting eligible historical source lines
according to the existing farmer bill service.

Example:

    Current Working Date: 2026-12-04

    Source Sale Date: 2026-12-03

A previously unissued source entitlement
must remain discoverable when permitted.

Do not silently lose unissued historical entitlements.

### 12.3 Date Filter Changes

When the source-date filter changes:

- Retrieve the appropriate eligible source lines.
- Preserve or explicitly resolve existing selections.
- Recalculate the selected entitlement preview.
- Do not include hidden source lines without clear indication.

If the current service only supports one source date,
preserve that restriction.

Do not introduce cross-date aggregation
without verifying the existing approved domain policy.

Do not allow unauthorized backdated issuance.

---

## 13. Eligible Farmer Source Lines

Retrieve eligible source lines from the
authoritative local stall service.

A source line must satisfy the existing approved
farmer bill eligibility contract.

### Required Validation

- Belongs to the active stall.
- Belongs to the selected farmer.
- Comes from a valid finalized buyer sale.
- Has a stable source sale line ID.
- Has an authoritative farmer entitlement.
- Has an original buyer bill reference.
- Is not already consumed by an issued farmer bill,
  according to the existing active inclusion rules.
- Is not invalidated by an applicable correction or reversal.
- Reflects any existing approved source adjustments.
- Satisfies the selected source-date filter.
- Is authorized for the current staff operation.

### Important

Buyer payment status must not be used
as an invented source eligibility requirement.

A valid farmer entitlement is independent of whether
the buyer has settled the corresponding buyer bill.

Do not automatically require the buyer to pay first.

Do not include unposted buyer drafts.

Do not include nonexistent or orphaned source entitlements.

Do not include previously consumed source obligations twice.

---

## 14. Farmer Source-Line Table

Display all required columns from the approved design.

| Column | Description |
|---|---|
| Select | Include or exclude source line |
| Buyer | Original buyer short code |
| Vegetable Code | Original vegetable code |
| Vegetable Type | Original vegetable name |
| Weight | Original applicable billing weight |
| Price | Original price per kilogram |
| Price After Commission | Original applicable farmer net rate |
| Gross Total | Original vegetable value before commission |
| Bag Quantity | Original package quantity |
| Original Bill No | Original T buyer bill number |
| Date | Original source sale date |
| Commission | Original commission amount |
| Action | Inspect source or deselect before issuance |

Additional source detail may include:

- Source sale line ID.
- Gross measured weight.
- Net billing weight.
- Package type.
- Weight deduction.
- Commission rule reference.
- Existing approved adjustments.
- Source eligibility status.

Use the actual existing historical snapshots.

Do not calculate historical values using today's
master data or commission configuration.

### Table Behaviour

- Support horizontal scrolling.
- Support vertical scrolling.
- Preserve readable column alignment.
- Use stable row identifiers.
- Keep table headers visible.
- Keep totals visible where practical.
- Support keyboard-accessible selection.
- Preserve correct row selection after refresh.

Do not identify a financial source line
only by its displayed row index.

---

## 15. Original Buyer Bill References

Every farmer source line must retain
its original buyer sale reference.

Example:

    Farmer: SU

    Buyer: KA

    Vegetable: Carrot

    Source Buyer Bill: T-444444

    Source Sale Line ID: Existing stable identifier

### Requirements

- Display the original official T number.
- Preserve the original buyer bill ID.
- Preserve the original source sale line ID.
- Preserve the original sale date.
- Preserve the original buyer and farmer references.

Allow authorized inspection of the source document
within the existing popup or inline detail mode.

Do not open another primary popup.

Do not allow direct editing of the posted buyer sale.

If the current operator does not have permission
to inspect additional source document details:

- Display only authorized source information.
- Preserve the required reference.
- Do not expose restricted data.

---

## 16. Farmer Bill Preparation — U11

The normal farmer bill preparation flow is:

    Step 01:

    Dashboard → F9 / Unissued Farmer Entitlement

    Step 02:

    Select Farmer, Date and Eligible Source Lines

    Step 03:

    Review and Issue Farmer Bill

### Requirements

- Retrieve existing eligible sources.
- Allow explicit source-line selection.
- Display the selected farmer.
- Display source dates.
- Display original buyer bill references.
- Display authoritative selected totals.
- Support correction of the preparation selection.
- Issue only the reviewed eligible sources.

Preparation must not:

- Create a new sale.
- Create a duplicate farmer entitlement.
- Create a payment.
- Create a farmer advance.
- Allocate a final farmer bill number.
- Modify original source financial records.

If the existing service supports durable farmer bill drafts,
reuse its established lifecycle.

Otherwise, maintain preparation as a non-posting selection.

Do not introduce a new persistent draft model
unless necessary and compatible with the existing architecture.

---

## 17. Source-Line Selection

Allow Billing Staff to select eligible source lines
for the current farmer bill.

### 17.1 Individual Selection

Each eligible row must have a selection control.

Requirements:

- Select using mouse or keyboard.
- Preserve the stable source line ID.
- Include the selected source in the authoritative preview.
- Remove the source from the preview when deselected.
- Preserve unrelated selections.

### 17.2 Select All

Support Select All where appropriate.

Clearly distinguish:

- Select all visible eligible rows.
- Select all eligible rows within the current filter.

Do not silently include unseen or unauthorized sources.

If results are paginated, clearly show how many
source lines are selected.

### 17.3 Selected Line Summary

Display:

- Number of selected source lines.
- Total selected billing weight.
- Total selected package quantity.
- Total selected gross vegetable value.
- Total selected commission.
- Total selected farmer entitlement.

Use authoritative service calculations.

---

## 18. Remove Selected Farmer Line Before Issuance — U12

Before a farmer bill is issued,
Billing Staff may remove a selected source line
from the current preparation.

### Example

Available Source Lines:

    Line 01:

    Buyer Bill: T-444444
    Farmer Entitlement: Rs.1,850

    Line 02:

    Buyer Bill: T-444445
    Farmer Entitlement: Rs.2,500

Initial Selection Total:

    Rs.4,350

Deselect Line 02.

Expected:

    Selected Entitlement: Rs.1,850

    Line 02 remains an existing source entitlement.

### Requirements

- Remove only the selected source from the preparation.
- Preserve the original buyer bill.
- Preserve the original finalized sale line.
- Preserve the original farmer entitlement.
- Preserve existing ledger entries.
- Preserve historical financial snapshots.
- Refresh the selected totals.

The deselected source remains eligible for a future farmer bill
if all other eligibility conditions are satisfied.

### Important

Removing a selected line from farmer bill preparation
is not the same as deleting a sale.

Do not:

- Delete the source buyer bill.
- Delete the original source sale line.
- Reverse the farmer entitlement.
- Reduce the farmer's overall financial liability.
- Reverse commission.
- Create a physical return.
- Create a refund.
- Create returned-stock records.

---

## 19. Source Correction and Return Boundary

A farmer may identify incorrect information
while reviewing the preparation.

Examples:

- Incorrect farmer.
- Incorrect vegetable.
- Incorrect weight.
- Incorrect price.
- Incorrect package quantity.

### Before Farmer Bill Issuance

If the original buyer sale has already been finalized,
its financial information must remain protected.

Billing Staff may deselect the affected source
from the current preparation.

Do not allow direct editing of the posted source sale
through the Farmer Bill popup.

### Source Correction

Actual correction of a posted source sale
must use the existing authorized correction workflow.

The redesigned correction workflow belongs to Phase 43I.

### Physical Return

A physical return is a separate financial and inventory event.

If vegetables have already been sold and the sale is posted,
a physical return requires a source-linked return operation.

The redesigned farmer return workflows belong to Phase 43J.

### Required Behaviour

Where the new correction or return action is unavailable:

- Display the appropriate restriction.
- Preserve the original source record.
- Allow safe deselection from the current preparation.
- Direct authorized users to an existing supported workflow,
  if one is available.

Do not implement an unsafe temporary correction mechanism.

---

## 20. Farmer Financial Calculation

Use the authoritative source sale calculations
established during buyer finalization.

Do not create another independent financial calculator.

### 20.1 Gross Vegetable Value

    Gross Vegetable Value =
        Original Net Billing Weight × Original Price per kg

### 20.2 Commission Amount

    Commission Amount =
        Original Net Billing Weight × Applied Commission per kg

### 20.3 Price After Commission

    Price After Commission =
        Original Price per kg - Applied Commission per kg

### 20.4 Farmer Entitlement

    Farmer Entitlement =
        Gross Vegetable Value - Commission
        - Other Approved Farmer Charges

Use the actual existing approved source entitlement amount.

If rounding or authorized adjustments exist,
use the authoritative stored financial values.

The formulas above explain the normal source calculation.

They must not override existing historical ledger amounts.

### Example

    Billing Weight: 10 kg

    Price per kg: Rs.200

    Applied Commission: Rs.15/kg

    Price After Commission: Rs.185/kg

    Gross Vegetable Value: Rs.2,000

    Commission Amount: Rs.150

    Farmer Entitlement: Rs.1,850

Expected Farmer Bill Source Values:

- Original billing weight: 10 kg.
- Original price: Rs.200/kg.
- Price after commission: Rs.185/kg.
- Gross vegetable value: Rs.2,000.
- Commission: Rs.150.
- Entitlement: Rs.1,850.

---

## 21. Commission Snapshot Preservation

The existing commission engine remains authoritative
when the source sale is originally calculated.

Farmer bill issuance must use the commission snapshot
already recorded on the source sale.

### Example

Original Buyer Sale:

    Billing Weight: 100 kg
    Price per kg: Rs.100
    Applied Commission: Rs.5/kg

Original Calculation:

    Gross Value: Rs.10,000
    Commission: Rs.500
    Farmer Entitlement: Rs.9,500

Commission configuration is later changed:

    New Commission: Rs.10/kg

Expected Farmer Bill:

    Original Commission: Rs.500
    Farmer Entitlement: Rs.9,500

Do not recalculate this existing source using Rs.10/kg.

### Requirements

- Preserve the original commission rate.
- Preserve the original rule reference.
- Preserve the original commission amount.
- Preserve the original source entitlement.
- Preserve existing historical reports.

Issuing a farmer bill must not recognize
the same commission a second time.

Do not reinterpret a historical source sale
using the current commission configuration.

---

## 22. Packaging and Weight Compatibility

Use the original finalized source sale's
approved packaging and billing weight.

### Tomato Box Example

Original Source Sale:

    Gross Weight: 25 kg

    Package Quantity: 1

    Deduction per Package: 4 kg

    Net Billing Weight: 21 kg

    Price per kg: Rs.100

    Buyer Packaging Rent: Rs.180

    Commission per kg: Rs.5

Expected Farmer Source:

    Net Billing Weight: 21 kg

    Gross Vegetable Value: Rs.2,100

    Commission: Rs.105

    Farmer Entitlement: Rs.1,995

### Requirements

- Preserve original gross weight where available.
- Preserve original package quantity.
- Preserve original weight deduction.
- Use the recorded net billing weight.
- Preserve historical package information.
- Preserve the original farmer entitlement.

Buyer packaging rent is not automatically
a deduction from the farmer's entitlement.

Do not deduct packaging weight again
when issuing the farmer bill.

Do not use the latest packaging rule
to recalculate an existing source sale.

Do not treat package quantity as money.

Do not fabricate unavailable historical package information.

---

## 23. Farmer Financial Precision and Rounding

Use the existing approved financial precision policy.

### Requirements

- Preserve precise historical source amounts.
- Preserve fractional weight values.
- Preserve fractional monetary amounts.
- Preserve original commission precision.
- Preserve original entitlement precision.
- Reconcile issued bill totals to the existing source liability.
- Apply any approved farmer document rounding only
  according to the established accounting contract.

Do not automatically apply buyer bill rounding
to farmer entitlements.

Do not create a second rounding adjustment
when the source obligation has already been posted.

If the farmer bill total differs from the source entitlement sum
because of a newly required rounding rule:

- Identify the approved accounting treatment.
- Preview the exact financial effect.
- Block issuance under that rule until approved.

Do not silently allocate rounding differences
to commission or farmer payments.

Preserve Phase 43A Decision 03 restrictions.

---

## 24. Vegetable Summary

Implement the Vegetable Summary area
at the bottom-left of Layout F.

Group selected source lines by the appropriate
stable vegetable identity.

### Example

Selected Sources:

| Vegetable | Weight | Bags |
|---|---:|---:|
| Carrot | 30 kg | 1 |
| Carrot | 20 kg | 1 |
| Tomato | 25 kg | 1 |
| Tomato | 15 kg | 1 |

Expected Summary:

| Vegetable | Total Weight | Total Bags |
|---|---:|---:|
| Carrot | 50 kg | 2 |
| Tomato | 40 kg | 2 |
| Grand Total | 90 kg | 4 |

### Requirements

- Group the selected source records.
- Display the correct vegetable type.
- Display total billing weight.
- Display total package quantity.
- Update when a source is selected or deselected.
- Preserve historical source records.

Do not combine different vegetable identities
merely because they have similar displayed names.

If different package types are present,
preserve their quantities and relevant distinctions.

The Vegetable Summary is a presentation of
the original source data.

It must not create new sales, stock records
or financial transactions.

---

## 25. Farmer Financial Summary

Implement the Farmer Financial Summary
at the bottom of Layout F.

### Required Fields

- Gross Vegetable Total.
- Total Commission.
- Other Approved Farmer Charges, where applicable.
- Farmer Entitlement.
- Total Package Quantity.
- Applied Advances.
- Other Allocated Payments.
- Remaining Payable.
- Available Unallocated Advances, separately where authorized.
- Today's Payment — Deferred.
- Payment Method — Deferred.
- Post-Payment Balance — Deferred.

### Example — New Unpaid Farmer Bill

    Gross Vegetable Total: Rs.10,000

    Total Commission: Rs.500

    Farmer Entitlement: Rs.9,500

    Applied Advances: Rs.0

    Other Payments: Rs.0

    Remaining Payable: Rs.9,500

### Example — Existing Partially Settled Farmer Bill

    Farmer Entitlement: Rs.200,000

    Applied Advances: Rs.50,000

    Other Payments: Rs.0

    Remaining Payable: Rs.150,000

Use the actual authoritative settlement information
from the existing service.

Do not assume that every previous payment is an advance.

Do not automatically subtract available unallocated advances
from an issued farmer bill.

Only amounts already allocated to the relevant obligation
may reduce its balance.

---

## 26. Advance Information Boundary

Farmer advance allocation belongs to Phase 43H.

Phase 43G may display existing authorized information.

Distinguish:

- Available unallocated farmer advance.
- Advance already applied to the selected obligation.
- Other allocated farmer payments.
- Remaining payable amount.

### Example

Existing farmer account:

    Unallocated Advance: Rs.1,000

    New Eligible Entitlement: Rs.9,500

Before allocating the advance:

    Farmer Bill Entitlement: Rs.9,500

    Available Unallocated Advance: Rs.1,000

    Bill Outstanding: Rs.9,500

Do not automatically display the outstanding as Rs.8,500
unless an authorized allocation actually exists.

Preserve any legitimate existing allocations
when the authoritative service returns them.

Phase 43G must not:

- Create a new advance.
- Apply an existing advance.
- Create an advance allocation.
- Create a second payout.
- Automatically settle a newly issued bill.

---

## 27. Farmer Bill Issuance Preconditions

Before issuing a farmer bill, verify:

- A valid farmer is selected.
- The farmer belongs to the active stall.
- At least one eligible source line is selected.
- Every selected source belongs to the same farmer.
- Every selected source belongs to the active stall.
- Every selected source comes from an eligible posted sale.
- Every selected source entitlement exists.
- Every selected source retains its original financial references.
- No selected source is already consumed incompatibly.
- No selected source has an unresolved financial conflict.
- The selected source versions remain current.
- The reviewed financial preview remains valid.
- The working date is authorized.
- The current staff has the existing required capability.
- The local service is available.
- Recovery and maintenance restrictions permit issuance.
- No unresolved issuance operation exists.

Reject incomplete or invalid requests.

Do not issue an empty farmer bill.

Do not silently remove invalid selected sources
and issue the remaining sources without confirmation.

---

## 28. Farmer Bill Review and Confirmation

Before issuance, display a clear
authoritative financial review.

Keep the review inside Layout F.

Do not open a second primary popup.

### Review Information

Display:

- Farmer short code and name.
- Selected source date or dates.
- Farmer bill issuance date.
- Number of selected source lines.
- Number of referenced buyer bills.
- Total vegetable weight.
- Total package quantity.
- Gross vegetable value.
- Commission total.
- Other approved charges.
- Farmer entitlement.
- Existing applicable allocations.
- Remaining payable amount.

### Example

    Farmer: SU — Sunil

    Selected Source Lines: 2

    Source Buyer Bills:
        T-444444
        T-444445

    Total Weight: 100 kg

    Total Packages: 4

    Gross Vegetable Total: Rs.10,000

    Commission: Rs.500

    Farmer Entitlement: Rs.9,500

    Payment Today: Rs.0

### Confirmation Actions

- Back to Preparation.
- Confirm Issue.

Do not automatically create a payment.

Do not allocate an official F number
before the issuance operation.

If financial values change during revalidation,
require a fresh review.

---

## 29. Atomic Farmer Bill Issuance

Reuse the existing authoritative Phase 24
farmer bill generation service.

Extend it only when necessary
for verified compatibility gaps.

### Required Logical Transaction Effects

Within the appropriate existing transaction boundary:

1. Validate staff session.
2. Validate device authorization.
3. Validate stall scope.
4. Validate required capability.
5. Validate service readiness.
6. Validate the selected farmer.
7. Validate the source selection.
8. Validate current source eligibility and versions.
9. Resolve authoritative original entitlement amounts.
10. Validate the confirmed financial preview.
11. Allocate the next official farmer bill number.
12. Create the official farmer bill.
13. Persist the selected farmer bill lines.
14. Preserve original buyer bill references.
15. Preserve original source sale line references.
16. Preserve original financial calculation snapshots.
17. Associate the existing source obligations with the farmer bill.
18. Record any existing approved ledger classification effects.
19. Persist required audit information.
20. Persist the required durable outbox events.
21. Persist the issuance operation result.
22. Commit the transaction.

These are logical responsibilities.

Use the actual existing domain model and transaction architecture.

Do not create unnecessary tables or ledger entries.

### Atomicity Requirements

If issuance fails before commit:

- No completed farmer bill remains.
- No orphan farmer bill line remains.
- No source is partially consumed.
- No duplicate liability remains.
- No invalid bill reference remains.
- No outbox event exists for an uncommitted farmer bill.

Document-number handling must follow
the existing transactional and recovery policy.

Do not reset existing document counters.

---

## 30. Farmer Entitlement Duplication Prevention

This is a critical financial safety requirement.

Farmer source entitlements are established
through the existing source sale financial model.

Issuing the Farmer Bill must not create
a second independent payable for the same entitlement.

### Example

Before Farmer Bill Issuance:

    Existing Source Entitlement: Rs.9,500

    Existing Farmer Obligation: Rs.9,500

After Farmer Bill Issuance:

    Farmer Bill: F-111111

    Issued Bill Entitlement: Rs.9,500

    Existing Farmer Obligation: Rs.9,500

Incorrect Result:

    Original Source Obligation: Rs.9,500

    Additional Farmer Bill Obligation: Rs.9,500

    Incorrect Total Payable: Rs.19,000

### Requirements

- Associate existing source entitlements safely.
- Reuse the existing ledger representation.
- Preserve the original source obligations.
- Prevent duplicate liability creation.
- Preserve existing allocations.
- Preserve existing opening balances.
- Reconcile the overall farmer account before and after issuance.

If the existing service uses ledger reclassification,
the net obligation must remain correct.

Do not post a second commission for the same sale.

Do not count issued and unissued representations
as two independent financial obligations.

---

## 31. Official Farmer Bill Number Generation

Reuse the existing farmer bill document-number sequence.

Original starting-number example:

    F-111111

This is an example starting reference.

It is not an instruction to reset an existing stall counter.

### Before Issuance

Display:

    Farmer Bill: Not Issued

Or use an existing nonfinancial preparation reference.

Do not fabricate a final F number.

### After Successful Issuance

Display the actual official number:

    Farmer Bill: F-111111

The actual value must come from the existing sequence.

### Requirements

- Allocate the official number through the local service.
- Preserve existing farmer bill numbering.
- Preserve existing historical F numbers.
- Prevent duplicate official numbers.
- Preserve the existing sequence scope.
- Preserve recovery and host-replacement safeguards.
- Do not allow manual number editing.
- Do not consume another F number during printing.
- Do not consume another F number during payment.
- Do not allocate a T number during farmer bill issuance.

---

## 32. Source-Line Linkage and Historical Snapshots

Each issued farmer bill line must retain
the source information required for future
payments, corrections, returns and reports.

Preserve the applicable:

- Farmer bill ID.
- Official F bill number.
- Farmer bill line ID.
- Farmer identity.
- Original buyer identity.
- Original buyer bill ID.
- Original T bill number.
- Original source sale line ID.
- Original source entitlement ID, where applicable.
- Original source sale date.
- Original vegetable identity.
- Original historical vegetable code and name.
- Original gross weight, where available.
- Original net billing weight.
- Original package quantity.
- Original package details.
- Original price per kilogram.
- Original commission rate.
- Original commission amount.
- Original farmer entitlement.
- Relevant approved source adjustments.
- Applicable original calculation references.

Use the existing immutable snapshot architecture.

Do not duplicate fields unnecessarily.

Do not substitute current master data
for missing historical information.

---

## 33. Issued Farmer Bill View

After successful issuance, Layout F must switch
to a read-only issued farmer bill mode.

### Grey Box Layout

    +--------------------------------------------------------------------+
    | FARMER BILL — ISSUED                                      Close   |
    +--------------------------------------------------------------------+
    | Bill No: F-111111 [Locked]                                        |
    | Farmer: SU - Sunil [Locked]                                       |
    | Issued Date: 2026-12-04 [Locked]                                  |
    | Status: UNPAID                                                    |
    +--------------------------------------------------------------------+
    | Buyer | Vegetable | kg | Price | Net Price | Gross | Commission   |
    |-------|-----------|----|-------|-----------|-------|--------------|
    | KA    | Carrot    | 50 | 100   | 95        | 5,000 | 250          |
    | NI    | Carrot    | 50 | 100   | 95        | 5,000 | 250          |
    +--------------------------------------------------------------------+
    | Original Buyer Bills: T-444444, T-444445                          |
    +--------------------------------------------------------------------+
    | Vegetable Summary         | Farmer Financial Summary              |
    | Carrot: 100 kg            | Gross Total: Rs.10,000                |
    | Bags: 4                   | Commission: Rs.500                   |
    |                           | Entitlement: Rs.9,500                 |
    |                           | Applied Advances: Rs.0                |
    |                           | Other Payments: Rs.0                  |
    |                           | Remaining: Rs.9,500                   |
    +--------------------------------------------------------------------+
    | Print Status: Not Printed                                         |
    | [ ] Vegetables and quantities verified with the farmer            |
    +--------------------------------------------------------------------+
    | Close | Print / Retry Print                                        |
    | Payment [Deferred] | Correction [Deferred] | Return [Deferred]     |
    +--------------------------------------------------------------------+

### Requirements

- Farmer identity is read-only.
- Official F number is read-only.
- Issuance date is read-only.
- Source financial values are read-only.
- Original source references are preserved.
- Source membership is read-only.
- Existing settlement status is displayed.
- Print status is displayed separately.
- Deferred operations remain unavailable.

Do not reopen an issued farmer bill
as an editable preparation.

---

## 34. Existing Farmer Settlement Status

Use the authoritative existing farmer settlement contract.

### 34.1 Unpaid

    Farmer Bill: F-111111

    Entitlement: Rs.200,000

    Allocated Settlements: Rs.0

    Remaining Payable: Rs.200,000

Display:

    UNPAID

### 34.2 Partially Paid

    Farmer Bill: F-111111

    Entitlement: Rs.200,000

    Allocated Settlements: Rs.50,000

    Remaining Payable: Rs.150,000

Display:

    PARTIALLY PAID

### 34.3 Fully Paid

    Farmer Bill: F-111111

    Entitlement: Rs.200,000

    Allocated Settlements: Rs.200,000

    Remaining Payable: Rs.0

Display:

    FULLY PAID

Use existing service definitions for other states,
including approved corrections and reversals.

Do not infer settlement status from printing.

Do not infer settlement status from unallocated advances.

Do not infer settlement status from buyer payments.

For a fully settled farmer bill:

- Display the original issued bill.
- Display existing authorized receipts.
- Preserve authorized document printing or reprinting.
- Do not expose another payment submission action.

New corrective workflows belong to Phase 43I.

---

## 35. Farmer Verification Before First Print

The approved design requires the farmer's vegetables
and quantities to be checked with the farmer
before the first farmer bill print.

Implement the verification control:

    [ ] Vegetables and quantities verified with the farmer.

### Requirements

- Display the selected farmer clearly.
- Display original vegetable types.
- Display original quantities.
- Display relevant source sale lines.
- Allow the operator to review discrepancies.
- Require explicit verification before first print.
- Do not preselect the verification checkbox.
- Preserve verification using the appropriate existing
  approved audit or document metadata contract.

### If a Discrepancy Is Found Before Issuance

Allow the operator to:

- Return to the preparation.
- Deselect the affected source line.
- Inspect the original source.
- Use an existing authorized correction path if available.

Do not directly modify a posted source sale.

### If a Discrepancy Is Found After Issuance

- Preserve the original issued farmer bill.
- Do not silently overwrite the issued document.
- Use the existing authorized correction mechanism.
- Defer the redesigned correction workflow to Phase 43I.

The verification checkbox does not authorize:

- Farmer payment.
- Advance allocation.
- Cheque handover.
- Financial correction.
- Financial reversal.

A failed verification must not result in
a false record that the farmer confirmed the information.

---

## 36. Farmer Bill Printing

Reuse the existing Phase 29 printing
and financial document services.

Do not introduce a second printer architecture.

### 36.1 Printing Sequence

    Prepare Farmer Bill
            |
            v
    Validate Selected Sources
            |
            v
    Issue Official Farmer Bill
            |
            v
    Confirm Farmer Verification
            |
            v
    Resolve Existing Financial Document
            |
            v
    Submit Authorized Print Job
            |
            v
    Display Print Result

Farmer verification may be completed during preparation
if it is bound to the exact issued source selection.

If the verified selection changes,
require verification again before first print.

Printing must use the issued financial document.

Do not print a preparation as an official farmer bill.

### 36.2 Farmer Bill Document

Preserve the applicable existing document information:

- Stall identity.
- Official F bill number.
- Farmer identity.
- Issuance date.
- Original buyer bill references.
- Vegetable information.
- Original billing weights.
- Original prices.
- Original commission amounts.
- Farmer entitlement.
- Existing allocated advances.
- Existing allocated payments.
- Remaining payable amount.
- Applicable document status.

Reuse the existing approved document template.

Preserve Sinhala text rendering.

Do not redesign unrelated printer templates.

### 36.3 Print Status

Use actual existing print-job states.

Possible presentation states:

- Not Printed.
- Pending.
- Printing.
- Printed.
- Failed.
- Unknown.

Printing status must remain separate from
farmer bill issuance and settlement status.

---

## 37. Farmer Print Failure and Safe Retry

A printer failure must not reverse
a successfully issued farmer bill.

### Example

    Farmer Bill: F-111111

    Financial Status: Issued — Unpaid

    Farmer Entitlement: Rs.9,500

    Print Status: Failed

Expected:

- The farmer bill remains issued.
- The official F number remains unchanged.
- The original source selection remains linked.
- The farmer entitlement remains unchanged.
- The farmer liability remains unchanged.
- A safe print retry is available.

### Retry Requirements

- Resolve the existing document.
- Resolve the existing print-job state.
- Retry the appropriate existing failed or pending job.
- Preserve the original official F number.
- Preserve the original document snapshot.

Do not issue another farmer bill to retry printing.

Do not create another entitlement.

Do not create another farmer payment.

If the printer outcome is uncertain,
use the existing safe resolution mechanism.

A deliberate later reprint must follow
the existing reprint policy.

Enhanced reprint workflows belong to Phase 43I.

---

## 38. Farmer Dashboard Integration

Refresh the relevant farmer Dashboard cards
after successful farmer bill issuance.

### 38.1 Before Issuance

Example:

    Farmer: SU

    Unissued Entitlement: Rs.9,500

The source obligation appears in the appropriate
authorized unissued entitlement presentation.

### 38.2 After Issuance

Example:

    Farmer: SU

    Farmer Bill: F-111111

    Status: Unpaid

    Outstanding: Rs.9,500

Expected:

- Issued source entitlements no longer appear
  as separately available unissued sources.
- The issued farmer bill appears in the unpaid card.
- The original source references remain preserved.
- The overall farmer obligation is not duplicated.

### 38.3 Farmer Card 01 — Paid to Farmers

Display existing allocated settlement amounts
for partially or fully settled farmer bills.

Issuing an unpaid farmer bill must not create
a new paid amount.

### 38.4 Farmer Card 02 — Remaining Payable

Display remaining balances for existing
partially settled farmer bills.

Use original F bill references.

### 38.5 Farmer Card 03 — Unpaid Farmers

Display:

- Issued unpaid farmer bills.
- Eligible unissued farmer entitlements.

Clearly distinguish these states.

Do not fabricate F numbers for unissued sources.

### 38.6 Exact Record Selection

Selecting an issued farmer bill must pass
its exact stable farmer bill ID.

Selecting an unissued entitlement must pass
the appropriate farmer and source context.

Do not automatically open the most recent farmer bill
merely because the short code matches.

---

## 39. Farmer Bill-to-Bill Foundation

The approved Layout F includes future settlement controls.

Prepare reusable read-only context for Phase 43H.

Where authorized, display:

- Current official farmer bill.
- Previous farmer bill references.
- Original bill amounts.
- Existing allocated settlements.
- Remaining amounts.
- Available unallocated advances.
- Authoritative farmer account context.

Do not implement allocation writes in Phase 43G.

### Deferred Example

    Farmer Entitlement: Rs.200,000

    Future Payment: Rs.50,000

    Future Remaining Payable: Rs.150,000

Phase 43H will implement the actual payment.

The remaining Rs.150,000 must retain
the original farmer bill reference.

Do not create another F bill to represent
the outstanding balance.

### Deferred Actions

- Select previous obligations for settlement.
- Enter payment allocations.
- Receive or apply advance.
- Pay farmer.
- Confirm cash or bank payment.
- Confirm cheque handover.
- Confirm payment and print receipt.

Do not expose functioning submission controls
for these new workflows.

---

## 40. Issuance Idempotency

Prevent duplicate farmer bill issuance.

Reuse the existing operation-ID
and idempotency mechanism.

### Example

    Farmer: SU

    Selected Source Lines: L-001, L-002

    Issuance Operation: OP-F001

    First Request: Successful

    Retry Request: OP-F001

Expected:

    Return the original issued Farmer Bill.

No second farmer bill is created.

### Requirements

- Preserve one logical issuance operation identity.
- Detect repeated requests.
- Return the existing authorized result when appropriate.
- Reject operation-ID reuse with different inputs.
- Prevent duplicate source inclusion.
- Prevent duplicate liability creation.
- Preserve original document numbers.
- Preserve authorization when resolving previous results.

Protect against:

- Double-clicking Issue.
- Holding Enter.
- Repeated confirmation.
- Renderer retry.
- Network timeout.
- Host-service restart.
- Concurrent terminal requests.

Client-side disabled buttons are not sufficient.

Use durable authoritative service protection.

---

## 41. Concurrent Farmer Bill Issuance

Two terminals may prepare farmer bills
using overlapping source selections.

### Example

    Terminal A:

    Farmer SU
    Selected Sources: L-001, L-002

    Terminal B:

    Farmer SU
    Selected Sources: L-002, L-003

Terminal A successfully issues:

    F-111111

Terminal B then attempts issuance.

Expected:

- L-002 is detected as already included.
- Terminal B receives a source-selection conflict.
- No duplicate source inclusion occurs.
- Terminal B's remaining valid selection is preserved.
- Current source eligibility is refreshed.
- The operator reviews the updated selection.
- A new valid issuance may be confirmed.

Do not silently issue only L-003
without operator review.

### Additional Concurrency Cases

Handle:

- Source corrected after preparation.
- Source reversed after preparation.
- Source adjusted through an existing return mechanism.
- Source consumed by another issuance.
- Farmer identity state changed.
- Staff authorization changed.
- Working-date restriction changed.
- Recovery readiness changed.

Perform authoritative source validation
inside the required transaction boundary.

---

## 42. Failed Issuance and Unknown Outcomes

Differentiate the following results.

### 42.1 Validation Failure

Expected:

- No farmer bill is issued.
- No new entitlement is created.
- Source records remain unchanged.
- Preparation selection remains visible.
- The actual validation error is displayed.

### 42.2 Transaction Failure

Expected:

- The transaction rolls back.
- No partial farmer bill remains.
- No source line is left partially consumed.
- No duplicate liability remains.
- Document numbering follows the existing safe policy.

### 42.3 Unknown Issuance Outcome

Example:

    The local service successfully issues the bill.

    The network disconnects before Desktop receives the result.

Expected:

- Preserve the original issuance operation ID.
- Do not assume issuance failed.
- Resolve the existing operation outcome.
- Retrieve the original issued farmer bill if committed.
- Prevent a second independent issuance request.

### 42.4 Secondary Operation Failure

Examples:

- Print failure.
- Dashboard refresh failure.
- Cloud synchronization failure.

Expected:

- The committed farmer bill remains issued.
- The original F number remains unchanged.
- Retry only the failed secondary operation.

---

## 43. Keyboard and Popup Behaviour

Preserve the Phase 43B popup and keyboard contracts.

### Keyboard Mapping

| Key | Function |
|---|---|
| F9 | Open Farmer Bill from Dashboard |
| Arrow Up | Select previous suggestion or row |
| Arrow Down | Select next suggestion or row |
| Enter | Confirm selected control |
| Space | Toggle selected source checkbox |
| Tab | Move to next accessible control |
| Shift + Tab | Move backwards |
| Esc | Close deepest active UI layer first |

### Preparation Mode

- Farmer field receives initial focus when opened using F9.
- Source selection is keyboard-accessible.
- Enter must respect the active suggestion list.
- Enter must not accidentally issue a farmer bill.
- Confirmation requires the intended focused action.

### Issuing Mode

- Prevent repeated submission.
- Prevent unsafe selection changes.
- Preserve the current operation identity.
- Resolve uncertain results before another issuance.

### Issued Mode

- Financial fields remain read-only.
- Unsupported payment actions remain unavailable.
- Authorized print controls remain accessible.

When opening an issued bill from a Dashboard card,
focus the appropriate available review or action control.

Future payment-field autofocus belongs to Phase 43H.

### Existing Shortcut Protection

Inspect the existing:

    billing-shortcuts.ts

Preserve all existing Ctrl-based shortcuts.

Do not change existing Cashier keyboard behaviour.

Do not open a second primary popup
using another function-key shortcut.

---

## 44. Maximum Three-Stage User Flows

### U11 — Farmer Bill Preparation and Issuance

    Step 01:

    Dashboard → F9 / Farmer Entitlement

    Step 02:

    Select Farmer, Date and Source Lines

    Step 03:

    Review and Confirm Issue

### U12 — Remove Source Selection

    Step 01:

    Open Farmer Bill Preparation

    Step 02:

    Deselect the Required Source Line

    Step 03:

    Save Selection, Where Supported, or Return

### Issued Farmer Bill Review

    Dashboard → Select Farmer Bill → Review

### Farmer Bill Printing

    Farmer Bill → Verify Vegetables and Quantities → Print

All standard workflows must remain within
a maximum of three navigation stages.

Multiple inputs inside the same popup
do not count as separate navigation stages.

Do not bypass validation or authorization
to satisfy the three-stage requirement.

---

## 45. Offline and Multi-Terminal Behaviour

Preserve the existing offline-first architecture.

### 45.1 Internet Unavailable

When the authoritative local host remains available
and existing authorization permits:

- Farmer selection remains available.
- Eligible source queries remain available.
- Farmer bill preparation remains available.
- Approved farmer bill issuance remains available.
- Local printing remains available where supported.
- Required synchronization events remain pending.

Do not require internet access for an operation
already supported by the local service.

### 45.2 LAN Host Unavailable

When the terminal cannot reach the local host:

- Display the connection failure.
- Preserve the current selection safely.
- Disable durable issuance.
- Do not issue an independent farmer bill.
- Do not allocate a terminal-side F number.
- Do not create a separate farmer ledger.

### 45.3 Host Reconnection

After reconnection:

- Revalidate staff authorization.
- Revalidate device authorization.
- Refresh service readiness.
- Refresh source eligibility.
- Resolve pending issuance outcomes.
- Refresh authoritative financial previews.

Do not resume financial submission
until the authoritative state is known.

---

## 46. Recovery and Maintenance Restrictions

Preserve existing financial readiness restrictions.

Inspect the existing service contracts, including:

    recovery_maintenance

Use the actual existing restriction values.

Farmer bill issuance must remain blocked when:

- Recovery maintenance prevents financial operations.
- The database cannot safely accept writes.
- Farmer bill numbering continuation is unsafe.
- The device is unauthorized.
- The staff session is unauthorized.
- The existing service readiness policy prohibits issuance.

Display the actual restriction reason.

Do not override service restrictions.

Do not bypass host-replacement or recovery safeguards.

Do not modify document-number recovery logic.

---

## 47. Database and Migration Safety

Prefer the existing farmer bill storage architecture.

Inspect migrations introduced during Phases 43C–43F.

Potential compatibility requirements include:

- Farmer source eligibility reference.
- Farmer source inclusion linkage.
- Farmer bill historical snapshot fields.
- Temporary farmer identity references.
- Issuance operation identity.
- First-print verification metadata.
- Required concurrency information.

These are conceptual requirements.

Do not automatically create new tables or columns.

### Migration Requirements

- Use the next available migration version.
- Preserve existing farmer IDs.
- Preserve existing buyer IDs.
- Preserve existing buyer bills.
- Preserve existing farmer source entitlements.
- Preserve existing farmer bills.
- Preserve existing financial allocations.
- Preserve advances and payments.
- Preserve historical commission snapshots.
- Preserve packaging snapshots.
- Preserve existing document counters.
- Preserve pending outbox events.
- Preserve foreign-key relationships.
- Preserve backup and recovery compatibility.

Do not reset the database.

Do not introduce destructive migrations.

Do not fabricate historical financial values.

---

## 48. Local Service Contracts

Reuse existing farmer bill and entitlement services.

Conceptual operation responsibilities:

| Operation | Purpose |
|---|---|
| Search farmers | Resolve authorized farmer identity |
| List eligible sources | Retrieve eligible posted sale lines |
| Read source line | Inspect authorized original source |
| Preview farmer bill | Calculate authoritative selected entitlement |
| Issue farmer bill | Create official farmer bill safely |
| Resolve issuance | Retrieve original operation outcome |
| Read farmer bill | Retrieve immutable issued document |
| Read settlement status | Retrieve authoritative existing balance |
| Read advance information | Retrieve authorized existing advance data |
| Confirm first-print verification | Preserve approved verification |
| Resolve print document | Retrieve existing issued document |
| Print farmer bill | Request authorized print operation |
| Retry print | Retry appropriate existing print job |

Use actual repository naming conventions.

### Conceptual Issuance Request

    {
      farmerId,
      selectedSourceLineIds,
      expectedSourceReferences,
      issuanceWorkingDate,
      approvedPreviewReference,
      operationId
    }

This is an illustrative request.

Do not force an incompatible shape onto existing callers.

### Conceptual Issuance Result

    {
      operationId,
      farmerBillId,
      farmerBillNumber,
      farmerId,
      issuedDate,
      linkedSourceLineIds,
      entitlementTotal,
      settledAmount,
      outstandingAmount,
      documentReference
    }

Return only authorized information.

Do not accept renderer-supplied entitlement totals
as authoritative financial values.

---

## 49. Cloud Synchronization Compatibility

Reuse the existing local outbox
and cloud ingestion architecture.

### Requirements

- Preserve official farmer bill IDs.
- Preserve official F numbers.
- Preserve farmer identities.
- Preserve original source sale line references.
- Preserve original buyer bill references.
- Preserve original farmer entitlement values.
- Preserve original financial calculation snapshots.
- Preserve required audit metadata.
- Preserve tenant isolation.
- Preserve event ordering.
- Preserve idempotent ingestion.
- Preserve existing pending events.

Farmer bill events must be processed consistently
with their original buyer sale and entitlement events.

Do not create cloud farmer bills
with unresolved source references.

Do not create duplicate cloud financial obligations.

### Internet Offline Example

    Farmer Bill: F-111111

    Local Status: Issued

    Cloud Sync: Pending

Expected:

- The locally issued farmer bill remains valid.
- The local Dashboard displays the authoritative result.
- The outbox retries safely.
- Cloud ingestion processes the logical issuance once.

Before production rollout, verify that the existing
cloud statements and financial reports reconcile.

Do not send unsupported financial events to production.

---

## 50. Backup and Recovery Compatibility

Verify that the existing backup architecture
preserves all required farmer bill records.

### Required Data

- Official farmer bills.
- Farmer bill lines.
- Original source sale references.
- Original buyer bill references.
- Farmer entitlement linkage.
- Original commission snapshots.
- Historical calculation snapshots.
- Issuance operation references.
- Official F counters.
- Pending outbox events.
- Financial documents.
- Print information according to existing policy.

### Restore Verification

After restoring an isolated development backup:

- Existing F numbers remain unchanged.
- Farmer bill source references remain valid.
- Farmer account balances reconcile.
- Historical financial documents remain reproducible.
- Source eligibility remains correct.
- Previously issued source lines are not duplicated.
- Document-number continuation remains safe.

Respect existing cloud-ahead recovery restrictions.

Do not perform destructive restore testing
against production data.

---

## 51. Existing Cashier and Legacy Compatibility

Preserve all existing Cashier functionality.

Verify:

- Existing Cashier Dashboard.
- Existing Cashier navigation.
- Existing Cashier keyboard shortcuts.
- Existing Cashier permissions.
- Existing farmer bill preparation workflows.
- Existing farmer bill issuance contracts.
- Existing farmer payment services.
- Existing advance services.
- Existing cheque services.
- Existing account statements.
- Existing outstanding balance calculations.
- Existing printing functionality.

### Shared Service Compatibility

When extending an existing shared service:

- Preserve existing valid request behaviour.
- Preserve existing financial calculation semantics.
- Preserve existing farmer bill records.
- Preserve existing source inclusion contracts.
- Introduce compatible version boundaries where required.
- Reject unsafe incompatible requests.

Do not remove existing authorized legacy settlement paths.

Do not create a separate farmer bill engine
for the new Billing Staff workspace.

### Feature Flag OFF

When the feature flag is disabled:

- Existing authorized workflows remain available.
- Existing issued farmer bills remain accessible.
- Existing financial records remain intact.
- Existing Cashier behaviour remains unchanged.

---

## 52. Common UI States

Reuse the Phase 43B common UI components.

| State | Expected Behaviour |
|---|---|
| Loading Farmers | Display loading state |
| No Matching Farmer | Display empty search result |
| Loading Sources | Disable premature issuance |
| No Eligible Sources | Explain no available source lines |
| Preparation Ready | Display eligible sources |
| Empty Selection | Disable issuance |
| Preview Loading | Prevent confirmation of incomplete totals |
| Preview Ready | Display authoritative entitlement values |
| Invalid Source | Explain source restriction |
| Already Issued Source | Identify consumed source |
| Stale Selection | Require updated source review |
| Issuing | Prevent duplicate submission |
| Issued | Display official farmer bill |
| Unpaid | Display current outstanding amount |
| Partially Paid | Display authoritative settlement |
| Fully Paid | Display completed settlement |
| Verification Required | Block first print until verified |
| Print Pending | Display existing print-job status |
| Print Failed | Offer safe print retry |
| Forbidden | Explain missing authorization |
| Host Unavailable | Block durable financial operations |
| Maintenance | Display existing restriction |
| Unknown Outcome | Resolve original operation |
| Deferred Payment | Keep new payment actions unavailable |

Do not represent failed source queries
as valid empty source lists.

Do not present unavailable amounts as confirmed zero values.

Do not present a prepared bill as officially issued.

---

## 53. Audit Requirements

Reuse existing audit conventions.

For successful farmer bill issuance, preserve
the appropriate existing audit information:

- Stall ID.
- Staff identity.
- Device identity.
- Farmer identity.
- Farmer bill ID.
- Official F number.
- Issuance operation ID.
- Selected source sale line IDs.
- Original T bill references.
- Issuance working date.
- Issuance timestamp.
- Original entitlement references.
- Applicable financial totals.
- Existing adjustment references.

For first-print verification, preserve applicable:

- Farmer bill reference.
- Verified source document or selection reference.
- Staff operator.
- Verification status.
- Verification timestamp.
- Existing print-job reference.

Use existing timestamp and audit conventions.

Display timestamps as required by the approved design.

Do not invent a farmer signature or confirmation record.

Do not expose secrets or unnecessary personal information.

---

## 54. Financial Safety Invariants

Phase 43G must guarantee:

1. One logical issuance creates one official farmer bill.
2. One successful issuance receives one valid F number.
3. Preparation does not allocate an official F number.
4. Only eligible source lines may be issued.
5. Every selected source belongs to the correct farmer.
6. Every selected source belongs to the active stall.
7. Original T bill references remain preserved.
8. Source financial values remain unchanged.
9. Original commission snapshots remain preserved.
10. Original package deductions are not applied twice.
11. Farmer source entitlements are not duplicated.
12. Farmer payable totals reconcile before and after issuance.
13. Source deselection does not reverse the original sale.
14. Issuance does not create an automatic farmer payment.
15. Issuance does not automatically apply advances.
16. Issuance does not create a cheque payment.
17. Issuance does not create a buyer bill.
18. Issuance does not update vegetable sale-price history.
19. Issued farmer bill values cannot be directly edited.
20. Concurrent issuance cannot duplicate source inclusion.
21. Printer failure cannot undo a committed farmer bill.
22. Print retry cannot issue another farmer bill.
23. Sync failure cannot undo local issuance.
24. Unauthorized financial operations are rejected.
25. Existing tenant isolation remains effective.
26. Existing historical financial records remain protected.

Use these invariants in automated regression tests.

---

## 55. User Flow Mapping

| ID | Functionality | Layout | Phase 43G Status |
|---|---|---|---|
| U11 | Prepare and issue farmer bill | F | Implement and verify |
| U12 | Remove source selection before issue | F | Implement and verify |
| U13 | Partial or full farmer payment | F/A | Deferred to 43H |
| U14 | Farmer Bill-to-Bill allocation | F/A | Deferred to 43H |
| U15 | Unallocated farmer advance | F/A | Deferred to 43H |
| U16 | Apply previous advance | F/A | Deferred to 43H |
| U17 | Farmer cheque handover | F/A | Deferred to 43H |
| U18 | Issued farmer bill correction | F/H/C | Deferred to 43I |
| U21 | Enhanced reprint workflow | H | Deferred to 43I |
| U25 | Farmer return before issuance | F/R | Deferred to 43J |
| U26 | Farmer return after partial payment | F/R | Deferred to 43J |
| U27 | Farmer return after full payment | F/R | Deferred to 43J |

Phase 43G completes U11 and U12.

Do not mark future settlement or return flows complete
merely because their source records are available.

---

## 56. Required Development Order

### Step 01 — Verify Dependencies

- Inspect Phase 43F implementation.
- Verify posted buyer sale references.
- Verify farmer source entitlement values.
- Verify existing source eligibility rules.
- Verify existing farmer bill capabilities.
- Review unresolved financial decisions.

### Step 02 — Inspect Existing Farmer Bill Service

- Locate existing source queries.
- Locate farmer bill generation.
- Locate F number allocation.
- Locate source-line inclusion protection.
- Locate existing ledger effects.
- Locate existing transaction boundaries.

### Step 03 — Implement Layout F

- Reuse Phase 43B popup shell.
- Implement F9.
- Implement farmer selector.
- Implement date filtering.
- Implement eligible source table.
- Implement preparation and issued modes.

### Step 04 — Implement Source Selection

- Select eligible sources.
- Deselect selected sources.
- Inspect original source references.
- Preserve stable IDs.
- Implement source-selection validation.

### Step 05 — Implement Financial Preview

- Display original billing weights.
- Display original prices.
- Display original commission.
- Display price after commission.
- Display vegetable totals.
- Display package totals.
- Display authoritative entitlement.

### Step 06 — Integrate Farmer Bill Issuance

- Validate selected sources.
- Validate the reviewed preview.
- Reuse authoritative issuance service.
- Allocate the official F number.
- Preserve source linkage.
- Prevent duplicate entitlements.

### Step 07 — Implement Issued Farmer Bill View

- Read-only issued document.
- Original T references.
- Existing settlement status.
- Existing advance information.
- Deferred payment controls.

### Step 08 — Implement Printing

- Farmer verification before first print.
- Existing financial document.
- Existing print service.
- Separate print status.
- Safe print retry.

### Step 09 — Integrate Dashboard

- Refresh eligible unissued entitlements.
- Display newly issued farmer bill.
- Preserve exact record selection.
- Prevent duplicate financial presentation.

### Step 10 — Verify Safety and Compatibility

- Idempotency.
- Concurrent source inclusion.
- Transaction rollback.
- Offline behaviour.
- Existing authorization.
- Cashier compatibility.
- Synchronization.
- Backup and recovery.

### Step 11 — Test and Validate

- Execute Phase 43G tests.
- Execute affected existing regression tests.
- Update the traceability matrix.
- Record remaining blockers.
- Establish readiness for Phase 43H.

---

## 57. Phase 43G Test Cases

Use a dedicated development or QA stall.

Use synthetic financial records.

Do not perform destructive testing against production data.

Preserve existing master roadmap test identifiers
where already defined.

Map the following detailed tests to the existing tracker
without replacing previously recorded test results.

### G01 — Farmer Bill Preparation and Issuance (U11)

Prepare a finalized buyer sale:

    Buyer: KA
    Farmer: SU
    Vegetable: Carrot
    Net Billing Weight: 10 kg
    Price: Rs.200/kg
    Commission: Rs.15/kg
    Packaging Rent: Rs.0

Expected Source:

    Gross Vegetable Value: Rs.2,000
    Commission: Rs.150
    Farmer Entitlement: Rs.1,850

Steps:

1. Enable the Billing Staff workspace.
2. Sign in as authorized Billing Staff.
3. Press F9.
4. Select Farmer SU.
5. Select the appropriate source date.
6. Locate the eligible source line.
7. Select the source line.
8. Review the authoritative totals.
9. Confirm Issue.
10. Inspect the issued farmer bill.
11. Inspect the farmer account balance.

Expected Result:

- Eligible source line is displayed.
- Original T bill reference is preserved.
- Original commission is Rs.150.
- Farmer entitlement is Rs.1,850.
- One official F bill number is allocated.
- Issued bill contains the selected source.
- Farmer obligation remains Rs.1,850 for this fixture.
- No duplicate entitlement is created.
- No payment is created.

---

### G02 — Remove Source Selection Before Issuance (U12)

Prepare two eligible source entitlements:

    Source 01: Rs.1,850
    Source 02: Rs.2,500

Initial selected total:

    Rs.4,350

Steps:

1. Open Farmer Bill preparation.
2. Select both sources.
3. Deselect Source 02.
4. Review the updated preview.
5. Issue the farmer bill using Source 01.
6. Search the remaining eligible source lines.

Expected Result:

- Selected entitlement becomes Rs.1,850.
- Issued farmer bill contains only Source 01.
- Source 02 remains available if still eligible.
- Original buyer sales remain unchanged.
- Original overall farmer obligation remains Rs.4,350.
- No financial reversal or return is created.

---

### G03 — Multiple Buyer Bills for One Farmer

Prepare valid source lines from:

    T-444444
    T-444445
    T-444446

All source lines belong to Farmer SU.

Steps:

1. Open Layout F.
2. Select Farmer SU.
3. Select all three eligible sources.
4. Issue one farmer bill.
5. Inspect its source references.

Expected Result:

- One official farmer bill is created.
- All selected original T references remain preserved.
- Each source is included once.
- The total entitlement matches the selected sources.
- Unrelated farmer sources remain unchanged.

---

### G04 — Original Commission Snapshot

Prepare a finalized source sale:

    Net Weight: 100 kg
    Price: Rs.100/kg
    Original Commission: Rs.5/kg

Expected original values:

    Gross: Rs.10,000
    Commission: Rs.500
    Entitlement: Rs.9,500

Steps:

1. Record the original source values.
2. Change the current commission configuration to Rs.10/kg
   through an existing authorized test workflow.
3. Prepare a farmer bill using the original source.
4. Issue the farmer bill.

Expected Result:

- Original commission remains Rs.500.
- Original farmer entitlement remains Rs.9,500.
- Current commission configuration does not alter the old source.
- Historical commission reports remain correct.
- No duplicate commission posting occurs.

---

### G05 — Original Packaging and Weight Snapshot

Prepare an approved finalized Tomato Box source:

    Gross Weight: 25 kg
    Package Quantity: 1
    Deduction: 4 kg
    Net Billing Weight: 21 kg
    Price: Rs.100/kg
    Buyer Packaging Rent: Rs.180
    Commission: Rs.5/kg

Expected:

    Farmer Gross Value: Rs.2,100
    Commission: Rs.105
    Farmer Entitlement: Rs.1,995

Steps:

1. Open the farmer source.
2. Inspect historical package information.
3. Prepare the farmer bill.
4. Issue the farmer bill.

Expected Result:

- Billing weight remains 21 kg.
- Farmer gross value remains Rs.2,100.
- Commission remains Rs.105.
- Farmer entitlement remains Rs.1,995.
- Buyer packaging rent is not deducted again.
- Package weight is not deducted again.

Execute successful posting fixtures only when
the applicable financial rules are approved.

---

### G06 — Farmer Entitlement Duplication Prevention

Steps:

1. Record an existing source entitlement of Rs.9,500.
2. Record the farmer's authoritative account balance.
3. Issue a farmer bill for that source.
4. Inspect issued and unissued obligation projections.
5. Compare the overall account balance.

Expected Result:

    Before Issuance: Rs.9,500

    After Issuance: Rs.9,500

- The original obligation is not duplicated.
- Issued and unissued projections reconcile.
- No second commission is posted.
- No additional cash movement occurs.

---

### G07 — Duplicate Farmer Bill Issuance

Steps:

1. Prepare one valid source selection.
2. Submit issuance.
3. Retry using the same operation ID.
4. Submit another operation using the same consumed source.

Expected Result:

- Exactly one valid farmer bill exists.
- Original F number remains unchanged.
- Duplicate requests resolve safely.
- The source cannot be issued twice.
- No duplicate payable is created.

---

### G08 — Concurrent Overlapping Source Selection

Prepare:

    Terminal A: L-001, L-002

    Terminal B: L-002, L-003

Steps:

1. Open Layout F on both authorized terminals.
2. Prepare overlapping source selections.
3. Confirm issuance on Terminal A.
4. Attempt issuance on Terminal B.
5. Refresh Terminal B.
6. Review and confirm a new valid remaining selection.

Expected Result:

- Overlapping source L-002 cannot be consumed twice.
- Terminal B receives a clear conflict.
- No silent partial issuance occurs.
- Remaining source L-003 remains available if eligible.
- No duplicate entitlement is created.
- Document numbering remains safe.

---

### G09 — Invalid Source Eligibility

Attempt to issue a farmer bill containing:

- An unposted buyer draft line.
- A source belonging to another farmer.
- A source belonging to another stall.
- An already issued source.
- A nonexistent source.
- An invalidated source.
- A source with unresolved financial conflicts.
- An unsupported temporary farmer identity.

Expected Result:

- Invalid sources are rejected.
- No partial farmer bill is issued.
- No duplicate entitlement is created.
- No unauthorized records are exposed.
- Original source records remain unchanged.

---

### G10 — Farmer and Date Filtering

Steps:

1. Prepare finalized sources for two farmers.
2. Include eligible sources from different working dates.
3. Open Layout F.
4. Select the first farmer.
5. Change the source-date filter.
6. Select the second farmer.

Expected Result:

- Only authorized sources for the selected farmer appear.
- Source dates are displayed correctly.
- Old unissued sources remain discoverable where supported.
- Changing farmers does not retain invalid previous selections.
- Original source dates remain unchanged.

---

### G11 — Vegetable Summary

Prepare:

    Carrot: 30 kg, 1 bag
    Carrot: 20 kg, 1 bag
    Tomato: 25 kg, 1 bag
    Tomato: 15 kg, 1 bag

Expected:

    Carrot: 50 kg, 2 bags

    Tomato: 40 kg, 2 bags

    Total: 90 kg, 4 bags

Steps:

1. Select all four sources.
2. Inspect the vegetable summary.
3. Deselect one source.
4. Inspect the updated summary.

Expected Result:

- Grouped vegetable quantities are correct.
- Package quantities are correct.
- Summary reflects the current selection.
- Original source records remain unchanged.

---

### G12 — Farmer First-Print Verification

Steps:

1. Prepare and issue a farmer bill.
2. Attempt first print without farmer verification.
3. Review vegetables and quantities.
4. Confirm the verification checkbox.
5. Request the first print.

Expected Result:

- First print requires the approved verification.
- Verification is not automatically selected.
- Verified source references match the issued document.
- Existing approved verification information is preserved.
- Original financial records remain unchanged.
- No payment is created by verification or printing.

---

### G13 — Printer Failure and Retry

Steps:

1. Issue a synthetic farmer bill.
2. Complete the required first-print verification.
3. Simulate printer failure.
4. Inspect the farmer bill and financial records.
5. Restore printer availability.
6. Retry the appropriate existing print job.

Expected Result:

- Farmer bill remains issued.
- Original F number remains unchanged.
- Source records remain linked.
- Farmer obligation remains unchanged.
- Print status is displayed separately.
- Retrying print does not issue another farmer bill.
- No farmer payment is created.

---

### G14 — Existing Advance and Settlement Display

Prepare existing authorized fixtures:

Case A:

    Entitlement: Rs.9,500
    Unallocated Advance: Rs.1,000
    Applied Advance: Rs.0

Expected:

    Bill Outstanding: Rs.9,500

Case B:

    Entitlement: Rs.9,500
    Applied Advance: Rs.1,000
    Other Allocated Payment: Rs.500

Expected:

    Remaining Payable: Rs.8,000

Use existing authorized settlement services
or established financial fixtures to prepare Case B.

Phase 43G itself must not create these allocations.

Verify:

- Unallocated advances are displayed separately.
- Applied advances are not deducted twice.
- Existing payments are represented correctly.
- No new payout or allocation is created by opening the bill.

---

### G15 — Issued Farmer Bill Read-Only Protection

Steps:

1. Open an existing issued farmer bill.
2. Attempt to modify the farmer identity.
3. Attempt to modify source weight.
4. Attempt to modify commission.
5. Attempt to remove an issued source line.
6. Attempt a direct unauthorized mutation
   using the existing service test infrastructure.

Expected Result:

- Issued financial values remain read-only.
- Source membership remains protected.
- Unauthorized mutations are rejected.
- Existing authorized correction workflows remain separate.
- Historical documents remain unchanged.

---

### G16 — Dashboard Unissued-to-Issued Transition

Steps:

1. Prepare an eligible farmer source entitlement.
2. Open the Farmer Unpaid card.
3. Select the unissued entitlement.
4. Issue the farmer bill.
5. Refresh the Dashboard.
6. Open the newly issued farmer bill.

Expected Result:

- The consumed source is no longer shown as independently unissued.
- The issued F bill appears in the unpaid card.
- The correct farmer and bill ID are preserved.
- Overall farmer liability is not duplicated.
- No paid amount appears unless an actual allocation exists.

---

### G17 — Unknown Issuance Outcome

Steps:

1. Submit a valid farmer bill issuance.
2. Simulate connection loss after commit
   but before the client receives the result.
3. Reconnect the terminal.
4. Resolve the original issuance operation.

Expected Result:

- Original issued farmer bill is recovered.
- Original F number remains unchanged.
- No second farmer bill is issued.
- No duplicate entitlement is created.
- Dashboard reflects the authoritative result.

---

### G18 — Atomic Transaction Rollback

Use existing financial failure-injection infrastructure.

Simulate failures during:

- Farmer bill creation.
- Farmer bill line persistence.
- Source linkage.
- Existing ledger classification.
- Audit persistence.
- Outbox persistence.

Expected Result:

- No partial farmer bill remains.
- No source line remains partially consumed.
- No orphan financial references exist.
- No duplicate obligation remains.
- No uncommitted financial event is uploaded.
- Document numbering follows the existing safe contract.

---

### G19 — Temporary Farmer Financial Identity

Execute only if temporary farmer financial linkage
is approved and supported.

Steps:

1. Prepare a valid posted source for a temporary farmer.
2. Resolve the same temporary identity.
3. Open Farmer Bill preparation.
4. Select the source.
5. Issue the farmer bill.
6. Inspect historical identity references.

Expected Result:

- Stable temporary identity is preserved.
- No fake permanent farmer is created.
- No orphan financial reference exists.
- Original historical codes remain available.
- Source entitlement is not duplicated.

If unsupported:

- Issuance remains blocked.
- Original source records remain recoverable.
- Positive integration test is recorded as BLOCKED.

---

### G20 — Internet Offline Farmer Bill Issuance

Steps:

1. Start an authorized local host and terminal.
2. Disconnect internet while maintaining LAN.
3. Open Layout F.
4. Select a valid farmer source.
5. Issue the farmer bill.
6. Restore internet connectivity.
7. Verify synchronization.

Expected Result:

- Approved local issuance works without internet.
- Official numbering remains safe.
- Local financial data remains authoritative.
- Sync status remains separate.
- Cloud ingestion does not duplicate the issuance.

---

### G21 — LAN Host Failure and Recovery Restrictions

Steps:

1. Open a valid farmer bill preparation.
2. Disconnect the terminal from the authoritative host.
3. Attempt issuance.
4. Restore host connectivity.
5. Apply an existing isolated recovery restriction.
6. Attempt another issuance.

Expected Result:

- Unsafe writes are blocked.
- No terminal-side F number is generated.
- Current selection remains protected.
- Recovery restrictions remain effective.
- No unauthorized financial record is created.

---

### G22 — Authorization and Tenant Isolation

Steps:

1. Sign in without the required issuance capability.
2. Attempt farmer bill issuance.
3. Attempt direct unauthorized service requests.
4. Attempt to include another stall's source line.
5. Attempt to read another stall's issued farmer bill.

Expected Result:

- Unauthorized issuance is rejected.
- Cross-stall access is rejected.
- No new capability is granted.
- No unauthorized financial data is exposed.
- Existing tenant boundaries remain effective.

---

### G23 — Synchronization and Report Reconciliation

Steps:

1. Record the existing farmer account baseline.
2. Issue a valid synthetic farmer bill.
3. Inspect local source and document relationships.
4. Synchronize through the existing outbox worker.
5. Inspect the cloud farmer bill.
6. Compare local and cloud statements at a matching cutoff.
7. Retry synchronization.

Expected Result:

- Original F and T references remain preserved.
- Cloud issuance is processed once.
- Local and cloud farmer balances reconcile.
- Farmer entitlement is not duplicated.
- Existing commission reports remain correct.

---

### G24 — Backup and Restore

Steps:

1. Prepare valid issued farmer bills.
2. Preserve their original source references.
3. Create and verify an isolated development backup.
4. Restore it into a disposable environment.
5. Reopen issued farmer bills.
6. Query remaining eligible sources.
7. Verify existing safe document numbering.

Expected Result:

- Original issued farmer bills remain available.
- Original F numbers remain unchanged.
- Original source relationships remain valid.
- Previously issued sources are not duplicated.
- Existing farmer balances reconcile.
- Recovery safeguards remain effective.

---

### G25 — Cashier and Feature Flag Regression

Steps:

1. Enable the Billing Staff workspace.
2. Verify the new Farmer Bill popup.
3. Sign in using the existing Cashier role.
4. Test original navigation and keyboard shortcuts.
5. Execute an existing authorized legacy farmer workflow.
6. Disable the Billing Staff workspace feature flag.
7. Verify existing authorized screens.

Expected Result:

- Cashier UI remains unchanged.
- Cashier shortcuts remain unchanged.
- Existing farmer billing remains operational.
- Existing payment and advance services remain operational.
- No new capability is granted.
- Issued financial records remain accessible.

---

### G26 — No Automatic Payment Regression

Steps:

1. Record existing farmer payments.
2. Record existing advances and allocations.
3. Prepare a valid farmer bill.
4. Issue the bill.
5. Complete first-print verification.
6. Print the issued bill.
7. Compare payment and advance records.

Expected Result:

- No farmer payout is created.
- No buyer payment is created.
- No advance is created.
- No advance allocation is created.
- No cheque is created.
- No cash or bank movement is created.
- Existing allocated amounts remain unchanged.

---

### G27 — Farmer Bill Numbering

Steps:

1. Record the existing farmer bill counter.
2. Open and close a farmer preparation.
3. Select and deselect sources.
4. Execute calculation previews.
5. Issue one valid farmer bill.
6. Retry issuance.
7. Print and retry printing.

Expected Result:

- Preparation does not consume an F number.
- Preview does not consume an F number.
- Successful issuance receives the next valid F number.
- Issuance retry does not allocate another F number.
- Print retry does not allocate another F number.
- Existing buyer bill numbering remains unaffected.

---

### G28 — Performance and Capacity

Use the established Phase 43 workload.

Verify:

- Farmer lookup performance.
- Eligible source-query performance.
- Large source-line table rendering.
- Source selection responsiveness.
- Preview calculation performance.
- Farmer bill issuance latency.
- Concurrent terminal issuance.
- Dashboard refresh.
- Print-job creation.
- Outbox processing.
- Database contention.

Expected Result:

- Existing performance requirements remain satisfied.
- No unbounded source loading occurs.
- No uncontrolled query traffic occurs.
- Financial correctness remains protected under load.
- No duplicate source inclusion occurs.
- Measurements are recorded against the existing baseline.

---

## 58. Required Regression Testing

Discover and use actual repository test commands.

Execute applicable checks:

- Lint.
- Type checking.
- Unit tests.
- Integration tests.
- Desktop build.
- Local service build.
- Shared contract tests.
- Farmer management tests.
- Buyer finalization tests.
- Farmer source entitlement tests.
- Farmer bill generation tests.
- Commission calculation tests.
- Packaging calculation tests.
- Financial precision tests.
- Farmer ledger tests.
- Farmer statement tests.
- Existing payment allocation tests.
- Existing advance tests.
- Existing cheque tests.
- Document-number tests.
- Printing tests.
- Idempotency tests.
- Transaction rollback tests.
- LAN concurrency tests.
- Authorization tests.
- Tenant isolation tests.
- Database migration tests.
- Existing report reconciliation tests.
- Synchronization tests.
- Backup and recovery tests.
- Cashier regression tests.
- Applicable Phase 41–43 performance tests.

Do not change existing test expectations
merely to hide a regression.

Record pre-existing failures separately
from newly introduced failures.

---

## 59. Simple Developer Smoke Test

This smoke test verifies the minimum foundation
before starting Phase 43H.

It does not replace full Phase 43G acceptance.

### Setup

1. Start the existing local stall service.
2. Apply required migrations through existing startup commands.
3. Enable the Billing Staff workspace:

       $env:POLIVO_BILLING_STAFF_WORKSPACE = "1"

4. Start or restart Desktop.
5. Sign in as the intended authorized local Billing Staff user.
6. Verify the existing farmer bill issuance capability.
7. Ensure a valid finalized buyer sale exists.

Use a dedicated development or QA stall.

Use only approved financial calculation paths.

### Smoke 01 — Prepare a Source Buyer Bill

Create and finalize a synthetic buyer bill
using the Phase 43F workflow.

    Buyer: KA
    Farmer: SU
    Vegetable: Carrot
    Net Weight: 10 kg
    Price: Rs.200/kg
    Rent: Rs.0

Expected using the confirmed example commission:

    Buyer Bill Total: Rs.2,000
    Commission: Rs.150
    Farmer Entitlement: Rs.1,850

Record the actual T bill number.

### Smoke 02 — Open Farmer Bill

1. Return to the Dashboard.
2. Press F9.
3. Enter Farmer SU.
4. Select the appropriate date.

Expected:

- Layout F opens.
- Dashboard remains visible.
- Original source line appears.
- Original T number is correct.
- Entitlement is Rs.1,850.
- No official F number exists yet.

### Smoke 03 — Select and Deselect

1. Select the eligible source.
2. Verify the entitlement total.
3. Deselect the source.
4. Verify the selected total is empty or zero
   according to the existing presentation contract.
5. Select the source again.

Expected:

- Source selection updates the preview.
- Original buyer sale remains unchanged.
- Original entitlement remains unchanged.

### Smoke 04 — Issue Farmer Bill

1. Review the selected source.
2. Confirm Issue.
3. Inspect the official farmer bill.

Expected:

    Farmer Entitlement: Rs.1,850

    New Payment: Rs.0

    Outstanding: Rs.1,850

Verify:

- One valid F number is generated.
- Original T reference is preserved.
- Farmer entitlement is not duplicated.
- Issued fields are read-only.

### Smoke 05 — Dashboard and Printing

1. Return to the Dashboard.
2. Find the issued unpaid farmer bill.
3. Reopen the exact F bill.
4. Verify vegetables and quantities.
5. Test the existing first-print operation
   using supported test equipment.

Expected:

- Issued bill appears correctly.
- Consumed source does not appear as independently unissued.
- Financial status remains unchanged by printing.
- Failed printing can be retried safely.

If printer hardware is unavailable,
record the live printer test as NOT RUN.

### Smoke 06 — Payment Boundary

Verify the relevant authorized service data.

Expected:

- No farmer payout was created.
- No advance was created.
- No advance allocation was created.
- No cheque was created.
- The original F bill remains available for future settlement.

### Smoke Completion

Record the actual smoke results.

Return the development feature flag to OFF
when the new workspace is not being tested.

Do not mark full LAN, cloud synchronization,
backup, printer or performance acceptance as PASS
unless the corresponding tests were executed.

---

## 60. Full Manual QA Checklist

### Farmer Bill Popup

- [ ] F9 opens Layout F.
- [ ] Dashboard remains visible behind the popup.
- [ ] Farmer field receives appropriate focus.
- [ ] Only one primary popup is active.
- [ ] Farmer short-code search works.
- [ ] Date filtering works.
- [ ] Original source dates remain correct.

### Source Validation

- [ ] Eligible posted sale lines are displayed.
- [ ] Unposted buyer drafts are excluded.
- [ ] Other farmers' sources are excluded.
- [ ] Cross-stall sources are excluded.
- [ ] Already consumed sources are excluded.
- [ ] Original T numbers are displayed.
- [ ] Source selection uses stable identifiers.
- [ ] Invalid source selections are rejected.

### Farmer Calculations

- [ ] Original billing weight is correct.
- [ ] Original price is correct.
- [ ] Price after commission is correct.
- [ ] Gross vegetable value is correct.
- [ ] Original commission is correct.
- [ ] Farmer entitlement is correct.
- [ ] Packaging deduction is not applied twice.
- [ ] Buyer packaging rent is not incorrectly deducted.
- [ ] Vegetable summary is correct.
- [ ] Package quantity summary is correct.
- [ ] Approved financial precision is preserved.

### Preparation

- [ ] Individual source selection works.
- [ ] Source deselection works.
- [ ] Selected totals update correctly.
- [ ] Deselected sources remain financially intact.
- [ ] Original buyer bills remain unchanged.
- [ ] Empty source selection cannot be issued.
- [ ] Preparation does not consume an official F number.

### Issuance

- [ ] Farmer bill review is accurate.
- [ ] One valid F number is allocated.
- [ ] Original source links are preserved.
- [ ] Farmer obligation is not duplicated.
- [ ] Duplicate issuance is prevented.
- [ ] Concurrent source conflicts are handled.
- [ ] Failed issuance leaves no partial financial records.
- [ ] Unknown outcomes resolve safely.

### Issued Farmer Bill

- [ ] Farmer identity is read-only.
- [ ] Official F number is read-only.
- [ ] Original source values are read-only.
- [ ] Unpaid status is authoritative.
- [ ] Partial settlement status is authoritative.
- [ ] Fully paid status is authoritative.
- [ ] Existing advance information is represented correctly.
- [ ] Unallocated advances remain separate.

### Printing

- [ ] First-print verification is required.
- [ ] Verification is not preselected.
- [ ] Existing farmer document is used.
- [ ] Printer failure preserves the issued bill.
- [ ] Print retry uses the original bill or job.
- [ ] Printing does not consume another F number.
- [ ] Printing does not create a payment.

### Dashboard

- [ ] Unissued entitlements remain distinguishable.
- [ ] Issued unpaid bills appear correctly.
- [ ] Consumed sources are not counted twice.
- [ ] Exact farmer bill selection works.
- [ ] Existing partial and paid cards remain correct.
- [ ] Original bill references remain unchanged.

### Security and Integration

- [ ] Existing staff permissions remain unchanged.
- [ ] Existing Cashier functionality remains operational.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Tenant isolation remains effective.
- [ ] Offline behaviour remains correct.
- [ ] LAN host failure is handled safely.
- [ ] Recovery restrictions remain effective.
- [ ] Synchronization remains compatible.
- [ ] Backup and restore remain operational.
- [ ] Existing financial reports reconcile.
- [ ] Feature flag remains disabled by default.

### Financial Boundary

- [ ] No automatic farmer payment.
- [ ] No automatic buyer payment.
- [ ] No automatic advance.
- [ ] No automatic advance allocation.
- [ ] No automatic cheque handover.
- [ ] No duplicate commission posting.
- [ ] No duplicate farmer liability.
- [ ] No unintended price-history changes.

---

## 61. Business Decision Register

Review and update the existing Phase 43A decision register.

Do not introduce competing decision IDs.

### Decision 01 — Role and Capability Boundary

Verify:

- Existing farmer bill issuance capability.
- Existing source-line read permissions.
- Existing farmer balance access.
- Existing farmer document printing permissions.
- Deferred payment permissions.

### Decision 02 — Packaging Rules

Verify:

- Original packaging snapshot compatibility.
- Original gross and net weight interpretation.
- Buyer-side rent treatment.
- Historical package information.

Do not recalculate posted sources using current rules.

### Decision 03 — Financial Precision and Rounding

Verify:

- Farmer entitlement precision.
- Commission precision.
- Farmer bill aggregation.
- Approved farmer document rounding, if applicable.
- Existing ledger reconciliation.

### Source Eligibility and Inclusion

Verify:

- Existing source eligibility policy.
- Already consumed source detection.
- Historical unissued entitlement handling.
- Source corrections and reversals.
- Cross-date selection behaviour.
- Existing source adjustment representation.

### First-Print Verification

Verify:

- Required verification timing.
- Appropriate persistent audit or document metadata.
- Behaviour after source selection changes.
- Existing printing permission requirements.
- Existing print retry behaviour.

### Temporary Farmer Financial Identity

Verify:

- Stable identity support.
- Financial source linkage.
- Farmer bill compatibility.
- Existing statements.
- Synchronization.
- Backup and recovery.

Do not silently invent missing business or accounting policies.

Keep affected functionality unavailable
until the necessary decisions are resolved.

---

## 62. QA Evidence Requirements

For every executed test, record:

- Test case ID.
- Related user flow ID.
- Git commit SHA.
- Environment.
- Local database migration version.
- Cloud database version, where applicable.
- Test stall.
- Staff role and identity.
- Terminal identifier.
- Farmer identity ID.
- Original buyer bill IDs.
- Original T numbers.
- Original source sale line IDs.
- Farmer source entitlement references.
- Selected source IDs.
- Farmer bill ID.
- Official F number.
- Issuance operation ID.
- Expected financial values.
- Actual financial values.
- Existing ledger references.
- Existing outbox references.
- First-print verification reference.
- Financial document reference.
- Print-job reference.
- Screenshot or log reference.
- PASS / FAIL / BLOCKED / NOT RUN.
- Relevant defect or blocker.
- Retest result.

Do not mark unexecuted tests as PASS.

Distinguish:

- Automated domain verification.
- Local service integration verification.
- Live Desktop verification.
- Live LAN verification.
- Live printing verification.
- Cloud synchronization verification.
- Backup and recovery verification.
- Full financial acceptance.

---

## 63. Required Deliverables

Follow existing repository documentation conventions.

Create or update documents equivalent to:

1. phase-43g-implementation-summary.md
2. phase-43g-farmer-bill-workflow.md
3. phase-43g-source-eligibility-contracts.md
4. phase-43g-farmer-entitlement-and-issuance.md
5. phase-43g-source-linkage-and-idempotency.md
6. phase-43g-first-print-verification.md
7. phase-43g-test-results.md
8. phase-43g-acceptance-checklist.md

Update the existing Phase 43A traceability matrix.

Record:

- U11 implementation status.
- U12 implementation status.
- Existing farmer bill services reused.
- Existing source eligibility implementation.
- Original T bill linkage.
- Farmer entitlement aggregation.
- Official F numbering.
- Duplicate source prevention.
- First-print verification.
- Existing financial snapshot compatibility.
- Existing Cashier compatibility.
- Database migration changes.
- Synchronization changes.
- Test results.
- Remaining blockers.
- Dependencies for Phase 43H.

Use existing trackers and ADRs instead of
creating unnecessary duplicate documentation.

---

## 64. Acceptance Criteria

Phase 43G full acceptance requires:

### Farmer Bill Preparation

- [ ] Relevant Phase 43F dependencies are verified.
- [ ] Existing farmer bill services are reused where appropriate.
- [ ] F9 opens the Farmer Bill popup.
- [ ] Layout F follows the approved design.
- [ ] Dashboard remains visible behind the popup.
- [ ] Farmer search works.
- [ ] Source-date filtering works.
- [ ] Eligible source lines are displayed.
- [ ] Original buyer bill references are preserved.
- [ ] Individual source selection works.
- [ ] Source deselection works.
- [ ] Deselection does not alter original financial records.
- [ ] Vegetable summary is correct.
- [ ] Package quantity summary is correct.

### Financial Calculation and Issuance

- [ ] Original billing weights are preserved.
- [ ] Original prices are preserved.
- [ ] Original commission snapshots are preserved.
- [ ] Original packaging snapshots are preserved.
- [ ] Farmer entitlement preview is authoritative.
- [ ] Approved financial precision is preserved.
- [ ] Farmer bill review is accurate.
- [ ] Official F numbering is safe.
- [ ] Farmer bill issuance is atomic.
- [ ] Selected source references remain valid.
- [ ] Duplicate source inclusion is prevented.
- [ ] Farmer entitlements are not duplicated.
- [ ] Overall farmer liability reconciles before and after issuance.
- [ ] No automatic payment is created.
- [ ] No automatic advance is created.
- [ ] No automatic allocation is created.

### Issued Farmer Bill and Printing

- [ ] Issued Farmer Bill mode is implemented.
- [ ] Issued financial fields remain read-only.
- [ ] Existing settlement status is authoritative.
- [ ] Existing advance information is displayed correctly.
- [ ] Unallocated advances remain separate.
- [ ] First-print verification is implemented.
- [ ] Existing farmer financial documents are reused.
- [ ] Printer failure does not undo issuance.
- [ ] Safe print retry is implemented.
- [ ] Printing does not create financial payments.

### Safety and Compatibility

- [ ] Duplicate issuance is prevented.
- [ ] Concurrent source inclusion is handled safely.
- [ ] Unknown issuance outcomes are recoverable.
- [ ] Failed transactions leave no partial financial effects.
- [ ] Dashboard issued/unissued states are correct.
- [ ] Existing permissions remain unchanged.
- [ ] Existing Cashier workflows remain operational.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Existing tenant isolation remains effective.
- [ ] Existing recovery restrictions remain effective.
- [ ] Required migrations are non-destructive.
- [ ] Synchronization compatibility is verified.
- [ ] Backup and recovery compatibility is verified.
- [ ] Existing reports reconcile.
- [ ] Applicable regression tests pass.
- [ ] Required QA evidence is recorded.
- [ ] Feature flag remains disabled by default.

### Phase Coverage

- [ ] U11 is implemented and verified.
- [ ] U12 is implemented and verified.
- [ ] Issued farmer bill records are ready for Phase 43H.
- [ ] Deferred settlement workflows remain unavailable
      in the new workspace.
- [ ] Deferred flows are not incorrectly marked complete.

Do not declare full Phase 43G acceptance
while required safety or compatibility checks remain blocked.

Independent development readiness may be recorded
separately from full production acceptance.

---

## 65. Completion Report

After implementing Phase 43G, provide the following report.

### Phase Status

- Implementation: COMPLETE / INCOMPLETE
- Acceptance: PASS / FAIL / BLOCKED
- Developer Smoke: PASS / FAIL / NOT RUN
- Manual QA: PASS / FAIL / NOT RUN
- Financial Rollout: READY / BLOCKED
- Phase 43H Development Readiness: READY / BLOCKED

### Implementation Summary

Describe:

- Farmer Bill popup.
- F9 navigation.
- Farmer selection.
- Source-date filtering.
- Eligible source retrieval.
- Source selection and deselection.
- Original source validation.
- Original commission display.
- Vegetable summary.
- Package quantity summary.
- Farmer entitlement preview.
- Farmer bill issuance.
- Official F numbering.
- Issued Farmer Bill view.
- First-print verification.
- Farmer bill printing.
- Print retry.
- Dashboard integration.
- Idempotency.
- Concurrent source protection.

### Files Changed

List:

- Files created.
- Files updated.
- Existing components reused.
- Existing services reused.
- Shared financial contracts updated.
- Database migrations.
- Synchronization changes.
- Tests created or updated.

### Financial Verification

Provide actual verified results:

    Farmer Identity:

    Original Buyer Bill Number(s):

    Source Sale Line ID(s):

    Gross Vegetable Value:

    Original Commission:

    Farmer Source Entitlement:

    Farmer Obligation Before Issuance:

    Issued Farmer Bill Number:

    Issued Farmer Bill Entitlement:

    Farmer Obligation After Issuance:

    Existing Applied Advances:

    Existing Allocated Payments:

    Remaining Payable:

    New Payments Created:

    New Advances Created:

    Issuance Operation ID:

    Print Status:

Do not invent financial results.

### Testing Results

Provide:

- Automated tests executed.
- Manual tests executed.
- Passed tests.
- Failed tests.
- Blocked tests.
- Unexecuted tests.
- Original commission verification.
- Source eligibility verification.
- Duplicate entitlement verification.
- Concurrent issuance results.
- Atomic rollback results.
- Printing results.
- Synchronization results.
- Backup and recovery results.
- Performance measurements.
- Existing Cashier regression results.

### Business Rule Status

Confirm:

- Decision 01 status.
- Decision 02 status.
- Decision 03 status.
- Source eligibility policy.
- Temporary farmer financial identity status.
- First-print verification policy.
- Approved issuance paths.
- Blocked issuance paths.

### Remaining Limitations

Identify:

- Unsupported temporary farmer issuance.
- Unresolved source eligibility policies.
- Unresolved financial precision policies.
- Existing permission restrictions.
- Pending live LAN QA.
- Pending live printer QA.
- Pending cloud synchronization QA.
- Pending backup and recovery QA.
- Deferred farmer payment functionality.
- Deferred advance functionality.
- Deferred cheque functionality.
- Deferred Bill-to-Bill allocation functionality.

### Manual Tasks

Provide simple, beginner-friendly instructions
for any manual tasks I must complete.

Include:

1. Starting the local stall service.
2. Applying required migrations if necessary.
3. Enabling the Billing Staff workspace.
4. Signing in as the intended local staff role.
5. Preparing a valid finalized buyer bill.
6. Checking the source farmer entitlement.
7. Pressing F9.
8. Selecting the farmer.
9. Selecting the source date.
10. Reviewing original buyer bill references.
11. Reviewing weights and commission.
12. Testing source selection and deselection.
13. Issuing the farmer bill.
14. Checking the official F number.
15. Checking the remaining payable amount.
16. Verifying farmer vegetables and quantities.
17. Testing first print.
18. Testing safe print retry.
19. Checking the Dashboard.
20. Returning the feature flag to its default OFF state.

Separate essential developer smoke checks
from complete production acceptance.

Do not request unnecessary external configuration.

---

## 66. Readiness for Phase 43H

Phase 43H will implement buyer receipts,
farmer payments, Bill-to-Bill allocations,
advances and cheque handover.

Before starting Phase 43H, verify:

- [ ] Valid buyer bills can be finalized.
- [ ] Valid farmer bills can be issued.
- [ ] Official T numbers remain stable.
- [ ] Official F numbers remain stable.
- [ ] Buyer identities remain stable.
- [ ] Farmer identities remain stable.
- [ ] Original source sale references remain valid.
- [ ] Buyer outstanding balances are authoritative.
- [ ] Farmer outstanding balances are authoritative.
- [ ] Farmer entitlements are not duplicated.
- [ ] Existing opening balances are preserved.
- [ ] Existing payments remain identifiable.
- [ ] Existing unallocated advances are distinguishable.
- [ ] Existing allocated advances are distinguishable.
- [ ] Existing buyer credits remain identifiable.
- [ ] Existing payment allocation services are available.
- [ ] Existing cheque services are available.
- [ ] Financial record versions or concurrency references
      are available where required.
- [ ] Bill issuance and payment posting remain separate.
- [ ] Existing financial documents remain accessible.
- [ ] Existing financial calculation tests pass.
- [ ] Relevant unresolved decisions are documented.

Independent Phase 43H development may begin
when the required bill and obligation contracts are verified.

Do not enable new payment posting or advance allocation
while the applicable permission and financial safety
requirements remain unresolved.

Pending full-system acceptance tests must remain recorded
as BLOCKED or NOT RUN until completed.

---

## 67. Final Instructions

Implement Phase 43G only.

Do not automatically start Phase 43H.

Do not redesign Cashier functionalities.

Do not modify existing Cashier keyboard shortcuts.

Do not grant additional staff capabilities.

Do not create duplicate farmer bill services.

Do not create duplicate financial calculation engines.

Do not create duplicate farmer ledgers.

Do not include unposted buyer draft lines.

Do not include another farmer's source lines.

Do not include another stall's source lines.

Do not issue the same eligible source obligation twice.

Do not delete original buyer sales when deselecting sources.

Do not treat source deselection as a financial return.

Do not directly edit posted source financial values.

Do not recalculate historical commission using current rules.

Do not deduct packaging weight twice.

Do not deduct buyer packaging rent from the farmer
unless an existing approved contract explicitly requires it.

Do not duplicate farmer entitlements during issuance.

Do not duplicate commission during issuance.

Do not allocate official F numbers during preparation.

Do not reset existing document counters.

Do not automatically pay farmers.

Do not automatically apply advances.

Do not create new Bill-to-Bill allocations.

Do not create cheque handover transactions.

Do not bypass first-print farmer verification.

Do not repeat issuance to retry printing.

Do not modify historical finalized documents.

Do not bypass authorization or recovery restrictions.

Do not introduce destructive database migrations.

Keep the existing system operational.

Keep the Billing Staff workspace disabled by default.

Reuse existing architecture, services and components.

Resolve regressions before declaring completion.

After the applicable acceptance criteria have passed,
create a Phase 43G checkpoint using the project's
existing version-control conventions.

Next Phase:

43H — Buyer and Farmer Payments, Bill-to-Bill Allocations,
Advances and Cheque Handover
