
# Phase 43D — Vegetable Catalog, Package Rules and Financial Calculation Compatibility

## 1. Project Context

Project: Polivo Market System

The original Phases 01–43 established the existing working system.

Phase 43A established the baseline, scope and safety contracts.

Phase 43B introduced the Billing Staff Dashboard, popup architecture,
keyboard navigation and role boundary.

Phase 43C introduced Buyer and Farmer management and the
temporary identity foundation.

Phase 43D updates vegetable and packaging management and establishes
the financial calculation foundation required by the upcoming
Buyer Bill and Farmer Bill workflows.

The objective is to ensure that vegetable prices, packaging rules,
billing weights, packaging rent, commission and financial rounding
are calculated accurately and consistently.

All changes must integrate with the existing working system
without breaking historical records or Cashier functionalities.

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
9. Original Phase 19 — Vegetable and Packaging Catalog.
10. Original Phase 20 — Commission Engine.
11. 22-sales-and-buyer-billing-service.md
12. 23-keyboard-first-pos-billing-interface.md
13. 24-farmer-sales-and-bill-generation.md
14. Existing project Cursor Rules and ADRs.

Relevant Grey Box Layouts:

- V — Vegetable and Packaging Catalog.
- B — Buyer Bill calculation components.
- F — Farmer Bill calculation components.

Relevant design decisions:

- Decision 01 — Packaging rent, weight and rounding.
- Decision 02 — Commission calculations.

Use the latest approved design as the target specification.

Use actual repository files, contracts and implementation details.

---

## 3. Dependencies

### Required Previous Phases

- Phase 43A — Baseline Inspection.
- Phase 43B — Dashboard and Popup Shell.
- Phase 43C — Buyer/Farmer Details and Temporary Identity.

Verify the relevant completed implementation from these phases.

Unfinished Phase 43C temporary-identity ledger integration
does not automatically block independent catalog work.

However, any unresolved dependency affecting financial
calculation safety must be resolved before enabling
the affected functionality.

### Existing Phase Foundations

| Phase | Existing Foundation |
|---|---|
| 05 | Shared contracts and validation |
| 08 | Financial domain rules |
| 09 | SQLite database and migrations |
| 10 | Local data access and transactions |
| 11 | Supabase schema |
| 15 | Local staff authentication |
| 16 | LAN terminals and local service |
| 19 | Vegetable and packaging catalog |
| 20 | Commission engine |
| 21 | Financial ledgers and opening balances |
| 22 | Buyer billing service |
| 23 | Keyboard-first billing interface |
| 24 | Farmer entitlements and bill generation |
| 25 | Financial corrections and reversals |
| 28 | Statements and outstanding balances |
| 30 | Reports and exports |
| 31–35 | Cloud synchronization |
| 38–40 | Backup, recovery and monitoring |
| 41–43 | Security, financial testing and performance |

Reuse existing services, calculators, schemas and components.

Do not create duplicate financial calculation engines.

---

## 4. Phase Objectives

- Implement the Vegetable and Packaging Catalog popup.
- Implement authorized vegetable CRUD.
- Implement authorized packaging CRUD.
- Implement vegetable-specific packaging rules.
- Support configurable package weight deductions.
- Support configurable packaging rent.
- Establish accurate gross-to-net weight calculations.
- Preserve existing configurable commission rules.
- Implement final-bill nearest-rupee rounding.
- Preserve historical financial snapshots.
- Provide reusable authoritative calculation previews.
- Maintain Buyer and Farmer calculation consistency.
- Protect existing Cashier and legacy service callers.
- Prepare the financial foundation for Phases 43E–43H.
- Prepare historical calculation data for future return workflows.

---

## 5. Strict Implementation Scope

### 5.1 In Scope

- Vegetable Catalog popup.
- Packaging Catalog popup mode.
- Vegetable create, read, update and deactivate.
- Packaging create, read, update and deactivate.
- Vegetable and packaging search.
- Active and inactive catalog filtering.
- Vegetable-specific packaging rule configuration.
- Gross weight validation.
- Package quantity validation.
- Weight deduction calculations.
- Net billing weight calculations.
- Packaging rent calculations.
- Commission calculation compatibility.
- Financial rounding compatibility.
- Historical calculation snapshots.
- Read-only financial calculation previews.
- Shared calculation contracts.
- Required additive database migrations.
- Required synchronization compatibility.
- Backup and recovery compatibility.
- Automated and manual regression testing.

### 5.2 Out of Scope

Do not implement or redesign:

- Cashier Dashboard.
- Cashier workflows.
- Cashier keyboard shortcuts.
- Cashier role permissions.
- Buyer or Farmer management redesign.
- Temporary identity ledger integration.
- Complete Buyer Bill popup.
- New buyer bill finalization workflow.
- Farmer bill generation workflow.
- Payments.
- Bill-to-Bill allocations.
- Farmer advances.
- Cheque operations.
- Financial corrections and reversals.
- Returns and refunds.
- Returned-stock resale.
- Daily expense recording.
- New financial reports.
- Original Phase 44.

Phase 43D establishes calculation and configuration foundations.

Do not introduce a new financial posting operation.

Existing financial operations may be used in isolated tests
to verify backward compatibility and snapshot integrity.

---

## 6. Inspect the Existing Implementation

Before writing code, inspect the actual repository.

Identify:

- Existing vegetable database tables.
- Existing packaging database tables.
- Existing vegetable and package relationships.
- Existing catalog service handlers.
- Existing catalog validation contracts.
- Existing catalog capabilities.
- Existing active and inactive states.
- Existing weight units and precision.
- Existing package quantity rules.
- Existing package weight deduction logic.
- Existing packaging rent logic.
- Existing monetary storage units.
- Existing commission rule configuration.
- Existing commission calculation engine.
- Existing commission versioning.
- Existing rounding logic.
- Existing buyer bill calculations.
- Existing farmer entitlement calculations.
- Existing financial ledger posting rules.
- Existing historical document snapshots.
- Existing price history rules.
- Existing catalog synchronization.
- Existing backup and restore behaviour.
- Existing automated calculation tests.

For each requirement, classify it as:

- REUSE
- ADAPT
- NEW
- CONFLICT
- BLOCKED

Do not assume functionality exists simply because it appeared
in an earlier roadmap document.

Verify actual code and tests.

---

## 7. Billing Staff Role and Permission Boundary

Reuse the existing Billing Staff feature flag:

    isBillingStaffWorkspaceEnabled()

The feature flag must remain disabled by default.

Use the existing catalog-management capability:

    catalog.manage

Verify the actual capability name and service checks
before implementation.

### Requirements

- Only intended Billing Staff users enter the new workspace.
- Existing authorized catalog viewing remains available.
- Only authorized staff can create or update catalog records.
- Only authorized staff can change packaging rules.
- Only authorized staff can deactivate catalog records.
- Existing commission configuration permissions remain unchanged.
- Existing Cashier permissions remain unchanged.
- Existing owner and administrator permissions remain unchanged.
- Feature flags must not grant capabilities.

Do not grant Billing Staff new permissions in Phase 43D.

If the required catalog capability is unavailable,
display the appropriate restricted state.

Record the permission dependency in the Phase 43A decision register.

Every durable configuration mutation must be authorized
by the local stall service.

Do not rely exclusively on client-side permission checks.

---

## 8. Vegetable and Packaging Catalog Popup

Implement Grey Box Layout V using the existing
Phase 43B reusable popup shell.

### 8.1 Navigation

| Dashboard Control | Shortcut | Layout |
|---|---|---|
| Vegetables | F5 | V — Vegetable and Packaging Catalog |

The Main Dashboard must remain mounted and visible
behind the popup.

Use one primary popup containing:

- Vegetable management mode.
- Packaging management mode.
- Vegetable-specific packaging rule editor.

Do not introduce separate full-page management screens.

Do not introduce unnecessary nested popups.

