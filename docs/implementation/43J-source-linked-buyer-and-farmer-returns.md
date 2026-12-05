
# Phase 43J — Source-Linked Buyer and Farmer Returns

## 1. Project Context

Project: Polivo Market System

The original Phases 01–43 established the existing working system.

Phase 43A established the baseline, scope and financial safety contracts.

Phase 43B introduced the Billing Staff Dashboard,
popup architecture, keyboard navigation and role boundary.

Phase 43C introduced Buyer and Farmer management
and the temporary identity foundation.

Phase 43D established vegetable catalog management,
packaging rules and financial calculation compatibility.

Phase 43E introduced Buyer Bill drafts
and keyboard-first bill entry.

Phase 43F introduced Buyer Bill finalization,
buyer receivables and farmer source entitlements.

Phase 43G introduced Farmer Bill preparation,
official issuance and source validation.

Phase 43H introduced buyer receipts, farmer payments,
Bill-to-Bill allocations, buyer credits, farmer advances
and cheque handover.

Phase 43I introduced History, finalized corrections,
cancellations, payment reversals and printing.

Phase 43J implements physical vegetable returns
for buyers and farmers.

The objective is to allow Billing Staff to manage returned
vegetables accurately at every financial settlement stage,
while preserving original bills, financial history,
commission calculations and farmer payment records.

Every posted physical return must be linked
to its original financial source.

Returned vegetables physically received by the stall
must be recorded as traceable return stock.

Later refund settlement, returned-stock resale
and disposal belong to Phase 43K.

Existing Cashier functionalities must remain protected.

---

## 2. Phase Definition

| Property | Description |
|---|---|
| Phase | 43J |
| Dependencies | 43D, 43F–43I |
| Existing Foundation | 20–22, 24–30 |
| Primary Layout | R — Returns |
| Related Layouts | B, F, A, H, D |
| Primary Coverage | U23–U27 |
| Integration Coverage | U10, U22 |
| Next Phase | 43K |

Phase 43J introduces financial adjustments
and physical returned-stock intake.

A physical return must not be implemented
as a destructive modification of a finalized bill.

All authoritative financial and stock mutations
must be performed through the local stall service.

---

## 3. Required Reference Documents

Before implementation, review:

1. Polivo-Billing-Staff-Roadmap-43A-43M.md
   or the actual retained master roadmap filename.
2. Polivo-Billing-Staff-Design-Review-SI(3).html
3. Original Billing Staff user scenarios,
   particularly Scenario 05.
4. Test Cases Document (User Scenarios), if available.
5. Phase 43A baseline inspection and safety contracts.
6. Phase 43A role and capability matrix.
7. Phase 43A business rule decision register.
8. Phase 43B Dashboard and popup contracts.
9. Phase 43C party identity contracts.
10. Phase 43D packaging and calculation contracts.
11. Phase 43E Buyer Bill draft implementation.
12. Phase 43F Buyer Bill finalization implementation.
13. Phase 43G Farmer Bill issuance implementation.
14. Phase 43H settlement and allocation implementation.
15. Phase 43I correction and reversal implementation.
16. Original Phase 20 — Commission Engine.
17. Original Phase 21 — Financial Ledgers and Opening Balances.
18. Original Phase 22 — Buyer Billing Service.
19. Original Phase 24 — Farmer Bill Generation.
20. Original Phase 25 — Corrections and Reversals.
21. Original Phase 26 — Payments and Allocations.
22. Original Phase 27 — Cheque Management.
23. Original Phase 28 — Statements and Outstanding Balances.
24. Original Phase 29 — Printing.
25. Original Phase 30 — Reports and Exports.
26. Existing synchronization and recovery documentation.
27. Existing project Cursor Rules and ADRs.

Relevant Grey Box Layouts:

- D — Main Dashboard.
- B — Buyer Bill.
- F — Farmer Bill.
- A — Financial Allocation.
- H — History and Documents.
- R — Returns and Resale.
- Q — Future Return Reports.

Use the latest approved design as the functional target.

Use the actual repository implementation
as the technical foundation.

The expanded phase sequence separates later refund
settlement and stock disposition into Phase 43K.

---

## 4. Confirmed Business Rules

The following rules come from the latest Billing Staff design.

### 4.1 Buyer Returns

- A return must reference its original sale line.
- Return value uses the original sale price.
- Returned weight must not exceed available returnable weight.
- Return value first reduces the source bill's outstanding debt.
- Only the excess may be refunded or retained as buyer credit.
- Packaging rent is not refunded.
- Existing credits remain available for future eligible bills.
- Staff explicitly select the excess settlement treatment.

### 4.2 Farmer Returns

- Farmer liability must reflect the applicable returned vegetables.
- Existing advances and payouts must be inspected.
- If the farmer has already been fully paid,
  the stall bears the applicable loss.
- The original farmer payout must remain preserved.
- The reason for the loss must be recorded.

### 4.3 Commission

- Use the original applied commission rate.
- Reduce the applicable commission report amount
  for returned vegetables.
- Do not deduct commission twice.
- Do not use today's commission configuration
  for historical returns.

### 4.4 Return Authorization

The approved design specifies:

- No additional return deadline.
- No separate Owner approval for each return.
- Authorized Billing Staff can perform returns.

The existing financial capability must still be enforced.

Do not bypass Phase 43A Decision 01
or existing service-level authorization.

### 4.5 Returned Stock

- Physically received vegetables must be traceable.
- Record the physical returned quantity once.
- Future resale proceeds belong to the stall.
- Future resale and disposal must reference the return lot.
- Profit and loss must not be fabricated
  when an approved cost basis is unavailable.

---

## 5. Pre-Implementation Readiness Gate

### 5.1 Buyer Bill Readiness

Verify that Phase 43F supports:

- Stable buyer bill IDs.
- Official T bill numbers.
- Stable finalized sale-line IDs.
- Original buyer identity.
- Original farmer identity per line.
- Original vegetable identity.
- Original gross and net billing weights.
- Original price per kilogram.
- Original packaging rent.
- Original commission snapshot.
- Authoritative buyer outstanding balances.

### 5.2 Farmer Bill Readiness

Verify that Phase 43G supports:

- Stable farmer source entitlement references.
- Official F bill numbers.
- Original T bill relationships.
- Source-line-to-farmer-bill relationships.
- Eligible unissued farmer source queries.
- Original entitlement amounts.
- Duplicate source inclusion protection.

### 5.3 Settlement Readiness

Verify the applicable Phase 43H functionality:

- Buyer receipts.
- Buyer payment allocations.
- Available buyer credits.
- Farmer payouts.
- Farmer advances.
- Applied farmer advances.
- Farmer cheque handover.
- Authoritative outstanding balances.
- Existing financial statements.

### 5.4 Correction and Reversal Readiness

Verify that Phase 43I supports:

- Original document preservation.
- Source-linked corrections.
- Replacement documents.
- Cancellation relationships.
- Reversal relationships.
- Existing allocation dependency checks.
- Financial impact previews.
- Financial audit records.

### 5.5 Return Service Readiness

Inspect whether the original system already supports:

- Physical return records.
- Source-linked return quantities.
- Return financial adjustments.
- Return-generated buyer credits.
- Immediate buyer refunds.
- Farmer entitlement adjustments.
- Stall-loss accounting.
- Returned-stock lots.

Classify each requirement as:

    REUSE
    ADAPT
    NEW
    CONFLICT
    BLOCKED

Do not assume that Phase 25 financial reversals
already provide complete physical return functionality.

### 5.6 Development Versus Production Acceptance

Independent UI, source lookup and preview implementation
may proceed when their technical dependencies are verified.

Do not activate financial return posting until
the applicable accounting, authorization, synchronization
and financial safety requirements are verified.

---

## 6. Phase Objectives

- Implement Layout R — Returns.
- Integrate the Returns Dashboard entry point.
- Integrate Return actions into posted Buyer Bills.
- Integrate Return actions into Farmer Bill views.
- Search original bills and sale lines.
- Display original sale information.
- Display previously returned quantities.
- Calculate remaining returnable quantities.
- Support partial vegetable returns.
- Support full vegetable returns.
- Implement buyer returns before full settlement.
- Implement buyer returns after full settlement.
- Implement source bill debt-first settlement.
- Implement immediate cash refunds.
- Implement return-generated buyer credits.
- Integrate return credits with Phase 43H allocation.
- Implement farmer returns before farmer bill issuance.
- Implement farmer returns after advance or partial payment.
- Implement farmer returns after full payment.
- Preserve original farmer payouts.
- Record approved stall-loss adjustments.
- Preserve original commission calculations.
- Record commission reductions accurately.
- Create traceable returned-stock lots.
- Prevent duplicate financial and stock effects.
- Integrate return history.
- Refresh Dashboard cards.
- Preserve financial statements and reports.
- Prepare return lots and credit records for Phase 43K.

---

## 7. Strict Implementation Scope

### 7.1 In Scope

- Returns popup.
- Original sale-line lookup.
- Buyer return workflow.
- Farmer return workflow.
- Partial return quantity.
- Full return quantity.
- Return reason.
- Return eligibility validation.
- Historical price validation.
- Historical commission validation.
- Returnable quantity calculation.
- Authoritative return preview.
- Source bill debt reduction.
- Immediate buyer refund.
- Return-generated buyer credit.
- Existing buyer credit application integration.
- Farmer entitlement adjustment.
- Existing farmer payment dependency inspection.
- Farmer overpayment identification.
- Approved stall-loss recording.
- Physical returned-stock intake.
- Return lot creation.
- Return transaction history.
- Return financial documents.
- Dashboard integration.
- Financial reconciliation.
- Idempotency.
- Concurrent return protection.
- Synchronization compatibility.
- Backup and recovery compatibility.
- Automated and manual regression testing.

### 7.2 Out of Scope

Do not implement or redesign:

- Cashier Dashboard.
- Cashier workflows.
- Cashier keyboard shortcuts.
- Cashier permission templates.
- Unapproved staff capability grants.
- Existing Buyer Bill draft architecture.
- Existing Farmer Bill issuance architecture.
- Existing correction and reversal architecture.
- Later refund settlement against available return credit.
- Returned-stock resale.
- Returned-stock disposal.
- New returned-stock profit and loss engine.
- Full return-report interface.
- Daily expense entry.
- Original Phase 44.

### 7.3 Phase Boundary

Phase 43J creates:

- Physical return records.
- Financial return adjustments.
- Immediate refunds, when explicitly selected.
- Return-generated buyer credits.
- Traceable returned-stock lots.

Phase 43K implements:

- U28 — Later refund against unused credit.
- U29 — Returned-stock resale.
- U30 — Returned-stock disposal.

Phase 43L implements:

- Return registers and financial reports.
- Commission reconciliation presentation.
- Return-related income and expenses.
- Approved resale profit and loss reporting.

Do not mark deferred workflows as complete.

---

## 8. Inspect the Existing Repository

Before writing code, identify:

- Existing buyer sale-line storage.
- Existing farmer source entitlement storage.
- Existing finalized financial snapshots.
- Existing correction and replacement relationships.
- Existing cancelled sale representation.
- Existing buyer receivable ledger.
- Existing farmer payable ledger.
- Existing payment allocation model.
- Existing buyer credit model.
- Existing farmer advance model.
- Existing cheque lifecycle.
- Existing refund contracts.
- Existing inventory or stock movement contracts.
- Existing financial adjustment contracts.
- Existing commission report readers.
- Existing historical price calculations.
- Existing document numbering.
- Existing audit records.
- Existing outbox and cloud ingestion.
- Existing transaction boundaries.
- Existing idempotency mechanisms.
- Existing database migrations.
- Existing automated tests.

Document the actual repository paths,
contracts, types and capabilities.

Reuse existing financial services wherever possible.

Do not create a second buyer ledger,
farmer ledger or credit system.

---

## 9. Billing Staff Role and Permission Boundary

Reuse the existing Billing Staff workspace feature flag:

    isBillingStaffWorkspaceEnabled()

The feature flag must remain disabled by default.

Use the intended local staff role:

    billing_staff

### 9.1 Capability Inspection

Identify the actual existing capabilities required for:

- Reading original buyer bills.
- Reading original farmer bills.
- Reading source sale lines.
- Reading return history.
- Creating physical returns.
- Adjusting buyer obligations.
- Creating immediate refunds.
- Creating return-generated credits.
- Adjusting farmer entitlements.
- Recording approved stall losses.
- Recording returned-stock intake.
- Printing return documents.

Do not invent capability names.

### 9.2 Authorization Rules

Every durable return operation must validate:

- Authenticated staff session.
- Authorized device.
- Active stall.
- Required financial capability.
- Current service readiness.
- Current source eligibility.
- Current returnable quantity.
- Current payment and allocation state.

Authorization must be enforced by
the authoritative local service.

Feature flags do not grant authorization.

### 9.3 Owner Approval and Return Deadline

The approved business rule does not require:

- A separate Owner approval for every return.
- A fixed number of days after the original sale.

Do not introduce these additional restrictions.

Existing authorization, financial working-date rules
and recovery safeguards remain applicable.

A return may reference an older sale without
rewriting or reopening the original working date.

### 9.4 Permission Changes

If Phase 43A Decision 01 has approved
additional Billing Staff return capabilities:

- Implement only the approved grants.
- Document the capability matrix before and after.
- Preserve existing service-level checks.
- Add positive and negative authorization tests.
- Keep unrelated permissions unchanged.
- Keep Cashier permissions unchanged.

If approval is unresolved, keep the affected
financial return functionality disabled.

---

## 10. Returns Popup — Layout R

Implement Layout R using the reusable popup shell
established during Phase 43B.

The Main Dashboard must remain mounted and visible
behind the Returns popup.

Only one primary popup may be active.

### 10.1 Entry Points

| Entry Point | Behaviour |
|---|---|
| Dashboard — Returns | Open return search |
| Buyer Bill — Return | Open exact source buyer bill |
| Farmer Bill — Return | Open exact farmer source context |
| History — Return | Open selected eligible financial source |
| Existing Return Record | Open read-only return details |

Do not assign an additional global keyboard shortcut
without updating the approved shortcut contract.

