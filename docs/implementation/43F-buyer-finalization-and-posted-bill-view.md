
# Phase 43F — Buyer Finalization and Posted Bill View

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

Phase 43E introduced the Buyer Bill draft workflow,
keyboard-first bill entry and draft persistence.

Phase 43F implements the financial finalization of buyer drafts
and the read-only posted Buyer Bill view.

The objective is to allow Billing Staff to finalize a valid buyer
draft, generate an official buyer bill, create the corresponding
financial records and print the bill safely.

The Main Dashboard must remain visible behind the Buyer Bill popup.

All existing financial records, permissions, Cashier workflows,
synchronization and recovery functionality must remain protected.

Farmer bill preparation and issuance belong to Phase 43G.

New payment posting and Bill-to-Bill allocations belong to Phase 43H.

---

## 2. Required Reference Documents

Before implementation, review:

1. Polivo-Billing-Staff-Roadmap-43A-43M-20261130.md
2. Polivo-Billing-Staff-Design-Review-SI(3).html
3. Original five Billing Staff user scenarios.
4. Test Cases Document (User Scenarios), if available.
5. Phase 43A baseline inspection and safety contracts.
6. Phase 43A business rule decision register.
7. Phase 43B implementation and acceptance reports.
8. Phase 43C implementation and acceptance reports.
9. Phase 43D implementation and acceptance reports.
10. Phase 43E implementation and acceptance reports.
11. 21 — Financial Ledgers and Opening Balances.
12. 22-sales-and-buyer-billing-service.md
13. 23-keyboard-first-pos-billing-interface.md
14. 24-farmer-sales-and-bill-generation.md
15. 25-bill-history-corrections-and-reversals.md
16. 28-account-statements-and-outstanding-balances.md
17. 29-bill-printing-and-reprint-management.md
18. Existing synchronization and recovery documentation.
19. Existing project Cursor Rules and ADRs.

Relevant Grey Box Layouts:

- B — Buyer Bill.
- D — Main Dashboard.
- H — History and Documents.
- F — Farmer Bill source entitlement foundation.

Relevant user flow:

- U06 — Finalize Buyer Bill.

Additional prerequisites established for:

- U07–U10 — Buyer payments and Bill-to-Bill.
- U11–U12 — Farmer bill preparation.
- U18–U21 — Corrections, reversals and reprinting.
- U23–U24 — Posted buyer returns.

Use the actual repository implementation as the technical foundation.

Do not assume that roadmap functionality exists
without inspecting the relevant code and tests.

---

## 3. Dependencies

### Required Previous Phase

Phase 43E — Buyer Draft and Keyboard-First Bill Entry.

Verify that the existing draft workflow supports:

- Stable draft identity.
- Valid buyer identity.
- Valid farmer identity per line.
- Valid vegetable and packaging references.
- Authoritative calculation previews.
- Draft persistence.
- Draft reopening.
- Draft editing.
- Draft concurrency protection.
- F10 save and close.
- No financial posting during draft operations.

### Existing Phase Foundations

| Phase | Existing Foundation |
|---|---|
| 08 | Business and financial rules |
| 09–10 | SQLite, data access and transactions |
| 15 | Local staff authentication |
| 16 | Local service and LAN terminals |
| 19 | Vegetable and packaging catalog |
| 20 | Commission engine |
| 21 | Financial ledgers and opening balances |
| 22 | Sales and buyer billing service |
| 23 | Keyboard-first POS |
| 24 | Farmer entitlements and bill generation |
| 25 | Corrections and reversals |
| 28 | Statements and outstanding balances |
| 29 | Bill printing and reprinting |
| 31–35 | Cloud synchronization and reconciliation |
| 38–40 | Backup, recovery and monitoring |
| 41–43 | Security, financial and performance testing |

Reuse existing services, contracts and components.

Do not introduce a second sale finalization engine.

---

## 4. Pre-Implementation Readiness Gate

Before enabling the new financial finalization path,
verify the following requirements.

### 4.1 Phase 43E Developer Smoke

Confirm that:

- F10 opens Layout B.
- A registered buyer can be selected.
- A registered farmer can be selected.
- An active vegetable and package rule can be selected.
- A valid draft line can be added.
- A draft can be saved and reopened.
- An existing line can be edited.
- An existing line can be removed.
- Draft totals are correct.
- Draft activity creates no posted financial records.

Record the actual result of each check.

### 4.2 Financial Decision Gate

Review the existing Phase 43A decision register.

In particular, verify:

- Decision 01 — Billing Staff role and capability boundaries.
- Decision 02 — Packaging rules.
- Decision 03 — Financial precision and rounding.

Do not renumber these existing decisions.

Do not enable new package-rule financial posting
while Decision 02 remains unresolved.

Do not enable nearest-rupee financial posting
while Decision 03 remains unresolved.

A successful calculation preview is not sufficient
approval for financial posting.

### 4.3 Temporary Identity Gate

Verify whether temporary buyer and farmer identities
can safely participate in:

- Posted sales.
- Buyer receivables.
- Farmer entitlements.
- Historical financial documents.
- Statements.
- Cloud synchronization.
- Backup and recovery.

If Phase 43C or 43E only supports temporary identity
reservations without financial linkage, block finalization
for drafts containing temporary identities.

Do not bypass this restriction.

Registered-party implementation may proceed independently.

### 4.4 Development Versus Acceptance

Implementation may proceed when the required technical
dependencies are verified.

However, production activation must remain blocked until
the applicable financial, security, synchronization,
recovery and live acceptance requirements have passed.

Do not represent pending manual QA as completed QA.

---

## 5. Phase Objectives

- Enable the Finish action in Layout B.
- Enable the Finish + Print action.
- Finalize valid buyer drafts through the existing sales service.
- Validate the current draft version.
- Validate buyer and farmer identities.
- Validate the applicable packaging and commission rules.
- Validate authoritative financial calculations.
- Allocate a unique official buyer bill number.
- Create the required buyer financial records.
- Create the correct farmer source entitlements.
- Preserve historical calculation snapshots.
- Update existing vegetable price history correctly.
- Implement the read-only posted Buyer Bill view.
- Update the Billing Staff Dashboard after finalization.
- Integrate existing financial document printing.
- Handle printer failure independently from financial posting.
- Prevent duplicate sale finalization.
- Prevent duplicate farmer entitlements.
- Prevent concurrent financial posting.
- Preserve existing Cashier behaviour.
- Prepare the financial foundation for Phase 43G.

---

## 6. Strict Implementation Scope

### 6.1 In Scope

- Buyer draft finalization.
- Finalization confirmation.
- Authoritative financial validation.
- Final buyer bill number generation.
- Atomic sale posting.
- Buyer receivable creation.
- Farmer source entitlement creation.
- Commission snapshot preservation.
- Packaging calculation snapshot preservation.
- Approved monetary rounding.
- Existing price-history updates.
- Posted Buyer Bill view.
- Finalized unpaid bill classification.
- Authorized settlement-status presentation.
- Dashboard refresh.
- Existing bill printing integration.
- Print retry safety.
- Financial idempotency.
- Concurrent finalization protection.
- Existing ledger reconciliation.
- Synchronization compatibility.
- Backup and recovery compatibility.
- Required automated and manual regression testing.

### 6.2 Out of Scope

Do not implement or redesign:

- Cashier Dashboard.
- Cashier workflows.
- Cashier keyboard shortcuts.
- Cashier role permissions.
- New Billing Staff financial permission grants.
- Farmer bill issuance.
- Farmer bill number allocation.
- Buyer payment posting through the new workspace.
- New Bill-to-Bill allocation workflows.
- Buyer credit application.
- Farmer payments.
- Farmer advances.
- Cheque operations.
- Finalized bill correction workflows.
- Bill cancellation workflows.
- Payment reversals.
- Posted physical returns.
- Refunds.
- Returned-stock resale.
- Returned-stock disposal.
- Daily expenses.
- New financial reports.
- Full History popup redesign.
- Full Print Settings redesign.
- Original Phase 44.

Preserve existing authorized operations in legacy workflows.

The new Phase 43F finalization path must create
an unpaid posted buyer bill by default.

Payment workflows will be integrated in Phase 43H.

---

## 7. Inspect the Existing Repository

Before making changes, identify:

- Existing buyer draft services.
- Existing buyer bill finalization handler.
- Existing sale transaction boundaries.
- Existing document-number generation.
- Existing buyer receivable posting.
- Existing farmer entitlement posting.
- Existing commission calculation engine.
- Existing package calculation contracts.
- Existing rounding implementation.
- Existing price-history implementation.
- Existing immutable financial snapshots.
- Existing ledger entries.
- Existing audit records.
- Existing outbox event creation.
- Existing finalization idempotency.
- Existing concurrency protection.
- Existing financial document generation.
- Existing print-job lifecycle.
- Existing payment and allocation contracts.
- Existing financial report readers.
- Existing cloud ingestion and projections.
- Existing backup and recovery restrictions.
- Existing automated tests.

Classify each requirement as:

- REUSE
- ADAPT
- NEW
- CONFLICT
- BLOCKED

Use actual repository paths, types, contracts and services.

Do not create duplicate sale tables, ledgers, counters,
financial documents or finalization endpoints unnecessarily.

---

## 8. Billing Staff Role and Permission Boundary

Reuse the existing Billing Staff workspace feature flag:

    isBillingStaffWorkspaceEnabled()

The feature flag must remain disabled by default.

Use the existing authenticated local staff context.

Verify the existing role:

    billing_staff

### 8.1 Existing Capabilities

Inspect and preserve the existing capabilities:

    bills.create
    bills.edit_draft
    bills.finalize

Verify the actual capability required by the existing
sale finalization service.

Also inspect existing permissions for:

- Reading posted buyer bills.
- Reading financial document details.
- Printing issued buyer bills.
- Retrying existing print jobs.
- Reading settlement status.
- Reading authorized source references.

Do not invent capability names.

### 8.2 Authorization Requirements

Every finalization request must validate:

- Authenticated local staff session.
- Authorized device.
- Active stall.
- Existing finalization capability.
- Current service readiness.
- Existing offline authorization policy.
- Applicable working-date restrictions.
- Current draft state and version.

Feature flags must not grant capabilities.

Client-side visibility checks are not sufficient.

The authoritative local stall service must enforce authorization.

### 8.3 Restricted Operations

Do not grant new permissions to:

- Receive buyer payments.
- Pay farmers.
- Process refunds.
- Correct finalized bills.
- Reverse payments.
- Cancel finalized bills.
- Access restricted financial reports.

Preserve any legitimately existing permissions and legacy paths.

Do not alter role templates simply to make the
new Buyer Bill popup functional.

---

## 9. Buyer Bill Popup — Draft Finalization Mode

Extend Layout B introduced during Phase 43E.

Reuse the existing popup shell.

The Main Dashboard must remain mounted and visible
behind the popup.

