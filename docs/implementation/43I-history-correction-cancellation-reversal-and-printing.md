
# Phase 43I — History, Correction, Cancellation, Reversal and Printing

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

Phase 43H introduced buyer receipts, farmer payments,
Bill-to-Bill allocations, buyer credits, farmer advances
and cheque handover.

Phase 43I implements the Billing Staff workflows for:

- Financial document history.
- Buyer and Farmer account statements.
- Finalized bill corrections.
- Finalized bill cancellations.
- Payment reversals.
- Financial document reprinting.
- Printer settings and test printing.

The objective is to allow Billing Staff to inspect and
correct existing financial transactions safely without
destroying original financial records or creating
inconsistent buyer and farmer balances.

All workflows must remain within the existing Billing Staff
Dashboard and reusable popup architecture.

Existing Cashier functionalities must remain protected.

---

## 2. Phase Definition

| Property | Description |
|---|---|
| Phase | 43I |
| Dependencies | 43F–43H |
| Existing Foundation | 21, 25–29 |
| Primary Layout | H — History and Documents |
| Correction Layout | C — Correction and Reversal |
| Printing Layout | S — Print Settings |
| Related Layouts | B, F, A, D |
| Coverage | U18–U21, U31, U34 |
| Next Phase | 43J |

Phase 43I includes financial correction and reversal operations.

All financial mutations must be performed through
the authoritative local stall service.

History queries and printing operations must not
create new financial transactions.

---

## 3. Required Reference Documents

Before implementation, review:

1. Polivo-Billing-Staff-Roadmap-43A-43M.md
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
14. Phase 43H payment and allocation implementation.
15. Original Phase 21 — Financial Ledgers and Opening Balances.
16. Original Phase 25 — Corrections and Reversals.
17. Original Phase 26 — Payments and Allocations.
18. Original Phase 27 — Cheque Management.
19. Original Phase 28 — Statements and Outstanding Balances.
20. Original Phase 29 — Printing and Reprint Management.
21. Existing synchronization and recovery documentation.
22. Existing project Cursor Rules and ADRs.

Relevant Grey Box Layouts:

- D — Main Dashboard.
- B — Buyer Bill.
- F — Farmer Bill.
- A — Financial Allocation.
- H — History and Documents.
- C — Correction and Reversal.
- S — Print Settings.

Relevant user flows:

- U18 — Correct issued financial bill.
- U19 — Cancel finalized bill.
- U20 — Reverse existing payment.
- U21 — Reprint financial document.
- U31 — View documents and account statements.
- U34 — Configure authorized printing preferences.

Use the latest design as the target specification.

Use the actual repository implementation
as the technical foundation.

The current expanded phase sequence combines the
document-history and finalized-correction work
into Phase 43I.

---

## 4. Dependencies

### Required Previous Phases

- Phase 43F — Buyer Finalization and Posted Bill View.
- Phase 43G — Farmer Bill Preparation and Issuance.
- Phase 43H — Bill-to-Bill, Receipts, Payments and Advances.

### Existing Phase Foundations

| Phase | Existing Foundation |
|---|---|
| 08 | Financial domain rules |
| 09–10 | SQLite and transactional data access |
| 15 | Local staff authentication |
| 16 | Local host and LAN terminals |
| 17–18 | Farmer and buyer management |
| 19 | Vegetable and packaging catalog |
| 20 | Commission engine |
| 21 | Financial ledgers and opening balances |
| 22 | Buyer sale finalization |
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

Reuse existing financial correction, reversal,
statement and printing services.

Do not introduce a second financial ledger
or a competing financial history system.

---

## 5. Pre-Implementation Readiness Gate

### 5.1 Buyer Bill Readiness

Verify that Phase 43F supports:

- Stable finalized buyer bill IDs.
- Official T bill numbers.
- Immutable finalized sale-line values.
- Original buyer and farmer identities.
- Historical packaging snapshots.
- Historical commission snapshots.
- Authoritative buyer receivables.

### 5.2 Farmer Bill Readiness

Verify that Phase 43G supports:

- Stable farmer bill IDs.
- Official F bill numbers.
- Original T bill references.
- Stable source sale-line references.
- Original farmer entitlement values.
- Duplicate source inclusion protection.
- Authoritative farmer payable balances.

### 5.3 Settlement Readiness

Verify that Phase 43H supports the applicable approved paths:

- Buyer receipts.
- Farmer payouts.
- Bill-to-Bill allocations.
- Buyer credit creation and application.
- Farmer advance creation and application.
- Farmer cheque handover.
- Stable financial transaction IDs.
- Financial document references.
- Authoritative account balances.

### 5.4 Existing Correction and Reversal Readiness

Inspect the original Phase 25 implementation.

Verify:

- Existing correction commands.
- Existing cancellation commands.
- Existing financial reversal commands.
- Replacement-document relationships.
- Original-document preservation.
- Allocation reconciliation.
- Existing financial audit information.
- Existing correction and reversal tests.

### 5.5 Authorization Readiness

Review Phase 43A Decision 01.

The latest Billing Staff design permits corrections,
cancellations, payment reversals and reprinting.

However, the existing staff capability matrix
may not yet authorize these operations.

Do not interpret the design as an automatic
permission grant.

If required capabilities remain unavailable:

- Implement independently safe read-only functionality.
- Implement permission-aware UI integration.
- Verify authorization restrictions.
- Record the affected write operations as BLOCKED.

Activate additional financial capabilities only
through the explicitly approved permission decision.

### 5.6 Development Versus Full Acceptance

Independent history, document preview and printing
development may proceed when their dependencies are ready.

Financial correction and reversal development
may proceed using isolated authorized test environments.

Do not enable production financial mutations
until their required financial and authorization
contracts have been verified.

---

## 6. Phase Objectives

- Implement the History and Documents popup.
- Implement F8 navigation.
- Implement document search by short code and bill number.
- Implement date and document-type filters.
- Display original Buyer and Farmer bills.
- Display receipts and payment documents.
- Display linked financial transactions.
- Display existing account statements.
- Implement reusable correction mode.
- Correct incorrect farmer assignment per sale line.
- Correct incorrect buyer assignment for an entire buyer bill.
- Support authorized finalized bill field corrections.
- Preserve original financial documents.
- Create source-linked replacement or reversal records.
- Implement finalized bill cancellation.
- Implement buyer receipt reversal.
- Implement farmer payout reversal.
- Preserve credit and advance consistency.
- Preserve cheque lifecycle consistency.
- Display authoritative financial impact previews.
- Record correction and reversal audit information.
- Implement reasoned document reprinting.
- Implement safe print-job retry.
- Implement F4 print settings.
- Implement nonfinancial test printing.
- Refresh affected Dashboard cards.
- Preserve financial statement reconciliation.
- Preserve existing Cashier functionality.

---

## 7. Strict Implementation Scope

### 7.1 In Scope

- History and document browsing.
- Existing financial document retrieval.
- Existing account statement retrieval.
- Original and linked document navigation.
- Historical financial document preview.
- Finalized buyer bill correction.
- Finalized farmer bill correction.
- Incorrect party correction.
- Authorized weight, price, vegetable and packaging corrections.
- Finalized bill cancellation.
- Buyer receipt reversal.
- Farmer payout reversal.
- Supported credit and advance reversal dependencies.
- Supported cheque-related reversal dependencies.
- Financial impact preview.
- Explicit correction and reversal confirmation.
- Source-linked replacement documents.
- Source-linked reversal records.
- Reasoned reprinting.
- Existing print-job retry.
- Printer preferences.
- Paper profile selection.
- Test printing.
- Dashboard refresh.
- Statement and ledger reconciliation.
- Audit information.
- Financial idempotency.
- Concurrent mutation protection.
- Synchronization compatibility.
- Backup and recovery compatibility.

### 7.2 Out of Scope

Do not implement or redesign:

- Cashier Dashboard.
- Cashier workflows.
- Cashier keyboard shortcuts.
- Cashier role templates.
- Unapproved Billing Staff permissions.
- New buyer or farmer billing calculation policies.
- Physical vegetable returns.
- Returned vegetable stock records.
- Return-generated credits.
- Return-related refunds.
- Returned-stock resale.
- Returned-stock disposal.
- New profit and loss calculations.
- Daily expense entry.
- Full financial report redesign.
- Original Phase 44.

### 7.3 Correction Versus Physical Return

A correction fixes incorrect information
in an existing financial transaction.

A cancellation reverses an eligible financial transaction.

A payment reversal reverses an existing financial settlement
through the approved financial contract.

A physical vegetable return records goods actually returned.

These operations must not be treated as interchangeable.

Physical return workflows belong to Phase 43J.

Refund, resale and disposal workflows belong to Phase 43K.

---

## 8. Inspect the Existing Repository

Before writing code, identify:

- Existing financial history screens.
- Existing bill search queries.
- Existing document retrieval services.
- Existing statement queries.
- Existing correction commands.
- Existing replacement-document model.
- Existing cancellation commands.
- Existing payment reversal commands.
- Existing financial ledger relationships.
- Existing allocation records.
- Existing buyer credit relationships.
- Existing farmer advance relationships.
- Existing cheque lifecycle.
- Existing financial audit records.
- Existing financial snapshot architecture.
- Existing document numbering.
- Existing print templates.
- Existing printing preferences.
- Existing printer discovery and selection.
- Existing print-job lifecycle.
- Existing reprint rules.
- Existing transaction boundaries.
- Existing operation-ID mechanisms.
- Existing financial concurrency protection.
- Existing synchronization events.
- Existing database migrations.
- Existing automated tests.

Classify each requirement as:

- REUSE
- ADAPT
- NEW
- CONFLICT
- BLOCKED

Use actual repository paths, types,
capabilities and service contracts.

Do not invent new financial service responsibilities
when existing implementations can be reused.

---

## 9. Billing Staff Role and Permission Boundary

Reuse the existing Billing Staff workspace feature flag:

    isBillingStaffWorkspaceEnabled()

The feature flag must remain disabled by default.

Use the intended local staff role:

    billing_staff

### 9.1 Capability Inspection

Identify the actual existing capabilities required for:

- Viewing financial history.
- Viewing buyer bills.
- Viewing farmer bills.
- Viewing receipts and payouts.
- Viewing account statements.
- Viewing financial balances.
- Correcting finalized buyer bills.
- Correcting finalized farmer bills.
- Cancelling finalized bills.
- Reversing payments.
- Reversing eligible allocations.
- Reprinting financial documents.
- Retrying existing print jobs.
- Viewing printer settings.
- Updating authorized printer preferences.
- Performing test prints.
- Recording an approved financial loss.

Do not invent capability names.

### 9.2 Authorization Rules

Every durable financial mutation must validate:

- Authenticated staff session.
- Authorized device.
- Active stall.
- Required capability.
- Existing financial readiness.
- Existing working-date restrictions.
- Original financial record state.
- Existing dependent records.
- Applicable correction or reversal policy.

The authoritative local service must enforce authorization.

Client-side permission checks are insufficient.

### 9.3 Approved Permission Changes

If Phase 43A Decision 01 authorizes additional capabilities:

- Implement only explicitly approved grants.
- Document the capability matrix before and after.
- Preserve existing service-level authorization.
- Add positive and negative permission tests.
- Keep unrelated financial permissions unchanged.
- Keep Cashier permissions unchanged.

Do not grant administrative access merely
to enable a correction workflow.

Do not introduce unnecessary owner approval steps
where the approved business rule and authorization
contract already permit the operation.

Feature flags must not bypass authorization.

---

## 10. History and Documents Popup — Layout H

Implement Layout H using the reusable popup shell
established during Phase 43B.

### 10.1 Navigation

| Dashboard Control | Shortcut | Behaviour |
|---|---|---|
| History | F8 | Open History and Documents |
| Buyer Bill | Existing card action | Open exact buyer document |
| Farmer Bill | Existing card action | Open exact farmer document |
| Party Statement | Authorized party action | Open statement view |

The Main Dashboard must remain mounted and visible
behind the active popup.

Only one primary popup may be active.

### 10.2 Grey Box Layout

    +--------------------------------------------------------------------+
    | HISTORY & DOCUMENTS                                     Close [X]  |
    +--------------------------------------------------------------------+
    | Search: [ Bill Number / Short Code / Name                     ]    |
    | Date:   [ Today / Date Range ]    Type: [ All Documents       v ]  |
    +--------------------------------------------------------------------+
    | Number    | Party | Type       | Status   | Linked Documents      |
    |-----------|-------|------------|----------|-----------------------|
    | T-444444  | KA    | Buyer Bill | Partial  | Receipt / F Bill      |
    | F-111111  | SU    | Farmer Bill| Paid     | T Bills / Payment     |
    | Receipt   | KA    | Receipt    | Posted   | T-444444              |
    | Reversal  | KA    | Reversal   | Posted   | Original Receipt      |
    +--------------------------------------------------------------------+
    |                                                                    |
    |                     Scrollable Document List                       |
    |                                                                    |
    +--------------------------------------------------------------------+
    | DOCUMENT PREVIEW                                                   |
    | Original Values | Allocations | Linked Documents | Audit           |
    +--------------------------------------------------------------------+
    | Reason: [ Requesting another copy                            ]     |
    | Print Status: Printed                                              |
    +--------------------------------------------------------------------+
    | Close | Return | Correct | Cancel Bill | Reverse Payment | Reprint |
    +--------------------------------------------------------------------+

The values are illustrative.

Use the existing Polivo design system
and the approved Grey Box Layout H.

### 10.3 Layout Requirements

- Search field at the top.
- Date filter.
- Document-type filter.
- Financial status filter where supported.
- Scrollable document list.
- Clear selected-document state.
- Original document preview.
- Linked document references.
- Financial allocations.
- Relevant audit information.
- Permission-aware actions.
- Existing print status.
- Keyboard-accessible navigation.

The Return action may retain its future entry point.

Do not enable the new physical return operation
until Phase 43J.

---

## 11. History Search — U31

Support searching by:

- Buyer short code.
- Farmer short code.
- Buyer name.
- Farmer name.
- Official T bill number.
- Official F bill number.
- Receipt reference.
- Farmer payment reference.
- Existing advance reference.
- Existing cheque reference.
- Replacement-document reference.
- Reversal reference.

Use existing authoritative search services.

### Search Requirements

- Preserve exact document IDs.
- Support authorized historical party references.
- Support registered parties.
- Support temporary parties where financially supported.
- Support inactive parties with historical documents.
- Support existing pre-upgrade records.
- Use bounded or paginated results.
- Ignore obsolete asynchronous search responses.
- Distinguish no results from a service failure.

Do not automatically open an unrelated bill
based on a partial short-code match.

---

## 12. History Filters

Support existing authorized filters for:

- Working date.
- Document date.
- Date range.
- Party type.
- Buyer.
- Farmer.
- Document type.
- Financial status.

Relevant document types include:

- Buyer bill.
- Farmer bill.
- Buyer receipt.
- Farmer payment.
- Farmer advance.
- Credit application.
- Advance application.
- Cheque handover.
- Correction.
- Replacement.
- Cancellation.
- Reversal.
- Account statement.