### 8.2 Grey Box Layout

    +------------------------------------------------------------+
    | VEGETABLES & PACKAGING                               Close |
    +------------------------------------------------------------+
    | Search: [                 ]  Category: [ Vegetables    v ] |
    |                              Status:   [ Active        v ] |
    +------------------------------------------------------------+
    | Code   | Name              | Unit       | Status           |
    |--------|-------------------|------------|------------------|
    | CA     | Carrot            | kg         | Active           |
    | TO     | Tomato            | kg         | Active           |
    | BE     | Beetroot          | kg         | Active           |
    |                                                            |
    |                     Scrollable List                        |
    +------------------------------------------------------------+
    | Code: [ TO ]       Name: [ Tomato                  ]       |
    | Unit: [ kg ]       Status: Active                          |
    +------------------------------------------------------------+
    | TOMATO — PACKAGING RULES                                   |
    |------------------------------------------------------------|
    | Package      | Deduction/kg | Rent/Package | Bill Weight   |
    | Box          | 4.00         | Rs.180       | 21 kg         |
    | Bag Type 1   | 0.00         | Rs.100       | 25 kg         |
    | Bag Type 2   | 0.00         | Rs.0         | 25 kg         |
    | Cardboard    | 0.00         | Rs.0         | 25 kg         |
    +------------------------------------------------------------+
    | Preview Gross Weight: [25 kg]  Package Quantity: [1]       |
    +------------------------------------------------------------+
    | Close              New          Deactivate          Save  |
    +------------------------------------------------------------+

The table values are examples from the approved design.

The deduction column represents kilograms deducted per package,
not a deduction per kilogram of vegetables.

Use the actual configured values from the local service.

### 8.3 Layout Requirements

- Search field at the top.
- Vegetable and Packaging category selector.
- Active and inactive status filters.
- Scrollable catalog list.
- Compact inline editor.
- Vegetable-specific packaging rule table.
- Weight and rent calculation preview.
- Permission-aware controls.
- Field-level validation.
- Clear save and deactivation feedback.
- Keyboard-accessible navigation.
- Existing Sinhala and English rendering support.

Reuse existing Polivo design system components.

---

## 9. Vegetable Catalog CRUD

Implement the existing vegetable management functionality
inside Layout V.

### 9.1 Create Vegetable — U43

User flow:

    Dashboard → F5 → Enter Details and Save

Required fields:

- Vegetable short code.
- Vegetable name.
- Existing supported unit.
- Other fields required by the current domain contract.

Requirements:

- Validate required fields.
- Validate short-code uniqueness.
- Preserve existing normalization rules.
- Save through the authoritative local service.
- Return the stable vegetable ID.
- Refresh the catalog list.
- Make the vegetable available to supported active selectors.

Do not create initial price records unless required
by the existing approved price-history workflow.

### 9.2 Read Vegetable — U44

User flow:

    Dashboard → F5 → Search and View Vegetable

Display:

- Vegetable code.
- Vegetable name.
- Unit.
- Current status.
- Applicable packaging rules.
- Other authorized catalog information.

Use existing authoritative catalog records.

### 9.3 Update Vegetable — U45

User flow:

    Dashboard → F5 → Edit and Save

Requirements:

- Preserve the stable vegetable ID.
- Validate updated information.
- Respect existing short-code change restrictions.
- Refresh future catalog selections.
- Preserve historical sales.
- Preserve historical vegetable descriptions and codes
  where stored in finalized document snapshots.
- Preserve historical price records.

Changes to master information must not silently
modify existing financial documents.

### 9.4 Deactivate Vegetable — U46

User flow:

    Dashboard → F5 → Review Usage and Deactivate

Requirements:

- Display the selected vegetable.
- Show relevant existing usage information where supported.
- Require confirmation.
- Record a reason using existing audit conventions.
- Remove inactive vegetables from ordinary new-sale suggestions.
- Preserve historical bill references.
- Preserve existing price and commission history.

Do not hard-delete referenced vegetables.

Deactivation must not cancel existing bills
or modify financial balances.

---

## 10. Packaging Catalog CRUD

Implement packaging management as a second mode
inside the same Layout V popup.

### 10.1 Create Packaging Type — U43

Support existing required fields such as:

- Packaging short code.
- Packaging name.
- Status.
- Existing supported default configuration.

Example packaging types:

- Box.
- Bag Type 1.
- Bag Type 2.
- Cardboard Box.

Do not automatically seed these into every production stall.

Use existing configuration and onboarding conventions.

### 10.2 Read Packaging Type — U44

Display:

- Packaging code.
- Packaging name.
- Status.
- Existing default rules.
- Applicable vegetable-specific rules.
- Existing usage information, where supported.

### 10.3 Update Packaging Type — U45

Requirements:

- Preserve the stable package ID.
- Validate updated information.
- Preserve historical package snapshots.
- Apply permitted configuration changes according to
  the approved effective-date and versioning rules.
- Do not recalculate historical bill amounts.

### 10.4 Deactivate Packaging Type — U46

Requirements:

- Require confirmation.
- Preserve historical package references.
- Exclude inactive packages from future selection
  according to the existing domain rules.
- Preserve packaging rent and weight snapshots.
- Preserve financial records.

Do not hard-delete packaging types referenced by bills.

---

## 11. Catalog Search and Filtering

Implement reusable catalog search functionality.

Support:

- Vegetable short code.
- Vegetable name.
- Packaging short code.
- Packaging name.
- Active status.
- Inactive status.
- All authorized records.

Use existing normalization and search conventions.

Requirements:

- Preserve search while editing.
- Support keyboard navigation.
- Support bounded or paginated results.
- Ignore outdated search responses.
- Refresh results after successful save.
- Distinguish empty results from service errors.
- Preserve the current popup mode.

Do not load excessive historical financial data
to perform catalog searches.

---

## 12. Vegetable-Specific Packaging Rules

A vegetable may have different billing rules
depending on its packaging type.

Example:

    Vegetable: Tomato

    Packaging Type: Box
    Deduction per package: 4 kg
    Rent per package: Rs.180

    Packaging Type: Bag Type 1
    Deduction per package: 0 kg
    Rent per package: Rs.100

    Packaging Type: Bag Type 2
    Deduction per package: 0 kg
    Rent per package: Rs.0 (example)

    Packaging Type: Cardboard Box
    Deduction per package: 0 kg
    Rent per package: Rs.0 (example)

Staff with the required permissions must be able to
configure the applicable deduction and rent values.

### 12.1 Required Rule Information

Inspect or establish support for:

- Stall ID.
- Vegetable ID.
- Packaging type ID.
- Deduction weight per package.
- Rent per package.
- Rule status.
- Rule version or effective reference.
- Created and updated audit information.

These are conceptual data responsibilities.

Reuse the existing schema and domain model where possible.

### 12.2 Rule Resolution

Inspect the existing package configuration model.

Determine how the following are resolved:

- Vegetable-specific package rule.
- Existing default packaging rule.
- Authorized manual bill-line override, if supported.
- Missing rule.
- Inactive rule.

Use a deterministic and documented resolution policy.

Do not introduce multiple competing sources
for the same calculation.

If precedence between defaults and vegetable-specific rules
is not already established, record the proposed precedence
and obtain approval before enabling it for financial posting.

Do not silently fall back to an unintended zero deduction
or zero rent when the applicable rule is missing.

### 12.3 Configuration Changes

When an authorized user edits a packaging rule:

- Preserve the existing historical rule references.
- Validate the new values.
- Record the previous and new values.
- Apply the new rule according to the approved effective policy.
- Refresh applicable future calculation previews.
- Do not modify previously finalized transactions.

Do not silently change the calculation of an existing draft.

If a rule changes after a draft or preview was prepared,
require the existing approved draft calculation policy
or a refreshed preview before finalization.

---

## 13. Weight Calculation Rules

Billing Staff enters the gross weight,
including packaging.

### 13.1 Gross Weight

Gross Weight:

    Total measured vegetable weight including packaging.

Example:

    Gross Weight = 25 kg

### 13.2 Package Deduction

Total Deduction:

    Package Quantity × Deduction per Package

Example:

    Package Quantity = 2
    Deduction per Package = 4 kg

    Total Deduction = 2 × 4
                    = 8 kg

### 13.3 Net Billing Weight

Formula:

    Net Billing Weight = Gross Weight - Total Deduction

Example:

    Gross Weight = 25 kg
    Package Quantity = 2
    Deduction per Package = 4 kg

    Net Billing Weight = 25 - (2 × 4)
                       = 17 kg

### 13.4 Shared Billing Weight

The same applicable net billing weight must be used for:

- Buyer vegetable value.
- Farmer gross vegetable value.
- Commission calculation.
- Farmer entitlement.
- Relevant financial and vegetable quantity reports.
- Future return quantity calculations.

Do not deduct packaging weight twice.

