
# Phase 43K — Deferred Refunds, Returned Lots, Resale and Disposal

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

Phase 43I introduced History, corrections,
cancellations, reversals and printing.

Phase 43J introduced the source-linked physical return
technical foundation, including return previews,
financial adjustment contracts and returned-stock intake.

Phase 43J follows the Full Stack, Commit Gated approach.

Do not assume that actual return financial posting
has been activated or accepted.

Phase 43K extends the return-management architecture
to support:

- Deferred buyer refunds.
- Available return-credit management.
- Returned vegetable stock management.
- Returned-stock resale.
- Returned-stock disposal.
- Approved returned-stock cost accounting.
- Resale profit and loss foundations.

All existing Billing Staff, Cashier, financial,
synchronization and recovery functionality
must remain protected.

---

## 2. Phase Definition

| Property | Description |
|---|---|
| Phase | 43K |
| Dependencies | 43J and approved cost/stock/refund accounting |
| Existing Foundation | 22–23, 26–30, 31–35 |
| Primary Layout | R — Returns and Resale |
| Related Layout | A — Financial Allocation |
| Related Layout | B — Buyer Bill |
| Supporting Layouts | D, H |
| Future Reporting Layout | Q |
| Coverage | U28–U30 |
| Implementation Strategy | Full Stack, Commit Gated |
| Next Phase | 43L |

Relevant user flows:

- U28 — Deferred refund against available buyer credit.
- U29 — Returned-stock resale.
- U30 — Returned-stock disposal.

Related integration:

- U10 — Apply existing buyer credit.
- U06 — Buyer Bill finalization.
- U21 — Financial document reprinting.
- U31 — Financial history and statements.

Phase 43K introduces new financial and inventory operations.

Do not treat it as a UI-only implementation phase.

---

## 3. Required Reference Documents

Before implementation, review:

1. Polivo-Billing-Staff-Roadmap-43A-43M-20261130.md
   or the actual retained master roadmap filename.
2. Polivo-Billing-Staff-Design-Review-SI(3).html.
3. Original Billing Staff user scenarios.
4. Scenario 05 — Returns, refunds, credit,
   resale and farmer adjustments.
5. Test Cases Document (User Scenarios), if available.
6. Phase 43A baseline inspection and safety contracts.
7. Phase 43A role and capability matrix.
8. Phase 43A business rule decision register.
9. Phase 43D financial calculation contracts.
10. Phase 43E Buyer Bill draft implementation.
11. Phase 43F Buyer Bill finalization implementation.
12. Phase 43G Farmer Bill issuance implementation.
13. Phase 43H payment and allocation implementation.
14. Phase 43I correction and reversal implementation.
15. Phase 43J implementation plan and actual implementation.
16. Phase 43J test results and remaining blockers.
17. Original Phase 22 — Sales and Buyer Billing Service.
18. Original Phase 23 — Keyboard-First POS.
19. Original Phase 26 — Payments and Allocations.
20. Original Phase 27 — Cheque Management.
21. Original Phase 28 — Statements and Outstanding Balances.
22. Original Phase 29 — Printing.
23. Original Phase 30 — Reports and Exports.
24. Original Phase 31–35 synchronization documentation.
25. Existing backup and recovery documentation.
26. Existing project Cursor Rules and ADRs.

Use the latest approved design as the functional target.

Use the actual repository implementation
as the technical foundation.

Do not assume that every previous roadmap requirement
has already been implemented or accepted.

---

## 4. Implementation Strategy — Full Stack, Commit Gated

Continue the implementation strategy selected
for Phase 43J.

### 4.1 Implement the Technical Foundation

Implement independently testable components:

- Return-credit lookup.
- Available credit validation.
- Deferred refund domain contracts.
- Returned-lot lookup.
- Stock quantity validation.
- Resale draft integration.
- Resale finalization contracts.
- Disposal contracts.
- Financial and stock impact previews.
- Required additive database migrations.
- Local stall-service APIs.
- Shared validation contracts.
- Desktop IPC integration.
- Existing polivoReturns integration, if implemented.
- Layout R extensions.
- Layout A credit/refund integration.
- Layout B resale integration.
- Financial operation result resolution.
- Automated tests.
- Synchronization and recovery compatibility contracts.

### 4.2 Keep Mutations Gated

Until the relevant business decisions are approved:

- Deferred refund commit must remain blocked.
- Return-stock resale finalization must remain blocked.
- Returned-stock disposal commit must remain blocked.
- Unsupported credit consumption must remain blocked.
- Unsupported cost and loss posting must remain blocked.

Use the existing AppError or equivalent
structured application error mechanism.

Do not return placeholder success responses.

Do not create financial records through blocked commands.

### 4.3 Dependency-Specific Activation

Each operation must have its own applicable
financial readiness and authorization requirements.

Do not introduce one unsafe global bypass
that enables all return-related financial operations.

An approved refund workflow does not automatically
authorize resale or disposal.

A resolved stock quantity contract does not automatically
approve returned-stock financial accounting.

### 4.4 Testing Blocked Operations

When business decisions remain unresolved:

- Test source lookup.
- Test available quantity calculations.
- Test available credit calculations.
- Test non-posting previews.
- Test UI restrictions.
- Test service-side rejection.
- Test authorization.
- Test that blocked commits create no durable effects.

Use synthetic fixtures in isolated test environments.

Do not add production-accessible routes
that create fake returned lots or return credits
to bypass Phase 43J restrictions.

---

## 5. Dependencies and Pre-Implementation Readiness

### 5.1 Phase 43J Return Foundation

Inspect the actual Phase 43J implementation.

Verify the applicable:

- Return domain contracts.
- Source-linked return records.
- Original T bill references.
- Original sale-line references.
- Related F bill references.
- Original price snapshots.
- Original commission snapshots.
- Returnable quantity calculations.
- Buyer debt adjustment contracts.
- Immediate refund contracts.
- Return-credit contracts.
- Farmer financial adjustment contracts.
- Returned-stock lot contracts.
- Local service APIs.
- IPC handlers.
- Operation-ID mechanisms.
- Authorization restrictions.
- Financial decision gates.

Record each dependency as:

    READY
    PARTIAL
    BLOCKED
    NOT IMPLEMENTED

Do not treat a successfully displayed return preview
as evidence of a committed physical return.

### 5.2 Return Credit Readiness

Verify that the existing credit model can represent:

- Original buyer identity.
- Original source sale.
- Original return transaction.
- Original credit amount.
- Previously applied credit.
- Previously refunded credit.
- Reserved or otherwise unavailable amounts,
  where supported.
- Current authoritative available credit.

If Phase 43J credit creation is blocked,
use isolated synthetic fixtures for development tests.

Production settlement remains blocked.

### 5.3 Returned-Stock Readiness

Verify that the existing return-lot model can represent:

- Stable return lot ID.
- Original return reference.
- Original source sale line.
- Vegetable identity.
- Physical quantity received.
- Quantity resold.
- Quantity disposed.
- Current available quantity.
- Ownership.
- Approved cost-basis status.

If actual return-lot creation is blocked,
do not bypass the restriction.

Use isolated test fixtures to verify
the independently testable technical foundation.

### 5.4 Existing Financial Services

Inspect:

- Buyer billing.
- Buyer receivables.
- Buyer credits.
- Financial allocations.
- Refund operations.
- Existing cash and bank ledger effects.
- Existing financial documents.
- Existing printing.
- Existing statements.
- Existing reversal contracts.

Reuse existing services where compatible.

### 5.5 Development Versus Acceptance

Phase 43K implementation may proceed while
business decisions remain unresolved.

However, distinguish:

- Technical implementation complete.
- Developer smoke test complete.
- Financial posting blocked.
- Production acceptance blocked.

Do not declare full financial acceptance
merely because the technical foundation works.

---

## 6. Business Decision Approval Gates

Review the existing Phase 43A decision register.

Do not renumber or replace existing decision IDs.

### Decision 01 — Role and Capability Boundary

Verify authorization for:

- Viewing return credits.
- Refunding available credit.
- Viewing returned-stock lots.
- Creating resale drafts.
- Finalizing resale bills.
- Disposing returned stock.
- Viewing approved cost information.
- Recording approved losses.
- Printing related financial documents.

Do not automatically grant these permissions
to Billing Staff.

### Decision 04 — Farmer Partial Return Treatment

Verify that the original return's farmer financial effects
are valid and approved.

Phase 43K must not consume financial records
created through an unsupported farmer-return policy.

Do not reopen or reinterpret the original farmer settlement
when refunding buyer credit or reselling returned vegetables.

### Decision 06 — Returned Stock and Cost Accounting

Required confirmation:

- Ownership of returned vegetables.
- Approved stock intake contract.
- Approved resale accounting.
- Approved acquisition cost basis.
- Partial-lot cost allocation.
- Disposal cost and loss treatment.
- Resale commission treatment.
- Relationship between original farmer payout,
  stall loss and returned-stock cost.
- Prevention of duplicate loss recognition.

Do not invent a temporary cost basis.

### Decision 07 — Refund and Expense Accounting

Required confirmation:

- Deferred refund command semantics.
- Refund ledger treatment.
- Authorized payment methods.
- Credit consumption and refund relationships.
- Financial document references.
- Applicable resale expenses.
- Expense recognition and allocation.
- Prevention of duplicate expense recognition.

### Decisions 02 and 03

Preserve existing approved:

- Packaging calculations.
- Weight precision.
- Monetary precision.
- Final-bill rounding.
- Cost-allocation rounding.

Do not introduce new financial rounding rules.

### Approval Gate Behaviour

Where an applicable decision remains unresolved:

- Display the actual blocking decision.
- Explain which operation is unavailable.
- Preserve entered information where appropriate.
- Keep financial confirmation disabled.
- Reject direct service and IPC commit requests.
- Record positive posting tests as BLOCKED.

---

## 7. Phase Objectives

- Extend Layout R with deferred refund mode.
- Extend Layout R with returned-stock lot mode.
- Display available return-generated credits.
- Support partial deferred refunds.
- Support full deferred refunds.
- Prevent refunding consumed credit.
- Preserve original return and credit references.
- Integrate remaining credit with Phase 43H allocations.
- Display received, resold, disposed and remaining stock.
- Open a resale Buyer Bill from a selected return lot.
- Lock the original return lot reference.
- Support new buyer selection and resale price.
- Issue a new T bill for an approved resale.
- Preserve stall ownership of resale proceeds.
- Prevent duplicate farmer entitlements.
- Prevent overselling returned vegetables.
- Implement partial and full stock disposal.
- Require disposal reasons.
- Preserve physical stock history.
- Support approved proportional cost allocation.
- Prepare resale profit and loss information.
- Display unresolved profit and loss as undetermined.
- Preserve existing financial statements.
- Preserve original financial documents.
- Protect against duplicate financial and stock effects.
- Prepare reporting data for Phase 43L.

---

## 8. Strict Implementation Scope

### 8.1 In Scope

- Deferred buyer refund lookup and preparation.
- Partial refund.
- Full refund.
- Available credit validation.
- Approved cash refund integration.
- Remaining buyer credit application.
- Return-credit consumption tracking.
- Returned-lot listing and search.
- Returned-lot details.
- Returned-stock quantity validation.
- Resale draft creation.
- Resale-specific Buyer Bill mode.
- Approved resale finalization.
- Official resale T number.
- Returned-stock movement.
- Disposal quantity.
- Disposal reason.
- Approved disposal cost treatment.
- Financial impact previews.
- Cost-basis status.
- Approved cost allocation.
- Resale profit and loss foundation.
- Financial history integration.
- Existing financial documents.
- Existing printing integration.
- Dashboard refresh.
- Financial and stock reconciliation.
- Authorization.
- Idempotency.
- Concurrent operation protection.
- Synchronization compatibility.
- Backup and recovery compatibility.
- Automated and manual regression testing.

### 8.2 Out of Scope

Do not implement or redesign:

- Cashier Dashboard.
- Cashier workflows.
- Cashier keyboard shortcuts.
- Cashier role templates.
- Unapproved staff permissions.
- New original farmer entitlement calculations.
- General-purpose warehouse management.
- New purchase-order management.
- New supplier inventory system.
- New daily expense interface.
- Full financial report redesign.
- Full profit and loss reporting interface.
- Original Phase 44.

### 8.3 Phase 43L Boundary

Phase 43K establishes the underlying
refund, stock, resale and disposal records.

Phase 43L implements:

- Return register.
- Refund and credit reports.
- Resale reports.
- Disposal reports.
- Returned-stock reports.
- Approved profit and loss reports.
- Daily expense entry.
- Report filtering.
- Financial report exports.
- Financial report printing.
- Dashboard reconciliation.

Do not mark Phase 43L functionality complete.

---

## 9. Inspect the Existing Repository

Before writing code, identify:

- Phase 43J return services.
- Phase 43J preview and commit restrictions.
- Existing return-related database migrations.
- Existing returned-stock contracts.
- Existing polivoReturns bridge, if available.
- Existing buyer credit model.
- Existing allocation services.
- Existing refund support.
- Existing buyer sale services.
- Existing Buyer Bill draft services.
- Existing buyer finalization services.
- Existing farmer entitlement creation.
- Existing document-number sequences.
- Existing packaging rules.
- Existing commission rules.
- Existing inventory movements.
- Existing financial ledgers.
- Existing reports.
- Existing audit records.
- Existing outbox events.
- Existing cloud ingestion.
- Existing backup and recovery contracts.
- Existing automated tests.

Classify each requirement as:

    REUSE
    ADAPT
    NEW
    CONFLICT
    BLOCKED

Use actual repository paths,
types, capabilities and service contracts.

Do not duplicate Phase 43J domain contracts.

Do not create a separate buyer credit system.

Do not create a second buyer ledger.

Do not introduce a second T number sequence.

---

## 10. Billing Staff Role and Permission Boundary

Reuse the existing workspace feature flag:

    isBillingStaffWorkspaceEnabled()

The feature flag must remain disabled by default.

Use the intended local staff role:

    billing_staff

### Required Validation

Every financial or stock mutation must validate:

- Authenticated staff session.
- Authorized device.
- Active stall.
- Required operation-specific capability.
- Current local service readiness.
- Applicable approved business decisions.
- Current source record state.
- Current available credit or stock.
- Current financial preview.
- Existing recovery restrictions.

Use actual existing capability names.

If new capabilities are required,
implement them only after explicit approval
under Decision 01.

Feature flags must not grant permissions.

Renderer restrictions are not sufficient.

The authoritative local stall service
must enforce every commit gate.

Keep Cashier permissions unchanged.

---

## 11. Extend Layout R — Returns and Resale

Extend the existing Phase 43J Layout R.

Do not create another standalone Billing Staff page.

The Main Dashboard must remain mounted
and visible behind the active popup.

Only one primary popup may be active.

### 11.1 Layout Modes

| Mode | Purpose |
|---|---|
| Buyer Return | Existing Phase 43J workflow |
| Farmer Return | Existing Phase 43J workflow |
| Deferred Refund | Refund available return credit |
| Returned Lots | Inspect returned vegetable stock |
| Resale | Prepare a returned-stock Buyer Bill |
| Disposal | Record approved stock disposal |
| History | Inspect linked return transactions |

### 11.2 Grey Box Layout

    +------------------------------------------------------------------+
    | RETURNS & RESALE                                      Close [X]   |
    +------------------------------------------------------------------+
    | Search: [ Bill / Buyer / Farmer / Return Lot                 ]    |
    | Date:   [ Date Range ]                                           |
    | Mode:   [ Returns / Refunds / Returned Lots                 v ]  |
    +------------------------------------------------------------------+
    | AVAILABLE RETURN CREDITS                                         |
    | Buyer | Original Bill | Return | Credit | Used | Available       |
    |-------|---------------|--------|--------|------|-----------------|
    | KA    | T-444444      | R-001  | 1,000  | 0    | 1,000           |
    +------------------------------------------------------------------+
    | RETURNED VEGETABLE LOTS                                          |
    | Lot   | Vegetable | Received | Sold | Disposed | Remaining      |
    |-------|-----------|----------|------|----------|----------------|
    | L-001 | Carrot    | 10 kg    | 0 kg | 0 kg     | 10 kg          |
    +------------------------------------------------------------------+
    | Selected Lot: L-001                                              |
    | Original Sale: T-444444                                          |
    | Cost Basis: Not Yet Determined                                   |
    | Profit / Loss: Not Yet Determined                                |
    +------------------------------------------------------------------+
    | View Source | Refund | Resell | Dispose | View Impact | Close    |
    +------------------------------------------------------------------+

The identifiers shown above are illustrative.

Use existing approved document and lot references.

Do not invent a new official numbering format.

### 11.3 Layout Requirements

- Clear mode selector.
- Search by exact financial or stock reference.
- Original source information.
- Available credit list.
- Returned-stock list.
- Authoritative available quantities.
- Original buyer and farmer references.
- Approved cost-basis status.
- Linked financial history.
- Permission-aware actions.
- Decision-specific blocked states.
- Keyboard-accessible controls.
- Scrollable tables with visible totals.

Use the existing Polivo design system.

---

## 12. Deferred Refund Workflow — U28

A deferred refund means money is returned
against an existing available buyer credit
after the original return transaction.

It is not a second physical return.

### User Flow

    Dashboard → Returns / Available Credit
              → Enter Amount and Confirm Refund

### Required Information

- Buyer identity.
- Original T bill number.
- Original physical return reference.
- Original credit reference.
- Original credit amount.
- Previously used credit.
- Previously refunded credit.
- Available credit.
- Requested refund amount.
- Refund method.
- Refund reason.
- Resulting available credit.

### Example

Original return generated:

    Buyer Credit: Rs.1,000

Later refund requested:

    Rs.400

Expected:

    Refund Paid: Rs.400

    Available Remaining Credit: Rs.600

The original physical return remains unchanged.

The original returned quantity remains unchanged.

---

## 13. Available Return Credit Calculation

Use the authoritative existing credit service.

For an ordinary credit lifecycle:

    Available Credit =
        Original Credit Amount
        - Valid Credit Applications
        - Valid Completed Refunds

Also account for existing approved reversals,
reservations and unresolved operations where applicable.

### Example

    Original Credit: Rs.3,000

    Previously Applied: Rs.1,000

    Previously Refunded: Rs.500

Expected:

    Available Credit: Rs.1,500

### Requirements

- Preserve each original credit reference.
- Preserve credit source relationships.
- Display authoritative available amounts.
- Prevent refunding unavailable credit.
- Prevent consuming the same credit twice.
- Prevent simultaneous refund and allocation conflicts.

Do not calculate available credit
from incomplete renderer-side history.

Do not treat unresolved refund operations
as safely available credit.

---

## 14. Deferred Refund Mode — Layout A within R

Reuse the relevant Phase 43H financial allocation
and payment components.

### Grey Box Layout

    +-----------------------------------------------------------+
    | REFUND AVAILABLE BUYER CREDIT                            |
    +-----------------------------------------------------------+
    | Buyer: KA                                                |
    | Original Sale: T-444444                                   |
    | Original Return: R-001                                    |
    | Credit Reference: Existing Credit ID                     |
    +-----------------------------------------------------------+
    | Original Credit:           Rs.1,000                       |
    | Previously Applied:        Rs.0                           |
    | Previously Refunded:       Rs.0                           |
    | Available Credit:          Rs.1,000                       |
    +-----------------------------------------------------------+
    | Refund Amount:             [ 400 ]                        |
    | Refund Method:             [ Cash ]                       |
    | Reason:                    [ Buyer requested refund ]    |
    +-----------------------------------------------------------+
    | Actual Refund:             Rs.400                         |
    | Remaining Available:       Rs.600                         |
    +-----------------------------------------------------------+
    | Back | Preview Impact | Confirm Refund                   |
    +-----------------------------------------------------------+

Only expose supported and approved refund methods.

Cash refund is the primary required U28 workflow.

Do not introduce bank or cheque refund mechanisms
without an approved existing financial contract.

---

## 15. Partial Deferred Refund

### Example

    Available Return Credit: Rs.1,000

    Requested Refund: Rs.400

Expected:

    Actual Refund: Rs.400

    Remaining Available Credit: Rs.600

### Financial Requirements

- Create one authorized refund operation.
- Consume or debit Rs.400 from available credit.
- Record the approved cash outflow.
- Preserve original credit reference.
- Preserve original return reference.
- Preserve original source bill.
- Generate the appropriate refund document.
- Refresh buyer account information.

Do not create another physical return.

Do not reduce original returnable quantity again.

Do not reduce farmer entitlement again.

Do not reduce commission again.

Do not create another returned-stock lot.

---

## 16. Full Deferred Refund

### Example

    Available Return Credit: Rs.1,000

    Requested Refund: Rs.1,000

Expected:

    Refund Paid: Rs.1,000

    Remaining Available Credit: Rs.0

### Requirements

- Mark the credit as fully consumed
  according to the existing domain model.
- Preserve the original credit record.
- Preserve all previous credit history.
- Prevent additional refunds.
- Prevent additional credit applications.
- Preserve the original physical return.

Do not delete the exhausted credit record.

Do not create a negative available credit balance.

---

## 17. Refund Validation

Reject requests containing:

- Missing buyer identity.
- Missing credit reference.
- Invalid credit source.
- Another buyer's credit.
- Another stall's credit.
- Unsupported refund method.
- Negative refund amount.
- Unsupported zero refund amount.
- Refund above available credit.
- Already consumed credit.
- Stale credit preview.
- Unresolved previous refund operation.
- Missing required authorization.
- Unresolved business decision.
- Service readiness restriction.

### Example

    Available Credit: Rs.600

    Requested Refund: Rs.700

Expected:

    Refund rejected.

Original available credit remains Rs.600.

No refund transaction is created.

No cash movement is recorded.

---

## 18. Apply Remaining Credit to a New Buyer Bill

Preserve and extend the Phase 43H
buyer credit application workflow.

### Master Roadmap Example

Original Return Credit:

    Rs.1,000

Deferred Refund:

    Rs.400

Remaining Credit:

    Rs.600

New Buyer Bill:

    Rs.5,000

Apply the remaining Rs.600.

Expected:

    New Buyer Bill Outstanding: Rs.4,400

    Available Original Credit: Rs.0

    New Cash Received: Rs.0

### Requirements

- Preserve original credit reference.
- Preserve deferred refund reference.
- Preserve new target buyer bill reference.
- Apply only the selected available credit.
- Prevent duplicate consumption.
- Preserve the original financial documents.

Do not create another cash receipt
when applying existing credit.

Do not automatically refund unused credit
when opening a new Buyer Bill.

---

## 19. Deferred Refund Financial Posting

Use the existing approved financial architecture.

### Required Logical Effects

For an approved atomic refund operation:

1. Validate staff and device.
2. Validate active stall.
3. Validate refund capability.
4. Validate service readiness.
5. Validate applicable business decisions.
6. Retrieve the original credit.
7. Retrieve the original return.
8. Validate available credit.
9. Validate the requested refund amount.
10. Validate the confirmed refund method.
11. Create the refund transaction.
12. Record credit consumption.
13. Record approved financial movement.
14. Preserve source relationships.
15. Persist audit information.
16. Persist required outbox events.
17. Persist the operation result.
18. Commit the transaction.

Use actual existing financial domain contracts.

Do not invent a new cash account
or refund ledger policy.

### Physical Money Safety

A database transaction cannot guarantee
that physical cash was handed over.

Use the approved operational confirmation contract.

If physical cash has already been handed over
but the digital outcome is uncertain:

- Preserve the operation identity.
- Preserve the entered refund details.
- Resolve the authoritative transaction status.
- Require reconciliation before paying again.

Do not automatically issue the same cash refund twice.

---

## 20. Returned-Stock Lot Management

Extend the Phase 43J returned-lot foundation.

Every lot must remain linked
to an actual physical return event.

### Required Lot Information

- Stable lot ID.
- Stall ID.
- Original return ID.
- Original buyer bill ID.
- Original sale-line ID.
- Original vegetable identity.
- Original farmer identity.
- Original buyer identity.
- Physical quantity received.
- Quantity resold.
- Quantity disposed.
- Current available quantity.
- Original intake date.
- Original return reason.
- Stock ownership.
- Cost-basis status.
- Approved financial source information.

Use existing inventory contracts where compatible.

Do not introduce a general-purpose warehouse system.

---

## 21. Returned-Stock List

Display the following information in Layout R.

| Column | Description |
|---|---|
| Lot Reference | Stable returned-stock lot reference |
| Vegetable | Original vegetable identity |
| Original Bill | Original T document |
| Return Reference | Source physical return |
| Received kg | Actual physical intake |
| Resold kg | Successfully finalized resale quantity |
| Disposed kg | Successfully committed disposal quantity |
| Remaining kg | Authoritative available quantity |
| Intake Date | Original stock receipt date |
| Ownership | Approved stock ownership |
| Cost Basis | Approved or unresolved |
| Action | View, Resell or Dispose |