Only display document types supported by
the actual existing financial architecture.

Do not fabricate document types for records
that are represented differently by the service.

### Date Semantics

Distinguish:

- Original transaction date.
- Document issuance date.
- Payment date.
- Correction date.
- Reversal date.
- Cheque date.
- Cheque handover date.

Do not rewrite original transaction dates
to match a later correction or reversal.

---

## 13. Document Status Presentation

Display authoritative financial and document statuses.

| Financial State | Expected Presentation |
|---|---|
| Draft | Unposted draft |
| Posted | Issued financial document |
| Unpaid | No applicable settlement |
| Partially Paid | Outstanding amount remains |
| Fully Paid | Obligation fully settled |
| Corrected | Original has linked correction |
| Replaced | Original has linked replacement |
| Cancelled | Original has linked cancellation |
| Reversed | Original transaction has linked reversal |

Use actual existing status definitions.

These labels are presentation requirements,
not mandatory new database status values.

### Separate Print Status

Display existing print state independently:

- Not Printed.
- Pending.
- Printing.
- Printed.
- Failed.
- Unknown.

Do not treat a printed document as financially settled.

Do not treat a print failure as a financial cancellation.

---

## 14. Original Document Preview

When a historical document is selected,
retrieve its authoritative stored information.

### Buyer Bill Preview

Display applicable:

- Official T number.
- Original buyer.
- Original working date.
- Original vegetable lines.
- Original farmers.
- Original billing weights.
- Original prices.
- Original package quantities.
- Original packaging rent.
- Original commission snapshots where authorized.
- Original bill total.
- Existing allocations.
- Current outstanding balance.
- Linked financial documents.

### Farmer Bill Preview

Display applicable:

- Official F number.
- Original farmer.
- Original issuance date.
- Original source buyer bill references.
- Original vegetable quantities.
- Original prices.
- Original commission values.
- Original farmer entitlement.
- Applied advances.
- Other allocated payouts.
- Remaining payable amount.
- Linked financial documents.

### Receipt and Payment Preview

Display applicable:

- Original transaction reference.
- Party identity.
- Transaction amount.
- Payment direction.
- Payment method.
- Original allocations.
- Credit and advance effects.
- Cheque details.
- Linked bills.
- Existing reversal relationships.

Use immutable historical values.

Do not reconstruct historical calculations
using today's catalog and commission settings.

---

## 15. Linked Document Navigation

Allow authorized navigation between related records.

### Example

    Buyer Bill: T-444444
             |
             +-- Buyer Receipt
             |
             +-- Farmer Source Entitlement
             |
             +-- Farmer Bill: F-111111
             |
             +-- Correction
             |
             +-- Replacement Buyer Bill
             |
             +-- Reversal Record

Preserve exact stable IDs.

Display the appropriate relationship type.

### Requirements

- Navigate to the original source document.
- Navigate to related issued farmer bills.
- Navigate to related buyer bills.
- Navigate to applicable receipts and payouts.
- Navigate to correction records.
- Navigate to replacement documents.
- Navigate to reversal records.
- Return to the previous history context.

Keep linked-document navigation inside
the active primary popup.

Do not create unnecessary nested primary popups.

Do not expose unauthorized related financial data.

---

## 16. Buyer and Farmer Account Statements — U31

Reuse the existing Phase 28 statement services.

### Required Statement Information

Display applicable:

- Party identity.
- Selected statement period.
- Opening balance.
- Buyer sales or farmer obligations.
- Receipts or payouts.
- Payment allocations.
- Buyer credits.
- Farmer advances.
- Corrections.
- Cancellations.
- Reversals.
- Running balance.
- Closing balance.
- Original financial references.

### Statement Navigation

    Dashboard / Party Details
              |
              v
    History and Documents
              |
              v
    Authorized Statement Preview

The user must be able to inspect
the original source references.

### Requirements

- Use the authoritative statement calculation.
- Preserve the selected date range.
- Display the applicable financial cutoff.
- Preserve historical running balances.
- Distinguish new money movement from internal allocations.
- Support existing authorized statement printing.
- Keep financial reports and statements distinguishable.

Do not create a competing statement calculation engine.

Full report filtering, report export and the redesigned
Layout Q belong to Phase 43L.

---

## 17. Correction and Reversal Mode — Layout C

Implement reusable Layout C.

Open it from:

- History and Documents.
- Posted Buyer Bill.
- Issued Farmer Bill.
- Existing eligible payment document.

Layout C must remain within the same
primary popup architecture.

### 17.1 Correction Modes

| Mode | Purpose |
|---|---|
| Buyer Correction | Correct buyer assignment or eligible sale fields |
| Farmer Correction | Correct farmer assignment or eligible farmer data |
| Bill Cancellation | Cancel an eligible issued bill |
| Payment Reversal | Reverse an eligible financial payment |
| Allocation Resolution | Resolve affected allocations where supported |

These are UI modes.

Reuse existing financial service operations.

### 17.2 Grey Box Layout

    +--------------------------------------------------------------------+
    | CORRECTION & REVERSAL                                  Close [X]   |
    +--------------------------------------------------------------------+
    | Source: T-444444 / Line 2                                          |
    | Action: [ Correct Farmer Assignment                         v ]    |
    +--------------------------------------------------------------------+
    | Field           | Original Value [Locked] | Corrected Value       |
    |-----------------|-------------------------|-----------------------|
    | Farmer Code     | SU                      | NI                    |
    | Buyer Code      | KA                      | KA                    |
    | Vegetable       | Carrot                  | Carrot                |
    | Billing Weight  | 25 kg                   | 25 kg                 |
    | Price per kg    | Rs.100                  | Rs.100                |
    | Bag Quantity    | 2                       | 2                     |
    +--------------------------------------------------------------------+
    | Reason: [ Incorrect farmer short code                         ]   |
    +--------------------------------------------------------------------+
    | FINANCIAL IMPACT                                                   |
    | Original Farmer: Entitlement decreases                            |
    | Correct Farmer:  Entitlement increases                            |
    | Existing Allocations: Must be checked                             |
    | Linked Farmer Bill: Review required                               |
    +--------------------------------------------------------------------+
    | Back / Esc | Preview Impact | Confirm Correction                  |
    +--------------------------------------------------------------------+

Use the actual approved Layout C design.

Do not make original financial values editable.

### 17.3 Layout Requirements

- Original source reference.
- Correction action selector.
- Original values.
- Proposed corrected values.
- Required reason.
- Affected parties.
- Financial impact preview.
- Existing allocation dependencies.
- Existing related documents.
- Explicit confirmation action.
- Clear blocked-state explanation.

---

## 18. Draft Correction Versus Finalized Correction

### Draft Correction

If the buyer bill has not been finalized:

- Reuse Layout B.
- Reuse Phase 43E draft editing.
- Edit the existing draft.
- Do not create a financial reversal.
- Do not create a replacement financial document.

### Farmer Preparation Selection

If the farmer bill has not been issued:

- Reuse Layout F.
- Allow source-line deselection.
- Preserve the original posted buyer sale.

### Finalized Correction

If the financial document has been issued:

- Preserve the original document.
- Use the existing approved correction service.
- Create the appropriate linked adjustment,
  replacement or reversal record.
- Preserve the original financial history.

Do not reopen a finalized document
as an editable draft.

---

## 19. Finalized Bill Correction — U18

Allow authorized Billing Staff to correct
incorrect information in an issued financial record.

### Supported Correction Categories

Inspect and support existing approved corrections for:

- Incorrect farmer short code.
- Incorrect buyer short code.
- Incorrect vegetable.
- Incorrect weight.
- Incorrect price per kilogram.
- Incorrect package quantity.
- Incorrect packaging information.
- Other eligible existing financial fields.

### General Requirements

- Preserve the original source.
- Preserve the original document number.
- Preserve the original values.
- Require a meaningful correction reason.
- Identify the exact affected scope.
- Preview the financial impact.
- Inspect affected settlements.
- Inspect affected farmer entitlements.
- Validate dependent documents.
- Use an approved correction transaction.
- Create linked correction records.

Do not silently overwrite issued financial documents.

Do not enable correction categories
unsupported by the existing financial model.

---

## 20. Incorrect Farmer Assignment Correction

A buyer bill may contain vegetables
from multiple farmers.

An incorrect farmer assignment must be corrected
at the appropriate source sale-line level.

### Example

Original Buyer Bill:

    T-444444

    Line 01:
        Farmer: SU
        Vegetable: Carrot
        Entitlement: Rs.2,375

    Line 02:
        Farmer: NI
        Vegetable: Tomato
        Entitlement: Rs.1,995

The operator identifies that Line 01
belongs to Farmer MA instead of Farmer SU.

Corrected Assignment:

    Line 01:
        Farmer: MA

Expected Financial Impact:

    Farmer SU:
        Applicable Entitlement decreases by Rs.2,375

    Farmer MA:
        Applicable Entitlement increases by Rs.2,375

    Farmer NI:
        Unchanged

    Buyer Bill Principal:
        Unchanged, assuming no other correction.

### Requirements

- Select the exact source sale line.
- Resolve the correct farmer identity.
- Preserve original buyer identity.
- Preserve original vegetable.
- Preserve original weight and price.
- Preserve original commission snapshot
  when only farmer identity changes.
- Transfer or replace the affected financial entitlement
  through the approved correction mechanism.
- Preserve unrelated farmer source lines.
- Preserve original document history.

Do not transfer the entire buyer bill
when only one farmer assignment is incorrect.

---

## 21. Farmer Correction Before Farmer Bill Issuance

If the affected source entitlement has not yet
been included in an issued farmer bill:

- Validate the original source.
- Inspect the existing financial obligation.
- Preview the old farmer's resulting balance.
- Preview the correct farmer's resulting balance.
- Execute the approved source-linked correction.
- Refresh eligible farmer source queries.

### Expected Result

- Incorrect farmer no longer owns the active
  affected entitlement.
- Correct farmer receives the appropriate entitlement.
- Original historical sale remains reproducible.
- No duplicate farmer entitlement is created.
- No automatic payment is created.

Do not directly change the farmer ID
on the original immutable sale line.

---

## 22. Farmer Correction After Farmer Bill Issuance

If an affected source is already included
in an official farmer bill:

Inspect:

- Existing F bill.
- Original source-line membership.
- Original entitlement.
- Existing applied advances.
- Existing allocated payouts.
- Existing cheque payments.
- Remaining payable.
- Existing corrections and reversals.

### Unpaid Farmer Bill

Use the existing approved correction or replacement
mechanism to resolve the affected farmer obligation.

Preserve all unrelated source entitlements.

### Partially Paid Farmer Bill

Preview:

- Amount already paid.
- Amount allocated to the affected obligation.
- Remaining payable.
- Any required reversal or reallocation.
- Any resulting overpayment.
- Correct farmer's resulting obligation.

### Fully Paid Farmer Bill

Do not automatically transfer an existing payout
to the correct farmer.

The system must distinguish:

- Who was originally recorded.
- Who actually received the money.
- Who owns the corrected entitlement.
- Whether recovery or reallocation is supported.

If the service cannot safely resolve
the existing payment dependencies:

- Block the correction.
- Display the actual reason.
- Preserve the original records.
- Provide the permitted resolution path.

---

## 23. Incorrect Buyer Assignment Correction

Buyer identity applies to the entire buyer bill.

Correcting the buyer must affect the complete
applicable buyer financial document.

### Example

Original Buyer Bill:

    T-444444

    Incorrect Buyer: KA

    Correct Buyer: NI

    Bill Total: Rs.100,000

### Unpaid Bill Example

Before Correction:

    Buyer KA Outstanding: Rs.100,000

    Buyer NI Outstanding: Rs.0

After Approved Correction:

    Buyer KA:
        Affected obligation removed or reversed.

    Buyer NI:
        Correct obligation of Rs.100,000 established.

Expected:

- Original T document remains historically available.
- Appropriate linked correction or replacement exists.
- Correct active obligation belongs to Buyer NI.
- No duplicate sales revenue is created.
- Farmer entitlements remain unchanged in substance,
  assuming no sale-line financial changes.

### Requirements

- Correct the entire buyer bill.
- Resolve the correct buyer identity.
- Inspect all original sale lines.
- Inspect existing receipts.
- Inspect existing allocations.
- Inspect applied credits.
- Preview both buyers' financial balances.
- Preserve all original source references.

Do not correct buyer identity for only one
sale line of a multi-line buyer bill.

---

## 24. Incorrect Buyer on a Partially Paid Bill

This is a critical financial correction scenario.

### Example

Original Bill:

    Buyer: KA

    Bill Total: Rs.100,000

    Previously Received: Rs.80,000

    Outstanding: Rs.20,000

Correct Buyer:

    NI

Before confirming the correction,
the operator must verify who actually paid
the Rs.80,000.

### Scenario A — Correct Buyer Actually Paid

The payment came from Buyer NI,
but the bill and receipt were incorrectly recorded under KA.

Use the existing approved correction mechanism
to resolve both the bill and applicable allocation.

The target financial outcome may be:

    Buyer NI Bill Total: Rs.100,000

    Correctly Attributed Settlement: Rs.80,000

    Remaining Outstanding: Rs.20,000

Only use this treatment if the existing service
can safely preserve the original payment,
audit trail and corrected allocation.

Do not create another Rs.80,000 cash receipt.

### Scenario B — Incorrect Buyer Actually Paid

Buyer KA actually provided the money.

Do not automatically transfer the payment
to Buyer NI.

Resolve the financial responsibility
using an approved service-supported operation.

This may require:

- Retaining the original payment relationship.
- Reversing an incorrect allocation.
- Creating an authorized credit relationship.
- Recording an authorized refund or another
  approved financial adjustment.

Do not invent a new refund or credit policy.

### Scenario C — Actual Payer Cannot Be Verified

- Block automatic financial reassignment.
- Require an explicit supported resolution.
- Preserve the original receipt.
- Preserve the original financial evidence.

### Required Verification

Display an explicit confirmation control:

    [ ] Actual payer has been verified.

Do not preselect it.

Record the operator, timestamp and supported
verification information.

Do not fabricate evidence of actual payment.

---

## 25. Incorrect Farmer Payout and Stall Loss

The approved design states that where an incorrect
payout cannot be identified or recovered in time,
the stall bears the loss and records its reason.

### Example

An incorrect farmer receives an existing payout.

Later, the correct farmer entitlement is identified.

The incorrect payout must remain part
of the original financial history.

### Required Behaviour

- Preserve the original payout.
- Preserve the original payment method.
- Preserve the original financial document.
- Identify the correct farmer entitlement.
- Record the financial discrepancy.
- Record the reason for the stall loss.
- Use the approved existing financial adjustment
  and loss-classification mechanism.

### Important Restrictions

Do not automatically:

- Pretend the original payout never occurred.
- Move actual money movement to another farmer.
- Create a false payment reversal.
- Record recovered money that was not recovered.
- Mark the correct farmer as already paid.
- Deduct the loss from an unrelated farmer.
- Duplicate the same loss in financial reports.