### 9.1 Grey Box Layout

    +----------------------------------------------------------------+
    | BUYER BILL — DRAFT                                    Close   |
    +----------------------------------------------------------------+
    | Draft: D-00001 [Locked]   Date: 2026-12-03   Buyer: KA        |
    +----------------------------------------------------------------+
    | Farmer | Vegetable | Package | Gross kg | Price | Qty | Rent  |
    | [ SU ] | [ CA    ] | [ BAG ] | [ 25.00 ]| [100] | [1] | [0]   |
    +----------------------------------------------------------------+
    | Farmer | Veg | Net kg | Price/kg | Value | Bags | Rent         |
    |--------|-----|--------|----------|-------|------|--------------|
    | SU     | CA  | 25     | 100      | 2,500 | 1    | 0            |
    | NI     | TO  | 21     | 100      | 2,100 | 1    | 180          |
    |                                                                |
    |                     Scrollable Draft Lines                    |
    +----------------------------------------------------------------+
    | Vegetable Total: Rs.4,600   Total Bags: 2                     |
    | Packaging Rent: Rs.180      Grand Total: Rs.4,780             |
    +----------------------------------------------------------------+
    | Previous Bills / Outstanding — Authorized Read Only          |
    | Payment Entry — Available in Phase 43H                        |
    +----------------------------------------------------------------+
    | Delete Line                                                   |
    | Discard Draft                                                 |
    | Back                                                          |
    | Save Draft                                                    |
    | Finish                                                        |
    | Finish + Print                                                |
    +----------------------------------------------------------------+

The values shown above are illustrative.

Use the existing Polivo design system and approved
Layout B positioning.

### 9.2 Layout Requirements

- Preserve existing Phase 43E line-entry functionality.
- Preserve the read-only draft reference.
- Preserve the selected buyer.
- Preserve the selected working date.
- Preserve accepted draft lines.
- Display authoritative calculation totals.
- Display clear validation errors.
- Enable Finish only when finalization is available.
- Enable Finish + Print only when applicable authorization exists.
- Keep payment mutation controls unavailable until Phase 43H.

Do not redesign the Phase 43E interface unnecessarily.

---

## 10. Finalization Entry Points

Implement two finalization actions.

### 10.1 Finish

    Finish → Confirm → Finalize Buyer Bill

Expected:

- The valid draft is finalized.
- An official buyer bill number is issued.
- The financial transaction is committed.
- The buyer bill is classified as unpaid.
- The corresponding farmer source entitlements are created.
- The Dashboard refreshes.
- No automatic payment is posted.
- No automatic print is requested.

### 10.2 Finish + Print

    Finish + Print → Confirm → Finalize → Print Existing Document

Expected:

- The same authoritative finalization operation is used.
- One official buyer bill is created.
- The committed financial document is submitted for printing.
- Print status is handled separately from posting status.
- The Dashboard reflects the committed bill.

### 10.3 Shared Finalization Contract

Finish and Finish + Print must not use separate
financial posting implementations.

Conceptually:

    Existing Buyer Draft
           |
           v
    Authoritative Finalization Service
           |
           v
    Committed Buyer Bill
           |
           +---- Finish: Return committed result
           |
           +---- Finish + Print: Request existing document print

The printing preference must not change
financial calculations or ledger effects.

---

## 11. Finalization Preconditions

Before a draft can be finalized, verify:

- The draft exists.
- The draft belongs to the active stall.
- The draft is in an editable unposted state.
- The current draft version is valid.
- The buyer identity is valid.
- At least one valid accepted sale line exists.
- Every line has a valid farmer identity.
- Every line has a valid vegetable reference.
- Every applicable packaging reference is valid.
- Weight, price, quantity and rent are valid.
- Applicable financial rules are approved.
- Authoritative calculations are current.
- The working date is permitted.
- The staff session is authorized.
- The device is authorized.
- The local host is reachable.
- Recovery and maintenance restrictions permit posting.
- No unresolved operation exists for the same draft.

Reject finalization when any required precondition fails.

Do not finalize an empty draft.

Do not silently omit invalid draft lines.

Do not finalize only the valid portion
of a draft containing invalid accepted lines.

---

## 12. Unsaved Draft Changes

Before requesting finalization, ensure that
the intended draft data is durably saved.

### Requirements

- Detect unsaved accepted draft changes.
- Resolve any incomplete current-line input.
- Preserve operator-entered information.
- Save using the existing Phase 43E draft service.
- Obtain the current authoritative draft version.
- Finalize the exact confirmed saved version.

If saving fails:

- Do not continue to finalization.
- Keep the popup open.
- Preserve the current input.
- Display the actual error.

Do not automatically add an incomplete line
during finalization.

Do not silently finalize an older saved draft
while the operator is viewing newer unsaved changes.

---

## 13. Finalization Preview and Confirmation

Display a clear review state before financial posting.

Keep the review inside Layout B.

Do not introduce a second primary popup.

### Required Information

- Buyer short code and name.
- Working date.
- Draft reference.
- Number of accepted lines.
- Total billing weight.
- Vegetable subtotal.
- Total package quantity.
- Total packaging rent.
- Unrounded total, where relevant.
- Approved rounding adjustment.
- Final buyer bill total.
- Initial received amount.
- Initial outstanding amount.

Example:

    Buyer: KA

    Draft: D-00001

    Vegetable Subtotal: Rs.4,600

    Total Packages: 2

    Packaging Rent: Rs.180

    Final Bill Total: Rs.4,780

    Received Now: Rs.0

    Outstanding After Finalization: Rs.4,780

### Confirmation Actions

- Back to Draft.
- Confirm Finish.
- Confirm Finish + Print.

Use one explicit confirmation action.

When Enter is used:

- Move focus to the appropriate confirmation control.
- Confirm only when the intended control is explicitly focused.
- Prevent repeated Enter from submitting another transaction.

Do not finalize merely because the operator presses Enter
while entering an ordinary vegetable line.

---

## 14. Authoritative Financial Revalidation

The local stall service must validate or recalculate
the final financial values using the existing domain engine.

Do not trust renderer-supplied totals.

### Validate

- Gross weight.
- Required individual package weights.
- Package quantity.
- Applicable deduction per package.
- Net billing weight.
- Price per kilogram.
- Vegetable value.
- Applicable packaging rent.
- Commission rule.
- Commission amount.
- Farmer entitlement.
- Buyer line total.
- Final buyer bill total.
- Approved rounding treatment.

Use approved calculation rules and precision.

### Stale Preview Protection

Example:

    Draft preview uses packaging rule version 1.

    Another terminal updates the rule to version 2.

    Operator requests finalization.

Expected:

- Apply the approved Phase 43D draft snapshot/version policy.
- Detect an incompatible or stale calculation.
- Return a fresh preview when required.
- Require operator review if financial values change.
- Prevent unexpected posting using changed amounts.

Do not silently change the total after confirmation.

Do not apply an unapproved configuration rule.

---

## 15. Atomic Buyer Sale Finalization

Reuse the existing authoritative sale finalization service
introduced in Phase 22.

Extend it only where necessary for verified compatibility gaps.

### 15.1 Required Transaction Effects

Within the existing appropriate database transaction boundary:

1. Validate session, stall, device and capability.
2. Validate current draft status.
3. Validate expected draft version.
4. Validate parties and catalog references.
5. Validate the approved financial calculation.
6. Allocate the next official buyer bill number.
7. Create the finalized buyer sale.
8. Persist finalized sale lines.
9. Persist applicable historical calculation snapshots.
10. Create the buyer receivable or existing ledger equivalent.
11. Create the associated farmer source entitlements.
12. Record the applicable commission effects.
13. Preserve packaging rent and approved rounding effects.
14. Update existing price history as required.
15. Transition the draft to its finalized state.
16. Persist the draft-to-finalized-bill reference.
17. Record the required audit information.
18. Write the required durable outbox records.
19. Commit the transaction.

Use the actual existing domain model.

These are required logical effects,
not mandatory new tables or separate ledger entries.

### 15.2 Atomicity Requirements

If finalization fails before commit:

- No completed buyer sale remains.
- No orphan sale line remains.
- No buyer receivable remains.
- No farmer entitlement remains.
- No financial outbox event remains for an uncommitted sale.
- No partially finalized draft remains.
- No inconsistent financial snapshot remains.

Document-number allocation must follow the existing
transactional sequence and recovery policy.

Do not introduce duplicate or unsafe document numbers.

Do not reset counters after a failure.

### 15.3 After Commit

Return the authoritative committed result.

Do not report failure merely because a later UI refresh,
cloud upload or printer operation fails.

Distinguish a committed sale from a pending secondary operation.

---

## 16. Buyer Bill Number Generation

Use the existing official buyer/trader bill-number sequence.

Historical first-number example:

    T-444444

This is an example starting reference,
not an instruction to reset an existing stall counter.

### Requirements

- Allocate the number through the authoritative local service.
- Preserve the current existing sequence.
- Allocate the number only during successful finalization.
- Prevent duplicate numbers within the existing sequence scope.
- Preserve the original document-number format.
- Preserve existing recovery safeguards.
- Preserve all historical bill numbers.
- Prevent manual number editing.

After successful finalization:

    Draft Reference → Official Buyer Bill Number

Example:

    D-00001 → T-444444

The actual number must be the next valid number
from the existing stall sequence.

### Farmer Bill Counter

Do not allocate an official farmer bill number
during buyer sale finalization.

The farmer bill sequence is used when the farmer bill
is issued in Phase 43G.

Do not reset or advance the F sequence during Phase 43F.

---

## 17. Buyer Financial Posting

A successfully finalized buyer sale must produce
the correct buyer financial obligation.

### Example

    Buyer Bill Total: Rs.100,000

    Amount Received: Rs.0

    Outstanding Balance: Rs.100,000

Expected:

- The buyer sale is posted.
- The buyer receivable is recorded.
- The buyer has an outstanding balance of Rs.100,000.
- The bill is classified as unpaid.
- No payment record is created.

### Requirements

- Reuse existing buyer ledger posting.
- Preserve the stable buyer identity.
- Preserve the original bill reference.
- Preserve financial precision.
- Preserve existing opening balances.
- Preserve previous outstanding bills.
- Preserve existing payments and credits.

Do not combine previous outstanding debt
into the new buyer bill's principal amount.

Do not automatically settle previous bills.

Do not create a zero-value receipt.

Do not automatically apply existing buyer credit.

New payment and credit-allocation actions belong to Phase 43H.

---

## 18. Farmer Source Entitlement Creation

Buyer sale finalization must preserve the existing
Phase 24 farmer entitlement model.

Each finalized sale line must establish
the appropriate source farmer financial entitlement.

### Required Source Information

- Stable sale line ID.
- Original buyer bill ID.
- Original buyer bill number.
- Farmer identity.
- Buyer identity.
- Vegetable reference.
- Original billing weight.
- Original price per kilogram.
- Original gross vegetable value.
- Original package quantity.
- Applied commission rate.
- Commission amount.
- Farmer entitlement.
- Working date.
- Applicable historical calculation snapshot.