Do not deduct packaging weight independently
in the Buyer Bill and Farmer Bill interfaces.

The authoritative calculation must come
from the shared financial domain service.

### 13.5 Weight Validation

Reject invalid values such as:

- Negative gross weight.
- Negative deduction weight.
- Negative package quantity.
- Fractional package quantity when not supported.
- Invalid numeric input.
- Unsupported weight precision.
- Deduction exceeding the gross weight.
- Values outside existing supported limits.

The handling of zero net billing weight must be
explicitly approved.

Until approved, do not enable financial posting
for ambiguous zero-net-weight cases.

Do not silently replace a negative billing weight with zero.

---

## 14. Packaging Calculation Examples

Use the following confirmed design examples
as calculation test fixtures.

### Example 01 — Tomato Box

Input:

    Vegetable = Tomato
    Packaging Type = Box
    Gross Weight = 25 kg
    Package Quantity = 1
    Deduction per Package = 4 kg
    Rent per Package = Rs.180
    Price per kg = Rs.100

Calculation:

    Net Billing Weight = 25 - (1 × 4)
                       = 21 kg

    Vegetable Value = 21 × 100
                    = Rs.2,100

    Packaging Rent = 1 × 180
                   = Rs.180

    Buyer Bill Total = 2,100 + 180
                     = Rs.2,280

Expected:

    Billing Weight = 21 kg
    Vegetable Value = Rs.2,100
    Rent = Rs.180
    Buyer Total = Rs.2,280

### Example 02 — Bag Type 1

Input:

    Gross Weight = 25 kg
    Package Quantity = 1
    Deduction per Package = 0 kg
    Rent per Package = Rs.100
    Price per kg = Rs.100

Expected:

    Net Billing Weight = 25 kg
    Vegetable Value = Rs.2,500
    Packaging Rent = Rs.100
    Buyer Total = Rs.2,600

### Example 03 — Bag Type 2

Input:

    Gross Weight = 25 kg
    Package Quantity = 1
    Deduction per Package = 0 kg
    Rent per Package = Rs.0 (example)
    Price per kg = Rs.100

Expected:

    Net Billing Weight = 25 kg
    Vegetable Value = Rs.2,500
    Packaging Rent = Rs.0
    Buyer Total = Rs.2,500

### Example 04 — Cardboard Box

Input:

    Gross Weight = 25 kg
    Package Quantity = 1
    Deduction per Package = 0 kg
    Rent per Package = Rs.0 (example)
    Price per kg = Rs.100

Expected:

    Net Billing Weight = 25 kg
    Vegetable Value = Rs.2,500
    Packaging Rent = Rs.0
    Buyer Total = Rs.2,500

### Summary

| Package | Gross kg | Deduction | Bill kg | Rent | Buyer Total |
|---|---:|---:|---:|---:|---:|
| Box | 25 | 4 | 21 | 180 | 2,280 |
| Bag Type 1 | 25 | 0 | 25 | 100 | 2,600 |
| Bag Type 2 | 25 | 0 | 25 | 0 | 2,500 |
| Cardboard Box | 25 | 0 | 25 | 0 | 2,500 |

These are test examples, not universal hardcoded
production packaging rules.

The zero-rent values are example defaults because
additional charges were not specified for those packages.

---

## 15. Packaging Rent Calculation

Packaging rent is charged to the buyer.

### 15.1 Formula

    Total Packaging Rent =
        Package Quantity × Rent per Package

Example:

    Package Quantity = 2
    Rent per Package = Rs.50

    Total Packaging Rent = 2 × 50
                         = Rs.100

### 15.2 Buyer Responsibility

Packaging rent must be included
in the buyer's applicable bill total.

Do not automatically deduct buyer packaging rent
from the farmer's entitlement.

Any separate farmer-side charge must follow
an explicitly approved existing financial rule.

### 15.3 Package Quantity

Package quantity represents a physical count.

It must not be treated as a monetary amount.

Example:

    Vegetable Value = Rs.2,500
    Package Quantity = 2
    Rent per Package = Rs.50
    Total Rent = Rs.100

Correct:

    Buyer Total = 2,500 + 100
                = Rs.2,600

Incorrect:

    Buyer Total = 2,500 + 2 + 100
                = Rs.2,602

### 15.4 Rent Validation

Validate:

- Non-negative rent.
- Supported monetary precision.
- Supported package quantity.
- Applicable package rules.
- Authorized override restrictions.
- Existing maximum supported values.

Do not silently interpret missing rent as zero.

The approved policy must distinguish:

- Explicit zero rent.
- Configured default rent.
- Missing rent.
- Authorized manual override.

---

## 16. Buyer Financial Calculation

Establish or extend the existing domain calculation
for the future Buyer Bill popup.

### 16.1 Line Calculation

    Billing Weight =
        Gross Weight - (Package Quantity × Deduction per Package)

    Vegetable Value =
        Billing Weight × Price per kg

    Packaging Rent =
        Package Quantity × Rent per Package

    Buyer Line Total =
        Vegetable Value + Packaging Rent

### 16.2 Bill Calculation

    Vegetable Subtotal =
        Sum of all vegetable line values

    Total Package Quantity =
        Sum of all package quantities

    Total Packaging Rent =
        Sum of all packaging rent amounts

    Unrounded Buyer Bill Total =
        Vegetable Subtotal + Total Packaging Rent

    Final Buyer Bill Total =
        Round approved final total to nearest rupee

Apply any other existing approved financial adjustments
only according to the current domain contract.

Do not introduce unsupported fees or deductions.

### 16.3 Future Buyer Bill Summary

Prepare reusable calculation data for Layout B:

- Vegetable subtotal.
- Total package quantity.
- Total packaging rent.
- Unrounded bill total.
- Rounding difference, where applicable.
- Final bill total.

Actual Buyer Bill UI integration belongs to Phase 43E.

Actual new Buyer Bill finalization belongs to Phase 43F.

---

## 17. Commission Calculation Engine

Reuse the existing configurable commission engine
introduced in Phase 20.

Do not create a second commission calculator.

### 17.1 Confirmed Commission Rules

| Price per kg | Commission per kg |
|---|---:|
| Below Rs.200 | Rs.5 |
| Rs.200–400 inclusive | Rs.15 |
| Above Rs.400 | Rs.50 |

These are the confirmed example business rules.

The actual calculation must use the authorized
configured and versioned commission rules.

Do not hardcode these values in the renderer.

### 17.2 Commission Formula

    Commission Amount =
        Net Billing Weight × Applicable Commission per kg

### 17.3 Farmer Price After Commission

    Farmer Price After Commission =
        Vegetable Price per kg - Commission per kg

Example:

    Vegetable Price = Rs.200/kg
    Commission = Rs.15/kg

    Farmer Price After Commission = Rs.185/kg

### 17.4 Commission Example

Input:

    Billing Weight = 10 kg
    Vegetable Price = Rs.200/kg

Calculation:

    Gross Vegetable Value = 10 × 200
                          = Rs.2,000

    Commission = 10 × 15
               = Rs.150

    Farmer Entitlement = 2,000 - 150
                       = Rs.1,850

This excludes any other separately approved charges.

### 17.5 Boundary Conditions

Verify the exact commission boundaries.

| Weight | Price/kg | Commission/kg | Total Commission |
|---:|---:|---:|---:|
| 10 kg | Rs.199 | Rs.5 | Rs.50 |
| 10 kg | Rs.200 | Rs.15 | Rs.150 |
| 10 kg | Rs.400 | Rs.15 | Rs.150 |
| 10 kg | Rs.401 | Rs.50 | Rs.500 |

Also test supported fractional prices around the boundaries.

Examples:

- Rs.199.99
- Rs.200.00
- Rs.400.00
- Rs.400.01

Apply the existing supported price precision.

Verify the existing policy when commission per kg
exceeds the vegetable price per kg.

Do not invent a new zero-price, negative-entitlement
or commission-capping policy.

---

## 18. Farmer Financial Calculation

The farmer entitlement must be based
on the same source sale and billing weight.

### 18.1 Formula

    Farmer Gross Vegetable Value =
        Net Billing Weight × Vegetable Price per kg

    Farmer Commission =
        Net Billing Weight × Applicable Commission per kg

    Farmer Entitlement Before Other Approved Charges =
        Farmer Gross Vegetable Value - Farmer Commission

### 18.2 Example — Tomato Box

