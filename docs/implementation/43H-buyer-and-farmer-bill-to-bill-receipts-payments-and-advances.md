
# Phase 43H — Buyer and Farmer Bill-to-Bill, Receipts, Payments and Advances

## 1. Project Context

Project: Polivo Market System

The original Phases 01–43 established the existing working system.

Phase 43A established the baseline, implementation scope
and financial safety contracts.

Phase 43B introduced the Billing Staff Dashboard,
popup architecture, keyboard navigation and role boundary.

Phase 43C introduced Buyer and Farmer management
and the temporary identity foundation.

Phase 43D established vegetable catalog management,
packaging rules and financial calculation compatibility.

Phase 43E introduced Buyer Bill drafts and keyboard-first entry.

Phase 43F introduced Buyer Bill finalization,
buyer receivables and farmer source entitlements.

Phase 43G introduced Farmer Bill preparation,
official farmer bill issuance and source validation.

Phase 43H implements the new Billing Staff financial
settlement workflows for buyers and farmers.

The objective is to allow Billing Staff to receive buyer payments,
pay farmers, allocate money between multiple bills,
manage buyer credits, manage farmer advances
and record farmer cheque handovers accurately and efficiently.

All workflows must remain within the existing Billing Staff
Dashboard and reusable popup architecture.

Existing financial records, Cashier functionalities,
permissions, synchronization and recovery must remain protected.

---

## 2. Phase Definition

| Property | Description |
|---|---|
| Phase | 43H |
| Dependencies | 43F–43G |
| Existing Foundation | 21, 26–29 |
| Primary Layout | A — Bill-to-Bill Allocation |
| Parent Layouts | B — Buyer Bill, F — Farmer Bill |
| Dashboard | D |
| Buyer Coverage | U07–U10 |
| Farmer Coverage | U13–U17 |
| Next Phase | 43I |

Phase 43H is a financial posting phase.

Unlike draft preparation or calculation previews,
this phase introduces financial transactions through
the new Billing Staff workspace.

All financial mutations must be performed through
the authoritative local stall service.

---

## 3. Required Reference Documents

Before implementation, review:

1. Polivo-Billing-Staff-Roadmap-43A-43M-20261130.md
   or the actual retained master roadmap filename.
2. Polivo-Billing-Staff-Design-Review-SI(3).html
3. Original five Billing Staff user scenarios.
4. Test Cases Document (User Scenarios), if available.
5. Phase 43A baseline inspection and safety contracts.
6. Phase 43A role and capability matrix.
7. Phase 43A business rule decision register.
8. Phase 43B Dashboard and popup contracts.
9. Phase 43C party identity contracts.
10. Phase 43D financial calculation contracts.
11. Phase 43E Buyer Bill draft implementation.
12. Phase 43F Buyer Bill finalization implementation.
13. Phase 43G Farmer Bill issuance implementation.
14. Original Phase 21 — Financial Ledgers and Opening Balances.
15. Original Phase 26 — Payments and Allocations.
16. Original Phase 27 — Cheque Management.
17. Original Phase 28 — Statements and Outstanding Balances.
18. Original Phase 29 — Printing and Reprint Management.
19. Existing synchronization and recovery documentation.
20. Existing project Cursor Rules and ADRs.

Relevant Grey Box Layouts:

- D — Main Dashboard.
- B — Buyer Bill.
- F — Farmer Bill.
- A — Bill-to-Bill Allocation.
- H — Future History and Documents.

Relevant design rules:

- Staff explicitly choose allocations between bills.
- Previous bills must not be settled automatically.
- Buyer overpayments can be returned immediately
  or retained as buyer credit.
- Existing buyer credit can be applied to eligible bills.
- Farmer advances and allocated payments remain distinguishable.
- Farmer cheque payments reduce liability upon confirmed handover.
- Original bill numbers remain unchanged during partial settlement.
- Printing status remains separate from financial status.

Use the latest design as the target specification.

Use the actual repository implementation
as the technical foundation.

The current expanded phase sequence takes precedence
over the older combined phase definitions.

---

## 4. Dependencies

### Required Previous Phases

- Phase 43F — Buyer Finalization and Posted Bill View.
- Phase 43G — Farmer Bill Preparation, Issuance and Source Validation.

### Existing Phase Foundations

| Phase | Existing Foundation |
|---|---|
| 08 | Financial domain rules |
| 09–10 | SQLite and transactional data access |
| 15 | Local staff authentication |
| 16 | Local host and LAN terminals |
| 17–18 | Farmer and buyer management |
| 20 | Commission engine |
| 21 | Financial ledgers and opening balances |
| 22 | Buyer bill finalization |
| 24 | Farmer entitlements and bills |
| 25 | Corrections and reversals |
| 26 | Payments and allocations |
| 27 | Cheque management |
| 28 | Statements and outstanding balances |
| 29 | Printing and financial documents |
| 30 | Reports and exports |
| 31–35 | Cloud synchronization |
| 38–40 | Backup, recovery and monitoring |
| 41–43 | Security, financial and performance testing |

Reuse existing financial services.

Do not introduce a second payment engine,
allocation engine, advance engine or financial ledger.

---

## 5. Pre-Implementation Readiness Gate

### 5.1 Buyer Bill Readiness

Verify that Phase 43F supports:

- Finalizing a valid buyer draft.
- Issuing an official T bill number.
- Creating the correct buyer receivable.
- Reading the authoritative buyer outstanding balance.
- Reopening an existing posted buyer bill.
- Preserving original bill and line identifiers.
- Preventing duplicate buyer finalization.

Example:

    Buyer: KA
    Buyer Bill: Existing T number
    Bill Total: Rs.10,000
    Settled Amount: Rs.0
    Outstanding: Rs.10,000

### 5.2 Farmer Bill Readiness

Verify that Phase 43G supports:

- Retrieving eligible farmer source lines.
- Issuing an official F bill.
- Preserving original T bill references.
- Reading the authoritative farmer payable.
- Preventing duplicate farmer entitlements.
- Reopening an existing issued farmer bill.

Example:

    Farmer: SU
    Farmer Bill: Existing F number
    Entitlement: Rs.9,500
    Settled Amount: Rs.0
    Remaining Payable: Rs.9,500

### 5.3 Financial Service Readiness

Inspect the existing implementation of:

- Buyer receipts.
- Farmer payouts.
- Payment allocations.
- Opening balances.
- Buyer credits.
- Farmer advances.
- Cheque records.
- Cheque handover.
- Financial statements.
- Outstanding balances.
- Receipt and payment documents.
- Idempotency.
- Transaction boundaries.

Verify existing service contracts before changing them.

### 5.4 Permission Readiness

Review Phase 43A Decision 01.

The target Billing Staff design must not be interpreted
as an automatic capability grant.

If Billing Staff currently lacks the required
financial permissions:

- Implement the reusable UI and service integration.
- Verify the restricted state.
- Record the permission dependency.
- Keep the affected financial action disabled.

Only activate additional Billing Staff capabilities
through the explicitly approved Phase 43A permission decision.

Do not grant broad financial or administrative access.

### 5.5 Temporary Identity Readiness

Verify whether temporary buyers and farmers
have supported financial account references.

If temporary-party financial settlement is unsupported:

- Block the affected settlement operation.
- Preserve existing source records.
- Do not create fake registered parties.
- Do not create unlinked payments or advances.

Registered-party settlement may proceed independently.

### 5.6 Development Versus Full Acceptance

Independent Phase 43H development may begin
when the relevant 43F–43G bill contracts are verified.

Pending unrelated live LAN, printer, cloud or backup tests
do not automatically block independent implementation.

However, affected financial functionality must not be
activated for production until its required safety
and acceptance checks have passed.

---

## 6. Phase Objectives

- Implement reusable Layout A.
- Integrate Layout A into Buyer Bill Layout B.
- Integrate Layout A into Farmer Bill Layout F.
- Implement buyer partial payments.
- Implement buyer full payments.
- Implement buyer Bill-to-Bill allocations.
- Implement current-bill-only settlement.
- Implement buyer overpayment handling.
- Implement immediate change or excess-money return.
- Implement retained buyer credit.
- Implement existing buyer credit application.
- Implement farmer partial payments.
- Implement farmer full payments.
- Implement farmer Bill-to-Bill allocations.
- Implement unallocated farmer advances.
- Implement existing farmer advance application.
- Implement farmer cheque handover.
- Generate appropriate receipt and payment documents.
- Preserve original T and F bill numbers.
- Update Dashboard settlement classifications.
- Prevent duplicate receipts and payouts.
- Prevent duplicate credit and advance consumption.
- Protect financial integrity during concurrent operations.
- Preserve existing Cashier functionality.

---

## 7. Strict Implementation Scope

### 7.1 In Scope

- Buyer receipt creation.
- Buyer payment allocation.
- Current-bill-only settlement.
- Partial and full settlement.
- Multiple-bill settlement.
- Immediate buyer overpayment return.
- Buyer overpayment credit.
- Existing eligible buyer credit application.
- Farmer payout creation.
- Farmer payment allocation.
- Farmer advance payout.
- Farmer advance allocation.
- Cash payment integration.
- Bank payment integration.
- Existing supported farmer cheque operations.
- Physical cheque handover confirmation.
- Payment preview.
- Financial confirmation.
- Receipt generation.
- Farmer payment document generation.
- Existing print integration.
- Dashboard refresh.
- Statement reconciliation.
- Existing opening balance compatibility.
- Financial audit information.
- Financial idempotency.
- LAN concurrency protection.
- Synchronization compatibility.
- Backup and recovery compatibility.
- Automated and manual regression testing.

### 7.2 Out of Scope

Do not implement or redesign:

- Cashier Dashboard.
- Cashier workflows.
- Cashier keyboard shortcuts.
- Cashier permission templates.
- Unapproved Billing Staff capability grants.
- New financial calculation policies.
- Buyer Bill draft redesign.
- Farmer Bill issuance redesign.
- Finalized bill correction workflows.
- Bill cancellation workflows.
- Payment reversal redesign.
- Full History popup redesign.
- Full Print Settings redesign.
- Physical buyer returns.
- Physical farmer returns.
- Return-related refund creation.
- Later refund settlement against return credits.
- Returned-stock resale.
- Returned-stock disposal.
- Daily expenses.
- New financial reports.
- Original Phase 44.

### 7.3 Credit and Refund Boundary

Phase 43H supports:

- Returning excess money during the current buyer receipt.
- Retaining current overpayment as buyer credit.
- Applying existing eligible buyer credits.

Phase 43H does not create new physical return transactions.

Return-generated credits will be produced and fully
verified through Phases 43J–43K.

Use authorized existing credit records or established
financial test fixtures to verify credit application.

Do not fabricate return transactions merely to test Phase 43H.

---

## 8. Inspect the Existing Repository

Before writing code, identify:

- Existing receipt service.
- Existing payout service.
- Existing payment allocation service.
- Existing buyer ledger.
- Existing farmer ledger.
- Existing opening balance model.
- Existing outstanding balance queries.
- Existing payment status definitions.
- Existing payment method definitions.
- Existing buyer credit records.
- Existing advance records.
- Existing advance application records.
- Existing cheque schema.
- Existing cheque lifecycle.
- Existing bank account relationships.
- Existing financial document numbering.
- Existing receipt and payout templates.
- Existing financial audit records.
- Existing payment reversals.
- Existing transaction boundaries.
- Existing operation-ID mechanisms.
- Existing concurrency protection.
- Existing synchronization events.
- Existing cloud projections.
- Existing financial report readers.
- Existing database migrations.
- Existing automated tests.

Classify each requirement as:

- REUSE
- ADAPT
- NEW
- CONFLICT
- BLOCKED

Use actual repository paths, service names,
financial types and capability names.

Do not invent API endpoints or database tables
without inspecting the existing implementation.

---

## 9. Billing Staff Role and Permission Boundary

Reuse the existing Billing Staff workspace feature flag:

    isBillingStaffWorkspaceEnabled()

The feature flag must remain disabled by default.

Use the intended local staff role:

    billing_staff

### 9.1 Capability Inspection

Identify the actual existing capabilities required for:

- Viewing buyer outstanding balances.
- Viewing farmer outstanding balances.
- Receiving buyer payments.
- Paying farmers.
- Creating payment allocations.
- Returning excess buyer money.
- Creating buyer credits.
- Applying buyer credits.
- Recording farmer advances.
- Applying farmer advances.
- Recording cheque information.
- Confirming cheque handover.
- Printing financial receipts.
- Printing farmer payment documents.
- Retrying existing print jobs.

Do not invent capability names.

### 9.2 Authorization Rules

Every financial mutation must validate:

- Authenticated staff session.
- Authorized device.
- Active stall.
- Existing required capability.
- Applicable working-date restrictions.
- Existing offline authorization policy.
- Current financial readiness.
- Current party identity.
- Current bill or obligation state.
- Current balance.
- Applicable transaction restrictions.

Client-side authorization is not sufficient.

The local stall service remains authoritative.

### 9.3 Approved Permission Changes

If Phase 43A Decision 01 authorizes additional
Billing Staff settlement permissions:

- Implement only the explicitly approved grants.
- Document the capability matrix before and after.
- Preserve existing service-level checks.
- Preserve tenant isolation.
- Add positive and negative authorization tests.
- Keep unrelated financial capabilities unchanged.
- Keep Cashier permissions unchanged.

Do not silently grant all financial permissions
to the Billing Staff role.

Feature flags must not bypass authorization.

---

## 10. Reusable Layout A — Bill-to-Bill Allocation

Implement Layout A as a reusable allocation component.

Embed the component within:

- Layout B — Buyer Bill.
- Layout F — Farmer Bill.

Do not create a separate full-page payment workspace.

Do not open a second primary popup.

### 10.1 Allocation Modes

The reusable component must support:

| Mode | Purpose |
|---|---|
| Buyer Receipt | Receive money from a buyer |
| Buyer Credit | Apply available existing buyer credit |
| Farmer Payment | Pay an existing farmer obligation |
| Farmer Advance | Record an unallocated advance |
| Advance Application | Apply previous farmer advances |
| Farmer Cheque | Record payment upon physical handover |

Use the existing approved financial domain distinctions.