### 10.2 Grey Box Layout

    +--------------------------------------------------------------------+
    | RETURNS                                                Close [X]   |
    +--------------------------------------------------------------------+
    | Search: [ Bill Number / Buyer / Farmer                     ]       |
    | Date:   [ Today / Date Range ]                                     |
    | Action: [ Buyer Return / Farmer Return                    v ]      |
    +--------------------------------------------------------------------+
    | Source Line | Sold kg | Returned kg | Available kg | Return kg     |
    |-------------|---------|-------------|--------------|---------------|
    | T-444444/CA | 25      | 5           | 20           | [ 4 ]         |
    +--------------------------------------------------------------------+
    | Vegetable: Carrot                                                  |
    | Original Price: Rs.100/kg                                         |
    | Original Commission: Rs.5/kg                                      |
    | Return Reason: [ Quality issue                                ]   |
    +--------------------------------------------------------------------+
    | BUYER IMPACT                      | FARMER IMPACT                   |
    | Return Value: Rs.400              | Commission Reduction: Rs.20    |
    | Source Outstanding: Rs.300        | Entitlement Impact: Rs.380     |
    | Debt Reduction: Rs.300            | Existing Payments: [ Actual ]  |
    | Excess: Rs.100                    | Remaining Liability: [ Actual ]|
    +--------------------------------------------------------------------+
    | Excess Treatment:                                                 |
    | ( ) Refund Now                                                     |
    | ( ) Keep as Buyer Credit                                          |
    +--------------------------------------------------------------------+
    | Physical Goods Received: [ ]                                      |
    | Return Stock Quantity: [ 4 kg ]                                   |
    | Return Lot: [ Generated on successful commit, if received ]        |
    | Stall Loss Reason: [ If applicable                            ]    |
    +--------------------------------------------------------------------+
    | Resale / Disposal: Available in Phase 43K                          |
    +--------------------------------------------------------------------+
    | Back | View Source | Preview Impact | Confirm Return              |
    +--------------------------------------------------------------------+

The values are synthetic examples.

The farmer entitlement impact shown above
does not automatically mean that an existing payout
can be reversed or recovered.

Use the actual authoritative settlement state.

### 10.3 Layout Requirements

- Source search.
- Date filter.
- Return action selector.
- Original sale-line table.
- Original sold quantity.
- Previously returned quantity.
- Remaining returnable quantity.
- Current return quantity.
- Original price.
- Original commission.
- Return reason.
- Buyer financial impact.
- Farmer financial impact.
- Existing allocation information.
- Refund or credit selection.
- Physical stock intake information.
- Stall-loss reason where applicable.
- Financial impact preview.
- Explicit confirmation.

Use the existing Polivo design system.

---

## 11. Return Modes

Layout R must support:

### Buyer Return Mode

Used when a buyer returns vegetables
from an original posted buyer sale.

### Farmer Return Mode

Used when returned vegetables require
an adjustment to the corresponding farmer entitlement.

### Read-Only Return History Mode

Used when inspecting an existing return transaction.

### Restricted Mode

Used when the return cannot be safely processed because of:

- Invalid source.
- Insufficient returnable quantity.
- Unsupported financial dependency.
- Missing authorization.
- Unresolved accounting policy.
- Host unavailability.
- Recovery restrictions.

### Future Stock Action Modes

Prepare context for:

- Returned-stock resale.
- Returned-stock disposal.
- Later credit refund.

Do not enable these new operations until Phase 43K.

---

## 12. Physical Return Versus Correction

A physical return means goods are actually returned
or an approved physical return event has occurred.

A correction means the original information was incorrect.

### Example A — Incorrect Weight Entry

The operator enters 25 kg instead of 20 kg.

No vegetables are physically returned.

Use:

    Phase 43I — Correction

Do not create returned stock.

### Example B — Physical Return

The original buyer purchased 25 kg correctly.

Later, the buyer returns 5 kg.

Use:

    Phase 43J — Physical Return

Record the source-linked financial effects
and physical stock intake.

### Example C — Unposted Draft Adjustment

The buyer rejects 5 kg before the sale is finalized.

Use:

    Phase 43E — Draft Editing

Do not create a posted financial return.

### Requirements

- Preserve the distinction between these operations.
- Use existing correction services for incorrect entries.
- Use return services for actual physical returns.
- Do not use cancellation as a substitute for a partial return.
- Do not create inventory from a financial correction.

---

## 13. Original Sale-Line Search

Allow authorized searching by:

- Original T bill number.
- Original F bill number.
- Buyer short code.
- Farmer short code.
- Buyer name.
- Farmer name.
- Vegetable.
- Original transaction date.
- Existing return reference.

Use stable financial identifiers.

### Requirements

- Retrieve exact original source sale lines.
- Preserve the original buyer identity.
- Preserve the original farmer identity.
- Preserve original vegetable information.
- Preserve original source price.
- Preserve original commission.
- Preserve original package information.
- Retrieve previous return history.
- Retrieve current financial dependencies.

Do not identify a returnable sale line
only by vegetable name or displayed row index.

A bill may contain multiple lines
for the same vegetable.

Each source line must remain independently identifiable.

---

## 14. Source Eligibility Validation

A posted physical return requires an eligible source.

Verify:

- Source exists.
- Source belongs to the active stall.
- Source is a valid posted sale.
- Source has a stable sale-line ID.
- Original financial values are available.
- Applicable buyer identity is valid.
- Applicable farmer identity is valid.
- Remaining returnable quantity is positive.
- Existing corrections are resolved.
- Existing cancellations are resolved.
- Existing return history is available.
- Existing financial allocation state is known.

### Corrected Source

If the original source has been replaced or corrected:

- Resolve the current authorized source relationship.
- Preserve the original historical reference.
- Determine effective returnable quantity.
- Include prior returns across the applicable source lineage.

Do not allow original and replacement records
to provide two independent returnable quantities
for the same physical sale.

### Cancelled Source

A cancelled source must not automatically
remain available for a physical return.

Use the approved eligibility and dependency rules.

Block unsupported source states.

---

## 15. Returnable Quantity Calculation

The authoritative local service must calculate
the remaining returnable quantity.

### Formula

For an ordinary active source:

    Remaining Returnable Quantity =
        Effective Sold Quantity
        - Previously Valid Returned Quantity

Use the approved correction and return lineage
when the effective sold quantity has changed.

### Example

    Original Sold Quantity: 25 kg

    Previously Returned Quantity: 5 kg

    Remaining Returnable Quantity: 20 kg

New Requested Return:

    4 kg

Expected:

    Remaining Returnable Quantity After Return: 16 kg

### Validation

Reject:

- Negative returned quantity.
- Unsupported zero quantity.
- Invalid decimal precision.
- Return above the available quantity.
- Return against an unrelated source.
- Return against an already exhausted source.
- Duplicate return submission.

### Example — Excess Return

    Remaining Returnable Quantity: 20 kg

    Requested Return Quantity: 21 kg

Expected:

    Return rejected.

No financial or stock mutation occurs.

---

## 16. Gross Weight and Billing Weight Compatibility

Preserve the Phase 43D packaging contracts.

The original source may contain:

- Gross measured weight.
- Package quantity.
- Individual package weights.
- Package weight deduction.
- Net billing weight.

The return must use the appropriate approved
vegetable billing-weight basis.

### Example

Original Tomato Box Sale:

    Gross Weight: 25 kg

    Package Deduction: 4 kg

    Net Billing Weight: 21 kg

The maximum returnable vegetable quantity
must follow the approved source billing quantity.

Do not assume 25 kg of vegetables
were sold merely because gross weight was 25 kg.

### Requirements

- Clearly label the returned weight basis.
- Preserve supported decimal precision.
- Do not deduct original packaging weight twice.
- Do not invent individual package weights.
- Do not refund packaging rent.

If returned produce is weighed with packaging,
use an approved weight-conversion contract.

If no safe conversion is available,
block that input path rather than guessing.

---

## 17. Original Price and Commission Snapshot

Every return must use the original applicable
sale-line financial snapshot.

### Example

Original Sale:

    Billing Weight: 25 kg

    Price per kg: Rs.100

    Commission per kg: Rs.5

Current Market Price:

    Rs.140/kg

Current Commission Configuration:

    Rs.10/kg

Returned Quantity:

    4 kg

Expected:

    Return Value: 4 × 100 = Rs.400

    Commission Reduction: 4 × 5 = Rs.20

Do not calculate the return using Rs.140/kg.

Do not calculate historical commission reduction
using Rs.10/kg.

### Requirements

Preserve:

- Original price.
- Original commission rate.
- Original calculation rule reference.
- Original billing weight basis.
- Original packaging rent.
- Applicable historical monetary precision.

For older source records with incomplete snapshots,
use only authoritative supported historical values.

Do not fabricate missing financial information.

---

## 18. Return Financial Calculation

For an ordinary return:

    Gross Produce Return Value =
        Returned Billing Weight × Original Price per kg

    Commission Reduction =
        Returned Billing Weight × Original Commission per kg

    Farmer Entitlement Adjustment =
        Gross Produce Return Value - Commission Reduction

Use existing authoritative source values
and the approved return accounting policy.

### Confirmed Example

    Returned Quantity: 10 kg

    Original Price: Rs.200/kg

    Original Commission: Rs.15/kg

Calculation:

    Gross Produce Return Value:
        10 × 200 = Rs.2,000

    Commission Reduction:
        10 × 15 = Rs.150

    Farmer Entitlement Portion:
        2,000 - 150 = Rs.1,850

Expected:

| Component | Amount |
|---|---:|
| Gross Produce Return Value | Rs.2,000 |
| Commission Reduction | Rs.150 |
| Farmer Entitlement Portion | Rs.1,850 |

The Rs.2,000 buyer return value
already includes the Rs.150 commission portion.

Do not subtract Rs.150 again from the buyer's return value.

Do not add an additional Rs.150 refund.

The actual farmer liability adjustment depends
on the original farmer settlement state.

---

## 19. Packaging Rent — Nonrefundable

The approved design states that packaging rent
is not refunded during a physical vegetable return.

### Example

Original Buyer Bill:

    Vegetable Value: Rs.2,100

    Packaging Rent: Rs.180

    Original Buyer Bill Total: Rs.2,280

The buyer returns all 21 kg of vegetables.

Expected:

    Produce Return Value: Rs.2,100

    Packaging Rent Refunded: Rs.0

    Original Packaging Rent Remains: Rs.180

### Unpaid Bill Example

    Original Outstanding: Rs.2,280

    Return Adjustment: Rs.2,100

Expected:

    Remaining Outstanding: Rs.180

### Requirements

- Preserve the original packaging rent snapshot.
- Do not automatically refund package charges.
- Do not calculate the return from the entire bill total.
- Distinguish vegetable return value from package rent.
- Preserve the correct packaging rent report amount.

A mistaken packaging charge is a correction issue.

Use Phase 43I for an eligible billing correction,
not an unsupported physical return adjustment.

---

## 20. Financial Precision and Rounding

Reuse approved Phase 43D financial precision contracts.

### Requirements

- Preserve original fractional monetary values.
- Preserve original bill rounding adjustments.
- Use supported quantity precision.
- Calculate partial returns using authoritative money types.
- Reconcile cumulative partial return values.
- Prevent rounding differences from creating excess refunds.
- Prevent cumulative return value from exceeding
  the applicable original returnable produce value.

Do not round each calculation independently
without an approved policy.

Do not silently allocate rounding differences
to farmer entitlement or commission.

If the partial-return rounding policy is unresolved,
keep affected financial posting unavailable
until the appropriate decision is approved.

---

## 21. Buyer Return Before Finalization — U22

Preserve the existing Phase 43E behaviour.

If the buyer bill remains an unposted draft:

- Open the draft using Layout B.
- Edit the affected quantity.
- Remove the rejected draft line when appropriate.
- Recalculate the draft.
- Save the draft.

Do not create:

- A posted return.
- A buyer refund.
- A buyer credit.
- A commission reversal.
- A farmer entitlement adjustment.
- A returned-stock lot derived from an unposted sale.

Physical goods not previously sold must follow
the appropriate existing inventory or arrival contract.

Do not fabricate a return against a sale
that never occurred.

---

## 22. Buyer Return — Unpaid Bill (U23)

Allow a buyer to return vegetables
from an unpaid posted buyer bill.

### User Flow

    Dashboard → Buyer Bill / Return
              → Enter Quantity and Confirm Return

### Example

    Original Buyer Bill: Rs.10,000

    Previously Paid: Rs.0

    Outstanding: Rs.10,000

    Produce Return Value: Rs.3,000

Expected:

    Debt Reduction: Rs.3,000

    Remaining Outstanding: Rs.7,000

    Refund: Rs.0

    Buyer Credit Created: Rs.0

### Requirements

- Preserve the original T number.
- Preserve the original bill principal.
- Record the linked return adjustment.
- Reduce the active obligation correctly.
- Preserve original sale lines.
- Adjust applicable farmer financial effects.
- Record commission reduction once.
- Record actual physically received vegetables.

Do not issue another buyer bill
for the remaining Rs.7,000.

---

## 23. Buyer Return — Partially Paid Bill (U23)

Allow a physical return from
a partially settled buyer bill.

### Example A — Return Below Outstanding

    Original Bill: Rs.10,000

    Previously Paid: Rs.8,000

    Outstanding: Rs.2,000

    Produce Return Value: Rs.1,000

Expected:

    Debt Reduction: Rs.1,000

    Remaining Outstanding: Rs.1,000

    Refund: Rs.0

    Buyer Credit: Rs.0

### Example B — Return Equals Outstanding

    Outstanding: Rs.2,000

    Produce Return Value: Rs.2,000

Expected:

    Debt Reduction: Rs.2,000

    Remaining Outstanding: Rs.0

    Refund: Rs.0

    Buyer Credit: Rs.0

### Example C — Return Exceeds Outstanding

    Original Bill: Rs.10,000

    Previously Paid: Rs.8,000

    Outstanding: Rs.2,000

    Produce Return Value: Rs.3,000

Expected:

    Debt Reduction: Rs.2,000

    Remaining Outstanding: Rs.0

    Excess Return Value: Rs.1,000

The operator must explicitly select:

- Refund Rs.1,000 immediately.

Or:

- Retain Rs.1,000 as buyer credit.

Do not refund the entire Rs.3,000
while leaving the original Rs.2,000 debt unpaid.

---

## 24. Debt-First Return Settlement

This is a locked business rule.

The return value first reduces
the outstanding balance of the original source buyer bill.

### Ordinary Formula

    Debt Reduction =
        Minimum of Return Value and Eligible Source Bill Debt

    Excess Return Value =
        Return Value - Debt Reduction

    Remaining Source Bill Debt =
        Original Outstanding - Debt Reduction