### Lot Status Presentation

Use existing supported domain states.

Possible derived presentation states:

- Available.
- Partially Resold.
- Partially Disposed.
- Exhausted.
- Restricted.
- Cost Basis Unresolved.

Do not introduce unnecessary durable status fields
if the authoritative state can be derived safely.

---

## 22. Returned-Stock Quantity Calculation

For an ordinary return lot:

    Available Quantity =
        Physically Received Quantity
        - Valid Resold Quantity
        - Valid Disposed Quantity

Use the actual approved stock movement history.

Account for any existing approved stock adjustments
and reservations where applicable.

### Example

    Received: 10 kg

    Resold: 6 kg

    Disposed: 2 kg

Expected:

    Available: 2 kg

### Requirements

- Preserve supported decimal precision.
- Prevent negative remaining quantities.
- Prevent duplicate stock movements.
- Validate current availability during commit.
- Preserve stock movement history.
- Keep original intake quantity unchanged.

Creating or editing a resale draft
must not be treated as a completed stock sale.

---

## 23. Returned-Lot Ownership

Only stock with the appropriate approved ownership
may enter the resale workflow.

### Requirements

- Identify whether the stall owns the returned stock.
- Preserve original return and farmer relationships.
- Verify any unresolved farmer financial dependencies.
- Block unsupported ownership states.
- Do not assume every farmer-side return
  creates stall-owned inventory.

The approved design states that resale proceeds
from stall-owned returned vegetables
belong to the stall.

Do not assign resale proceeds
to the original farmer.

Do not change original farmer payouts.

Do not invent a new stock transfer policy.

---

## 24. Returned-Stock Resale — U29

Allow Billing Staff to sell eligible returned vegetables
to a new buyer.

### User Flow

    Dashboard → Returns / Select Returned Lot
              → Prepare and Finalize Resale Buyer Bill

### Required Workflow

1. Select an eligible returned lot.
2. Inspect the current available quantity.
3. Open Layout B in resale mode.
4. Preserve the selected return lot.
5. Select the new buyer.
6. Enter the resale quantity.
7. Enter the resale price.
8. Review authoritative financial and stock effects.
9. Confirm finalization.

These inputs must remain within
the existing popup architecture.

Do not create another primary popup.

---

## 25. Layout B — Resale Buyer Bill Mode

Reuse the existing Buyer Bill interface
introduced during Phases 43E–43F.

Introduce an explicit resale context.

### Grey Box Layout

    +----------------------------------------------------------------+
    | BUYER BILL — RETURNED-STOCK RESALE                            |
    +----------------------------------------------------------------+
    | Bill Number: [ Draft - Assigned on Finalization ]              |
    | Buyer:       [ NI - New Buyer ]                               |
    | Date:        [ Current Working Date ]                         |
    +----------------------------------------------------------------+
    | Sale Type:        RETURNED-STOCK RESALE [Locked]               |
    | Source Lot:       L-001 [Locked]                               |
    | Original Sale:    T-444444 [Locked]                            |
    | Original Return:  R-001 [Locked]                              |
    | Vegetable:        Carrot [Locked]                              |
    | Available Stock:  10 kg                                       |
    +----------------------------------------------------------------+
    | Resale Quantity:  [ 6 kg ]                                    |
    | Resale Price:     [ Rs.150/kg ]                               |
    +----------------------------------------------------------------+
    | Resale Value:     Rs.900                                      |
    | Remaining Stock:  4 kg                                        |
    | Ownership:        Stall                                       |
    | New Farmer Entitlement: None                                  |
    +----------------------------------------------------------------+
    | Cost Basis:       Not Yet Determined                          |
    | Profit / Loss:    Not Yet Determined                          |
    +----------------------------------------------------------------+
    | Back | Save Draft | Review | Finish | Finish + Print           |
    +----------------------------------------------------------------+

This is a structural example.

The actual resale interface must follow
the existing approved Layout B design.

### Required Differences From Normal Sale

- Explicit resale sale type.
- Locked source lot reference.
- Locked original vegetable identity.
- Current available quantity.
- New buyer selection.
- New resale price.
- No new farmer assignment.
- No duplicate farmer entitlement.
- Approved resale-specific accounting.
- Stock decrement on successful finalization only.

---

## 26. Resale Draft Behaviour

Reuse existing Phase 43E draft contracts
where safely compatible.

### Draft Creation

A resale draft must preserve:

- Draft ID.
- Resale sale type.
- Source return lot ID.
- Original return reference.
- Vegetable identity.
- Selected new buyer.
- Requested resale quantity.
- Resale price.
- Applicable approved financial configuration.

### Draft Safety

Creating, editing, reopening or discarding
a resale draft must not:

- Create an official T bill.
- Create a buyer receivable.
- Create a farmer entitlement.
- Decrement available stock.
- Create resale revenue.
- Recognize stock cost.
- Create a financial payment.

If the existing system supports a nonfinancial
stock reservation mechanism, use it only
under an approved stock policy.

Do not introduce an unapproved reservation policy.

### Feature Flag OFF

A persisted resale draft must not be misinterpreted
as an ordinary farmer sale by a legacy client.

Use explicit compatible contract boundaries.

Reject unsupported resale draft operations
from incompatible legacy clients.

---

## 27. Resale Financial Calculation

### Master Roadmap Example

    Available Return Lot: 10 kg

    Resale Quantity: 6 kg

    Resale Price: Rs.150/kg

Calculation:

    Resale Produce Value = 6 × 150

                         = Rs.900

Expected:

    New Resale Buyer Bill: Rs.900

    Remaining Return Stock: 4 kg

    New Farmer Entitlement: Rs.0

This fixture assumes no additional approved charges.

### Requirements

- Use the new operator-entered resale price.
- Preserve the original historical sale price separately.
- Use the approved vegetable billing-weight basis.
- Apply approved financial precision.
- Validate any applicable resale packaging charges.
- Preserve stall ownership of resale proceeds.

Do not automatically apply the normal
farmer commission calculation to a resale.

The commission and packaging treatment for resale
must follow the approved accounting policy.

Do not charge historical package rent a second time.

---

## 28. Prevent Duplicate Farmer Entitlements

Normal Buyer Bill finalization may automatically
create farmer source entitlements.

Returned-stock resale must not use that path
without explicit domain protection.

### Incorrect Implementation

    Returned Lot: 10 kg

    Resale: 6 kg

    New Sale Value: Rs.900

    Fake Farmer: RETURN

    New Farmer Entitlement: Rs.900

This is prohibited.

### Correct Implementation

    Sale Type: Returned-Stock Resale

    Stock Owner: Stall

    Resale Value: Rs.900

    New Farmer Entitlement: None

    Existing Farmer Entitlements: Unchanged

### Requirements

If standard buyer billing requires a farmer ID:

- Inspect the existing domain model.
- Add a minimal explicit resale sale type
  or compatible approved resale contract.
- Ensure farmer entitlement creation
  is excluded for this sale type.
- Preserve normal sale behaviour.
- Update applicable financial readers.
- Verify old-client compatibility.

Do not create a fake farmer.

Do not use an arbitrary existing farmer.

Do not remove farmer validation
from ordinary buyer sales.

Do not create a zero-value dummy farmer entitlement.

---

## 29. Resale Finalization Preconditions

Before finalizing an approved resale bill, verify:

- Resale draft exists.
- Resale sale type is valid.
- Active stall matches the source lot.
- Source return exists.
- Stock lot exists.
- Stall ownership is approved.
- Selected buyer is valid.
- Requested quantity is positive.
- Requested quantity is currently available.
- Resale price is valid.
- Approved financial calculation is available.
- Required stock accounting is approved.
- Applicable cost policy is approved where required.
- Staff has the necessary capabilities.
- Local service readiness permits posting.
- Current draft version is valid.
- No unresolved finalization operation exists.

Do not enable finalization merely because
the resale draft preview is correct.

---

## 30. Atomic Resale Finalization

Reuse the existing buyer finalization architecture
with explicit resale-specific domain protection.

### Required Logical Effects

For an approved resale finalization:

1. Validate staff, device and stall.
2. Validate required capabilities.
3. Validate applicable decision gates.
4. Validate the current resale draft.
5. Validate the source return lot.
6. Validate stock ownership.
7. Recalculate current available stock.
8. Validate requested resale quantity.
9. Validate the authoritative financial preview.
10. Allocate the next valid official T number.
11. Create the finalized resale Buyer Bill.
12. Create the applicable buyer receivable.
13. Create the source-linked resale stock movement.
14. Decrement the available lot quantity.
15. Preserve the original return relationships.
16. Record approved cost allocation.
17. Record approved resale financial effects.
18. Preserve required historical snapshots.
19. Transition the draft to finalized state.
20. Persist audit information.
21. Persist required outbox events.
22. Persist the operation result.
23. Commit the transaction.

These are conceptual logical responsibilities.

Reuse the actual existing architecture.

### Critical Invariant

Buyer Bill finalization and stock decrement
must share the same appropriate atomic boundary.

Do not finalize a resale bill
while leaving the sold quantity available.

Do not decrement stock
if the resale bill fails to finalize.

Do not create a farmer entitlement.

---

## 31. Official Resale Buyer Bill Number

Use the existing official T bill sequence.

### Example

Original Buyer Sale:

    T-444444

Physical Return:

    Existing Return Reference

Resale Buyer Bill:

    Next Valid T Number

### Requirements

- Allocate the official number at successful finalization.
- Preserve the current sequence.
- Preserve all historical T numbers.
- Preserve original source relationships.
- Prevent duplicate official numbers.
- Preserve document-number recovery safeguards.

Do not reset the T counter.

Do not reuse the original buyer bill number
for a distinct resale.

Do not allocate an F number for resale.

---

## 32. Resale Settlement Integration

Reuse Phase 43H authorized buyer settlement services.

A resale Buyer Bill may be:

- Unpaid.
- Partially settled.
- Fully settled.

### Example

    Resale Buyer Bill: Rs.900

    Received Today: Rs.400

Expected:

    Settled Amount: Rs.400

    Remaining Outstanding: Rs.500

### Requirements

- Preserve original resale T number.
- Preserve the stock lot relationship.
- Preserve the resale financial classification.
- Use the existing receipt and allocation contract.
- Support eligible buyer credit application.
- Preserve actual cash and bank movements.

Do not treat the Rs.900 sale value
as Rs.900 cash received unless actual payment exists.

Do not automatically pay any farmer
when a resale buyer settles the bill.

If resale finalization succeeds but receipt fails:

- Preserve the committed resale.
- Preserve the stock decrement.
- Preserve the original T number.
- Retry only the unresolved receipt.

Do not finalize the resale again.

---

## 33. Resale Printing

Reuse the existing approved Buyer Bill
financial document and printing services.

The resale document must preserve:

- Official resale T number.
- New buyer identity.
- Vegetable information.
- Resale quantity.
- Resale price.
- Official financial total.
- Applicable payment information.
- Relevant resale classification.

Display original return-lot information
according to the approved document template.

Printer failure must not reverse
a committed resale.

Print retry must not:

- Create another resale bill.
- Decrement stock again.
- Create another buyer receivable.
- Create a farmer entitlement.

Preserve Phase 43I reprint rules.

---

## 34. Returned-Stock Disposal — U30

Allow authorized disposal of vegetables
that are damaged, spoiled or otherwise unsuitable
for resale.

### User Flow

    Dashboard → Returns / Select Returned Lot
              → Enter Disposal Quantity and Reason → Confirm

### Required Information

- Return lot ID.
- Original return reference.
- Vegetable.
- Available quantity.
- Disposal quantity.
- Disposal reason.
- Disposal date.
- Approved cost or loss treatment.
- Remaining stock.
- Staff operator.

### Grey Box Layout

    +-----------------------------------------------------------+
    | DISPOSE RETURNED STOCK                                   |
    +-----------------------------------------------------------+
    | Source Lot: L-001                                        |
    | Vegetable: Carrot                                        |
    | Original Sale: T-444444                                   |
    | Received Quantity: 10 kg                                 |
    | Resold Quantity: 6 kg                                    |
    | Available Quantity: 4 kg                                 |
    +-----------------------------------------------------------+
    | Disposal Quantity: [ 2 kg ]                              |
    | Reason: [ Damaged / unsuitable for resale ]              |
    +-----------------------------------------------------------+
    | Remaining Stock After Disposal: 2 kg                     |
    | Approved Disposal Cost: [ Authoritative / Undetermined ]|
    +-----------------------------------------------------------+
    | Back | Preview Impact | Confirm Disposal                 |
    +-----------------------------------------------------------+