Do not treat every allocation mode as a cash transaction.

### 10.2 Grey Box Layout

    +----------------------------------------------------------------+
    | BILL-TO-BILL ALLOCATION                                       |
    +----------------------------------------------------------------+
    | Party: KA - Buyer                                             |
    | Payment Method: [ Cash / Bank ]                               |
    | Amount Received Today: [ 25,000 ]                             |
    | Existing Credit Used:  [ 0 ]                                 |
    +----------------------------------------------------------------+
    | Select | Bill Number | Before Balance | Apply | After Balance  |
    |--------|-------------|----------------|-------|----------------|
    | [x]    | T-444444    | 20,000         |20,000 | 0              |
    | [x]    | T-444445    | 10,000         | 5,000 | 5,000          |
    | [ ]    | T-444446    |  3,000         | 0     | 3,000          |
    +----------------------------------------------------------------+
    | Total New Money: Rs.25,000                                    |
    | Existing Credit Used: Rs.0                                    |
    | Total Allocated: Rs.25,000                                    |
    | Unallocated Amount: Rs.0                                      |
    | Selected Bills Remaining: Rs.5,000                           |
    +----------------------------------------------------------------+
    | Excess Money Treatment:                                       |
    | ( ) Return Now                                                |
    | ( ) Keep as Buyer Credit                                      |
    +----------------------------------------------------------------+
    | Current Bill Only | Back | Confirm | Confirm + Print           |
    +----------------------------------------------------------------+

This is a structural example.

Use the actual approved Layout A design
and existing Polivo design system.

The same component may use farmer-specific labels
and controls when embedded within Layout F.

### 10.3 Layout Requirements

- Clear party identity.
- Clear payment direction.
- Payment method selector.
- New receipt or payout amount.
- Existing credit or advance amount.
- Selectable bill rows.
- Previous outstanding balance.
- Explicit allocation amount.
- Resulting outstanding balance.
- Total allocated amount.
- Remaining unallocated amount.
- Relevant excess-money treatment.
- Financial preview.
- Explicit confirmation.
- Receipt or payment printing.
- Keyboard-accessible controls.

---

## 11. Allocation Component Data Rules

Use the authoritative local stall service
for all financial amounts.

Each eligible bill or obligation row must preserve:

- Stable bill or obligation ID.
- Party ID.
- Party type.
- Original document number or authorized reference.
- Original date.
- Original financial amount.
- Current settled amount.
- Current outstanding amount.
- Current financial status.
- Applicable concurrency reference.
- Eligibility for the requested operation.

Display only authorized information.

Do not calculate outstanding balances independently
using incomplete renderer-side payment history.

### 11.1 Explicit Selection

Only selected bills may receive an allocation.

Unchecked bills must remain unchanged.

The operator must explicitly enter or confirm
the amount applied to each selected bill.

Do not silently use oldest-bill-first allocation.

An existing authorized allocation suggestion may be offered,
but the operator must review and confirm it.

### 11.2 Allocation Limits

Validate:

    Allocation Amount > 0

    Allocation Amount <= Current Eligible Outstanding

    Total Allocations <= Approved Available Settlement Funds

For credit and advance applications, the allocation
must not exceed the currently available amount.

Do not allow unsupported negative allocations.

Do not create negative bill balances
to represent an overpayment.

### 11.3 After-Balance Preview

For ordinary settlement:

    After Balance = Before Balance - Confirmed Allocation

This formula explains the presentation.

The authoritative result must come
from the existing financial service.

### 11.4 Same-Party Restriction

A single party-specific allocation must not include:

- Another buyer's bills.
- Another farmer's bills.
- Another stall's obligations.
- Unrelated party types.

Do not resolve financial identity using display codes alone.

---

## 12. Buyer Receipt Integration — Layout B

Extend the posted Buyer Bill view
introduced during Phase 43F.

### Required Settlement Information

- Official T bill number.
- Buyer identity.
- Original bill total.
- Existing allocated settlements.
- Current outstanding balance.
- Previous eligible outstanding bills.
- Available buyer credits.
- Amount received today.
- Payment method.
- Explicit bill allocations.
- Post-payment balance.

Keep finalized sale lines read-only.

Do not reopen a finalized bill as a draft
when receiving payment.

### Buyer Actions

| Action | Behaviour |
|---|---|
| Receive Payment | Open allocation component |
| Current Bill Only | Select only the current bill |
| Select Previous Bills | Include explicitly chosen obligations |
| Apply Credit | Use selected eligible existing credit |
| Confirm Receipt | Post authorized receipt |
| Confirm + Print | Post receipt and request document print |
| Back | Cancel uncommitted settlement input safely |

No financial transaction may occur
merely by opening Layout A.

---

## 13. Buyer Partial Payment — U07

Allow Billing Staff to receive less than
the current outstanding amount.

### User Flow

    Dashboard → Buyer Bill → Confirm Receipt

### Example

    Buyer: KA
    Buyer Bill: T-444444

    Original Bill Total: Rs.100,000

    Previously Settled: Rs.0

    Received Today: Rs.80,000

    Allocated to T-444444: Rs.80,000

Expected Result:

    Total Settled: Rs.80,000

    Remaining Outstanding: Rs.20,000

    Financial Status: PARTIALLY PAID

### Dashboard Result

Buyer Card 01:

    KA — T-444444
    Partially Paid
    Rs.80,000

Buyer Card 02:

    KA — T-444444
    Remaining
    Rs.20,000

Both rows must reference the same stable bill ID.

Do not create a new buyer bill
for the remaining Rs.20,000.

### Requirements

- Create one authorized receipt.
- Create the correct allocation.
- Preserve the original bill total.
- Preserve the original T number.
- Update the authoritative outstanding balance.
- Generate the appropriate receipt document.
- Refresh the relevant Dashboard cards.

Do not automatically pay the associated farmers.

---

## 14. Buyer Full Payment — U07

Allow complete settlement of an existing
buyer outstanding amount.

### Example

    Buyer Bill: T-444444

    Original Bill Total: Rs.100,000

    Previously Settled: Rs.80,000

    Outstanding Before Payment: Rs.20,000

    Received Today: Rs.20,000

Expected Result:

    Total Settled: Rs.100,000

    Remaining Outstanding: Rs.0

    Financial Status: FULLY PAID

### Dashboard Result

- Fully paid bill appears in Buyer Card 01.
- Remaining-balance row is removed from Buyer Card 02.
- No unpaid row remains.
- Original T number remains unchanged.

### Fully Paid Protection

A fully settled buyer bill must not accept
another bill-specific payment allocation.

Where the existing approved system permits
an independent buyer credit transaction,
handle it separately from the fully paid bill.

Do not accidentally create a second sale or receipt
when opening a fully paid document.

---

## 15. Buyer Bill-to-Bill Allocation — U08

Allow one buyer receipt to be allocated
between multiple existing buyer bills.

### User Flow

    Dashboard → Buyer Bill with Layout A
              → Select Bills and Confirm Receipt

### Example

Previous Buyer Bill:

    Bill: T-444444
    Outstanding: Rs.20,000

Current Buyer Bill:

    Bill: T-444445
    Outstanding: Rs.10,000

Received Today:

    Rs.25,000

Operator-Selected Allocations:

| Bill | Before Balance | Allocation | After Balance |
|---|---:|---:|---:|
| T-444444 | 20,000 | 20,000 | 0 |
| T-444445 | 10,000 | 5,000 | 5,000 |
| Total | 30,000 | 25,000 | 5,000 |

Expected:

- One logical receipt for Rs.25,000.
- Two explicitly linked allocation records
  or the equivalent existing domain representation.
- Previous bill is fully settled.
- Current bill remains partially settled.
- Original bill numbers remain unchanged.
- Buyer outstanding across the selected bills is Rs.5,000.

### Requirements

- Display only eligible obligations for the selected buyer.
- Allow explicit checkbox selection.
- Allow an allocation amount for each selected bill.
- Validate the complete allocation plan.
- Commit all selected allocations atomically.
- Generate a receipt showing the selected bill references.

Do not automatically allocate money to unchecked bills.

---

## 16. Current Bill Only — U09

The operator must be able to receive money
for the currently opened buyer bill only.

### Example

Previous Bill:

    T-444444
    Outstanding: Rs.20,000

Current Bill:

    T-444445
    Outstanding: Rs.10,000

Received Today:

    Rs.7,000

Selected:

    [ ] Previous Bill
    [x] Current Bill

Expected:

    Previous Bill Outstanding: Rs.20,000

    Current Bill Outstanding: Rs.3,000

    Total Remaining Buyer Bill Debt: Rs.23,000

### Requirements

The Current Bill Only action must:

- Select the current bill.
- Clear previous-bill selections after appropriate review.
- Remove unrelated proposed allocations.
- Preserve existing committed payments.
- Recalculate the authoritative preview.

Do not automatically use the remaining receipt amount
to settle previous bills.

Do not add previous debt to the current bill principal.

---

## 17. Buyer Overpayment Handling — U09

When the buyer provides more money than
the explicitly selected allocations require,
display the excess amount.

The operator must choose how the excess is handled.

### Available Treatments

1. Return excess money immediately.
2. Retain excess as buyer credit.

Do not silently select either option.

### Example

    Current Bill Outstanding: Rs.10,000

    Money Provided: Rs.12,000

    Allocated to Current Bill: Rs.10,000

    Excess: Rs.2,000

The current bill becomes fully settled.

The excess Rs.2,000 must be handled separately.

---

## 18. Return Excess Money Immediately

Implement immediate excess-money return
using the existing approved financial contract.

### Example

    Buyer Bill Outstanding: Rs.10,000

    Money Tendered: Rs.12,000

    Returned to Buyer: Rs.2,000

    Net Money Retained: Rs.10,000

    Allocated Amount: Rs.10,000

Expected Result:

- Buyer bill is fully settled.
- No new buyer credit remains.
- Net cash increase is Rs.10,000.
- The actual tendered and returned amounts are
  represented according to the existing receipt contract.

### Requirements

- Record the actual amount provided where supported.
- Record the excess-money treatment.
- Preserve the correct net cash movement.
- Preserve the receipt reference.
- Prevent duplicate change return.
- Use an atomic financial contract where applicable.

Do not invent a second cash refund if the existing service
already represents change as part of the receipt.

For bank transfers or other non-cash methods,
use only an existing approved excess-return mechanism.

Do not mark bank-transferred money as returned
without confirmation of the actual authorized operation.

This is immediate overpayment handling.

It is not a refund arising from returned vegetables.

---

## 19. Retain Excess as Buyer Credit

Allow the operator to retain excess money
as an available buyer credit.

### Example

    Buyer Bill Outstanding: Rs.10,000

    Received Today: Rs.12,000

    Allocated to Current Bill: Rs.10,000

    Retained Buyer Credit: Rs.2,000

Expected Result:

    Current Bill Outstanding: Rs.0

    Available Buyer Credit: Rs.2,000

    Net Money Received: Rs.12,000

### Requirements

- Create the authorized receipt.
- Allocate Rs.10,000 to the selected bill.
- Record Rs.2,000 as buyer credit.
- Preserve the originating receipt reference.
- Preserve the buyer identity.
- Display the available credit separately.
- Prevent duplicate credit creation.

Do not represent the credit as a negative
outstanding amount on the original bill.

Do not classify buyer credit as new vegetable sales income.

Do not create an independent credit ledger
if the existing financial model already supports it.

---

## 20. Apply Existing Buyer Credit — U10

Allow Billing Staff to apply an existing
eligible buyer credit to an outstanding obligation.

Supported credit origins may include:

- Previously retained buyer overpayment.
- Existing authorized return-generated credit.
- Other approved credit sources supported by the repository.

### User Flow

    Dashboard → Buyer Bill with Available Credits
              → Select Credit and Confirm Allocation

### Example

    Buyer: KA

    Current Buyer Bill Outstanding: Rs.5,000

    Available Existing Credit: Rs.2,000

    Credit Applied: Rs.2,000

Expected Result:

    Current Bill Outstanding: Rs.3,000

    Remaining Available Credit: Rs.0

    New Cash Received: Rs.0

### Requirements

- Display the original credit reference.
- Display available credit.
- Allow explicit credit selection.
- Allow an authorized application amount.
- Preserve the source credit relationship.
- Reduce the available credit only once.
- Update the target bill balance.
- Preserve financial audit history.

Do not create a second cash receipt
when existing credit is applied.

### Return Credit Dependency

If no existing return-credit creation mechanism is available,
verify application using approved existing credit fixtures.

Complete end-to-end return-credit integration
during Phases 43J–43K.

---

## 21. Combined Buyer Receipt and Credit Application

Support settlement using both new money
and eligible existing buyer credit where the approved
financial service supports the combined operation.

### Example

    Current Bill Outstanding: Rs.10,000

    Existing Credit Available: Rs.3,000

    Credit Applied Today: Rs.3,000

    New Money Received: Rs.5,000

    Total Settlement: Rs.8,000

Expected:

    Remaining Bill Outstanding: Rs.2,000

    Remaining Credit: Rs.0

    New Money Received: Rs.5,000

### Requirements

Keep the following distinct:

- New money received.
- Existing credit consumed.
- Allocations funded by new money.
- Allocations funded by existing credit.
- Excess new money returned.
- Excess new money retained as credit.

Do not count existing credit application
as a second cash inflow.

Do not convert unused existing credit
into an immediate cash refund automatically.

Use an approved atomic transaction or explicitly
separate recoverable operations.

Do not present separate financial commits
as one atomic transaction.

---

## 22. Buyer Finalization and Receipt Integration

Preserve the Phase 43F finalization contract.

A buyer sale and a buyer receipt are separate
financial responsibilities.

### Existing Zero-Payment Workflow

    Draft → Finalize → Posted Unpaid Buyer Bill

This must remain supported.

### Combined Billing Workflow

Where the operator enters payment information
while preparing a new Buyer Bill:

    Review Draft and Payment
             |
             v
    Finalize Buyer Bill
             |
             v
    Resolve Official Buyer Bill ID
             |
             v
    Post Authorized Receipt and Allocations
             |
             v
    Display Financial Result and Print