### Requirements

- Use the authoritative current source bill balance.
- Reduce the original source bill obligation first.
- Do not automatically settle unrelated previous bills.
- Do not create negative bill outstanding balances.
- Do not automatically convert excess value into credit.
- Require an explicit refund or credit choice.

An existing buyer credit or unrelated outstanding bill
must not change this source-bill debt-first rule.

When source bills have already used other return adjustments,
calculate the current balance from the actual ledger.

---

## 25. Buyer Return — Fully Paid Bill (U24)

Allow a physical return from
a fully settled buyer bill.

### User Flow

    Paid Buyer Card → Buyer Bill / Return
                    → Review and Confirm Return

### Example

    Original Buyer Bill: Rs.10,000

    Previously Paid: Rs.10,000

    Outstanding: Rs.0

    Produce Return Value: Rs.3,000

Expected:

    Debt Reduction: Rs.0

    Excess Return Value: Rs.3,000

Available settlement choices:

    Refund Now: Rs.3,000

Or:

    Buyer Credit: Rs.3,000

### Requirements

- Preserve the original buyer receipt.
- Preserve the original T bill.
- Record the new return adjustment.
- Preserve original payment allocations.
- Record the correct refund or credit effect.
- Record applicable commission reduction.
- Resolve the related farmer financial impact.
- Record physically received vegetables once.

Do not delete the original sale line.

Do not reverse the entire original receipt
merely because a partial return occurs.

---

## 26. Immediate Buyer Refund

When excess return value exists,
allow the operator to select Refund Now.

### Example

    Produce Return Value: Rs.3,000

    Source Bill Debt Reduction: Rs.2,000

    Refundable Excess: Rs.1,000

Operator selects:

    Refund Now

Expected:

    Source Bill Outstanding: Rs.0

    Actual Cash Refund: Rs.1,000

    New Available Buyer Credit: Rs.0

### Requirements

- Require the appropriate refund capability.
- Require explicit refund confirmation.
- Record the actual confirmed money movement.
- Preserve the original source bill.
- Preserve the return transaction reference.
- Preserve the refund transaction reference.
- Generate the appropriate financial document.
- Prevent duplicate refund posting.

The return and immediate refund must use
an approved atomic financial operation where supported.

If separate financial operations are required:

- Preserve the committed return result.
- Preserve the refund obligation.
- Use independent operation identities.
- Display the actual refund status.
- Retry only the unresolved refund operation.

Do not mark an unconfirmed cash refund as completed.

If the cash is physically handed over but the digital
outcome is uncertain, preserve the operation context
and reconcile before paying again.

Do not create both a completed refund
and an available credit for the same excess value.

---

## 27. Retain Return Value as Buyer Credit

Allow the buyer to retain excess return value
for use on a later eligible bill.

### Example

    Produce Return Value: Rs.3,000

    Source Bill Debt Reduction: Rs.2,000

    Excess: Rs.1,000

Operator selects:

    Keep as Buyer Credit

Expected:

    Source Bill Outstanding: Rs.0

    Available Buyer Credit: Rs.1,000

    Cash Refund Today: Rs.0

### Requirements

Preserve:

- Buyer identity.
- Original T bill.
- Return transaction reference.
- Credit reference.
- Original credit amount.
- Available remaining credit.
- Credit creation date.
- Staff audit information.

Reuse the Phase 43H buyer credit model.

Do not create a separate incompatible return-credit ledger.

Do not represent the credit as a negative bill balance.

Do not classify retained buyer credit
as new sales revenue.

---

## 28. Return Credit Application — U10 Integration

Complete integration of return-generated credits
with the Phase 43H Bill-to-Bill allocation component.

### Example

Previous Return Credit:

    Rs.1,000

New Buyer Bill:

    Rs.5,000

Operator selects:

    Apply Previous Return Credit: Rs.1,000

Expected:

    New Buyer Bill Outstanding: Rs.4,000

    Available Return Credit: Rs.0

    New Cash Received: Rs.0

### Requirements

- Display the original return reference.
- Display the original T bill number.
- Display available credit.
- Allow explicit credit selection.
- Allow authorized partial credit application.
- Preserve source credit relationships.
- Prevent duplicate credit consumption.
- Preserve the original return history.

Do not automatically apply the credit
without the operator's selection.

Do not create a new cash receipt
when a return-generated credit is applied.

### Later Refund Boundary

Refunding unused credit on a later date
belongs to Phase 43K.

Phase 43J must provide the stable credit reference
and authoritative available balance required by that operation.

---

## 29. Farmer Return Before Farmer Bill Issuance — U25

A farmer return before official F bill issuance
may involve different source states.

### Case A — Buyer Sale Not Yet Posted

If the vegetables only exist in an unposted buyer draft:

- Use the existing draft adjustment operation.
- Update or remove the affected draft quantity.
- Preserve actual inventory or arrival information
  through its approved existing workflow.

Do not create a posted farmer entitlement adjustment
for an entitlement that does not exist.

### Case B — Buyer Sale Already Posted

If the original T sale is posted
but the farmer bill has not yet been issued:

- Resolve the original source entitlement.
- Record the source-linked physical return.
- Adjust the eligible farmer entitlement.
- Preserve the original sale history.
- Refresh the eligible farmer source list.

### Example

    Original Farmer Entitlement: Rs.9,500

    Applicable Return Entitlement Portion: Rs.1,900

Expected, under the approved adjustment policy:

    Adjusted Farmer Entitlement: Rs.7,600

    Farmer Payment Created: Rs.0

### Requirements

- Do not delete the original buyer sale line.
- Do not create an F number merely to record a return.
- Do not confuse source deselection with a physical return.
- Preserve the original farmer obligation and adjustment history.
- Prevent returned quantities from being included
  as unadjusted entitlements in a future farmer bill.

---

## 30. Farmer Return After Issuance — Unpaid Farmer Bill

If an official farmer bill exists
but no payment has been allocated:

### Example

    Original Farmer Bill: F-111111

    Original Entitlement: Rs.10,000

    Existing Allocated Payments: Rs.0

    Return Entitlement Reduction: Rs.2,000

Expected:

    Adjusted Farmer Obligation: Rs.8,000

    Remaining Payable: Rs.8,000

### Requirements

- Preserve the original F bill.
- Preserve original source T references.
- Create the approved return-linked adjustment.
- Preserve original farmer bill snapshots.
- Update the active obligation.
- Refresh the farmer outstanding card.
- Prevent duplicate liability reduction.

Do not directly overwrite the issued F bill.

Do not generate a new F number
merely to display the remaining balance.

---

## 31. Farmer Return After Advance or Partial Payment — U26

Inspect the actual farmer settlement state
before committing the return.

### Example A — Remaining Payable Is Sufficient

    Original Farmer Entitlement: Rs.20,000

    Previously Allocated Payout: Rs.5,000

    Remaining Payable: Rs.15,000

    Return Entitlement Reduction: Rs.4,000

Expected:

    Adjusted Farmer Entitlement: Rs.16,000

    Previously Settled: Rs.5,000

    Remaining Payable: Rs.11,000

    New Cash Movement: Rs.0

### Example B — Return Creates an Overpayment

    Original Farmer Entitlement: Rs.10,000

    Previously Allocated Payout: Rs.8,000

    Remaining Payable: Rs.2,000

    Return Entitlement Reduction: Rs.4,000

Proposed Financial Position:

    Adjusted Farmer Entitlement: Rs.6,000

    Previously Paid: Rs.8,000

    Excess Existing Payment: Rs.2,000

### Required Behaviour

The system must explicitly identify
the Rs.2,000 overpayment.

Do not silently create a negative farmer bill balance.

Do not automatically:

- Recover money from the farmer.
- Create a new farmer advance.
- Create a farmer receivable.
- Deduct money from an unrelated farmer bill.
- Record the amount as stall loss.

Use the approved accounting treatment.

If the required overpayment-resolution policy
is unavailable, block the affected financial adjustment.

Preserve the original payout and actual money movement.

---

## 32. Farmer Advance Compatibility

Distinguish:

- Unallocated farmer advance.
- Applied farmer advance.
- Other allocated farmer payments.
- Remaining farmer payable.

### Unallocated Advance Example

    Farmer Entitlement: Rs.10,000

    Unallocated Advance: Rs.2,000

    Return Entitlement Reduction: Rs.3,000

Expected ordinary bill position:

    Adjusted Entitlement: Rs.7,000

    Available Unallocated Advance: Rs.2,000

Do not automatically apply the advance.

### Applied Advance Example

    Farmer Entitlement: Rs.10,000

    Applied Advance: Rs.2,000

    Return Entitlement Reduction: Rs.3,000

Expected ordinary bill position:

    Adjusted Entitlement: Rs.7,000

    Existing Applied Advance: Rs.2,000

    Remaining Payable: Rs.5,000

### Requirements

- Inspect the original advance reference.
- Preserve actual advance payouts.
- Preserve existing allocation relationships.
- Detect over-allocation.
- Use approved allocation resolution where necessary.

Do not record another cash payout.

Do not silently release or consume an existing advance.

---

## 33. Farmer Return After Full Payment — U27

The approved business rule states that
when the farmer has already been fully paid,
the stall bears the applicable return loss.

### User Flow

    Paid Farmer Bill → Return
                     → Review Loss and Confirm Adjustment

### Example

Original Farmer Source:

    Vegetable Value: Rs.10,000

    Original Commission: Rs.500

    Farmer Entitlement: Rs.9,500

The farmer has already received:

    Rs.9,500

Returned Vegetable Portion:

    Gross Produce Return Value: Rs.2,000

    Original Commission Portion: Rs.100

    Farmer Entitlement Portion: Rs.1,900

### Required Financial Treatment

- Preserve the original Rs.9,500 payout.
- Preserve the original farmer bill.
- Record the source-linked physical return.
- Record the Rs.100 commission reduction once.
- Identify the applicable Rs.1,900
  farmer-paid entitlement portion borne by the stall.
- Record the approved stall-loss or cost treatment.
- Record the reason for the loss.

Do not automatically recover Rs.1,900 from the farmer.

Do not reopen the farmer bill as though
the original payment never occurred.

Do not create a false farmer payout reversal.

### Profit and Loss Boundary

The return's gross value, commission reduction
and paid farmer entitlement portion must remain distinguishable.

Do not automatically add all three amounts together
as independent financial losses.

The final accounting treatment must follow
the approved ledger and returned-stock cost policy.

If that policy is unavailable:

- Preserve the source and return information.
- Keep the unsupported financial posting blocked.
- Record the accounting dependency.

Do not fabricate a final profit or loss amount.

---

## 34. Buyer and Farmer Effects of One Physical Return

A buyer return may affect both:

- The buyer's obligation or refundable amount.
- The related farmer's entitlement or stall-loss treatment.

These effects must reference the same physical return event.

### Conceptual Relationship

    Original Buyer Sale Line
              |
              v
    Physical Return Event
              |
              +-- Buyer Debt Adjustment
              |
              +-- Immediate Refund OR Buyer Credit
              |
              +-- Farmer Entitlement Adjustment OR Stall Loss
              |
              +-- Commission Reduction
              |
              +-- Physical Return Lot

### Requirements

- Use one stable return event reference.
- Preserve original buyer and farmer identities.
- Preserve original source sale-line references.
- Record each applicable financial effect once.
- Record the physical returned quantity once.

### Farmer Return Entry Point

Opening the return from an existing farmer bill
must resolve the same underlying physical sale source.

Do not allow staff to record the same returned vegetables
once from Layout B and again from Layout F.

If a physical farmer-side return has a different
goods movement or financial relationship:

- Identify the actual event type.
- Use the approved corresponding contract.
- Do not automatically fabricate a buyer refund.
- Do not automatically create stall stock
  for goods that were not received by the stall.

Block unsupported event classifications.

---

## 35. Commission Reduction

The approved design requires commission reports
to reflect the commission reduction on returned vegetables.

### Example

    Returned Quantity: 10 kg

    Original Sale Price: Rs.200/kg

    Original Commission: Rs.15/kg

Expected:

    Gross Produce Return Value: Rs.2,000

    Commission Reduction: Rs.150

    Farmer Entitlement Portion: Rs.1,850

### Requirements

- Use the original applied commission rate.
- Preserve the original commission record.
- Record a source-linked commission adjustment.
- Include the reduction exactly once.
- Preserve historical report reproducibility.
- Reconcile original commission and return adjustments.

### Important

Do not:

- Deduct Rs.150 twice from commission income.
- Deduct Rs.150 again from the buyer refund.
- Automatically use today's commission rate.
- Delete the original commission record.
- Create new commission income from a return.

Use the approved existing ledger representation.

Do not introduce duplicate commission adjustments
through both the return service and reporting service.

The redesigned commission-report presentation
belongs to Phase 43L.

---

## 36. Stall-Loss Reason

When the stall bears a financial loss,
record the reason.

### Example Reasons

- Quality issue identified after farmer payment.
- Damaged vegetables returned by buyer.
- Returned produce after complete farmer settlement.
- Other actual documented return reason.

Use the actual operator-entered reason.

Do not prepopulate a false reason.

### Required Information

- Original source bill.
- Original source sale line.
- Farmer identity.
- Returned quantity.
- Original sale price.
- Original commission.
- Previously paid farmer amount.
- Applicable farmer-paid entitlement portion.
- Approved loss classification.
- Staff operator.
- Return timestamp.
- Return transaction reference.

Do not automatically create a daily expense
to represent the same loss a second time.

---

## 37. Physical Returned-Stock Intake

Record physically received returned vegetables
as a traceable return lot.

### Requirements

Each return lot must preserve the applicable:

- Stable lot ID.
- Return transaction ID.
- Active stall ID.
- Original buyer bill ID.
- Original sale-line ID.
- Original vegetable identity.
- Original farmer identity.
- Original buyer identity.
- Received quantity.
- Supported quantity precision.
- Intake working date.
- Intake timestamp.
- Condition or return reason.
- Original source financial references.
- Applicable cost-basis status.

Use existing inventory architecture where compatible.

If no compatible return-stock storage exists,
introduce a minimal source-linked return lot contract.

Do not introduce a general-purpose warehouse ERP system.

### Physical Receipt Validation

Create a returned-stock lot only for vegetables
actually received into the stall's possession.