Use the existing Layout R popup.

Require the actual disposal reason.

Do not fabricate a physical disposal event.

---

## 35. Partial Stock Disposal

### Master Roadmap Example

    Original Received Stock: 10 kg

    Previously Resold: 6 kg

    Available Stock: 4 kg

    Disposal Quantity: 2 kg

Expected:

    Total Disposed: 2 kg

    Remaining Stock: 2 kg

### Requirements

- Create one authorized disposal movement.
- Preserve the original return lot.
- Preserve the original intake quantity.
- Record disposal quantity.
- Record disposal reason.
- Apply only approved cost or loss treatment.
- Preserve financial and stock audit information.

Do not create a buyer sale.

Do not create a buyer receipt.

Do not create a farmer entitlement.

Do not fabricate resale revenue.

---

## 36. Full Stock Disposal

### Example

    Available Stock: 4 kg

    Disposal Quantity: 4 kg

Expected:

    Remaining Available Stock: 0 kg

### Requirements

- Mark the lot as exhausted
  according to the existing domain representation.
- Preserve the original lot.
- Preserve original intake history.
- Preserve previous resale movements.
- Preserve previous disposal movements.
- Prevent further resale.
- Prevent further disposal.

Do not delete the original returned lot.

---

## 37. Disposal Validation

Reject:

- Missing return lot.
- Invalid return lot.
- Wrong-stall lot.
- Unapproved stock ownership.
- Negative disposal quantity.
- Unsupported zero quantity.
- Disposal above available stock.
- Missing disposal reason.
- Stale stock preview.
- Missing required capability.
- Unresolved disposal accounting.
- Service readiness restriction.

### Master Roadmap Example

    Remaining Available Stock: 2 kg

    Requested Disposal: 3 kg

Expected:

    Disposal rejected.

Remaining stock stays at 2 kg.

No financial loss is posted.

No new stock movement is created.

---

## 38. Atomic Disposal Posting

For an approved disposal operation:

1. Validate staff, device and stall.
2. Validate required capability.
3. Validate applicable accounting approval.
4. Retrieve the return lot.
5. Validate current stock ownership.
6. Recalculate available quantity.
7. Validate disposal quantity.
8. Validate disposal reason.
9. Validate the authoritative preview.
10. Create the disposal movement.
11. Decrement available stock.
12. Record the approved cost allocation.
13. Record approved loss effects, if applicable.
14. Preserve original return relationships.
15. Persist audit information.
16. Persist required outbox events.
17. Persist operation result.
18. Commit the transaction.

Do not create a fabricated sale
to represent disposed stock.

Do not record a second expense
if the same loss was already recognized
through the approved return accounting.

---

## 39. Returned-Stock Cost Basis

Decision 06 must establish the approved
returned-stock acquisition cost.

Do not assume cost basis equals:

- Original buyer selling price.
- Original farmer entitlement.
- Original commission.
- Original buyer refund.
- Zero.
- Current market price.

These values may be useful source information.

They are not automatically the approved inventory cost.

### Required Information

Preserve applicable:

- Original return source.
- Original returned quantity.
- Original produce value.
- Original commission reduction.
- Original farmer entitlement portion.
- Existing farmer payout state.
- Original stall-loss adjustment.
- Buyer refund or credit.
- Approved lot cost basis.
- Approved cost policy reference.
- Approved cost allocation method.

### Cost-Basis Status

Display:

    APPROVED

or:

    UNRESOLVED

Use the actual existing domain representation.

Do not display missing cost information
as a confirmed zero amount.

---

## 40. Proportional Lot Cost Allocation

When the cost basis is approved,
allocate cost to the applicable sold or disposed quantity.

### Illustrative Example

    Total Received Quantity: 10 kg

    Approved Total Lot Cost: Rs.1,000

Under an approved proportional quantity method:

    Cost per kg = 1,000 / 10

                = Rs.100/kg

Resold Quantity:

    6 kg

Allocated Sold Stock Cost:

    6 × 100 = Rs.600

Disposed Quantity:

    2 kg

Allocated Disposal Cost:

    2 × 100 = Rs.200

Remaining Quantity:

    2 kg

Remaining Inventory Cost:

    2 × 100 = Rs.200

Reconciliation:

    Sold Cost: Rs.600

    Disposal Cost: Rs.200

    Remaining Inventory Cost: Rs.200

    Total: Rs.1,000

This is an illustrative approved-policy fixture.

Do not adopt this acquisition cost
or allocation method without the required approval.

### Precision Requirements

- Preserve exact approved monetary precision.
- Handle proportional rounding consistently.
- Preserve cumulative allocated cost.
- Prevent allocation above original approved cost.
- Reconcile any approved final-lot rounding residual.

Do not invent a rounding-residual treatment.

---

## 41. Resale Profit and Loss Foundation

Use the approved design formula:

    Resale Profit / Loss =
        Resale Proceeds
        - Approved Cost Basis of Sold Quantity
        - Applicable Expenses

### Master Roadmap Test Fixture

    Resale Proceeds: Rs.900

    Approved Cost of Sold Quantity: Rs.600

    Applicable Expenses: Rs.50

Expected:

    Profit = 900 - 600 - 50

           = Rs.250

The Rs.600 must represent
the approved cost of the sold quantity.

Do not subtract the total lot cost
if only part of the lot has been sold.

### Negative Result Example

    Resale Proceeds: Rs.500

    Approved Sold Cost: Rs.600

    Applicable Expenses: Rs.50

Expected:

    Loss = 500 - 600 - 50

         = -Rs.150

### Requirements

- Preserve approved resale revenue classification.
- Preserve approved cost allocation.
- Preserve expense source references.
- Prevent duplicate expense deduction.
- Prevent duplicate loss recognition.
- Distinguish resale revenue from actual cash received.
- Preserve original return accounting separately.

Use the approved accounting definition
of resale proceeds.

Do not assume unsettled buyer receivables
are cash receipts.

---

## 42. Missing Cost Basis

When the approved cost basis is unavailable:

Display:

    Cost Basis: Not Yet Determined

    Profit / Loss: Not Yet Determined

Do not display:

    Profit: Rs.900

merely because the resale value is Rs.900.

Do not display:

    Cost: Rs.0

unless zero is the approved authoritative cost.

### Commit Gate

If resale or disposal requires the unresolved cost policy:

- Disable financial confirmation.
- Return the appropriate structured blocked error.
- Preserve draft or proposed stock information.
- Record the exact missing decision.
- Keep positive financial posting tests BLOCKED.

Independent stock lookup, UI and preview development
may continue.

Do not invent interim accounting to unblock posting.

---

## 43. Expense Integration Boundary

Daily expense entry belongs to Phase 43L.

Phase 43K must preserve the source relationships
required to associate approved expenses
with returned-stock operations.

Examples may include approved:

- Transportation expense.
- Handling expense.
- Disposal expense.
- Other authorized resale-related expense.

These are illustrative categories.

Do not create expense categories
without the approved Decision 07 policy.

### Requirements

- Use existing authorized expense records if available.
- Preserve expense references.
- Preserve approved expense allocation.
- Do not post a duplicate expense
  merely to display resale profitability.

Use isolated approved test fixtures
to verify the profit/loss calculation.

Do not implement a new expense posting interface.

---

## 44. Prevent Duplicate Original Return Effects

A deferred refund, resale or disposal
must not repeat the original physical return effects.

### Original Return May Already Include

- Buyer debt reduction.
- Buyer credit creation.
- Immediate refund.
- Farmer entitlement reduction.
- Original commission reduction.
- Stall-loss treatment.
- Returned-stock intake.

Phase 43K operations must reference
these existing effects without reposting them.

### Prohibited Behaviour

Do not:

- Reduce the original buyer debt again.
- Create another physical return.
- Reduce the original farmer entitlement again.
- Reverse the original commission again.
- Create another stock intake.
- Repeat an original immediate refund.
- Duplicate previously recognized stall loss.

Preserve source-linked financial history.

---

## 45. Financial and Stock History

Integrate new Phase 43K records
with the existing Phase 43I History architecture.

### Conceptual Relationship

    Original Buyer Sale
              |
              v
    Original Physical Return
              |
              +-- Return Credit
              |       |
              |       +-- Deferred Refund
              |       |
              |       +-- Credit Application
              |
              +-- Returned Stock Lot
                      |
                      +-- Resale Buyer Bill
                      |
                      +-- Disposal Movement

### History Requirements

Display applicable:

- Original T number.
- Original source sale-line ID.
- Original return reference.
- Credit reference.
- Deferred refund reference.
- Credit application reference.
- Return lot reference.
- Resale T number.
- Disposal reference.
- Quantities.
- Financial amounts.
- Staff operator.
- Working date.
- Timestamp.
- Reason.
- Current status.

Use stable identifiers.

Do not collapse unrelated transactions
into one indistinguishable history record.

---

## 46. Correction and Reversal Compatibility

Phase 43I operations must remain safe
when Phase 43K dependencies exist.

### Examples

- Attempt to reverse a return credit
  after a deferred refund has been paid.
- Attempt to cancel a resale bill
  after the corresponding stock has been sold.
- Attempt to correct an original return
  after stock has been resold or disposed.
- Attempt to reverse a credit application
  after the original credit has been partially refunded.

### Required Behaviour

- Identify dependent financial and stock records.
- Preview the affected relationships.
- Use existing approved reversal mechanisms
  only when their complete effects are supported.
- Block unsupported dependency resolutions.
- Preserve original records.

Do not automatically restore stock
merely because a resale payment was reversed.

A payment reversal is not a physical return.

Do not automatically restore disposed vegetables.

If resale cancellation requires stock restoration,
the physical and financial restoration contract
must be explicitly approved and supported.

Do not invent a new reversal engine.

---

## 47. Resold Vegetables Returned Again

A resale Buyer Bill may later become
the source of another physical return.

This scenario requires explicit source lineage
and stock accounting support.

### Requirements

- Inspect the original resale source relationship.
- Prevent duplicate original lot quantities.
- Prevent duplicate farmer entitlement adjustments.
- Preserve the original farmer payout.
- Preserve the original return lineage.
- Use approved resale-return accounting.

If the current Phase 43J return service assumes
every buyer sale has a farmer entitlement:

- Detect the resale sale type.
- Block unsupported resale-return posting.
- Record the compatibility dependency.

Do not pass resale returns through normal
farmer entitlement adjustment logic.

Do not create a second lot from the same physical receipt.

Support this scenario only through
an approved source-linked domain contract.

---

## 48. Dashboard Integration

Refresh relevant Dashboard cards
after successful local financial commits.

### Deferred Refund

- Available buyer credit decreases.
- Original buyer bill remains historical.
- Actual refund activity remains identifiable.
- Existing bill obligations remain unchanged
  unless an approved related adjustment exists.

### Resale

- New resale Buyer Bill appears.
- Original T number remains preserved.
- Resale has its own official T number.
- Buyer settlement status uses authoritative values.
- No new farmer obligation appears.

### Disposal

- Available returned stock decreases.
- Disposal history becomes available.
- Approved loss effect remains identifiable.
- No buyer bill or farmer bill is created.

Do not add a new main Dashboard architecture.

Use existing authorized projections.

---

## 49. Account Statement Compatibility

Reuse existing Phase 28 statements.

### Buyer Statement

Represent applicable:

- Original buyer sale.
- Original return.
- Return-generated credit.
- Deferred refund.
- Credit application.
- New resale Buyer Bill.
- Resale payment allocation.

### Farmer Statement

Phase 43K must not create
a new farmer financial obligation
for an ordinary stall-owned resale.

Verify:

- Original farmer entitlement remains preserved.
- Original farmer payout remains preserved.
- Existing return adjustment remains preserved.
- No duplicate farmer transaction appears.

### Financial Movement Rules

- Deferred refund represents approved money outflow.
- Credit application represents internal allocation.
- Resale finalization creates an approved buyer obligation.
- Resale payment represents actual money received.
- Disposal does not create revenue.

Use the authoritative financial service.

---

## 50. Existing Report Compatibility

Verify existing financial readers can safely represent:

- Deferred refunds.
- Remaining buyer credits.
- Resale Buyer Bills.
- Returned-stock quantities.
- Disposal movements.
- Approved resale revenue.
- Approved inventory cost allocations.
- Approved loss effects.