Use the approved existing atomic combined contract
if one exists and is compatible.

Otherwise, use independent recoverable operations.

### If Finalization Succeeds but Receipt Fails

Expected:

- Buyer Bill remains posted.
- Official T number remains unchanged.
- Bill balance reflects actual committed payments only.
- Receipt failure is displayed clearly.
- Retry only the unresolved receipt operation.

Do not finalize the buyer draft again.

Do not display the bill as paid
until the receipt is committed successfully.

Do not create a receipt allocation against
an unposted draft reference.

---

## 23. Farmer Payment Integration — Layout F

Extend the issued Farmer Bill view
introduced during Phase 43G.

### Required Financial Information

- Official F bill number.
- Farmer identity.
- Original farmer entitlement.
- Original source buyer bill references.
- Applied advances.
- Other allocated payments.
- Remaining payable amount.
- Available unallocated advances.
- Previous eligible farmer bills.
- Today's payout amount.
- Payment method.
- Explicit bill allocations.
- Post-payment balance.

### Farmer Actions

| Action | Behaviour |
|---|---|
| Pay Farmer | Open payment allocation component |
| Current Bill Only | Select the current farmer bill |
| Select Previous Bills | Include explicitly selected obligations |
| Record Advance | Create authorized unallocated advance |
| Apply Advance | Apply available existing advance |
| Confirm Payment | Post authorized farmer payout |
| Confirm + Print | Post payout and request document print |

Issued farmer bill fields remain read-only.

Payment actions must not modify original sale calculations.

---

## 24. Farmer Partial Payment — U13

Allow Billing Staff to pay part of
an existing farmer outstanding obligation.

### User Flow

    Dashboard → Farmer Bill → Confirm Payment

### Example

    Farmer: SU

    Farmer Bill: F-111111

    Original Entitlement: Rs.200,000

    Previously Settled: Rs.0

    Payment Today: Rs.50,000

Expected Result:

    Total Settled: Rs.50,000

    Remaining Payable: Rs.150,000

    Financial Status: PARTIALLY PAID

### Dashboard Result

Farmer Card 01:

    SU — F-111111
    Partially Paid
    Rs.50,000

Farmer Card 02:

    SU — F-111111
    Remaining Payable
    Rs.150,000

Both rows must retain the original farmer bill ID.

Do not issue another F bill
for the remaining Rs.150,000.

### Requirements

- Create one authorized farmer payout.
- Create the appropriate allocation.
- Preserve original farmer entitlement.
- Preserve original F number.
- Preserve original T bill source references.
- Update the remaining payable balance.
- Generate the appropriate payment document.

---

## 25. Farmer Full Payment — U13

Allow complete settlement of an existing farmer bill.

### Example

    Farmer Bill: F-111111

    Original Entitlement: Rs.200,000

    Previously Settled: Rs.50,000

    Remaining Before Payment: Rs.150,000

    Payment Today: Rs.150,000

Expected:

    Total Settled: Rs.200,000

    Remaining Payable: Rs.0

    Financial Status: FULLY PAID

### Dashboard Result

- Bill appears as fully settled in Farmer Card 01.
- Remaining balance row is removed.
- No unpaid row remains.
- Original F number remains unchanged.

### Fully Paid Protection

Do not allow another payment allocation
to a fully settled farmer bill.

A separate unallocated advance may be permitted
only through the authorized advance workflow.

Existing receipts and payment documents remain available.

Do not automatically issue another farmer bill.

---

## 26. Farmer Bill-to-Bill Allocation — U14

Allow one farmer payout to settle
multiple selected farmer obligations.

### Example

Previous Farmer Bill:

    F-111111
    Outstanding: Rs.150,000

Current Farmer Bill:

    F-111112
    Outstanding: Rs.80,000

Today's Payment:

    Rs.180,000

Operator-Selected Allocations:

| Bill | Before Balance | Allocation | After Balance |
|---|---:|---:|---:|
| F-111111 | 150,000 | 150,000 | 0 |
| F-111112 | 80,000 | 30,000 | 50,000 |
| Total | 230,000 | 180,000 | 50,000 |

Expected Result:

- One logical payout of Rs.180,000.
- Previous bill is fully settled.
- Current bill retains Rs.50,000.
- Both original F numbers remain unchanged.
- No additional farmer entitlement is created.

### Requirements

- Display eligible obligations for the selected farmer.
- Allow explicit bill selection.
- Allow explicit allocation amounts.
- Validate the total payout.
- Preserve the original bill references.
- Commit the allocation plan safely.
- Refresh the authoritative farmer balance.

Do not automatically settle unchecked farmer bills.

---

## 27. Unallocated Farmer Advance — U15

Allow Billing Staff to give an authorized advance
to a farmer without immediately assigning it
to a particular farmer bill.

### User Flow

    Dashboard → F9 / Farmer Advance Mode
              → Enter and Confirm Advance

### Example

    Farmer: SU

    Advance Amount: Rs.20,000

    Payment Method: Cash

    Selected Farmer Bills: None

Expected:

    New Advance Payout: Rs.20,000

    Available Unallocated Advance: Rs.20,000

    Cash Outflow: Rs.20,000

### Requirements

- Preserve the stable farmer identity.
- Record the authorized advance payout.
- Record the payment method.
- Record the working date.
- Preserve the advance reference.
- Preserve audit information.
- Generate the existing appropriate advance document.
- Keep the available advance separate
  from bill-specific settlement amounts.

Do not require a fake farmer bill
when an advance has no bill allocation.

Do not consume an official F number.

Do not automatically allocate the advance
to the oldest outstanding farmer bill.

### Advance Classification

An unallocated advance is not the same as
an amount allocated to a specific farmer bill.

Use the existing authoritative ledger classification.

Do not silently reduce individual bill balances
until an actual approved allocation exists.

---

## 28. Apply Existing Farmer Advance — U16

Allow Billing Staff to apply an available
existing advance to an eligible farmer obligation.

### Example

    Farmer: SU

    Farmer Bill: F-111111

    Entitlement: Rs.100,000

    Existing Available Advance: Rs.20,000

    Advance Applied: Rs.20,000

Expected:

    Remaining Farmer Bill Payable: Rs.80,000

    Remaining Available Advance: Rs.0

    New Cash Payout: Rs.0

### Requirements

- Display the original advance reference.
- Display available advance amounts.
- Select an eligible advance.
- Select the target farmer bill.
- Enter or confirm the allocation amount.
- Validate the current available advance.
- Apply the advance only once.
- Preserve source and target relationships.
- Refresh the authoritative balance.

Do not record another payout
when an existing advance is applied.

The cash movement occurred when the advance
was originally given.

Do not duplicate that cash movement.

---

## 29. Combined Farmer Advance Application and New Payment

Support the approved combination of:

- Applying an existing advance.
- Paying additional money today.

### Confirmed Design Example

    Farmer Entitlement: Rs.9,500

    Existing Advance Applied: Rs.1,000

    Other Previous Payments: Rs.0

    Remaining Before Today's Payout: Rs.8,500

    Today's New Payment: Rs.500

Expected:

    Total Settled: Rs.1,500

    Remaining Payable: Rs.8,000

    New Cash Payout: Rs.500

### Requirements

Keep the following distinct:

- Original entitlement.
- Previously applied advances.
- Newly applied advance.
- Previously allocated payouts.
- Today's new payout.
- Remaining unallocated advance.
- Remaining farmer liability.

Do not count the applied Rs.1,000 advance
as a new cash payout.

### Transaction Boundary

Use an existing approved combined transaction
when available.

If advance application and payout are separate operations:

- Assign separate operation identities.
- Preserve each committed result.
- Resolve uncertain outcomes independently.
- Retry only the failed operation.
- Display the actual remaining payable.

Do not duplicate the successful operation
when retrying the unsuccessful operation.

---

## 30. Farmer Excess Payment Handling

Do not automatically overpay an issued farmer bill.

### Example

    Farmer Bill Outstanding: Rs.10,000

    Entered Payout: Rs.12,000

The excess Rs.2,000 must not create
a negative farmer bill balance.

### Required Behaviour

Either:

- Correct the payout to the selected outstanding amount.

Or:

- Explicitly classify the additional amount
  using an existing approved advance contract.

Where mixed payout and advance creation is unsupported,
require separate authorized operations.

Do not silently convert an accidental overpayment
into an unallocated advance.

Do not invent a new farmer overpayment policy.

---

## 31. Farmer Bill Issuance and Payment Integration

Preserve the Phase 43G farmer bill issuance contract.

### Existing Issuance-Only Workflow

    Select Sources → Issue Farmer Bill → Unpaid Bill

This must remain available.

### Combined Issuance and Payment Workflow

Where the approved interface allows
issuing and paying within the same workflow:

    Select Eligible Sources
              |
              v
    Review Entitlement
              |
              v
    Issue Official Farmer Bill
              |
              v
    Resolve Official F Bill ID
              |
              v
    Apply Approved Advances and/or Post Payout
              |
              v
    Display Financial Result and Print

Use the existing approved atomic contract if available.

Otherwise, use separate recoverable operations.

### If Farmer Bill Issuance Succeeds but Payment Fails

Expected:

- Farmer Bill remains issued.
- Official F number remains unchanged.
- Original source references remain linked.
- Farmer entitlement is not duplicated.
- Remaining payable reflects actual committed allocations.
- Retry only the failed payment operation.

Do not issue another farmer bill.

---

## 32. Payment Method Support

Reuse existing approved payment method definitions.

Possible supported methods include:

- Cash.
- Bank transfer.
- Cheque, where authorized.

Do not introduce unsupported payment methods.

### 32.1 Cash

Record the actual confirmed cash movement.

Buyer receipt:

    Cash Inflow

Farmer payment:

    Cash Outflow

Existing credit or advance application:

    No New Cash Movement

### 32.2 Bank Transfer

Use the existing bank-payment contract.

Preserve applicable:

- Bank account reference.
- Transaction reference.
- Payment date.
- Amount.
- Confirmed status.
- Staff audit information.

Do not assume a bank transfer occurred
merely because the method was selected.

### 32.3 Cheque

Use the existing Phase 27 cheque architecture.

Do not introduce another cheque table or lifecycle
unless a verified compatibility gap requires an approved extension.

---

## 33. Farmer Cheque Handover — U17

Implement farmer cheque settlement
using the existing approved cheque service.

A prepared cheque is not automatically
a completed farmer payment.

The farmer's liability is reduced when
physical handover is confirmed,
according to the approved business rule.

### User Flow

    Dashboard → Farmer Bill with Cheque Mode
              → Confirm Physical Handover

### Required Cheque Fields

- Cheque number.
- Bank.
- Existing bank account reference, where required.
- Cheque amount.
- Cheque date.
- Handover date.
- Farmer identity.
- Selected farmer bill allocations.
- Physical handover confirmation.

### Grey Box Layout

    +----------------------------------------------------------+
    | FARMER CHEQUE PAYMENT                                   |
    +----------------------------------------------------------+
    | Farmer: SU                                              |
    | Farmer Bill: F-111111                                    |
    | Outstanding: Rs.50,000                                   |
    +----------------------------------------------------------+
    | Cheque Number: [ 001234 ]                                |
    | Bank:          [ Select Bank                       v ]   |
    | Amount:        [ 30,000 ]                                |
    | Cheque Date:   [ YYYY-MM-DD ]                            |
    | Handover Date: [ YYYY-MM-DD ]                            |
    +----------------------------------------------------------+
    | [ ] Cheque physically handed over to the farmer          |
    +----------------------------------------------------------+
    | Allocated Amount: Rs.30,000                              |
    | Remaining Payable: Rs.20,000                             |
    +----------------------------------------------------------+
    | Back | Confirm Handover | Confirm + Print                |
    +----------------------------------------------------------+

Keep this area inside Layout F and Layout A.

Do not introduce another primary popup.

---

## 34. Cheque Number and Date Validation

### Cheque Number

Treat the cheque number as a string.

Example:

    001234

Correct:

    001234

Incorrect:

    1234

Preserve leading zeros.

Apply existing cheque number validation
and duplicate detection rules.

Do not enforce global cheque-number uniqueness
if existing uniqueness is scoped to a bank account
or another approved domain reference.

### Cheque Date

Preserve the date written on the cheque.

Do not replace it automatically with the working date.

### Handover Date

Record the actual confirmed handover date.

Use existing permitted date-entry rules.

Do not treat cheque date and handover date
as interchangeable.

If post-dated cheques are supported,
preserve the approved existing treatment.

Do not invent a new cheque maturity policy.

---

## 35. Cheque Financial Posting Boundary

### Before Handover

Example:

    Farmer Outstanding: Rs.50,000

    Prepared Cheque: Rs.30,000

    Physical Handover: Not Confirmed

Expected:

    Farmer Outstanding: Rs.50,000

The prepared cheque must not reduce liability
merely because its details have been entered.

### After Confirmed Handover

    Farmer Outstanding Before: Rs.50,000

    Cheque Handed Over: Rs.30,000

Expected:

    Allocated Cheque Payment: Rs.30,000

    Remaining Payable: Rs.20,000

### Requirements

- Require explicit physical handover confirmation.
- Do not preselect the confirmation checkbox.
- Use the authoritative cheque lifecycle.
- Record the correct financial event once.
- Apply selected bill allocations once.
- Preserve the original cheque reference.
- Preserve the original F bill reference.
- Prevent duplicate handover.

Cheque handover is not the same as bank clearance.

Preserve the existing accounting treatment
for outstanding cheques and bank reconciliation.

Do not record cheque handover as physical cash outflow.

Do not redesign cheque reversal, cancellation
or clearing workflows during this phase.

---

## 36. First-Print Farmer Verification Compatibility

Preserve the Phase 43G requirement:

    Vegetables and quantities verified with the farmer.

The required verification must be associated
with the exact issued farmer bill.

When Confirm + Print is used:

- Preserve existing first-print requirements.
- Require outstanding verification before first bill print.
- Use the committed farmer bill and payment document.
- Keep payment status and print status separate.

Do not automatically mark vegetables as verified.

Do not treat payment confirmation
as farmer source verification.

If printing is blocked or fails after a successful payout,
preserve the committed financial result.

---