Do not create inventory merely because
a financial adjustment was recorded.

---

## 38. Returned-Stock Balance

Prepare the authoritative stock balance
required by Phase 43K.

### Formula

    Available Return Stock =
        Physically Received Quantity
        - Valid Resold Quantity
        - Valid Disposed Quantity

Use the actual approved stock movement model.

### Example

    Received Quantity: 10 kg

    Resold Quantity: 0 kg

    Disposed Quantity: 0 kg

Expected:

    Available Return Stock: 10 kg

During Phase 43J:

- Record the initial received quantity.
- Display the current available quantity.
- Preserve existing authorized stock history.
- Prepare stable lot references.

Do not enable new resale or disposal mutations.

### Important

Do not count the same returned vegetables
in both a buyer return lot and a farmer return lot.

Do not create duplicate stock intake
during financial operation retries.

---

## 39. Return Lot Cost-Basis Foundation

Prepare returned-stock financial context
for future resale and disposal.

### Preserve Applicable Source Information

- Original gross produce value.
- Original commission.
- Original farmer entitlement portion.
- Buyer debt reduction.
- Immediate refund amount.
- Retained buyer credit.
- Existing farmer payment state.
- Approved stall-loss adjustment.
- Approved cost basis, if available.
- Cost-basis policy reference.

### Cost-Basis Status

Support an authoritative distinction between:

- Approved cost basis available.
- Cost basis unresolved.

Do not assume that the original buyer price
is the correct returned-stock acquisition cost.

Do not automatically assume that the original
farmer entitlement is the approved cost basis.

Until the cost-basis policy is approved,
display:

    Profit / Loss: Not Yet Determined

Do not display an unresolved amount as Rs.0 profit.

Phase 43K will implement resale and disposal.

Phase 43L will present approved profit and loss reporting.

---

## 40. Authoritative Return Preview

Before confirmation, request an authoritative return preview
from the local stall service.

### Required Source Information

- Original buyer bill.
- Original farmer bill, where applicable.
- Original sale-line ID.
- Original sold quantity.
- Previously returned quantity.
- Remaining returnable quantity.
- Proposed returned quantity.
- Original price.
- Original commission.
- Original package rent.

### Required Financial Impact

- Gross produce return value.
- Source bill outstanding before return.
- Buyer debt reduction.
- Buyer outstanding after return.
- Excess return value.
- Immediate refund amount.
- Retained credit amount.
- Farmer entitlement adjustment.
- Existing farmer settlements.
- Farmer remaining liability.
- Potential farmer overpayment.
- Applicable stall-loss treatment.
- Commission reduction.
- Actual physical stock received.

### Preview Example

    Source: T-444444 / Line 02

    Original Sold Quantity: 25 kg

    Previously Returned: 5 kg

    Remaining Returnable: 20 kg

    Proposed Return: 4 kg

    Original Price: Rs.100/kg

    Return Value: Rs.400

    Source Bill Outstanding: Rs.300

    Debt Reduction: Rs.300

    Excess: Rs.100

    Refund Selected: Rs.0

    Credit Selected: Rs.100

    Commission Reduction: Rs.20

    Farmer Entitlement Portion: Rs.380

    Physical Stock Received: 4 kg

The final farmer financial effect must be determined
using its actual settlement state.

### Preview Safety

Preview must not:

- Create a return transaction.
- Reduce buyer debt.
- Modify farmer entitlement.
- Create a refund.
- Create buyer credit.
- Reduce commission.
- Create a stock lot.
- Consume an official financial number.

---

## 41. Return Confirmation

Require explicit confirmation.

Display:

- Original source bill.
- Exact source line.
- Returned quantity.
- Return reason.
- Buyer financial effect.
- Refund or credit choice.
- Farmer financial effect.
- Commission reduction.
- Physical stock intake.
- Stall-loss reason where applicable.

### Example Confirmation

    Confirm return of 4 kg of Carrot.

    Original Buyer Bill: T-444444

    Produce Return Value: Rs.400

    Buyer Debt Reduction: Rs.300

    Buyer Credit Created: Rs.100

    Commission Reduction: Rs.20

    Farmer Impact: See verified financial preview.

    Stock Received: 4 kg.

Do not automatically submit a return
when an operator enters a quantity.

Do not allow repeated Enter
to create duplicate return events.

---

## 42. Atomic Return Posting

Use the existing appropriate transaction architecture.

### Required Logical Transaction Effects

For an approved atomic return operation:

1. Validate staff session.
2. Validate authorized device.
3. Validate stall scope.
4. Validate required capabilities.
5. Validate service readiness.
6. Retrieve the original source sale.
7. Resolve correction and replacement lineage.
8. Validate current returnable quantity.
9. Validate original calculation snapshots.
10. Validate existing buyer balance.
11. Validate existing farmer settlement state.
12. Validate existing allocation relationships.
13. Validate the return financial preview.
14. Create the physical return event.
15. Record returned quantity.
16. Apply the approved buyer debt adjustment.
17. Apply the selected refund or credit effect.
18. Apply the approved farmer financial adjustment.
19. Record commission reduction.
20. Record applicable stall-loss treatment.
21. Create the physical returned-stock lot, if received.
22. Persist financial and source relationships.
23. Persist required audit information.
24. Persist required outbox events.
25. Persist the operation result.
26. Commit the transaction.

These are logical responsibilities.

Not every return requires every financial effect.

Use the actual existing domain architecture.

### Atomicity Requirements

If the transaction fails before commit:

- No partial return remains.
- No buyer debt is incorrectly reduced.
- No farmer entitlement is incorrectly adjusted.
- No unsupported refund remains.
- No orphan buyer credit remains.
- No duplicate commission adjustment remains.
- No orphan returned-stock lot remains.
- No inconsistent source quantity remains.
- No uncommitted financial event remains.

Where approved external payment or refund operations
cannot share the same database transaction,
use explicit recoverable operation states.

Do not describe separate commits as one atomic operation.

---

## 43. Return Idempotency

Reuse existing operation-ID mechanisms.

### Example

    Original Source: T-444444 / Line 02

    Return Quantity: 4 kg

    Return Operation: OP-R001

First request:

    Return committed.

Repeated request:

    OP-R001

Expected:

    Original committed return result is returned.

No second return is created.

### Protect Against

- Double-clicking Confirm Return.
- Holding Enter.
- Repeated submission.
- Renderer retries.
- Network timeouts.
- Host-service restarts.
- Duplicate refund requests.
- Duplicate credit creation.
- Duplicate stock intake.

Reject operation-ID reuse with different inputs.

Do not rely only on disabled UI buttons.

---

## 44. Concurrent Return Protection

Multiple terminals may attempt to return vegetables
against the same source.

### Example

    Remaining Returnable Quantity: 20 kg

Terminal A:

    Requested Return: 15 kg

Terminal B:

    Requested Return: 10 kg

Terminal A commits first.

Expected:

    Remaining Returnable Quantity: 5 kg

Terminal B must receive a stale-quantity conflict.

Do not allow the additional 10 kg return.

Do not silently reduce Terminal B's requested quantity
from 10 kg to 5 kg.

Require a fresh explicit confirmation.

### Additional Concurrency Cases

Handle:

- Buyer payment posted during return preparation.
- Farmer payout posted during return preparation.
- Buyer credit applied during return preparation.
- Farmer advance allocated during return preparation.
- Another return committed.
- Original source corrected.
- Original source cancelled.
- Related farmer bill issued.
- Existing cheque state changed.
- Staff capability changed.
- Service readiness changed.

Revalidate the complete applicable financial state
inside the authoritative transaction boundary.

---

## 45. Unknown Return Outcomes

If a return request times out,
do not assume the transaction failed.

### Requirements

- Preserve the original operation ID.
- Preserve the source reference.
- Preserve the requested quantity.
- Preserve the selected financial settlement.
- Resolve the original operation outcome.
- Retrieve the committed return if it exists.
- Prevent another independent return submission.

If the return committed but printing failed:

- Retry only printing.

If the return committed but synchronization failed:

- Retry only synchronization.

If a separately authorized refund remains unresolved:

- Preserve the existing refund reference.
- Resolve that refund operation.
- Do not submit another physical return.

Do not duplicate returned stock
to recover from an unknown response.

---

## 46. Return History and Financial Documents

Integrate committed returns into Layout H and Layout R.

### Return History Information

Display:

- Return reference.
- Original T bill number.
- Related F bill number, where applicable.
- Original sale-line reference.
- Buyer identity.
- Farmer identity.
- Vegetable.
- Returned quantity.
- Original price.
- Gross return value.
- Commission reduction.
- Buyer debt reduction.
- Refund amount.
- Buyer credit amount.
- Farmer financial impact.
- Stall-loss reason.
- Return lot reference.
- Staff operator.
- Working date.
- Timestamp.
- Financial status.
- Printing status.

### Document Requirements

Use the existing approved financial document architecture.

Support applicable:

- Return confirmation document.
- Immediate refund document.
- Buyer credit reference.
- Farmer adjustment reference.
- Existing financial statement references.

Do not invent an official return numbering format
without inspecting the existing document-number policy.

Do not consume new T or F numbers
for an ordinary return adjustment.

Preserve the original bill numbers.

---

## 47. Printing Compatibility

Reuse Phase 29 and Phase 43I printing services.

### Sequence

    Confirm Return
          |
          v
    Commit Authoritative Financial Result
          |
          v
    Resolve Existing Financial Document
          |
          v
    Request Authorized Print Job

### Requirements

- Preserve Sinhala rendering.
- Preserve the original bill reference.
- Display the applicable return amount.
- Display actual refund or credit treatment.
- Display the correct financial result.
- Preserve original document history.

A printer failure must not undo
a successfully committed return.

Print retry must not:

- Create another return.
- Reduce debt again.
- Refund money again.
- Create another credit.
- Create another stock lot.

---

## 48. Dashboard Integration

Refresh all affected Dashboard cards
after successful local financial commit.

### Buyer Example

Before Return:

    Buyer Bill: T-444444

    Original Total: Rs.10,000

    Paid: Rs.8,000

    Outstanding: Rs.2,000

After a Rs.3,000 return:

    Original Historical Total: Rs.10,000

    Return Adjustment: Rs.3,000

    Active Adjusted Obligation: Rs.7,000

    Remaining Source Bill Debt: Rs.0

    Excess Refund or Credit: Rs.1,000

Expected:

- Remaining-balance card updates correctly.
- Original T number remains unchanged.
- Return adjustment is identifiable.
- Refund or credit is distinguishable.
- No duplicate active obligation exists.

Do not confuse original money received
with the active settled amount after a refund or credit.

### Farmer Example

Before Return:

    Original Entitlement: Rs.10,000

    Allocated Payments: Rs.4,000

    Remaining Payable: Rs.6,000

Approved Return Entitlement Reduction:

    Rs.2,000

Expected:

    Adjusted Entitlement: Rs.8,000

    Remaining Payable: Rs.4,000

Use authoritative service projections.

Do not recalculate Dashboard balances independently
inside the renderer.

---

## 49. Account Statement Compatibility

Reuse the existing Phase 28 statement architecture.

### Buyer Statement

Represent applicable:

- Original sale.
- Original receipt.
- Physical return adjustment.
- Source debt reduction.
- Immediate refund.
- Return-generated credit.
- Subsequent credit application.

### Farmer Statement

Represent applicable:

- Original source entitlement.
- Original farmer bill.
- Original payout.
- Existing advance.
- Return-linked entitlement adjustment.
- Approved overpayment resolution.
- Approved stall-loss treatment where relevant.

### Requirements

- Preserve original transaction dates.
- Preserve original financial references.
- Preserve running balance accuracy.
- Distinguish cash movements from internal adjustments.
- Do not count the same adjustment twice.
- Preserve historical statement reproducibility.

---

## 50. Existing Report Compatibility

Verify the existing financial reports against
the new source-linked return records.

Relevant reports include:

- Daily sales.
- Vegetable quantities.
- Buyer outstanding balances.
- Farmer outstanding balances.
- Commission.
- Cash movements.
- Bank movements.
- Buyer credits.
- Farmer advances.
- Existing income and expense reports.

### Requirements

- Return quantities must be identifiable separately.
- Original sales must remain historically reproducible.
- Gross and net report definitions must remain explicit.
- Commission reductions must be applied once.
- Immediate refunds must reflect actual money movement.
- Retained credit must not be treated as cash refund.
- Unresolved cost basis must not produce invented profit.
- Existing historical report readers must remain compatible.

Use the same cutoff when reconciling reports.

Do not redesign Layout Q during Phase 43J.

Full return-report presentation belongs to Phase 43L.

---

## 51. Historical Market Price Compatibility

Physical returns must not be treated
as new vegetable sales.

Do not automatically:

- Create a new sale-price record.
- Update market minimum price using the return value.
- Update market maximum price using the return value.
- Create another average-price observation.
- Treat returned vegetables as a new market transaction.

Inspect the existing approved price-history semantics.

If physical returns are intended to affect
specific net sales statistics, apply only
the approved existing reporting policy.

Do not invent a market-price recalculation policy.

---

## 52. Keyboard and Popup Behaviour

Preserve existing Billing Staff keyboard contracts.

### Returns Popup

- Search receives appropriate initial focus.
- Source lines are keyboard-accessible.
- Arrow keys navigate supported rows.
- Enter confirms field entry or moves to preview.
- Tab and Shift+Tab preserve accessible navigation.
- Esc closes the deepest active UI layer first.
- Confirmation requires explicit focused action.

### Popup Safety

- Dashboard remains visible.
- Only one primary popup is active.
- Source inspection occurs inside the workspace.
- Unsaved return input remains protected.
- Closing must not imply cancellation
  of an already submitted financial transaction.

Do not redefine existing Cashier Ctrl shortcuts.

Do not alter F4–F10 behaviour
outside the established workspace contract.

---

## 53. Maximum Three-Stage User Flows

### U23 — Buyer Return: Unpaid or Partial

    Step 01:
    Dashboard → Buyer Bill / Return

    Step 02:
    Select Source, Quantity and Settlement

    Step 03:
    Confirm Return

### U24 — Buyer Return: Fully Paid

    Step 01:
    Paid Buyer Card → Return

    Step 02:
    Select Source, Quantity, Refund or Credit

    Step 03:
    Confirm Return