Prepare data contracts for Phase 43L.

### Requirements

- Distinguish ordinary vegetable sales from resale.
- Distinguish resale revenue from commission income.
- Preserve original return adjustments.
- Prevent duplicate sales or cost recognition.
- Prevent duplicate loss recognition.
- Preserve approved accounting classifications.

Do not automatically include returned-stock resale
in ordinary wholesale market price statistics.

Use only an approved price-history policy.

Do not invent a full new report interface.

---

## 51. Authoritative Operation Previews

Every new financial or stock operation
must have an authoritative preview.

### Deferred Refund Preview

- Original credit.
- Available credit.
- Requested refund.
- Refund method.
- Actual approved money movement.
- Resulting available credit.
- Applicable restrictions.

### Resale Preview

- Source return lot.
- Current available quantity.
- Proposed resale quantity.
- New buyer.
- Resale price.
- Approved buyer bill total.
- Resulting stock quantity.
- Approved cost allocation.
- Profit/loss status.
- Farmer entitlement effect: None.
- Applicable restrictions.

### Disposal Preview

- Source return lot.
- Current available quantity.
- Proposed disposal quantity.
- Disposal reason.
- Resulting available stock.
- Approved disposal cost or loss.
- Applicable restrictions.

### Preview Safety

Previews must not:

- Create financial transactions.
- Consume buyer credit.
- Decrement stock.
- Create buyer receivables.
- Create farmer entitlements.
- Allocate official document numbers.
- Recognize profit or loss.

---

## 52. Explicit Confirmation

Every durable operation requires
explicit operator confirmation.

### Refund Confirmation Example

    Refund Rs.400 to Buyer KA.

    Original Credit: Rs.1,000

    Remaining Credit: Rs.600

### Resale Confirmation Example

    Sell 6 kg of Carrot from Return Lot L-001.

    New Buyer: NI

    Resale Value: Rs.900

    Remaining Stock: 4 kg

    New Farmer Entitlement: None

### Disposal Confirmation Example

    Dispose 2 kg from Return Lot L-001.

    Reason: Damaged vegetables.

    Remaining Stock: 2 kg.

Confirmation must display actual financial
and physical consequences.

Do not automatically submit an operation
when the operator enters an amount or quantity.

Do not bypass unresolved decision gates.

---

## 53. Idempotency

Reuse existing operation-ID mechanisms.

### Deferred Refund

Repeated requests for the same logical refund
must resolve the original result.

Do not refund the same money twice.

### Resale

Repeated finalization requests
must resolve the original resale Buyer Bill.

Do not create another T bill.

Do not decrement stock twice.

### Disposal

Repeated requests for the same logical disposal
must resolve the original disposal result.

Do not decrement stock twice.

### General Requirements

- Durable operation identity.
- Original source references.
- Request input validation.
- Original committed result resolution.
- Rejection of operation-ID reuse with different inputs.
- Protection across network retries.
- Protection across service restart.
- Protection across duplicate keyboard submission.

Do not rely exclusively on disabled buttons.

---

## 54. Concurrent Stock Operations

Multiple terminals may attempt to consume
the same returned stock.

### Example — Concurrent Resale

    Available Stock: 4 kg

    Terminal A Resale: 3 kg

    Terminal B Resale: 3 kg

Terminal A commits first.

Expected:

    Remaining Stock: 1 kg

Terminal B's incompatible request must be rejected.

### Example — Resale Versus Disposal

    Available Stock: 4 kg

    Terminal A Resale: 3 kg

    Terminal B Disposal: 2 kg

If Terminal A commits first:

    Remaining Stock: 1 kg

Terminal B must receive a stale-stock conflict.

### Requirements

- Recalculate available stock inside the transaction.
- Validate the current requested quantity.
- Reject incompatible requests.
- Preserve operator input.
- Refresh authoritative stock.
- Require fresh confirmation.

Do not silently reduce the requested quantity.

---

## 55. Concurrent Credit Operations

Refund and credit application
must share the authoritative available-credit protection.

### Example

    Available Credit: Rs.1,000

    Terminal A Refund: Rs.700

    Terminal B Credit Application: Rs.600

If Terminal A commits first:

    Remaining Credit: Rs.300

Expected:

- Terminal B's incompatible application is rejected.
- Available credit never becomes negative.
- No duplicate financial settlement occurs.

Test:

- Refund versus refund.
- Refund versus credit application.
- Credit application versus refund reversal.
- Multiple operations against the same credit source.

Use durable transactional validation.

---

## 56. Unknown Operation Outcomes

A connection timeout does not prove failure.

For unknown refund, resale or disposal outcomes:

- Preserve the original operation ID.
- Preserve the source credit or lot.
- Preserve the requested amount or quantity.
- Resolve the authoritative operation result.
- Retrieve the original committed record when available.
- Prevent another independent submission.

If a resale committed but printing failed:

    Retry printing only.

If a refund committed but synchronization failed:

    Retry synchronization only.

If a disposal committed but Dashboard refresh failed:

    Refresh the existing committed result.

Do not repeat financial or stock mutations
to recover secondary operation failures.

---

## 57. Atomic Rollback

Verify that failed atomic operations
leave no partial effects.

### Deferred Refund Failure

No:

- Partial refund.
- Incorrect credit consumption.
- Incorrect cash movement.
- Uncommitted financial event.

### Resale Finalization Failure

No:

- Partial resale Buyer Bill.
- Orphan buyer receivable.
- Incorrect stock decrement.
- Incorrect cost allocation.
- Duplicate farmer entitlement.
- Uncommitted financial event.

### Disposal Failure

No:

- Partial disposal movement.
- Incorrect stock decrement.
- Incorrect loss record.
- Uncommitted stock event.

Use existing transaction and failure-injection mechanisms.

Do not reset existing document counters
to hide a failed operation.

---

## 58. Keyboard and Popup Behaviour

Preserve the existing Phase 43B workspace contract.

### Required Behaviour

- Dashboard remains visible.
- Only one primary popup is active.
- Resale opens Layout B within the existing workspace.
- Refund uses relevant Layout A components.
- Disposal remains within Layout R.
- Esc closes the deepest active layer.
- Tab and Shift+Tab preserve accessible focus.
- Enter navigates fields or confirms focused actions.
- Repeated Enter does not duplicate submission.

Do not introduce a new global function-key shortcut.

Do not redefine existing Cashier Ctrl shortcuts.

### F10 Resale Draft Behaviour

Where supported:

- F10 safely saves the resale draft.
- F10 closes the draft without financial posting.
- Reopening preserves the original source lot.
- Current available stock is refreshed.

F10 must not finalize a resale automatically.

---

## 59. Maximum Three-Stage User Flows

### U28 — Deferred Refund

    Step 01:
    Dashboard → Returns / Available Credit

    Step 02:
    Select Credit, Amount and Refund Method

    Step 03:
    Confirm Refund

### U29 — Returned-Stock Resale

    Step 01:
    Dashboard → Returns / Select Lot

    Step 02:
    Layout B → New Buyer, Quantity and Price

    Step 03:
    Review and Finalize Resale

### U30 — Returned-Stock Disposal

    Step 01:
    Dashboard → Returns / Select Lot

    Step 02:
    Enter Disposal Quantity and Reason

    Step 03:
    Confirm Disposal

### Related Credit Application

    Buyer Bill → Select Available Return Credit → Confirm

Multiple field inputs within one popup
do not count as additional navigation stages.

Do not bypass financial validation,
authorization or accounting gates for speed.

---

## 60. Offline and Multi-Terminal Behaviour

Preserve the existing offline-first architecture.

### Internet Unavailable

When the authoritative local host is available
and existing authorization permits:

- Return-credit lookup remains available.
- Returned-stock lookup remains available.
- Authoritative previews remain available.
- Approved refunds may commit locally.
- Approved resale may finalize locally.
- Approved disposal may commit locally.
- Local printing remains available.
- Synchronization remains pending.

Do not bypass existing online authorization restrictions.

### LAN Host Unavailable

- Disable durable financial and stock mutations.
- Preserve entered information.
- Display the actual connectivity error.
- Do not consume credit independently.
- Do not decrement stock independently.
- Do not allocate independent T numbers.

### Reconnection

- Revalidate staff session.
- Revalidate device authorization.
- Refresh service readiness.
- Resolve pending operation outcomes.
- Refresh available credit.
- Refresh available stock.
- Require fresh confirmation when values change.

---

## 61. Recovery and Maintenance Restrictions

Preserve existing service readiness restrictions,
including the actual recovery maintenance contract.

Block affected writes when:

- Financial database writes are unsafe.
- Recovery maintenance is active.
- Staff authorization is invalid.
- Device authorization is invalid.
- Document-number continuation is unsafe.
- Stock consistency cannot be established.
- Credit consistency cannot be established.
- Existing readiness rules prohibit the operation.

Do not bypass existing recovery safeguards.

Do not restore a stale production database
over newly posted financial or stock transactions.

---

## 62. Database and Migration Safety

Inspect the actual Phase 43J migration
before introducing further storage changes.

Potential compatibility requirements:

- Deferred refund references.
- Credit refund consumption relationships.
- Resale sale type.
- Resale draft source lot.
- Returned-stock movement records.
- Disposal records.
- Approved cost-basis references.
- Cost allocation records.
- Operation identity.
- Financial audit metadata.

These are conceptual responsibilities.

Do not automatically create a separate table
for every listed requirement.

### Migration Rules

- Use the next available migration version.
- Prefer additive changes.
- Preserve existing original sales.
- Preserve existing farmer bills.
- Preserve existing credits.
- Preserve existing advances.
- Preserve existing financial allocations.
- Preserve existing return records.
- Preserve existing lot records.
- Preserve existing audit history.
- Preserve document counters.
- Preserve pending outbox events.
- Preserve existing foreign-key relationships.

Do not assign fabricated stock values
or approved costs to historical records.

Do not introduce destructive migrations.

Where accounting remains unresolved,
keep schema contracts minimal and extensible.

---

## 63. Local Service and IPC Contracts

Reuse the existing Phase 43J return architecture.

Extend the existing polivoReturns bridge
if it has been implemented and is appropriate.

Do not expose direct renderer access to SQLite.

### Conceptual Operations

| Operation | Responsibility |
|---|---|
| List return credits | Retrieve authorized credit sources |
| Read available credit | Retrieve current available balance |
| Preview refund | Validate proposed refund |
| Commit refund | Execute approved refund |
| List returned lots | Retrieve authorized stock |
| Read return lot | Retrieve authoritative lot information |
| Create resale draft | Preserve source-linked draft |
| Preview resale | Validate quantity and financial impact |
| Finalize resale | Execute approved sale and stock mutation |
| Preview disposal | Validate proposed disposal |
| Commit disposal | Execute approved stock movement |
| Resolve operation | Retrieve authoritative committed result |
| Read operation history | Retrieve linked financial and stock records |
| Print document | Use existing authorized print service |

Use actual repository naming conventions.

### Conceptual Deferred Refund Request

    {
      creditId,
      refundAmount,
      refundMethod,
      reason,
      expectedCreditReference,
      approvedPreviewReference,
      operationId
    }

### Conceptual Resale Context

    {
      saleType,
      sourceReturnLotId,
      sourceReturnId,
      buyerId,
      vegetableId,
      resaleQuantity,
      resalePrice,
      expectedStockReference
    }

### Conceptual Disposal Request

    {
      returnLotId,
      disposalQuantity,
      reason,
      expectedStockReference,
      approvedPreviewReference,
      operationId
    }

These are illustrative contracts.

Do not force incompatible request shapes
onto existing services.

### Commit Gate

If the required policy is unresolved,
the authoritative commit handler must reject the request.

Return a structured error identifying
the actual operation and blocking dependency.

Do not rely only on disabled renderer controls.

---

## 64. Synchronization Compatibility

Reuse the existing local outbox
and cloud ingestion pipeline.

Preserve applicable:

- Original source sale ID.
- Return ID.
- Credit ID.
- Deferred refund ID.
- Credit consumption relationships.
- Return lot ID.
- Resale draft and bill relationships.
- Resale T number.
- Stock movement references.
- Disposal references.
- Approved cost references.
- Audit information.
- Event ordering.
- Tenant isolation.
- Idempotent ingestion.

### Requirements

- Original source events remain resolvable.
- Refund events preserve credit dependencies.
- Resale events preserve source lot dependencies.
- Disposal events preserve source lot dependencies.
- Cloud stock quantities reconcile.
- Cloud credit amounts reconcile.
- Duplicate uploads do not duplicate effects.