## 37. Financial Precision and Rounding

Use existing approved money types
and financial precision rules.

### Requirements

- Preserve existing stored bill totals.
- Preserve existing outstanding balances.
- Preserve existing fractional amounts.
- Validate allocation precision.
- Preserve existing rounding adjustments.
- Avoid binary floating-point money calculations.
- Reconcile allocations exactly.

Do not recalculate an original bill
when receiving or allocating payment.

Do not change commission amounts.

Do not change packaging rent.

Do not apply final-bill rounding again
to payment allocations.

### Unresolved Decision 03

If the approved nearest-rupee policy
remains unresolved for a new calculation path:

- Preserve existing approved historical financial values.
- Allow independently valid settlement functionality.
- Block any new adjustment that requires
  the unresolved rounding policy.

Do not invent a rounding gain or loss account.

---

## 38. Opening Balance Compatibility

Preserve the existing Phase 21 opening balances.

Opening balances may represent obligations
that existed before normal system transactions.

### Requirements

- Display opening obligations according to
  existing authorized service definitions.
- Preserve original opening-balance references.
- Include opening obligations in allocations
  only when the existing contract supports them.
- Keep opening balances distinguishable
  from normal buyer and farmer bills.
- Preserve the authoritative account balance.

Do not fabricate T or F numbers
for opening balances.

Do not convert existing opening balances
into duplicate sales or farmer entitlements.

Do not modify opening balances directly
when posting payments.

---

## 39. Authoritative Payment Preview

Before financial confirmation, request
an authoritative settlement preview.

### Preview Information

- Party identity.
- Payment direction.
- Payment method.
- Selected obligations.
- Current bill balances.
- Requested allocation per bill.
- Available credit or advance.
- Requested credit or advance application.
- New money movement.
- Excess amount.
- Excess treatment.
- Resulting bill balances.
- Resulting available credit or advance.
- Relevant financial state references.

### Example

    Buyer: KA

    New Money Received: Rs.25,000

    Credit Applied: Rs.0

    Total Allocated: Rs.25,000

    Excess: Rs.0

    Selected Bills Remaining: Rs.5,000

### Requirements

- Preview must not post a financial transaction.
- Preview must not consume credits or advances.
- Preview must not allocate receipt numbers.
- Preview must not mark cheques as handed over.
- Preview must not update financial statements.
- Preview must not create cash movement.

The preview must be revalidated at commit.

Do not trust renderer-supplied after-balances.

---

## 40. Financial Confirmation

Provide an explicit financial confirmation action.

The confirmation must identify:

- Buyer or farmer identity.
- Receipt or payout direction.
- Actual amount.
- Payment method.
- Selected bill references.
- Allocation amounts.
- Existing credit or advance used.
- Excess treatment.
- Resulting outstanding balances.
- Applicable cheque handover details.

### Buyer Confirmation Example

    Receive Rs.25,000 from Buyer KA.

    Allocate:

        T-444444: Rs.20,000
        T-444445: Rs.5,000

    Remaining Selected Debt: Rs.5,000

### Farmer Confirmation Example

    Pay Rs.500 to Farmer SU.

    Apply Previous Advance: Rs.1,000

    Remaining Farmer Bill Payable: Rs.8,000

Do not create financial transactions
merely by entering a payment amount.

Do not use ambiguous Confirm labels
that hide the direction of money movement.

---

## 41. Atomic Financial Posting

Reuse existing Phase 26 payment
and allocation transaction boundaries.

### Required Logical Transaction Effects

For an applicable single atomic operation:

1. Validate authenticated staff session.
2. Validate device authorization.
3. Validate stall scope.
4. Validate required capabilities.
5. Validate service readiness.
6. Validate party identity.
7. Validate the current selected obligations.
8. Validate current outstanding balances.
9. Validate available credit or advance amounts.
10. Validate the payment method.
11. Validate the confirmed allocation plan.
12. Validate excess-money treatment.
13. Validate cheque handover when applicable.
14. Create the appropriate financial transaction.
15. Create the required allocation relationships.
16. Record applicable credit or advance effects.
17. Record actual cash, bank or cheque effects.
18. Preserve original bill references.
19. Record the required audit information.
20. Persist required outbox events.
21. Persist the idempotent operation result.
22. Commit the transaction.

These are conceptual responsibilities.

Use the actual existing ledger and payment architecture.

Not every operation requires every effect.

Credit-only or advance-only application
must not create new money movement.

### Atomicity Requirements

If a single settlement operation fails before commit:

- No partial receipt remains.
- No partial payout remains.
- No partial allocation remains.
- No credit is incorrectly consumed.
- No advance is incorrectly consumed.
- No cheque is incorrectly marked as handed over.
- No inconsistent financial balance remains.
- No outbox event exists for an uncommitted transaction.

---

## 42. Financial Reconciliation Rules

Every settlement must reconcile
to the authoritative financial ledger.

### Buyer Receipt Reconciliation

For a normal receipt:

    New Money Provided =
        New-Money Bill Allocations
        + Excess Money Returned
        + New Credit Retained

    Net Money Retained =
        New Money Provided - Excess Money Returned

    Total Bill Settlement =
        New-Money Allocations + Existing Credit Applied

### Buyer Credit Reconciliation

    Remaining Available Credit =
        Previous Available Credit - Credit Applied

Use the actual approved credit accounting contract.

### Farmer Payment Reconciliation

    New Payout =
        New-Money Bill Allocations
        + Explicitly Approved Unallocated Advance

For existing advance application:

    Remaining Available Advance =
        Previous Available Advance - Advance Applied

    New Money Movement From Advance Application = Rs.0

### Important

These equations describe ordinary settlement cases.

Adjustments, reversals, cheque states and opening balances
must follow the existing authoritative ledger rules.

Do not use these simplified equations
to overwrite the established financial model.

---

## 43. Payment and Allocation Idempotency

Prevent duplicate financial transactions.

Reuse existing operation-ID
and idempotency mechanisms.

### Example

    Operation ID: OP-PAY-001

    Buyer: KA

    Amount: Rs.25,000

First submission:

    Receipt committed successfully.

Repeated submission:

    Return the original committed receipt.

Expected:

- One logical receipt.
- One set of allocations.
- One actual financial movement.
- One appropriate financial document.

### Protect Against

- Double-clicking Confirm.
- Repeated Enter.
- Holding Enter.
- Network timeout.
- Renderer retry.
- Host-service restart.
- Duplicate payment requests.
- Duplicate advance applications.
- Duplicate credit applications.
- Duplicate cheque handover.

Reject reuse of an operation ID
with different financial inputs.

Do not rely exclusively on disabled UI buttons.

Use durable service-side financial protection.

---

## 44. Concurrent Payment Protection

Multiple terminals may attempt
to settle the same obligation.

### Example

    Buyer Bill Outstanding: Rs.10,000

    Terminal A proposes payment: Rs.8,000

    Terminal B proposes payment: Rs.8,000

Terminal A commits first.

Expected Authoritative Balance:

    Rs.2,000

Terminal B must receive a stale-balance conflict.

Do not allocate another Rs.8,000
against the remaining Rs.2,000.

Do not silently convert the excess
into buyer credit or refund.

### Required Behaviour

- Revalidate balances inside the transaction.
- Detect outdated previews.
- Reject incompatible allocation plans.
- Refresh the latest authoritative balance.
- Preserve unsaved operator input.
- Require a fresh explicit confirmation.

Do not silently change a confirmed allocation plan.

---

## 45. Concurrent Credit and Advance Consumption

Prevent the same available credit or advance
from being applied twice.

### Buyer Credit Example

    Available Buyer Credit: Rs.5,000

    Terminal A applies: Rs.5,000

    Terminal B applies: Rs.5,000

Expected:

- Only one valid full application succeeds.
- Available credit becomes Rs.0.
- The second request receives a conflict.
- No duplicate settlement is created.

### Farmer Advance Example

    Available Farmer Advance: Rs.20,000

    Terminal A applies: Rs.15,000

    Terminal B applies: Rs.15,000

Expected:

- The first valid application succeeds.
- Remaining advance becomes Rs.5,000.
- The incompatible second application is rejected.
- A new valid allocation may be prepared after refresh.

Use authoritative transactional validation.

Do not depend on client-side cached balances.

---

## 46. Failed Payments and Unknown Outcomes

Differentiate the following results.

### Validation Failure

- No transaction committed.
- Preserve entered information.
- Display the actual error.
- Allow correction.

### Transaction Failure

- Roll back the affected transaction.
- Preserve the original financial balances.
- Allow a safe retry where appropriate.

### Unknown Financial Outcome

Example:

    The local service commits a payment.

    The connection fails before Desktop receives the result.

Expected:

- Preserve the original operation ID.
- Do not assume payment failed.
- Resolve the authoritative operation result.
- Prevent another independent payment submission.
- Retrieve the original receipt or payout if committed.

### Secondary Operation Failure

Examples:

- Print failure.
- Dashboard refresh failure.
- Cloud synchronization failure.

Expected:

- Preserve the committed payment.
- Retry only the failed secondary operation.
- Do not post the money movement again.

---

## 47. Payment Receipt and Document Generation

Reuse existing Phase 29 financial document services.

Generate the appropriate document for:

- Buyer receipt.
- Farmer payout.
- Farmer advance.
- Credit application, where supported.
- Advance application, where supported.
- Cheque handover.

### Required Document Information

Preserve applicable:

- Stall identity.
- Financial document reference.
- Transaction date.
- Party identity.
- Original T or F bill references.
- Original outstanding amounts.
- Applied amounts per bill.
- New money received or paid.
- Existing credit used.
- Existing advance used.
- Excess money returned.
- New buyer credit retained.
- Payment method.
- Cheque details.
- Resulting balances.
- Staff information.

Use existing document numbering conventions.

Do not allocate a new T or F number
merely because a payment is posted.

Receipts and payment documents must remain
linked to their original obligations.

---

## 48. Confirm and Print

Implement:

    Confirm

and:

    Confirm + Print

Both actions must use the same applicable
financial posting contract.

### Correct Sequence

    Validate Settlement
             |
             v
    Commit Financial Transaction
             |
             v
    Resolve Existing Financial Document
             |
             v
    Request Authorized Print Job
             |
             v
    Display Financial and Print Results

Do not print an uncommitted receipt
as an official financial document.

### Print Failure

Example:

    Payment Status: Successfully Posted

    Print Status: Failed

Expected:

- Financial transaction remains valid.
- Original receipt or payment document remains available.
- Retry targets the appropriate existing print job.
- No second receipt or payout is posted.

Enhanced document history and deliberate reprinting
belong to Phase 43I.

Preserve existing authorized reprint functionality.

---

## 49. Dashboard Settlement Integration

Use the existing authoritative Dashboard projection.

### Buyer Cards

| State | Card 01 — Received | Card 02 — Remaining | Card 03 — Unpaid |
|---|---|---|---|
| Unpaid | No row | No row | Outstanding bill |
| Partial | Settled amount | Remaining amount | No unpaid row |
| Full | Fully settled amount | No row | No row |

Draft records remain separately identified.

### Farmer Cards

| State | Card 01 — Paid | Card 02 — Remaining | Card 03 — Unpaid |
|---|---|---|---|
| Unpaid | No row | No row | Outstanding bill |
| Partial | Settled amount | Remaining amount | No unpaid row |
| Full | Fully settled amount | No row | No row |

Unissued source entitlements remain separately identified.

### Requirements

- Use authoritative settlement states.
- Preserve original bill IDs.
- Preserve original document numbers.
- Refresh immediately after confirmed local commit.
- Preserve Dashboard search filters.
- Preserve focus and scroll where practical.
- Prevent duplicate financial presentation.

### Important

A partially settled bill may appear in two cards.

Both rows must reference the same bill ID.

Do not count the same bill twice
in distinct bill-count summaries.

Credit-funded settlements and advance-funded settlements
must not be misrepresented as new cash movements.

---

## 50. Buyer Credit and Farmer Advance Presentation

Display available credits and advances separately
from individual bill obligations.

### Buyer Example

    Total Outstanding Bills: Rs.30,000

    Available Buyer Credit: Rs.5,000

Do not display every bill as partially settled
because an unallocated credit exists.

### Farmer Example

    Total Outstanding Farmer Bills: Rs.80,000

    Available Unallocated Advance: Rs.20,000

Do not automatically reduce every farmer bill balance.

### Requirements

- Distinguish available funds from applied funds.
- Display bill-specific balances separately.
- Display the authoritative account net position
  where the existing service supports it.
- Do not mix gross obligations and net account balances.
- Do not double-count the same credit or advance.

Preserve existing financial terminology
and report definitions.

---

## 51. Temporary Party Settlement Compatibility

Where temporary financial identities are supported,
allow existing authorized settlement workflows
using their stable financial identity.

### Example

    Buyer: KA.

    Previous Outstanding: Rs.5,000

    Received Today: Rs.3,000

Expected:

    Remaining Outstanding: Rs.2,000

The same temporary buyer identity
must retain the original bill references.

### Requirements

- Resolve the stable temporary identity.
- Preserve historical codes.
- Retrieve authorized financial history.
- Preserve the original ledger relationships.
- Prevent duplicate permanent or temporary identities.
- Preserve tenant scope.

If temporary financial settlement is unsupported,
keep the operation unavailable.

Do not create unlinked payment records.

Do not register a fake permanent party.

---

## 52. Account Statements and Outstanding Balances

Reuse the existing Phase 28 financial statements.

After successful settlement, verify:

- Buyer statement.
- Farmer statement.
- Bill-specific outstanding balance.
- Account-level balance.
- Available buyer credit.
- Available farmer advance.
- Payment allocations.
- Original source document references.
- Running balance.
- Relevant payment method totals.

### Statement Requirements

Distinguish:

- New sale.
- Farmer entitlement.
- Buyer receipt.
- Farmer payout.
- Buyer credit creation.
- Buyer credit application.
- Farmer advance payout.
- Farmer advance application.
- Cheque handover.
- Existing reversals and adjustments.

Do not classify an internal allocation
as an additional cash transaction.

Preserve historical statements.

The redesigned History and Reports interfaces
belong to later phases.

---

## 53. Financial Report Compatibility