### Accounting Dependency

If no approved stall-loss accounting contract exists:

- Preserve the original financial records.
- Record the identified implementation blocker.
- Keep the unsupported financial adjustment unavailable.
- Do not invent a new expense or loss account.

The full profit and loss reporting integration
belongs to Phase 43L.

---

## 26. Vegetable, Weight, Price and Packaging Corrections

Support existing authorized finalized sale corrections.

### Eligible Fields

- Vegetable identity.
- Recorded gross weight.
- Recorded package weights.
- Billing weight.
- Price per kilogram.
- Package type.
- Package quantity.
- Packaging rent, where supported.

### Example — Weight Correction

Original Sale:

    Billing Weight: 25 kg
    Price: Rs.100/kg
    Vegetable Value: Rs.2,500
    Commission: Rs.125
    Farmer Entitlement: Rs.2,375

Corrected Sale:

    Billing Weight: 20 kg
    Price: Rs.100/kg

Under the applicable approved historical calculation:

    Vegetable Value: Rs.2,000
    Commission: Rs.100
    Farmer Entitlement: Rs.1,900

Financial Difference:

    Buyer Vegetable Value decreases by Rs.500.

    Commission decreases by Rs.25.

    Farmer Entitlement decreases by Rs.475.

This example assumes a Rs.5/kg commission,
no packaging rent and no additional adjustments.

### Requirements

- Use the approved correction calculation contract.
- Preserve original calculation snapshots.
- Preserve required gross and net weight relationships.
- Validate actual package quantities.
- Preserve the applicable rule references.
- Preview buyer balance changes.
- Preview farmer entitlement changes.
- Preview commission changes.
- Preview existing allocation conflicts.

Do not automatically use today's commission
or packaging configuration when correcting
a historical transaction.

Where a corrected price crosses a commission boundary,
use the approved correction policy and historical
rule version or explicitly approved replacement policy.

Do not silently invent that policy.

---

## 27. Financial Impact Preview

Before committing any correction,
cancellation or reversal, display an authoritative
financial impact preview.

### Required Information

Display applicable:

- Original document ID.
- Original document number.
- Original party.
- Corrected party.
- Original values.
- Proposed corrected values.
- Original financial amount.
- Corrected financial amount.
- Financial difference.
- Affected buyer balance.
- Affected farmer balance.
- Affected farmer source entitlements.
- Affected farmer bills.
- Affected commission.
- Affected packaging rent.
- Existing receipts and payouts.
- Existing allocations.
- Existing credits and advances.
- Existing cheque dependencies.
- Required replacement or reversal records.
- Resulting financial states.
- Blocking conditions.

### Preview Must Not Post Transactions

A preview must not:

- Modify original bills.
- Change buyer balances.
- Change farmer balances.
- Reverse payments.
- Consume or restore credits.
- Consume or restore advances.
- Allocate document numbers.
- Create financial outbox events.

Use authoritative service calculations.

Do not trust renderer-supplied impact totals.

---

## 28. Allocation Dependency Resolution

Before correcting or cancelling a finalized bill,
inspect its existing financial allocations.

### Example

    Original Buyer Bill: Rs.100,000

    Allocated Payments: Rs.80,000

    Proposed Corrected Bill Total: Rs.60,000

The existing allocations exceed
the proposed corrected obligation by Rs.20,000.

### Required Behaviour

The system must explicitly identify:

- Original allocated amount.
- Corrected obligation amount.
- Excess settlement.
- Applicable credit or refund dependency.
- Required reversal or reallocation.
- Whether the existing service supports resolution.

Do not create a negative bill balance
to hide the excess settlement.

Do not silently discard the Rs.20,000.

Do not create a cash refund automatically.

If allocations cannot be safely resolved
using an approved existing service contract:

- Disable Confirm.
- Explain the blocking dependency.
- Preserve the original transaction.
- Require an authorized resolution.

Apply equivalent checks to:

- Farmer payouts.
- Applied farmer advances.
- Applied buyer credits.
- Cheque payments.
- Multi-bill allocations.

---

## 29. Source-Linked Correction and Replacement Documents

Reuse the existing Phase 25 correction architecture.

### Conceptual Relationship

    Original Issued Document
              |
              v
    Authorized Correction Record
              |
              +-- Reversal / Adjustment Effects
              |
              +-- Replacement Document, if required

### Requirements

- Preserve original document ID.
- Preserve original document number.
- Preserve original document snapshot.
- Preserve correction ID.
- Preserve replacement ID where applicable.
- Preserve reversal relationship where applicable.
- Preserve the original and corrected values.
- Preserve the correction reason.
- Preserve operator and timestamp.

If the existing financial service issues a replacement
document, allocate the new official number using
the existing approved numbering contract.

Do not invent replacement numbering.

Do not reuse an original official number
for a distinct replacement financial document.

### Active Financial Representation

Original and replacement documents may both
remain visible in History.

Only the appropriate active financial effects
may contribute to current outstanding balances.

Do not count original and replacement obligations twice.

---

## 30. Finalized Bill Cancellation — U19

Allow cancellation of an eligible issued financial bill.

### User Flow

    History → Select Bill and Review Impact → Confirm Cancellation

### Cancellation Preconditions

Verify:

- Original document exists.
- Original document belongs to the active stall.
- Original document is eligible for cancellation.
- Required financial capability exists.
- Original document has not already been cancelled.
- Existing source dependencies are identified.
- Existing payments are identified.
- Existing allocations can be resolved safely.
- Applicable service readiness permits cancellation.
- Required cancellation reason is provided.

Do not implement cancellation as hard deletion.

### Cancellation Result

- Original document remains in History.
- Appropriate cancellation or reversal record exists.
- Financial obligations are reversed or adjusted
  according to the approved existing contract.
- Dashboard reflects the authoritative state.
- Financial statements remain reconciled.

---

## 31. Buyer Bill Cancellation

### Example — Unpaid Buyer Bill

    Buyer Bill: T-444444

    Original Total: Rs.10,000

    Amount Received: Rs.0

    Outstanding: Rs.10,000

Expected after approved cancellation:

    Active Outstanding From Cancelled Bill: Rs.0

The applicable source farmer entitlements,
commission and related financial effects
must also be resolved according to the
existing cancellation contract.

### Inspect Dependent Records

- Farmer source entitlements.
- Issued farmer bills.
- Farmer payouts.
- Commission effects.
- Packaging rent.
- Original price-history effects.
- Buyer receipts.
- Buyer credit applications.
- Existing corrections and reversals.

### Paid or Partially Paid Buyer Bill

Do not cancel the financial obligation
while leaving unresolved allocations.

Use the existing supported resolution mechanism.

If any dependency is unresolved:

- Block cancellation.
- Display the affected records.
- Preserve the original document.
- Require an approved resolution.

Do not automatically return vegetables to stock.

Physical returns belong to Phase 43J.

---

## 32. Farmer Bill Cancellation

Inspect the existing Phase 24 and Phase 25
farmer bill cancellation semantics.

A farmer bill represents source entitlements
from previously posted buyer sales.

Cancelling the farmer document does not
automatically cancel the original sale
or remove the farmer's underlying entitlement.

### Requirements

- Preserve the original F bill.
- Preserve original T bill references.
- Inspect all included source lines.
- Inspect existing payouts.
- Inspect applied advances.
- Inspect cheque payments.
- Resolve active source membership safely.
- Preserve the correct total farmer liability.

If the existing approved cancellation contract
releases eligible sources for future issuance:

- Release the source membership exactly once.
- Prevent duplicate active farmer bills.
- Preserve historical F bill references.
- Preserve the underlying farmer entitlement.

### Example

Before Cancellation:

    Issued Farmer Bill: Rs.9,500

    Underlying Valid Farmer Obligation: Rs.9,500

If cancellation only removes the issued document
and releases valid source membership:

    Eligible Unissued Obligation: Rs.9,500

    Total Farmer Liability: Rs.9,500

Do not incorrectly erase the Rs.9,500 liability
while the original source sales remain valid.

---

## 33. Payment Reversal — U20

Allow authorized reversal of an existing
eligible financial settlement.

### Supported Original Transaction Types

Inspect existing support for:

- Buyer receipt.
- Farmer payout.
- Farmer advance payout.
- Buyer credit application.
- Farmer advance application.
- Cheque handover.
- Multi-bill receipt.
- Multi-bill farmer payout.

These operations have different financial effects.

Do not treat every reversal as an identical cash movement.

### General Requirements

- Select the original financial transaction.
- Preserve its stable ID.
- Inspect original allocations.
- Inspect dependent credit and advance records.
- Inspect payment method.
- Inspect existing reversal state.
- Preview affected financial balances.
- Require a meaningful reason.
- Confirm using the approved reversal contract.
- Preserve the original financial transaction.
- Create an appropriate linked reversal record.

Do not delete the original payment.

Do not invent actual returned cash or recovered money.

---

## 34. Buyer Receipt Reversal

### Example

Original Buyer Bill:

    Bill Total: Rs.100,000

    Allocated Receipt: Rs.80,000

    Outstanding: Rs.20,000

The operator reverses the eligible
Rs.80,000 receipt.

Expected accounting result:

    Original Bill Principal: Rs.100,000

    Remaining Valid Settlement: Rs.0

    Outstanding: Rs.100,000

### Requirements

- Preserve the original receipt.
- Preserve the original T bill.
- Reverse the applicable allocations.
- Reopen the affected obligation.
- Record the approved receipt reversal.
- Record the correct financial movement
  according to the existing reversal policy.
- Refresh buyer statements.
- Refresh Dashboard cards.

### Physical Money Movement

If the original money was actually received,
the operator must follow the approved
refund or correction-of-entry contract.

Do not imply physical money was returned
merely because a reversal record was created.

If the existing service cannot represent
the actual financial situation safely,
block the affected reversal.

---

## 35. Farmer Payout Reversal

### Example

Original Farmer Bill:

    Entitlement: Rs.200,000

    Allocated Payout: Rs.50,000

    Remaining Payable: Rs.150,000

After an approved reversal of the
Rs.50,000 payout allocation:

    Remaining Valid Settlement: Rs.0

    Remaining Payable: Rs.200,000

### Requirements

- Preserve original F number.
- Preserve original payout reference.
- Preserve original source entitlement.
- Reverse the applicable allocation.
- Restore the appropriate outstanding balance.
- Preserve the approved actual financial movement.
- Record reversal reason.
- Refresh farmer statements.
- Refresh Dashboard cards.

Do not create another farmer entitlement.

Do not issue another farmer bill.

If money was actually paid and not recovered,
do not falsely record a recovered payout.

Use the approved loss or unresolved payment workflow.

---

## 36. Bill-to-Bill Payment Reversal

A single receipt or payout may have been
allocated to multiple bills during Phase 43H.

### Buyer Example

Original Receipt:

    Rs.25,000

Original Allocations:

    T-444444: Rs.20,000
    T-444445: Rs.5,000

Outstanding after original receipt:

    T-444444: Rs.0
    T-444445: Rs.5,000

After a valid full reversal:

    T-444444: Rs.20,000
    T-444445: Rs.10,000

Expected:

- Original receipt remains available.
- Both affected allocations are reversed.
- Both original bill numbers remain unchanged.
- Both obligations reopen correctly.
- Approved money movement is recorded once.

### Farmer Example

Original Payout:

    Rs.180,000

Original Allocations:

    F-111111: Rs.150,000
    F-111112: Rs.30,000

A full reversal must restore the affected
outstanding amounts according to
the original allocations.

### Requirements

- Reverse the exact original allocation relationships.
- Do not distribute the reversal using today's bill order.
- Do not silently affect unrelated bills.
- Support partial reversal only if explicitly supported
  by the existing approved financial contract.

If the existing service supports only full reversal,
do not invent a partial reversal feature.

---

## 37. Buyer Credit Reversal Dependencies

Inspect original receipt-created credits
and subsequent credit applications.

### Example

Original Buyer Receipt:

    Money Received: Rs.12,000

    Allocated to Bill: Rs.10,000

    Credit Created: Rs.2,000

Later:

    Rs.2,000 credit is applied to another buyer bill.

The operator attempts to reverse
the original Rs.12,000 receipt.

### Required Validation

Inspect:

- Original receipt allocation.
- Original credit creation.
- Available remaining credit.
- Subsequent credit applications.
- Any subsequent refund.
- Existing dependent reversal records.

Do not reverse the original receipt
while leaving unsupported consumed credit behind.

### Supported Resolution

Use the existing approved dependency-resolution service.

If required:

- Reverse the dependent credit application first.
- Restore the appropriate target bill balance.
- Resolve the original credit.
- Reverse the original receipt.

The sequence and transaction boundary
must follow the actual existing contract.

Do not perform a partially successful sequence
without explicit recoverable operation states.

---

## 38. Farmer Advance Reversal Dependencies

An advance payout and an advance application
are separate financial responsibilities.

### Example

Original Advance:

    Rs.20,000

Later Applied:

    Rs.15,000

Remaining Available Advance:

    Rs.5,000

The operator attempts to reverse
the original advance payout.

### Requirements

- Inspect existing advance applications.
- Inspect affected farmer bills.
- Inspect remaining available advance.
- Inspect actual payout movement.
- Identify the required dependency resolution.

Do not remove the original advance
while leaving the Rs.15,000 settlement unsupported.

### Advance Application Reversal

When reversing only an eligible advance application:

    Applied Advance: Rs.15,000

Expected ordinary result:

    Target Farmer Bill Payable increases by Rs.15,000.

    Available Advance increases by Rs.15,000.

    New Cash Movement: Rs.0.

Use the existing approved ledger contract.

### Advance Payout Reversal

Reversing the actual original advance payout
must follow the approved financial reversal policy.

Do not record cash recovery that did not occur.

---

## 39. Credit Application Reversal

When reversing an eligible buyer credit application,
restore the applicable credit and bill balance.

### Example

Original Credit Application:

    Credit Applied: Rs.2,000

    Bill Outstanding Before: Rs.5,000

    Bill Outstanding After: Rs.3,000

After approved application reversal:

    Bill Outstanding: Rs.5,000

    Restored Available Credit: Rs.2,000

    New Cash Movement: Rs.0

### Requirements

- Preserve original credit reference.
- Preserve original application reference.
- Restore the amount exactly once.
- Reopen the appropriate obligation.
- Preserve other credit applications.
- Prevent duplicate reversal.

Do not create an additional cash refund
for an internal credit-allocation reversal.

---

## 40. Cheque Reversal Compatibility

Reuse the existing Phase 27 cheque lifecycle.

A cheque handover reversal must not be treated
as an ordinary cash receipt or cash payout reversal.

### Inspect Existing Cheque State

Determine whether the cheque is:

- Prepared.
- Handed over.
- Cleared.
- Cancelled.
- Returned.
- Reversed.
- In another supported existing state.

Use actual repository state definitions.

### Requirements

- Preserve cheque number.
- Preserve leading zeros.
- Preserve original bank reference.
- Preserve cheque date.
- Preserve handover date.
- Preserve original payment reference.
- Inspect bank-clearance status.
- Inspect financial allocations.
- Use the approved cheque-specific reversal operation.