Use the existing authoritative domain relationships.

### Example

    Farmer: SU

    Billing Weight: 10 kg

    Price per kg: Rs.200

    Gross Vegetable Value: Rs.2,000

    Commission per kg: Rs.15

    Total Commission: Rs.150

    Farmer Entitlement: Rs.1,850

Expected:

- One buyer sale line is created.
- One appropriate farmer source entitlement is established.
- The entitlement is linked to the original buyer bill.
- No farmer payment is created.
- No official farmer bill number is allocated.

### Multiple Farmers

A buyer bill may contain lines from multiple farmers.

Example:

    Buyer: KA

    Line 01: Farmer SU — Carrot

    Line 02: Farmer NI — Tomato

Expected:

- One buyer bill.
- Two correctly attributed source sale lines.
- Farmer SU receives only the applicable entitlement.
- Farmer NI receives only the applicable entitlement.

Do not combine unrelated farmer obligations.

Do not create a second farmer entitlement
when the source is later selected for a farmer bill.

---

## 19. Packaging Rule Posting Compatibility

Reuse approved Phase 43D financial calculation contracts.

### Example — Tomato Box

Input:

    Gross Weight: 25 kg
    Package Quantity: 1
    Deduction per Package: 4 kg
    Price per kg: Rs.100
    Rent per Package: Rs.180

Calculation:

    Net Billing Weight = 25 - 4
                       = 21 kg

    Vegetable Value = 21 × 100
                    = Rs.2,100

    Packaging Rent = 1 × 180
                   = Rs.180

    Buyer Bill Total = Rs.2,280

    Commission = 21 × 5
               = Rs.105

    Farmer Entitlement = 2,100 - 105
                       = Rs.1,995

Expected finalized values:

| Component | Value |
|---|---:|
| Gross Weight | 25 kg |
| Net Billing Weight | 21 kg |
| Vegetable Value | Rs.2,100 |
| Packaging Rent | Rs.180 |
| Buyer Bill Total | Rs.2,280 |
| Commission | Rs.105 |
| Farmer Entitlement | Rs.1,995 |

This assumes the illustrated package and commission
configuration and no other approved charges.

### Requirements

- Use the approved active package rule.
- Preserve the original rule reference.
- Preserve gross and net weight.
- Preserve actual package weights where required.
- Charge packaging rent to the buyer.
- Preserve the approved ledger treatment of packaging rent.
- Do not treat package quantity as a monetary amount.
- Do not deduct packaging weight twice.
- Do not automatically deduct buyer rent from farmer entitlement.

Do not enable this new posting calculation
until Phase 43A Decision 02 is approved.

---

## 20. Commission Calculation Compatibility

Reuse the existing configurable commission engine.

The confirmed example rules are:

| Vegetable Price/kg | Commission/kg |
|---|---:|
| Below Rs.200 | Rs.5 |
| Rs.200–400 inclusive | Rs.15 |
| Above Rs.400 | Rs.50 |

Use the actual applicable configured rule.

Do not hardcode commission rates in the renderer.

### Requirements

- Resolve the correct applicable commission rule.
- Preserve its reference or version.
- Calculate commission from the approved billing weight.
- Preserve the original commission amount.
- Preserve farmer entitlement calculations.
- Preserve historical commission reports.

New commission rules apply only to newly applicable
financial transactions according to the approved policy.

Changing a commission rule after finalization
must not change an existing bill or entitlement.

---

## 21. Financial Precision and Rounding

Use the approved Phase 43D financial precision contract.

### Confirmed Example

    Line 01: Rs.100.40

    Line 02: Rs.100.40

    Unrounded Bill Total: Rs.200.80

    Final Buyer Bill Total: Rs.201.00

    Rounding Difference: Rs.0.20

### Requirements

- Preserve fractional line values.
- Apply approved final-bill rounding once.
- Preserve precise money representation.
- Record the rounding difference according to the approved
  existing financial accounting policy.
- Reconcile the buyer receivable with the official bill total.
- Preserve correct farmer entitlements.
- Preserve correct commission and packaging rent.
- Preserve financial report reconciliation.

Do not round every line independently to whole rupees.

Do not silently allocate rounding differences
to commission, packaging rent or farmer entitlement.

Do not invent a rounding ledger policy.

Do not enable nearest-rupee financial posting
until Phase 43A Decision 03 is approved.

---

## 22. Immutable Historical Snapshots

Every finalized buyer sale must preserve
the authoritative historical information required
to reproduce its original financial values.

### Bill-Level Information

Preserve the applicable:

- Buyer bill ID.
- Official buyer bill number.
- Source draft reference.
- Buyer identity.
- Historical buyer code and name.
- Working date.
- Finalization timestamp.
- Finalizing staff identity.
- Stall identity.
- Vegetable subtotal.
- Total package quantity.
- Total packaging rent.
- Unrounded total.
- Approved rounding adjustment.
- Final bill total.

### Line-Level Information

Preserve the applicable:

- Stable sale line ID.
- Farmer identity.
- Historical farmer code and name.
- Vegetable identity.
- Historical vegetable code and name.
- Package type.
- Gross weight.
- Individual package weights, where required.
- Package quantity.
- Weight deduction.
- Net billing weight.
- Original price per kilogram.
- Original vegetable value.
- Rent per package.
- Total packaging rent.
- Applicable packaging rule reference.
- Applicable commission rule reference.
- Applied commission rate.
- Commission amount.
- Farmer entitlement.
- Line total.

Use existing historical snapshot structures.

Do not duplicate fields unnecessarily.

### Historical Configuration Changes

After finalization, changing:

- Buyer name.
- Farmer name.
- Vegetable name.
- Packaging rule.
- Packaging rent.
- Commission rate.

Must not alter the original posted financial document
or its historical financial values.

For older records lacking new snapshot fields,
preserve existing authoritative values.

Do not fabricate historical information.

---

## 23. Vegetable Price History

Preserve the existing vegetable price-history logic.

A successfully finalized sale may update
price history through the existing approved service.

### Requirements

- Preserve first-sale price initialization.
- Preserve existing minimum-price rules.
- Preserve existing maximum-price rules.
- Preserve existing average-price calculation.
- Preserve working-date boundaries.
- Preserve existing days-without-sales behaviour.
- Preserve existing correction and reversal semantics.

Draft previews must not update price history.

Finalization retries must not update price history twice.

Failed or rolled-back finalization must not leave
incorrect price-history changes.

Do not introduce a competing market-price calculator.

---

## 24. Posted Buyer Bill View — Layout B

After successful finalization, Layout B must support
a read-only posted bill mode.

The same layout is used for:

- Newly finalized buyer bills.
- Existing finalized unpaid buyer bills.
- Existing partially paid buyer bills.
- Existing fully paid buyer bills.

Use the actual authoritative settlement information.

### 24.1 Grey Box Layout

    +----------------------------------------------------------------+
    | BUYER BILL — POSTED                                  Close    |
    +----------------------------------------------------------------+
    | Bill No: T-444444 [Locked]   Date: 2026-12-03 [Locked]         |
    | Buyer: KA — Kamal [Locked]                                   |
    | Financial Status: UNPAID                                     |
    | Print Status: NOT PRINTED                                    |
    +----------------------------------------------------------------+
    | Farmer | Veg | Net kg | Price/kg | Value | Bags | Rent         |
    |--------|-----|--------|----------|-------|------|--------------|
    | SU     | CA  | 25     | 100      | 2,500 | 1    | 0            |
    | NI     | TO  | 21     | 100      | 2,100 | 1    | 180          |
    |                                                                |
    |                   Read-Only Posted Sale Lines                 |
    +----------------------------------------------------------------+
    | Vegetable Total: Rs.4,600                                    |
    | Total Bags: 2                                                 |
    | Packaging Rent: Rs.180                                       |
    | Bill Total: Rs.4,780                                          |
    +----------------------------------------------------------------+
    | Settled Amount: Rs.0                                         |
    | Outstanding: Rs.4,780                                        |
    +----------------------------------------------------------------+
    | Close | Print / Retry Print                                   |
    | Receive Payment [Deferred]                                   |
    | Correction [Deferred]                                        |
    | Return [Deferred]                                            |
    +----------------------------------------------------------------+

The actual controls must respect existing permissions
and implementation availability.

### 24.2 Posted View Requirements

- Official bill number is read-only.
- Buyer identity is read-only.
- Working date is read-only.
- Finalized line fields are read-only.
- Historical financial values are read-only.
- Original source identifiers are preserved.
- Financial status is clearly displayed.
- Printing status is clearly displayed.
- Authorized existing settlement information is displayed.
- Unsupported financial actions remain unavailable.

Do not allow a posted bill to be edited through
the Phase 43E draft editor.

---

## 25. Posted Bill Financial Status

Use the existing authoritative balance and settlement contracts.

Do not calculate status solely from a renderer value.

### 25.1 Unpaid

Example:

    Bill Total: Rs.100,000
    Settled Amount: Rs.0
    Outstanding: Rs.100,000

Display:

    UNPAID

### 25.2 Partially Paid

Example of an existing bill settled through
an authorized existing workflow:

    Bill Total: Rs.100,000
    Settled Amount: Rs.80,000
    Outstanding: Rs.20,000

Display:

    PARTIALLY PAID

### 25.3 Fully Paid

Example:

    Bill Total: Rs.100,000
    Settled Amount: Rs.100,000
    Outstanding: Rs.0

Display:

    FULLY PAID

Use existing service definitions for other states,
including cancellations and reversals where applicable.

Do not treat unapplied credit as a settled bill amount.

Do not use the print status to determine
whether a bill has been paid.

---

## 26. Dashboard Integration

Refresh the relevant Dashboard data
after successful local finalization.

### 26.1 Draft to Posted Transition

Before finalization:

    Buyer: KA
    Reference: D-00001
    Status: Draft

After finalization:

    Buyer: KA
    Reference: T-444444
    Status: Unpaid
    Outstanding: Rs.4,780

Expected:

- The active draft row is removed from active draft results.
- The finalized unpaid bill row appears.
- The official bill number is displayed.
- The posted bill can be opened directly.
- The draft and posted bill do not appear as two
  independent financial obligations.

### 26.2 Buyer Cards

For the default zero-payment finalization:

- Buyer Card 01 — No new received-payment amount.
- Buyer Card 02 — No new partial-settlement row.
- Buyer Card 03 — New finalized unpaid bill.

Use the authoritative service projection.

### 26.3 Farmer Cards

After buyer finalization:

- Applicable farmer source entitlements become available.
- New unissued obligations appear in the appropriate
  authorized farmer Dashboard section.
- No farmer payment appears.
- No official farmer bill number is fabricated.

### 26.4 Recent Bills

Refresh recent sale-line information.

Display:

- Official buyer bill number.
- Buyer short code.
- Farmer short code.
- Vegetable.
- Billing weight.
- Package quantity.
- Price.
- Rent.
- Recorded line amount.

Selecting a row must preserve the exact bill
and sale line identifiers.