Verify existing financial reports against
the authoritative payment and allocation records.

Relevant existing reports may include:

- Buyer outstanding balances.
- Farmer outstanding balances.
- Buyer receipt activity.
- Farmer payment activity.
- Cash movement.
- Bank movement.
- Cheque registers.
- Available credits.
- Available advances.
- Sales and commission reports.

### Requirements

- Settlement must not create new vegetable sales.
- Settlement must not create new commission.
- Credit application must not create new cash income.
- Advance application must not create new cash expense.
- Cheque handover must follow its existing classification.
- All reports must reconcile at a matching cutoff.

Do not redesign financial reports during Phase 43H.

New Billing Staff report workflows belong to Phase 43L.

---

## 54. Keyboard and Popup Behaviour

Preserve Phase 43B, 43E, 43F and 43G keyboard contracts.

### Keyboard Mapping

| Key | Function |
|---|---|
| F10 | Existing Buyer Bill navigation |
| F9 | Existing Farmer Bill navigation |
| Enter | Confirm field or move to financial preview |
| Arrow Up | Navigate supported rows or suggestions |
| Arrow Down | Navigate supported rows or suggestions |
| Space | Toggle selected bill or credit checkbox |
| Tab | Move to next accessible control |
| Shift + Tab | Move backwards |
| Esc | Close deepest active UI layer first |

### Payment Field Behaviour

When opening an eligible unpaid or partially settled bill
from the Dashboard:

- Focus the applicable payment amount field,
  where authorization permits.
- Preserve the exact bill context.
- Allow keyboard entry of the amount.
- Move to the authoritative preview.
- Require explicit financial confirmation.

### Enter Safety

Entering an amount and pressing Enter
must not immediately post an unreviewed payment.

Enter must move to the appropriate preview
or explicit confirmation action.

Repeated Enter must not create duplicate payments.

### F10 Safety

F10 must not silently commit financial payment input.

Preserve the existing Buyer Bill draft save-and-close contract.

Resolve unsaved payment input separately
using an appropriate close guard.

### Cashier Protection

Inspect the existing:

    billing-shortcuts.ts

Preserve existing Ctrl-based shortcuts.

Do not globally redefine Cashier keyboard behaviour.

---

## 55. Maximum Three-Stage User Flows

All normal successful settlement workflows
must remain within three navigation stages.

### U07 — Buyer Partial or Full Payment

    Dashboard → Buyer Bill / Allocation → Confirm Receipt

### U08 — Buyer Bill-to-Bill

    Buyer Bill → Select Bills and Allocations → Confirm + Receipt

### U09 — Current Bill and Overpayment

    Buyer Bill → Enter Amount and Excess Treatment → Confirm

### U10 — Apply Existing Buyer Credit

    Buyer Bill → Select Available Credit → Confirm Application

### U13 — Farmer Partial or Full Payment

    Dashboard → Farmer Bill / Payment → Confirm + Print

### U14 — Farmer Bill-to-Bill

    Farmer Bill → Select Bills and Allocations → Confirm

### U15 — Unallocated Farmer Advance

    F9 / Farmer → Enter Advance Details → Confirm

### U16 — Apply Farmer Advance

    Farmer Bill → Select Advance and Allocation → Confirm

### U17 — Cheque Handover

    Farmer Bill → Cheque Details and Handover → Confirm

All information entry and review must remain
within the existing popup workspace.

Do not bypass required financial validation
to satisfy the three-stage requirement.

---

## 56. Offline and Multi-Terminal Behaviour

Preserve the existing offline-first architecture.

### 56.1 Internet Unavailable

When the authoritative local host remains available
and existing financial authorization permits:

- Buyer payments remain available.
- Farmer payments remain available.
- Bill allocations remain available.
- Eligible credit applications remain available.
- Eligible advance applications remain available.
- Supported cheque handover remains available.
- Local printing remains available.
- Synchronization events remain pending.

Do not bypass existing online-only restrictions.

### 56.2 LAN Host Unavailable

When the terminal loses access to the authoritative host:

- Disable financial posting.
- Preserve entered information.
- Display the actual connection error.
- Do not create terminal-only financial records.
- Do not consume credits or advances locally.
- Do not mark cheques as handed over locally.

### 56.3 Host Reconnection

After reconnecting:

- Revalidate staff authorization.
- Revalidate device authorization.
- Refresh financial readiness.
- Resolve uncertain operation outcomes.
- Refresh bill balances.
- Refresh available credit and advance amounts.
- Require a new confirmation where values changed.

Do not blindly resubmit a financial transaction.

---

## 57. Recovery and Maintenance Restrictions

Preserve existing financial readiness rules.

Inspect the existing monitoring contracts,
including restrictions such as:

    recovery_maintenance

Block affected financial writes when:

- Database financial writes are unsafe.
- Recovery maintenance is active.
- Staff authorization is invalid.
- Device authorization is invalid.
- Financial document continuation is unsafe.
- Existing service readiness prohibits settlement.

Display the actual restriction reason.

Do not bypass recovery restrictions.

Do not modify host-replacement security policies.

---

## 58. Database and Migration Safety

Prefer the existing payment, allocation,
credit, advance and cheque schema.

Potential compatibility requirements include:

- Explicit allocation relationships.
- Credit source references.
- Advance source references.
- Excess-money treatment.
- Financial operation identity.
- Balance concurrency references.
- Cheque handover metadata.
- Required financial document references.

These are conceptual requirements.

Do not automatically create new tables or columns.

### Migration Requirements

- Use the next available migration version.
- Preserve all existing buyer bills.
- Preserve all existing farmer bills.
- Preserve existing payments.
- Preserve existing allocations.
- Preserve existing credits.
- Preserve existing advances.
- Preserve existing cheque records.
- Preserve opening balances.
- Preserve existing financial ledgers.
- Preserve document counters.
- Preserve pending outbox events.
- Preserve existing audit history.
- Preserve backup and recovery compatibility.

Do not reset the database.

Do not introduce destructive migrations.

Do not rewrite historical financial records
to match the new UI.

---

## 59. Local Service Contracts

Reuse existing authorized financial services.

Conceptual operation responsibilities:

| Operation | Responsibility |
|---|---|
| Read buyer obligations | Retrieve authoritative buyer balances |
| Read farmer obligations | Retrieve authoritative farmer balances |
| Read available credits | Retrieve eligible buyer credits |
| Read available advances | Retrieve eligible farmer advances |
| Preview settlement | Validate proposed financial plan |
| Receive buyer payment | Post authorized buyer receipt |
| Apply buyer credit | Consume existing eligible credit |
| Pay farmer | Post authorized payout |
| Record farmer advance | Create authorized advance payout |
| Apply farmer advance | Allocate existing advance |
| Prepare cheque | Use existing supported cheque lifecycle |
| Confirm cheque handover | Post approved handover settlement |
| Resolve operation | Retrieve original committed result |
| Read financial document | Retrieve receipt or payment document |
| Print document | Request authorized print |
| Retry print | Retry appropriate existing print job |

Use actual repository naming conventions.

### Conceptual Settlement Request

    {
      partyId,
      partyType,
      paymentMethod,
      newMoneyAmount,
      selectedAllocations,
      selectedCreditApplications,
      selectedAdvanceApplications,
      excessMoneyTreatment,
      chequeDetails,
      expectedFinancialReferences,
      operationId
    }

This is an illustrative contract.

Use operation-specific existing request schemas.

Do not force unrelated payment modes
into one unsafe generic API.

### Conceptual Settlement Result

    {
      operationId,
      financialTransactionId,
      documentReference,
      newMoneyMovement,
      appliedAllocations,
      creditEffects,
      advanceEffects,
      chequeEffects,
      resultingBillBalances,
      resultingAvailableFunds
    }

Return only information authorized
for the current staff operation.

---

## 60. Cloud Synchronization Compatibility

Reuse the existing local outbox
and cloud ingestion architecture.

### Requirements

- Preserve financial transaction IDs.
- Preserve original bill IDs.
- Preserve original T and F numbers.
- Preserve allocation relationships.
- Preserve credit and advance source references.
- Preserve cheque handover information.
- Preserve payment method classification.
- Preserve required event ordering.
- Preserve idempotent ingestion.
- Preserve tenant isolation.
- Preserve pending synchronization events.

A successful local financial commit
must remain valid when cloud synchronization fails.

### Reconciliation

After synchronization, verify:

- Buyer balances.
- Farmer balances.
- Receipt totals.
- Payout totals.
- Credit availability.
- Advance availability.
- Cheque state.
- Cash and bank totals.
- Allocation relationships.

Do not create another local payment
to retry cloud synchronization.

Do not send unsupported event types to production.

Update compatible financial readers
before activating new persisted financial contracts.

---

## 61. Backup and Recovery Compatibility

Verify that existing backups preserve:

- Buyer receipts.
- Farmer payouts.
- Bill allocations.
- Buyer credits.
- Farmer advances.
- Advance applications.
- Credit applications.
- Cheque records.
- Cheque handover metadata.
- Financial operation references.
- Financial documents.
- Existing opening balances.
- Pending outbox events.
- Relevant document counters.

### Restore Verification

After restoring an isolated development backup:

- Original financial references remain valid.
- Buyer outstanding balances reconcile.
- Farmer outstanding balances reconcile.
- Available credits remain correct.
- Available advances remain correct.
- Cheque states remain correct.
- Existing payment operations are not duplicated.
- Document numbering remains safe.

Respect existing cloud-ahead recovery restrictions.

Do not perform destructive restore testing
against production financial records.

---

## 62. Cashier and Legacy Compatibility

Preserve all existing Cashier functionality.

Verify:

- Existing Cashier Dashboard.
- Existing Cashier navigation.
- Existing Cashier keyboard shortcuts.
- Existing Cashier permissions.
- Existing receipt workflows.
- Existing payout workflows.
- Existing allocation workflows.
- Existing advance workflows.
- Existing cheque workflows.
- Existing account statements.
- Existing printing functionality.
- Existing service request behaviour.

### Shared Financial Service Changes

When extending shared services:

- Preserve valid legacy requests.
- Preserve existing financial results.
- Preserve existing payment semantics.
- Preserve existing financial authorization.
- Introduce explicit compatible boundaries where necessary.
- Reject unsafe incompatible requests.

Do not create a separate Billing Staff ledger.

### Feature Flag OFF

When the new workspace is disabled:

- Existing authorized screens remain available.
- Existing posted payments remain accessible.
- Existing financial records remain intact.
- Existing Cashier functionality remains operational.

The feature flag must not be the only
financial security or compatibility boundary.

---

## 63. Common UI States

Reuse Phase 43B common UI components.

| State | Expected Behaviour |
|---|---|
| Loading Bills | Disable confirmation until data is available |
| No Outstanding Bills | Display appropriate empty state |
| Allocation Ready | Display authoritative eligible obligations |
| Invalid Amount | Preserve input and explain validation error |
| Overpayment | Require explicit excess treatment |
| Insufficient Credit | Reject unavailable credit application |
| Insufficient Advance | Reject unavailable advance application |
| Preview Loading | Disable confirmation |
| Preview Ready | Display authoritative settlement plan |
| Stale Balance | Refresh and require new review |
| Posting | Prevent duplicate submission |
| Posted | Display confirmed financial result |
| Partially Paid | Display authoritative remaining balance |
| Fully Paid | Prevent additional bill allocation |
| Cheque Prepared | Do not treat as handed over |
| Handover Required | Require actual physical confirmation |
| Print Pending | Display existing print status |
| Print Failed | Offer safe print retry |
| Forbidden | Explain authorization restriction |
| Host Unavailable | Disable durable financial operations |
| Maintenance | Display existing readiness restriction |
| Unknown Outcome | Resolve original operation |
| Sync Pending | Preserve local financial commit |

Do not display unavailable balances as confirmed zero values.

Do not show a payment as successful
before the financial commit is confirmed.

---

## 64. Audit Requirements

Reuse existing financial audit conventions.

For each applicable settlement operation, preserve:

- Stall identity.
- Staff identity.
- Device identity.
- Party identity.
- Party type.
- Financial operation ID.
- Financial transaction ID.
- Original bill or obligation references.
- Original document numbers.
- Previous balances.
- Allocated amounts.
- Resulting balances.
- Payment method.
- Actual new money movement.
- Credit source reference.
- Advance source reference.
- Excess-money treatment.
- Cheque details.
- Physical handover confirmation.
- Working date.
- Transaction timestamp.
- Applicable financial document reference.

Use existing timestamp conventions.

Where required by the design, display:

    YYYY-MM-DD HH:mm:ss

Preserve the original financial audit history.

Do not expose secrets or unnecessary personal information.

Do not invent physical payment or handover confirmations.

---

## 65. Financial Safety Invariants

Phase 43H must guarantee:

1. One logical receipt creates one financial receipt operation.
2. One logical payout creates one financial payout operation.
3. All bill allocations use stable obligation IDs.
4. Only selected obligations receive allocations.
5. Unchecked bills remain unchanged.
6. No allocation exceeds the eligible outstanding balance.
7. No credit application exceeds available credit.
8. No advance application exceeds available advance.
9. Existing buyer credit cannot be consumed twice.
10. Existing farmer advance cannot be consumed twice.
11. Buyer overpayment requires an explicit treatment.
12. Original bill principal amounts remain unchanged.
13. Original T and F numbers remain unchanged.
14. Partial settlement does not create a replacement bill.
15. Buyer receipt does not automatically pay the farmer.
16. Farmer payment does not create a buyer receipt.
17. Farmer payment does not duplicate the entitlement.
18. Settlement does not create new commission.
19. Existing credit application creates no new cash inflow.
20. Existing advance application creates no new cash outflow.
21. Unallocated advance remains separate from bill allocation.
22. Prepared cheque does not reduce liability before handover.
23. Confirmed cheque handover reduces liability only once.
24. Cheque handover is not treated as cash payment.
25. Failed transactions leave no partial financial effects.
26. Concurrent transactions cannot oversettle obligations.
27. Unknown outcomes do not cause duplicate posting.
28. Print retry cannot duplicate a financial transaction.
29. Sync retry cannot duplicate a financial transaction.
30. Existing Cashier functionality remains protected.
31. Unauthorized operations are rejected.
32. Tenant isolation remains effective.