Do not mark a cleared cheque as cancelled
without the approved financial and bank resolution.

Do not restore farmer liability automatically
if the cheque state prohibits the requested reversal.

If cheque reversal is unsupported
for the current lifecycle state:

- Block the operation.
- Display the actual restriction.
- Preserve all original financial records.

Do not introduce a new cheque clearing
or bank reconciliation engine.

---

## 41. Correction and Reversal Confirmation

Every financial correction, cancellation
or reversal requires explicit confirmation.

### Confirmation Information

Display:

- Operation type.
- Original document.
- Affected party.
- Original financial amount.
- Proposed financial difference.
- Affected allocations.
- Resulting balances.
- Linked dependent records.
- Required reason.
- Actual money movement where applicable.
- Resulting replacement or reversal behaviour.

### Required Reason

The operator must enter a meaningful reason.

Examples:

- Incorrect farmer short code.
- Incorrect buyer assignment.
- Incorrect vegetable entry.
- Incorrect recorded weight.
- Incorrect recorded price.
- Duplicate receipt.
- Incorrect payment allocation.
- Cancelled sale entry.
- Incorrectly recorded payment method.

Do not prepopulate a false reason.

Do not automatically confirm financial operations
when the operator presses Enter in a text field.

---

## 42. Atomic Financial Correction and Reversal

Reuse existing Phase 25 financial transaction boundaries.

### Required Logical Transaction Effects

For an applicable approved atomic operation:

1. Validate staff session.
2. Validate device authorization.
3. Validate stall scope.
4. Validate required capability.
5. Validate service readiness.
6. Retrieve the original financial record.
7. Validate the current original record state.
8. Validate the requested correction or reversal.
9. Validate affected dependent records.
10. Validate current allocation relationships.
11. Validate current credit and advance relationships.
12. Validate applicable cheque state.
13. Revalidate the confirmed financial impact.
14. Create the required correction or reversal record.
15. Create the approved replacement document if required.
16. Apply the approved financial ledger effects.
17. Resolve applicable source relationships.
18. Preserve original financial history.
19. Persist required audit information.
20. Persist required durable outbox records.
21. Persist the idempotent operation result.
22. Commit the transaction.

These are conceptual logical responsibilities.

Use the existing financial architecture.

Not every operation requires every effect.

### Atomicity Requirements

If an atomic financial operation fails before commit:

- No partial correction remains.
- No partial reversal remains.
- No partial allocation modification remains.
- No orphan replacement document remains.
- No duplicated financial obligation remains.
- No inconsistent credit or advance remains.
- No invalid cheque state remains.
- No uncommitted financial event remains.

If a supported resolution requires separate operations,
persist and display each operation's committed status.

Do not present separate commits as one atomic transaction.

---

## 43. Historical Financial Integrity

Every issued financial record must remain reproducible.

Preserve:

- Original buyer bills.
- Original farmer bills.
- Original receipts.
- Original payouts.
- Original advances.
- Original credit references.
- Original cheque references.
- Original financial calculation snapshots.
- Original allocation relationships.
- Correction history.
- Reversal history.
- Replacement history.

### Prohibited Behaviour

Do not:

- Hard-delete financial documents.
- Rewrite original posted monetary values.
- Replace original historical party identities.
- Remove original payment evidence.
- Hide cancelled or reversed financial records.
- Reconstruct historical values using current rules.
- Delete audit records to simplify UI presentation.

Use linked financial adjustments
rather than destructive modifications.

---

## 44. Financial Numbering Compatibility

Preserve existing official document numbering.

### Requirements

- Original T numbers remain unchanged.
- Original F numbers remain unchanged.
- Original receipt references remain unchanged.
- Original payout references remain unchanged.
- Reversal references use the existing approved sequence.
- Replacement documents use the existing approved sequence.
- Reprint does not allocate a new financial document number.
- Print retry does not allocate a new financial document number.
- Test printing does not allocate a financial document number.

Do not reset existing counters.

Do not reuse historical official numbers
for distinct financial transactions.

Respect existing recovery and host-replacement safeguards.

---

## 45. Dashboard Integration

Refresh all affected Dashboard cards
after a confirmed local financial commit.

### Buyer Receipt Reversal Example

Before Reversal:

    Buyer Bill: T-444444

    Settled: Rs.80,000

    Remaining: Rs.20,000

After valid full receipt reversal:

    Settled: Rs.0

    Remaining: Rs.100,000

Expected:

- Remove outdated partial settlement rows.
- Restore the appropriate unpaid representation.
- Preserve the same original bill ID.

### Farmer Payout Reversal Example

Before Reversal:

    Farmer Bill: F-111111

    Paid: Rs.50,000

    Remaining: Rs.150,000

After valid payout reversal:

    Paid: Rs.0

    Remaining: Rs.200,000

Expected:

- Refresh the applicable farmer cards.
- Preserve the original F number.
- Do not create another farmer entitlement.

### Correction Result

Refresh:

- Original buyer.
- Correct buyer.
- Original farmer.
- Correct farmer.
- Affected financial documents.
- Affected source entitlements.
- Existing credits and advances.

Use authoritative service projections.

Do not recalculate financial balances
independently in the renderer.

---

## 46. Financial History Audit Information

History must display sufficient information
to explain why a financial record changed.

### Required Information

Preserve applicable:

- Original document reference.
- Correction or reversal reference.
- Replacement document reference.
- Original party.
- Correct party.
- Original values.
- Corrected values.
- Financial difference.
- Affected allocations.
- Operation type.
- Staff operator.
- Device identity.
- Stall identity.
- Reason.
- Working date.
- Timestamp.
- Operation ID.

Display timestamps using the approved format:

    YYYY-MM-DD HH:mm:ss

Preserve existing timezone and timestamp conventions.

Do not fabricate missing historical audit information.

For legacy documents without complete audit metadata,
display the appropriate unavailable or legacy state.

---

## 47. Financial Reconciliation

After correction, cancellation or reversal,
verify existing financial statements and reports.

### Buyer Reconciliation

Verify:

- Original and replacement sale relationships.
- Active buyer obligation.
- Receipt allocations.
- Available buyer credit.
- Buyer running balance.
- Buyer outstanding balance.

### Farmer Reconciliation

Verify:

- Original source entitlement.
- Correct farmer assignment.
- Active issued farmer bill.
- Remaining eligible unissued sources.
- Farmer payouts.
- Applied advances.
- Available unallocated advances.
- Farmer remaining payable.

### Financial Report Reconciliation

Verify applicable:

- Sales totals.
- Vegetable quantities.
- Commission totals.
- Packaging rent totals.
- Cash movements.
- Bank movements.
- Cheque state.
- Outstanding balances.
- Existing approved loss adjustments.

Use the same financial cutoff
when comparing results.

Do not count original and replacement transactions
as two independent active financial transactions.

---

## 48. Vegetable Price History Compatibility

Corrections and cancellations may affect
existing vegetable price-history records.

Reuse the existing approved price-history
correction and reversal policy.

Verify:

- Minimum price.
- Maximum price.
- Average price.
- Original sale working date.
- Corrected price and quantity.
- Cancelled sale treatment.
- Existing days-without-sales behaviour.

Do not invent a new historical market-price policy.

Payment reversals and reprinting must not change
vegetable sale-price history.

---

## 49. Document Reprinting — U21

Allow authorized Billing Staff to print
another copy of an existing financial document.

### User Flow

    History → Select Document and Enter Reason → Reprint

### Supported Documents

Use existing supported financial document types:

- Buyer bill.
- Farmer bill.
- Buyer receipt.
- Farmer payment document.
- Farmer advance document.
- Cheque-related document.
- Account statement.
- Correction document.
- Reversal document.
- Replacement document.

### Requirements

- Retrieve the original authoritative document.
- Display the original document reference.
- Display the document preview.
- Require a reprint reason.
- Preserve the original financial document number.
- Preserve original financial values.
- Mark deliberate copies as REPRINT.
- Record the reprint audit event.
- Use the existing printer service.

Do not create a new financial transaction
merely because a copy is requested.

---

## 50. Original Print Versus Retry Versus Reprint

Distinguish three separate operations.

### 50.1 Original Print

Printing the original issued financial document
for the first time.

Use the existing approved print-job contract.

### 50.2 Print Retry

Retrying an existing original print job
that is pending, failed or safely retryable.

Requirements:

- Resolve the original print-job state.
- Retry the existing logical print operation.
- Preserve the original financial document.
- Do not repeat financial posting.
- Do not classify every retry automatically
  as a deliberate reprint.

### 50.3 Reprint

Requesting another copy of an existing document.

Requirements:

- Require the appropriate capability.
- Require a reason.
- Preserve the original financial document number.
- Display REPRINT according to the approved template.
- Record the reprint event.

### Example

Original Buyer Bill:

    T-444444

Reprinted Copy:

    T-444444

    REPRINT

Do not create:

    T-444445

merely because the original bill was reprinted.

---

## 51. Reprinting Corrected and Cancelled Documents

Original financial documents must remain available
after correction, cancellation or reversal.

### Requirements

When printing an original historical document:

- Preserve the original financial values.
- Preserve the original document number.
- Preserve the original transaction date.
- Use the existing historical document snapshot.

Clearly communicate its current historical status
using the approved document annotation policy.

Examples:

- Corrected.
- Replaced.
- Cancelled.
- Reversed.

Do not rewrite the original financial snapshot
to insert corrected amounts.

If the corrected document is requested:

- Resolve the actual linked replacement.
- Print its own approved document snapshot.
- Preserve its own official number.

Do not present a cancelled original document
as a new active financial obligation.

Do not introduce unsupported document annotations
without verifying the existing printing contract.

---

## 52. Farmer First-Print Verification

Preserve the Phase 43G farmer verification requirement:

    Vegetables and quantities verified with the farmer.

### Requirements

- First print requires the applicable approved verification.
- Verification must refer to the exact farmer document.
- Verification must not be preselected.
- Existing verification audit records remain available.
- Printing does not create a payment.

If a corrected or replacement farmer document
contains changed vegetable or quantity information:

- Apply the approved verification policy
  to the corrected document.
- Require fresh verification where necessary.

Do not reuse a verification record
for materially different source information.

A deliberate reprint of an unchanged verified document
must follow the existing approved reprint policy.

---

## 53. Print Failure and Unknown Print Outcome

Preserve the existing Phase 29 print-job architecture.

### Print Failure Example

    Financial Document: T-444444

    Financial Status: Posted

    Print Status: Failed

Expected:

- Financial document remains posted.
- Original financial number remains unchanged.
- Operator can safely retry the appropriate print job.
- No new sale or payment is posted.

### Unknown Print Outcome

If the printer or service response is uncertain:

- Preserve the existing print-job ID.
- Resolve the current print-job state.
- Display the actual known status.
- Avoid uncontrolled automatic duplicate printing.
- Require the existing approved retry or reprint action.

Do not assume printing failed simply
because a response was not received.

Do not automatically repeat financial posting.

---

## 54. Print Settings Popup — Layout S

Implement Grey Box Layout S using the
existing Phase 43B popup shell.

### Navigation

| Dashboard Control | Shortcut | Behaviour |
|---|---|---|
| Print Settings | F4 | Open authorized printing preferences |

The Main Dashboard must remain visible.

### Grey Box Layout

    +-----------------------------------------------------------+
    | PRINT SETTINGS                                  Close   |
    +-----------------------------------------------------------+
    | Printer:       [ Assigned Stall Printer             v ] |
    | Paper Profile: [ Existing Approved Profile          v ] |
    | Status:        Available / Unavailable / Unknown         |
    +-----------------------------------------------------------+
    |                                                           |
    |                  PRINT PREVIEW                            |
    |                                                           |
    |                  POLIVO MARKET SYSTEM                     |
    |                  Sinhala Test Content                     |
    |                  TEST PRINT                               |
    |                                                           |
    +-----------------------------------------------------------+
    | Close | Test Print | Save Preferences                     |
    +-----------------------------------------------------------+

Use the existing approved printer settings
and paper-profile contracts.

Do not assume every stall uses the same printer model.

---

## 55. Printer Preferences — U34

Allow viewing and editing of the existing
authorized printing preferences.

### Supported Settings

Inspect actual existing support for:

- Assigned printer.
- Printer identifier.
- Existing paper profile.
- Page width.
- Existing margins.
- Existing document template.
- Supported printer connection.
- Device-specific printing preferences.

Only expose settings supported by
the approved existing printing architecture.

### Requirements

- Load the current settings.
- Display assigned printer information.
- Display actual available printer status.
- Allow authorized supported changes.
- Validate selected printer and paper profile.
- Save using the appropriate existing service.
- Preserve previous configuration on failed save.

Do not expose operating-system administration
or unrelated device settings.

Do not modify another terminal's preferences
unless the existing configuration scope permits it.

---

## 56. Test Printing

Allow an authorized nonfinancial test print.

### Example Test Content

    POLIVO MARKET SYSTEM

    TEST PRINT

    Sinhala Text Rendering

    Printer Alignment

    Paper Width and Margins

    This is not a financial document.

### Requirements

- Use the selected approved printer.
- Use the selected paper profile.
- Verify Sinhala rendering.
- Verify readable text.
- Verify margins.
- Verify paper alignment.
- Display actual test-print result.

### Financial Safety

Test printing must not:

- Create a buyer bill.
- Create a farmer bill.
- Create a receipt.
- Create a payout.
- Create a financial ledger entry.
- Consume an official document number.
- Create a financial credit.
- Create a farmer advance.
- Modify existing financial balances.

A test print may create an appropriate
nonfinancial printer job or diagnostic record.

---

## 57. Historical Printing Compatibility

Verify that existing financial documents
created before the new Billing Staff workspace
remain printable.

Test applicable:

- Pre-upgrade Buyer Bill.
- Pre-upgrade Farmer Bill.
- Existing receipt.
- Existing farmer payment document.
- Existing farmer advance document.
- Existing account statement.
- Existing correction or reversal document.

Use original stored document information.

Do not fabricate missing legacy financial fields.

Do not require historical documents
to be migrated into a new financial format
merely to support the new History popup.

Preserve existing approved templates where possible.

---

## 58. Idempotency Protection

All financial correction and reversal operations
must support safe duplicate-request handling.

### Example

    Original Bill: T-444444

    Correction Operation: OP-C001

    First Request: Committed

    Retry Request: OP-C001

Expected:

    Return the original committed correction result.

Do not create another correction.

### Requirements

Protect against:

- Double-clicking Confirm.
- Holding Enter.
- Repeated confirmation.
- Network timeout.
- Renderer retry.
- Host-service restart.
- Concurrent requests.
- Duplicate cancellation.
- Duplicate payment reversal.
- Duplicate credit restoration.
- Duplicate advance restoration.

Reject operation-ID reuse with different inputs.

Use durable service-side protection.

Do not rely only on disabled UI buttons.

A deliberately new correction to the latest
eligible record must remain possible
under the existing approved correction policy.