Input:

    Gross Weight = 25 kg
    Package Quantity = 1
    Deduction per Package = 4 kg
    Vegetable Price = Rs.100/kg
    Commission = Rs.5/kg
    Buyer Packaging Rent = Rs.180

Calculation:

    Net Billing Weight = 21 kg

    Buyer Vegetable Value = 21 × 100
                          = Rs.2,100

    Buyer Packaging Rent = Rs.180

    Buyer Bill Total = Rs.2,280

    Farmer Commission = 21 × 5
                      = Rs.105

    Farmer Entitlement = 2,100 - 105
                       = Rs.1,995

Expected:

- Buyer total is Rs.2,280.
- Farmer entitlement is Rs.1,995.
- Vegetable commission is Rs.105.
- Buyer packaging rent is recorded separately as Rs.180.

Do not classify packaging rent automatically
as vegetable commission or stall profit.

Use the approved ledger and report treatment.

### 18.3 Source-Based Entitlement

Preserve the existing Phase 24 entitlement model.

Farmer bill generation must use the source sale's
recorded calculation and commission snapshot.

Issuing the farmer bill must not:

- Recalculate historical sales using current commission rules.
- Apply packaging weight deduction a second time.
- Create the same farmer entitlement twice.
- Automatically trigger a farmer payment.

Actual Farmer Bill workflow integration
belongs to Phase 43G.

---

## 19. Commission Rule Versioning

The approved design confirms that new commission rates
apply only to newly issued bills.

### Requirements

- Preserve historical commission rule versions.
- Preserve the rate applied to each finalized sale line.
- Preserve original commission amounts.
- Preserve existing farmer entitlements.
- Preserve existing historical reports.
- Preserve current authorized commission configuration workflows.

Example:

    Original Sale Commission = Rs.5/kg

    New Configured Commission = Rs.10/kg

Expected:

- Existing finalized sale continues using its original Rs.5/kg.
- Future applicable transactions use the new approved rule.
- Existing farmer obligations do not change.
- Historical reports do not change.

Use the existing effective-date and configuration
versioning conventions.

Verify when the sale calculation becomes financially binding.

Do not apply a second commission calculation
when issuing a farmer bill from an existing posted entitlement.

If a draft uses an older commission configuration,
follow the approved draft policy and require a fresh preview
where necessary before finalization.

---

## 20. Monetary Precision and Rounding

The approved Billing Staff design requires
nearest-rupee rounding at final bill level.

Preserve fractional monetary precision
during individual line calculations.

### 20.1 Confirmed Rounding Example

    Line 01 = Rs.100.40
    Line 02 = Rs.100.40

    Unrounded Total = Rs.200.80

    Final Bill Total = Rs.201

Correct:

    Round(100.40 + 100.40) = 201

Incorrect:

    Round(100.40) + Round(100.40) = 200

Do not independently round every sale line
to whole rupees before calculating the bill total.

### 20.2 Monetary Storage

Inspect the existing monetary representation.

Use the existing approved:

- Integer minor-unit representation.
- Fixed-point decimal representation.
- Scaled integer domain representation.
- Existing precise monetary arithmetic utilities.

Do not introduce unsafe binary floating-point money math.

Do not unnecessarily replace the existing financial domain types.

### 20.3 Rounding Boundaries

Test:

- Amounts immediately below a rounding midpoint.
- Amounts exactly at a rounding midpoint.
- Amounts immediately above a rounding midpoint.
- Multiple fractional-value lines.
- Bills containing packaging rent.
- Large bills.
- Supported fractional weights and prices.

The following must be verified before enabling
the new calculation for financial posting:

- Exact tie-breaking rule.
- Weight precision.
- Price precision.
- Commission precision.
- Farmer entitlement rounding.
- Ledger rounding residual treatment.
- Report reconciliation.
- Payment allocation precision.

Do not assume that all financial components
must independently round to whole rupees.

### 20.4 Rounding Difference

Example:

    Unrounded Total = Rs.200.80
    Final Total = Rs.201.00

    Rounding Difference = Rs.0.20

The difference must be reconciled according to
the approved existing ledger policy.

Do not silently allocate the difference
to the farmer, commission or packaging rent.

Do not introduce a new rounding account
without approval of the accounting contract.

---

## 21. Reusable Calculation Preview

Create or extend a read-only local service calculation preview.

This preview will be consumed by:

- Layout V — Packaging configuration preview.
- Layout B — Buyer Bill calculations.
- Layout F — Farmer Bill preparation and source-value review.

Use the actual existing domain calculator.

### 21.1 Conceptual Preview Input

    {
      vegetableId,
      packageTypeId,
      grossWeight,
      packageQuantity,
      pricePerKg,
      approvedRuleReference
    }

This is a conceptual contract.

Use existing repository naming, types and precision conventions.

Do not force an incompatible request shape
onto existing callers.

### 21.2 Conceptual Preview Result

    {
      grossWeight,
      packageQuantity,
      deductionPerPackage,
      totalWeightDeduction,
      netBillingWeight,
      pricePerKg,
      vegetableValue,
      rentPerPackage,
      totalPackagingRent,
      commissionPerKg,
      commissionAmount,
      farmerEntitlement,
      buyerLineTotal,
      applicableRuleReference
    }

Bill-level preview may additionally return:

- Vegetable subtotal.
- Total package quantity.
- Total packaging rent.
- Unrounded total.
- Approved rounding difference.
- Final buyer bill total.

Return only fields authorized for the current operation.

Do not expose restricted financial information
through a new preview endpoint.

### 21.3 Preview Safety

A calculation preview must not:

- Create a sale.
- Create a finalized bill.
- Create a farmer entitlement.
- Allocate a document number.
- Create a payment.
- Create a financial ledger entry.
- Update market price history.
- Create a financial synchronization event.

The preview is a read-only calculation.

### 21.4 Authoritative Validation

The local service must validate all preview inputs.

Do not trust renderer-supplied derived values
as authoritative financial results.

Future financial finalization must independently
validate or recompute the authoritative calculation
using the approved rule snapshot.

Detect stale configuration references.

Do not allow an old preview to override
new authoritative validation requirements.

---

## 22. Historical Calculation Snapshots

Every new applicable finalized transaction
must preserve the calculation inputs and results
required to reproduce its original financial values.

Inspect the existing snapshot architecture.

Preserve or extend support for:

- Vegetable ID and historical display information.
- Packaging type ID and historical display information.
- Gross weight.
- Package quantity.
- Deduction per package.
- Total deducted weight.
- Net billing weight.
- Price per kg.
- Vegetable line value.
- Rent per package.
- Total packaging rent.
- Packaging rule reference.
- Commission rule reference.
- Applied commission rate.
- Commission amount.
- Farmer entitlement.
- Buyer line total.
- Currency.
- Monetary precision.
- Final bill rounding information.

Store the appropriate data at line or bill level
according to the existing schema.

Do not duplicate information unnecessarily.

### 22.1 Historical Rule Changes

Example:

    Existing Bill:

    Box Deduction = 4 kg
    Rent = Rs.180

    New Configuration:

    Box Deduction = 3 kg
    Rent = Rs.200

Expected:

- Existing bill retains 4 kg deduction and Rs.180 rent.
- Future applicable bills use the new approved configuration.
- Historical printed documents remain unchanged.
- Existing farmer entitlement remains unchanged.
- Existing reports remain consistent.

### 22.2 Legacy Records

Older financial records may not contain
all newly required snapshot fields.

Use:

- Existing authoritative historical values.
- Existing calculation snapshots.
- Verified historical configuration references.
- Explicit legacy or unknown values where necessary.

Do not fabricate historical gross weights,
rent amounts, deduction rules or commission rates.

Do not use today's catalog settings
to reconstruct unknown historical values.

---

## 23. Vegetable Price History Compatibility

Preserve the existing vegetable price tracking rules.

Inspect the current implementation of:

- Minimum price.
- Maximum price.
- Average price.
- First recorded sale.
- Subsequent sales.
- Days without sales.
- Working-date boundaries.
- Existing corrections and reversals.

Do not change price-history behaviour in Phase 43D.

Catalog edits, package-rule edits and calculation previews
must not be interpreted as completed vegetable sales.

Do not update price-history records merely because
a staff member enters a preview price.

Preserve existing historical price queries
for future Buyer Bill keyboard recall.

The full price-recall interaction belongs to Phase 43E.

---