Do not send unsupported event schemas
to production before compatible ingestion is ready.

Do not invent financial posting events
for blocked or preview-only operations.

---

## 65. Backup and Recovery Compatibility

Verify existing backups preserve:

- Original physical returns.
- Buyer return credits.
- Deferred refunds.
- Credit applications.
- Returned lots.
- Resale drafts.
- Finalized resale bills.
- Returned-stock movements.
- Disposal records.
- Approved cost information.
- Operation identities.
- Audit records.
- Document counters.
- Pending outbox events.

### Restore Verification

After an isolated backup restore:

- Original source relationships remain valid.
- Available credit remains correct.
- Previous refunds remain identifiable.
- Previous credit applications remain identifiable.
- Received stock remains correct.
- Resold stock remains correct.
- Disposed stock remains correct.
- Remaining stock remains correct.
- Resale T numbers remain unchanged.
- Duplicate posting protection remains effective
  within the approved recovery contract.

Do not perform destructive recovery testing
against production data.

---

## 66. Cashier and Legacy Compatibility

Preserve existing Cashier functionality.

Verify:

- Cashier Dashboard.
- Cashier navigation.
- Cashier keyboard shortcuts.
- Cashier permissions.
- Existing ordinary buyer sale workflows.
- Existing farmer entitlement generation.
- Existing receipt workflows.
- Existing payout workflows.
- Existing cheque workflows.
- Existing financial history.
- Existing financial reports.
- Existing printing.

### Shared Service Protection

Normal buyer sale finalization
must continue creating the correct farmer entitlement.

The resale-specific exception must not affect
ordinary sale transactions.

Do not disable farmer validation globally.

Do not create separate incompatible financial ledgers.

### Feature Flag OFF

When the Billing Staff workspace is disabled:

- Existing authorized screens remain available.
- Existing posted financial records remain intact.
- Existing returned-stock records remain intact.
- Incompatible legacy writes remain safely rejected.
- Cashier behaviour remains unchanged.

---

## 67. Common UI States

| State | Expected Behaviour |
|---|---|
| Loading Credits | Disable refund confirmation |
| No Available Credit | Explain no refundable amount |
| Refund Preview Ready | Display authoritative financial impact |
| Refund Blocked | Display applicable decision restriction |
| Loading Lots | Disable premature stock operations |
| No Returned Stock | Display appropriate empty state |
| Lot Available | Display authoritative available quantity |
| Resale Draft | Display source-linked non-posting draft |
| Stock Exhausted | Disable further stock consumption |
| Invalid Quantity | Explain validation failure |
| Disposal Reason Required | Prevent incomplete disposal |
| Cost Basis Unresolved | Display profit/loss as undetermined |
| Commit Blocked | Identify unresolved dependency |
| Stale Credit | Refresh and require new confirmation |
| Stale Stock | Refresh and require new confirmation |
| Posting | Prevent duplicate submission |
| Committed | Display actual authoritative result |
| Print Failed | Retry printing only |
| Forbidden | Explain missing capability |
| Host Unavailable | Disable unsafe writes |
| Maintenance | Display readiness restriction |
| Unknown Outcome | Resolve original operation |
| Sync Pending | Preserve committed local result |

Do not display unavailable amounts
as confirmed zero values.

Do not display preview-only functionality
as a successful committed transaction.

---

## 68. Audit Requirements

For every applicable Phase 43K operation,
preserve:

- Stall ID.
- Staff identity.
- Device identity.
- Operation type.
- Financial operation ID.
- Original buyer bill ID.
- Original T number.
- Original sale-line ID.
- Original return ID.
- Credit ID.
- Refund reference.
- Credit amount before operation.
- Credit amount consumed.
- Credit amount after operation.
- Return lot ID.
- Stock quantity before operation.
- Resale quantity.
- Disposal quantity.
- Stock quantity after operation.
- Resale Buyer Bill ID.
- Resale T number.
- New buyer identity.
- Resale price.
- Approved financial amount.
- Approved cost basis.
- Approved cost allocation.
- Expense references.
- Loss reason.
- Disposal reason.
- Working date.
- Transaction timestamp.

Use existing audit conventions.

Display timestamps using the approved format:

    YYYY-MM-DD HH:mm:ss

Do not fabricate physical cash,
stock ownership, stock disposal or loss information.

---

## 69. Financial and Stock Safety Invariants

Phase 43K must guarantee:

1. Deferred refunds reference valid available credit.
2. Refund amount cannot exceed available credit.
3. Applied credit cannot be refunded again.
4. Refunded credit cannot be applied again.
5. Credit balances cannot become negative.
6. Original return quantities remain unchanged.
7. Original return financial adjustments are not repeated.
8. Returned lots preserve original source references.
9. Available stock reflects actual valid movements.
10. Resale cannot exceed available stock.
11. Disposal cannot exceed available stock.
12. Stock balances cannot become negative.
13. Resale draft creation does not decrement stock.
14. Successful resale finalization decrements stock once.
15. Failed resale finalization does not decrement stock.
16. Resale receives a valid new official T number.
17. Resale does not consume an official F number.
18. Resale does not create farmer entitlement.
19. Resale proceeds belong to the stall.
20. Original farmer payouts remain preserved.
21. Disposal does not create sales revenue.
22. Disposal does not create a buyer bill.
23. Original commission reductions are not repeated.
24. Approved costs are allocated only once.
25. Approved expenses are deducted only once.
26. Approved stall losses are not duplicated.
27. Missing cost basis is not represented as zero.
28. Unresolved profit/loss remains undetermined.
29. Duplicate operations do not duplicate financial effects.
30. Duplicate operations do not duplicate stock effects.
31. Concurrent operations cannot overspend credit.
32. Concurrent operations cannot oversell stock.
33. Unknown outcomes resolve safely.
34. Print retry creates no financial transaction.
35. Synchronization retry creates no financial transaction.
36. Unapproved commits are rejected by the local service.
37. Existing Cashier functionality remains protected.
38. Tenant isolation remains effective.

Use these invariants in automated regression tests.

---

## 70. User Flow Mapping

| ID | Functionality | Layout | Phase 43K Status |
|---|---|---|---|
| U28 | Deferred refund | R/A | Implement with approved commit gates |
| U29 | Returned-stock resale | R/B | Implement with approved commit gates |
| U30 | Returned-stock disposal | R | Implement with approved commit gates |
| U10 | Apply remaining return credit | B/A | Regression and integration |
| U06 | Resale Buyer Bill finalization | B | Resale-specific integration |
| U21 | Reprint financial document | H | Preserve existing functionality |
| U31 | Financial history and statements | H | Integrate new records |
| U32 | Financial report viewing | Q | Deferred to 43L |
| U33 | Report export and printing | Q | Deferred to 43L |
| U47 | Daily expenses | Q | Deferred to 43L |

Do not mark U28–U30 as fully accepted
while their required commit gates remain blocked.

---

## 71. Required Development Order

### Step 01 — Inspect Phase 43J

- Inspect actual return domain implementation.
- Inspect existing decision gates.
- Inspect migrations.
- Inspect return-credit contracts.
- Inspect returned-lot contracts.
- Inspect APIs and IPC.
- Record existing blockers.

### Step 02 — Establish Phase 43K Contracts

- Deferred refund contract.
- Credit consumption relationship.
- Resale sale type.
- Source-linked resale draft.
- Stock movement contract.
- Disposal contract.
- Cost-basis status.
- Financial operation resolution.

### Step 03 — Implement Layout R Extensions

- Deferred refund mode.
- Available credit list.
- Returned-lot list.
- Lot details.
- Source navigation.
- Operation-specific blocked states.

### Step 04 — Implement Deferred Refund Foundation

- Available credit lookup.
- Refund amount validation.
- Authoritative preview.
- Refund command.
- Required decision gates.
- Remaining credit integration.

### Step 05 — Implement Returned-Lot Queries

- Received quantity.
- Resold quantity.
- Disposed quantity.
- Remaining quantity.
- Ownership.
- Cost-basis status.

### Step 06 — Implement Resale Draft Mode

- Layout R to Layout B.
- Locked return lot.
- New buyer selection.
- Resale quantity.
- Resale price.
- Non-posting draft persistence.

### Step 07 — Implement Resale Finalization Contract

- Explicit resale sale type.
- Authoritative stock validation.
- Existing T number allocation.
- Existing buyer receivable.
- Atomic stock decrement.
- Farmer entitlement exclusion.
- Applicable financial commit gates.

### Step 08 — Implement Disposal Contract

- Disposal quantity.
- Disposal reason.
- Authoritative stock preview.
- Stock movement command.
- Approved cost and loss treatment.
- Applicable commit gates.

### Step 09 — Implement Cost Accounting Foundation

- Approved cost references.
- Proportional quantity allocation.
- Expense references.
- Profit/loss calculation.
- Unresolved cost status.

Do not activate unapproved accounting.

### Step 10 — Integrate History and Printing

- Deferred refund documents.
- Resale Buyer Bill documents.
- Disposal history.
- Original source relationships.
- Existing printing and reprint services.

### Step 11 — Integrate Dashboard and Statements

- Buyer credit updates.
- Resale buyer obligations.
- Returned-stock quantities.
- Financial history.
- Statement reconciliation.

### Step 12 — Verify Safety

- Authorization.
- Decision gates.
- Idempotency.
- Concurrent credit protection.
- Concurrent stock protection.
- Atomic rollback.
- Unknown outcomes.
- Recovery restrictions.

### Step 13 — Verify Compatibility

- Existing Cashier functionality.
- Existing normal buyer sales.
- Existing farmer entitlements.
- Existing correction/reversal services.
- Existing reports.
- Synchronization.
- Backup and recovery.

### Step 14 — Complete QA

- Execute independent technical tests.
- Execute approved financial posting tests.
- Record blocked tests.
- Update traceability matrix.
- Establish readiness for Phase 43L.

---

## 72. Master Roadmap Test Cases

Preserve master roadmap test IDs K01–K06.

Do not replace or renumber these original cases.

Use additional test IDs for expanded coverage.

### K01 — Deferred Refund and Remaining Credit (U28)

Fixture:

    Original Return Credit: Rs.1,000

    Deferred Refund: Rs.400

    Credit Application to New Bill: Rs.600

Expected:

    Refund Paid: Rs.400

    Credit Applied: Rs.600

    Available Credit: Rs.0

Verify:

- Refund occurs once.
- Credit application occurs once.
- No additional cash receipt is created.
- Original return remains unchanged.

If required decisions remain unresolved,
record positive posting verification as BLOCKED.

### K02 — Returned-Stock Resale (U29)

Fixture:

    Original Return Lot: 10 kg

    Resale Quantity: 6 kg

    Resale Price: Rs.150/kg

Expected:

    New Official T Bill

    Resale Proceeds: Rs.900

    Remaining Stock: 4 kg

    New Farmer Entitlement: None

Verify atomic stock and financial posting.

### K03 — Returned-Stock Disposal (U30)

Continue the approved K02 fixture.

    Available Stock: 4 kg

    Disposal Quantity: 2 kg

Expected:

    Remaining Stock: 2 kg

Attempt another disposal of 3 kg.

Expected:

    Rejected.

Verify source-linked audit and disposal reason.

### K04 — Concurrent Financial and Stock Operations

Test two terminals attempting:

- Resale of the same remaining stock.
- Disposal of the same remaining stock.
- Resale versus disposal.
- Refund of the same available credit.
- Refund versus credit application.

Expected:

- Only compatible operations commit.
- No negative available credit.
- No negative stock.
- No duplicate financial effects.

### K05 — Approved Resale Profit/Loss Calculation

Fixture:

    Resale Proceeds: Rs.900

    Approved Cost of Sold Quantity: Rs.600

    Applicable Expenses: Rs.50

Expected:

    Profit: Rs.250

Verify the cost belongs to the sold quantity.

When cost basis is unavailable:

    Profit / Loss: Not Yet Determined

Block financial posting where that policy is required.

### K06 — Synchronization, Restore and Reconciliation

Prepare an approved linked lifecycle containing:

- Original sale.
- Original return.
- Return credit.
- Deferred refund.
- Credit application.
- Resale.
- Disposal.

Verify local and cloud reconciliation.

Restore an isolated backup.

Expected:

- No missing financial relationships.
- No duplicate events.
- Credit availability remains correct.
- Remaining stock remains correct.
- Original and resale document references remain stable.

If real commit paths remain gated,
verify the independently testable contracts with fixtures
and record full end-to-end acceptance as BLOCKED.