---

## 59. Concurrent Financial Correction Protection

Two authorized terminals may attempt
conflicting financial operations.

### Example

Terminal A:

    Opens Buyer Bill T-444444 for correction.

Terminal B:

    Receives another payment against T-444444.

Terminal A:

    Attempts to confirm the old correction preview.

Expected:

- Detect changed financial state.
- Reject the incompatible stale preview.
- Refresh the authoritative allocations.
- Preserve operator input.
- Require fresh review and confirmation.

### Additional Conflict Cases

Handle:

- Another terminal already corrected the bill.
- Another terminal cancelled the bill.
- Another terminal reversed the payment.
- Another terminal applied buyer credit.
- Another terminal applied farmer advance.
- Cheque status changed.
- Related farmer bill was issued.
- Related farmer bill was paid.
- Staff permission changed.
- Recovery readiness changed.

Perform authoritative validation
within the relevant transaction boundary.

Do not silently apply outdated financial impacts.

---

## 60. Failed Operations and Unknown Outcomes

Differentiate:

### Validation Failure

- No financial transaction committed.
- Preserve original records.
- Preserve correction input.
- Display the actual reason.

### Transaction Failure

- Roll back the affected atomic transaction.
- Preserve the previous authoritative financial state.
- Permit a safe retry where supported.

### Unknown Financial Outcome

If a correction or reversal may have committed:

- Preserve the original operation ID.
- Resolve the existing operation.
- Retrieve the original committed result when available.
- Prevent another independent financial submission.

### Secondary Operation Failure

Examples:

- Dashboard refresh failure.
- Statement refresh failure.
- Print failure.
- Cloud synchronization failure.

The successfully committed financial adjustment remains valid.

Retry only the failed secondary operation.

Do not repeat the financial correction or reversal.

---

## 61. Keyboard and Popup Behaviour

Preserve existing Billing Staff keyboard contracts.

| Key | Function |
|---|---|
| F8 | Open History and Documents |
| F4 | Open authorized Print Settings |
| Arrow Up | Navigate supported rows |
| Arrow Down | Navigate supported rows |
| Enter | Select document or confirm focused action |
| Tab | Move to next accessible control |
| Shift + Tab | Move backwards |
| Esc | Close deepest active UI layer first |

### History Mode

- Search receives initial focus when opened using F8.
- Keyboard selection opens the exact document.
- Linked-document navigation preserves return context.

### Correction Mode

- Original fields remain read-only.
- Proposed fields receive appropriate focus.
- Reason is required.
- Enter moves to preview or explicit confirmation.
- Repeated Enter must not create duplicate adjustments.

### Printing Mode

- Preview remains read-only.
- Reprint requires the approved reason.
- Test print uses a nonfinancial operation.

### Popup Safety

- Only one primary popup is active.
- Main Dashboard remains visible.
- Closing restores focus.
- Unsaved proposed changes are protected.
- Closing does not cancel an already committed transaction.

Preserve existing Cashier keyboard shortcuts.

Do not globally redefine existing Ctrl-based shortcuts.

---

## 62. Maximum Three-Stage User Flows

All normal successful workflows must remain
within a maximum of three navigation stages.

### U18 — Finalized Bill Correction

    History / Issued Bill
          → Edit Proposed Values and Review Impact
          → Confirm Correction

### U19 — Finalized Bill Cancellation

    History
          → Select Bill and Review Dependencies
          → Confirm Cancellation

### U20 — Payment Reversal

    History
          → Select Payment and Review Financial Impact
          → Confirm Reversal

### U21 — Document Reprint

    History
          → Select Document and Enter Reason
          → Reprint

### U31 — Document and Statement History

    History / Party Details
          → Select Document or Statement
          → Review

### U34 — Print Settings

    F4
          → Select Printer and Paper Profile / Test Print
          → Save Authorized Preferences

Multiple field inputs within the same popup
do not count as separate navigation stages.

Do not bypass financial validation
to satisfy the three-stage requirement.

Unresolved exceptions and recovery operations
are not successful standard workflows.

---

## 63. Offline and Multi-Terminal Behaviour

Preserve the existing offline-first architecture.

### Internet Unavailable

When the authoritative local host is available
and existing authorization permits:

- History queries remain available.
- Existing financial documents remain available.
- Account statements remain available.
- Approved local corrections remain available.
- Approved local reversals remain available.
- Authorized local printing remains available.
- Synchronization remains pending.

Do not bypass existing online authorization restrictions.

### LAN Host Unavailable

When the terminal cannot reach the authoritative host:

- Display the actual connectivity failure.
- Disable durable financial corrections.
- Disable durable financial reversals.
- Preserve proposed input safely.
- Do not create terminal-only adjustment records.
- Do not display cached balances as authoritative current values.

### Reconnection

- Revalidate session and device.
- Refresh service readiness.
- Resolve uncertain operation outcomes.
- Refresh original record state.
- Refresh dependent financial allocations.
- Require a fresh preview when necessary.

---

## 64. Recovery and Maintenance Restrictions

Preserve existing financial readiness rules.

Inspect the actual existing restriction contracts,
including:

    recovery_maintenance

Block affected financial writes when:

- Recovery maintenance prohibits operations.
- Database financial writes are unsafe.
- Existing document numbering is unsafe.
- Device authorization is invalid.
- Staff authorization is invalid.
- Existing readiness policy prohibits the operation.

Display the actual restriction reason.

Do not bypass host replacement safeguards.

Do not modify existing recovery security rules.

---

## 65. Database and Migration Safety

Prefer existing financial correction,
reversal and printing storage.

Potential compatibility requirements include:

- Original-document references.
- Replacement-document references.
- Correction audit information.
- Reversal operation references.
- Financial dependency references.
- Actual payer verification metadata.
- Approved stall-loss adjustment references.
- Reprint reason metadata.
- Printing preference relationships.

These are conceptual requirements.

Do not automatically create new tables or columns.

### Migration Requirements

- Use the next available migration version.
- Preserve original buyer bills.
- Preserve original farmer bills.
- Preserve existing receipts and payouts.
- Preserve existing allocations.
- Preserve credits and advances.
- Preserve cheque records.
- Preserve existing correction history.
- Preserve existing reversal history.
- Preserve historical documents.
- Preserve official document counters.
- Preserve existing audit records.
- Preserve pending outbox events.
- Preserve existing foreign-key relationships.

Do not reset the database.

Do not introduce destructive migrations.

Do not rewrite original historical financial values.

---

## 66. Local Service Contracts

Reuse existing authoritative services.

Conceptual operation responsibilities:

| Operation | Responsibility |
|---|---|
| Search documents | Retrieve authorized financial history |
| Read document | Retrieve exact original document |
| Read linked documents | Retrieve authorized related records |
| Read statement | Retrieve authoritative account statement |
| Preview correction | Calculate approved financial impact |
| Correct bill | Execute approved source-linked correction |
| Preview cancellation | Identify dependencies and effects |
| Cancel bill | Execute approved cancellation |
| Preview reversal | Calculate approved reversal impact |
| Reverse payment | Execute approved payment reversal |
| Resolve operation | Retrieve original committed result |
| Read print job | Retrieve authoritative printer status |
| Retry print | Retry appropriate existing print job |
| Reprint document | Create authorized deliberate copy |
| Read print settings | Retrieve permitted preferences |
| Save print settings | Save authorized preferences |
| Test print | Perform nonfinancial printer test |

Use actual repository naming and request contracts.

### Conceptual Financial Adjustment Request

    {
      originalRecordId,
      operationType,
      proposedChanges,
      expectedRecordReferences,
      approvedImpactReference,
      reason,
      operationId
    }

This is an illustrative contract.

Use operation-specific existing schemas.

Do not force unrelated corrections and reversals
into one unsafe generic endpoint.

### Service Validation

Do not accept client-supplied financial impact totals
as authoritative committed values.

---

## 67. Synchronization Compatibility

Reuse the existing local outbox
and cloud ingestion architecture.

### Requirements

Preserve:

- Original document IDs.
- Correction IDs.
- Replacement IDs.
- Reversal IDs.
- Original financial references.
- Updated allocation relationships.
- Credit and advance effects.
- Applicable cheque effects.
- Approved audit information.
- Financial event ordering.
- Tenant isolation.
- Idempotent cloud ingestion.
- Existing pending events.

### Important

Cloud projections must interpret original
and replacement financial documents correctly.

Do not create duplicate active obligations in the cloud.

Do not create cloud reversal records
without their required source relationships.

A failed cloud upload must not reverse
a successfully committed local adjustment.

Do not repeat the financial operation
to retry synchronization.

Do not send unsupported event types to production.

---

## 68. Backup and Recovery Compatibility

Verify that existing backups preserve:

- Original financial documents.
- Correction records.
- Replacement records.
- Reversal records.
- Original allocation relationships.
- Updated allocation relationships.
- Buyer credits.
- Farmer advances.
- Cheque lifecycle information.
- Financial audit records.
- Financial operation references.
- Official document counters.
- Pending outbox events.
- Print information according to existing policy.

### Restore Verification

After restoring an isolated backup:

- Original documents remain reproducible.
- Corrections remain linked.
- Replacement documents remain linked.
- Reversal records remain linked.
- Outstanding balances reconcile.
- Available credits remain correct.
- Available advances remain correct.
- Duplicate financial adjustments remain protected
  within the approved recovery contract.
- Document-number continuation remains safe.

Do not perform destructive restore testing
against production financial records.

---

## 69. Cashier and Legacy Compatibility

Preserve all existing Cashier functionality.

Verify:

- Existing Cashier Dashboard.
- Existing Cashier navigation.
- Existing Cashier keyboard shortcuts.
- Existing Cashier permissions.
- Existing buyer billing.
- Existing farmer billing.
- Existing payment services.
- Existing correction services.
- Existing cancellation services.
- Existing reversal services.
- Existing statements.
- Existing financial document printing.
- Existing printing preferences.

### Shared Service Compatibility

When extending shared financial services:

- Preserve valid existing request behaviour.
- Preserve existing financial semantics.
- Preserve existing authorization checks.
- Preserve historical financial records.
- Introduce compatible contract boundaries where required.
- Reject unsafe incompatible requests.

Do not create a separate Billing Staff ledger.

### Feature Flag OFF

When the new workspace is disabled:

- Existing authorized screens remain available.
- Existing financial history remains accessible.
- Existing corrections remain valid.
- Existing reversals remain valid.
- Existing print jobs remain available.
- Cashier behaviour remains unchanged.

---

## 70. Common UI States

Reuse Phase 43B common UI components.

| State | Expected Behaviour |
|---|---|
| Loading History | Disable premature document actions |
| No Results | Display appropriate empty state |
| Document Selected | Display authoritative preview |
| Legacy Document | Display available historical information |
| Correction Ready | Display proposed correction fields |
| Impact Loading | Disable financial confirmation |
| Impact Ready | Display authoritative proposed effects |
| Allocation Conflict | Explain unresolved settlements |
| Payer Verification Required | Require actual payer verification |
| Unsupported Correction | Explain unavailable operation |
| Already Cancelled | Prevent duplicate cancellation |
| Already Reversed | Prevent duplicate reversal |
| Stale Preview | Refresh and require new review |
| Posting | Prevent duplicate submission |
| Corrected | Display linked correction result |
| Cancelled | Display linked cancellation result |
| Reversed | Display linked reversal result |
| Print Pending | Display existing job status |
| Print Failed | Offer safe print retry |
| Reprint Ready | Require appropriate reason |
| Printer Unavailable | Display actual printer restriction |
| Forbidden | Explain authorization restriction |
| Host Unavailable | Disable unsafe financial writes |
| Maintenance | Display actual readiness restriction |
| Unknown Outcome | Resolve original operation |
| Sync Pending | Preserve committed local result |

Do not display unavailable financial amounts
as confirmed zero values.

---

## 71. Financial Safety Invariants

Phase 43I must guarantee:

1. Original issued documents remain historically reproducible.
2. Finalized records are not edited as drafts.
3. Farmer assignment correction uses the correct source scope.
4. Buyer assignment correction applies to the whole buyer bill.
5. Actual payer is verified before payment attribution changes.
6. Original receipts and payouts remain preserved.
7. Corrected entitlements are not duplicated.
8. Unrelated sale lines remain unchanged.
9. Commission is not duplicated.
10. Packaging calculations remain historically accurate.
11. Original and replacement obligations are not counted twice.
12. Cancellation does not hard-delete financial records.
13. Farmer bill cancellation preserves valid underlying entitlements.
14. Payment reversal uses original allocation relationships.
15. Internal credit reversal creates no new cash movement.
16. Internal advance reversal creates no new cash movement.
17. Consumed credits cannot be removed without safe resolution.
18. Consumed advances cannot be removed without safe resolution.
19. Cheque reversal follows the approved cheque lifecycle.
20. Actual money recovery is not fabricated.
21. Stall-loss adjustments preserve original payout evidence.
22. Unsupported financial adjustments remain blocked.
23. Financial previews do not post transactions.
24. Duplicate correction is prevented.
25. Duplicate cancellation is prevented.
26. Duplicate reversal is prevented.
27. Concurrent stale previews cannot be committed.
28. Print retry does not repeat financial posting.
29. Reprint preserves the original document number.
30. Test printing creates no financial transaction.
31. Synchronization retry does not repeat financial posting.
32. Existing Cashier functionality remains protected.
33. Unauthorized financial operations are rejected.
34. Tenant isolation remains effective.

Use these invariants in automated regression tests.

---

## 72. User Flow Mapping

| ID | Functionality | Layout | Phase |
|---|---|---|---|
| U18 | Issued bill correction | H/B/F/C | 43I |
| U19 | Finalized bill cancellation | H/C | 43I |
| U20 | Payment reversal | H/C | 43I |
| U21 | Financial document reprint | H | 43I |
| U31 | Document and statement history | H | 43I |
| U34 | Print settings | S | 43I |

### Deferred Flows

| ID | Functionality | Target Phase |
|---|---|---|
| U23 | Buyer unpaid/partial physical return | 43J |
| U24 | Buyer paid physical return | 43J |
| U25 | Farmer return before issuance | 43J |
| U26 | Farmer return after partial payment | 43J |
| U27 | Farmer return after full payment | 43J |
| U28 | Later refund settlement | 43K |
| U29 | Returned-stock resale | 43K |
| U30 | Returned-stock disposal | 43K |
| U31 | Layout Q statement/report integration | 43L |
| U32 | Financial report viewing | 43L |
| U33 | Financial report export/print | 43L |
| U47 | Daily expenses | 43L |

Phase 43I completes the history and document
portion of U31.

The Layout Q reporting portion remains deferred.

Do not mark deferred functionality complete.

---

## 73. Required Development Order

### Step 01 — Verify Dependencies

- Inspect Phase 43F implementation.
- Inspect Phase 43G implementation.
- Inspect Phase 43H implementation.
- Verify stable financial document references.
- Verify allocation relationships.
- Review existing financial permissions.
- Review unresolved business decisions.

### Step 02 — Inspect Existing Phase 25 Services