### 26.5 Refresh Timing

Refresh once the local financial commit is confirmed.

Do not wait for:

- Cloud synchronization.
- Printer completion.
- Later farmer bill issuance.

If Dashboard refresh fails after commit,
show the known posted result and provide a safe refresh.

Do not repeat finalization to refresh Dashboard data.

---

## 27. Buyer Bill Printing

Reuse the existing Phase 29 financial document
and print-job services.

Do not create a second printing architecture.

### 27.1 Finish + Print Sequence

    Validate Draft
          |
          v
    Commit Buyer Sale
          |
          v
    Obtain Official Bill ID and Number
          |
          v
    Resolve Existing Financial Document
          |
          v
    Create or Resolve Authorized Print Job
          |
          v
    Display Print Result

Printing must occur only after
successful financial finalization.

### 27.2 Financial Document Requirements

Use existing approved bill templates.

Display the appropriate existing financial information:

- Stall identity.
- Official buyer bill number.
- Date.
- Buyer information.
- Finalized vegetable lines.
- Recorded billing weights.
- Price per kilogram.
- Recorded package information.
- Packaging rent.
- Official total.
- Applicable settlement information.

Preserve Sinhala rendering support.

Do not redesign all existing printer templates
during this phase.

### 27.3 Print Status

Use the actual existing print-job lifecycle.

Possible presentation states include:

- Not Printed.
- Pending.
- Printing.
- Printed.
- Failed.
- Unknown.

Do not invent unsupported print-job states.

Display financial posting status separately.

---

## 28. Printer Failure and Safe Retry

A printer failure must never undo
a successfully committed buyer sale.

### Example

    Bill Number: T-444444

    Financial Status: Posted — Unpaid

    Print Status: Failed

Display a clear result:

    Buyer bill T-444444 was successfully finalized.

    Printing failed.

    Retry Print

### Requirements

- Preserve the original buyer bill.
- Preserve the original financial document.
- Preserve the original document number.
- Preserve all buyer and farmer ledger effects.
- Preserve the original finalization result.
- Resolve the existing print-job status.
- Retry the original pending or failed job using
  the existing print mechanism.

Do not call sale finalization again.

Do not create another financial bill.

Do not create another buyer receivable.

Do not create another farmer entitlement.

### Unknown Print Outcome

If the printer response is uncertain:

- Display the actual known print-job status.
- Use existing job-resolution mechanisms.
- Avoid uncontrolled duplicate physical printing.
- Distinguish an original print retry from a deliberate reprint.

Full reprint workflow enhancements belong to Phase 43I.

---

## 29. Financial Posting and Payment Boundary

Phase 43F must preserve a clear separation between:

- Buyer sale finalization.
- Buyer payment posting.
- Buyer payment allocation.
- Buyer credit application.
- Buyer refund processing.

### Default New Workspace Behaviour

    Finalized Bill Total = Rs.4,780

    Payment Posted = Rs.0

    Outstanding = Rs.4,780

The new workspace must not automatically receive payment.

### Existing Legacy Behaviour

Existing authorized payment functionality
must remain operational.

Do not remove or modify legitimate legacy capabilities.

### Future Phase 43H Compatibility

Prepare a committed buyer bill result that Phase 43H
can use for payment allocation.

Preserve:

- Official bill ID.
- Buyer identity.
- Original total.
- Authoritative outstanding amount.
- Relevant concurrency or balance reference.
- Existing financial document reference.

If future finalization and payment are combined,
they must either:

1. Use an approved atomic financial transaction; or
2. Use explicitly separate, recoverable operations with
   independent committed statuses and retry targets.

Do not pretend that separate financial transactions
are one atomic transaction.

Do not introduce the combined payment workflow
during Phase 43F.

---

## 30. Finalization Idempotency

Prevent duplicate financial posting.

Reuse the existing operation-ID and idempotency mechanism.

If the existing finalization service lacks sufficient protection,
extend it minimally with appropriate regression tests.

### Example

    Draft: D-00001

    Finalization Operation: OP-001

    First Request: Successful

    Repeated Request: OP-001

Expected:

    Same committed buyer bill result.

No second sale is created.

### Requirements

- Preserve one logical operation identity.
- Detect repeated requests.
- Prevent duplicate financial effects.
- Return the original committed result when appropriate.
- Reject reuse of an operation ID with different inputs.
- Preserve authorization when retrieving a previous result.
- Persist sufficient operation information for safe recovery.
- Do not depend only on disabled UI buttons.

Protect against:

- Held Enter.
- Double-click.
- Repeated Finish.
- Repeated Finish + Print.
- Renderer retry.
- Network timeout.
- Host-service restart.
- Concurrent terminal requests.

Two different operation IDs targeting the same draft
must not create two finalized bills.

---

## 31. Concurrent Finalization Protection

Multiple authorized terminals may access the same draft.

### Example

    Terminal A opens Draft D-00001.

    Terminal B opens Draft D-00001.

    Terminal A finalizes the draft.

    Terminal B attempts to finalize the same draft.

Expected:

- Only one finalized buyer bill exists.
- Only one official buyer bill number is allocated
  to the successful sale.
- Farmer entitlements are established once.
- The second request returns an existing authorized result
  or an explicit finalized-draft conflict.
- No duplicate financial posting occurs.

### Additional Concurrency Cases

Handle:

- Draft updated by another terminal before finalization.
- Draft line removed by another terminal.
- Draft discarded by another terminal.
- Buyer deactivated before finalization.
- Farmer deactivated before finalization.
- Catalog record changed before finalization.
- Applicable package rule changed.
- Applicable commission rule changed.
- Service readiness changed before commit.

Perform authoritative state validation
inside the required transaction boundary.

Do not silently finalize a stale draft version.

---

## 32. Failed Finalization and Unknown Outcomes

Differentiate the following results.

### 32.1 Validation Failure

Expected:

- No financial transaction is committed.
- The draft remains available.
- Operator input remains preserved.
- The relevant validation error is displayed.

### 32.2 Transaction Failure

Expected:

- The required financial transaction is rolled back.
- No partial ledger effects remain.
- The draft remains in the correct authoritative state.
- A safe retry is available when appropriate.

### 32.3 Unknown Outcome

Example:

    The service commits the sale.

    The network connection fails before the response
    reaches the desktop application.

Expected:

- Do not assume the finalization failed.
- Preserve the original operation ID.
- Query or resolve the existing operation result.
- Prevent a new independent finalization submission.
- Retrieve the original committed bill if it exists.

### 32.4 Successful Commit With Secondary Failure

Examples:

- Dashboard refresh failure.
- Cloud upload failure.
- Printer failure.

Expected:

- The buyer bill remains successfully finalized.
- Secondary operation status is displayed separately.
- Retry only the failed secondary operation.

---

## 33. Keyboard and Popup Behaviour

Preserve the existing Phase 43B and 43E keyboard contracts.

### Draft Mode

- F10 saves and closes a valid draft.
- Enter follows the existing line-entry sequence.
- + recalls the previous vegetable or price.
- Esc closes the deepest active UI layer first.
- Tab and Shift+Tab preserve accessible focus navigation.

### Finalization Review Mode

- Enter moves to or activates the intended confirmation control.
- Esc returns to the draft before financial submission.
- Repeated Enter must not create multiple submissions.
- Unrelated function keys must not open another primary popup.

### Finalization Pending Mode

- Prevent duplicate submission.
- Prevent unsafe draft edits.
- Prevent starting another finalization operation.
- Preserve the current operation identity.
- Handle close requests safely.

Do not imply that closing the popup cancels
an already submitted financial transaction.

### Posted Mode

- Draft editing shortcuts must not modify posted records.
- Close returns to the Dashboard.
- Authorized print controls remain available.
- Payment, correction and return actions remain deferred
  according to their implementation phases.

### Cashier Shortcut Protection

Preserve existing:

    billing-shortcuts.ts

Do not globally redefine existing Ctrl-based shortcuts.

Do not change Cashier keyboard behaviour.

---

## 34. Maximum Three-Stage User Flow

The normal successful Buyer Bill finalization
must remain within three navigation stages.

### U06 — Finalize Existing Draft

    Step 01:

    Dashboard → Select Existing Draft

    Step 02:

    Review Draft Lines and Authoritative Totals

    Step 03:

    Confirm Finish or Finish + Print → Posted Result

### Finish Without Printing

    D → B Draft → Confirm and Return to D

### Finish With Printing

    D → B Draft → Confirm, Commit and Print Result

If printing fails, expose the existing print retry
without requiring the operator to recreate the bill.

### Posted Bill Reopening

    D → B Posted View → Review

Read-only viewing requires no unnecessary navigation stages.

Do not bypass financial validation or recovery requirements
to satisfy the three-stage user-flow target.

---

## 35. History and Future Action Integration

Preserve existing authorized History and document routes.

A finalized buyer bill must remain searchable using:

- Official buyer bill number.
- Buyer short code.
- Authorized date filters.
- Existing document reference.

Use stable identifiers.

### Future Actions

| Functionality | Target Phase |
|---|---|
| Buyer payment and allocation | 43H |
| Bill-to-Bill settlement | 43H |
| Buyer credit application | 43H |
| Finalized bill correction | 43I |
| Bill cancellation | 43I |
| Payment reversal | 43I |
| Enhanced reprint workflow | 43I |
| Buyer return | 43J |
| Refund and return-credit operations | 43K |

Prepare appropriate source context for later phases.

Do not implement these new workflows in Phase 43F.

Do not expose placeholder controls that appear
to perform completed financial transactions.

---

## 36. Offline and LAN Behaviour

Preserve the existing offline-first architecture.

### 36.1 Internet Unavailable

When the authoritative local host is available
and existing authorization permits billing:

- Draft finalization remains available.
- Buyer bill numbering remains local and authoritative.
- Financial transactions are committed locally.
- Required outbox events remain pending.
- Local printing may continue.
- Dashboard data reflects local committed results.

Do not require an active internet connection
for an existing supported offline financial operation.

### 36.2 LAN Host Unavailable

When the terminal cannot reach the local host:

- Disable new financial finalization.
- Preserve current draft input.
- Display the actual connectivity failure.
- Do not issue a local terminal-only buyer bill number.
- Do not create an independent financial ledger.

### 36.3 Connection Lost During Finalization

- Preserve the operation ID.
- Treat the outcome as uncertain until resolved.
- Do not generate a new financial request.
- Resolve the original operation after reconnecting.
- Retrieve the original posted result when committed.

### 36.4 Host Reconnection

After reconnecting:

- Revalidate the staff session.
- Revalidate device access.
- Refresh service readiness.
- Resolve pending operation outcomes.
- Refresh the authoritative bill or draft state.

---

## 37. Recovery and Maintenance Restrictions

Preserve all existing recovery restrictions.

Inspect the existing monitoring and readiness contracts.

Respect service restrictions such as:

    recovery_maintenance

Use the actual service-provided values.

Finalization must be blocked when:

- The database cannot safely accept financial writes.
- Recovery maintenance prohibits billing.
- Document-number continuation is unsafe.
- The device or staff session is unauthorized.
- The existing authoritative readiness contract prohibits posting.

Display the existing restriction reason.

Direct the operator to the authorized owner
or recovery workflow where appropriate.

Do not override restrictions from the renderer.

Do not modify the existing document-number recovery policy.

---

## 38. Local Database and Migration Safety

Prefer the existing sale finalization schema.

Inspect all migrations introduced by Phases 43C–43E.

### Potential Compatibility Requirements

- Draft-to-posted-bill linkage.
- Temporary identity financial references.
- Package-rule snapshots.
- Gross and net weight snapshots.
- Rent snapshots.
- Commission snapshots.
- Approved rounding information.
- Finalization operation identity.
- Finalization audit metadata.

These are potential requirements,
not mandatory new tables or columns.

### Migration Requirements

- Use the next available migration version.
- Preserve existing buyer drafts.
- Preserve existing buyer bills.
- Preserve existing farmer entitlements.
- Preserve existing farmer bills.
- Preserve existing ledger entries.
- Preserve historical financial snapshots.
- Preserve document counters.
- Preserve pending outbox events.
- Preserve existing party and catalog IDs.
- Preserve existing foreign-key relationships.
- Preserve existing backup and recovery compatibility.

Do not reset the database.

Do not introduce destructive migrations.

Do not fabricate historical snapshot values
using current catalog rules.

---

## 39. Local Service Contracts

Reuse the existing authoritative finalization endpoint
or service handler.

Conceptual operation responsibilities:

| Operation | Responsibility |
|---|---|
| Read draft | Retrieve current authoritative draft |
| Preview finalization | Validate intended calculation |
| Finalize draft | Perform authorized financial posting |
| Resolve finalization | Retrieve existing operation outcome |
| Read posted bill | Retrieve immutable bill information |
| Read bill status | Retrieve authoritative settlement state |
| Resolve document | Retrieve existing financial document |
| Print document | Use existing authorized print service |
| Retry print | Retry the appropriate existing print job |

Use actual repository contract names.

### Conceptual Finalization Request

    {
      draftId,
      expectedDraftVersion,
      operationId,
      approvedCalculationReference
    }

This is an illustrative contract.

Do not force an incompatible request shape
onto existing callers.

Do not accept client-supplied financial totals
as authoritative posted amounts.

### Conceptual Finalization Result

    {
      operationId,
      draftId,
      buyerBillId,
      buyerBillNumber,
      workingDate,
      financialStatus,
      billTotal,
      settledAmount,
      outstandingAmount,
      documentReference
    }

Return only information authorized for the current staff role.

Do not expose restricted financial information unnecessarily.

---

## 40. Synchronization Compatibility

Reuse the existing local outbox and cloud ingestion pipeline.

### Requirements

- Create required financial outbox records
  within the appropriate local transaction boundary.
- Preserve existing event identifiers.
- Preserve stable buyer bill IDs.
- Preserve official bill numbers.
- Preserve source sale line IDs.
- Preserve farmer entitlement references.
- Preserve approved calculation snapshots.
- Preserve tenant isolation.
- Preserve event ordering.
- Preserve idempotent cloud ingestion.
- Preserve existing pending events.

### Internet Offline Example

    Buyer bill finalized locally.

    Financial Status: Posted.

    Cloud Sync Status: Pending.

Expected:

- The local sale remains valid.
- The Dashboard displays authoritative local values.
- Cloud upload retries safely when available.
- The cloud receives the logical transaction once.

Do not create a second local sale
because cloud synchronization failed.

### Cloud Compatibility Gate

Before enabling a new persisted financial contract,
verify that:

- Cloud ingestion accepts the event schema.
- Existing web projections interpret the values correctly.
- Buyer balances reconcile.
- Farmer entitlements reconcile.
- Commission values reconcile.
- Packaging and rounding values are interpreted correctly.
- Historical readers remain compatible.

Do not send unsupported financial events to production.

Do not redesign the existing web dashboard.

---

## 41. Backup and Recovery Compatibility

Verify that finalized buyer transactions
remain compatible with existing backup and recovery.

### Requirements

Backups must preserve the applicable:

- Official buyer bills.
- Finalized sale lines.
- Buyer receivables.
- Farmer source entitlements.
- Financial calculation snapshots.
- Finalization operation references.
- Document-number counters.
- Pending outbox events.
- Financial documents.
- Print-job data according to existing backup policy.

### Restore Verification

After restoring an isolated backup:

- Existing buyer bill IDs remain valid.
- Official buyer bill numbers remain unchanged.
- Buyer balances reconcile.
- Farmer entitlements reconcile.
- Historical financial documents remain reproducible.
- Duplicate finalization protection remains effective
  within the applicable recovery contract.
- Document-number continuation remains safe.

Respect existing cloud-ahead and recovery safeguards.

Do not perform destructive recovery testing
against production data.

---

## 42. Cashier and Legacy Compatibility

Phase 43F must not break the existing working system.

Preserve:

- Existing Cashier Dashboard.
- Existing Cashier workflows.
- Existing Cashier keyboard shortcuts.
- Existing Cashier permissions.
- Existing legacy buyer billing workflow.
- Existing draft service contracts.
- Existing sale finalization behaviour.
- Existing payment services.
- Existing farmer entitlement services.
- Existing reports.
- Existing financial document templates.
- Existing synchronization and recovery contracts.

### Shared Service Compatibility

When extending a shared financial service:

- Preserve valid legacy request behaviour.
- Preserve existing financial calculation results
  for unchanged approved legacy inputs.
- Use explicit compatible contract boundaries where required.
- Reject unsafe incompatible requests.
- Do not discard required new snapshot information.
- Do not introduce separate ledgers for the new workspace.

The feature flag must not be used
as the only financial compatibility boundary.

### Feature Flag OFF

When the Billing Staff workspace is disabled:

- Existing authorized screens remain available.
- Existing posted buyer bills remain accessible.
- Existing financial records remain intact.
- Existing shared services remain safe.
- No new permission is granted or removed.

---

## 43. Common UI States

Reuse the Phase 43B common UI state components.

| State | Expected Behaviour |
|---|---|
| Draft Ready | Display editable draft |
| Invalid Draft | Explain validation failure |
| Unsaved Changes | Save before finalization |
| Review Required | Display finalization preview |
| Stale Calculation | Require updated preview |
| Finalizing | Disable duplicate submission |
| Posted | Display official buyer bill |
| Unpaid | Display authoritative outstanding amount |
| Partially Paid | Display authoritative settlement status |
| Fully Paid | Display authoritative settlement status |
| Print Pending | Show existing print-job status |
| Print Failed | Offer safe print retry |
| Forbidden | Explain insufficient permission |
| Host Unavailable | Block unsafe financial writes |
| Maintenance | Display service restriction |
| Concurrent Conflict | Refresh authoritative record |
| Unknown Outcome | Resolve original operation |
| Sync Pending | Display local commit and cloud status separately |
| Deferred Action | Identify unavailable future functionality |

Never display an uncommitted draft as a posted bill.

Never display a successfully committed bill as unposted
because printing or synchronization failed.

---

## 44. Audit Requirements

Reuse the existing financial audit architecture.

For a successful buyer finalization, preserve
the appropriate existing audit information:

- Stall ID.
- Staff identity.
- Device identity.
- Source draft ID.
- Draft version.
- Buyer identity.
- Official buyer bill ID.
- Official buyer bill number.
- Finalization operation ID.
- Working date.
- Finalization timestamp.
- Applicable calculation references.
- Finalized financial totals.
- Relevant source line references.

Use existing timestamp and audit conventions.

Preserve the original financial history.

Do not expose secrets or unnecessary personal information
through application logs.

---

## 45. Financial Safety Invariants

The new finalization workflow must guarantee:

1. One logical draft finalization creates one buyer bill.
2. One successful sale uses one official buyer bill number.
3. Each source sale line produces its correct entitlement effects once.
4. Buyer receivable matches the approved finalized total.
5. Farmer entitlement uses the original approved sale calculation.
6. Historical commission snapshots remain unchanged.
7. Packaging deductions are not applied twice.
8. Packaging rent follows the approved buyer-side treatment.
9. Rounding differences follow the approved accounting contract.
10. No automatic buyer receipt is created.
11. No automatic farmer payout is created.
12. No official farmer bill number is allocated.
13. Posted bill values cannot be edited as draft values.
14. Printer failure does not reverse a sale.
15. Sync failure does not reverse a local sale.
16. Repeated finalization does not duplicate financial effects.
17. Concurrent finalization cannot produce duplicate bills.
18. Unauthorized financial posting is rejected.
19. Tenant isolation remains effective.
20. Existing financial records remain protected.

Use these invariants in automated financial regression tests.

---

## 46. User Flow Mapping

| ID | Functionality | Layout | Phase 43F Status |
|---|---|---|---|
| U02 | Create new draft | B | Existing 43E functionality |
| U03 | Inline registration and temporary identity | B/P | Preserve enabled 43E functionality |
| U04 | Edit draft | B | Existing 43E functionality |
| U05 | Remove line or discard draft | B | Existing 43E functionality |
| U06 | Finalize Buyer Bill | B/D | Implement and verify |
| U07 | Buyer partial or full payment | B/A | Deferred to 43H |
| U08 | Buyer Bill-to-Bill | B/A | Deferred to 43H |
| U09 | Current bill or overpayment | B/A | Deferred to 43H |
| U10 | Existing credit application | B/A | Deferred to 43H |
| U11 | Farmer bill preparation | F | Deferred to 43G |
| U18–U21 | Correction, cancellation, reversal and reprint | H/C | Deferred enhancements to 43I |
| U23–U24 | Posted Buyer Returns | B/R | Deferred to 43J |

Phase 43F completes U06.

Do not mark future workflows complete
merely because their required source records exist.

---

## 47. Required Development Order

### Step 01 — Verify Dependencies

- Inspect Phase 43E implementation.
- Verify stable draft references.
- Verify existing finalization capabilities.
- Verify approved financial decisions.
- Verify registered-party financial linkage.
- Verify temporary-party limitations.
- Inspect existing finalization tests.

### Step 02 — Inspect Existing Financial Service

- Locate authoritative finalization.
- Locate document numbering.
- Locate buyer ledger posting.
- Locate farmer source entitlement creation.
- Locate commission and packaging snapshots.
- Locate transaction and outbox boundaries.
- Locate existing idempotency protection.

### Step 03 — Implement Finalization Review

- Enable appropriate Finish controls.
- Validate draft prerequisites.
- Resolve unsaved changes.
- Display authoritative totals.
- Implement explicit confirmation.

### Step 04 — Integrate Authoritative Finalization

- Reuse the existing financial service.
- Validate draft version.
- Validate current identities and calculation rules.
- Issue the official buyer bill.
- Preserve atomic financial effects.
- Persist the draft-to-bill reference.

### Step 05 — Implement Posted Bill View