## 24. Existing Cashier and Legacy Compatibility

Phase 43D must not break existing callers
of shared financial and catalog services.

### 24.1 Preserve Existing Behaviour

Verify:

- Existing Cashier navigation.
- Existing Cashier keyboard shortcuts.
- Existing Cashier request shapes.
- Existing package calculation behaviour.
- Existing authorized catalog operations.
- Existing bill creation and finalization.
- Existing farmer entitlement calculations.
- Existing reports and printed documents.

Do not silently change legacy financial results.

### 24.2 Shared Calculation Changes

Extend the existing financial domain implementation
only where proven gaps exist.

Use explicit compatible contracts for new calculation inputs.

If an existing caller does not support
the required packaging-rule information:

- Preserve its existing valid behaviour where safe.
- Introduce a compatible version or mode boundary.
- Reject unsafe incompatible requests.
- Use existing version/readiness protections where required.

Do not let an older client finalize a transaction
with incomplete or incorrectly interpreted new rule data.

### 24.3 Feature Flag Compatibility

Disabling the Billing Staff workspace must:

- Restore existing authorized screens.
- Preserve existing catalog records.
- Preserve posted transactions.
- Preserve historical calculation snapshots.
- Preserve compatible service behaviour.

A UI feature flag must not hide or delete durable data.

Any shared financial contract changes must remain safe
even when the new workspace is disabled.

---

## 25. Database and Migration Safety

Prefer existing catalog and calculation structures.

If schema changes are required, introduce only
the minimum additive compatible changes.

### Potential Data Requirements

- Vegetable/package rule association.
- Deduction weight per package.
- Packaging rent per package.
- Rule version or effective reference.
- Historical gross and net weight.
- Historical rent and deduction snapshots.
- Rounding information.
- Audit information.

These are potential requirements,
not mandatory new tables or columns.

### Migration Requirements

- Use the next available migration version.
- Inspect migrations already introduced by Phase 43C.
- Preserve existing vegetable IDs.
- Preserve existing package IDs.
- Preserve existing party IDs.
- Preserve existing financial references.
- Preserve historical price records.
- Preserve existing commission records.
- Preserve existing document counters.
- Preserve pending outbox events.
- Preserve existing financial ledger entries.
- Support existing database records.
- Support forward migration and recovery.

Do not reset the database.

Do not perform destructive migrations.

Do not backfill missing historical values
using current configuration.

---

## 26. Local Service Contracts

Reuse existing catalog service endpoints.

Conceptual operation responsibilities:

| Operation | Purpose |
|---|---|
| Search vegetables | Find authorized vegetable records |
| Read vegetable | Retrieve existing catalog details |
| Create vegetable | Create authorized catalog record |
| Update vegetable | Update authorized master details |
| Deactivate vegetable | Preserve history while disabling selection |
| Search packages | Find authorized packaging records |
| Create package | Create authorized packaging type |
| Update package | Update packaging details |
| Deactivate package | Disable future selection |
| Read package rules | Retrieve applicable configuration |
| Save package rule | Save authorized validated rule |
| Preview calculation | Return authoritative calculated values |

Use actual repository naming conventions.

Every durable mutation must validate:

- Authenticated session.
- Stall scope.
- Device authorization.
- Required existing capability.
- Applicable service restrictions.
- Current record state.
- Input validity.
- Configuration version or concurrency state where relevant.

Use existing transaction and idempotency conventions.

Do not create duplicate service paths
for the same configuration.

---

## 27. Cloud Synchronization Compatibility

Inspect the existing catalog and financial synchronization.

For any newly persisted configuration or snapshot fields,
verify compatibility with:

- Local outbox events.
- Cloud ingestion.
- Supabase schema.
- Cloud catalog projections.
- Configuration synchronization.
- Historical financial projections.
- Reconciliation.
- Existing web report readers.

### Requirements

- Preserve tenant isolation.
- Preserve catalog IDs.
- Preserve packaging-rule associations.
- Preserve rule versions.
- Preserve historical calculation snapshots.
- Preserve existing event ordering.
- Preserve idempotent ingestion.
- Prevent duplicate catalog records.
- Preserve existing pending events.

Where existing cloud configuration is authoritative,
respect its ownership and conflict-resolution rules.

Do not create competing local and cloud configuration authorities.

Do not send unsupported event types to production.

Update compatible readers before enabling incompatible
new persisted data.

Do not redesign the existing web dashboard.

---

## 28. Offline and Multi-Terminal Behaviour

Preserve the offline-first architecture.

### 28.1 Internet Unavailable

When the authoritative local host is available,
and existing configuration permissions permit:

- Catalog search continues locally.
- Existing authorized catalog operations remain available.
- Calculation previews continue using valid local configuration.
- Required changes remain pending for synchronization.

Do not bypass existing online configuration restrictions.

### 28.2 LAN Host Unavailable

When a terminal cannot reach the authoritative host:

- Display the connection failure.
- Preserve unsaved input safely.
- Disable durable catalog mutations.
- Do not present stale calculations as authoritative.
- Do not invent independent terminal-side package rules.

### 28.3 Concurrent Configuration Updates

Example:

    Terminal A changes Tomato Box rent to Rs.200.

    Terminal B attempts to save an older version
    of the same rule.

Expected:

- Existing concurrency policy prevents unsafe overwriting.
- The latest authoritative configuration is returned.
- Staff can review and retry safely.
- No inconsistent duplicate rule is created.

### 28.4 Stale Calculation Preview

Example:

    Terminal A prepares a preview using rule version 1.

    Terminal B updates the rule to version 2.

Expected:

- Existing approved draft/version policy is applied.
- Stale or incompatible previews are identified.
- Future finalization requires an authoritative valid calculation.
- Finalized historical bills remain unchanged.

Do not introduce silent last-write-wins behaviour
for financially significant configuration
unless already explicitly approved.

---

## 29. Backup and Recovery Compatibility

Any new durable catalog and configuration data
must be included in existing backup and recovery workflows.

Verify:

- New catalog records are backed up.
- Packaging rules are backed up.
- Configuration references are preserved.
- Historical calculation snapshots are preserved.
- Restored catalog IDs remain unchanged.
- Restored rule versions remain valid.
- Historical financial documents remain reproducible.
- Existing pending events remain compatible.
- Document counters remain safe.
- Host replacement does not duplicate catalog records.

Use an isolated development environment.

Do not perform destructive restore testing
against production data.

Preserve existing recovery and maintenance restrictions.

---

## 30. Common UI States

Reuse Phase 43B common UI state components.

| State | Expected Behaviour |
|---|---|
| Loading | Show progress and disable unsafe actions |
| Empty Catalog | Show no available records |
| No Match | Show no matching catalog records |
| Duplicate Code | Display field-level duplicate error |
| Invalid Weight | Explain invalid gross or net weight |
| Invalid Quantity | Explain unsupported package count |
| Invalid Rent | Explain unsupported monetary value |
| Missing Rule | Identify missing configuration |
| Inactive Record | Explain selection restriction |
| Forbidden | Explain insufficient permission |
| Stale Configuration | Require refresh or approved resolution |
| Host Unavailable | Disable durable writes |
| Sync Pending | Display actual synchronization status |
| Validation Error | Preserve operator input |
| Success | Display confirmed service result |

Do not fabricate default calculation values
to hide an error.

Do not represent a failed catalog lookup
as an empty valid catalog.

---

## 31. Audit Requirements

Reuse existing audit conventions.

For authorized catalog and packaging rule changes,
record the applicable:

- Stall ID.
- Staff operator.
- Vegetable or package ID.
- Rule reference.
- Action.
- Previous values.
- New values.
- Reason, where required.
- Timestamp.
- Operation ID, where applicable.

Display timestamps according to
existing application conventions.

Do not create financial posting records
merely to audit a catalog configuration change.

Preserve existing financial audit trails.

---

## 32. User Flow Mapping

| ID | Functionality | Layout | Stages |
|---|---|---|---:|
| U43 | Create vegetable or package | V | 3 |
| U44 | View vegetable or package | V | 2 |
| U45 | Update vegetable or package | V | 3 |
| U46 | Deactivate vegetable or package | V | 3 |

Additional calculation prerequisites:

| ID | Future Functionality | Target Phase |
|---|---|---|
| U02 | Buyer draft creation | 43E |
| U06 | Buyer bill finalization | 43F |
| U11 | Farmer bill generation | 43G |
| U23–U24 | Buyer returns | 43J |
| U25–U27 | Farmer returns | 43J |