### U25 — Farmer Return Before Issuance

    Step 01:
    F9 → Select Farmer Source

    Step 02:
    Inspect Source State and Return Quantity

    Step 03:
    Confirm Draft Adjustment or Posted Return

### U26 — Farmer Return After Advance or Partial Payment

    Step 01:
    Farmer Remaining Card → Return

    Step 02:
    Review Quantity, Entitlement and Existing Payments

    Step 03:
    Confirm Approved Adjustment

### U27 — Farmer Return After Full Payment

    Step 01:
    Paid Farmer Bill → Return

    Step 02:
    Review Returned Quantity and Enter Loss Reason

    Step 03:
    Confirm Approved Adjustment

Multiple field inputs within one popup
do not count as separate navigation stages.

Do not bypass financial validation
to satisfy the three-stage requirement.

---

## 54. Offline and Multi-Terminal Behaviour

Preserve the existing offline-first architecture.

### Internet Unavailable

When the authoritative local host remains available
and the existing authorization policy permits:

- Source lookup remains available.
- Return previews remain available.
- Approved local return posting remains available.
- Approved local refunds remain available.
- Returned-stock intake remains available.
- Local printing remains available.
- Synchronization remains pending.

### LAN Host Unavailable

When the terminal cannot reach the host:

- Disable durable return posting.
- Preserve entered information.
- Display the actual connection error.
- Do not create terminal-side financial records.
- Do not create terminal-side returned-stock lots.
- Do not independently consume returnable quantity.

### Reconnection

- Revalidate the staff session.
- Revalidate device authorization.
- Refresh service readiness.
- Resolve pending operation outcomes.
- Refresh source quantities.
- Refresh affected financial balances.
- Require a fresh review when values change.

---

## 55. Recovery and Maintenance Restrictions

Preserve existing financial readiness restrictions.

Inspect actual existing restriction contracts,
including:

    recovery_maintenance

Block affected operations when:

- Database financial writes are unsafe.
- Recovery maintenance is active.
- Staff authorization is invalid.
- Device authorization is invalid.
- Financial document continuation is unsafe.
- Existing readiness policy prohibits the return.

Display the actual restriction reason.

Do not bypass existing host-replacement,
recovery or financial security safeguards.

---

## 56. Database and Migration Safety

Prefer existing storage where compatible.

Potential compatibility requirements include:

- Physical return event.
- Original sale-line relationship.
- Return quantity history.
- Buyer financial adjustment relationship.
- Immediate refund relationship.
- Return-generated credit relationship.
- Farmer financial adjustment relationship.
- Commission reduction relationship.
- Stall-loss reference.
- Returned-stock lot.
- Return operation identity.
- Cost-basis status.
- Audit information.

These are conceptual requirements.

Do not automatically create separate tables
for every listed responsibility.

### Migration Requirements

- Use the next available migration version.
- Preserve existing buyer bills.
- Preserve existing farmer bills.
- Preserve existing source sale lines.
- Preserve historical financial snapshots.
- Preserve existing buyer receipts.
- Preserve existing farmer payouts.
- Preserve existing credits and advances.
- Preserve existing cheque records.
- Preserve existing correction and reversal history.
- Preserve document counters.
- Preserve pending outbox events.
- Preserve existing foreign-key relationships.
- Preserve backup and restore compatibility.

Do not reset the database.

Do not introduce destructive migrations.

Do not assign fabricated return quantities
to historical sales.

---

## 57. Local Service Contracts

Reuse existing compatible services.

Conceptual operation responsibilities:

| Operation | Responsibility |
|---|---|
| Search return sources | Retrieve authorized original sources |
| Read source | Retrieve exact sale and financial state |
| Read return history | Retrieve existing source-linked returns |
| Read returnable quantity | Calculate available source quantity |
| Preview return | Calculate authoritative return impact |
| Commit return | Execute approved return transaction |
| Resolve operation | Retrieve original committed result |
| Read return | Retrieve historical return details |
| Read return credits | Retrieve available buyer credit |
| Read return lot | Retrieve traceable returned stock |
| Print return document | Use existing printing services |

Use actual repository naming conventions.

### Conceptual Return Request

    {
      sourceSaleLineId,
      returnType,
      returnedQuantity,
      quantityBasis,
      returnReason,
      excessSettlementChoice,
      physicalReceiptDetails,
      lossReason,
      expectedSourceReferences,
      approvedImpactReference,
      operationId
    }

This is an illustrative request.

Use operation-specific approved schemas.

Do not accept renderer-supplied financial totals
as authoritative values.

### Conceptual Return Result

    {
      operationId,
      returnId,
      originalBuyerBillId,
      originalSaleLineId,
      relatedFarmerBillId,
      returnedQuantity,
      remainingReturnableQuantity,
      grossReturnValue,
      buyerDebtReduction,
      immediateRefundReference,
      buyerCreditReference,
      farmerAdjustmentReference,
      commissionAdjustmentReference,
      stallLossReference,
      returnLotId,
      resultingFinancialBalances,
      documentReference
    }

Return only authorized information.

---

## 58. Synchronization Compatibility

Reuse the existing local outbox
and cloud ingestion pipeline.

Preserve:

- Return transaction ID.
- Original sale-line ID.
- Original T and F references.
- Returned quantity.
- Buyer financial adjustment.
- Refund relationship.
- Buyer credit relationship.
- Farmer entitlement adjustment.
- Commission reduction.
- Stall-loss reference.
- Returned-stock lot reference.
- Audit information.
- Required event ordering.
- Tenant isolation.
- Idempotent ingestion.

### Requirements

- Original sale events must remain resolvable.
- Return events must retain their financial dependencies.
- Cloud projections must reconcile with local values.
- Duplicate uploads must not duplicate return effects.
- A failed upload must not undo the local return.
- Unsupported new event schemas must not be sent
  to production before compatible ingestion is ready.

Do not repeat return posting
to recover from cloud synchronization failure.

---

## 59. Backup and Recovery Compatibility

Verify existing backups preserve:

- Original sale lines.
- Physical return records.
- Historical returned quantities.
- Buyer debt adjustments.
- Immediate refunds.
- Buyer credits.
- Farmer entitlement adjustments.
- Commission reductions.
- Stall-loss references.
- Returned-stock lots.
- Financial operation references.
- Audit information.
- Pending outbox events.

### Restore Verification

After restoring an isolated development backup:

- Original source references remain valid.
- Previously returned quantities remain correct.
- Returnable quantity remains correct.
- Available buyer credits remain correct.
- Farmer liabilities reconcile.
- Returned-stock quantities remain correct.
- Duplicate operation protection remains effective
  within the approved recovery contract.

Do not perform destructive restore testing
against production records.

---

## 60. Cashier and Legacy Compatibility

Preserve all existing Cashier functionality.

Verify:

- Existing Cashier Dashboard.
- Existing Cashier navigation.
- Existing Cashier keyboard shortcuts.
- Existing Cashier permissions.
- Existing buyer billing.
- Existing farmer billing.
- Existing receipt workflows.
- Existing payout workflows.
- Existing advance workflows.
- Existing credit workflows.
- Existing cheque workflows.
- Existing correction and reversal workflows.
- Existing printing functionality.
- Existing financial reports.

### Shared Service Compatibility

When extending shared financial services:

- Preserve existing valid request behaviour.
- Preserve existing financial semantics.
- Preserve historical source values.
- Preserve existing authorization.
- Introduce compatible contract boundaries where necessary.

Do not create a separate Billing Staff ledger.

### Feature Flag OFF

When the new workspace is disabled:

- Existing authorized screens remain available.
- Existing financial transactions remain intact.
- Existing return records remain protected.
- Existing shared services remain compatible.
- Cashier behaviour remains unchanged.

---

## 61. Common UI States

| State | Expected Behaviour |
|---|---|
| Loading Sources | Disable premature return confirmation |
| No Matching Source | Display appropriate empty result |
| Source Selected | Display authoritative original values |
| No Returnable Quantity | Prevent additional return |
| Invalid Quantity | Preserve input and explain error |
| Preview Loading | Disable financial confirmation |
| Preview Ready | Display authoritative financial effects |
| Excess Return Value | Require refund or credit choice |
| Farmer Already Paid | Display stall-loss treatment |
| Farmer Overpayment | Require approved resolution |
| Existing Allocation Conflict | Block unsupported adjustment |
| Physical Receipt Required | Validate actual stock intake |
| Missing Cost Basis | Display profit/loss as undetermined |
| Posting | Prevent duplicate submission |
| Return Committed | Display original committed result |
| Refund Pending | Display unresolved refund status |
| Print Failed | Offer safe print retry |
| Stale Source | Refresh and require new review |
| Forbidden | Explain missing authorization |
| Host Unavailable | Disable unsafe durable writes |
| Maintenance | Display readiness restriction |
| Unknown Outcome | Resolve original operation |
| Sync Pending | Preserve local financial result |

Do not display unavailable financial amounts
as confirmed zero values.

---

## 62. Audit Requirements

For every committed return, preserve applicable:

- Stall ID.
- Staff identity.
- Device identity.
- Return ID.
- Financial operation ID.
- Original buyer bill ID.
- Original T number.
- Related farmer bill ID.
- Original F number.
- Source sale-line ID.
- Original buyer identity.
- Original farmer identity.
- Vegetable identity.
- Original sold quantity.
- Previously returned quantity.
- New returned quantity.
- Original price.
- Original commission.
- Gross produce return value.
- Buyer debt reduction.
- Immediate refund.
- Buyer credit.
- Farmer entitlement adjustment.
- Existing farmer settlement information.
- Stall-loss treatment.
- Return reason.
- Loss reason.
- Physical returned-stock quantity.
- Return lot ID.
- Working date.
- Transaction timestamp.

Display timestamps according to the approved format:

    YYYY-MM-DD HH:mm:ss

Do not fabricate actual physical receipt,
refund, recovery or payment confirmation.

---

## 63. Financial and Stock Safety Invariants

Phase 43J must guarantee:

1. Every posted return has a valid original source.
2. Original financial documents remain reproducible.
3. Return quantity cannot exceed returnable quantity.
4. Previous returns remain included in quantity validation.
5. Corrected source lineage cannot duplicate returnable stock.
6. Original source price is used.
7. Original commission snapshot is used.
8. Packaging deductions are not applied twice.
9. Packaging rent is not refunded.
10. Buyer debt is reduced before excess settlement.
11. Only the excess may become refund or buyer credit.
12. Buyer outstanding balances do not become negative.
13. Original buyer receipts remain preserved.
14. Return credit is not treated as a cash refund.
15. Credit application creates no new cash receipt.
16. Farmer adjustments use actual financial settlement state.
17. Existing farmer payouts remain preserved.
18. Farmer overpayments require an approved resolution.
19. Fully paid farmer returns use approved stall-loss treatment.
20. Actual cash recovery is not fabricated.
21. Commission reduction is recorded once.
22. Commission is not deducted twice from the return value.
23. One physical return creates one logical stock intake.
24. Stock is recorded only when physically received.
25. Original and replacement sources do not duplicate stock.
26. Buyer and farmer entry points do not duplicate one return.
27. Unknown outcomes do not cause duplicate posting.
28. Failed atomic operations leave no partial financial effects.
29. Concurrent returns cannot exceed available quantity.
30. Print retry cannot duplicate a return.
31. Synchronization retry cannot duplicate a return.
32. Profit and loss are not fabricated without approved cost basis.
33. Existing Cashier functionality remains protected.
34. Unauthorized operations are rejected.
35. Tenant isolation remains effective.

Use these invariants in automated regression tests.

---

## 64. User Flow Mapping

| ID | Functionality | Layout | Phase 43J Status |
|---|---|---|---|
| U10 | Apply existing return credit | B/A | Complete return-credit integration |
| U22 | Buyer draft return | B | Preserve Phase 43E behaviour |
| U23 | Buyer unpaid/partial return | B/R | Implement and verify |
| U24 | Buyer fully paid return | B/R | Implement and verify |
| U25 | Farmer return before issuance | F/R | Implement and verify |
| U26 | Farmer return after advance/partial | F/R | Implement and verify |
| U27 | Farmer return after full payment | F/R | Implement and verify |
| U28 | Later refund against unused credit | R/A | Deferred to 43K |
| U29 | Returned-stock resale | R/B | Deferred to 43K |
| U30 | Returned-stock disposal | R | Deferred to 43K |
| U32 | Return financial reports | Q | Deferred to 43L |
| U33 | Return report export and print | Q | Deferred to 43L |

Do not mark blocked financial functionality as complete.

---

## 65. Required Development Order

### Step 01 — Verify Dependencies

- Inspect Phase 43D calculation contracts.
- Inspect Phase 43F buyer finalization.
- Inspect Phase 43G farmer issuance.
- Inspect Phase 43H settlements.
- Inspect Phase 43I corrections and reversals.
- Review permissions.
- Review unresolved accounting decisions.

### Step 02 — Establish Return Domain Contracts

- Source sale-line reference.
- Source lineage.
- Return event.
- Returned quantity.
- Remaining returnable quantity.
- Buyer adjustment.
- Farmer adjustment.
- Commission reduction.
- Stock intake.

### Step 03 — Implement Layout R

- Dashboard Returns entry point.
- Buyer Bill Return action.
- Farmer Bill Return action.
- History Return action.
- Source search.
- Return quantity.
- Reason.
- Financial preview.

### Step 04 — Implement Source Validation

- Posted sale eligibility.
- Original financial snapshots.
- Previous return quantities.
- Corrected source lineage.
- Cancelled source restrictions.
- Returnable quantity validation.

### Step 05 — Implement Buyer Returns

- Unpaid buyer return.
- Partial buyer return.
- Fully paid buyer return.
- Debt-first settlement.
- Immediate refund.
- Buyer credit creation.

### Step 06 — Integrate Return Credits

- Available credit lookup.
- Original return reference.
- Existing Phase 43H credit application.
- Duplicate credit protection.

### Step 07 — Implement Farmer Returns

- Before farmer bill issuance.
- After issuance without payment.
- After partial payment.
- After applied advance.
- After full payment.
- Overpayment detection.
- Approved stall-loss treatment.

### Step 08 — Implement Commission Adjustments

- Original commission reference.
- Returned commission amount.
- Source-linked financial adjustment.
- Existing report reconciliation.

### Step 09 — Implement Returned-Stock Intake

- Actual physical receipt.
- Traceable return lot.
- Stable lot identity.
- Available quantity.
- Cost-basis status.
- Future 43K integration contract.