- Read-only header.
- Read-only sale lines.
- Original financial values.
- Authoritative settlement status.
- Official bill reference.
- Permission-aware existing actions.

### Step 06 — Integrate Dashboard

- Remove active draft classification.
- Display finalized unpaid bill.
- Refresh farmer source entitlements.
- Refresh recent sales.
- Preserve exact record context.

### Step 07 — Integrate Printing

- Finish + Print.
- Existing document generation.
- Existing print jobs.
- Separate print status.
- Safe print retry.

### Step 08 — Verify Financial Safety

- Duplicate finalization prevention.
- Concurrent finalization protection.
- Unknown outcome handling.
- Atomic rollback.
- Authorization.
- Recovery restrictions.
- Approved calculation snapshots.

### Step 09 — Verify Compatibility

- Legacy caller compatibility.
- Cashier regression.
- Cloud synchronization.
- Backup and restore.
- Historical document preservation.
- Financial report reconciliation.

### Step 10 — Test and Validate

- Execute Phase 43F test cases.
- Execute affected existing regression tests.
- Record remaining blockers.
- Update the traceability matrix.
- Establish readiness for Phase 43G.

---

## 48. Phase 43F Test Cases

Use a dedicated development or QA stall.

Use synthetic financial data.

Do not test destructive scenarios against production records.

Preserve master roadmap test IDs F01–F05.

Additional detailed tests extend the original acceptance coverage.

### F01 — Buyer Finalization With Zero Payment (U06)

Prepare a valid draft:

    Buyer: KA

    Farmer: SU

    Vegetable: Carrot

    Net Billing Weight: 10 kg

    Price per kg: Rs.200

    Packaging Rent: Rs.0

    Commission per kg: Rs.15

Steps:

1. Enable the Billing Staff workspace.
2. Sign in as authorized Billing Staff.
3. Open the saved draft.
4. Review the authoritative totals.
5. Select Finish.
6. Confirm finalization.
7. Inspect the committed bill.
8. Inspect the Dashboard.
9. Inspect the related buyer and farmer financial records.

Expected Result:

    Buyer Bill Total: Rs.2,000

    Buyer Settled Amount: Rs.0

    Buyer Outstanding: Rs.2,000

    Commission: Rs.150

    Farmer Entitlement: Rs.1,850

Additionally:

- Exactly one buyer bill is finalized.
- Exactly one valid T number is allocated.
- The active draft is no longer editable.
- The buyer bill appears as unpaid.
- The farmer source entitlement is linked to the original sale.
- Required ledger and outbox records exist.
- No buyer payment is created.
- No farmer payment is created.
- No F number is allocated.

### F02 — Finish + Print and Printer Failure

Steps:

1. Prepare a valid buyer draft.
2. Disconnect the test printer or use an approved failure fixture.
3. Select Finish + Print.
4. Confirm finalization.
5. Inspect the financial result.
6. Inspect the print-job status.
7. Restore printer availability.
8. Retry the existing print job.

Expected Result:

- The buyer sale is committed once.
- The original T number is preserved.
- The financial status remains posted and unpaid.
- Print failure is displayed separately.
- Retrying print does not create another sale.
- Retrying print does not create another entitlement.
- The same original financial document is printed.

### F03 — Duplicate Finalization and Concurrent Requests

Steps:

1. Prepare one valid draft.
2. Submit finalization.
3. Repeat the same request using the same operation ID.
4. Attempt a second operation against the finalized draft.
5. Repeat using two authorized LAN terminals.
6. Simulate a response timeout where supported.

Expected Result:

- Exactly one finalized buyer bill exists.
- The successful bill has one official document number.
- Financial obligations are created once.
- Commission effects are recorded once.
- Price history is updated only as required once.
- Duplicate requests resolve safely.
- Concurrent requests cannot post another sale.
- Unknown outcomes do not trigger another financial operation.

### F04 — Posted Bill Protection and Authorization

Steps:

1. Open a finalized buyer bill.
2. Attempt to edit its buyer.
3. Attempt to edit a finalized sale line.
4. Attempt to remove a finalized line.
5. Sign in without the existing finalization capability.
6. Attempt finalization through the UI and direct service tests.
7. Apply an existing isolated recovery restriction.
8. Attempt another finalization.

Expected Result:

- Posted bill information is read-only.
- Draft mutation endpoints reject finalized records.
- Unauthorized finalization is rejected.
- Recovery restrictions remain effective.
- No unauthorized financial record is created.
- No new staff capability is granted.

### F05 — Synchronization and Legacy Financial Reconciliation

Steps:

1. Record existing historical financial values.
2. Finalize a valid synthetic buyer bill.
3. Verify local buyer and farmer balances.
4. Synchronize through the existing outbox worker.
5. Verify cloud ingestion.
6. Compare local and cloud reports at a matching cutoff.
7. Retry synchronization.
8. Run existing legacy sale and Cashier tests.

Expected Result:

- The logical financial transaction is applied once.
- Local and cloud buyer balances reconcile.
- Farmer entitlement values reconcile.
- Historical financial records remain unchanged.
- Existing document counters remain safe.
- Existing Cashier workflows remain compatible.
- Existing service callers remain compatible.

### F06 — Packaging Rule Financial Posting

Execute only after the relevant packaging decision
has been approved.

Input:

    Vegetable: Tomato
    Package: Box
    Gross Weight: 25 kg
    Package Quantity: 1
    Deduction: 4 kg
    Price: Rs.100/kg
    Rent: Rs.180/package
    Commission: Rs.5/kg

Expected Result:

    Net Billing Weight: 21 kg

    Vegetable Value: Rs.2,100

    Packaging Rent: Rs.180

    Buyer Bill Total: Rs.2,280

    Commission: Rs.105

    Farmer Entitlement: Rs.1,995

Verify:

- Preview matches committed values.
- Buyer ledger matches the official total.
- Farmer entitlement matches the source line.
- Historical package and commission snapshots are preserved.
- Existing reports reconcile.

If the required decision is unresolved,
verify that posting remains blocked.

### F07 — Final-Bill Rounding

Execute only after the relevant rounding decision
has been approved.

Prepare:

    Line 01: Rs.100.40

    Line 02: Rs.100.40

Expected Result:

    Unrounded Total: Rs.200.80

    Final Buyer Bill Total: Rs.201.00

    Rounding Difference: Rs.0.20

Verify:

- Fractional line amounts remain preserved.
- Approved final-bill rounding is applied.
- Buyer receivable equals Rs.201.
- Rounding differences follow the approved ledger policy.
- Farmer entitlement and commission remain correct.
- Reports reconcile.

Do not assume the rounding difference is commission income.

### F08 — Multiple Farmers in One Buyer Bill

Prepare one buyer draft containing:

    Line 01: Farmer SU

    Line 02: Farmer NI

Steps:

1. Enter valid lines for both farmers.
2. Save the draft.
3. Finalize the buyer bill.
4. Inspect the farmer source entitlements.
5. Inspect Dashboard farmer sections.

Expected Result:

- Exactly one buyer bill exists.
- Both finalized sale lines retain their original farmer IDs.
- Each farmer receives only the appropriate entitlement.
- Both entitlements link to the original T bill.
- No farmer bill is issued.
- No farmer payment is created.

### F09 — Historical Calculation Snapshot Integrity

Steps:

1. Finalize a synthetic bill using an approved package rule.
2. Record its financial values and source references.
3. Change the applicable package configuration.
4. Change the applicable commission rule.
5. Reopen the existing posted bill.
6. Compare its original values and documents.

Expected Result:

- Original weight deduction remains unchanged.
- Original packaging rent remains unchanged.
- Original commission remains unchanged.
- Original farmer entitlement remains unchanged.
- Original buyer total remains unchanged.
- Future applicable calculations use approved new rules.

### F10 — Stale Draft Version

Steps:

1. Open the same draft on Terminal A and Terminal B.
2. Modify and save the draft on Terminal A.
3. Attempt to finalize the old version on Terminal B.
4. Retrieve the latest draft.
5. Review the updated totals.
6. Confirm the current valid version.

Expected Result:

- Stale finalization is rejected.
- Newer draft changes are not overwritten.
- The operator must review the latest financial values.
- Only the confirmed current draft version is finalized.

### F11 — Stale Package or Commission Configuration

Steps:

1. Prepare a valid draft using an approved rule.
2. Change the applicable configuration on another terminal.
3. Attempt finalization using the previous preview.

Expected Result:

- Approved snapshot/version policy is enforced.
- Incompatible stale calculations cannot be posted.
- Changed financial values require review.
- No unapproved calculation is silently applied.

### F12 — Invalid and Empty Draft Finalization

Attempt to finalize drafts containing:

- No accepted sale lines.
- Missing buyer.
- Invalid farmer.
- Invalid vegetable.
- Invalid packaging reference.
- Unsupported negative weight.
- Invalid price.
- Missing applicable rule.
- Unsupported temporary identity.
- Unresolved financial calculation.

Expected Result:

- Each invalid finalization is rejected.
- Draft input remains preserved.
- Appropriate validation information is displayed.
- No financial ledger effects remain.
- No partial sale is created.

### F13 — Temporary Identity Financial Compatibility

Execute successful temporary-party finalization only
when the financial identity contract is approved.

Steps:

1. Prepare a supported temporary buyer.
2. Prepare a supported temporary farmer.
3. Create a valid linked draft.
4. Finalize the draft.
5. Reopen the posted bill.
6. Inspect buyer and farmer financial references.
7. Verify synchronization and recovery compatibility.

Expected Result:

- Stable financial identity references are preserved.
- No fake permanent master record is created.
- No orphan ledger reference exists.
- Historical documents preserve the temporary code.
- Future authorized history lookup remains possible.

If temporary financial linkage is unavailable:

- Finalization must be rejected.
- The draft must remain recoverable.
- Record the positive integration test as BLOCKED.

### F14 — Atomic Transaction Rollback

Use existing financial failure-injection tests.

Simulate a failure during supported finalization stages,
including:

- Sale creation.
- Sale-line persistence.
- Buyer ledger posting.
- Farmer entitlement creation.
- Audit or outbox persistence.

Expected Result:

- The failed transaction leaves no partial financial effects.
- No orphan sale line remains.
- No duplicate entitlement remains.
- No uncommitted financial event is uploaded.
- The authoritative draft state remains consistent.
- Document-number handling follows the existing safe contract.

### F15 — Unknown Finalization Outcome

Steps:

1. Submit a valid finalization operation.
2. Simulate connection loss after commit
   but before the desktop receives the response.
3. Reconnect the terminal.
4. Resolve the original operation.

Expected Result:

- The original committed buyer bill is retrieved.
- The same official number is displayed.
- No second financial transaction is created.
- The Dashboard reflects the authoritative committed result.

### F16 — Posted Buyer Bill View

Steps:

1. Open a newly finalized unpaid buyer bill.
2. Inspect its official reference and recorded values.
3. Open an existing partially paid bill.
4. Open an existing fully paid bill.
5. Attempt draft-style mutations.