- Correction.
- Replacement.
- Cancellation.
- Payment reversal.
- Existing financial dependency resolution.
- Existing ledger effects.
- Existing transaction boundaries.

### Step 03 — Implement History Popup

- Reuse Phase 43B popup shell.
- Implement F8.
- Implement document search.
- Implement date filters.
- Implement document-type filters.
- Implement document preview.
- Implement linked-document navigation.

### Step 04 — Implement Account Statements

- Reuse existing Phase 28 services.
- Buyer statements.
- Farmer statements.
- Original references.
- Running balances.
- Authorized statement printing.

### Step 05 — Implement Correction Mode

- Reusable Layout C.
- Original and proposed values.
- Required reason.
- Authoritative financial preview.
- Dependency validation.
- Explicit confirmation.

### Step 06 — Implement Farmer Corrections

- Incorrect farmer per source line.
- Unissued entitlement correction.
- Issued farmer bill dependency resolution.
- Existing payout and advance checks.

### Step 07 — Implement Buyer Corrections

- Whole-bill buyer assignment.
- Actual payer verification.
- Existing receipt and allocation checks.
- Correct buyer financial attribution.

### Step 08 — Implement Other Approved Corrections

- Vegetable.
- Weight.
- Price.
- Packaging.
- Package quantity.
- Historical calculation compatibility.

### Step 09 — Implement Bill Cancellation

- Buyer bill cancellation.
- Farmer bill cancellation.
- Linked financial adjustment.
- Unresolved dependency protection.

### Step 10 — Implement Payment Reversal

- Buyer receipt reversal.
- Farmer payout reversal.
- Multi-bill allocation reversal.
- Supported credit reversal.
- Supported advance reversal.
- Supported cheque reversal.

### Step 11 — Implement Printing

- Original financial document preview.
- Existing print-job retry.
- Reasoned reprint.
- Original number preservation.
- Farmer first-print verification compatibility.

### Step 12 — Implement Print Settings

- F4.
- Assigned printer.
- Approved paper profile.
- Authorized preference saving.
- Nonfinancial test printing.

### Step 13 — Integrate Dashboard and Statements

- Refresh affected parties.
- Restore affected obligations.
- Update correction and cancellation status.
- Update linked document references.
- Verify financial reconciliation.

### Step 14 — Verify Financial Safety

- Idempotency.
- Transaction rollback.
- Concurrent operation protection.
- Credit and advance dependency resolution.
- Cheque lifecycle safety.
- Authorization.
- Tenant isolation.
- Recovery restrictions.

### Step 15 — Verify Compatibility and Complete QA

- Existing Cashier workflows.
- Existing legacy financial documents.
- Existing reports.
- Synchronization.
- Backup and recovery.
- Performance.
- Traceability matrix.
- Readiness for Phase 43J.

---

## 74. Phase 43I Test Cases

Use a dedicated development or QA stall.

Use synthetic financial transactions.

Do not perform destructive financial tests
against production records.

Preserve existing master roadmap test identifiers
where applicable.

Map the following expanded tests into the
existing project test tracker.

### I01 — History Search

Prepare:

- Buyer bill.
- Farmer bill.
- Receipt.
- Farmer payout.

Search using party code and document number.

Expected:

- Exact authorized documents are retrieved.
- Correct financial statuses are displayed.
- Original document references are preserved.

---

### I02 — History Date and Type Filters

Prepare financial documents across multiple dates.

Apply date and document-type filters.

Expected:

- Only matching authorized records appear.
- Original transaction dates remain unchanged.
- Failed queries are not displayed as valid empty results.

---

### I03 — Linked Document Navigation

Open a buyer bill with related farmer entitlements,
farmer bill and receipt.

Expected:

- Related documents are identifiable.
- Exact stable IDs are preserved.
- Back navigation restores the original history context.

---

### I04 — Buyer and Farmer Statements

Open statements for parties with existing
sales, payments and allocations.

Expected:

- Opening balance is correct.
- Running balance is correct.
- Closing balance is correct.
- Original document references remain accessible.
- Internal allocations are not treated as new cash movement.

---

### I05 — Farmer Assignment Correction Before Issuance

Fixture:

    Original Farmer: SU
    Correct Farmer: NI
    Source Entitlement: Rs.1,850

Correct the source farmer.

Expected:

    Farmer SU affected entitlement decreases by Rs.1,850.

    Farmer NI affected entitlement increases by Rs.1,850.

Verify:

- Original buyer document remains available.
- Original financial values remain preserved.
- No duplicate entitlement is created.
- No automatic payment is created.

---

### I06 — Farmer Correction in Multi-Farmer Buyer Bill

Prepare one buyer bill containing three farmer lines.

Correct the farmer assignment of the second line.

Expected:

- Only the intended line's active assignment changes.
- Unrelated farmer entitlements remain unchanged.
- Buyer principal remains unchanged
  for an identity-only correction.

---

### I07 — Farmer Correction After Farmer Bill Issuance

Prepare an unpaid issued F bill
linked to the affected source.

Attempt an authorized correction.

Expected:

- Existing source dependencies are identified.
- Approved correction or replacement is used.
- Original F document remains preserved.
- No source entitlement is duplicated.

If unsupported, confirm safe blocking.

---

### I08 — Farmer Correction With Existing Payout

Prepare:

    Farmer Entitlement: Rs.10,000

    Existing Payout: Rs.8,000

    Remaining Payable: Rs.2,000

Attempt to correct the farmer identity.

Expected:

- Existing payout is identified.
- Actual recipient dependency is displayed.
- Payout is not automatically transferred.
- Unsupported allocation resolution is blocked.

---

### I09 — Untraceable Incorrect Farmer Payout

Prepare an approved synthetic wrong-payout scenario.

Use the existing approved loss-resolution contract.

Expected:

- Original payout remains preserved.
- Correct farmer obligation is represented accurately.
- Loss reason is recorded.
- No false recovery or cash reversal is created.
- Approved loss adjustment is counted once.

If the accounting contract is unavailable,
record the positive test as BLOCKED.

---

### I10 — Incorrect Buyer on Unpaid Bill

Fixture:

    Incorrect Buyer: KA

    Correct Buyer: NI

    Bill Total: Rs.100,000

    Settled Amount: Rs.0

Expected:

- Correct active obligation belongs to NI.
- Original KA document remains historical.
- Farmer source entitlements are not duplicated.
- No new sale revenue is incorrectly created.

---

### I11 — Incorrect Buyer on Partially Paid Bill

Fixture:

    Original Bill: Rs.100,000

    Existing Receipt: Rs.80,000

    Outstanding: Rs.20,000

Verify the actual payer.

Perform only an approved correction
that resolves the existing receipt allocation.

Expected:

- Actual payment attribution is preserved or
  corrected through the approved mechanism.
- No duplicate Rs.80,000 cash receipt is created.
- Resulting balances reconcile.
- Original receipt remains accessible.

---

### I12 — Incorrect Buyer Without Payer Verification

Attempt buyer correction with an existing receipt
without confirming the actual payer.

Expected:

- Automatic payment reassignment is blocked.
- Original bill remains preserved.
- Original receipt remains preserved.
- Clear verification requirement is displayed.

---

### I13 — Weight Correction

Fixture:

    Original Weight: 25 kg
    Corrected Weight: 20 kg
    Price: Rs.100/kg
    Commission: Rs.5/kg
    Rent: Rs.0

Expected under the approved calculation:

    Original Vegetable Value: Rs.2,500

    Corrected Vegetable Value: Rs.2,000

    Corrected Commission: Rs.100

    Corrected Farmer Entitlement: Rs.1,900

Verify original snapshots remain preserved.

---

### I14 — Price and Commission Boundary Correction

Prepare a historical sale with an approved
versioned commission rule.

Correct the price across a commission boundary.

Expected:

- Approved correction calculation policy is used.
- Original historical commission remains reproducible.
- Corrected financial impact reconciles.
- Current unrelated commission rules are not
  silently substituted.

---

### I15 — Vegetable and Packaging Correction

Correct an eligible vegetable or packaging entry.

Expected:

- Original values remain preserved.
- Corrected values are represented through
  the approved financial adjustment.
- Applicable weight and rent calculations reconcile.
- No unsupported historical calculation is fabricated.

---

### I16 — Correction With Excess Existing Allocation

Fixture:

    Original Bill: Rs.100,000

    Existing Allocation: Rs.80,000

    Proposed Corrected Total: Rs.60,000

Expected:

- Excess allocation of Rs.20,000 is identified.
- Approved resolution is required.
- No negative outstanding balance is created.
- No automatic unsupported refund is created.
- Confirmation remains blocked if unresolved.

---

### I17 — Unpaid Buyer Bill Cancellation

Fixture:

    Buyer Bill: Rs.10,000

    Existing Payments: Rs.0

Cancel through an approved eligible path.

Expected:

- Original T bill remains in History.
- Active obligation is reversed.
- Related financial effects reconcile.
- Original financial values remain reproducible.

---

### I18 — Buyer Cancellation With Existing Payments

Attempt cancellation of a partially paid buyer bill.

Expected:

- Existing receipts are identified.
- Existing allocations are identified.
- Approved dependency resolution is required.
- Unsafe cancellation is rejected.

---

### I19 — Buyer Cancellation With Issued Farmer Bill

Prepare a buyer sale already included
in an issued farmer bill.

Attempt buyer cancellation.

Expected:

- Farmer bill dependency is identified.
- Related payouts and advances are inspected.
- Approved resolution is required.
- No underlying farmer obligation disappears
  through an unsupported cancellation.

---

### I20 — Farmer Bill Cancellation

Prepare an issued unpaid farmer bill
with valid underlying source entitlements.

Execute an approved cancellation.

Expected:

- Original F document remains available.
- Source membership follows the approved contract.
- Underlying valid farmer liability is preserved.
- No duplicate eligible source obligation is created.

---

### I21 — Buyer Receipt Reversal

Fixture:

    Buyer Bill: Rs.100,000

    Existing Receipt: Rs.80,000

    Remaining: Rs.20,000

Execute a valid approved full receipt reversal.

Expected:

    Remaining Outstanding: Rs.100,000

Verify:

- Original receipt remains available.
- Correct reversal reference exists.
- Original bill number remains unchanged.
- Approved money movement reconciles.

---

### I22 — Farmer Payout Reversal

Fixture:

    Entitlement: Rs.200,000

    Payout: Rs.50,000

    Remaining: Rs.150,000

Execute a valid approved payout reversal.

Expected:

    Remaining Payable: Rs.200,000

Verify:

- Original F number remains unchanged.
- Original payout remains available.
- No duplicate farmer entitlement is created.
- No false cash recovery is recorded.

---

### I23 — Buyer Bill-to-Bill Reversal

Original Receipt:

    Rs.25,000

Original Allocations:

    Previous Bill: Rs.20,000

    Current Bill: Rs.5,000

Execute an approved full reversal.

Expected:

- Both original allocations are reversed.
- Both original obligations reopen correctly.
- Original document numbers remain unchanged.
- Financial movement is not reversed twice.

---

### I24 — Farmer Bill-to-Bill Reversal

Prepare one farmer payout
allocated to two existing F bills.

Reverse the eligible payout.

Expected:

- Both original allocation relationships are resolved.
- Both farmer bill balances reconcile.
- No new farmer bill is issued.
- No duplicate entitlement is created.

---

### I25 — Receipt Reversal With Consumed Credit

Fixture:

    Original Receipt: Rs.12,000

    Original Bill Allocation: Rs.10,000

    Credit Created: Rs.2,000

    Credit Subsequently Applied: Rs.2,000

Attempt original receipt reversal.

Expected:

- Dependent credit application is identified.
- Unsupported reversal is blocked.
- Credit cannot disappear while its
  settlement remains active.

---

### I26 — Buyer Credit Application Reversal

Fixture:

    Original Available Credit: Rs.2,000

    Credit Applied: Rs.2,000

Execute approved application reversal.

Expected:

    Restored Credit: Rs.2,000

    Target Bill Balance increases by Rs.2,000.

    New Cash Movement: Rs.0.

---

### I27 — Farmer Advance Application Reversal

Fixture:

    Original Advance: Rs.20,000

    Applied Advance: Rs.15,000

    Available Advance: Rs.5,000

Reverse the eligible application.

Expected:

    Available Advance: Rs.20,000

    Target Farmer Payable increases by Rs.15,000.

    New Cash Movement: Rs.0.

---

### I28 — Advance Payout With Existing Applications

Attempt reversal of an advance payout
that has already been partially applied.

Expected:

- Dependent applications are identified.
- Original payout cannot be removed unsafely.
- Approved dependency resolution is required.

---

### I29 — Cheque Reversal

Prepare an eligible cheque handover
with an original F bill allocation.

Execute the existing approved reversal operation.

Expected:

- Original cheque reference remains unchanged.
- Leading zeros remain preserved.
- Applicable farmer liability is restored correctly.
- Existing cheque lifecycle remains valid.
- No false cash movement is created.

---

### I30 — Unsupported Cheque Reversal

Attempt reversal from an incompatible
existing cheque state.

Expected:

- Reversal is rejected.
- Original cheque state remains unchanged.
- Original financial allocations remain valid.
- Clear restriction is displayed.

---

### I31 — Original and Replacement History

Complete an approved finalized bill correction.

Open both original and replacement documents.

Expected:

- Both documents remain accessible.
- Original values remain reproducible.
- Linked relationships are visible.
- Staff, reason and timestamp are visible.
- Active financial obligations are not counted twice.

---

### I32 — Duplicate Correction Protection

Submit one valid correction.

Retry using the same operation ID.

Expected:

- Exactly one logical correction exists.
- Original committed result is returned.
- No duplicate replacement bill exists.
- Financial effects are applied once.

---

### I33 — Duplicate Cancellation Protection

Cancel an eligible bill.

Repeat the same operation.

Expected:

- One cancellation effect.
- Original document remains available.
- No duplicate reversal.
- No duplicate balance adjustment.

---

### I34 — Duplicate Payment Reversal

Reverse an eligible payment.

Retry the same operation.

Attempt another incompatible reversal
against the already reversed payment.

Expected:

- Original reversal is resolved safely.
- Financial effects are reversed once.
- No duplicate restored credit or advance exists.

---

### I35 — Concurrent Correction and Payment

Prepare a correction preview on Terminal A.

Post an eligible payment on Terminal B.

Attempt to confirm Terminal A's old preview.

Expected:

- Stale financial preview is rejected.
- Latest allocations are retrieved.
- Fresh confirmation is required.

---

### I36 — Atomic Correction Rollback

Use existing financial failure-injection tests.

Simulate failure during:

- Correction record creation.
- Replacement creation.
- Financial ledger adjustment.
- Source linkage.
- Audit persistence.
- Outbox persistence.

Expected:

- No partial correction remains.
- Original balances remain consistent.
- No orphan replacement exists.

---

### I37 — Atomic Reversal Rollback

Simulate failure during:

- Reversal creation.
- Allocation restoration.
- Credit restoration.
- Advance restoration.
- Cheque state adjustment.