### Step 10 — Integrate History and Dashboard

- Return history.
- Original document relationships.
- Buyer card updates.
- Farmer card updates.
- Account statements.
- Existing financial documents.

### Step 11 — Verify Financial Safety

- Atomic posting.
- Idempotency.
- Concurrent quantity protection.
- Stale balance protection.
- Unknown outcomes.
- Authorization.
- Recovery restrictions.

### Step 12 — Verify Compatibility

- Existing Cashier workflows.
- Existing correction workflows.
- Existing financial reports.
- Synchronization.
- Backup and recovery.
- Performance.

### Step 13 — Complete QA

- Execute Phase 43J test cases.
- Execute affected existing regression tests.
- Update the traceability matrix.
- Record remaining blockers.
- Establish readiness for Phase 43K.

---

## 66. Phase 43J Test Cases

Use a dedicated development or QA stall.

Use synthetic financial transactions.

Do not perform destructive financial testing
against production records.

Preserve existing master roadmap test IDs where defined.

Map these detailed tests into the existing test tracker.

### J01 — Return Source Search

Prepare a finalized buyer bill
containing multiple vegetables and farmers.

Open Returns.

Search using the original T number.

Expected:

- Correct bill appears.
- Exact source lines appear.
- Original prices are displayed.
- Original farmer references are displayed.
- Returnable quantities are authoritative.

---

### J02 — Partial Return Quantity

Fixture:

    Original Sold Quantity: 25 kg

    Previous Returns: 5 kg

    Requested Return: 4 kg

Expected:

    Remaining Before: 20 kg

    Remaining After: 16 kg

Verify the exact source relationship.

---

### J03 — Return Above Available Quantity

Fixture:

    Remaining Returnable Quantity: 20 kg

    Requested Return: 21 kg

Expected:

- Return rejected.
- No financial adjustment.
- No returned-stock lot.
- Original remaining quantity unchanged.

---

### J04 — Invalid Return Quantities

Attempt:

- Negative quantity.
- Zero quantity.
- Invalid precision.
- Invalid numeric input.
- Unsupported quantity basis.

Expected:

- Invalid request rejected.
- Input remains available for correction.
- No durable financial or stock effect.

---

### J05 — Buyer Unpaid Return (U23)

Fixture:

    Original Bill: Rs.10,000

    Previously Paid: Rs.0

    Return Value: Rs.3,000

Expected:

    Remaining Outstanding: Rs.7,000

    Refund: Rs.0

    Buyer Credit: Rs.0

Original T bill remains available.

---

### J06 — Buyer Partial Return Below Outstanding

Fixture:

    Original Bill: Rs.10,000

    Paid: Rs.8,000

    Outstanding: Rs.2,000

    Return Value: Rs.1,000

Expected:

    Remaining Outstanding: Rs.1,000

    Refund: Rs.0

    Buyer Credit: Rs.0

---

### J07 — Return Equals Outstanding

Fixture:

    Outstanding: Rs.2,000

    Return Value: Rs.2,000

Expected:

    Remaining Outstanding: Rs.0

    Refund: Rs.0

    Buyer Credit: Rs.0

---

### J08 — Partial Buyer Return With Immediate Refund

Fixture:

    Original Bill: Rs.10,000

    Paid: Rs.8,000

    Outstanding: Rs.2,000

    Return Value: Rs.3,000

Select Refund Now.

Expected:

    Debt Reduction: Rs.2,000

    Remaining Outstanding: Rs.0

    Immediate Refund: Rs.1,000

    Available New Credit: Rs.0

Verify actual money movement and refund linkage.

---

### J09 — Partial Buyer Return With Retained Credit

Use the same financial fixture as J08.

Select Keep as Buyer Credit.

Expected:

    Debt Reduction: Rs.2,000

    Remaining Outstanding: Rs.0

    Available Buyer Credit: Rs.1,000

    Immediate Cash Refund: Rs.0

---

### J10 — Fully Paid Buyer Return With Refund (U24)

Fixture:

    Original Bill: Rs.10,000

    Paid: Rs.10,000

    Return Value: Rs.3,000

Select Refund Now.

Expected:

    Immediate Refund: Rs.3,000

    Buyer Outstanding: Rs.0

    Available New Credit: Rs.0

Original receipt remains preserved.

---

### J11 — Fully Paid Buyer Return With Credit (U24)

Use the same fixture as J10.

Select Keep as Buyer Credit.

Expected:

    Available Buyer Credit: Rs.3,000

    Cash Refund: Rs.0

Original buyer receipt remains preserved.

---

### J12 — Return Credit Application (U10)

Fixture:

    Available Return Credit: Rs.1,000

    New Buyer Bill: Rs.5,000

Apply the credit.

Expected:

    New Bill Outstanding: Rs.4,000

    Remaining Credit: Rs.0

    New Cash Received: Rs.0

Verify original return-credit linkage.

---

### J13 — Packaging Rent Not Refunded

Fixture:

    Produce Value: Rs.2,100

    Packaging Rent: Rs.180

    Unpaid Bill Total: Rs.2,280

Return all applicable vegetables.

Expected:

    Return Value: Rs.2,100

    Remaining Outstanding: Rs.180

    Packaging Rent Refunded: Rs.0

---

### J14 — Original Commission Reduction

Fixture:

    Returned Quantity: 10 kg

    Original Price: Rs.200/kg

    Original Commission: Rs.15/kg

Expected:

    Gross Return Value: Rs.2,000

    Commission Reduction: Rs.150

    Farmer Entitlement Portion: Rs.1,850

Verify the buyer return value is not reduced
by another Rs.150.

---

### J15 — Historical Price and Commission Changes

Prepare a source sale using:

    Original Price: Rs.100/kg

    Original Commission: Rs.5/kg

Change the current catalog and commission configuration.

Return 4 kg.

Expected:

    Return Value: Rs.400

    Commission Reduction: Rs.20

Current configuration must not alter
the original return calculation.

---

### J16 — Draft Return Regression (U22)

Open an unposted buyer draft.

Reduce the entered vegetable quantity.

Expected:

- Draft totals update.
- No posted return is created.
- No refund is created.
- No credit is created.
- No posted return-stock lot is created.

---

### J17 — Farmer Return Before Bill Issuance (U25)

Fixture:

    Existing Unissued Entitlement: Rs.9,500

    Return Entitlement Reduction: Rs.1,900

Expected:

    Adjusted Eligible Entitlement: Rs.7,600

    New Farmer Bill Number: None

Original source remains preserved.

---

### J18 — Farmer Return After Issuance Without Payment

Fixture:

    Farmer Bill: Rs.10,000

    Paid: Rs.0

    Return Entitlement Reduction: Rs.2,000

Expected:

    Remaining Payable: Rs.8,000

Original F number remains unchanged.

---

### J19 — Farmer Partial Payment Return (U26)

Fixture:

    Entitlement: Rs.20,000

    Previously Paid: Rs.5,000

    Return Entitlement Reduction: Rs.4,000

Expected:

    Adjusted Entitlement: Rs.16,000

    Remaining Payable: Rs.11,000

    New Cash Movement: Rs.0

---

### J20 — Farmer Return Creates Overpayment

Fixture:

    Entitlement: Rs.10,000

    Previously Paid: Rs.8,000

    Return Entitlement Reduction: Rs.4,000

Expected:

    Adjusted Entitlement: Rs.6,000

    Excess Existing Payment: Rs.2,000

Verify:

- Overpayment is explicitly identified.
- Unsupported adjustment is blocked.
- No negative bill balance is created.
- No automatic cash recovery occurs.

---

### J21 — Unallocated Advance Compatibility

Fixture:

    Farmer Entitlement: Rs.10,000

    Available Unallocated Advance: Rs.2,000

    Return Entitlement Reduction: Rs.3,000

Expected:

    Adjusted Farmer Entitlement: Rs.7,000

    Available Advance: Rs.2,000

Verify advance is not automatically allocated.

---

### J22 — Applied Advance Compatibility

Fixture:

    Farmer Entitlement: Rs.10,000

    Applied Advance: Rs.2,000

    Return Entitlement Reduction: Rs.3,000

Expected:

    Adjusted Farmer Entitlement: Rs.7,000

    Existing Applied Advance: Rs.2,000

    Remaining Payable: Rs.5,000

No duplicate payout occurs.

---

### J23 — Fully Paid Farmer Return (U27)

Fixture:

    Original Farmer Entitlement: Rs.9,500

    Farmer Already Paid: Rs.9,500

    Gross Return Value: Rs.2,000

    Commission Reduction: Rs.100

    Farmer Entitlement Portion: Rs.1,900

Expected:

- Original payout remains Rs.9,500.
- Original farmer bill remains preserved.
- Commission reduction is Rs.100.
- Applicable paid entitlement portion is recorded
  under the approved stall-loss treatment.
- Required loss reason is recorded.
- No false farmer payment reversal occurs.

If the loss-accounting contract is unresolved,
record the positive posting test as BLOCKED.

---

### J24 — Missing Loss Reason

Prepare an eligible return
requiring stall-loss treatment.

Attempt confirmation without a required reason.

Expected:

- Confirmation rejected.
- Original financial records unchanged.
- No incomplete loss adjustment posted.

---

### J25 — Physical Return Lot Creation

Prepare a valid source return of 10 kg.

Confirm that the stall physically received 10 kg.

Expected:

    One Return Event

    One Logical Stock Intake

    Received Stock: 10 kg

    Available Return Stock: 10 kg

Verify exact source and return references.

---

### J26 — Financial Adjustment Without Physical Intake

Execute an approved scenario
where no vegetables enter the stall's possession.

Expected:

- No fictitious stock is created.
- Any permitted financial adjustment
  uses the correct operation classification.
- Unsupported physical-return combinations are blocked.

---

### J27 — Buyer and Farmer Return Duplication

Record an eligible physical buyer return.

Open the corresponding source through Layout F.

Expected:

- Previous return quantity is visible.
- Existing return event is identifiable.
- The same physical quantity cannot be recorded again
  as an independent farmer return.

---

### J28 — Corrected Source Line

Prepare a corrected sale
with an original and replacement source relationship.

Attempt a return against both references.

Expected:

- Effective source lineage is resolved.
- Previous returns remain included.
- Original and replacement sources do not
  provide duplicate returnable quantity.

---

### J29 — Cancelled Source

Attempt an unsupported physical return
against a cancelled sale.

Expected:

- Return rejected.
- Original cancellation remains preserved.
- No new financial or stock record is created.

---

### J30 — Multiple Partial Returns

Fixture:

    Original Sold Quantity: 25 kg

Process:

    Return 01: 5 kg

    Return 02: 10 kg

    Return 03: 10 kg

Expected:

    Total Returned: 25 kg

    Remaining Returnable: 0 kg

Attempt another return.

Expected:

    Rejected.

Verify cumulative monetary calculations reconcile.

---

### J31 — Duplicate Return Submission

Submit one valid return.

Retry using the same operation ID.

Expected:

- One return event.
- One applicable financial adjustment.
- One commission reduction.
- One logical stock intake.
- Original result returned.

---

### J32 — Duplicate Immediate Refund

Complete an eligible immediate refund.

Retry the same logical refund operation.

Expected:

- No second cash refund.
- Original refund reference preserved.
- No duplicate buyer credit.
- Original return quantity unchanged.

---

### J33 — Concurrent Return Quantity

Fixture:

    Remaining Returnable Quantity: 20 kg

Terminal A requests 15 kg.

Terminal B requests 10 kg.

Expected:

- First valid operation commits.
- Remaining quantity becomes 5 kg.
- Incompatible second operation is rejected.
- No excess financial adjustment or stock is created.

---

### J34 — Concurrent Buyer Payment

Prepare a buyer return preview on Terminal A.

Post a buyer payment on Terminal B.

Attempt to commit the old return preview.

Expected:

- Stale buyer balance detected.
- Debt-first settlement recalculated.
- Updated refund or credit effect displayed.
- Fresh confirmation required.

---

### J35 — Concurrent Farmer Payment

Prepare a return while farmer liability is unpaid.

Pay the farmer through an authorized second terminal.

Attempt the original return confirmation.

Expected:

- Changed farmer settlement state detected.
- Original unpaid-state preview rejected.
- New financial impact review required.

---

### J36 — Atomic Return Rollback

Simulate failure during:

- Return event creation.
- Quantity recording.
- Buyer debt adjustment.
- Buyer credit creation.
- Farmer entitlement adjustment.
- Commission reduction.
- Stock lot creation.
- Audit or outbox persistence.

Expected:

- No partial return remains.
- No partial financial effect remains.
- No orphan stock lot remains.
- Original balances remain consistent.

---

### J37 — Unknown Return Outcome

Simulate connection loss after commit
but before Desktop receives the response.

Reconnect and resolve the original operation ID.

Expected:

- Original committed return retrieved.
- No duplicate return quantity.
- No duplicate financial adjustment.
- No duplicate return lot.

---

### J38 — Return Document Printing Failure

Commit a valid return.

Simulate printer failure.

Retry the appropriate print operation.

Expected:

- Return remains committed.
- Original return reference remains unchanged.
- No duplicate financial or stock effect occurs.

---

### J39 — Return History

Open a committed return through Layout H.

Expected:

- Original T reference visible.
- Related F reference visible where applicable.
- Returned quantity visible.
- Financial adjustments visible.
- Original documents remain accessible.
- Operator, reason and timestamp visible.

---

### J40 — Dashboard Reconciliation

Execute approved buyer and farmer return scenarios.

Verify all affected Dashboard cards.

Expected:

- Current balances are correct.
- Original bill references are preserved.
- Return adjustments are identifiable.
- Refunds and credits remain distinguishable.
- No duplicate obligation exists.

---

### J41 — Statement and Commission Reconciliation

Process a source-linked return
with an original commission snapshot.

Verify:

- Buyer statement.
- Farmer statement.
- Commission report.
- Cash movement.
- Available buyer credit.
- Existing farmer payout.

Expected:

- Financial reports reconcile.
- Commission reduction is applied once.
- Cash and internal adjustments remain distinguishable.

---

### J42 — Historical Return Without Deadline

Prepare an eligible historical sale.

Attempt an authorized return
on a later working date.

Expected:

- No invented return deadline blocks the operation.
- Original sale date remains unchanged.
- Return date is recorded correctly.
- Existing authorization and source validation remain effective.

---

### J43 — Authorization