Use these invariants in automated financial regression tests.

---

## 66. User Flow Mapping

| ID | Functionality | Layout | Phase |
|---|---|---|---|
| U07 | Buyer partial/full receipt | B/A/D | 43H |
| U08 | Buyer Bill-to-Bill | B/A | 43H |
| U09 | Current bill and overpayment | B/A | 43H |
| U10 | Apply existing buyer credit | B/A | 43H |
| U13 | Farmer partial/full payment | F/A/D | 43H |
| U14 | Farmer Bill-to-Bill | F/A | 43H |
| U15 | Unallocated farmer advance | F/A | 43H |
| U16 | Apply existing advance | F/A | 43H |
| U17 | Farmer cheque handover | F/A | 43H |

### Deferred User Flows

| ID | Functionality | Target Phase |
|---|---|---|
| U18 | Finalized bill correction | 43I |
| U19 | Bill cancellation | 43I |
| U20 | Payment reversal | 43I |
| U21 | Enhanced reprint | 43I |
| U23–U27 | Physical returns | 43J |
| U28–U30 | Later refunds, resale and disposal | 43K |
| U31–U34 | History, statements, reports and print settings | 43I/43L |
| U47 | Daily expenses | 43L |

Phase 43H completes U07–U10 and U13–U17
within the approved implementation scope.

Do not mark blocked financial functionality as complete.

---

## 67. Required Development Order

### Step 01 — Verify Dependencies

- Inspect Phase 43F implementation.
- Inspect Phase 43G implementation.
- Verify issued T and F bills.
- Verify authoritative balances.
- Review Phase 43A decisions.
- Review existing financial permissions.

### Step 02 — Inspect Existing Financial Services

- Buyer receipts.
- Farmer payouts.
- Allocations.
- Credits.
- Advances.
- Cheques.
- Statements.
- Financial documents.
- Existing transaction boundaries.

### Step 03 — Implement Reusable Layout A

- Bill selection.
- Allocation input.
- Authoritative previews.
- Before and after balances.
- Payment method selection.
- Financial confirmation.

### Step 04 — Implement Buyer Settlement

- Partial payment.
- Full payment.
- Bill-to-Bill allocation.
- Current-bill-only settlement.

### Step 05 — Implement Buyer Credit Workflows

- Immediate overpayment return.
- Retained overpayment credit.
- Existing credit application.
- Combined receipt and credit allocation.

### Step 06 — Implement Farmer Settlement

- Partial payment.
- Full payment.
- Bill-to-Bill allocation.
- Current-bill-only settlement.

### Step 07 — Implement Farmer Advance Workflows

- Unallocated advance payout.
- Available advance lookup.
- Advance application.
- Combined advance application and new payout.

### Step 08 — Implement Cheque Handover

- Existing cheque details.
- Leading-zero preservation.
- Existing cheque lifecycle.
- Physical handover confirmation.
- Appropriate financial allocation.

### Step 09 — Integrate Documents and Printing

- Buyer receipt.
- Farmer payment document.
- Advance document.
- Cheque document.
- Existing print-job retry.

### Step 10 — Integrate Dashboard and Statements

- Buyer settlement cards.
- Farmer settlement cards.
- Original bill references.
- Available credits and advances.
- Authoritative account reconciliation.

### Step 11 — Verify Financial Safety

- Idempotency.
- Concurrent payment protection.
- Concurrent credit consumption.
- Concurrent advance consumption.
- Transaction rollback.
- Unknown outcomes.
- Authorization.
- Recovery restrictions.

### Step 12 — Verify Compatibility

- Existing Cashier functionality.
- Existing financial reports.
- Synchronization.
- Backup and recovery.
- Existing payment reversals.

### Step 13 — Test and Validate

- Execute Phase 43H tests.
- Execute affected existing regression tests.
- Update the traceability matrix.
- Record remaining blockers.
- Establish readiness for Phase 43I.

---

## 68. Phase 43H Test Cases

Use a dedicated development or QA stall.

Use synthetic financial records.

Do not test destructive financial scenarios
against production records.

Preserve existing master roadmap test IDs where applicable.

Map these detailed cases into the existing test tracker.

### H01 — Buyer Partial Payment (U07)

Fixture:

    Buyer Bill: Rs.100,000
    Received Today: Rs.80,000

Expected:

    Settled: Rs.80,000
    Outstanding: Rs.20,000

Verify:

- One receipt.
- Correct allocation.
- Original T number.
- Correct Dashboard partial-settlement cards.
- No automatic farmer payout.

---

### H02 — Buyer Full Payment (U07)

Fixture:

    Original Bill: Rs.100,000
    Previously Settled: Rs.80,000
    New Receipt: Rs.20,000

Expected:

    Total Settled: Rs.100,000
    Outstanding: Rs.0
    Status: Fully Paid

Verify:

- Remaining card row disappears.
- Original T number remains unchanged.
- Additional bill-specific allocation is rejected.

---

### H03 — Buyer Bill-to-Bill (U08)

Fixture:

    Previous Bill Outstanding: Rs.20,000
    Current Bill Outstanding: Rs.10,000
    Received Today: Rs.25,000

Allocate:

    Previous Bill: Rs.20,000
    Current Bill: Rs.5,000

Expected:

    Previous Outstanding: Rs.0
    Current Outstanding: Rs.5,000

Verify:

- One logical receipt.
- Correct allocation relationships.
- Original bill references.
- No duplicate cash movement.

---

### H04 — Current Buyer Bill Only (U09)

Fixture:

    Previous Bill Outstanding: Rs.20,000
    Current Bill Outstanding: Rs.10,000
    Received Today: Rs.7,000

Leave previous bill unchecked.

Expected:

    Previous Outstanding: Rs.20,000
    Current Outstanding: Rs.3,000

No allocation reaches the unchecked bill.

---

### H05 — Buyer Excess Returned Immediately (U09)

Fixture:

    Outstanding: Rs.10,000
    Money Provided: Rs.12,000
    Excess Returned: Rs.2,000

Expected:

    Outstanding: Rs.0
    Net Cash Increase: Rs.10,000
    New Credit: Rs.0

Verify the existing receipt and change-return
representation reconciles correctly.

---

### H06 — Buyer Excess Retained as Credit (U09)

Fixture:

    Outstanding: Rs.10,000
    Received: Rs.12,000

Select Keep as Buyer Credit.

Expected:

    Outstanding: Rs.0
    Available New Credit: Rs.2,000
    Net Cash Increase: Rs.12,000

Verify credit source linkage and duplicate protection.

---

### H07 — Apply Existing Buyer Credit (U10)

Fixture:

    Bill Outstanding: Rs.5,000
    Available Credit: Rs.2,000

Apply:

    Rs.2,000

Expected:

    Outstanding: Rs.3,000
    Available Credit: Rs.0
    New Cash Received: Rs.0

Verify credit is consumed once.

---

### H08 — Combined Buyer Receipt and Credit

Fixture:

    Outstanding: Rs.10,000
    Credit Applied: Rs.3,000
    New Receipt: Rs.5,000

Expected:

    Outstanding: Rs.2,000
    Total Settlement: Rs.8,000
    New Cash Received: Rs.5,000

Verify financial statement and cash reconciliation.

---

### H09 — Farmer Partial Payment (U13)

Fixture:

    Farmer Entitlement: Rs.200,000
    Payout: Rs.50,000

Expected:

    Settled: Rs.50,000
    Remaining: Rs.150,000

Verify:

- Original F number.
- Correct Dashboard partial-settlement cards.
- No duplicate farmer entitlement.
- No replacement farmer bill.

---

### H10 — Farmer Full Payment (U13)

Fixture:

    Original Entitlement: Rs.200,000
    Previously Settled: Rs.50,000
    New Payout: Rs.150,000

Expected:

    Total Settled: Rs.200,000
    Remaining: Rs.0

Verify fully paid status and preservation
of the original F number.

---

### H11 — Farmer Bill-to-Bill (U14)

Fixture:

    Previous F Bill Outstanding: Rs.150,000
    Current F Bill Outstanding: Rs.80,000
    New Payout: Rs.180,000

Allocate:

    Previous Bill: Rs.150,000
    Current Bill: Rs.30,000

Expected:

    Previous Remaining: Rs.0
    Current Remaining: Rs.50,000

Verify both original F references remain unchanged.

---

### H12 — Unallocated Farmer Advance (U15)

Fixture:

    Farmer Advance: Rs.20,000
    Method: Cash
    Selected Bills: None

Expected:

    New Cash Payout: Rs.20,000
    Available Advance: Rs.20,000
    New Farmer Bill: None

Verify no individual bill balance changes
without an allocation.

---

### H13 — Apply Existing Farmer Advance (U16)

Fixture:

    Farmer Bill Outstanding: Rs.100,000
    Available Advance: Rs.20,000

Apply:

    Rs.20,000

Expected:

    Remaining Payable: Rs.80,000
    Remaining Advance: Rs.0
    New Cash Payout: Rs.0

Verify no second cash payout is created.

---

### H14 — Combined Advance and Farmer Payment

Fixture:

    Farmer Entitlement: Rs.9,500
    Advance Applied: Rs.1,000
    New Payout: Rs.500

Expected:

    Total Settlement: Rs.1,500
    Remaining Payable: Rs.8,000
    New Cash Payout: Rs.500

Verify advance and payout effects separately.

---

### H15 — Farmer Cheque Preparation (U17)

Fixture:

    Farmer Outstanding: Rs.50,000
    Cheque Amount: Rs.30,000
    Cheque Number: 001234

Enter cheque details without confirming handover.

Expected:

    Remaining Payable: Rs.50,000

Verify:

- Leading zeros remain preserved.
- No completed settlement is posted.
- No physical handover is fabricated.

---

### H16 — Farmer Cheque Handover (U17)

Use the previous prepared cheque.

Confirm actual physical handover
using the approved test workflow.

Expected:

    Cheque Allocation: Rs.30,000
    Remaining Farmer Payable: Rs.20,000

Verify:

- Correct bank information.
- Correct cheque number.
- Correct cheque date.
- Correct handover date.
- Original F reference.
- No duplicate liability reduction.
- No physical cash outflow is recorded.

---

### H17 — Duplicate Cheque Handover

Attempt to repeat the same confirmed handover.

Expected:

- Original cheque operation is resolved safely.
- Farmer payable remains unchanged after retry.
- No duplicate payment or allocation is created.

---

### H18 — Duplicate Buyer Receipt

Submit a valid receipt.

Repeat the same request using the same operation ID.

Expected:

- One logical receipt.
- One financial movement.
- One set of allocations.
- Original document reference remains unchanged.

---

### H19 — Duplicate Farmer Payout

Submit a valid farmer payout.

Repeat the same operation.

Expected:

- One logical payout.
- One financial movement.
- No duplicate allocations.
- No duplicate advance.

---

### H20 — Concurrent Bill Settlement

Fixture:

    Outstanding: Rs.10,000

Terminal A attempts:

    Rs.8,000

Terminal B attempts:

    Rs.8,000

Expected:

- First valid operation commits.
- Remaining outstanding becomes Rs.2,000.
- Incompatible second allocation is rejected.
- New review is required.

---

### H21 — Concurrent Buyer Credit Application

Fixture:

    Available Credit: Rs.5,000

Both terminals attempt to consume Rs.5,000.

Expected:

- Only one full application succeeds.
- Remaining credit becomes Rs.0.
- No duplicate settlement exists.

---

### H22 — Concurrent Farmer Advance Application

Fixture:

    Available Advance: Rs.20,000

Both terminals attempt to apply Rs.15,000.

Expected:

- First valid application succeeds.
- Remaining advance becomes Rs.5,000.
- Incompatible second application is rejected.
- No duplicate payout is created.

---

### H23 — Invalid Allocation Validation

Attempt:

- Negative payment.
- Negative allocation.
- Unsupported zero-value receipt.
- Allocation above outstanding balance.
- Allocation above available funds.
- Credit application above available credit.
- Advance application above available advance.
- Allocation to another party.
- Allocation to another stall.
- Allocation to a fully settled obligation.
- Unsupported cheque state.

Expected:

- Invalid operations are rejected.
- No partial financial effects remain.
- Original balances remain unchanged.

---

### H24 — Stale Financial Preview

Prepare a valid allocation preview.

Change the balance through another authorized terminal.

Attempt to confirm the old preview.

Expected:

- Stale financial state is detected.
- Latest balances are retrieved.
- Operator input is preserved.
- Fresh confirmation is required.

---

### H25 — Financial Transaction Rollback

Use existing financial failure-injection tests.

Simulate failures during:

- Receipt creation.
- Payout creation.
- Allocation creation.
- Credit creation.
- Credit consumption.
- Advance creation.
- Advance consumption.
- Cheque handover.
- Audit or outbox persistence.

Expected:

- Atomic operations leave no partial financial effects.
- No incorrect balance remains.
- No uncommitted financial event is synchronized.

---

### H26 — Unknown Financial Outcome

Simulate connection loss after a financial commit
but before Desktop receives the result.

Reconnect and resolve the same operation ID.

Expected:

- Original committed result is recovered.
- No second receipt or payout is created.
- Original document reference is preserved.
- Dashboard reflects authoritative balances.

---

### H27 — Receipt Print Failure

Post a valid buyer receipt.

Simulate printer failure.

Restore the printer and retry printing.

Expected:

- Receipt remains successfully posted.
- Buyer balance remains correct.
- Retry does not post another receipt.
- Original financial document is reused.

---

### H28 — Farmer Payment Print Failure

Post a valid farmer payout.

Simulate printer failure.

Restore the printer and retry printing.

Expected:

- Farmer payment remains committed.
- Original F bill remains unchanged.
- No additional payout is created.
- Existing print job or document is reused.

---

### H29 — Buyer Finalization and Receipt Failure

Finalize a valid buyer draft.

Simulate failure of a separate receipt operation.

Expected:

- Buyer Bill remains posted.
- Original T number remains unchanged.
- Outstanding reflects committed settlements only.
- Receipt may be retried safely.
- Buyer finalization is not repeated.

---