Expected:

- No partial financial reversal remains.
- Original financial state remains consistent.

---

### I38 — Unknown Financial Outcome

Simulate network loss after a correction
or reversal has committed.

Reconnect and resolve the original operation.

Expected:

- Original committed result is recovered.
- No duplicate financial operation is created.
- Dashboard refreshes correctly.

---

### I39 — Buyer Bill Reprint

Select an existing printed buyer bill.

Enter a valid reprint reason.

Request reprint.

Expected:

- Original T number is preserved.
- Original financial values are preserved.
- REPRINT is displayed.
- Reprint audit information is recorded.
- No new financial transaction is created.

---

### I40 — Farmer Bill Reprint

Select an existing issued farmer bill.

Request authorized reprint.

Expected:

- Original F number remains unchanged.
- Original T source references remain unchanged.
- Historical entitlement remains unchanged.
- Existing farmer verification policy remains effective.

---

### I41 — Print Retry After Failure

Create an eligible issued document.

Simulate original print failure.

Restore printer availability.

Retry the appropriate existing print job.

Expected:

- Original financial document is reused.
- Financial transaction count remains unchanged.
- Print status is separate from financial status.

---

### I42 — Corrected or Cancelled Document Printing

Select an original corrected or cancelled document.

Preview and print using the approved policy.

Expected:

- Original financial values remain preserved.
- Original document number remains unchanged.
- Historical status is represented correctly.
- Original document is not treated as
  a new active financial obligation.

---

### I43 — Legacy Document Printing

Reprint applicable pre-upgrade documents.

Expected:

- Existing documents remain readable.
- Existing original numbers remain unchanged.
- Missing historical information is not fabricated.
- Existing Sinhala rendering remains supported.

---

### I44 — Print Preferences

Press F4.

Select an authorized printer and paper profile.

Save the preferences.

Reopen Layout S.

Expected:

- Approved settings persist.
- Existing configuration scope is respected.
- Unauthorized settings cannot be changed.

---

### I45 — Nonfinancial Test Print

Execute a test print from Layout S.

Verify:

- Sinhala text.
- Paper width.
- Margins.
- Alignment.
- Printer output.

Expected:

- No financial record is created.
- No T or F number is consumed.
- Existing financial balances remain unchanged.

---

### I46 — Printer Unavailable

Select an unavailable assigned printer.

Attempt an authorized test print.

Expected:

- Actual printer failure is displayed.
- No false print success is displayed.
- Financial records remain unchanged.

---

### I47 — Authorization and Tenant Isolation

Attempt:

- Unauthorized financial history access.
- Unauthorized correction.
- Unauthorized cancellation.
- Unauthorized payment reversal.
- Unauthorized reprint.
- Unauthorized printer preference changes.
- Cross-stall document access.

Expected:

- Unauthorized operations are rejected.
- Direct service requests are also rejected.
- No unauthorized financial information is exposed.
- No financial mutation occurs.

---

### I48 — Offline and Host Failure

Disconnect internet while preserving LAN.

Test approved local history and financial operations.

Disconnect the terminal from the local host.

Expected:

- Supported local operations remain available
  without internet.
- Unsafe financial writes are blocked
  when the host is unavailable.
- Uncertain operation outcomes resolve safely.

---

### I49 — Dashboard and Statement Reconciliation

Execute approved:

- Buyer correction.
- Farmer correction.
- Buyer cancellation.
- Receipt reversal.
- Payout reversal.

Compare Dashboard cards and financial statements.

Expected:

- Affected balances are correct.
- Original document references remain unchanged.
- Cancelled and replacement obligations
  are not counted twice.
- Financial statements reconcile.

---

### I50 — Synchronization Compatibility

Create approved synthetic correction
and reversal operations.

Synchronize through the existing outbox.

Retry synchronization.

Expected:

- Original and linked document references are preserved.
- Financial effects are applied once.
- Local and cloud balances reconcile.
- Event dependencies remain valid.

---

### I51 — Backup and Restore

Create an isolated backup containing:

- Original financial documents.
- Corrections.
- Replacements.
- Cancellations.
- Reversals.
- Audit information.

Restore into an isolated environment.

Expected:

- Original documents remain reproducible.
- Linked relationships remain intact.
- Financial balances reconcile.
- Duplicate operation protection remains effective
  within the approved recovery contract.

---

### I52 — Cashier and Feature Flag Regression

Enable the Billing Staff workspace.

Test Phase 43I functionality.

Sign in as Cashier.

Test existing workflows and shortcuts.

Disable the Billing Staff feature flag.

Expected:

- Existing Cashier behaviour remains unchanged.
- Existing shared service contracts remain compatible.
- Historical financial records remain accessible.

---

### I53 — Keyboard and Confirmation Safety

Open History using F8.

Navigate using the keyboard.

Open an eligible correction.

Enter a reason.

Press Enter to reach preview and confirmation.

Confirm once and hold Enter briefly.

Expected:

- No unreviewed financial operation is posted.
- Exactly one logical adjustment is created.
- Focus remains correct.
- Existing Cashier shortcuts remain unchanged.

---

### I54 — Performance and Capacity

Use the established Phase 43 workload.

Measure:

- History search.
- Large statement loading.
- Linked-document retrieval.
- Financial impact preview.
- Correction commit.
- Cancellation commit.
- Reversal commit.
- Dashboard refresh.
- Print-job creation.
- Outbox processing.

Expected:

- Existing performance requirements remain satisfied.
- Queries remain bounded.
- No excessive database contention occurs.
- Financial correctness remains protected.

Record actual measurements.

---

## 75. Required Regression Testing

Discover and use actual repository test commands.

Execute applicable checks:

- Lint.
- Type checking.
- Unit tests.
- Integration tests.
- Desktop build.
- Local service build.
- Shared contract tests.
- Buyer bill tests.
- Farmer bill tests.
- Financial ledger tests.
- Existing Phase 25 correction tests.
- Existing cancellation tests.
- Existing payment reversal tests.
- Allocation tests.
- Buyer credit tests.
- Farmer advance tests.
- Cheque lifecycle tests.
- Financial statement tests.
- Outstanding balance tests.
- Historical snapshot tests.
- Document numbering tests.
- Print-job tests.
- Reprint tests.
- Printer preference tests.
- Idempotency tests.
- Transaction rollback tests.
- LAN concurrency tests.
- Authorization tests.
- Tenant isolation tests.
- Migration tests.
- Financial report reconciliation tests.
- Synchronization tests.
- Backup and recovery tests.
- Existing Cashier regression tests.
- Applicable Phase 41–43 performance tests.

Do not change existing test expectations
merely to hide a regression.

Record pre-existing and newly introduced failures separately.

---

## 76. Simple Developer Smoke Test

This smoke test verifies the minimum development
foundation before starting Phase 43J.

It does not replace full Phase 43I acceptance.

### Setup

1. Start the existing local stall service.
2. Apply required migrations if necessary.
3. Enable the Billing Staff workspace:

       $env:POLIVO_BILLING_STAFF_WORKSPACE = "1"

4. Start or restart Desktop.
5. Sign in as an authorized local staff member.
6. Prepare synthetic buyer and farmer financial records.
7. Verify the relevant existing capabilities.

Do not grant missing permissions merely
to complete the smoke test.

### Smoke 01 — History

1. Press F8.
2. Search an existing T bill number.
3. Open the document.
4. Inspect related farmer bill and receipt.

Expected:

- Correct original document opens.
- Original financial values are visible.
- Linked records are identifiable.

### Smoke 02 — Farmer Assignment Correction

Prepare an eligible unpaid source entitlement:

    Original Farmer: SU

    Correct Farmer: NI

    Entitlement: Rs.1,850

Correct the farmer assignment through Layout C.

Expected:

- Original SU obligation is adjusted correctly.
- Correct NI obligation is established.
- No duplicate farmer entitlement exists.
- Original document remains available.

### Smoke 03 — Buyer Correction

Prepare an eligible unpaid buyer bill.

Correct Buyer KA to Buyer NI.

Expected:

- Correct active obligation belongs to NI.
- Original KA financial document remains historical.
- Original source farmer relationships remain valid.

### Smoke 04 — Buyer Receipt Reversal

Prepare:

    Buyer Bill: Rs.10,000

    Received: Rs.8,000

    Remaining: Rs.2,000

Execute an approved valid receipt reversal.

Expected:

    Remaining Outstanding: Rs.10,000

Verify:

- Original receipt remains accessible.
- Linked reversal exists.
- Dashboard reflects the reopened obligation.

Use synthetic financial records and the approved
reversal semantics.

### Smoke 05 — Farmer Payout Reversal

Prepare:

    Farmer Bill: Rs.10,000

    Payout: Rs.4,000

    Remaining: Rs.6,000

Execute an approved valid payout reversal.

Expected:

    Remaining Payable: Rs.10,000

Verify:

- Original F number remains unchanged.
- Original payout remains available.
- No duplicate farmer entitlement exists.

### Smoke 06 — Cancellation

Select an eligible unpaid synthetic buyer bill.

Review the dependencies.

Confirm cancellation.

Expected:

- Active obligation is removed through
  the approved cancellation contract.
- Original document remains in History.
- Related financial effects reconcile.

### Smoke 07 — Reprint

Select an existing printed financial document.

Enter:

    Customer requested another copy.

Request reprint.

Expected:

- Original document number remains unchanged.
- REPRINT is displayed.
- No new financial transaction is created.

### Smoke 08 — Printer Settings

1. Press F4.
2. Select an authorized printer.
3. Review the paper profile.
4. Perform Test Print.
5. Save permitted preferences.

Expected:

- Approved preferences remain saved.
- Test print creates no financial records.

If printer hardware is unavailable,
record live printing as NOT RUN.

### Smoke 09 — Financial Reconciliation

Inspect:

- Buyer outstanding balances.
- Farmer outstanding balances.
- Original financial documents.
- Correction relationships.
- Reversal relationships.
- Account statements.
- Dashboard cards.

Verify that no financial obligation
or money movement has been duplicated.

### Smoke Completion

Record the actual results.

Return the feature flag to OFF
when the new workspace is not being tested.

Full LAN, printer, cloud, backup and performance
acceptance must remain recorded as pending
unless actually executed.

---

## 77. Full Manual QA Checklist

### History and Statements

- [ ] F8 opens History.
- [ ] Dashboard remains visible.
- [ ] Search by short code works.
- [ ] Search by bill number works.
- [ ] Date filtering works.
- [ ] Document-type filtering works.
- [ ] Buyer bills remain accessible.
- [ ] Farmer bills remain accessible.
- [ ] Receipts remain accessible.
- [ ] Farmer payouts remain accessible.
- [ ] Linked documents are visible.
- [ ] Buyer statements reconcile.
- [ ] Farmer statements reconcile.

### Corrections

- [ ] Layout C opens correctly.
- [ ] Original values remain read-only.
- [ ] Proposed values can be entered.
- [ ] Correction reason is required.
- [ ] Financial impact is authoritative.
- [ ] Farmer correction uses the correct line scope.
- [ ] Buyer correction uses whole-bill scope.
- [ ] Actual payer verification is required where applicable.
- [ ] Existing allocations are inspected.
- [ ] Existing farmer payouts are inspected.
- [ ] Unresolved dependencies block confirmation.
- [ ] Original financial documents remain preserved.
- [ ] Replacement and reversal references are linked.
- [ ] Approved stall-loss handling preserves actual payout history.

### Cancellation

- [ ] Eligible buyer cancellation works.
- [ ] Eligible farmer cancellation works.
- [ ] Existing payments are inspected.
- [ ] Existing source dependencies are inspected.
- [ ] Unsupported cancellation is blocked.
- [ ] Cancelled documents remain available.
- [ ] Valid underlying farmer obligations are preserved.
- [ ] No financial record is hard-deleted.

### Reversals

- [ ] Buyer receipt reversal works.
- [ ] Farmer payout reversal works.
- [ ] Buyer Bill-to-Bill reversal works.
- [ ] Farmer Bill-to-Bill reversal works.
- [ ] Credit reversal dependencies are protected.
- [ ] Advance reversal dependencies are protected.
- [ ] Supported cheque reversal works.
- [ ] Unsupported cheque reversal is blocked.
- [ ] No false money recovery is recorded.
- [ ] Original financial transactions remain accessible.

### Printing

- [ ] Original printing remains operational.
- [ ] Print retry uses the existing job or document.
- [ ] Reprint requires the approved reason.
- [ ] REPRINT preserves the original number.
- [ ] Original financial values remain unchanged.
- [ ] Farmer verification remains effective.
- [ ] Historical pre-upgrade documents remain printable.
- [ ] Printer failure does not affect committed transactions.

### Print Settings

- [ ] F4 opens Layout S.
- [ ] Assigned printer is displayed.
- [ ] Paper profile is displayed.
- [ ] Authorized preference changes work.
- [ ] Unauthorized preference changes are rejected.
- [ ] Test print works.
- [ ] Sinhala text renders correctly.
- [ ] Paper width and margins are correct.
- [ ] Test print creates no financial transaction.

### Financial Safety

- [ ] Duplicate correction is prevented.
- [ ] Duplicate cancellation is prevented.
- [ ] Duplicate reversal is prevented.
- [ ] Stale financial previews are rejected.
- [ ] Failed atomic operations roll back safely.
- [ ] Unknown outcomes resolve safely.
- [ ] Original and replacement obligations are not duplicated.
- [ ] Existing credits and advances remain consistent.
- [ ] Existing financial statements reconcile.

### Security and Compatibility

- [ ] Existing authorization is enforced.
- [ ] Only approved permission changes are introduced.
- [ ] Existing Cashier workflows remain unchanged.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Tenant isolation remains effective.
- [ ] Offline behaviour remains correct.
- [ ] Recovery restrictions remain effective.
- [ ] Synchronization remains compatible.
- [ ] Backup and recovery remain operational.
- [ ] Required QA evidence is recorded.
- [ ] Feature flag remains disabled by default.

---

## 78. Business Decision Register

Review and update the existing Phase 43A decision register.

Do not introduce competing decision IDs.

### Decision 01 — Role and Capability Boundary

Confirm:

- Financial history permissions.
- Finalized correction permissions.
- Cancellation permissions.
- Payment reversal permissions.
- Reprint permissions.
- Printer preference permissions.
- Approved loss-adjustment permissions.

### Decision 02 — Packaging Rules

Verify:

- Historical package snapshots.
- Approved packaging correction calculations.
- Existing rent adjustment policy.
- Existing source financial relationships.

### Decision 03 — Financial Precision and Rounding

Verify:

- Correction precision.
- Replacement calculation precision.
- Allocation reversal precision.
- Existing rounding adjustments.
- Financial report reconciliation.

### Historical Correction Policy

Confirm:

- Correction transaction semantics.
- Replacement-document policy.
- Historical versus replacement commission rules.
- Historical package-rule treatment.
- Existing price-history correction policy.

### Incorrect Buyer Policy

Confirm:

- Actual payer verification.
- Existing receipt reallocation.
- Unverified payer restrictions.
- Existing credit and refund dependencies.