Sign in without the required return capability.

Attempt:

- Return posting.
- Immediate refund.
- Buyer credit creation.
- Farmer financial adjustment.
- Stock intake.

Expected:

- Unauthorized requests are rejected.
- Direct service requests are also rejected.
- Feature flag does not grant authorization.

---

### J44 — Tenant Isolation

Attempt a return using another stall's source sale.

Expected:

- Request rejected.
- No cross-stall information exposed.
- No financial or stock adjustment occurs.

---

### J45 — Temporary Party Return

Execute only when the applicable temporary financial
identity contract is supported.

Expected:

- Original temporary identity remains stable.
- Original financial references remain valid.
- Credit and adjustment relationships remain linked.
- No fake permanent party is created.

Otherwise, verify safe blocking.

---

### J46 — Offline Return

Disconnect internet while preserving LAN.

Execute an approved local return.

Expected:

- Local return remains available.
- Local financial effects commit correctly.
- Returned stock is recorded correctly.
- Synchronization remains pending.
- Later upload does not duplicate the return.

---

### J47 — Host Failure and Recovery Restriction

Disconnect the terminal from the local host.

Attempt a return.

Restore connectivity.

Apply an existing isolated recovery restriction.

Expected:

- Unsafe writes remain blocked.
- Input remains preserved.
- Unknown outcomes resolve safely.
- Recovery restrictions remain effective.

---

### J48 — Cloud Synchronization

Post synthetic returns.

Synchronize through the existing outbox.

Retry synchronization.

Expected:

- Each logical return is ingested once.
- Source relationships remain valid.
- Local and cloud balances reconcile.
- Returned-stock quantities reconcile.

---

### J49 — Backup and Restore

Create an isolated backup containing:

- Original source sales.
- Physical returns.
- Buyer refunds.
- Return-generated credits.
- Farmer adjustments.
- Commission reductions.
- Return lots.

Restore the backup.

Expected:

- Original references remain valid.
- Available returnable quantity remains correct.
- Financial balances reconcile.
- Return lot balances remain correct.

---

### J50 — Cashier and Feature Flag Regression

Enable the Billing Staff workspace.

Test approved return workflows.

Sign in as Cashier.

Test existing Cashier workflows.

Disable the Billing Staff workspace feature flag.

Expected:

- Cashier UI remains unchanged.
- Cashier shortcuts remain unchanged.
- Existing financial services remain compatible.
- Original financial and return records remain intact.

---

### J51 — Cost-Basis Unresolved

Create a valid return lot
without an approved cost-basis contract.

Expected:

- Source financial information remains available.
- Cost-basis status is unresolved.
- Profit and loss are displayed as undetermined.
- No invented profit amount is recorded.

---

### J52 — Correction Versus Physical Return

Perform an approved Phase 43I weight correction.

Separately perform an eligible physical return.

Expected:

- Correction and return remain distinguishable.
- Correction does not automatically create physical stock.
- Actual returned goods create the appropriate return lot.
- Original financial history remains reproducible.

---

### J53 — Deferred Stock Actions

Open a valid return lot.

Attempt to use deferred resale and disposal actions.

Expected:

- New resale posting remains unavailable.
- New disposal posting remains unavailable.
- Return lot remains unchanged.
- No new T bill is created through deferred controls.

---

### J54 — Performance and Capacity

Use the established Phase 43 workload.

Measure:

- Return source search.
- Return history queries.
- Returnable quantity validation.
- Financial impact preview.
- Return posting.
- Concurrent return posting.
- Dashboard refresh.
- Stock lot creation.
- Outbox processing.
- Database contention.

Expected:

- Existing performance requirements remain satisfied.
- Financial correctness remains protected.
- Queries remain bounded.
- No excessive database contention occurs.

Record actual measurements against the existing baseline.

---

## 67. Required Regression Testing

Discover and execute actual repository test commands.

Run applicable:

- Lint.
- Type checking.
- Unit tests.
- Integration tests.
- Desktop build.
- Local service build.
- Shared contract tests.
- Buyer draft tests.
- Buyer finalization tests.
- Farmer issuance tests.
- Commission engine tests.
- Packaging calculation tests.
- Financial precision tests.
- Buyer ledger tests.
- Farmer ledger tests.
- Payment allocation tests.
- Buyer credit tests.
- Farmer advance tests.
- Existing cheque tests.
- Correction and reversal tests.
- Return quantity tests.
- Refund tests.
- Returned-stock tests.
- Financial statement tests.
- Financial report reconciliation tests.
- Idempotency tests.
- Transaction rollback tests.
- LAN concurrency tests.
- Authorization tests.
- Tenant isolation tests.
- Database migration tests.
- Printing tests.
- Synchronization tests.
- Backup and recovery tests.
- Existing Cashier regression tests.
- Applicable Phase 41–43 performance tests.

Do not change existing test expectations
merely to hide a regression.

Record pre-existing failures separately
from newly introduced failures.

---

## 68. Simple Developer Smoke Test

This smoke test verifies the minimum development
foundation before starting Phase 43K.

It does not replace full Phase 43J acceptance.

### Setup

1. Start the existing local stall service.
2. Apply required migrations using existing commands.
3. Enable the Billing Staff workspace:

       $env:POLIVO_BILLING_STAFF_WORKSPACE = "1"

4. Start or restart Desktop.
5. Sign in as an authorized local staff member.
6. Verify the required return and settlement capabilities.
7. Prepare registered buyer and farmer test records.
8. Use approved calculation configurations.

### Smoke 01 — Prepare Buyer Bill

Create a synthetic buyer bill:

    Buyer: KA

    Farmer: SU

    Vegetable: Carrot

    Net Billing Weight: 100 kg

    Original Price: Rs.100/kg

    Packaging Rent: Rs.0

Expected:

    Buyer Bill Total: Rs.10,000

Record the actual T number.

### Smoke 02 — Partial Buyer Settlement

Receive:

    Rs.8,000

Expected:

    Outstanding: Rs.2,000

### Smoke 03 — Buyer Return

Open the same buyer bill.

Select Return.

Enter:

    Returned Quantity: 30 kg

    Return Reason: Test quality issue

Expected:

    Gross Return Value: Rs.3,000

    Debt Reduction: Rs.2,000

    Excess Return Value: Rs.1,000

Select Keep as Buyer Credit.

Confirm that 30 kg were physically received
using the synthetic test workflow.

Expected:

    Buyer Outstanding: Rs.0

    Available Buyer Credit: Rs.1,000

    Returned Stock: 30 kg

### Smoke 04 — Apply Return Credit

Prepare another valid buyer bill
with Rs.5,000 outstanding.

Apply the Rs.1,000 return credit.

Expected:

    Remaining Outstanding: Rs.4,000

    Available Return Credit: Rs.0

    New Cash Received: Rs.0

### Smoke 05 — Original Commission

For the first return, assuming the original
commission configuration is Rs.5/kg:

    Returned Quantity: 30 kg

    Commission Reduction: Rs.150

Verify the reduction is recorded once.

### Smoke 06 — Farmer Financial Impact

Inspect the original farmer settlement state.

If the relevant entitlement is unpaid:

    Return Entitlement Portion:
        Rs.3,000 - Rs.150
        = Rs.2,850

Verify the approved farmer entitlement adjustment.

For a separate fully paid farmer fixture:

- Verify the original payout remains preserved.
- Verify the required loss reason.
- Verify approved stall-loss treatment.
- Record unsupported accounting paths as BLOCKED.

### Smoke 07 — Return Stock

Open Returns.

Select the return lot.

Expected:

    Received Quantity: 30 kg

    Available Quantity: 30 kg

    Resold Quantity: 0 kg

    Disposed Quantity: 0 kg

Verify the exact original source relationship.

Resale and disposal remain deferred.

### Smoke 08 — Excess Return Protection

The original 100 kg source has 30 kg returned.

Expected remaining returnable quantity:

    70 kg

Attempt another return of 71 kg.

Expected:

    Rejected.

No new financial or stock adjustment occurs.

### Smoke 09 — History and Reconciliation

Inspect:

- Original Buyer Bill.
- Return record.
- Buyer credit.
- Credit application.
- Farmer source adjustment.
- Commission reduction.
- Return lot.
- Account statements.
- Dashboard balances.

Verify all records reconcile.

### Smoke Completion

Record actual test results.

Return the development feature flag to OFF
when the new workspace is not being tested.

Do not mark full LAN, printer, cloud,
backup or performance QA as PASS
unless those tests were actually executed.

---

## 69. Full Manual QA Checklist

### Returns UI

- [ ] Returns opens from the Dashboard.
- [ ] Return opens from Buyer Bill.
- [ ] Return opens from Farmer Bill.
- [ ] Return opens from authorized History.
- [ ] Dashboard remains visible.
- [ ] Only one primary popup is active.
- [ ] Source search works.
- [ ] Original sale lines are displayed.

### Source Validation

- [ ] Original T bill references remain correct.
- [ ] Original farmer references remain correct.
- [ ] Original sale quantities remain preserved.
- [ ] Previous returned quantity is correct.
- [ ] Remaining returnable quantity is correct.
- [ ] Partial return works.
- [ ] Full return works.
- [ ] Excess return is rejected.
- [ ] Corrected source lineage is handled safely.
- [ ] Invalid cancelled sources are rejected.

### Buyer Returns

- [ ] Unpaid buyer return works.
- [ ] Partial buyer return works.
- [ ] Fully paid buyer return works.
- [ ] Debt-first settlement is correct.
- [ ] Immediate refund works.
- [ ] Buyer credit creation works.
- [ ] Return credit application works.
- [ ] Original T number remains unchanged.
- [ ] Original receipts remain preserved.
- [ ] Packaging rent is not refunded.

### Farmer Returns

- [ ] Before-issuance return works.
- [ ] Issued unpaid farmer return works.
- [ ] Partially paid farmer return works.
- [ ] Unallocated advances remain separate.
- [ ] Applied advances remain correct.
- [ ] Farmer overpayment is identified.
- [ ] Unsupported overpayment resolution is blocked.
- [ ] Fully paid farmer return follows approved loss policy.
- [ ] Original farmer payouts remain preserved.
- [ ] Stall-loss reason is recorded.

### Commission

- [ ] Original commission rate is used.
- [ ] Commission reduction is correct.
- [ ] Commission reduction is recorded once.
- [ ] Buyer return value does not deduct commission twice.
- [ ] Current commission rules do not alter historical returns.

### Returned Stock

- [ ] Actual physical intake is recorded.
- [ ] Return lot links to the original sale.
- [ ] Return lot links to the return event.
- [ ] Received quantity is correct.
- [ ] Available quantity is correct.
- [ ] Duplicate stock intake is prevented.
- [ ] Financial-only adjustments do not fabricate stock.
- [ ] Cost-basis status is accurate.
- [ ] Resale and disposal remain deferred.

### Financial Safety

- [ ] Duplicate return is prevented.
- [ ] Duplicate refund is prevented.
- [ ] Duplicate buyer credit is prevented.
- [ ] Concurrent return quantity is protected.
- [ ] Stale buyer balances are detected.
- [ ] Stale farmer balances are detected.
- [ ] Failed atomic operations roll back.
- [ ] Unknown outcomes resolve safely.
- [ ] Account statements reconcile.
- [ ] Existing financial reports reconcile.

### Security and Compatibility

- [ ] Required capabilities are enforced.
- [ ] No unapproved capability grant exists.
- [ ] No additional return deadline is introduced.
- [ ] No unnecessary per-return Owner approval is introduced.
- [ ] Existing Cashier functionality remains operational.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Tenant isolation remains effective.
- [ ] Offline behaviour remains correct.
- [ ] Recovery restrictions remain effective.
- [ ] Synchronization remains compatible.
- [ ] Backup and recovery remain operational.
- [ ] Feature flag remains disabled by default.

---

## 70. Business Decision Register

Review and update the existing Phase 43A decision register.

Do not create competing decision IDs.

### Decision 01 — Role and Capability Boundary

Verify:

- Return authorization.
- Immediate refund authorization.
- Buyer credit authorization.
- Farmer financial adjustment authorization.
- Stall-loss authorization.
- Returned-stock intake authorization.

### Decision 02 — Packaging Rules

Verify:

- Original gross and net billing weights.
- Returned quantity basis.
- Historical package deductions.
- Nonrefundable packaging rent.

### Decision 03 — Financial Precision and Rounding

Verify:

- Partial-return monetary precision.
- Cumulative return values.
- Commission adjustment precision.
- Original rounding adjustments.
- Financial reconciliation.

### Return Settlement Policy

The approved design confirms:

- Debt-first settlement.
- Immediate refund or retained credit.
- Original price.
- Original commission.
- No packaging rent refund.
- No additional return deadline.
- No separate Owner approval per return.

Do not reopen these confirmed business rules
without a documented conflict.

### Farmer Overpayment Policy

Confirm the accounting treatment when a return
reduces farmer entitlement below the amount already paid.

Do not assume:

- Automatic recovery.
- Automatic advance conversion.
- Automatic future-bill deduction.
- Automatic stall-loss treatment for every partial case.

### Fully Paid Farmer Loss Policy

Confirm the existing approved financial representation
of the stall-borne loss.

Preserve actual original payouts.

### Returned-Stock Cost Policy

Confirm:

- Approved lot cost basis.
- Partial-lot cost allocation.
- Relationship between farmer-paid entitlement
  and returned-stock cost.
- Prevention of duplicate loss recognition.

Profit and loss remain undetermined
when the cost policy is unresolved.

### Source Correction Compatibility

Confirm:

- Original and replacement source lineage.
- Existing historical return quantities.
- Cancellation eligibility.
- Source quantity reconciliation.

Do not silently invent missing accounting policies.

Keep affected financial operations blocked
until required contracts are resolved.

---

## 71. QA Evidence Requirements

For every executed test, record:

- Test case ID.
- Related user flow ID.
- Git commit SHA.
- Environment.
- Local database migration version.
- Cloud schema version where applicable.
- Test stall.
- Staff role and identity.
- Terminal identifier.
- Original buyer bill ID.
- Original T number.
- Original farmer bill ID.
- Original F number.
- Original sale-line ID.
- Return ID.
- Financial operation ID.
- Original sold quantity.
- Previous returned quantity.
- New returned quantity.
- Remaining returnable quantity.
- Original price.
- Original commission.
- Return value.
- Buyer outstanding before.
- Buyer outstanding after.
- Immediate refund amount.
- Buyer credit amount.
- Farmer entitlement before.
- Farmer entitlement after.
- Existing farmer payments.
- Commission reduction.
- Stall-loss reference.
- Return lot ID.
- Received stock quantity.
- Expected result.
- Actual result.
- Relevant ledger references.
- Relevant outbox references.
- Screenshot or log reference.
- PASS / FAIL / BLOCKED / NOT RUN.
- Defect or blocker.
- Retest result.