### H30 — Farmer Issuance and Payment Failure

Issue a valid farmer bill.

Simulate failure of a separate payout operation.

Expected:

- Farmer Bill remains issued.
- Original F number remains unchanged.
- Original entitlement is not duplicated.
- Payment may be retried independently.

---

### H31 — Opening Balance Settlement

Prepare an existing supported opening obligation.

Allocate an authorized payment.

Expected:

- Original opening-balance reference is preserved.
- Account balance updates correctly.
- No fake T or F bill is created.
- Existing ledger semantics remain correct.

---

### H32 — Temporary Party Settlement

Execute successful financial settlement only
when temporary identity linkage is supported.

Verify:

- Original temporary identity remains stable.
- Original bill references remain preserved.
- Correct payment or allocation is created.
- No orphan financial relationship exists.

If unsupported, verify safe rejection
and record positive integration as BLOCKED.

---

### H33 — Permission Boundary

Sign in without the relevant financial capability.

Attempt:

- Buyer receipt.
- Farmer payout.
- Credit application.
- Advance payout.
- Advance application.
- Cheque handover.
- Financial document printing.

Expected:

- Unauthorized actions are rejected.
- Direct service requests are also rejected.
- Feature flags do not grant authorization.
- No unauthorized financial record is created.

---

### H34 — Tenant Isolation

Attempt to allocate payment using
another stall's financial records.

Expected:

- Cross-stall requests are rejected.
- No unauthorized balances are exposed.
- No cross-stall allocation occurs.

---

### H35 — Internet Offline Financial Settlement

Disconnect internet while maintaining access
to the authoritative local host.

Execute approved locally supported settlement operations.

Expected:

- Authorized local settlement remains available.
- Financial results commit locally.
- Synchronization remains pending.
- Later synchronization does not duplicate transactions.

---

### H36 — LAN Host Failure and Recovery Restrictions

Disconnect the terminal from the local host.

Attempt a financial operation.

Restore connectivity.

Apply an existing isolated recovery restriction.

Expected:

- Unsafe financial writes remain blocked.
- Input remains protected.
- Unknown outcomes resolve safely.
- Recovery restrictions remain effective.

---

### H37 — Dashboard Reconciliation

Prepare:

- Unpaid buyer bill.
- Partial buyer bill.
- Fully paid buyer bill.
- Unpaid farmer bill.
- Partial farmer bill.
- Fully paid farmer bill.

Verify all six Dashboard cards.

Expected:

- Correct authoritative amounts.
- Correct financial statuses.
- Original bill identifiers.
- No duplicate distinct bill counts.
- No unallocated credit or advance
  incorrectly presented as bill settlement.

---

### H38 — Financial Statement Reconciliation

Execute:

- Buyer receipt.
- Buyer credit creation.
- Buyer credit application.
- Farmer payout.
- Farmer advance.
- Farmer advance application.
- Farmer cheque handover.

Compare financial statements and report totals.

Expected:

- Cash and bank movements reconcile.
- Credit application creates no new cash inflow.
- Advance application creates no new cash outflow.
- Cheque state is represented correctly.
- Original bill principal amounts remain unchanged.

---

### H39 — Synchronization Compatibility

Post synthetic financial transactions.

Synchronize through the existing outbox worker.

Retry synchronization.

Expected:

- Each logical transaction is ingested once.
- Allocation relationships remain intact.
- Local and cloud balances reconcile.
- Credits and advances remain consistent.
- Original bill references remain preserved.

---

### H40 — Backup and Restore

Create a development backup containing:

- Buyer receipts.
- Farmer payouts.
- Allocations.
- Credits.
- Advances.
- Cheque handovers.

Restore into an isolated environment.

Expected:

- Existing financial references remain valid.
- Available funds remain correct.
- Outstanding balances reconcile.
- Duplicate posting protection remains effective
  within the approved recovery contract.

---

### H41 — Cashier and Feature Flag Regression

Enable the Billing Staff workspace.

Execute approved Phase 43H workflows.

Sign in as Cashier.

Verify existing financial workflows and shortcuts.

Disable the Billing Staff feature flag.

Expected:

- Existing Cashier behaviour remains unchanged.
- Existing legacy financial requests remain compatible.
- Posted financial records remain available.
- Feature flag OFF preserves the original application.

---

### H42 — Keyboard and Duplicate Submission

Enter a valid payment amount.

Press Enter to reach the financial preview.

Confirm once and hold Enter briefly.

Expected:

- No payment is posted before explicit confirmation.
- Exactly one financial operation is created.
- No duplicate financial document is created.
- Focus behaviour remains correct.

---

### H43 — No Unrelated Financial Effects

Record the current synthetic financial baseline.

Execute approved Phase 43H settlement operations.

Verify:

- No new vegetable sale.
- No new farmer entitlement.
- No new commission posting.
- No new T number from ordinary settlement.
- No new F number from ordinary settlement.
- No historical bill calculation changes.
- No unintended opening balance changes.

---

### H44 — Performance and Capacity

Use the established Phase 43 workload.

Measure:

- Outstanding bill lookup.
- Available credit lookup.
- Available advance lookup.
- Allocation preview.
- Receipt posting.
- Payout posting.
- Cheque handover.
- Concurrent settlement.
- Dashboard refresh.
- Financial document creation.
- Outbox processing.
- Database contention.

Expected:

- Existing performance requirements remain satisfied.
- Financial correctness remains protected under load.
- No duplicate settlement occurs.
- No uncontrolled request traffic occurs.

Record actual measurements against the existing baseline.

---

## 69. Required Regression Testing

Discover and use actual repository test commands.

Execute applicable checks:

- Lint.
- Type checking.
- Unit tests.
- Integration tests.
- Desktop build.
- Local service build.
- Shared contract tests.
- Buyer finalization tests.
- Farmer bill issuance tests.
- Buyer ledger tests.
- Farmer ledger tests.
- Existing opening balance tests.
- Receipt tests.
- Payment allocation tests.
- Buyer credit tests.
- Farmer advance tests.
- Cheque lifecycle tests.
- Financial precision tests.
- Statement tests.
- Outstanding balance tests.
- Existing payment reversal tests.
- Financial report reconciliation tests.
- Print-job tests.
- Idempotency tests.
- Transaction rollback tests.
- LAN concurrency tests.
- Authorization tests.
- Tenant isolation tests.
- Database migration tests.
- Synchronization tests.
- Backup and recovery tests.
- Existing Cashier regression tests.
- Applicable Phase 41–43 performance tests.

Do not change existing test expectations
merely to hide a regression.

Record pre-existing failures separately
from newly introduced failures.

---

## 70. Simple Developer Smoke Test

This smoke test verifies the minimum development
foundation before starting Phase 43I.

It does not replace full Phase 43H acceptance.

### Setup

1. Start the local stall service.
2. Apply required migrations using existing startup commands.
3. Enable the Billing Staff workspace:

       $env:POLIVO_BILLING_STAFF_WORKSPACE = "1"

4. Start or restart Desktop.
5. Sign in using an authorized local staff identity.
6. Verify the relevant financial capabilities.
7. Prepare synthetic registered buyer and farmer records.
8. Prepare valid finalized buyer bills and issued farmer bills.

Use only approved financial calculation paths.

Do not grant missing permissions merely to pass the smoke test.

### Smoke 01 — Buyer Partial Payment

Prepare:

    Buyer Bill: Rs.10,000

Receive:

    Rs.8,000

Expected:

    Remaining: Rs.2,000

Verify the same T bill appears
in the appropriate received and remaining cards.

### Smoke 02 — Buyer Bill-to-Bill

Prepare:

    Previous Bill: Rs.20,000 outstanding
    Current Bill: Rs.10,000 outstanding

Receive:

    Rs.25,000

Allocate:

    Previous Bill: Rs.20,000
    Current Bill: Rs.5,000

Expected:

    Previous Remaining: Rs.0
    Current Remaining: Rs.5,000

### Smoke 03 — Buyer Overpayment and Credit

Prepare:

    Outstanding: Rs.10,000

Receive:

    Rs.12,000

Select Keep as Buyer Credit.

Expected:

    Outstanding: Rs.0
    Available Credit: Rs.2,000

Apply the Rs.2,000 to another eligible buyer bill.

Verify no additional cash receipt is created.

### Smoke 04 — Farmer Partial Payment

Prepare:

    Farmer Bill: Rs.10,000

Pay:

    Rs.4,000

Expected:

    Remaining Payable: Rs.6,000

Verify the original F number remains unchanged.

### Smoke 05 — Farmer Advance

Record:

    Advance: Rs.2,000

Expected:

    Available Advance: Rs.2,000

Apply the advance to the eligible farmer bill
with Rs.6,000 remaining.

Expected:

    Remaining Farmer Payable: Rs.4,000

    Available Advance: Rs.0

    New Cash Payout From Application: Rs.0

### Smoke 06 — Farmer Cheque

Prepare:

    Remaining Farmer Payable: Rs.4,000

    Cheque Amount: Rs.3,000

    Cheque Number: 001234

Before handover:

    Remaining Payable: Rs.4,000

After confirmed handover:

    Remaining Payable: Rs.1,000

Verify leading zeros and original F reference.

### Smoke 07 — Receipt and Payment Documents

Verify:

- Buyer receipt document.
- Farmer payment document.
- Farmer advance document.
- Cheque handover document where supported.

Test printer failure and safe retry
using existing supported test equipment.

If live printer hardware is unavailable,
record the live test as NOT RUN.

### Smoke 08 — Financial Reconciliation

Compare the test transactions with:

- Buyer statements.
- Farmer statements.
- Available buyer credit.
- Available farmer advance.
- Cash movement.
- Bank and cheque movement.
- Dashboard status cards.

Verify no duplicate money movement exists.

### Smoke Completion

Record actual results.

Return the development feature flag to OFF
when the new workspace is not being tested.

Full LAN, cloud, printer, backup and performance acceptance
must remain recorded as pending unless actually executed.

---

## 71. Full Manual QA Checklist

### Allocation Component

- [ ] Layout A is reusable.
- [ ] Layout A works inside Layout B.
- [ ] Layout A works inside Layout F.
- [ ] Dashboard remains visible behind the popup.
- [ ] Only one primary popup is active.
- [ ] Eligible bills are displayed correctly.
- [ ] Previous balances are authoritative.
- [ ] Allocations are explicitly selected.
- [ ] Resulting balances are correct.
- [ ] Unchecked bills remain unchanged.

### Buyer Payments

- [ ] Partial buyer payment works.
- [ ] Full buyer payment works.
- [ ] Buyer Bill-to-Bill works.
- [ ] Current-bill-only settlement works.
- [ ] Immediate excess-money return works.
- [ ] Retained buyer credit works.
- [ ] Existing buyer credit application works.
- [ ] Combined receipt and credit settlement works.
- [ ] Original T numbers remain unchanged.
- [ ] Buyer payment does not automatically pay farmers.

### Farmer Payments

- [ ] Partial farmer payment works.
- [ ] Full farmer payment works.
- [ ] Farmer Bill-to-Bill works.
- [ ] Current-bill-only settlement works.
- [ ] Unallocated farmer advance works.
- [ ] Existing advance application works.
- [ ] Combined advance and payout works.
- [ ] Original F numbers remain unchanged.
- [ ] Farmer entitlement is not duplicated.

### Cheques

- [ ] Cheque number preserves leading zeros.
- [ ] Bank selection works.
- [ ] Cheque date is preserved.
- [ ] Handover date is preserved.
- [ ] Physical handover confirmation is required.
- [ ] Unconfirmed cheque does not reduce liability.
- [ ] Confirmed handover reduces liability once.
- [ ] Cheque payment is not recorded as cash payment.
- [ ] Duplicate handover is prevented.

### Financial Safety

- [ ] Duplicate receipts are prevented.
- [ ] Duplicate payouts are prevented.
- [ ] Duplicate credit applications are prevented.
- [ ] Duplicate advance applications are prevented.
- [ ] Concurrent settlement is handled safely.
- [ ] Stale financial previews are rejected.
- [ ] Failed atomic operations roll back correctly.
- [ ] Unknown outcomes resolve safely.
- [ ] Credit application creates no new cash receipt.
- [ ] Advance application creates no new cash payout.
- [ ] No new commission is posted.
- [ ] No historical bill principal is modified.

### Printing

- [ ] Buyer receipts are generated correctly.
- [ ] Farmer payment documents are generated correctly.
- [ ] Advance documents are generated correctly.
- [ ] First-print farmer verification remains effective.
- [ ] Printer failure preserves committed transactions.
- [ ] Print retry does not repeat financial posting.

### Dashboard and Statements

- [ ] Buyer partial settlement appears correctly.
- [ ] Buyer fully paid status appears correctly.
- [ ] Farmer partial settlement appears correctly.
- [ ] Farmer fully paid status appears correctly.
- [ ] Original bill IDs remain unchanged.
- [ ] Available credits are presented separately.
- [ ] Available advances are presented separately.
- [ ] Statements reconcile with financial transactions.
- [ ] Existing reports reconcile.

### Security and Integration

- [ ] Existing financial capabilities are enforced.
- [ ] Only approved permission changes are introduced.
- [ ] Cashier functionalities remain unchanged.
- [ ] Cashier keyboard shortcuts remain unchanged.
- [ ] Tenant isolation remains effective.
- [ ] Offline behaviour remains correct.
- [ ] LAN failures are handled safely.
- [ ] Recovery restrictions remain effective.
- [ ] Synchronization remains compatible.
- [ ] Backup and recovery remain operational.
- [ ] Feature flag remains disabled by default.

---

## 72. Business Decision Register

Review and update the existing Phase 43A decision register.

Do not create competing decision IDs.

### Decision 01 — Role and Capability Boundary

Confirm:

- Buyer receipt authorization.
- Farmer payout authorization.
- Credit creation and application authorization.
- Advance creation and application authorization.
- Cheque handover authorization.
- Financial document printing authorization.
- Any explicitly approved Billing Staff capability changes.

### Decision 02 — Packaging Rules

Verify:

- Settlement uses existing posted bill amounts.
- Packaging rent is not recalculated during settlement.
- No new package-related accounting policy is introduced.