Expected Result:

- All posted bill modes display authoritative values.
- Unpaid, partial and fully paid statuses are correct.
- Finalized fields are read-only.
- Historical financial snapshots remain unchanged.
- Unsupported actions remain safely unavailable.

### F17 — Dashboard Draft Transition

Steps:

1. Create two independent drafts for the same buyer.
2. Finalize the first draft.
3. Refresh the Dashboard.
4. Open the finalized unpaid bill.
5. Reopen the second draft.

Expected Result:

- Only the finalized draft leaves active draft results.
- The finalized bill appears with its official T number.
- The second draft remains available.
- The correct bill and draft IDs are preserved.
- The same financial obligation is not counted twice.

### F18 — Existing Price History

Steps:

1. Record current price history.
2. Prepare a draft without finalizing.
3. Verify price history remains unchanged.
4. Finalize the draft.
5. Verify the existing approved price-history update.
6. Retry the same finalization request.

Expected Result:

- Draft activity does not modify price history.
- Successful finalization updates price history correctly.
- Duplicate requests do not duplicate price-history effects.
- Existing minimum, maximum and average rules remain intact.

### F19 — Internet Offline Finalization

Steps:

1. Start an authorized local host.
2. Disconnect internet while preserving LAN.
3. Open a valid buyer draft.
4. Finalize the draft.
5. Inspect local financial records.
6. Restore internet connectivity.
7. Verify synchronization.

Expected Result:

- Supported local billing remains available.
- The sale commits locally.
- Official numbering remains safe.
- Dashboard values update locally.
- Cloud synchronization remains pending until available.
- Cloud ingestion does not duplicate the transaction.

### F20 — LAN Host Failure

Steps:

1. Open a valid draft on a terminal.
2. Disconnect the terminal from the authoritative host.
3. Attempt to finalize.
4. Restore host connectivity.
5. Resolve any uncertain operation outcome.

Expected Result:

- Unsafe financial posting is blocked.
- The terminal does not generate its own bill number.
- Existing draft input remains protected.
- No conflicting local ledger is created.
- Finalization resumes only after authoritative validation.

### F21 — Tenant Isolation

Steps:

1. Sign in to Test Stall A.
2. Attempt to finalize a draft from Test Stall B.
3. Attempt to access another stall's posted buyer bill.
4. Attempt to retrieve another stall's operation result.
5. Attempt unauthorized financial document printing.

Expected Result:

- Cross-stall access is rejected.
- Cross-stall financial posting is rejected.
- No unauthorized bill or financial result is exposed.
- Existing tenant boundaries remain effective.

### F22 — Backup and Recovery

Steps:

1. Finalize synthetic buyer bills.
2. Record official numbers and financial values.
3. Create and verify an isolated development backup.
4. Restore it into a disposable environment.
5. Reopen historical posted bills.
6. Verify buyer and farmer financial references.
7. Verify existing safe numbering and recovery behaviour.

Expected Result:

- Restored financial records remain correct.
- Original buyer bill numbers remain unchanged.
- Source farmer entitlements remain linked.
- Historical documents remain reproducible.
- Recovery safeguards prevent unsafe duplicate posting.

### F23 — Cashier and Feature Flag Regression

Steps:

1. Enable the Billing Staff workspace.
2. Test the new Buyer Bill finalization path.
3. Sign in as Cashier.
4. Test existing Cashier navigation and keyboard shortcuts.
5. Execute an existing authorized legacy sale workflow.
6. Disable the Billing Staff workspace feature flag.
7. Verify existing authorized screens.

Expected Result:

- Cashier workflows remain unchanged.
- Existing legacy finalization remains operational.
- Existing payment services remain operational.
- No new capability is granted.
- Posted records remain accessible.
- Feature flag OFF preserves existing application behaviour.

### F24 — No Automatic Payment or Farmer Bill

Steps:

1. Prepare and finalize a valid buyer draft.
2. Inspect payments.
3. Inspect allocations.
4. Inspect farmer bills.
5. Inspect document counters.
6. Inspect buyer and farmer financial statements.

Expected Result:

- Buyer receivable is created correctly.
- Farmer source entitlement is created correctly.
- No buyer receipt is created.
- No payment allocation is created.
- No farmer payout is created.
- No official farmer bill is created.
- No farmer bill counter is consumed.

### F25 — Performance and Capacity

Use the established Phase 43 workload.

Verify:

- Draft finalization latency.
- Financial transaction duration.
- Concurrent terminal behaviour.
- Dashboard refresh latency.
- Posted bill loading.
- Print-job creation.
- Outbox processing.
- Database contention.

Expected Result:

- Existing Phase 43 performance requirements remain satisfied.
- Financial correctness is preserved under load.
- No uncontrolled duplicate requests occur.
- No excessive database contention is introduced.
- Measurements are recorded against the existing baseline.

---

## 49. Required Regression Testing

Discover and use the actual repository test commands.

Execute applicable checks:

- Lint.
- Type checking.
- Unit tests.
- Integration tests.
- Desktop build.
- Local service build.
- Shared contract tests.
- Existing buyer draft tests.
- Existing sale finalization tests.
- Existing POS tests.
- Buyer financial ledger tests.
- Farmer entitlement tests.
- Commission engine tests.
- Packaging calculation tests.
- Financial rounding tests.
- Document-number tests.
- Print-job tests.
- Financial transaction rollback tests.
- Idempotency tests.
- LAN concurrency tests.
- Authorization tests.
- Tenant isolation tests.
- Database migration tests.
- Price-history tests.
- Existing financial report tests.
- Synchronization tests.
- Backup and recovery tests.
- Existing Cashier regression tests.
- Applicable Phase 41–43 tests.

Do not change existing test expectations
merely to hide a regression.

Record pre-existing and newly introduced failures separately.

---

## 50. Simple Developer Smoke Test

This smoke test verifies the minimum development foundation
before starting Phase 43G.

It does not replace full Phase 43F acceptance.

### Setup

1. Start the existing local stall service.
2. Apply required migrations using existing startup commands.
3. Enable the Billing Staff workspace:

       $env:POLIVO_BILLING_STAFF_WORKSPACE = "1"

4. Start or restart Desktop.
5. Sign in as an authorized local Billing Staff user.
6. Ensure the existing bills.finalize capability is available.
7. Ensure at least one valid registered buyer, registered farmer,
   active vegetable and approved package configuration exists.

Use a financial calculation path that is approved for posting.

Do not activate unresolved package or rounding rules
merely to complete the smoke test.

### Smoke 01 — Finalize Buyer Bill

1. Press F10 or reopen a saved buyer draft.
2. Prepare a valid line using 10 kg at Rs.200/kg
   with an approved zero-deduction, zero-rent package.
3. Confirm Finish.

Expected:

    Buyer Bill Total: Rs.2,000

    Buyer Outstanding: Rs.2,000

    Commission: Rs.150

    Farmer Entitlement: Rs.1,850

These values assume the configured Rs.15/kg commission rule.

Verify one official T number is generated.

### Smoke 02 — Posted Bill View

1. Return to the Main Dashboard.
2. Find the finalized unpaid buyer bill.
3. Open it.

Expected:

- Official buyer bill number is displayed.
- Status is Unpaid.
- Outstanding amount is correct.
- Finalized fields cannot be edited.

### Smoke 03 — Farmer Source

Inspect the existing authorized farmer entitlement view
or relevant service/test data.

Expected:

- Correct source farmer entitlement exists.
- Original buyer bill reference is preserved.
- No official F number has been allocated.
- No farmer payment exists.

### Smoke 04 — Finish + Print

1. Prepare a separate valid buyer draft.
2. Select Finish + Print.
3. Verify the committed buyer bill and print status.

If printing fails:

- The posted bill remains valid.
- Retry targets only the existing print operation.

### Smoke 05 — Duplicate Protection

Attempt to repeat an already completed finalization
using the supported test mechanism.

Expected:

- No second buyer bill.
- No second buyer receivable.
- No second farmer entitlement.

### Smoke Completion

Record actual results.

Return the development feature flag to OFF
when the new workspace is not being tested.

Full LAN, cloud synchronization, backup/recovery
and performance acceptance may remain pending for development
continuation when they do not block the next phase's implementation.

Do not mark them as PASS if they have not been executed.

---

## 51. Full Manual QA Checklist

### Buyer Finalization

- [ ] Finish is available only for eligible authorized drafts.
- [ ] Finish + Print uses the same financial finalization path.
- [ ] Unsaved changes are resolved before finalization.
- [ ] Invalid drafts cannot be finalized.
- [ ] Finalization preview matches the posted values.
- [ ] Official buyer bill number is allocated correctly.
- [ ] Exactly one finalized buyer bill is created.
- [ ] Existing document counters remain safe.

### Financial Posting

- [ ] Buyer receivable is correct.
- [ ] Farmer source entitlements are correct.
- [ ] Commission values are correct.
- [ ] Packaging calculations are approved and correct.
- [ ] Rounding follows the approved policy.
- [ ] Historical financial snapshots are preserved.
- [ ] No automatic buyer payment is created.
- [ ] No automatic farmer payment is created.
- [ ] No farmer bill number is allocated.

### Posted Bill View

- [ ] Posted bill number is read-only.
- [ ] Posted buyer identity is read-only.
- [ ] Posted working date is read-only.
- [ ] Finalized line values are read-only.
- [ ] Existing unpaid status is correct.
- [ ] Existing partial status is correct.
- [ ] Existing fully paid status is correct.
- [ ] Deferred financial actions remain safely unavailable.

### Dashboard

- [ ] Finalized draft leaves active draft results.
- [ ] Posted unpaid buyer bill appears.
- [ ] Official buyer bill number is searchable.
- [ ] Correct farmer source entitlements appear.
- [ ] Recent bills refresh.
- [ ] Unrelated drafts remain unchanged.
- [ ] Financial obligations are not duplicated.

### Printing

- [ ] Finish does not automatically print.
- [ ] Finish + Print uses the committed financial document.
- [ ] Print status is separate from financial status.
- [ ] Printer failure preserves the posted sale.
- [ ] Print retry targets the original job or document.
- [ ] Original bill number remains unchanged.

### Security and Concurrency

- [ ] Duplicate finalization is prevented.
- [ ] Concurrent finalization is prevented.
- [ ] Stale drafts cannot be silently finalized.
- [ ] Unknown outcomes resolve safely.
- [ ] Unauthorized finalization is rejected.
- [ ] Cross-stall access is rejected.
- [ ] Recovery restrictions remain effective.
- [ ] Existing permissions remain unchanged.

### Integration

- [ ] Existing Cashier functionality remains operational.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Existing reports reconcile.
- [ ] Existing price history remains correct.
- [ ] Cloud synchronization remains compatible.
- [ ] Backup and restore remain operational.
- [ ] Feature flag remains disabled by default.

---

## 52. Business Decision Register

Review and update the existing Phase 43A decision register.