---

## 73. Expanded Phase 43K Test Cases

Use synthetic financial records.

Use a dedicated development or QA stall.

Do not bypass production commit gates for testing.

| ID | Test | Expected Result |
|---|---|---|
| K07 | Credit source lookup | Correct original sale, return and credit references |
| K08 | Partial deferred refund | Available credit decreases by the confirmed amount |
| K09 | Full deferred refund | Available credit becomes zero; history preserved |
| K10 | Refund above available credit | Rejected without financial effects |
| K11 | Refund consumed credit | Rejected |
| K12 | Refund another buyer's credit | Rejected |
| K13 | Duplicate refund request | Original result returned; no second refund |
| K14 | Refund preview only | No financial records or credit consumption |
| K15 | Returned-lot lookup | Exact lot and source references |
| K16 | Stock quantity calculation | Received minus valid sold and disposed quantities |
| K17 | Resale draft creation | No stock decrement or financial posting |
| K18 | Resale draft reopen | Source lot preserved; current availability refreshed |
| K19 | Resale draft discard | No stock or financial effect |
| K20 | Resale above available stock | Rejected |
| K21 | Resale without valid ownership | Rejected |
| K22 | Resale duplicate finalization | One T bill and one stock decrement |
| K23 | Normal sale regression | Ordinary farmer entitlement remains correct |
| K24 | Resale entitlement exclusion | No new farmer entitlement or F number |
| K25 | Resale partial settlement | Same resale T number; correct remaining balance |
| K26 | Resale credit application | No new cash receipt from credit application |
| K27 | Resale receipt failure | Committed resale and stock effects remain intact |
| K28 | Full lot disposal | Remaining stock zero; history preserved |
| K29 | Missing disposal reason | Rejected |
| K30 | Duplicate disposal | One stock movement |
| K31 | Disposal creates no sale | No T bill, revenue or buyer receipt |
| K32 | Missing cost basis | Undetermined profit/loss; required posting blocked |
| K33 | Approved proportional cost | Sold, disposed and remaining costs reconcile |
| K34 | Duplicate loss protection | Original return loss not recognized again |
| K35 | Duplicate expense protection | Expense deducted once |
| K36 | Refund rollback | No partial refund or credit consumption |
| K37 | Resale rollback | No partial sale, stock decrement or cost allocation |
| K38 | Disposal rollback | No partial stock or loss effect |
| K39 | Unknown refund outcome | Resolve original operation before paying again |
| K40 | Unknown resale outcome | Resolve original T bill; no second decrement |
| K41 | Unknown disposal outcome | Resolve original movement |
| K42 | Printer failure | Committed financial and stock effects preserved |
| K43 | History navigation | Original and subsequent records remain linked |
| K44 | Credit reversal dependency | Refunded or consumed credit protected |
| K45 | Resale cancellation dependency | No unsupported stock restoration |
| K46 | Resale return compatibility | Supported source-linked path or safe blocking |
| K47 | Missing capability | Direct service and IPC requests rejected |
| K48 | Cross-stall access | Rejected without data disclosure or mutation |
| K49 | Internet offline | Approved local operations remain functional |
| K50 | LAN host unavailable | Financial and stock writes blocked |
| K51 | Recovery maintenance | Existing service restrictions enforced |
| K52 | Feature flag OFF | Existing workflows and records remain compatible |
| K53 | Cashier regression | Existing Cashier behaviour unchanged |
| K54 | Financial decision gate | Unapproved commits create no durable effects |
| K55 | Blocked IPC commit | Renderer cannot bypass service restrictions |
| K56 | Pre-upgrade records | Existing normal bills and statements preserved |
| K57 | Repeated Enter | No duplicate operation |
| K58 | Performance and capacity | Existing performance baseline remains satisfied |

For each test record:

    PASS
    FAIL
    BLOCKED
    NOT RUN

Do not mark blocked financial operations as PASS
because their rejection behaviour passed.

Record gate-rejection testing separately
from successful financial posting acceptance.

---

## 74. Required Regression Testing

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
- Farmer entitlement tests.
- Financial ledger tests.
- Payment allocation tests.
- Buyer credit tests.
- Existing refund tests.
- Farmer advance tests.
- Existing cheque tests.
- Correction and reversal tests.
- Phase 43J return tests.
- Return quantity tests.
- Returned-stock tests.
- Resale tests.
- Disposal tests.
- Cost allocation tests.
- Financial precision tests.
- Idempotency tests.
- Transaction rollback tests.
- LAN concurrency tests.
- Authorization tests.
- Tenant isolation tests.
- Migration tests.
- Printing tests.
- Financial reconciliation tests.
- Synchronization tests.
- Backup and recovery tests.
- Existing Cashier regression tests.
- Applicable Phase 41–43 performance tests.

Do not modify existing test expectations
merely to hide regressions.

Record pre-existing failures separately
from newly introduced failures.

---

## 75. Simple Developer Smoke Test

This smoke test verifies the minimum
development foundation before Phase 43L.

It does not replace financial acceptance.

### Setup

1. Start the existing local stall service.
2. Apply required migrations using existing commands.
3. Enable the Billing Staff workspace:

       $env:POLIVO_BILLING_STAFF_WORKSPACE = "1"

4. Start or restart Desktop.
5. Sign in as the intended local Billing Staff role.
6. Inspect applicable business decision status.

Do not grant missing permissions
merely to complete this smoke test.

### Track A — Decisions Remain Unresolved

Use isolated test fixtures where required.

#### Smoke A01 — Returned-Lot Interface

Open:

    Dashboard → Returns → Returned Lots

Verify:

- Layout R opens.
- Dashboard remains visible.
- Source lot information is readable.
- Received and available quantities are correct.
- Missing approved cost is clearly identified.

#### Smoke A02 — Refund Preview

Prepare an isolated credit fixture:

    Available Credit: Rs.1,000

    Requested Refund: Rs.400

Expected preview:

    Proposed Refund: Rs.400

    Proposed Remaining Credit: Rs.600

Confirm Return or Refund must remain blocked
where required decisions are unresolved.

Verify actual credit remains Rs.1,000.

#### Smoke A03 — Resale Preview

Prepare an isolated returned-lot fixture:

    Available Stock: 10 kg

Open resale mode.

Enter:

    Resale Quantity: 6 kg

    Resale Price: Rs.150/kg

Expected preview:

    Resale Value: Rs.900

    Proposed Remaining Stock: 4 kg

Verify:

- No new T bill.
- No farmer entitlement.
- Actual available stock remains 10 kg.
- Financial finalization remains blocked where required.

#### Smoke A04 — Disposal Preview

Using the same unchanged 10 kg fixture:

    Disposal Quantity: 2 kg

    Reason: Test damaged vegetables

Expected preview:

    Proposed Remaining Stock: 8 kg

Verify actual available stock remains 10 kg.

#### Smoke A05 — Direct Commit Gate

Use approved service integration tests
to attempt the blocked operations.

Expected:

- Structured blocked error.
- No financial transaction.
- No stock movement.
- No credit consumption.
- No official number consumed.
- No financial outbox event.

### Track B — Applicable Decisions Approved

Execute only after the required financial
and stock accounting decisions are approved.

#### Smoke B01 — Deferred Refund

    Return Credit: Rs.1,000

    Refund: Rs.400

Expected:

    Available Credit: Rs.600

#### Smoke B02 — Apply Remaining Credit

Apply the remaining Rs.600
to an eligible new buyer bill.

Expected:

    Available Credit: Rs.0

    New Cash Received: Rs.0

#### Smoke B03 — Resale

    Return Lot: 10 kg

    Sell: 6 kg

    Price: Rs.150/kg

Expected:

    New Buyer Bill: Rs.900

    Remaining Stock: 4 kg

    New Farmer Entitlement: None

#### Smoke B04 — Disposal

Dispose 2 kg from the remaining 4 kg.

Expected:

    Remaining Stock: 2 kg

Attempt to dispose another 3 kg.

Expected:

    Rejected.

#### Smoke B05 — Approved Profit Calculation

Using an approved fixture:

    Resale Proceeds: Rs.900

    Sold Stock Cost: Rs.600

    Applicable Expenses: Rs.50

Expected:

    Profit: Rs.250

#### Smoke B06 — Reconciliation

Verify:

- Original sale.
- Original return.
- Deferred refund.
- Credit application.
- Returned lot.
- Resale Buyer Bill.
- Disposal movement.
- Existing farmer payments.
- Existing commission adjustments.
- Financial statements.

### Smoke Completion

Record which track was executed.

Return the development feature flag to OFF
when the workspace is not being tested.

Track A PASS establishes technical smoke readiness.

It does not establish financial acceptance.

---

## 76. Full Manual QA Checklist

### Returned Lots

- [ ] Returned-lot list opens.
- [ ] Original source references are visible.
- [ ] Received quantity is correct.
- [ ] Resold quantity is correct.
- [ ] Disposed quantity is correct.
- [ ] Remaining quantity is authoritative.
- [ ] Invalid ownership states remain restricted.

### Deferred Refunds

- [ ] Original credit is identifiable.
- [ ] Available credit is authoritative.
- [ ] Partial refund preview is correct.
- [ ] Full refund preview is correct.
- [ ] Approved refund posting works.
- [ ] Excess refund is rejected.
- [ ] Consumed credit cannot be refunded.
- [ ] Refunded credit cannot be reused.
- [ ] Remaining credit can be applied to an eligible bill.
- [ ] Original return remains unchanged.

### Resale

- [ ] Selected lot opens Layout B.
- [ ] Source lot is locked.
- [ ] New buyer can be selected.
- [ ] Resale quantity can be entered.
- [ ] Resale price can be entered.
- [ ] Draft creates no financial effects.
- [ ] Draft creates no completed stock movement.
- [ ] Approved resale creates one official T bill.
- [ ] Stock decreases exactly once.
- [ ] No farmer entitlement is created.
- [ ] No F number is consumed.
- [ ] Resale settlement works through approved paths.

### Disposal

- [ ] Disposal quantity can be entered.
- [ ] Disposal reason is required.
- [ ] Approved disposal updates remaining stock.
- [ ] Excess disposal is rejected.
- [ ] Disposal does not create a sale.
- [ ] Disposal does not create fabricated revenue.
- [ ] Original lot history remains preserved.

### Cost and Profit/Loss

- [ ] Approved cost basis is distinguishable.
- [ ] Unresolved cost basis is distinguishable.
- [ ] Proportional cost allocation reconciles.
- [ ] Approved resale expenses are counted once.
- [ ] Original return losses are not duplicated.
- [ ] Missing cost basis shows undetermined profit/loss.
- [ ] Approved profit/loss calculations are correct.

### Financial and Stock Safety

- [ ] Duplicate refund is prevented.
- [ ] Duplicate resale is prevented.
- [ ] Duplicate disposal is prevented.
- [ ] Concurrent credit consumption is protected.
- [ ] Concurrent stock consumption is protected.
- [ ] Atomic rollback is verified.
- [ ] Unknown outcomes resolve safely.
- [ ] Original financial records remain immutable.
- [ ] Existing financial statements reconcile.

### Decision Gates and Compatibility

- [ ] Unresolved business decisions remain visible.
- [ ] Blocked commits are rejected by the local service.
- [ ] Direct IPC cannot bypass commit restrictions.
- [ ] No unapproved capability is granted.
- [ ] Existing ordinary buyer sales remain functional.
- [ ] Existing farmer entitlements remain correct.
- [ ] Existing Cashier behaviour remains unchanged.
- [ ] Tenant isolation remains effective.
- [ ] Recovery restrictions remain effective.
- [ ] Synchronization remains compatible.
- [ ] Backup and recovery remain compatible.
- [ ] Feature flag remains disabled by default.

---

## 77. QA Evidence Requirements

For every executed test, record:

- Test case ID.
- Related user flow ID.
- Git commit SHA.
- Environment.
- Local database migration version.
- Cloud schema version where applicable.
- Test stall.
- Staff role.
- Terminal identifier.
- Applicable business decision status.
- Original buyer bill ID.
- Original T number.
- Original return ID.
- Credit ID.
- Credit amount before.
- Refund amount.
- Applied credit amount.
- Credit amount after.
- Return lot ID.
- Received stock.
- Available stock before.
- Resale quantity.
- Disposal quantity.
- Remaining stock.
- Resale T number.
- Approved cost basis.
- Allocated cost.
- Expense amount.
- Profit/loss status.
- Financial operation ID.
- Expected result.
- Actual result.
- Ledger references.
- Stock movement references.
- Outbox references.
- Screenshot or log reference.
- PASS / FAIL / BLOCKED / NOT RUN.
- Defect or blocker.
- Retest result.