Phase 43D completes U43–U46
within the authorized implementation scope.

The future billing and return workflows must not be
marked complete based only on calculation tests.

---

## 33. Required Development Order

### Step 01 — Inspect Existing Implementation

- Inspect vegetable and packaging services.
- Inspect current catalog capabilities.
- Inspect existing calculation utilities.
- Inspect the commission engine.
- Inspect financial rounding.
- Inspect historical snapshots.
- Identify compatibility gaps.

### Step 02 — Implement Catalog Popup

- Reuse the Phase 43B popup shell.
- Implement F5 navigation.
- Implement vegetable mode.
- Implement packaging mode.
- Connect existing authorized CRUD operations.
- Implement search and filtering.

### Step 03 — Implement Packaging Rule Configuration

- Establish approved vegetable/package relationships.
- Implement deduction configuration.
- Implement rent configuration.
- Implement rule validation.
- Implement safe version handling.
- Preserve existing configuration authority.

### Step 04 — Extend Financial Calculation Foundation

- Implement precise gross-to-net weight calculation.
- Implement packaging rent calculation.
- Reuse the commission engine.
- Establish buyer calculation compatibility.
- Establish farmer calculation compatibility.
- Implement approved final rounding.

### Step 05 — Implement Calculation Preview

- Connect the existing financial domain calculator.
- Expose authorized calculated values.
- Validate preview inputs.
- Implement stale-configuration handling.
- Prepare reusable contracts for later phases.

### Step 06 — Preserve Historical Data

- Establish required historical snapshots.
- Implement minimal additive migrations if necessary.
- Preserve existing financial records.
- Verify legacy calculation behaviour.

### Step 07 — Verify Integration

- Verify local and cloud compatibility.
- Verify backup and restore.
- Verify LAN configuration safety.
- Verify Cashier compatibility.
- Verify existing reports.

### Step 08 — Test and Validate

- Execute Phase 43D tests.
- Execute affected existing regression tests.
- Record unresolved financial decisions.
- Update the traceability matrix.
- Establish readiness for Phase 43E.

---

## 34. Phase 43D Test Cases

Use a dedicated development or QA stall.

Use synthetic transactions.

Do not test against live production financial records.

### D01 — Vegetable and Packaging CRUD (U43–U46)

Steps:

1. Enable the Billing Staff workspace in development.
2. Sign in as an authorized Billing Staff user.
3. Press F5.
4. Create a vegetable.
5. Search and view the vegetable.
6. Update its supported details.
7. Deactivate it.
8. Repeat using a packaging type.
9. Verify existing historical records.

Expected Result:

- Authorized catalog CRUD works.
- Stable IDs remain unchanged.
- Active and inactive filters work.
- Referenced records are not hard-deleted.
- Historical bills remain readable.
- Unauthorized edits are rejected.
- No financial records are created by catalog management.

### D02 — Packaging Calculation Examples

Use:

    Gross Weight = 25 kg
    Package Quantity = 1
    Price per kg = Rs.100

Test all four example packaging configurations.

Expected Result:

| Package | Net Weight | Rent | Buyer Total |
|---|---:|---:|---:|
| Box | 21 kg | 180 | 2,280 |
| Bag Type 1 | 25 kg | 100 | 2,600 |
| Bag Type 2 | 25 kg | 0 | 2,500 |
| Cardboard Box | 25 kg | 0 | 2,500 |

Use configured fixture values.

Verify that changing fixture rules changes
the applicable preview rather than requiring code changes.

### D03 — Multiple Packages and Invalid Weight

Case A:

    Package Quantity = 2
    Rent per Package = Rs.50

Expected:

    Total Rent = Rs.100

Case B:

    Gross Weight = 25 kg
    Package Quantity = 2
    Deduction per Package = 4 kg

Expected:

    Net Billing Weight = 17 kg

Case C:

    Gross Weight = 5 kg
    Package Quantity = 2
    Deduction per Package = 4 kg

Expected:

- Validation rejects the negative net weight.
- No financial calculation is accepted for posting.
- Invalid weight is not silently converted to zero.

Also test:

- Negative rent.
- Negative package quantity.
- Unsupported fractional quantity.
- Invalid precision.
- Missing package rule.
- Approved zero-net-weight handling.

### D04 — Commission Boundary Testing

Use 10 kg of net billing weight.

| Price/kg | Expected Commission |
|---:|---:|
| Rs.199 | Rs.50 |
| Rs.200 | Rs.150 |
| Rs.400 | Rs.150 |
| Rs.401 | Rs.500 |

Additional expected result at Rs.200/kg:

    Gross Value = Rs.2,000
    Commission = Rs.150
    Farmer Entitlement = Rs.1,850

Verify supported fractional prices
around each commission boundary.

Verify that the actual configured commission engine is used.

### D05 — Rounding and Historical Snapshot Integrity

Case A:

    Line 01 = Rs.100.40
    Line 02 = Rs.100.40

Expected:

    Unrounded Total = Rs.200.80
    Final Bill Total = Rs.201

Case B:

1. Prepare a finalized synthetic bill through
   an existing supported posting workflow or test fixture.
2. Record the original calculation snapshot.
3. Change the applicable package or commission rule.
4. Reopen the existing bill.
5. Compare buyer balance, farmer entitlement,
   commission, reports and document values.

Expected:

- Final rounding follows the approved contract.
- Existing historical values remain unchanged.
- Existing buyer and farmer obligations remain unchanged.
- Reports reconcile with the authoritative records.
- New applicable previews use approved current rules.

Do not mark new posting integration as passed
if only the read-only preview was tested.

### D06 — Legacy Financial and Cashier Compatibility

Steps:

1. Run existing Phase 19 and Phase 20 tests.
2. Run existing POS and financial fixtures.
3. Execute old-client request contracts.
4. Verify existing Cashier workflows.
5. Apply required migrations to a copied existing database.
6. Compare financial results with the recorded baseline.

Expected Result:

- Existing valid callers remain compatible.
- Existing Cashier workflows remain unchanged.
- No unintended financial calculation changes occur.
- Existing historical records remain unchanged.
- Unsafe incompatible requests are rejected.
- Required migrations are non-destructive.

### D07 — Buyer and Farmer Calculation Parity

Input:

    Gross Weight = 25 kg
    Package Quantity = 1
    Deduction = 4 kg
    Price = Rs.100/kg
    Rent = Rs.180
    Commission = Rs.5/kg

Expected:

    Net Billing Weight = 21 kg
    Buyer Vegetable Value = Rs.2,100
    Buyer Bill Total = Rs.2,280
    Farmer Gross Value = Rs.2,100
    Commission = Rs.105
    Farmer Entitlement = Rs.1,995

Verify:

- Both calculations use the same billing weight.
- Package weight is not deducted twice.
- Buyer rent is not automatically deducted from the farmer.
- Commission uses the net billing weight.
- All values come from the shared calculation engine.

### D08 — Calculation Preview Does Not Post Transactions

Steps:

1. Record the current synthetic financial baseline.
2. Execute multiple package and bill calculation previews.
3. Change preview quantities, weights and prices.
4. Close and reopen the preview.
5. Compare financial records with the baseline.

Expected Result:

- No sale is created.
- No finalized bill is created.
- No farmer entitlement is created.
- No payment is created.
- No document number is allocated.
- No financial ledger entry is created.
- No price-history entry is created.
- No financial outbox event is created.

### D09 — Configuration Version and Concurrency

Steps:

1. Open the same packaging rule on two authorized terminals.
2. Update the rule on Terminal A.
3. Attempt to save an outdated edit on Terminal B.
4. Resolve the conflict using the approved mechanism.
5. Execute a new calculation preview.

Expected Result:

- Unsafe conflicting updates are prevented.
- The latest authoritative rule is used.
- Staff receives clear conflict information.
- No duplicate rule is created.
- Existing historical bills remain unchanged.

### D10 — Inactive Catalog Protection

Steps:

1. Select a vegetable and packaging type
   referenced by historical transactions.
2. Deactivate the selected records.
3. Search ordinary new-billing catalog suggestions.
4. Reopen the historical financial documents.

Expected Result:

- Inactive records are excluded from ordinary new selection.
- Existing historical records remain readable.
- Original values and references remain unchanged.
- Existing outstanding balances remain unchanged.
- No referenced catalog record is hard-deleted.