Do not introduce competing decision IDs.

Confirm or document the following dependencies.

### Decision 01 — Role and Capability Boundary

- Existing finalization capability.
- Posted document access.
- Authorized print and print-retry operations.
- Deferred payment and correction permissions.

### Decision 02 — Packaging Rules

- Approved vegetable-specific rule resolution.
- Approved manual override behaviour.
- Approved stale-rule handling.
- Gross and per-package weight compatibility.
- Packaging rent ledger treatment.

### Decision 03 — Financial Precision and Rounding

- Approved monetary storage and precision.
- Final-bill rounding.
- Rounding difference accounting.
- Farmer entitlement precision.
- Commission precision.
- Report and allocation compatibility.

### Temporary Financial Identity

- Safe buyer and farmer financial linkage.
- Stable ledger relationships.
- Historical document preservation.
- Cloud synchronization compatibility.
- Backup and recovery compatibility.

### Finalization and Printing

- Existing document creation timing.
- Print-job retry behaviour.
- Unknown print outcome handling.
- Existing reprint permissions and lifecycle.

Do not silently invent missing accounting policies.

Keep affected financial operations disabled
until the required decisions are resolved.

---

## 53. QA Evidence Requirements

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
- Source draft ID.
- Draft version.
- Finalized buyer bill ID.
- Official buyer bill number.
- Sale line IDs.
- Farmer source entitlement IDs.
- Finalization operation ID.
- Relevant financial document ID.
- Relevant print-job ID.
- Applicable package rule reference.
- Applicable commission rule reference.
- Expected financial values.
- Actual financial values.
- Relevant ledger and outbox references.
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

## 54. Required Deliverables

Follow existing repository documentation conventions.

Create or update documents equivalent to:

1. phase-43f-implementation-summary.md
2. phase-43f-buyer-finalization-contracts.md
3. phase-43f-posted-bill-view.md
4. phase-43f-financial-posting-and-idempotency.md
5. phase-43f-printing-integration.md
6. phase-43f-test-results.md
7. phase-43f-acceptance-checklist.md

Update the existing Phase 43A traceability matrix.

Record:

- U06 implementation status.
- Existing draft service reuse.
- Existing finalization service reuse.
- Buyer receivable posting.
- Farmer source entitlement creation.
- Historical financial snapshot compatibility.
- Document-number behaviour.
- Posted bill view implementation.
- Print integration.
- Financial decision approvals.
- Existing Cashier compatibility.
- Database migration changes.
- Synchronization changes.
- Test results.
- Remaining blockers.
- Dependencies for Phase 43G.

Use existing trackers and ADRs
instead of creating unnecessary duplicate documents.

---

## 55. Acceptance Criteria

Phase 43F full acceptance requires:

### Buyer Bill Finalization

- [ ] Relevant Phase 43E dependencies are verified.
- [ ] Existing finalization services are reused where appropriate.
- [ ] Finish is implemented.
- [ ] Finish + Print is implemented.
- [ ] Explicit financial confirmation is implemented.
- [ ] Empty and invalid drafts are rejected.
- [ ] Current draft version is validated.
- [ ] Applicable identities are validated.
- [ ] Approved financial calculations are authoritative.
- [ ] Official buyer bill numbers are generated safely.
- [ ] Finalization is atomic.
- [ ] Buyer receivables are correct.
- [ ] Farmer source entitlements are correct.
- [ ] Existing commission calculations are preserved.
- [ ] Approved packaging calculations are preserved.
- [ ] Approved rounding is correctly reconciled.
- [ ] Historical financial snapshots remain immutable.

### Posted Bill View

- [ ] Layout B supports posted mode.
- [ ] Finalized records are read-only.
- [ ] Official buyer bill references remain unchanged.
- [ ] Financial settlement status is authoritative.
- [ ] Printing status is separate.
- [ ] Dashboard updates after local commit.
- [ ] Draft and posted bill classifications remain distinct.

### Financial Safety

- [ ] Duplicate finalization is prevented.
- [ ] Concurrent finalization is handled safely.
- [ ] Unknown outcomes are recoverable.
- [ ] Failed transactions leave no partial financial records.
- [ ] Printer failure does not reverse a committed sale.
- [ ] Print retry does not duplicate financial posting.
- [ ] Sync failure does not reverse a local sale.
- [ ] No automatic buyer payment is created.
- [ ] No automatic farmer payment is created.
- [ ] No farmer bill number is allocated.
- [ ] No unauthorized financial capability is granted.

### Compatibility

- [ ] Existing Cashier workflows remain operational.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Legacy service callers remain compatible.
- [ ] Existing tenant isolation remains effective.
- [ ] Existing recovery restrictions remain effective.
- [ ] Existing price-history behaviour is preserved.
- [ ] Existing historical financial reports remain correct.
- [ ] Required migrations are non-destructive.
- [ ] Synchronization compatibility is verified.
- [ ] Backup and recovery compatibility is verified.
- [ ] Applicable financial regression tests pass.
- [ ] Required QA evidence is recorded.
- [ ] Feature flag remains disabled by default.

### Phase Coverage

- [ ] U06 is fully implemented and verified
      within the approved scope.
- [ ] Farmer source records are ready for Phase 43G.
- [ ] Payment integration contracts are ready for Phase 43H.
- [ ] Deferred workflows are not incorrectly marked complete.

Independent implementation may be recorded as complete
when its applicable checks pass.

Do not declare full Phase 43F acceptance while required
financial, security or compatibility checks remain blocked.

---

## 56. Completion Report

After implementing Phase 43F, provide the following report.

### Phase Status

- Implementation: COMPLETE / INCOMPLETE
- Acceptance: PASS / FAIL / BLOCKED
- Developer Smoke: PASS / FAIL / NOT RUN
- Manual QA: PASS / FAIL / NOT RUN
- Financial Rollout: READY / BLOCKED
- Phase 43G Development Readiness: READY / BLOCKED

### Implementation Summary

Describe:

- Buyer draft finalization.
- Finish action.
- Finish + Print action.
- Financial confirmation.
- Authoritative validation.
- Buyer bill numbering.
- Buyer ledger posting.
- Farmer source entitlements.
- Financial snapshots.
- Posted bill view.
- Dashboard integration.
- Print integration.
- Print retry.
- Idempotency.
- Concurrent finalization protection.

### Files Changed

List:

- Files created.
- Files updated.
- Existing components reused.
- Existing services reused.
- Shared financial contracts updated.
- Database migrations.
- Synchronization contract changes.
- Tests created or updated.

### Financial Verification

Provide actual verified results for:

    Buyer Bill Number:

    Buyer Bill Total:

    Buyer Settled Amount:

    Buyer Outstanding:

    Farmer Source Entitlement:

    Commission:

    Packaging Rent:

    Rounding Adjustment:

    Farmer Bill Counter Effect:

    Payment Records Created:

    Finalization Operation ID:

Do not invent test results.

### Testing Results

Provide:

- Automated tests executed.
- Manual tests executed.
- Passed tests.
- Failed tests.
- Blocked tests.
- Unexecuted tests.
- Financial rollback results.
- Duplicate finalization results.
- LAN concurrency results.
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
- Temporary financial identity status.
- Approved calculation paths.
- Blocked calculation paths.

### Remaining Limitations

Identify:

- Unsupported temporary-party posting.
- Unresolved package or rounding policies.
- Pending live LAN QA.
- Pending printing QA.
- Pending cloud synchronization QA.
- Pending backup and recovery QA.
- Existing permission restrictions.
- Deferred payment functionality.
- Deferred farmer bill issuance.

### Manual Tasks

Provide simple, beginner-friendly instructions
for any manual tasks I must complete.

Include:

1. Starting the local stall service.
2. Applying required migrations if necessary.
3. Enabling the Billing Staff workspace in development.
4. Signing in with the intended local staff role.
5. Preparing valid registered-party test data.
6. Creating a Buyer Bill draft.
7. Finalizing the draft.
8. Checking the official buyer bill number.
9. Checking the posted unpaid bill.
10. Checking the corresponding farmer source entitlement.
11. Testing Finish + Print.
12. Testing printer failure and safe retry.
13. Returning the feature flag to its default OFF state.

Separate essential developer smoke checks
from complete production acceptance testing.

Do not request unnecessary external service configuration.

---

## 57. Readiness for Phase 43G

Phase 43G depends on correctly posted buyer sales
and their source farmer entitlements.

Before starting Phase 43G, verify:

- [ ] At least one valid registered-party buyer draft
      can be finalized successfully.
- [ ] The official buyer bill ID and number are correct.
- [ ] Finalized sale line IDs are stable.
- [ ] Farmer identities are linked correctly.
- [ ] Farmer source entitlement values are correct.
- [ ] Source weight and price snapshots are preserved.
- [ ] Source commission snapshots are preserved.
- [ ] Source package information is preserved.
- [ ] The original buyer bill reference is available.
- [ ] Farmer source entitlements are discoverable
      through the existing authorized service.
- [ ] Buyer finalization does not issue an F number.
- [ ] Buyer finalization does not pay the farmer.
- [ ] Duplicate farmer entitlement creation is prevented.
- [ ] Existing farmer bill service compatibility is verified.
- [ ] Existing financial calculation tests pass.
- [ ] Relevant unresolved decisions are documented.

Independent Phase 43G development may proceed when
its required source-sale contracts are verified.

Do not activate dependent financial functionality
while its required safety contracts remain unresolved.

Pending full-system acceptance tests must remain recorded
as BLOCKED or NOT RUN until completed.

---

## 58. Final Instructions

Implement Phase 43F only.

Do not automatically start Phase 43G.

Do not redesign Cashier functionalities.

Do not modify existing Cashier keyboard shortcuts.

Do not grant additional staff capabilities.

Do not create duplicate sale finalization services.

Do not create duplicate financial calculation engines.

Do not create duplicate financial ledgers.

Do not bypass temporary identity restrictions.

Do not enable unresolved packaging calculations
for financial posting.

Do not enable unresolved rounding policies
for financial posting.

Do not trust client-supplied financial totals.

Do not silently finalize stale drafts.

Do not allow partial financial transaction commits.

Do not create duplicate buyer bill numbers.

Do not reset existing document counters.

Do not create duplicate buyer receivables.

Do not create duplicate farmer entitlements.

Do not allocate official farmer bill numbers.

Do not automatically receive buyer payments.

Do not automatically pay farmers.

Do not implement new Bill-to-Bill allocations.

Do not allow direct editing of finalized records.

Do not reverse financial transactions
because printing failed.

Do not repeat sale finalization
to retry printing or synchronization.

Do not modify historical finalized documents.

Do not introduce destructive database migrations.

Keep the existing system operational.

Keep the Billing Staff workspace disabled by default.

Reuse existing architecture, services and components.

Resolve regressions before declaring completion.

After the applicable acceptance criteria have passed,
create a Phase 43F checkpoint using the project's
existing version-control conventions.

Next Phase:

43G — Farmer Bill Preparation, Issuance and Source Validation