### Decision 03 — Financial Precision and Rounding

Verify:

- Payment precision.
- Allocation precision.
- Existing rounding adjustments.
- Remaining balance precision.
- Financial report reconciliation.

### Buyer Excess-Money Treatment

Verify:

- Existing immediate change-return contract.
- Existing credit representation.
- Non-cash excess-return support.
- Receipt and credit source linkage.

### Farmer Advance Treatment

Verify:

- Unallocated advance ledger classification.
- Advance application relationships.
- Combined advance and payout behaviour.
- Explicit excess payout handling.

### Cheque Lifecycle

Verify:

- Existing cheque preparation state.
- Physical handover state.
- Approved liability reduction timing.
- Existing cheque number uniqueness.
- Existing bank reconciliation treatment.

### Combined Financial Operations

Verify:

- Existing atomic combined operation support.
- Separate operation recovery behaviour.
- Partial success presentation.
- Safe retry boundaries.

### Temporary Financial Identity

Verify:

- Existing buyer and farmer financial identity linkage.
- Available statement support.
- Credit and advance linkage.
- Synchronization and recovery compatibility.

Do not silently invent missing financial policies.

Keep affected operations unavailable
until required decisions are approved.

---

## 73. QA Evidence Requirements

For every executed test, record:

- Test case ID.
- Related user flow ID.
- Git commit SHA.
- Environment.
- Local database migration version.
- Cloud schema version, where applicable.
- Test stall.
- Staff role and identity.
- Terminal identifier.
- Party identity.
- Original bill IDs.
- Original T and F numbers.
- Previous financial balances.
- Payment amount.
- Payment method.
- Selected allocation amounts.
- Credit references.
- Advance references.
- Cheque references.
- Financial operation ID.
- Financial transaction ID.
- Financial document reference.
- Expected financial result.
- Actual financial result.
- Relevant ledger references.
- Relevant outbox references.
- Screenshot or log reference.
- PASS / FAIL / BLOCKED / NOT RUN.
- Relevant defect or blocker.
- Retest result.

Do not mark unexecuted tests as PASS.

Distinguish:

- Automated financial domain verification.
- Service integration verification.
- Live Desktop verification.
- Live LAN verification.
- Live printer verification.
- Cloud synchronization verification.
- Backup and recovery verification.
- Full financial acceptance.

---

## 74. Required Deliverables

Follow existing repository documentation conventions.

Create or update documents equivalent to:

1. phase-43h-implementation-summary.md
2. phase-43h-bill-to-bill-allocation-contracts.md
3. phase-43h-buyer-receipts-and-credits.md
4. phase-43h-farmer-payments-and-advances.md
5. phase-43h-cheque-handover-contracts.md
6. phase-43h-financial-idempotency-and-concurrency.md
7. phase-43h-financial-reconciliation.md
8. phase-43h-test-results.md
9. phase-43h-acceptance-checklist.md

Update the existing Phase 43A traceability matrix.

Record:

- U07–U10 implementation status.
- U13–U17 implementation status.
- Existing financial services reused.
- Approved role and capability changes, if any.
- Buyer receipt integration.
- Buyer credit integration.
- Farmer payout integration.
- Farmer advance integration.
- Cheque handover integration.
- Receipt and payment document integration.
- Financial reconciliation results.
- Database migration changes.
- Synchronization changes.
- Existing Cashier compatibility.
- Remaining blockers.
- Dependencies for Phase 43I.

Use existing project trackers and ADRs
instead of creating unnecessary duplicate documentation.

---

## 75. Acceptance Criteria

Phase 43H full acceptance requires:

### Allocation Architecture

- [ ] Relevant Phase 43F dependencies are verified.
- [ ] Relevant Phase 43G dependencies are verified.
- [ ] Existing financial services are reused.
- [ ] Layout A is implemented.
- [ ] Layout A is integrated into Layout B.
- [ ] Layout A is integrated into Layout F.
- [ ] Explicit bill selection works.
- [ ] Explicit allocation amounts work.
- [ ] Authoritative settlement previews work.
- [ ] Maximum three-stage workflow is preserved.

### Buyer Settlement

- [ ] U07 is implemented and verified.
- [ ] U08 is implemented and verified.
- [ ] U09 is implemented and verified.
- [ ] U10 is implemented within available credit support.
- [ ] Buyer partial settlement is correct.
- [ ] Buyer full settlement is correct.
- [ ] Buyer Bill-to-Bill allocation is correct.
- [ ] Current-bill-only settlement is correct.
- [ ] Excess-money treatment is explicit.
- [ ] Buyer credit creation is correct.
- [ ] Buyer credit application is correct.
- [ ] Credit application creates no additional cash receipt.

### Farmer Settlement

- [ ] U13 is implemented and verified.
- [ ] U14 is implemented and verified.
- [ ] U15 is implemented and verified.
- [ ] U16 is implemented and verified.
- [ ] U17 is implemented and verified.
- [ ] Farmer partial settlement is correct.
- [ ] Farmer full settlement is correct.
- [ ] Farmer Bill-to-Bill allocation is correct.
- [ ] Farmer advance payout is correct.
- [ ] Farmer advance application is correct.
- [ ] Advance application creates no additional cash payout.
- [ ] Cheque handover follows the approved liability timing.

### Financial Integrity

- [ ] Original T and F numbers remain unchanged.
- [ ] Original bill principal amounts remain unchanged.
- [ ] No duplicate farmer entitlement is created.
- [ ] No duplicate commission is created.
- [ ] Duplicate financial posting is prevented.
- [ ] Duplicate credit consumption is prevented.
- [ ] Duplicate advance consumption is prevented.
- [ ] Concurrent settlement is handled safely.
- [ ] Unknown outcomes are recoverable.
- [ ] Failed atomic transactions leave no partial effects.
- [ ] Existing opening balances remain protected.

### Printing and Dashboard

- [ ] Financial documents use existing approved contracts.
- [ ] Payment and print statuses remain separate.
- [ ] Printer failure does not undo committed payment.
- [ ] Print retry does not duplicate financial posting.
- [ ] Dashboard settlement states are authoritative.
- [ ] Partially paid cards preserve the same original bill ID.
- [ ] Credits and advances remain distinguishable.
- [ ] Existing financial statements reconcile.

### Compatibility and Security

- [ ] Existing financial permissions remain enforced.
- [ ] Any additional capability grants are explicitly approved.
- [ ] Existing Cashier workflows remain operational.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Existing tenant isolation remains effective.
- [ ] Existing recovery restrictions remain effective.
- [ ] Required migrations are non-destructive.
- [ ] Synchronization compatibility is verified.
- [ ] Backup and recovery compatibility is verified.
- [ ] Existing financial reports reconcile.
- [ ] Applicable regression tests pass.
- [ ] Required QA evidence is recorded.
- [ ] Feature flag remains disabled by default.

### Deferred Dependencies

- [ ] Physical return credit creation remains deferred.
- [ ] Full return-credit lifecycle is assigned to 43J–43K.
- [ ] Redesigned payment reversals remain deferred to 43I.
- [ ] Unapproved financial functionality remains unavailable.
- [ ] Deferred workflows are not incorrectly marked complete.

Do not declare full Phase 43H acceptance while required
financial, authorization or compatibility checks remain blocked.

Independent development readiness may be recorded separately
from full production acceptance.

---

## 76. Completion Report

After implementing Phase 43H, provide the following report.

### Phase Status

- Implementation: COMPLETE / INCOMPLETE
- Acceptance: PASS / FAIL / BLOCKED
- Developer Smoke: PASS / FAIL / NOT RUN
- Manual QA: PASS / FAIL / NOT RUN
- Permission Readiness: READY / BLOCKED
- Financial Rollout: READY / BLOCKED
- Phase 43I Development Readiness: READY / BLOCKED

### Implementation Summary

Describe:

- Reusable allocation component.
- Buyer receipt integration.
- Buyer partial and full payments.
- Buyer Bill-to-Bill.
- Current-bill-only settlement.
- Buyer excess-money return.
- Buyer credit creation.
- Buyer credit application.
- Farmer partial and full payments.
- Farmer Bill-to-Bill.
- Unallocated farmer advances.
- Farmer advance application.
- Cheque handover.
- Financial documents.
- Print integration.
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
- Shared contracts updated.
- Database migrations.
- Synchronization changes.
- Capability matrix changes.
- Tests created or updated.

### Financial Verification

Provide actual verified results:

    Buyer Bill Number:

    Buyer Outstanding Before:

    Buyer Receipt Amount:

    Buyer Credit Applied:

    Buyer Credit Created:

    Buyer Outstanding After:

    Farmer Bill Number:

    Farmer Outstanding Before:

    Farmer New Payout:

    Farmer Advance Created:

    Farmer Advance Applied:

    Farmer Outstanding After:

    Cheque Number:

    Cheque Handover Status:

    Actual Cash Movement:

    Actual Bank Movement:

    Allocation References:

    Financial Operation IDs:

    Financial Document References:

Do not invent financial results.

### Testing Results

Provide:

- Automated tests executed.
- Manual tests executed.
- Passed tests.
- Failed tests.
- Blocked tests.
- Unexecuted tests.
- Buyer settlement results.
- Farmer settlement results.
- Credit and advance verification.
- Cheque verification.
- Financial reconciliation results.
- Duplicate posting results.
- Concurrent settlement results.
- Transaction rollback results.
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
- Buyer excess-money policy.
- Farmer advance policy.
- Cheque handover policy.
- Temporary identity settlement status.
- Approved financial posting paths.
- Blocked financial posting paths.

### Remaining Limitations

Identify:

- Existing permission restrictions.
- Unsupported financial operation modes.
- Unsupported temporary identity settlement.
- Pending return-credit lifecycle integration.
- Pending payment reversal redesign.
- Pending live LAN QA.
- Pending live printing QA.
- Pending synchronization QA.
- Pending backup and recovery QA.
- Other remaining financial blockers.

### Manual Tasks

Provide simple beginner-friendly instructions
for any manual tasks I must complete.

Include:

1. Starting the local stall service.
2. Applying required migrations.
3. Enabling the Billing Staff workspace.
4. Signing in using the intended authorized staff role.
5. Preparing registered buyer and farmer fixtures.
6. Testing buyer partial payment.
7. Testing buyer full payment.
8. Testing buyer Bill-to-Bill.
9. Testing current-bill-only settlement.
10. Testing overpayment return.
11. Testing retained buyer credit.
12. Testing existing buyer credit application.
13. Testing farmer partial payment.
14. Testing farmer full payment.
15. Testing farmer Bill-to-Bill.
16. Testing unallocated farmer advance.
17. Testing advance application.
18. Testing cheque preparation.
19. Testing physical cheque handover.
20. Checking receipt and payment documents.
21. Checking Dashboard financial states.
22. Checking account statements.
23. Checking financial reconciliation.
24. Returning the feature flag to its default OFF state.

Separate essential developer smoke checks
from complete production acceptance.

Do not request unnecessary Supabase, Clerk
or other external configuration.

---

## 77. Readiness for Phase 43I

Phase 43I will introduce the redesigned
History, Corrections, Reversals and Printing workflows.

Before starting Phase 43I, verify:

- [ ] Buyer bills can be finalized.
- [ ] Farmer bills can be issued.
- [ ] Buyer receipts can be posted through approved paths.
- [ ] Farmer payouts can be posted through approved paths.
- [ ] Original T and F numbers remain stable.
- [ ] Payment transaction IDs remain stable.
- [ ] Allocation relationships remain identifiable.
- [ ] Credit source relationships remain identifiable.
- [ ] Advance source relationships remain identifiable.
- [ ] Cheque handover references remain identifiable.
- [ ] Financial document references remain stable.
- [ ] Original financial transactions remain auditable.
- [ ] Existing reversal services have been inspected.
- [ ] Existing reversal semantics remain compatible.
- [ ] Existing financial correction services remain compatible.
- [ ] Original financial history remains protected.
- [ ] Existing financial statements reconcile.
- [ ] Relevant financial decisions are documented.
- [ ] Relevant regression tests pass.

Phase 43I must be able to inspect and reverse
the appropriate source-linked financial operations
without directly overwriting original financial records.

Do not automatically begin Phase 43I.

---

## 78. Final Instructions

Implement Phase 43H only.

Do not redesign Cashier functionalities.

Do not modify existing Cashier keyboard shortcuts.

Do not grant unapproved financial capabilities.

Do not create duplicate payment engines.

Do not create duplicate allocation engines.

Do not create duplicate financial ledgers.

Do not trust renderer-supplied financial balances.

Do not automatically allocate money to unchecked bills.

Do not silently use oldest-bill-first settlement.

Do not allocate more than the eligible outstanding amount.

Do not silently convert excess money into credit.

Do not silently convert excess farmer payment into an advance.

Do not create negative bill balances to represent overpayments.

Do not duplicate buyer credit applications.

Do not duplicate farmer advance applications.

Do not record credit application as a new cash receipt.

Do not record advance application as a new cash payout.

Do not automatically pay farmers when buyers settle bills.

Do not duplicate farmer entitlements.

Do not duplicate commission.

Do not modify historical bill calculations.

Do not allocate new T or F numbers for ordinary payments.

Do not create replacement bills for remaining balances.

Do not remove leading zeros from cheque numbers.

Do not mark cheques as handed over automatically.

Do not reduce farmer liability before approved cheque handover.

Do not confuse cheque handover with bank clearance.

Do not allow partial commits inside atomic financial operations.

Do not silently change confirmed allocation amounts.

Do not repeat a successful financial operation
to recover from an unknown response.

Do not repeat payment posting to retry printing.

Do not repeat payment posting to retry synchronization.

Do not bypass authorization or recovery restrictions.

Do not implement physical return workflows.

Do not implement the redesigned financial reversal workflows.

Do not introduce destructive database migrations.

Keep the existing system operational.

Keep the Billing Staff workspace disabled by default.

Reuse existing architecture, financial services,
components, ledgers and document contracts.

Resolve regressions before declaring completion.

After the applicable acceptance criteria have passed,
create a Phase 43H checkpoint using the project's
existing version-control conventions.

Next Phase:

43I — History, Corrections, Reversals and Printing