Do not mark unexecuted tests as PASS.

Distinguish automated tests, live Desktop tests,
LAN tests, printer tests, synchronization tests
and backup/recovery tests.

---

## 72. Required Deliverables

Follow existing repository documentation conventions.

Create or update documents equivalent to:

1. phase-43j-implementation-summary.md
2. phase-43j-return-source-contracts.md
3. phase-43j-buyer-return-workflows.md
4. phase-43j-farmer-return-workflows.md
5. phase-43j-refund-and-credit-contracts.md
6. phase-43j-commission-and-loss-adjustments.md
7. phase-43j-return-stock-lot-contracts.md
8. phase-43j-financial-idempotency-and-concurrency.md
9. phase-43j-financial-reconciliation.md
10. phase-43j-test-results.md
11. phase-43j-acceptance-checklist.md

Update the existing Phase 43A traceability matrix.

Record:

- U23 implementation status.
- U24 implementation status.
- U25 implementation status.
- U26 implementation status.
- U27 implementation status.
- U10 return-credit integration status.
- U22 draft-return regression status.
- Existing services reused.
- Approved financial adjustments.
- Source lineage compatibility.
- Commission reduction behaviour.
- Return lot architecture.
- Cost-basis policy status.
- Database migration changes.
- Synchronization changes.
- Permission changes, if approved.
- Existing Cashier compatibility.
- Test results.
- Remaining blockers.
- Dependencies for Phase 43K.

Use existing trackers and ADRs
instead of creating unnecessary duplicate documentation.

---

## 73. Acceptance Criteria

Phase 43J full acceptance requires:

### Returns Architecture

- [ ] Layout R is implemented.
- [ ] Dashboard remains visible.
- [ ] Buyer Return entry point works.
- [ ] Farmer Return entry point works.
- [ ] Original source lookup works.
- [ ] Existing return history is available.
- [ ] Source eligibility is authoritative.
- [ ] Returnable quantity is authoritative.
- [ ] Three-stage user flows are preserved.

### Buyer Returns

- [ ] U23 is implemented and verified.
- [ ] U24 is implemented and verified.
- [ ] Unpaid buyer returns work.
- [ ] Partial buyer returns work.
- [ ] Fully paid buyer returns work.
- [ ] Debt-first settlement is correct.
- [ ] Immediate refund is supported safely.
- [ ] Return credit is supported safely.
- [ ] Return-credit application is verified.
- [ ] Original T numbers remain preserved.
- [ ] Packaging rent is not refunded.

### Farmer Returns

- [ ] U25 is implemented and verified.
- [ ] U26 is implemented and verified.
- [ ] U27 is implemented and verified.
- [ ] Original source entitlements remain traceable.
- [ ] Farmer liability adjustments reconcile.
- [ ] Existing advances remain correctly classified.
- [ ] Existing farmer payouts remain preserved.
- [ ] Farmer overpayment handling is approved.
- [ ] Fully paid farmer return loss treatment is approved.
- [ ] Required loss reasons are recorded.

### Commission and Returned Stock

- [ ] Original prices are used.
- [ ] Original commission snapshots are used.
- [ ] Commission reductions are correct.
- [ ] Commission is not deducted twice.
- [ ] Actual stock intake is recorded.
- [ ] Return lots preserve original source relationships.
- [ ] Returned stock is not duplicated.
- [ ] Available lot quantities are authoritative.
- [ ] Cost-basis status is preserved.
- [ ] Unresolved profit and loss remain undetermined.

### Financial Safety

- [ ] Atomic return posting is verified.
- [ ] Duplicate return posting is prevented.
- [ ] Duplicate refund posting is prevented.
- [ ] Duplicate credit creation is prevented.
- [ ] Concurrent return quantities are protected.
- [ ] Stale financial previews are rejected.
- [ ] Unknown outcomes are recoverable.
- [ ] Original financial documents remain reproducible.
- [ ] Financial statements reconcile.
- [ ] Existing financial reports reconcile.

### Security and Compatibility

- [ ] Existing authorization remains effective.
- [ ] Only explicitly approved permission changes exist.
- [ ] No unnecessary return deadline is introduced.
- [ ] No unnecessary separate Owner approval is introduced.
- [ ] Existing Cashier workflows remain operational.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Existing tenant isolation remains effective.
- [ ] Existing recovery restrictions remain effective.
- [ ] Required migrations are non-destructive.
- [ ] Synchronization compatibility is verified.
- [ ] Backup and recovery compatibility is verified.
- [ ] Applicable regression tests pass.
- [ ] Required QA evidence is recorded.
- [ ] Feature flag remains disabled by default.

### Deferred Dependencies

- [ ] Later refund settlement remains assigned to 43K.
- [ ] Returned-stock resale remains assigned to 43K.
- [ ] Returned-stock disposal remains assigned to 43K.
- [ ] Return report redesign remains assigned to 43L.
- [ ] Unsupported financial functionality remains blocked.
- [ ] Deferred workflows are not incorrectly marked complete.

Do not declare full Phase 43J acceptance
while required financial or accounting dependencies
remain unresolved.

Independent development readiness must be recorded
separately from full production acceptance.

---

## 74. Completion Report

After implementing Phase 43J,
provide the following completion report.

### Phase Status

- Implementation: COMPLETE / INCOMPLETE
- Acceptance: PASS / FAIL / BLOCKED
- Developer Smoke: PASS / FAIL / NOT RUN
- Manual QA: PASS / FAIL / NOT RUN
- Permission Readiness: READY / BLOCKED
- Return Accounting: READY / BLOCKED
- Return Stock: READY / BLOCKED
- Cost-Basis Policy: APPROVED / UNRESOLVED
- Financial Rollout: READY / BLOCKED
- Phase 43K Development Readiness: READY / BLOCKED

### Implementation Summary

Describe:

- Returns popup.
- Buyer Return integration.
- Farmer Return integration.
- Original source validation.
- Returnable quantity calculation.
- Historical price and commission validation.
- Debt-first settlement.
- Immediate refunds.
- Return-generated credits.
- Credit application.
- Farmer entitlement adjustments.
- Farmer overpayment handling.
- Fully paid farmer loss treatment.
- Commission adjustments.
- Return stock intake.
- Return lot architecture.
- History integration.
- Dashboard integration.
- Financial statements.
- Idempotency.
- Concurrency protection.

### Files Changed

List:

- Files created.
- Files updated.
- Existing components reused.
- Existing financial services reused.
- Existing allocation services reused.
- Existing printing services reused.
- Shared contracts updated.
- Database migrations.
- Synchronization changes.
- Capability matrix changes.
- Tests created or updated.

### Financial Verification

Provide actual verified results:

    Original Buyer Bill Number:

    Original Farmer Bill Number:

    Source Sale Line ID:

    Return ID:

    Original Sold Quantity:

    Previously Returned Quantity:

    Current Returned Quantity:

    Remaining Returnable Quantity:

    Original Price per kg:

    Original Commission per kg:

    Gross Produce Return Value:

    Buyer Outstanding Before:

    Buyer Debt Reduction:

    Buyer Outstanding After:

    Immediate Refund Amount:

    Buyer Credit Created:

    Farmer Entitlement Before:

    Farmer Entitlement Adjustment:

    Farmer Remaining Payable:

    Existing Farmer Payout Preserved:

    Commission Reduction:

    Approved Stall-Loss Treatment:

    Return Lot ID:

    Physically Received Stock:

    Available Return Stock:

    Cost-Basis Status:

    Financial Operation ID:

Do not invent financial results.

### Testing Results

Provide:

- Automated tests executed.
- Manual tests executed.
- Passed tests.
- Failed tests.
- Blocked tests.
- Unexecuted tests.
- Buyer return results.
- Farmer return results.
- Refund results.
- Buyer credit results.
- Commission reconciliation.
- Return stock results.
- Duplicate operation results.
- Concurrent return results.
- Transaction rollback results.
- Printing results.
- Synchronization results.
- Backup and recovery results.
- Existing Cashier regression results.

### Remaining Limitations

Identify:

- Existing permission restrictions.
- Unresolved farmer overpayment handling.
- Unresolved stall-loss accounting.
- Unresolved returned-stock cost basis.
- Unsupported historical source records.
- Unsupported temporary financial identities.
- Pending live LAN QA.
- Pending live printer QA.
- Pending synchronization QA.
- Pending backup and recovery QA.
- Deferred later refund functionality.
- Deferred resale functionality.
- Deferred disposal functionality.

### Manual Tasks

Provide simple beginner-friendly instructions
for any manual tasks I must complete.

Include:

1. Start the existing local stall service.
2. Apply required migrations.
3. Enable the Billing Staff workspace.
4. Sign in using an authorized Billing Staff account.
5. Prepare a valid synthetic Buyer Bill.
6. Test an unpaid Buyer Return.
7. Test a partially paid Buyer Return.
8. Test immediate refund.
9. Test retained buyer credit.
10. Test return-credit application.
11. Test an unpaid farmer entitlement adjustment.
12. Test a partial farmer payment return.
13. Test a fully paid farmer return.
14. Verify original commission reduction.
15. Verify nonrefundable packaging rent.
16. Verify returned-stock lot creation.
17. Verify returnable quantity restrictions.
18. Verify original financial documents.
19. Verify account statements.
20. Verify Dashboard balances.
21. Return the feature flag to its default OFF state.

Separate essential developer smoke checks
from complete production acceptance.

Do not request unnecessary Supabase, Clerk
or other external configuration.

---

## 75. Readiness for Phase 43K

Phase 43K will implement:

- Later refund against unused buyer credit.
- Returned-stock resale.
- Returned-stock disposal.

Before starting Phase 43K, verify:

### Return Foundation

- [ ] Source-linked physical returns work.
- [ ] Original source sale IDs remain stable.
- [ ] Original T and F references remain preserved.
- [ ] Return transaction IDs remain stable.
- [ ] Original prices remain preserved.
- [ ] Original commission remains preserved.
- [ ] Return quantities remain authoritative.

### Refund Foundation

- [ ] Return-generated buyer credits are supported.
- [ ] Credit source relationships remain available.
- [ ] Available credit amounts are authoritative.
- [ ] Existing credit applications remain identifiable.
- [ ] Existing immediate refunds remain identifiable.
- [ ] Credit cannot be consumed twice.
- [ ] Refund transaction relationships are available.

### Returned-Stock Foundation

- [ ] Return lot IDs remain stable.
- [ ] Physical received quantities are recorded.
- [ ] Available return lot quantities are authoritative.
- [ ] Vegetable identities remain available.
- [ ] Return lot source relationships remain available.
- [ ] Original financial source information remains available.
- [ ] Cost-basis status is available.
- [ ] Approved stock mutation boundaries are documented.

### Financial Safety

- [ ] Existing buyer balances reconcile.
- [ ] Existing farmer balances reconcile.
- [ ] Existing commission adjustments reconcile.
- [ ] Return lot quantities reconcile.
- [ ] Idempotency protection is verified.
- [ ] Concurrent return protection is verified.
- [ ] Relevant regression tests pass.

Phase 43K must be able to use an existing return lot
without creating another original farmer entitlement.

Future resale proceeds must belong to the stall.

Do not create new resale financial transactions
during Phase 43J.

An unresolved cost-basis policy does not require
blocking independent stock-interface development.

However, do not enable dependent financial posting
where the accounting treatment remains unsafe.

---

## 76. Final Instructions

Implement Phase 43J only.

Do not automatically start Phase 43K.

Do not redesign Cashier functionalities.

Do not modify existing Cashier keyboard shortcuts.

Do not grant unapproved staff capabilities.

Do not create duplicate financial ledgers.

Do not create duplicate credit systems.

Do not create duplicate farmer entitlement systems.

Do not create returns without valid source references.

Do not directly edit finalized sale lines.

Do not hard-delete original financial documents.

Do not treat financial corrections as physical returns.

Do not treat unposted draft changes as posted returns.

Do not allow return quantity above available quantity.

Do not duplicate returnable quantity across corrected sources.

Do not use today's price for a historical return.

Do not use today's commission rate for a historical return.

Do not deduct packaging weight twice.

Do not refund packaging rent.

Do not refund the entire return value
before resolving source bill debt.

Do not create negative buyer bill balances.

Do not silently create buyer credit.

Do not duplicate immediate refunds.

Do not create both a refund and available credit
for the same excess amount.

Do not automatically apply existing buyer credit.

Do not record credit application as new cash received.

Do not automatically pay or recover money from farmers.

Do not fabricate recovered farmer payments.

Do not silently convert farmer overpayment into an advance.

Do not erase original farmer payouts.

Do not reopen fully paid farmer bills
as though their original payments never occurred.

Do not invent an unsupported stall-loss accounting policy.

Do not duplicate commission reductions.

Do not deduct commission twice from buyer return value.

Do not create returned stock for goods not physically received.

Do not record one physical return twice
through Buyer and Farmer entry points.

Do not create duplicate return lots.

Do not fabricate returned-stock acquisition costs.

Do not fabricate profit or loss amounts.

Do not introduce an additional return deadline.

Do not require unnecessary per-return Owner approval.

Do not bypass existing financial authorization.

Do not trust renderer-supplied financial balances.

Do not silently commit stale return previews.

Do not allow partial commits inside atomic operations.

Do not repeat return posting to retry printing.

Do not repeat return posting to retry synchronization.

Do not bypass recovery restrictions.

Do not introduce destructive database migrations.

Do not implement later refund settlement.

Do not implement returned-stock resale.

Do not implement returned-stock disposal.

Do not implement the full return reporting interface.

Keep the existing system operational.

Keep the Billing Staff workspace disabled by default.

Reuse existing architecture, financial services,
components, ledgers and document contracts.

Resolve regressions before declaring completion.

After the applicable acceptance criteria have passed,
create a Phase 43J checkpoint using the project's
existing version-control conventions.

Next Phase:

43K — Refund Settlement, Returned-Stock Resale and Disposal