### Incorrect Farmer Payout Policy

Confirm:

- Actual recipient verification.
- Existing payout correction.
- Recoverable payment treatment.
- Unrecoverable payout treatment.
- Approved stall-loss accounting.
- Required loss reason.

### Cancellation Policy

Confirm:

- Buyer bill eligibility.
- Farmer bill eligibility.
- Source-line dependency resolution.
- Existing receipt and payout dependency handling.

### Reversal Policy

Confirm:

- Full versus partial reversal support.
- Actual cash and bank reversal semantics.
- Credit dependency resolution.
- Advance dependency resolution.
- Cheque lifecycle restrictions.
- Existing reversal numbering.

### Printing Policy

Confirm:

- Original print lifecycle.
- Pending and failed job retry.
- Deliberate reprint.
- Required reprint reason.
- Original number preservation.
- Historical document status annotations.
- First-print verification.
- Printing preference scope.

Do not silently invent missing accounting
or authorization policies.

Keep affected operations unavailable
until the necessary decisions are approved.

---

## 79. QA Evidence Requirements

For every executed test, record:

- Test case ID.
- Related user flow ID.
- Git commit SHA.
- Environment.
- Local database migration version.
- Cloud schema version where applicable.
- Test stall.
- Staff role.
- Staff identity.
- Terminal identifier.
- Original document ID.
- Original document number.
- Original financial transaction ID.
- Original party identity.
- Correct party identity.
- Original values.
- Proposed corrected values.
- Financial impact.
- Existing allocation references.
- Credit references.
- Advance references.
- Cheque references.
- Correction ID.
- Replacement ID.
- Reversal ID.
- Financial operation ID.
- Print-job ID.
- Expected result.
- Actual result.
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

## 80. Required Deliverables

Follow existing repository documentation conventions.

Create or update documents equivalent to:

1. phase-43i-implementation-summary.md
2. phase-43i-history-and-document-contracts.md
3. phase-43i-finalized-correction-contracts.md
4. phase-43i-cancellation-and-reversal-contracts.md
5. phase-43i-party-correction-and-allocation-resolution.md
6. phase-43i-printing-and-reprint-contracts.md
7. phase-43i-printer-settings.md
8. phase-43i-financial-reconciliation.md
9. phase-43i-test-results.md
10. phase-43i-acceptance-checklist.md

Update the existing Phase 43A traceability matrix.

Record:

- U18 implementation status.
- U19 implementation status.
- U20 implementation status.
- U21 implementation status.
- U31 history and statement status.
- U34 implementation status.
- Existing financial services reused.
- Approved capability changes, if any.
- Existing correction semantics.
- Existing cancellation semantics.
- Existing reversal semantics.
- Actual payer verification.
- Existing stall-loss policy compatibility.
- Source-linked replacement records.
- Credit and advance dependency protection.
- Cheque reversal compatibility.
- Printing integration.
- Existing Cashier compatibility.
- Database migration changes.
- Synchronization changes.
- Test results.
- Remaining blockers.
- Dependencies for Phase 43J.

Use existing project trackers and ADRs
instead of creating unnecessary duplicate documentation.

---

## 81. Acceptance Criteria

Phase 43I full acceptance requires:

### History and Statements

- [ ] F8 opens Layout H.
- [ ] Dashboard remains visible.
- [ ] Authorized document search works.
- [ ] Date and type filters work.
- [ ] Original document previews work.
- [ ] Linked document navigation works.
- [ ] Existing buyer statements remain correct.
- [ ] Existing farmer statements remain correct.
- [ ] U31 history functionality is verified.

### Corrections

- [ ] Layout C is implemented.
- [ ] Original financial values remain read-only.
- [ ] Approved proposed corrections work.
- [ ] Correction reason is required.
- [ ] Authoritative impact preview is implemented.
- [ ] Incorrect farmer correction uses line-level scope.
- [ ] Incorrect buyer correction uses whole-bill scope.
- [ ] Actual payer verification is implemented.
- [ ] Existing financial dependencies are inspected.
- [ ] Unresolved allocations block financial posting.
- [ ] Original financial history remains preserved.
- [ ] Replacement and reversal relationships remain valid.
- [ ] Approved stall-loss treatment is safely supported
      or explicitly recorded as blocked.
- [ ] U18 is verified within the approved scope.

### Cancellation

- [ ] Eligible buyer cancellation works.
- [ ] Eligible farmer cancellation works.
- [ ] Existing source dependencies are resolved safely.
- [ ] Existing payments are handled safely.
- [ ] Cancelled documents remain historically available.
- [ ] No valid farmer entitlement is incorrectly removed.
- [ ] U19 is verified within the approved scope.

### Reversal

- [ ] Eligible buyer receipt reversal works.
- [ ] Eligible farmer payout reversal works.
- [ ] Bill-to-Bill allocation reversal works.
- [ ] Credit dependency protection works.
- [ ] Advance dependency protection works.
- [ ] Supported cheque reversal follows existing rules.
- [ ] Original payment documents remain preserved.
- [ ] Actual cash movement is represented accurately.
- [ ] U20 is verified within the approved scope.

### Printing

- [ ] Original printing remains operational.
- [ ] Safe print-job retry works.
- [ ] Reasoned reprint works.
- [ ] Original document numbers remain unchanged.
- [ ] REPRINT is displayed for deliberate copies.
- [ ] Existing farmer first-print verification is preserved.
- [ ] Historical documents remain printable.
- [ ] Printing creates no unintended financial transaction.
- [ ] U21 is verified.

### Print Settings

- [ ] F4 opens Layout S.
- [ ] Authorized printer selection works.
- [ ] Approved paper profile selection works.
- [ ] Authorized preferences remain saved.
- [ ] Nonfinancial test printing works.
- [ ] Required Sinhala rendering and paper checks pass.
- [ ] U34 is verified.

### Financial Integrity

- [ ] Original documents remain reproducible.
- [ ] Original and replacement obligations are not duplicated.
- [ ] Duplicate corrections are prevented.
- [ ] Duplicate cancellations are prevented.
- [ ] Duplicate reversals are prevented.
- [ ] Concurrent operations are handled safely.
- [ ] Unknown financial outcomes are recoverable.
- [ ] Failed atomic operations leave no partial effects.
- [ ] Existing buyer balances reconcile.
- [ ] Existing farmer balances reconcile.
- [ ] Existing credits and advances reconcile.
- [ ] Existing financial reports reconcile.

### Security and Compatibility

- [ ] Existing authorization remains effective.
- [ ] Only explicitly approved permission changes are introduced.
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

Do not declare full Phase 43I acceptance
while required financial, authorization
or compatibility checks remain blocked.

Independent development readiness must be recorded
separately from production acceptance.

---

## 82. Completion Report

After implementing Phase 43I,
provide the following completion report.

### Phase Status

- Implementation: COMPLETE / INCOMPLETE
- Acceptance: PASS / FAIL / BLOCKED
- Developer Smoke: PASS / FAIL / NOT RUN
- Manual QA: PASS / FAIL / NOT RUN
- Permission Readiness: READY / BLOCKED
- Financial Rollout: READY / BLOCKED
- Printing Readiness: READY / BLOCKED
- Phase 43J Development Readiness: READY / BLOCKED

### Implementation Summary

Describe:

- History and Documents popup.
- F8 navigation.
- Document search.
- Date and type filters.
- Financial document preview.
- Linked document navigation.
- Buyer statements.
- Farmer statements.
- Correction mode.
- Farmer assignment correction.
- Buyer assignment correction.
- Actual payer verification.
- Other approved finalized corrections.
- Cancellation.
- Payment reversal.
- Allocation dependency resolution.
- Credit and advance compatibility.
- Cheque reversal compatibility.
- Existing stall-loss policy compatibility.
- Financial impact preview.
- Audit information.
- Reprint.
- Print retry.
- F4 printer settings.
- Test printing.
- Dashboard refresh.
- Financial reconciliation.

### Files Changed

List:

- Files created.
- Files updated.
- Existing components reused.
- Existing financial services reused.
- Existing print services reused.
- Shared contracts updated.
- Database migrations.
- Synchronization changes.
- Capability matrix changes.
- Tests created or updated.

### Financial Verification

Provide actual verified results:

    Original Document Number:

    Original Party:

    Corrected Party:

    Original Financial Amount:

    Corrected Financial Amount:

    Financial Difference:

    Original Allocations:

    Resolved Allocations:

    Buyer Balance Before:

    Buyer Balance After:

    Farmer Balance Before:

    Farmer Balance After:

    Credit Effects:

    Advance Effects:

    Cheque Effects:

    Actual Money Movement:

    Correction Reference:

    Replacement Reference:

    Reversal Reference:

    Financial Operation ID:

Do not invent financial results.

### Printing Verification

Provide:

    Original Document Reference:

    Original Print Status:

    Print Retry Result:

    Reprint Reason:

    Reprint Document Number:

    Selected Printer:

    Paper Profile:

    Test Print Result:

    Sinhala Rendering Result:

    Financial Record Count Before:

    Financial Record Count After:

### Testing Results

Provide:

- Automated tests executed.
- Manual tests executed.
- Passed tests.
- Failed tests.
- Blocked tests.
- Unexecuted tests.
- Correction results.
- Cancellation results.
- Reversal results.
- Financial reconciliation results.
- Duplicate operation results.
- Concurrent operation results.
- Transaction rollback results.
- Printing results.
- Synchronization results.
- Backup and recovery results.
- Performance measurements.
- Existing Cashier regression results.

### Remaining Limitations

Identify:

- Existing permission restrictions.
- Unsupported correction categories.
- Unsupported cancellation dependencies.
- Unsupported payment reversals.
- Unresolved credit or advance dependencies.
- Unsupported cheque lifecycle transitions.
- Unresolved stall-loss accounting.
- Missing historical document information.
- Pending live LAN QA.
- Pending live printer QA.
- Pending synchronization QA.
- Pending backup and recovery QA.

### Manual Tasks

Provide simple beginner-friendly instructions
for any manual tasks I must complete.

Include:

1. Starting the local stall service.
2. Applying required migrations.
3. Enabling the Billing Staff workspace.
4. Signing in with the intended authorized staff role.
5. Opening History using F8.
6. Searching existing buyer and farmer bills.
7. Reviewing linked receipts and payments.
8. Testing an incorrect farmer correction.
9. Testing an incorrect buyer correction.
10. Testing an eligible bill cancellation.
11. Testing a buyer receipt reversal.
12. Testing a farmer payout reversal.
13. Checking original and replacement documents.
14. Checking account statements.
15. Testing reprinting.
16. Testing print failure and safe retry.
17. Opening printer settings using F4.
18. Testing the assigned printer.
19. Performing a nonfinancial test print.
20. Checking Dashboard balances.
21. Returning the feature flag to its default OFF state.

Separate essential developer smoke checks
from complete production acceptance.

Do not request unnecessary external configuration.

---

## 83. Readiness for Phase 43J

Phase 43J will implement physical buyer
and farmer return workflows.

Before starting Phase 43J, verify:

- [ ] Posted buyer bills have stable identities.
- [ ] Issued farmer bills have stable identities.
- [ ] Original sale lines have stable source references.
- [ ] Original billing weights are preserved.
- [ ] Original prices are preserved.
- [ ] Original packaging rent is preserved.
- [ ] Original commission values are preserved.
- [ ] Existing buyer outstanding balances are authoritative.
- [ ] Existing farmer payable balances are authoritative.
- [ ] Existing allocations are identifiable.
- [ ] Existing buyer credits are identifiable.
- [ ] Existing farmer advances are identifiable.
- [ ] Existing corrections are linked to original documents.
- [ ] Existing replacement records are identifiable.
- [ ] Existing cancellation records are identifiable.
- [ ] Existing reversal records are identifiable.
- [ ] Original financial documents remain reproducible.
- [ ] Existing financial dependency checks are reusable.
- [ ] Correction and physical return semantics remain separate.
- [ ] Existing financial report calculations reconcile.
- [ ] Relevant unresolved financial decisions are documented.
- [ ] Relevant regression tests pass.

### Return-Specific Readiness

Phase 43J must be able to determine:

- Original sale-line quantity.
- Whether the source sale is active.
- Whether the source has been corrected.
- Whether the source has been cancelled.
- Whether a farmer bill has already been issued.
- Whether the buyer has paid.
- Whether the farmer has been paid.
- Existing financial allocation relationships.
- Original commission and rent snapshots.

Do not implement actual returned-stock quantities
or physical return financial posting in Phase 43I.

Those responsibilities belong to Phase 43J.

Independent Phase 43J development may proceed
when its required source contracts are verified.

Do not enable return operations with unresolved
financial or source-record safety dependencies.

---

## 84. Final Instructions

Implement Phase 43I only.

Do not automatically start Phase 43J.

Do not redesign Cashier functionalities.

Do not modify existing Cashier keyboard shortcuts.

Do not grant unapproved staff capabilities.

Do not create duplicate financial ledgers.

Do not create duplicate correction services.

Do not create duplicate reversal services.

Do not create a competing printing architecture.

Do not directly edit finalized financial documents.

Do not hard-delete original financial records.

Do not overwrite original party assignments.

Do not modify unrelated farmer source lines.

Do not correct only one buyer line
when the buyer assignment applies to the entire bill.

Do not transfer an existing payment
without verifying actual financial responsibility.

Do not fabricate payer confirmation.

Do not fabricate recipient confirmation.

Do not fabricate recovered money.

Do not erase an actual incorrect farmer payout.

Do not invent an unsupported stall-loss accounting policy.

Do not duplicate farmer entitlements.

Do not duplicate commission.

Do not silently recalculate historical values
using current configuration.

Do not cancel bills with unresolved financial dependencies.

Do not remove valid underlying farmer entitlements
merely because a farmer document is cancelled.

Do not reverse payments without inspecting
their original allocations.

Do not remove consumed credits without safe resolution.

Do not remove consumed advances without safe resolution.

Do not bypass existing cheque lifecycle restrictions.

Do not create unintended cash movements
during credit or advance application reversals.

Do not trust renderer-supplied financial impact totals.

Do not silently commit stale financial previews.

Do not allow partial financial commits
inside atomic financial operations.

Do not duplicate correction, cancellation
or reversal operations.

Do not reset existing official document counters.

Do not allocate new financial numbers for reprinting.

Do not repeat financial posting to retry printing.

Do not repeat financial posting to retry synchronization.

Do not create financial transactions through test printing.

Do not bypass authorization or recovery restrictions.

Do not introduce destructive database migrations.

Do not implement physical vegetable return workflows.

Do not implement returned-stock management.

Do not implement return-generated refunds.

Keep the existing system operational.

Keep the Billing Staff workspace disabled by default.

Reuse existing architecture, financial services,
components, ledgers and document contracts.

Resolve regressions before declaring completion.

After the applicable acceptance criteria have passed,
create a Phase 43I checkpoint using the project's
existing version-control conventions.

Next Phase:

43J — Buyer and Farmer Physical Returns,
Source Validation and Financial Adjustments