### D11 — Role and Tenant Isolation

Steps:

1. Sign in using a role without catalog-management permission.
2. Attempt to create or edit a package rule.
3. Attempt the equivalent direct service request.
4. Attempt to access another stall's rule.
5. Verify existing authorized owner and Cashier access.

Expected Result:

- Unauthorized writes are rejected.
- Cross-stall access is rejected.
- No new capability is granted.
- Existing roles retain their approved permissions.
- Feature flags do not bypass authorization.

### D12 — Offline and LAN Behaviour

Steps:

1. Start the authorized local host and terminal.
2. Disconnect internet while maintaining LAN.
3. Search the catalog.
4. Execute supported calculation previews.
5. Perform an existing authorized offline catalog update.
6. Restore internet connectivity.
7. Verify synchronization.
8. Disconnect the terminal from the local host.

Expected Result:

- Authorized local reads and calculations remain available.
- Existing offline configuration restrictions remain effective.
- Synchronization does not duplicate records.
- Host disconnection blocks unsafe durable changes.
- Stale data is clearly identified.

### D13 — Backup and Restore

Steps:

1. Prepare catalog records and packaging rules.
2. Create and verify a development backup.
3. Restore it into an isolated environment.
4. Verify restored IDs and configuration versions.
5. Execute the same calculation fixtures.
6. Verify existing historical snapshots.

Expected Result:

- Catalog records are restored correctly.
- Rule references remain valid.
- Calculation results remain consistent.
- Historical financial records remain intact.
- Recovery and document numbering remain safe.

### D14 — Price History and Report Integrity

Steps:

1. Record existing vegetable price history.
2. Execute catalog updates.
3. Execute multiple calculation previews.
4. Compare historical price records.
5. Run existing financial report fixtures.
6. Compare report totals at a matching cutoff.

Expected Result:

- Catalog edits do not create sale-price records.
- Previews do not change minimum, maximum or average prices.
- Existing historical reports remain unchanged.
- Existing buyer, farmer and commission totals reconcile.

### D15 — Calculation Precision and Rounding

Test:

- Supported fractional weight.
- Supported fractional price.
- Supported fractional rent.
- Large quantities within approved limits.
- Exact rounding midpoints.
- Multiple fractional-value lines.
- Buyer and farmer calculation reconciliation.

Expected Result:

- Calculations preserve required precision.
- Approved rounding is applied consistently.
- No binary floating-point accumulation errors occur.
- Ledger rounding differences follow the approved contract.
- Unsupported or ambiguous financial inputs are rejected.

### D16 — Feature Flag and Popup Regression

Steps:

1. Enable the Billing Staff workspace.
2. Press F5.
3. Open the catalog popup.
4. Search and edit authorized records.
5. Close using Esc.
6. Test focus restoration.
7. Disable the feature flag.
8. Test existing authorized legacy screens.
9. Sign in as Cashier and test existing shortcuts.

Expected Result:

- F5 opens Layout V in the new workspace.
- Dashboard remains visible behind the popup.
- Only one primary popup is active.
- Focus restoration works.
- Feature flag OFF preserves legacy screens.
- Existing Cashier shortcuts remain unchanged.
- Saved catalog data remains available.

### D17 — Performance Regression

Steps:

1. Use the established Phase 43 test dataset.
2. Search the vegetable catalog.
3. Search the packaging catalog.
4. Execute repeated calculation previews.
5. Test concurrent authorized terminals.
6. Record calculation and query performance.

Expected Result:

- Catalog search remains responsive.
- Calculation previews remain responsive.
- No excessive database queries are introduced.
- No unbounded result loading occurs.
- Existing performance requirements remain satisfied.
- Measurements are recorded against the existing baseline.

---

## 35. Required Regression Testing

Discover and use the actual repository test commands.

Execute applicable checks:

- Lint.
- Type checking.
- Unit tests.
- Integration tests.
- Desktop build.
- Local service build.
- Shared contract tests.
- Catalog management tests.
- Commission engine tests.
- Financial calculation tests.
- Database migration tests.
- Authorization tests.
- Tenant isolation tests.
- Existing buyer billing tests.
- Existing farmer entitlement tests.
- Existing Cashier regression tests.
- Price-history tests.
- Existing report reconciliation tests.
- Synchronization tests.
- Backup and recovery tests.
- Applicable Phase 41–43 performance tests.

Do not change existing test expectations
merely to hide a regression.

Document pre-existing and newly introduced failures separately.

---

## 36. Manual QA Checklist

### Catalog Popup

- [ ] F5 opens Vegetable and Packaging Catalog.
- [ ] Dashboard remains visible behind the popup.
- [ ] Vegetable mode works.
- [ ] Packaging mode works.
- [ ] Search by code works.
- [ ] Search by name works.
- [ ] Active and inactive filtering works.
- [ ] Authorized vegetable creation works.
- [ ] Authorized vegetable editing works.
- [ ] Authorized vegetable deactivation works.
- [ ] Authorized packaging CRUD works.
- [ ] Historical referenced records remain accessible.

### Packaging Rules

- [ ] Vegetable-specific rules are displayed.
- [ ] Authorized deduction configuration works.
- [ ] Authorized rent configuration works.
- [ ] Missing rules are handled correctly.
- [ ] Invalid rules are rejected.
- [ ] Configuration versions are handled safely.
- [ ] Existing financial records remain unchanged.

### Financial Calculations

- [ ] Gross weight is accepted correctly.
- [ ] Package quantity is validated.
- [ ] Net billing weight is correct.
- [ ] Multiple-package deduction is correct.
- [ ] Packaging rent is correct.
- [ ] Tomato Box example produces Rs.2,280.
- [ ] Bag Type 1 example produces Rs.2,600.
- [ ] Bag Type 2 example produces Rs.2,500.
- [ ] Cardboard Box example produces Rs.2,500.
- [ ] Negative net weight is rejected.
- [ ] Buyer and farmer use the same billing weight.
- [ ] Commission boundaries are correct.
- [ ] Farmer entitlement is correct.
- [ ] Final rounding produces Rs.201 for Rs.200.80.
- [ ] Ledger rounding policy is verified.
- [ ] Calculation preview does not post transactions.

### Compatibility and Security

- [ ] Existing catalog permissions remain unchanged.
- [ ] Existing commission permissions remain unchanged.
- [ ] Existing Cashier functionality remains operational.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Existing financial documents remain unchanged.
- [ ] Existing price history remains unchanged.
- [ ] Existing financial reports reconcile.
- [ ] LAN conflicts are handled safely.
- [ ] Synchronization remains compatible.
- [ ] Backup and restore remain operational.
- [ ] Feature flag remains disabled by default.

---

## 37. Financial Decision Register

Review the existing Phase 43A decision register.

Resolve or document the following before enabling
the affected financial functionality.

### Decision 01 — Packaging Rule Resolution

Confirm:

- Vegetable-specific rule precedence.
- Existing package defaults.
- Manual override permissions.
- Missing-rule handling.
- Draft behaviour after configuration changes.
- Effective-date or versioning policy.

### Decision 02 — Weight and Numeric Precision

Confirm:

- Supported gross weight precision.
- Supported deduction precision.
- Supported price precision.
- Supported rent precision.
- Zero-net-weight handling.
- Supported package quantity values.

### Decision 03 — Financial Rounding

Confirm:

- Nearest-rupee tie-breaking rule.
- Buyer bill rounding.
- Farmer entitlement rounding.
- Commission precision.
- Ledger rounding residual treatment.
- Payment allocation compatibility.
- Report reconciliation.

### Decision 04 — Legacy Compatibility

Confirm:

- Legacy request interpretation.
- Old-client compatibility.
- Required service version boundaries.
- Historical missing snapshot fields.
- Migration and recovery compatibility.

### Decision 05 — Commission and Charge Edge Cases

Confirm:

- Unsupported commission configurations.
- Commission exceeding vegetable price.
- Treatment of packaging rent in existing ledgers.
- Treatment of any separately approved farmer charges.

Do not silently establish new accounting policies.

Keep affected financial operations blocked
until required decisions are approved.

These local decision headings must be mapped
to the existing Phase 43A decision IDs.

Do not renumber or replace the existing decision register.

---

## 38. QA Evidence Requirements

For every executed test, record:

- Test case ID.
- Related user flow ID.
- Git commit SHA.
- Environment.
- Local database migration version.
- Cloud database version, where applicable.
- Test stall.
- Staff role.
- Terminal.
- Relevant vegetable ID.
- Relevant package ID.
- Applicable configuration version.
- Calculation inputs.
- Expected calculation output.
- Actual calculation output.
- Relevant source document IDs.
- Screenshot or log reference.
- PASS / FAIL / BLOCKED / NOT RUN.
- Relevant defect or blocker.
- Retest result.

Do not mark unexecuted tests as PASS.

Distinguish:

- Unit calculation verification.
- Service integration verification.
- Live Desktop verification.
- Live LAN verification.
- Cloud synchronization verification.
- Historical financial verification.
- Complete financial posting verification.

---

## 39. Required Deliverables

Follow existing repository documentation conventions.

Create or update documents equivalent to:

1. phase-43d-implementation-summary.md
2. phase-43d-catalog-management-contracts.md
3. phase-43d-packaging-rule-contracts.md
4. phase-43d-financial-calculation-contracts.md
5. phase-43d-rounding-and-precision-policy.md
6. phase-43d-historical-snapshot-compatibility.md
7. phase-43d-test-results.md
8. phase-43d-acceptance-checklist.md

Update the existing Phase 43A traceability matrix.

Record:

- U43–U46 implementation status.
- Catalog permission requirements.
- Packaging rule implementation.
- Calculation preview contracts.
- Commission compatibility.
- Rounding policy.
- Existing Cashier compatibility.
- Database migration changes.
- Synchronization changes.
- Test results.
- Remaining blockers.
- Dependencies for Phase 43E and later phases.

Use existing trackers and ADRs
instead of creating unnecessary duplicate documents.

---

## 40. Acceptance Criteria

Phase 43D is complete only when:

- [ ] Relevant previous-phase dependencies are verified.
- [ ] Existing catalog implementation is reused.
- [ ] F5 opens the new catalog popup.
- [ ] Layout V follows the approved design.
- [ ] Vegetable CRUD is implemented.
- [ ] Packaging CRUD is implemented.
- [ ] U43–U46 are verified within the authorized scope.
- [ ] Referenced catalog records cannot be hard-deleted.
- [ ] Vegetable-specific packaging rules are supported.
- [ ] Authorized deduction configuration is supported.
- [ ] Authorized rent configuration is supported.
- [ ] Net billing weight calculations are correct.
- [ ] Invalid weights and quantities are rejected.
- [ ] Packaging rent calculations are correct.
- [ ] Buyer calculations use authoritative domain logic.
- [ ] Farmer calculations use the same source billing weight.
- [ ] Existing commission engine is reused.
- [ ] Commission boundary calculations are correct.
- [ ] Commission rule history is preserved.
- [ ] Approved monetary rounding is implemented and verified.
- [ ] Required ledger rounding policy is resolved.
- [ ] Read-only calculation preview is implemented.
- [ ] Preview does not create financial records.
- [ ] Historical calculation snapshots are preserved.
- [ ] Legacy missing data is not fabricated.
- [ ] Historical financial documents remain unchanged.
- [ ] Existing price-history behaviour remains unchanged.
- [ ] Existing financial reports reconcile.
- [ ] Existing opening balances remain unchanged.
- [ ] Existing Cashier workflows remain operational.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Existing staff capabilities remain unchanged.
- [ ] Legacy service contracts remain compatible.
- [ ] Unsafe incompatible requests are rejected.
- [ ] Required migrations are non-destructive.
- [ ] Synchronization compatibility is verified.
- [ ] Backup and restore compatibility is verified.
- [ ] LAN configuration conflicts are handled safely.
- [ ] Applicable automated regression tests pass.
- [ ] Relevant manual QA results are recorded.
- [ ] Feature flag remains disabled by default.
- [ ] Calculation contracts are ready for Phase 43E.

If an unresolved financial rule prevents safe posting,
do not enable that calculation path for financial posting.

Independent catalog functionality may be recorded
as implemented when its applicable tests pass.

Do not declare blocked financial functionality complete.

---

## 41. Completion Report

After implementing Phase 43D,
provide the following completion report.

### Phase Status

- Implementation: COMPLETE / INCOMPLETE
- Acceptance: PASS / FAIL / BLOCKED
- Manual QA: PASS / FAIL / NOT RUN
- Financial rollout: READY / BLOCKED

### Implementation Summary

Describe:

- Vegetable Catalog popup.
- Packaging Catalog mode.
- Vegetable CRUD.
- Packaging CRUD.
- Packaging rule configuration.
- Gross and net weight calculation.
- Packaging rent calculation.
- Commission compatibility.
- Farmer entitlement calculation.
- Monetary precision and rounding.
- Calculation preview.
- Historical snapshot preservation.

### Files Changed

List:

- Files created.
- Files updated.
- Existing components reused.
- Existing services reused.
- Existing calculators extended.
- Database migrations.
- API contract changes.
- Synchronization changes.

### Financial Verification

Provide actual tested results for:

- Tomato Box example.
- Bag Type 1 example.
- Bag Type 2 example.
- Cardboard Box example.
- Multiple-package calculation.
- Commission boundaries.
- Buyer/Farmer calculation parity.
- Nearest-rupee rounding.
- Historical snapshot preservation.

### Security and Compatibility

Confirm:

- Existing permissions remain unchanged.
- Cashier UI remains unchanged.
- Cashier keyboard shortcuts remain unchanged.
- Existing financial records remain protected.
- Legacy service callers remain compatible.
- Tenant isolation remains effective.
- Existing recovery restrictions remain effective.

### Testing Results

Provide:

- Automated tests executed.
- Manual tests executed.
- Passed tests.
- Failed tests.
- Blocked tests.
- Unexecuted tests.
- Migration results.
- LAN concurrency results.
- Synchronization results.
- Backup and recovery results.
- Performance measurements.
- Regression test results.

### Remaining Limitations

Identify:

- Unresolved packaging decisions.
- Unresolved rounding decisions.
- Unsupported legacy-client behaviour.
- Missing historical snapshot information.
- Existing permission restrictions.
- Pending live QA.
- Remaining financial posting integration.

### Manual Tasks

List any manual tasks I must complete.

Provide simple, beginner-friendly instructions for:

1. Starting the local stall service.
2. Applying required migrations through existing startup
   or migration commands.
3. Enabling the Billing Staff workspace in development.
4. Signing in as the intended Billing Staff role.
5. Opening the F5 catalog popup.
6. Creating a test vegetable.
7. Creating a test packaging type.
8. Configuring the Tomato Box rule.
9. Testing the 25 kg calculation examples.
10. Verifying commission and rounding previews.
11. Verifying existing historical records.
12. Returning the feature flag to its default OFF state.

Do not require unnecessary Supabase, Clerk
or other external configuration.

### Readiness for Phase 43E

State whether Phase 43E can safely begin.

Identify any blockers relevant to:

- Vegetable selection.
- Packaging selection.
- Buyer and farmer identity selection.
- Gross weight input.
- Net billing weight preview.
- Price input.
- Package quantity.
- Packaging rent.
- Keyboard-first bill entry.
- Draft persistence.
- Historical price recall.

Do not block unrelated development unnecessarily.

However, do not permit unsafe financial posting
while required calculation policies remain unresolved.

---

## 42. Final Instructions

Implement Phase 43D only.

Do not automatically start Phase 43E.

Do not redesign Cashier functionalities.

Do not modify existing Cashier keyboard shortcuts.

Do not grant additional staff capabilities.

Do not create duplicate financial calculation engines.

Do not hardcode vegetable-specific package rules.

Do not hardcode commission rates in the renderer.

Do not use unsafe floating-point money calculations.

Do not deduct packaging weight twice.

Do not treat package quantity as money.

Do not round every financial line independently
when the approved rule requires final-bill rounding.

Do not silently change existing financial calculations.

Do not modify historical finalized bills.

Do not reinterpret old transactions using current rules.

Do not introduce new financial posting operations.

Do not introduce destructive database migrations.

Keep the existing system operational.

Keep the Billing Staff workspace disabled by default.

Reuse existing architecture, services and components.

Resolve regressions before declaring completion.

After the applicable acceptance criteria have passed,
create a Phase 43D checkpoint using the project's
existing version-control conventions.

Next Phase:

43E — Buyer Draft and Keyboard-First Bill Entry