Distinguish:

- Preview verification.
- Commit-gate rejection verification.
- Automated domain verification.
- Service integration verification.
- Live Desktop verification.
- Live financial posting verification.
- LAN verification.
- Printing verification.
- Synchronization verification.
- Backup and recovery verification.

Do not invent test results.

---

## 78. Required Deliverables

Follow existing repository documentation conventions.

Create or update documents equivalent to:

1. phase-43k-implementation-summary.md
2. phase-43k-deferred-refund-contracts.md
3. phase-43k-returned-stock-contracts.md
4. phase-43k-resale-buyer-bill-workflow.md
5. phase-43k-stock-disposal-contracts.md
6. phase-43k-cost-basis-and-profit-loss.md
7. phase-43k-decision-gates.md
8. phase-43k-financial-and-stock-reconciliation.md
9. phase-43k-test-results.md
10. phase-43k-acceptance-checklist.md

Update the existing Phase 43A traceability matrix.

Record:

- U28 implementation and acceptance status.
- U29 implementation and acceptance status.
- U30 implementation and acceptance status.
- Existing Phase 43J dependencies.
- Deferred refund integration.
- Credit consumption protection.
- Returned-lot integration.
- Resale-specific financial behaviour.
- Farmer entitlement exclusion.
- Disposal integration.
- Cost-basis status.
- Profit/loss calculation status.
- Applicable decision gates.
- Database migration changes.
- Synchronization changes.
- Existing Cashier compatibility.
- Remaining blockers.
- Dependencies for Phase 43L.

Use existing trackers and ADRs
instead of creating unnecessary duplicate documentation.

---

## 79. Acceptance Criteria

### 79.1 Technical Implementation Acceptance

- [ ] Actual Phase 43J dependencies inspected.
- [ ] Layout R extensions implemented.
- [ ] Layout A refund components implemented.
- [ ] Layout B resale mode implemented.
- [ ] Source-linked credit lookup implemented.
- [ ] Returned-lot lookup implemented.
- [ ] Authoritative previews implemented.
- [ ] Appropriate domain contracts implemented.
- [ ] Required service APIs implemented.
- [ ] Required IPC integration implemented.
- [ ] Necessary additive migrations implemented.
- [ ] Commit gates enforced by the service.
- [ ] Blocked operations create no durable effects.
- [ ] Existing normal sale functionality remains correct.
- [ ] Existing Cashier functionality remains correct.
- [ ] Applicable technical regression tests pass.

### 79.2 Financial Acceptance

Requires the applicable approved decisions.

- [ ] Deferred partial refunds work.
- [ ] Deferred full refunds work.
- [ ] Remaining credit application works.
- [ ] Refund and credit consumption reconcile.
- [ ] Resale creates a valid official T bill.
- [ ] Resale decrements stock atomically.
- [ ] Resale creates no farmer entitlement.
- [ ] Disposal creates a valid stock movement.
- [ ] Approved disposal cost treatment reconciles.
- [ ] Approved cost allocation reconciles.
- [ ] Approved profit/loss calculation is correct.
- [ ] No duplicate loss is recognized.
- [ ] Financial statements reconcile.
- [ ] Financial documents remain source-linked.

### 79.3 Production Acceptance

- [ ] Required business decisions are approved.
- [ ] Required capabilities are approved.
- [ ] Duplicate operations are prevented.
- [ ] Concurrent credit protection is verified.
- [ ] Concurrent stock protection is verified.
- [ ] Transaction rollback is verified.
- [ ] Unknown outcomes are recoverable.
- [ ] Tenant isolation is verified.
- [ ] Recovery restrictions remain effective.
- [ ] Cloud ingestion is compatible.
- [ ] Local and cloud records reconcile.
- [ ] Backup and restore are verified.
- [ ] Required live QA is completed.
- [ ] Existing performance requirements are satisfied.
- [ ] Required acceptance evidence is recorded.

Do not declare full Phase 43K acceptance
while required financial or stock decisions
remain unresolved.

Technical implementation completion
must be reported separately.

---

## 80. Completion Report

After implementing Phase 43K,
provide the following report.

### Phase Status

- Technical Implementation: COMPLETE / INCOMPLETE
- Developer Smoke: PASS / FAIL / NOT RUN
- Financial Acceptance: PASS / FAIL / BLOCKED
- Stock Accounting: READY / BLOCKED
- Refund Accounting: READY / BLOCKED
- Resale Posting: READY / BLOCKED
- Disposal Posting: READY / BLOCKED
- Cost-Basis Policy: APPROVED / UNRESOLVED
- Production Rollout: READY / BLOCKED
- Phase 43L Development Readiness: READY / BLOCKED

### Implementation Summary

Describe:

- Deferred refund workflow.
- Available credit lookup.
- Credit consumption protection.
- Returned-stock lot management.
- Resale Buyer Bill mode.
- Resale draft persistence.
- Resale finalization contract.
- Official T numbering.
- Farmer entitlement exclusion.
- Stock disposal workflow.
- Cost-basis foundation.
- Profit/loss calculation.
- History integration.
- Existing printing integration.
- Dashboard integration.
- Financial statement compatibility.
- Decision gates.
- Idempotency.
- Concurrency protection.

### Files Changed

List:

- Files created.
- Files updated.
- Existing services reused.
- Existing components reused.
- Shared contracts updated.
- Database migrations.
- IPC changes.
- Synchronization changes.
- Financial readers updated.
- Tests created or updated.

### Financial Verification

Provide actual verified values:

    Original Return Reference:

    Original Credit Reference:

    Credit Before Refund:

    Deferred Refund Amount:

    Credit After Refund:

    Credit Applied to New Bill:

    Remaining Available Credit:

    Actual New Cash Movement:

    Refund Operation ID:

### Stock Verification

Provide:

    Return Lot ID:

    Original Received Quantity:

    Resale Quantity:

    Resale Price:

    Resale Buyer Bill Number:

    Resale Value:

    New Farmer Entitlement:

    Disposal Quantity:

    Remaining Stock:

    Approved Cost Basis:

    Approved Sold Stock Cost:

    Approved Disposal Cost:

    Remaining Inventory Cost:

    Applicable Expenses:

    Profit / Loss:

    Cost-Basis Status:

Do not invent financial or stock results.

### Business Decision Status

Report actual status of:

- Decision 01.
- Decision 02, where applicable.
- Decision 03.
- Decision 04, where applicable.
- Decision 06.
- Decision 07.

For each unresolved decision provide:

- Exact question requiring approval.
- Affected workflow.
- Affected service command.
- Current blocking behaviour.
- Required accounting clarification.
- Tests that remain blocked.

### Testing Results

Provide:

- Automated tests executed.
- Manual tests executed.
- Passed tests.
- Failed tests.
- Blocked tests.
- Unexecuted tests.
- Preview verification.
- Commit-gate verification.
- Refund verification.
- Resale verification.
- Disposal verification.
- Financial reconciliation.
- Stock reconciliation.
- Duplicate operation verification.
- Concurrent operation verification.
- Transaction rollback verification.
- Synchronization verification.
- Backup and recovery verification.
- Existing Cashier regression results.

### Manual Tasks

Provide simple beginner-friendly instructions
for any tasks I must complete.

Separate:

1. Technical developer smoke tests.
2. Business decisions requiring approval.
3. Actual financial posting tests.
4. Full production acceptance testing.

Do not request unnecessary Supabase,
Clerk or other external configuration.

---

## 81. Readiness for Phase 43L

Phase 43L will implement reports,
statements, expenses and Dashboard reconciliation.

Before starting Phase 43L, verify that the
applicable Phase 43K contracts provide:

### Refund Reporting Foundation

- [ ] Original return references.
- [ ] Original credit references.
- [ ] Deferred refund references.
- [ ] Credit application relationships.
- [ ] Authoritative available credit.
- [ ] Actual committed refund amounts.
- [ ] Financial operation status.

### Returned-Stock Reporting Foundation

- [ ] Stable return lot identities.
- [ ] Original source sale relationships.
- [ ] Received quantities.
- [ ] Resold quantities.
- [ ] Disposed quantities.
- [ ] Remaining quantities.
- [ ] Original intake dates.
- [ ] Stock movement dates.
- [ ] Disposal reasons.

### Resale Reporting Foundation

- [ ] Explicit resale sale type.
- [ ] Original return lot reference.
- [ ] Official resale T number.
- [ ] New buyer identity.
- [ ] Resale quantity.
- [ ] Resale price.
- [ ] Resale financial total.
- [ ] Existing payment allocations.
- [ ] Authoritative outstanding balance.
- [ ] No duplicate farmer entitlement.

### Profit/Loss Reporting Foundation

- [ ] Cost-basis status.
- [ ] Approved cost policy reference, where available.
- [ ] Approved sold quantity cost.
- [ ] Approved disposal cost.
- [ ] Remaining inventory cost.
- [ ] Applicable expense references.
- [ ] Existing original return loss references.
- [ ] Prevention of duplicate loss recognition.
- [ ] Undetermined profit/loss representation.

### Decision-Gated Development Readiness

Phase 43L independent report-interface development
may proceed using stable contracts and isolated fixtures.

If Phase 43J or 43K financial posting remains blocked:

- Preserve those blockers.
- Do not present preview records as posted transactions.
- Do not fabricate production report totals.
- Do not display unavailable financial values as zero.
- Keep affected financial reports unavailable
  or explicitly marked as incomplete.
- Do not enable new expense posting
  without the applicable approved Decision 07 contract.

Full end-to-end financial acceptance
must remain blocked until the actual posting
and accounting dependencies are resolved.

---

## 82. Final Instructions

Implement Phase 43K only.

Continue the Full Stack, Commit Gated approach.

Do not automatically start Phase 43L.

Do not assume Phase 43J financial posting is enabled.

Do not bypass unresolved Phase 43J restrictions.

Do not invent interim financial accounting.

Do not invent returned-stock cost basis.

Do not invent a temporary refund ledger.

Do not invent unapproved expense categories.

Do not grant unapproved staff capabilities.

Do not redesign Cashier functionalities.

Do not modify existing Cashier keyboard shortcuts.

Do not create duplicate financial ledgers.

Do not create a second buyer credit system.

Do not refund consumed credit.

Do not apply refunded credit.

Do not create negative credit balances.

Do not create duplicate refunds.

Do not record false physical cash movement.

Do not create another physical return
when issuing a deferred refund.

Do not reduce original farmer entitlements again.

Do not reverse original commission again.

Do not create duplicate return lots.

Do not sell returned stock without valid ownership.

Do not resell more than available stock.

Do not dispose more than available stock.

Do not decrement stock during ordinary draft saving.

Do not finalize a resale without the corresponding
approved atomic stock movement.

Do not invent fake farmers.

Do not create dummy farmer entitlements.

Do not create new farmer liabilities for stall-owned resale.

Do not consume official F numbers for resale.

Do not change normal buyer sale farmer validation.

Do not reset existing document counters.

Do not create a buyer sale to represent disposal.

Do not fabricate disposal revenue.

Do not fabricate profit or loss.

Do not display unresolved costs as zero.

Do not recognize the same stall loss twice.

Do not deduct the same expense twice.

Do not treat resale revenue as received cash
without an actual committed payment.

Do not blindly restore physical stock
when reversing a financial payment.

Do not allow duplicate financial or stock mutations.

Do not trust renderer-supplied financial totals.

Do not silently commit stale previews.

Do not allow partial commits inside atomic operations.

Do not repeat financial posting to retry printing.

Do not repeat financial posting to retry synchronization.

Do not bypass recovery restrictions.

Do not introduce destructive database migrations.

Do not implement the full reporting interface.

Do not implement new daily expense posting.

Keep the existing system operational.

Keep the Billing Staff workspace disabled by default.

Reuse existing architecture, financial services,
inventory contracts, components and document services.

Complete all independently testable functionality.

Keep affected commit operations blocked
until their required decisions are approved.

Clearly separate:

- Technical implementation completion.
- Developer smoke readiness.
- Financial acceptance.
- Production rollout readiness.

Resolve regressions before declaring completion.

Create a Phase 43K development checkpoint
using existing version-control conventions
after the applicable technical gate passes.

Do not label that checkpoint as full financial acceptance
while required posting gates remain blocked.

Next Phase:

43L — Reports, Statements, Expenses
and Dashboard Reconciliation
