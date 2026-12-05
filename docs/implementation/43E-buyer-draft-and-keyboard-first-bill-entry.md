
# Phase 43E — Buyer Draft and Keyboard-First Bill Entry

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

Phase 43E implements the new Buyer Bill draft workflow
according to the approved Billing Staff design.

The objective is to allow Billing Staff to create, edit, save,
reopen and manage buyer bill drafts quickly using the keyboard,
with minimal mouse interaction.

The Main Dashboard must remain visible behind the Buyer Bill popup.

All existing financial records, Cashier workflows, permissions,
and system functionality must remain protected.

Buyer bill finalization belongs to Phase 43F.

Payment posting and Bill-to-Bill allocations belong to Phase 43H.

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
10. 22-sales-and-buyer-billing-service.md
11. 23-keyboard-first-pos-billing-interface.md
12. 24-farmer-sales-and-bill-generation.md
13. Existing project Cursor Rules and ADRs.

Relevant Grey Box Layouts:

- D — Main Dashboard.
- B — Buyer Bill.
- P — Inline Buyer/Farmer identity selection.
- V — Vegetable and Packaging Catalog.

Relevant user flows:

- U02 — Create new draft.
- U03 — Inline registration and temporary identity.
- U04 — Edit draft.
- U05 — Remove draft line or discard draft.
- U22 — Buyer return before bill finalization.

Use the latest approved design as the target specification.

Use the actual repository implementation as the technical foundation.

---

## 3. Dependencies

### Required Previous Phases

- Phase 43A — Baseline Inspection.
- Phase 43B — Dashboard and Popup Shell.
- Phase 43C — Buyer/Farmer Details and Temporary Identity.
- Phase 43D — Vegetable Catalog and Financial Calculation Compatibility.

Verify the relevant implementation from each phase.

Do not assume that all previous-phase acceptance tests
have passed simply because implementation is complete.

### Existing Phase Foundations

| Phase | Existing Foundation |
|---|---|
| 05 | Shared contracts and validation |
| 08 | Business and financial rules |
| 09–10 | SQLite, data access and transactions |
| 15 | Local staff authentication |
| 16 | Local host and LAN terminals |
| 17–18 | Farmer and buyer management |
| 19 | Vegetable and packaging catalog |
| 20 | Commission engine |
| 21 | Financial ledgers |
| 22 | Sales and buyer billing service |
| 23 | Keyboard-first POS |
| 24 | Farmer entitlements |
| 28 | Outstanding balances and statements |
| 29 | Financial document printing |
| 31–35 | Synchronization and reconciliation |
| 38–40 | Backup, recovery and monitoring |
| 41–43 | Security, financial and performance testing |

Reuse existing services and components.

Do not rebuild the existing sales service unnecessarily.

### Dependency Restrictions

If temporary identities from Phase 43C cannot yet be linked
safely to buyer drafts, keep temporary-party billing disabled.

If a calculation policy from Phase 43D remains unresolved,
keep the affected calculation path unavailable.

Independent registered-party draft functionality may continue
when its required dependencies are verified.

Do not bypass unresolved dependencies to complete a user flow.

---

## 4. Phase Objectives

- Implement the Buyer Bill popup.
- Implement F10 opening and safe draft closing.
- Implement buyer and farmer short-code selection.
- Integrate inline party registration.
- Integrate temporary identity selection.
- Implement keyboard-first vegetable entry.
- Implement gross weight, price, package quantity and rent entry.
- Integrate approved package-rule calculations.
- Implement automatic calculation previews.
- Implement draft line creation, editing and removal.
- Implement complete draft management.
- Implement previous vegetable and price recall.
- Implement read-only purchase history.
- Support multiple independent buyer drafts.
- Support cross-terminal draft continuation.
- Prevent duplicate line submissions.
- Prevent concurrent draft overwrites.
- Preserve existing financial records.
- Prepare the Buyer Bill workflow for Phase 43F.

---

## 5. Strict Implementation Scope

### 5.1 In Scope

- Buyer Bill popup UI.
- Buyer draft creation.
- Buyer draft reading.
- Buyer draft editing.
- Draft line removal.
- Explicit whole-draft discard.
- Draft persistence.
- Draft reopening.
- Buyer and farmer identity selection.
- Inline permanent party registration.
- Temporary short-code integration.
- Vegetable autocomplete.
- Packaging type selection.
- Gross weight entry.
- Net billing weight preview.
- Price entry.
- Package quantity entry.
- Packaging rent preview and permitted entry.
- Buyer bill calculation previews.
- Keyboard navigation.
- Previous vegetable recall.
- Previous price recall.
- Read-only buyer purchase history.
- Dashboard draft integration.
- LAN draft handoff.
- Offline draft management.
- Existing capability enforcement.
- Required compatibility testing.

### 5.2 Out of Scope

Do not implement or modify:

- Cashier Dashboard.
- Cashier workflows.
- Cashier keyboard shortcuts.
- Cashier role permissions.
- Buyer bill finalization.
- Final buyer bill number allocation.
- Posted sale creation.
- Farmer entitlement posting.
- Farmer bill generation.
- Payment posting.
- Bill-to-Bill allocations.
- Buyer credit application.
- Farmer advances.
- Cheque operations.
- Financial corrections.
- Financial reversals.
- Posted buyer returns.
- Posted farmer returns.
- Refunds.
- Returned-stock management.
- Financial document printing.
- New financial reports.
- Daily expense recording.
- Original Phase 44.

Existing authorized legacy operations must remain available.

Do not remove existing financial functionality from the system.

The new Phase 43E Buyer Bill popup must remain draft-only.

---

## 6. Inspect the Existing Repository

Before making changes, inspect the actual implementation.

Identify:

- Existing Buyer Bill components.
- Existing POS components.
- Existing draft creation services.
- Existing draft update services.
- Existing draft persistence.
- Existing draft line relationships.
- Existing draft status values.
- Existing draft discard operations.
- Existing buyer and farmer selectors.
- Existing vegetable selectors.
- Existing packaging selectors.
- Existing per-bag weight recording.
- Existing financial calculation utilities.
- Existing price-history queries.
- Existing keyboard event handlers.
- Existing draft concurrency mechanisms.
- Existing operation-ID and idempotency mechanisms.
- Existing local database relationships.
- Existing draft synchronization policy.
- Existing authorization requirements.
- Existing automated tests.

Classify each requirement as:

- REUSE
- ADAPT
- NEW
- CONFLICT
- BLOCKED

Use actual repository paths and contract names.

Do not introduce duplicate draft tables, duplicate POS services
or competing keyboard handlers when existing implementations
can be reused safely.

---

## 7. Billing Staff Role and Permission Boundary

Reuse the existing Billing Staff workspace feature flag:

    isBillingStaffWorkspaceEnabled()

The feature flag must remain disabled by default.

Verify the existing Billing Staff role:

    billing_staff

Use the existing authenticated local staff context.

### 7.1 Existing Capabilities

Inspect and preserve existing capabilities, including:

    bills.create
    bills.edit_draft

Verify the actual requirements for:

- Reading drafts.
- Creating drafts.
- Editing draft lines.
- Removing draft lines.
- Discarding drafts.
- Viewing party history.
- Creating permanent parties.
- Resolving temporary identities.
- Viewing catalog records.
- Requesting calculation previews.

Do not invent capability names.

Do not grant new capabilities in Phase 43E.

### 7.2 Financial Restrictions

Even if an existing role has permission to finalize bills,
Phase 43E must not introduce a new finalization action
inside the new Billing Staff workspace.

Preserve existing authorized legacy finalization paths.

Do not remove legitimate permissions from existing roles.

Every durable draft mutation must be authorized
by the authoritative local stall service.

Feature flags must not act as authorization.

---

## 8. Buyer Bill Popup — Layout B

Implement the Buyer Bill popup using the reusable
popup architecture established during Phase 43B.

### 8.1 Navigation

| Dashboard Control | Shortcut | Behaviour |
|---|---|---|
| New Bill | F10 | Open a new Buyer Bill draft workspace |
| Existing Draft | Select Dashboard row | Reopen the exact draft |
| F10 inside Buyer Bill | F10 | Safely save and close draft |
| Back | Button | Safely save and return to Dashboard |
| Close | Esc / Close button | Apply the draft close guard |

The Main Dashboard must remain mounted and visible
behind the Buyer Bill popup.

Do not navigate to a separate full-page billing screen.

### 8.2 Grey Box Layout

    +-------------------------------------------------------------------+
    | BUYER BILL                                             Close [X]  |
    +-------------------------------------------------------------------+
    | Draft Ref: D-00001 [Locked]  Date: [2026-12-03]  Buyer: [ KA    ] |
    +-------------------------------------------------------------------+
    | Farmer | Vegetable | Package | Gross kg | Price/kg | Qty | Rent  |
    | [ SU ] | [ CA    ] | [ BAG ] | [ 25.00 ]| [100.00] | [1] | [0]   |
    +-------------------------------------------------------------------+
    | Net Weight: 25 kg     Vegetable Value: Rs.2,500                   |
    +-------------------------------------------------------------------+
    | Farmer | Code | Vegetable | Net kg | Price | Value | Bags | Rent |
    |--------|------|-----------|--------|-------|-------|------|------|
    | SU     | CA   | Carrot    | 25.00  | 100   | 2,500 | 1    | 0    |
    | NI     | TO   | Tomato    | 21.00  | 100   | 2,100 | 1    | 180  |
    |                                                                   |
    |                     Scrollable Draft Lines                        |
    +-------------------------------------------------------------------+
    | Vegetable Subtotal | Total Bags | Total Rent | Grand Total       |
    | Rs.4,600           | 2          | Rs.180     | Rs.4,780           |
    +-------------------------------------------------------------------+
    | Previous Purchases — Read Only                                    |
    | Previous Outstanding Bills — Authorized Read Only, if available  |
    +-------------------------------------------------------------------+
    | Delete Selected Line                                              |
    | Discard Draft                                                     |
    | Back / Save & Close                                               |
    | Save Draft                                                        |
    | Finish [Unavailable until Phase 43F]                              |
    | Finish + Print [Unavailable until Phase 43F]                      |
    +-------------------------------------------------------------------+

The values shown above are example data.

Use the existing Polivo design system.

Keep the interface compact and optimized for desktop billing.

The actual placement of controls must follow the approved
Layout B design, including the right-side action area.

### 8.3 Layout Requirements

- Read-only draft reference.
- Working date selector.
- Buyer identity field.
- Compact single-row line-entry area.
- Farmer identity field.
- Vegetable code selector.
- Packaging type selector.
- Gross weight input.
- Price per kilogram input.
- Package quantity input.
- Packaging rent field.
- Net billing weight preview.
- Draft lines table.
- Financial summary.
- Read-only historical purchase information.
- Clear draft action buttons.
- Keyboard-accessible controls.
- Horizontal and vertical scrolling.
- Visible validation messages.

Do not introduce unrelated decorative elements.

Prioritize operational speed and readability.

---

## 9. Draft Reference and Working Date

### 9.1 Draft Reference

Display the existing authoritative draft reference.

Before the draft is created, an unsaved state may be displayed.

Requirements:

- Draft reference is read-only.
- Each saved draft has a stable identifier.
- Do not fabricate final buyer bill numbers.
- Do not reserve or consume a final T bill number.
- Do not allow staff to manually change document numbers.

Example:

    Draft Reference: D-00001

The actual reference format must follow existing conventions.

The final buyer bill number is generated only
during the authorized finalization operation in Phase 43F.

### 9.2 Working Date

Use the local stall service working date.

Requirements:

- Default to the authoritative current working date.
- Display the selected draft date.
- Preserve the draft date when reopened.
- Preserve the date when adding additional lines.
- Use existing authorized date-selection restrictions.
- Validate any permitted historical date selection.
- Refresh applicable calculation and history previews
  when the date changes.

Do not use the renderer clock as the authoritative
financial working date.

Do not bypass closed-day or recovery restrictions.

---

## 10. Create New Buyer Draft — U02

When Billing Staff presses F10 from the Main Dashboard:

1. Open the Buyer Bill popup.
2. Initialize a new draft workspace.
3. Set the authoritative working date.
4. Focus the Buyer field.
5. Allow buyer selection and line entry.
6. Save using the existing draft service.

Do not automatically create an empty durable draft
merely because the popup is opened.

Follow the existing draft creation lifecycle.

### Expected User Flow

    Step 01 — Dashboard → F10.

    Step 02 — Select Buyer and enter vegetable lines.

    Step 03 — Save Draft / F10 to Save and Close.

The saved draft must appear in the appropriate
Buyer Dashboard card.

The saved draft must remain reopenable.

No financial ledger posting must occur.

---

## 11. Buyer Selection

Reuse the identity selector established during Phase 43C.

### 11.1 Initial Focus

When creating a new draft:

- Buyer field receives initial focus.
- Operator can immediately enter a short code.
- No mouse interaction is required.

### 11.2 Autocomplete

After entering two characters:

- Display authorized matching buyers.
- Show short code and full name.
- Distinguish registered and temporary identities.
- Support Arrow Up and Arrow Down.
- Support Enter to confirm selection.
- Resolve stable identity IDs.

Do not automatically select an unrelated buyer
based on a partial name match.

### 11.3 Confirm Buyer

When the operator confirms a valid buyer:

- Preserve the stable buyer reference.
- Display the buyer short code and name.
- Load authorized historical purchase information.
- Load authorized outstanding-bill information,
  where supported.
- Move focus to the Farmer field.

Do not create a second draft merely because
the same buyer has multiple existing drafts.

New and existing draft entry points must remain distinct.

### 11.4 Changing Buyer on a Draft

When changing the buyer of an existing unposted draft:

- Use the existing authorized draft editing operation.
- Clearly indicate that the buyer change applies
  to the complete draft.
- Preserve the draft ID.
- Revalidate the selected buyer.
- Refresh buyer-specific history and outstanding information.
- Do not modify unrelated bills.

Changing a finalized buyer bill is not supported here.

Finalized buyer corrections belong to Phase 43I.

---

## 12. Farmer Selection

Each vegetable sale line must have an appropriate
farmer identity according to the existing domain contract.

### 12.1 Farmer Input

After selecting the buyer:

- Automatically focus the Farmer field.
- Support short-code search.
- Support suggestions after two characters.
- Support registered farmer selection.
- Support authorized temporary farmer selection.
- Support inline registration.

### 12.2 Confirm Farmer

When the farmer is confirmed:

- Preserve the stable farmer identity reference.
- Display the farmer short code.
- Move focus to the Vegetable field.

A single buyer draft may contain vegetables
from multiple farmers.

Do not create separate buyer drafts unnecessarily
for different farmers.

### 12.3 Farmer Selection Validation

Reject:

- Unknown identities without a supported registration flow.
- Cross-stall identities.
- Incorrect party types.
- Unauthorized identities.
- Inactive identities that cannot be used for new sales.
- Temporary identities lacking safe draft linkage.

Do not store short-code text alone
as an authoritative farmer financial identity.

---

## 13. Inline Party Registration — U03

Reuse the Phase 43C inline registration component.

When an unknown buyer or farmer code is entered
without a trailing dot:

1. Complete the authoritative identity lookup.
2. Verify that the code is genuinely unknown.
3. Open the compact inline registration panel.
4. Preserve the current Buyer Bill draft state.

### 13.1 Inline Registration Layout

    +------------------------------------------------+
    | New Buyer / Farmer                             |
    +------------------------------------------------+
    | Short Code: [ NI ]                             |
    | Name:       [                              ]   |
    +------------------------------------------------+
    | Save [Enter]     Temporary / Cancel [Esc]      |
    +------------------------------------------------+

Do not open a separate full-page registration screen.

Do not create a second primary popup.

### 13.2 Save — Enter

When authorized registration is confirmed:

- Validate all required details.
- Respect existing approval requirements.
- Check short-code collisions.
- Create the party using the existing local service.
- Return the stable identity reference.
- Select the party only if its status permits.
- Restore the original Buyer Bill field flow.

The current draft and previously entered lines
must remain unchanged.

### 13.3 Temporary Selection — Esc

Inside the explicit unknown-party registration panel:

- Close permanent registration.
- Do not create a permanent master record.
- Resolve or prepare the permitted temporary identity.
- Continue only if temporary draft linkage is supported.
- Restore focus to the correct billing field.

Outside this specific registration panel,
Esc retains normal popup and suggestion behaviour.

Do not make every Esc keypress create a temporary identity.

### 13.4 Failed Registration

If registration fails:

- Preserve entered details.
- Preserve the current draft.
- Display the actual validation or permission error.
- Do not silently switch to a temporary identity.
- Do not create duplicate registrations during retry.

---

## 14. Temporary Buyer and Farmer Integration

Support the approved trailing-dot short-code convention.

Examples:

    KA. — Temporary Buyer

    SU. — Temporary Farmer

Reuse the Phase 43C identity foundation.

### 14.1 Explicit Dot Entry

When a trailing-dot code is entered:

- Skip permanent registration.
- Resolve the normalized temporary identity.
- Check stall and party-type scope.
- Check existing permanent and temporary code reservations.
- Reuse an existing temporary identity when available.
- Use the authorized temporary identity operation
  when a new reservation is required.

Do not register temporary identities as normal
permanent master records.

### 14.2 Historical Identity Reuse

Example:

    Previous Working Date:

    Buyer: KA.
    Existing Bill: T-444444
    Outstanding: Rs.5,000

    Current Working Date:

    Operator enters KA.

Expected target behaviour:

- The same underlying identity is resolved.
- Previous authorized bill history is available.
- Outstanding balance comes from the existing service.
- The previous bill reference remains unchanged.
- A new draft may be prepared for the same identity.

Do not allocate or settle the previous outstanding balance
during Phase 43E.

### 14.3 Collision Protection

Within the same stall and party type:

- KA and KA. must not represent different people.
- The same code must not create duplicate identities.
- Concurrent identity creation must remain safe.

The same short code may exist for a buyer and farmer
when supported by the established namespace rules.

### 14.4 Temporary Draft Linkage

Verify that the actual draft storage can reference
the stable temporary identity safely.

If the existing draft schema requires a permanent party ID:

- Do not insert invalid foreign keys.
- Do not use placeholder permanent parties.
- Do not silently introduce a separate financial ledger.
- Do not use an unlinked display code as the identity.

Introduce only an approved compatible draft reference
or keep the affected functionality unavailable.

The existence of a temporary identity reservation alone
does not prove that temporary billing is supported.

Full temporary-party financial posting is verified
during Phase 43F and subsequent financial phases.

---

## 15. Vegetable Selection

Reuse the catalog implementation from Phase 43D.

### 15.1 Vegetable Input

The Vegetable field must support:

- Vegetable short code.
- Vegetable name search.
- Keyboard-accessible suggestions.
- Active vegetable filtering.
- Stable vegetable ID selection.

Example:

    CA → Carrot

The full vegetable name must be displayed
when a valid code is selected.

### 15.2 Confirm Vegetable

When the operator confirms the vegetable:

- Preserve the stable vegetable ID.
- Retrieve applicable packaging rules.
- Retrieve authorized previous price information.
- Display relevant configured values.
- Advance to the next applicable input.

Do not automatically add a draft line.

### 15.3 Inactive Catalog Records

Inactive vegetables must not appear
as ordinary new-line suggestions.

Existing draft lines referencing an inactive vegetable
must remain readable.

Apply the approved draft validation policy
before allowing changes or future finalization.

Do not silently replace an inactive vegetable
with another catalog record.

---

## 16. Packaging Type Selection

Integrate packaging type selection using
the Phase 43D catalog and rule contracts.

Example packaging types:

- Box.
- Bag Type 1.
- Bag Type 2.
- Cardboard Box.

### Requirements

- Display applicable active packaging types.
- Resolve the selected vegetable/package rule.
- Display the applicable deduction per package.
- Display the configured rent per package.
- Preserve the stable package ID.
- Preserve the applicable rule reference.
- Validate missing or inactive rules.
- Reuse approved default-selection behaviour.

Packaging selection must remain within the same
Buyer Bill popup and line-entry area.

Do not introduce an extra navigation stage.

The approved keyboard sequence must remain fast.

If a package choice is required, allow the operator
to select it using the keyboard before continuing.

Do not silently select an inappropriate packaging type.

---

## 17. Gross Weight Input

Billing Staff enters the measured gross weight,
including the applicable packaging.

Example:

    Gross Weight = 25 kg

Use the existing supported numeric precision.

Requirements:

- Accept valid positive weight values.
- Preserve supported decimal precision.
- Reject invalid numeric input.
- Reject unsupported negative or zero values
  according to the approved domain policy.
- Display the resulting net billing weight.
- Recalculate when weight or packaging details change.

### Net Weight Formula

    Net Billing Weight =
        Gross Weight - (Package Quantity × Deduction per Package)

Example:

    Gross Weight = 25 kg
    Package Quantity = 1
    Deduction per Package = 4 kg

    Net Billing Weight = 21 kg

Use the authoritative Phase 43D calculation service.

Do not create another weight calculation engine
inside the renderer.

---

## 18. Existing Per-Bag Weight Compatibility

The original Polivo billing service may store
individual package or bag weights.

Inspect the existing Phase 22 and Phase 23 contracts.

The new compact billing interface must not silently
discard required per-bag information.

Example:

    Bag 01 = 32.00 kg
    Bag 02 = 28.50 kg
    Bag 03 = 19.25 kg

    Total Gross Weight = 79.75 kg

### Requirements

- Preserve existing per-package weight recording
  wherever required by the authoritative domain model.
- Support a compact inline weight-detail mode if necessary.
- Keep the operator inside the same Buyer Bill popup.
- Preserve actual recorded package weights.
- Recalculate totals using existing authoritative rules.

Do not invent individual bag weights
by dividing an aggregate weight equally.

Do not change the meaning of the existing weight fields.

If aggregate gross weight and package count require
a compatible contract extension, document and test it.

Do not enable unsafe or lossy draft storage.

---

## 19. Price per Kilogram Input

After entering the weight:

- Move focus to the Price field.
- Accept the price per kilogram.
- Display an authorized previously used price when available.
- Allow explicit confirmation or a new price entry.

### Requirements

- Use supported monetary precision.
- Validate the entered price.
- Preserve exact stored values.
- Recalculate the line preview.
- Apply the approved commission preview rules.

Example:

    Net Billing Weight = 25 kg
    Price per kg = Rs.100

    Vegetable Value = Rs.2,500

Do not create a market price-history record
merely because the price was entered into a draft.

Do not update historical minimum, maximum or average prices.

---

## 20. Package Quantity Input

After confirming the price:

- Move focus to the Package Quantity field.
- Accept the supported number of bags or boxes.
- Validate the count.
- Recalculate applicable weight deduction.
- Recalculate applicable packaging rent.

Example:

    Package Quantity = 2
    Rent per Package = Rs.50

    Total Packaging Rent = Rs.100

The physical package count must not be added
directly to the monetary total.

Preserve the existing package quantity and weight
relationship rules.

---

## 21. Packaging Rent Input

After confirming the package quantity:

- Move focus to the Rent field.
- Display the applicable configured rent.
- Allow editing only when the existing approved
  override policy permits it.

The field must clearly indicate whether it represents:

    Rent per Package

The calculated total packaging rent must be displayed separately.

### 21.1 Configured Rent

Example:

    Rent per Package = Rs.180
    Package Quantity = 2

    Total Packaging Rent = Rs.360

Use the configured value from Phase 43D.

### 21.2 Blank Rent Behaviour

The approved keyboard flow allows two deliberate Enter
keypresses after the package quantity.

First Enter:

- Move from Package Quantity to Rent.

Second Enter:

- Accept the applicable approved default rent.
- Validate the complete line.
- Add the line to the draft.

A blank rent field must not automatically mean zero
when the selected package has configured rent.

Distinguish:

- Explicit zero rent.
- Configured default rent.
- Missing configuration.
- Authorized manual override.

If no safe default exists, display a validation error
and keep focus in the relevant field.

### 21.3 Rent Override

Do not introduce a new unrestricted rent override.

Respect the existing approved permissions,
validation and audit requirements.

If manual overrides are not approved or supported,
keep the configured rent read-only.

---

## 22. Keyboard-First Billing Flow

Implement the keyboard-first entry sequence
using the approved design.

### 22.1 Main Enter Sequence

    Buyer
      ↓ Enter
    Farmer
      ↓ Enter
    Vegetable
      ↓ Enter
    Gross Weight
      ↓ Enter
    Price per kg
      ↓ Enter
    Package Quantity
      ↓ Enter
    Packaging Rent
      ↓ Enter
    Add Draft Line

Integrate packaging selection contextually
without introducing a separate navigation screen.

### 22.2 Keyboard Behaviour

| Key | Function |
|---|---|
| F10 | Open Buyer Bill / Save and close active draft |
| Enter | Confirm field and move forward |
| Arrow Down | Select next suggestion |
| Arrow Up | Select previous suggestion |
| + in Vegetable field | Recall previous vegetable |
| + in Price field | Accept displayed previous price |
| Tab | Move to next accessible control |
| Shift + Tab | Move to previous accessible control |
| Esc | Close active suggestion or inline panel first |
| Space | Operate focused supported control |

### 22.3 Focus Rules

- Invalid input retains focus.
- Required fields must be validated before advancing.
- Enter must respect the active suggestion list.
- Enter must not submit an unrelated popup action.
- Focus must remain inside the active popup.
- Failed saves must preserve input and focus context.

Do not require mouse interaction
for normal vegetable line entry.

### 22.4 Existing Shortcut Protection

Inspect the existing:

    billing-shortcuts.ts

Preserve all existing Ctrl-based shortcuts.

Do not globally redefine:

- Ctrl+N.
- Ctrl+S.
- Ctrl+Enter.
- Other existing shortcuts.

New keyboard handlers must be scoped
to the Billing Staff Buyer Bill popup.

Do not change existing Cashier keyboard behaviour.

---

## 23. Prevent Duplicate Enter Submissions

The billing system must prevent duplicate lines
caused by repeated keyboard events.

Example:

    Operator holds Enter in the Rent field.

Expected:

    Exactly one draft line is added.

### Requirements

- Ignore unintended repeated keydown events.
- Distinguish deliberate consecutive Enter presses.
- Prevent duplicate submissions while an operation is pending.
- Prevent duplicate additions from fast double-clicks.
- Use existing operation-ID conventions where applicable.
- Resolve uncertain service responses before retrying.

Do not prevent two intentionally entered identical sale lines.

Two separate legitimate line-entry operations
may contain identical vegetables, weights and prices.

Use operation identity and current form state,
not only matching line values, to detect duplicate submission.

---

## 24. Add Draft Line

When the final line-entry field is confirmed:

1. Validate the current draft context.
2. Validate the buyer identity.
3. Validate the farmer identity.
4. Validate the vegetable.
5. Validate the package type.
6. Validate weight, price, quantity and rent.
7. Request or verify the authoritative calculation preview.
8. Add the line using the established draft contract.
9. Refresh the draft lines table.
10. Refresh the financial summary.

Do not add an incomplete or invalid line.

### Draft Line Information

Preserve the applicable:

- Stable draft line ID.
- Buyer draft ID.
- Farmer identity reference.
- Vegetable ID.
- Package type ID.
- Gross weight.
- Individual package weights, where required.
- Package quantity.
- Deduction per package.
- Net billing weight.
- Price per kilogram.
- Rent per package.
- Total packaging rent.
- Applicable calculation rule reference.
- Calculated vegetable value.
- Calculated line total.
- Relevant draft version information.

Use the actual existing domain schema.

Do not create unnecessary duplicate fields.

Draft calculation information is not a posted financial
transaction or immutable finalized document snapshot.

---

## 25. Prepare the Next Vegetable Line

After successfully adding a line:

- Preserve the selected buyer.
- Preserve the working date.
- Preserve the draft reference.
- Clear the completed line-entry fields.
- Preserve the previous farmer code in the Farmer field.
- Select the complete previous farmer code text.
- Move focus to the Farmer field.

### Same Farmer

When Enter is pressed on the selected farmer code:

- Reuse the confirmed farmer.
- Move to Vegetable selection.

### Different Farmer

When another farmer code is typed:

- Replace the selected previous code.
- Resolve the new farmer.
- Continue the normal field sequence.

Do not require buyer re-entry for every vegetable line.

Do not automatically reuse previous weight,
package quantity or rent as new entered values.

Applicable configured defaults may be shown
according to the approved Phase 43D policy.

---

## 26. Previous Vegetable Recall — Plus Key

When the operator presses + inside the Vegetable field:

- Recall the previous successfully entered vegetable.
- Display its short code and full name.
- Validate that it remains eligible for selection.
- Resolve the relevant packaging configuration.
- Continue the approved keyboard sequence.

Example:

    Previous Vegetable = CA — Carrot

    Operator presses +

    Current Vegetable = CA — Carrot

### Requirements

- Scope the recall to the appropriate draft context.
- Use the previous successfully accepted vegetable.
- Do not recall an invalid or rejected line.
- Do not select an inactive vegetable for a new line.
- Do not automatically add a draft line.
- Do not trigger the shortcut outside the Vegetable field.

If no previous vegetable is available:

- Keep the field unchanged.
- Provide a clear, non-disruptive indication.

---

## 27. Previous Price Recall — Plus Key

When a vegetable is selected, display the applicable
authorized previous price.

Example:

    Vegetable: Carrot

    Previous Price: Rs.100/kg

When the operator presses + inside the Price field:

- Accept the displayed previous price.
- Validate the value.
- Recalculate the current preview.
- Advance to Package Quantity.

### Previous Price Source

Use the approved existing price-history and recall behaviour.

Determine whether the applicable source is:

- The previous accepted line in the current draft.
- Existing authorized historical buyer purchase records.
- Another established price-history source.

Do not silently choose between conflicting price sources.

If precedence is not established, document the proposed
recall policy and obtain approval before enabling it.

The displayed price must identify its source sufficiently
for the operator to understand which value is recalled.

### Restrictions

- Do not automatically accept the recalled price
  merely because a vegetable is selected.
- Do not use a price from another stall.
- Do not use an unrelated vegetable price.
- Do not create a sale-price history entry.
- Do not trigger financial posting.

The + shortcut accepts a displayed suggestion only.

---

## 28. Historical Buyer Purchase Information

The original user scenarios require historical vegetable
purchase information based on the selected buyer,
date and entered price context.

Implement a read-only history area within Layout B.

### Historical Information

Display authorized existing information such as:

- Previous bill number.
- Previous purchase date.
- Buyer short code.
- Farmer short code, when authorized.
- Vegetable code and name.
- Historical billing weight.
- Historical price per kilogram.
- Historical package quantity.
- Historical recorded value.

Use existing query contracts.

### Requirements

- Filter using the approved buyer and date/price context.
- Keep historical rows visually distinct from draft lines.
- Do not automatically import historical rows.
- Do not allow editing of finalized historical records.
- Do not treat historical rows as part of the current draft.
- Do not add historical values to the current draft total.
- Use bounded or paginated results.
- Ignore obsolete search responses.

If the exact historical filtering semantics remain unclear,
record the decision in the existing decision register.

Do not invent a new historical pricing policy.

---

## 29. Buyer Draft Lines Table

Display all accepted draft lines inside Layout B.

### Required Columns

| Column | Description |
|---|---|
| Farmer | Farmer short code |
| Vegetable Code | Selected vegetable code |
| Vegetable Type | Vegetable name |
| Gross Weight | Entered measured weight |
| Billing Weight | Applicable net billing weight |
| Price | Price per kilogram |
| Vegetable Value | Net weight multiplied by price |
| Bags | Package quantity |
| Rent | Total packaging rent |
| Line Total | Vegetable value plus rent |
| Action | Edit or remove draft line |

The main table may use compact columns.

Additional packaging and calculation details may appear
in an inline row-detail mode.

### Table Requirements

- Stable draft line identifiers.
- Clear selected-row state.
- Horizontal scrolling when required.
- Vertical scrolling for large drafts.
- Readable financial values.
- Consistent column alignment.
- Keyboard-accessible row selection.
- Accessible Edit and Remove actions.
- Sticky headers and totals where practical.

Do not identify rows only by their displayed index.

Do not accidentally edit or remove the wrong line
after sorting, filtering or refreshing.

---

## 30. Edit Existing Draft — U04

When Billing Staff selects an existing draft:

- Open the exact draft using its stable ID.
- Load the authoritative current draft version.
- Restore the buyer.
- Restore the working date.
- Restore all saved lines.
- Restore the applicable draft calculation data.

### 30.1 Edit Draft Line

When a line is selected for editing:

- Load the selected line into the existing input fields.
- Preserve its stable line ID.
- Clearly indicate Edit mode.
- Allow authorized field changes.
- Revalidate the updated calculation.
- Update the selected line rather than adding another line.

Editable fields may include:

- Farmer.
- Vegetable.
- Package type.
- Gross weight.
- Price.
- Package quantity.
- Packaging rent, when authorized.

### 30.2 Save Changes

After confirming the updated line:

- Persist the update through the existing draft service.
- Refresh the table.
- Refresh authoritative totals.
- Preserve the remaining lines.
- Preserve the draft identity.

If the package or commission configuration has changed,
apply the approved Phase 43D draft-version policy.

Do not silently reinterpret saved draft calculations.

### 30.3 Cancel Editing

When editing is cancelled:

- Restore the previously accepted line.
- Preserve the remaining draft.
- Do not create a new line.
- Do not silently save rejected changes.

---

## 31. Remove Selected Draft Line — U05

Implement a dedicated Delete or Remove Line action.

### Requirements

- Operate only on the selected draft line.
- Use the stable line ID.
- Confirm the intended removal scope.
- Persist the removal through the existing draft service.
- Recalculate the financial preview.
- Preserve all unrelated lines.

Example:

    Original Draft:

    Line 01 — Carrot — Rs.2,500
    Line 02 — Tomato — Rs.2,100
    Line 03 — Beetroot — Rs.1,000

    Remove Line 02

Expected:

    Line 01 remains.
    Line 03 remains.
    Only Line 02 is removed.

Do not discard the complete draft
when the selected line is removed.

Do not create a financial return, reversal or refund
for an unposted draft line.

---

## 32. Discard Entire Draft — U05

Provide an explicit whole-draft discard operation.

The whole-draft discard action must remain clearly
separate from removing a selected line.

### Confirmation

Display:

- Draft reference.
- Buyer short code.
- Relevant draft information.
- Clear discard confirmation.
- Cancel option.

### Requirements

- Verify the existing draft status.
- Verify the applicable capability.
- Verify the current draft version.
- Use the existing authorized discard operation.
- Remove the draft from ordinary active draft results.
- Preserve required audit history.

Do not hard-delete finalized or referenced financial records.

Do not consume or reset final document numbers.

If the operator cancels:

- Preserve the complete draft.
- Preserve the selected buyer.
- Preserve all draft lines.

---

## 33. Buyer Return Before Finalization — U22

When vegetables are removed from an unposted buyer draft,
handle the operation as a draft adjustment.

Example:

    Original Draft Line:

    Vegetable = Carrot
    Weight = 25 kg

    Buyer returns or rejects 5 kg before finalization.

Expected:

    Updated Draft Weight = 20 kg

    Financial preview recalculated using approved package rules.

If the measured gross weight or packaging count also changes,
record the actual updated input values.

Do not simply subtract net weight from a gross-weight field.

### Requirements

- Permit authorized line editing.
- Permit authorized line removal.
- Recalculate the draft.
- Preserve unrelated lines.
- Do not create a posted return record.
- Do not create a refund.
- Do not create buyer credit.
- Do not create returned stock.
- Do not reverse commission.
- Do not create a farmer entitlement adjustment.

The sale has not yet been financially posted.

Posted physical returns belong to Phase 43J.

---

## 34. Buyer Draft Financial Summary

Display an automatically updated financial summary
below the draft lines table.

### Required Summary Fields

1. Vegetable Subtotal — Top Total.
2. Total Package Quantity — Bag Total.
3. Total Packaging Rent.
4. Unrounded Grand Total, where relevant.
5. Approved rounding difference, where relevant.
6. Final calculated Grand Total.

### Example

Line 01:

    Vegetable = Carrot
    Vegetable Value = Rs.2,500
    Bag Quantity = 1
    Rent = Rs.0

Line 02:

    Vegetable = Tomato
    Vegetable Value = Rs.2,100
    Bag Quantity = 1
    Rent = Rs.180

Summary:

    Vegetable Subtotal = Rs.4,600

    Total Bags = 2

    Total Packaging Rent = Rs.180

    Grand Total = Rs.4,780

### Requirements

- Use the authoritative Phase 43D calculation contract.
- Preserve required numeric precision.
- Apply approved final-bill rounding.
- Update totals after accepted line changes.
- Update totals after line removal.
- Identify stale or invalid calculations.
- Do not calculate financial balances independently
  in the renderer.

A draft total is a proposed transaction amount.

It is not an existing buyer receivable.

---

## 35. Financial Calculation Compatibility

Reuse the Phase 43D calculation foundation.

### 35.1 Weight

    Net Billing Weight =
        Gross Weight - Approved Package Weight Deduction

### 35.2 Vegetable Value

    Vegetable Value =
        Net Billing Weight × Price per kg

### 35.3 Packaging Rent

    Total Packaging Rent =
        Package Quantity × Rent per Package

### 35.4 Buyer Line Total

    Buyer Line Total =
        Vegetable Value + Total Packaging Rent

### 35.5 Buyer Draft Grand Total

    Grand Total =
        Approved final rounding of the sum of all line values
        and applicable packaging rent.

Do not round every line independently to whole rupees.

Example:

    Line 01 = Rs.100.40
    Line 02 = Rs.100.40

    Unrounded Total = Rs.200.80

    Final Bill Preview = Rs.201

### 35.6 Commission

Reuse the existing configurable commission engine
when calculating any authorized preview.

Do not create a commission ledger entry.

Do not create a farmer entitlement.

Do not apply packaging weight deductions twice.

### 35.7 Unresolved Calculation Policies

If a Phase 43D calculation policy remains blocked:

- Preserve the valid independent functionality.
- Display the affected calculation restriction.
- Do not fabricate financial results.
- Do not enable unsafe draft calculation paths.

---

## 36. Bill-to-Bill Footer Foundation

The approved Buyer Bill layout includes a future
Bill-to-Bill payment area.

Prepare the visual and component foundation
without implementing new financial posting.

### Authorized Read-Only Information

Where existing permissions and service contracts permit,
display:

- Previous buyer bill numbers.
- Existing outstanding amounts.
- Available existing credit information.
- Relevant bill dates.

Use authoritative existing balance queries.

### Disabled Future Actions

The following must not post transactions in Phase 43E:

- Select previous bills for payment allocation.
- Receive payment.
- Apply buyer credit.
- Refund excess payment.
- Confirm payment.
- Print a payment receipt.

If displayed, future controls must be clearly disabled
or marked unavailable until their implementation phase.

Do not simulate completed payments using UI-only state.

Do not include previous debt in the current draft grand total.

Full Bill-to-Bill functionality belongs to Phase 43H.

Return-credit creation and associated refund workflows
belong to the later return phases.

---

## 37. Buyer Bill Action Buttons

Implement the right-side action area
according to the approved design.

| Action | Phase 43E Behaviour |
|---|---|
| Delete | Remove selected draft line |
| Discard Draft | Explicitly discard complete unposted draft |
| Back | Safely save and close |
| Save Draft | Persist the current valid draft |
| F10 | Save and close active Buyer Bill draft |
| Finish | Unavailable until Phase 43F |
| Finish + Print | Unavailable until Phase 43F |
| Payment actions | Unavailable until Phase 43H |

Use existing design system controls.

### Important

Do not allow Finish or Print Bill
to create financial transactions in this phase.

Do not reuse an existing finalization button
inside the new popup without applying the phase boundary.

Do not print an unposted draft as an official financial bill.

Existing authorized legacy workflows remain unchanged.

---

## 38. F10 Open and Close Behaviour

Implement the confirmed F10 toggle behaviour.

### 38.1 Open from Dashboard

When no primary popup is active:

    F10 → Open Buyer Bill workspace.

Focus the Buyer field.

### 38.2 Close Active Buyer Bill

When the Buyer Bill popup is active:

    F10 → Validate draft → Save durably → Close popup.

Expected:

- Accepted draft lines are saved to the local host.
- Current valid draft changes are preserved.
- Dashboard becomes active.
- Dashboard draft information refreshes.
- Another authorized Billing Staff terminal
  can reopen the saved draft.

### 38.3 Unsaved Current Line

If the operator has partially entered a line:

- Do not silently discard entered information.
- Do not automatically turn an incomplete line
  into an accepted draft line.
- Preserve the in-progress input using the existing
  supported draft or close-guard mechanism.
- If persistence is not supported, request explicit
  resolution before closing.

Use the approved existing draft lifecycle.

### 38.4 Failed Save

If the save fails:

- Keep the Buyer Bill popup open.
- Preserve all entered values.
- Display the actual reason.
- Allow safe correction or retry.
- Do not show a false success message.

### 38.5 Other Popup Active

When another primary popup is active:

- F10 must not open a second primary popup.
- Existing popup scope rules remain effective.

---

## 39. Draft Persistence

Use the existing authoritative local stall service
for durable draft storage.

The renderer must not be the only place
where accepted draft data exists.

### Requirements

Saved drafts must preserve:

- Stable draft ID.
- Stall scope.
- Buyer identity.
- Working date.
- All accepted draft lines.
- Farmer references.
- Vegetable and package references.
- Required calculation inputs.
- Applicable calculation version information.
- Existing creator and update audit information.
- Current draft version or concurrency reference.

### Persistence Scenarios

Verify reopening after:

- Closing the Buyer Bill popup.
- Returning to the Main Dashboard.
- Restarting Desktop.
- Restarting the local stall service.
- Signing in again.
- Opening from another authorized LAN terminal.

Do not create duplicate drafts during save retries.

Do not persist unsupported financial identities.

---

## 40. Dashboard Draft Integration

Integrate saved drafts with the Phase 43B Dashboard.

### 40.1 Buyer Unpaid/Draft Card

Display saved buyer drafts in the appropriate card.

Required information:

- Buyer short code.
- Draft reference.
- Draft status.
- Relevant date or time.
- Authorized draft preview information, where appropriate.

Drafts must remain distinguishable
from finalized unpaid buyer bills.

### 40.2 Multiple Drafts

Example:

    KA — Draft — 09:20

    KA — Draft — 09:35

Both entries must remain independently selectable.

Do not merge drafts merely because
they belong to the same buyer.

### 40.3 Reopen Draft

When a draft is selected:

- Pass the exact stable draft ID.
- Open Layout B.
- Load the current authoritative version.
- Restore the draft fields and lines.

Do not create another draft when reopening.

### 40.4 Dashboard Refresh

Refresh relevant data after:

- Successful draft creation.
- Successful draft update.
- Draft line removal.
- Whole-draft discard.
- F10 save and close.

Preserve Dashboard filters and scroll positions
where practical.

Restore focus using the Phase 43B popup contract.

Draft changes must not alter posted financial totals.

---

## 41. Multi-Terminal Draft Handoff

The approved design requires another authorized
Billing Staff member in the same stall to continue
a saved draft.

### Example

    Terminal A:

    Create Buyer KA draft.
    Add two vegetable lines.
    Press F10.
    Draft saves and closes.

    Terminal B:

    Search Buyer KA.
    Select the exact draft.
    Continue editing.
    Save the updated draft.

### Requirements

- Use the authoritative host database.
- Preserve the same draft ID.
- Preserve all saved lines.
- Verify the current staff authorization.
- Preserve audit information for each operator.
- Prevent unauthorized cross-stall access.
- Prevent duplicate draft creation.

Do not restrict draft continuation to the original creator
unless the existing approved access policy requires it.

Do not bypass existing permissions to support handoff.

---

## 42. Concurrent Draft Editing

Prevent unsafe overwriting when two terminals
open the same draft.

### Example

    Terminal A opens draft version 1.

    Terminal B opens draft version 1.

    Terminal A saves changes.

    Draft becomes version 2.

    Terminal B attempts to save version 1.

Expected:

- Detect stale draft state.
- Reject or safely resolve the conflicting update
  using the existing approved concurrency mechanism.
- Preserve Terminal B's unsaved input.
- Retrieve the latest authoritative draft.
- Allow the operator to review the differences.
- Require a fresh authorized save.

Do not silently overwrite newer saved lines.

Do not automatically merge conflicting financial inputs.

### Additional Conflict Cases

Handle:

- Editing a line removed by another terminal.
- Updating a discarded draft.
- Saving a draft finalized through an existing authorized path.
- Selecting a party that has since become inactive.
- Using a stale packaging configuration.
- Repeating a save after an uncertain response.

Use existing transaction and versioning conventions.

---

## 43. Offline and LAN Behaviour

Preserve the existing offline-first architecture.

### 43.1 Internet Unavailable

When the authoritative local host remains available
and existing authorization permits:

- Buyer selection remains available.
- Farmer selection remains available.
- Local catalog queries remain available.
- Approved calculation previews remain available.
- Draft creation and editing remain available.
- Draft saving remains available.
- Cloud status remains separate.

Do not require internet access for an operation
already supported locally.

Preserve existing online approval requirements
for party registration or configuration changes.

### 43.2 LAN Host Unavailable

When the terminal loses access to the host:

- Display the connection failure.
- Preserve current input safely.
- Disable durable draft mutations.
- Do not show an unsaved draft as saved.
- Do not invent an independent terminal-side ledger.
- Do not create conflicting standalone draft records.

### 43.3 Unknown Save Outcome

When a save request times out:

- Preserve the operation identity.
- Check the result using the existing service mechanism.
- Retry safely when supported.
- Prevent duplicate drafts or lines.
- Keep new submissions blocked when the prior outcome
  cannot be safely resolved.

### 43.4 Host Reconnection

After reconnection:

- Revalidate the authenticated session.
- Refresh service readiness.
- Refresh the current draft version.
- Resolve any pending operation outcome.
- Resume only when the authoritative state is known.

---

## 44. Recovery and Maintenance Restrictions

Preserve existing recovery and maintenance rules.

Respect service restrictions, including:

    recovery_maintenance

Use actual service-provided restriction values.

If the current readiness state prohibits draft mutations:

- Disable affected Save and Add Line actions.
- Preserve entered data safely.
- Display the reason.
- Direct the operator to the existing authorized
  owner or recovery workflow.

Do not bypass service restrictions.

Do not modify document-number recovery logic.

Do not treat internet connectivity as the only
indicator of local billing readiness.

---

## 45. Database and Migration Safety

Prefer the existing draft storage architecture.

Inspect existing migrations introduced during
Phases 43C and 43D before adding new changes.

### Potential Compatibility Requirements

- Temporary identity draft references.
- Gross and net weight representation.
- Vegetable-specific package rule references.
- Packaging rent representation.
- Draft calculation version.
- Draft concurrency version.
- Stable line identifiers.
- Required audit information.

These are possible requirements,
not mandatory new tables or columns.

### Migration Requirements

- Use the next available migration version.
- Preserve all existing buyer drafts.
- Preserve existing draft IDs.
- Preserve existing line IDs.
- Preserve historical finalized bills.
- Preserve buyer and farmer identities.
- Preserve existing financial relationships.
- Preserve document counters.
- Preserve pending outbox events.
- Preserve existing backups and recovery compatibility.

Do not reset the database.

Do not introduce destructive migrations.

Do not modify historical financial records
to support the new draft layout.

---

## 46. Local Service Contracts

Reuse the existing buyer draft service.

Conceptual operation responsibilities:

| Operation | Purpose |
|---|---|
| Create draft | Establish a valid buyer draft |
| Read draft | Retrieve exact draft and current version |
| Update draft | Update authorized draft details |
| Add line | Add a validated draft line |
| Update line | Modify the selected existing line |
| Remove line | Remove the selected draft line |
| Discard draft | Explicitly discard an unposted draft |
| List drafts | Retrieve authorized active drafts |
| Preview calculation | Return authoritative calculated values |
| Read purchase history | Retrieve authorized historical records |

Use actual repository contract names.

Do not introduce new financial write endpoints.

### Service Validation

Every durable draft mutation must validate:

- Authenticated staff session.
- Device authorization.
- Stall scope.
- Required capability.
- Applicable service readiness.
- Draft status.
- Draft version.
- Buyer identity.
- Farmer identity.
- Catalog references.
- Calculation input validity.
- Applicable packaging rule.
- Existing operation identity.

Use appropriate database transactions.

Preserve compatibility with existing Phase 22 and Phase 23 callers.

---

## 47. Synchronization Compatibility

Inspect the existing synchronization policy for drafts.

Determine whether drafts are:

- Local-host records only.
- Included in existing synchronization contracts.
- Included in another approved recovery mechanism.

Preserve the established policy.

Do not introduce cloud synchronization of draft records
merely because the new popup requires LAN handoff.

LAN handoff uses the authoritative local host.

### Requirements

- Preserve existing draft event behaviour.
- Preserve existing identity synchronization.
- Preserve existing catalog synchronization.
- Preserve pending outbox events.
- Preserve tenant isolation.
- Preserve compatible cloud ingestion.

Authorized party registration performed during draft entry
may produce its existing legitimate identity events.

Draft activity must not produce:

- Posted sale events.
- Farmer entitlement events.
- Payment events.
- Financial return events.
- Refund events.
- Finalized financial document events.

Do not send unsupported event types to production.

---

## 48. Backup and Recovery Compatibility

Verify that saved drafts remain protected
by the existing backup and recovery architecture.

Requirements:

- Saved drafts are included according to existing backup policy.
- Draft identities remain stable after restoration.
- Draft line references remain valid.
- Temporary party references remain valid where supported.
- Packaging calculation references remain valid.
- Existing financial records remain protected.
- Pending events remain compatible.
- Document counters remain unchanged by draft recovery.

Use isolated development backups.

Do not perform destructive restore testing
against production data.

---

## 49. Common UI States

Reuse the Phase 43B UI state components.

| State | Expected Behaviour |
|---|---|
| New Draft | Empty valid entry workspace |
| Loading Draft | Show progress and disable unsafe edits |
| Draft Ready | Display authoritative saved data |
| Unsaved Changes | Identify pending draft changes |
| Saving | Prevent duplicate submissions |
| Saved | Display confirmed save result |
| Unknown Party | Offer permitted registration flow |
| Duplicate Code | Display identity collision |
| Invalid Vegetable | Explain unavailable selection |
| Missing Package Rule | Explain calculation restriction |
| Invalid Weight | Preserve input and explain error |
| Invalid Price | Preserve input and explain error |
| Invalid Rent | Preserve input and explain error |
| Empty Draft | Display appropriate empty-line state |
| Stale Draft | Require review of latest version |
| Forbidden | Explain insufficient permission |
| Host Unavailable | Disable durable writes |
| Maintenance | Display service restriction |
| Unknown Outcome | Resolve previous operation safely |
| Discarded Draft | Prevent further editing |
| Finalized Elsewhere | Prevent further draft mutations |
| Save Failed | Keep popup open and preserve input |

Do not represent a failed request as a successful save.

Do not represent unavailable calculations as valid zero amounts.

---

## 50. Financial Safety Contracts

Phase 43E draft operations must not create or modify:

- Posted buyer sales.
- Buyer receivables.
- Farmer entitlements.
- Farmer payables.
- Commission ledger entries.
- Payments.
- Advances.
- Allocations.
- Buyer credits.
- Refunds.
- Financial return records.
- Returned-stock records.
- Finalized buyer bill numbers.
- Finalized farmer bill numbers.
- Official financial print documents.

Draft calculation previews must not change:

- Existing market price history.
- Existing financial reports.
- Existing opening balances.
- Existing outstanding balances.

Existing authorized master-data changes may still occur
through approved party registration operations.

Distinguish legitimate master-data events
from prohibited financial posting effects.

---

## 51. Cashier and Legacy Compatibility

Preserve all existing Cashier functionality.

Verify:

- Existing Cashier Dashboard.
- Existing Cashier navigation.
- Existing Cashier shortcuts.
- Existing POS entry behaviour.
- Existing draft creation.
- Existing draft editing.
- Existing authorized finalization.
- Existing financial calculations.
- Existing packaging behaviour.
- Existing permissions.
- Existing service request contracts.

Do not route Cashier users into the Billing Staff popup.

Do not silently change legacy draft interpretation.

If the new draft data requires a versioned contract,
preserve existing callers where safe.

Reject incompatible requests rather than losing
required package, identity or calculation information.

Disabling the Billing Staff workspace must not remove
or corrupt any saved drafts.

---

## 52. User Flow Mapping

| ID | Functionality | Layout | Maximum Stages |
|---|---|---|---:|
| U02 | Create new draft | B | 3 |
| U03 | Inline registration or temporary identity | B / P | 3 |
| U04 | Edit existing draft | B | 3 |
| U05 | Remove line or discard draft | B | 3 |
| U22 | Buyer return before finalization | B | 3 |

### U02 — Create Draft

    Dashboard → F10 → Enter lines and save.

### U03 — Inline Registration

    Dashboard → Buyer Bill with inline registration → Save draft.

### U04 — Edit Draft

    Dashboard draft selection → Edit line → Save.

### U05 — Remove or Discard

    Dashboard draft selection → Choose removal scope → Confirm.

### U22 — Draft Return

    Dashboard draft selection → Edit or remove quantity → Save.

All normal workflows must remain within
a maximum of three navigation stages.

Multiple keyboard inputs inside one popup
do not count as separate navigation stages.

Do not bypass required validation to satisfy
the three-stage requirement.

### Deferred User Flows

| ID | Functionality | Target Phase |
|---|---|---|
| U06 | Finalize Buyer Bill | 43F |
| U07–U10 | Buyer payments and Bill-to-Bill | 43H |
| U18–U21 | Finalized corrections and reprinting | 43I |
| U23–U24 | Posted Buyer Returns | 43J |

Do not mark deferred user flows complete.

---

## 53. Required Development Order

### Step 01 — Inspect Existing Draft Architecture

- Inspect Phase 22 and Phase 23 implementation.
- Verify previous-phase contracts.
- Review role permissions.
- Review existing draft persistence.
- Review temporary identity compatibility.
- Review calculation compatibility.
- Identify existing per-package weight requirements.

### Step 02 — Implement Buyer Bill Popup

- Reuse the Phase 43B popup shell.
- Implement Layout B.
- Connect F10.
- Implement draft reference and date.
- Implement line-entry fields.
- Implement draft lines table.
- Implement financial summary.

### Step 03 — Integrate Party Identity Selection

- Buyer selection.
- Farmer selection.
- Two-character suggestions.
- Inline registration.
- Temporary identity resolution.
- Collision protection.
- Focus restoration.

### Step 04 — Integrate Catalog and Calculations

- Vegetable selection.
- Packaging selection.
- Gross weight.
- Net billing weight preview.
- Price.
- Package quantity.
- Packaging rent.
- Authoritative draft totals.

### Step 05 — Implement Keyboard Entry

- Enter sequence.
- Arrow-key suggestions.
- Previous vegetable recall.
- Previous price recall.
- Next-line reset.
- Duplicate Enter protection.

### Step 06 — Implement Draft CRUD

- Create draft.
- Reopen draft.
- Add line.
- Edit line.
- Remove line.
- Explicit discard.
- Safe save and close.

### Step 07 — Integrate Dashboard and LAN

- Draft card integration.
- Stable draft selection.
- Dashboard refresh.
- F10 persistence.
- Multi-terminal handoff.
- Concurrent edit protection.

### Step 08 — Implement Historical Read Areas

- Buyer purchase history.
- Authorized outstanding-bill information.
- Read-only presentation.
- Disabled future financial actions.

### Step 09 — Verify Safety and Compatibility

- Offline behaviour.
- Host failure handling.
- Recovery restrictions.
- Existing Cashier compatibility.
- Financial no-posting invariants.
- Migration, sync and backup compatibility.

### Step 10 — Test and Validate

- Execute Phase 43E test cases.
- Execute affected existing regression tests.
- Record remaining blockers.
- Update the traceability matrix.
- Establish readiness for Phase 43F.

---

## 54. Phase 43E Test Cases

Use a dedicated development or QA stall.

Use synthetic test data.

Do not test against live production financial records.

### E01 — Create New Draft and Party Selection (U02, U03)

Steps:

1. Enable the Billing Staff workspace.
2. Sign in as an authorized Billing Staff user.
3. Press F10.
4. Select Buyer KA.
5. Select Farmer SU.
6. Select Carrot.
7. Select an approved package with zero deduction and rent.
8. Enter 25 kg.
9. Enter Rs.100/kg.
10. Enter package quantity.
11. Add the line.
12. Save the draft.

Expected Result:

- Buyer Bill popup opens correctly.
- Buyer field receives initial focus.
- Stable buyer and farmer identities are selected.
- The draft contains one accepted line.
- Vegetable value is Rs.2,500.
- Saved draft appears in the Dashboard.
- The same draft can be reopened.
- No financial ledger posting occurs.
- No final buyer bill number is consumed.

Also repeat with authorized inline registration
and supported temporary identities.

### E02 — Edit Existing Draft (U04)

Initial line:

    Weight = 25 kg
    Price = Rs.100/kg
    Vegetable Value = Rs.2,500

Steps:

1. Reopen the saved draft.
2. Select the existing line.
3. Change weight to 30 kg.
4. Change price to Rs.120/kg.
5. Save the updated line.
6. Close and reopen the draft.

Expected Result:

    Updated Vegetable Value = Rs.3,600

- Existing line ID remains unchanged.
- No duplicate line is added.
- Draft ID remains unchanged.
- Updated values persist.
- No financial posting occurs.

### E03 — Remove Line, Discard Draft and Draft Return (U05, U22)

Steps:

1. Create a draft containing three lines.
2. Remove the second line.
3. Verify the remaining two lines.
4. Edit the quantity of another line.
5. Verify updated totals.
6. Select whole-draft discard.
7. Cancel the discard.
8. Verify the complete remaining draft.
9. Confirm whole-draft discard.

Expected Result:

- Only the selected line is removed.
- Quantity adjustment changes only the draft.
- Cancelling discard preserves the draft.
- Confirmed discard removes the draft from active results.
- No financial return or refund is created.
- No financial ledger entry is created.

### E04 — Keyboard Entry and Recall

Steps:

1. Open a new Buyer Bill draft.
2. Enter buyer and farmer using the keyboard.
3. Select a vegetable.
4. Enter weight.
5. Enter price.
6. Enter package quantity.
7. Confirm rent.
8. Hold Enter briefly.
9. Verify the number of accepted lines.
10. Press + in the next Vegetable field.
11. Press + in the Price field.
12. Enter a new weight and quantity.
13. Add the second line.

Expected Result:

- Enter follows the approved field order.
- Held Enter adds only one line.
- Previous vegetable recall works.
- Previous price recall works.
- Buyer and date remain unchanged.
- Previous farmer code is selected for reuse.
- Exactly two deliberately entered lines exist.
- Historical rows remain read-only.

### E05 — F10 Save, LAN Handoff and Concurrent Editing

Steps:

1. Create a draft on Terminal A.
2. Add two vegetable lines.
3. Press F10.
4. Verify successful save and popup close.
5. Reopen the same draft on Terminal B
   using another authorized Billing Staff account.
6. Edit one line and save.
7. Open the same draft on both terminals.
8. Save a change on Terminal A.
9. Attempt a stale save on Terminal B.

Expected Result:

- The saved draft is shared through the local host.
- Both terminals resolve the same draft ID.
- Saved lines remain available.
- Authorized handoff works.
- Stale updates are detected.
- Newer changes are not silently overwritten.
- Unsaved conflicting input is preserved.
- No duplicate draft is created.

### E06 — Offline, Host Failure and Unknown Save Outcome

Steps:

1. Start an authorized host and terminal.
2. Disconnect internet while preserving LAN.
3. Create and save a supported draft.
4. Disconnect the terminal from the host.
5. Attempt to save another change.
6. Restore connectivity.
7. Resolve the pending operation safely.
8. Simulate a response timeout where supported.

Expected Result:

- Supported local draft work continues without internet.
- Host unavailability is clearly displayed.
- Failed saves do not show false success.
- Input remains preserved.
- Unknown outcomes are resolved before retry.
- No duplicate lines or drafts are created.

### E07 — Inline Permanent Party Registration

Steps:

1. Open a new draft.
2. Enter an unused buyer short code.
3. Open the inline registration panel.
4. Complete authorized registration using Enter.
5. Verify the resulting buyer status.
6. Continue entering the draft.
7. Repeat for an unknown farmer.

Expected Result:

- Inline registration opens correctly.
- Existing approval requirements remain effective.
- Valid registered identities are selected.
- Current draft fields remain preserved.
- Focus returns to the correct entry field.
- No unnecessary popup navigation occurs.

### E08 — Temporary Identity Integration

Execute only if temporary-party draft linkage
is safely supported.

Steps:

1. Enter temporary Buyer KA.
2. Verify the permanent registration panel is skipped.
3. Enter temporary Farmer SU.
4. Add an eligible draft line.
5. Save the draft.
6. Reopen the draft after restarting Desktop.
7. Resolve the same temporary code from another terminal.
8. Verify authorized previous history where available.

Expected Result:

- Stable temporary identity references are preserved.
- Temporary identities do not become fake permanent masters.
- The same code resolves the same identity.
- No orphan draft references exist.
- Previous authorized history remains accessible.
- No payment or finalized sale is created.

If the linkage is unsupported, verify safe restrictions
and record the test as BLOCKED.

### E09 — Temporary and Permanent Code Collision

Steps:

1. Prepare registered Buyer KA.
2. Attempt to use KA. for a different buyer.
3. Prepare a temporary farmer code.
4. Attempt a conflicting permanent registration.
5. Repeat on two authorized terminals.

Expected Result:

- Conflicting identity creation is rejected.
- Existing identities remain unchanged.
- Current draft remains preserved.
- No duplicate financial identity is introduced.

### E10 — Packaging Calculation Integration

Input:

    Vegetable = Tomato
    Package Type = Box
    Gross Weight = 25 kg
    Package Quantity = 1
    Deduction per Package = 4 kg
    Price per kg = Rs.100
    Rent per Package = Rs.180

Expected Result:

    Net Billing Weight = 21 kg
    Vegetable Value = Rs.2,100
    Packaging Rent = Rs.180
    Buyer Draft Total = Rs.2,280

Verify the values come from the authoritative
Phase 43D calculation contract.

No financial posting must occur.

### E11 — Multiple Packages and Blank Rent

Case A:

    Package Quantity = 2
    Rent per Package = Rs.50

Expected:

    Total Rent = Rs.100

Case B:

1. Select a package with configured rent.
2. Enter package quantity.
3. Press Enter to move to Rent.
4. Press Enter again without entering another rent.

Expected:

- Approved configured default rent is used.
- Exactly one line is added.
- Blank rent is not silently interpreted as zero.
- Missing required configuration produces a validation error.

### E12 — Final Draft Rounding

Prepare two line values:

    Rs.100.40
    Rs.100.40

Expected Result:

    Vegetable Subtotal = Rs.200.80

    Final Calculated Total = Rs.201

Verify:

- Fractional line values are preserved.
- Final rounding follows the approved policy.
- The UI does not independently round each line.
- No ledger entry is created.

### E13 — Multiple Drafts for Same Buyer

Steps:

1. Create and save a draft for Buyer KA.
2. Create another independent draft for Buyer KA.
3. Search for KA in the Dashboard.
4. Select the first draft.
5. Verify its exact lines.
6. Select the second draft.

Expected Result:

- Two separate drafts exist.
- Each has a stable independent ID.
- Dashboard rows remain distinguishable.
- The correct draft opens.
- Drafts are not merged accidentally.

### E14 — Historical Purchase Information

Steps:

1. Prepare authorized historical buyer purchase records.
2. Open a new draft for the same buyer.
3. Select the relevant date and price context.
4. Inspect the historical purchase area.
5. Add a new draft line.

Expected Result:

- Authorized matching historical records are displayed.
- Historical rows remain read-only.
- Historical rows are not added to the draft.
- Historical amounts do not affect current draft totals.
- Existing price history remains unchanged.

### E15 — Failed F10 Save

Steps:

1. Open a draft.
2. Enter valid draft lines.
3. Simulate an authorized save failure.
4. Press F10.
5. Observe popup behaviour.
6. Resolve the failure.
7. Retry safely.

Expected Result:

- The popup remains open after failure.
- Entered values remain preserved.
- Actual failure reason is displayed.
- Successful retry saves only one draft.
- Popup closes only after confirmed success.

### E16 — Existing Per-Bag Weight Compatibility

Prepare recorded package weights:

    32.00 kg
    28.50 kg
    19.25 kg

Expected:

    Gross Weight = 79.75 kg

Edit the second recorded package weight to 30 kg.

Expected:

    Gross Weight = 81.25 kg

Remove the third package.

Expected:

    Gross Weight = 62.00 kg

Verify:

- Existing individual weights remain preserved.
- Gross and net calculations follow approved rules.
- No fabricated equal-distribution weights are introduced.
- Existing legacy weight-entry workflows remain compatible.

### E17 — Authorization and Tenant Isolation

Steps:

1. Sign in without the required draft capability.
2. Attempt draft creation.
3. Attempt draft editing.
4. Attempt direct unauthorized service requests.
5. Attempt to access a draft from another stall.

Expected Result:

- Unauthorized operations are rejected.
- Cross-stall access is rejected.
- No new capability is granted.
- No unauthorized draft mutation occurs.

### E18 — No Financial Posting Regression

Steps:

1. Record the synthetic stall financial baseline.
2. Create multiple drafts.
3. Add and edit lines.
4. Remove lines.
5. Execute calculation previews.
6. Reopen drafts.
7. Discard a draft.
8. Compare financial records with the baseline.

Expected Result:

- No posted sale is created.
- No buyer receivable is created.
- No farmer entitlement is created.
- No commission posting is created.
- No payment is created.
- No refund is created.
- No final document number is consumed.
- No financial outbox event is created.
- Existing market price history remains unchanged.
- Existing financial report totals remain unchanged.

### E19 — Cashier and Feature Flag Regression

Steps:

1. Enable the Billing Staff workspace.
2. Verify the new Buyer Bill popup.
3. Sign in as Cashier.
4. Verify existing Cashier navigation and shortcuts.
5. Execute an existing authorized legacy draft workflow.
6. Disable the Billing Staff feature flag.
7. Verify existing screens remain available.

Expected Result:

- Cashier does not enter the new workspace.
- Existing Cashier shortcuts remain unchanged.
- Existing legacy draft functionality works.
- Saved drafts remain protected.
- Feature flag OFF preserves existing application behaviour.

### E20 — Backup and Restore

Steps:

1. Prepare several saved drafts.
2. Include supported temporary identities.
3. Create and verify an isolated development backup.
4. Restore the backup into a disposable environment.
5. Reopen the saved drafts.
6. Compare identities, lines and calculations.

Expected Result:

- Drafts retain their stable IDs.
- Draft lines remain intact.
- Required identity references remain valid.
- Calculation data remains compatible.
- Existing financial records remain unchanged.

### E21 — Recovery Restrictions

Steps:

1. Open the Buyer Bill workspace.
2. Apply an existing isolated recovery or maintenance restriction.
3. Attempt a durable draft mutation.
4. Inspect the UI.
5. Remove the test restriction using the authorized workflow.

Expected Result:

- Existing service restrictions remain effective.
- Affected writes are rejected.
- Input remains safely preserved.
- The actual restriction reason is displayed.
- No unsafe operation bypasses recovery controls.

### E22 — Performance and Keyboard Responsiveness

Steps:

1. Use the established Phase 43 test dataset.
2. Open a Buyer Bill draft.
3. Search buyers and farmers.
4. Search vegetables.
5. Enter multiple lines using the keyboard.
6. Repeatedly use vegetable and price recall.
7. Save and reopen a large supported draft.
8. Test concurrent terminal activity.
9. Record measured performance.

Expected Result:

- Keyboard entry remains responsive.
- Search requests remain bounded.
- Draft rendering remains usable.
- Outdated suggestions do not replace newer results.
- No duplicate event listeners are introduced.
- No excessive request traffic occurs.
- Relevant measurements meet existing acceptance thresholds.

---

## 55. Required Regression Testing

Discover the actual repository test commands.

Execute applicable checks:

- Lint.
- Type checking.
- Unit tests.
- Integration tests.
- Desktop build.
- Local service build.
- Shared contract tests.
- Buyer draft service tests.
- Keyboard-first POS tests.
- Party identity tests.
- Vegetable catalog tests.
- Packaging calculation tests.
- Commission calculation tests.
- Rounding tests.
- Database migration tests.
- Authorization tests.
- Tenant isolation tests.
- Draft concurrency tests.
- Idempotency tests.
- Existing Cashier workflow tests.
- Offline and LAN tests.
- Synchronization compatibility tests.
- Backup and recovery tests.
- Applicable Phase 41–43 performance tests.

Do not modify existing test expectations
merely to make failing tests pass.

Record existing and newly introduced failures separately.

---

## 56. Manual QA Checklist

### Buyer Bill Popup

- [ ] F10 opens the Buyer Bill popup.
- [ ] Dashboard remains visible behind the popup.
- [ ] Buyer field receives initial focus.
- [ ] Draft reference is read-only.
- [ ] Working date is correct.
- [ ] Only one primary popup is active.

### Identity Selection

- [ ] Buyer suggestions appear after two characters.
- [ ] Farmer suggestions appear after two characters.
- [ ] Arrow-key selection works.
- [ ] Enter confirms the selected identity.
- [ ] Authorized inline registration works.
- [ ] Esc follows the approved temporary identity flow.
- [ ] Explicit dot codes work where supported.
- [ ] Duplicate identities are prevented.
- [ ] Temporary identities remain correctly linked.

### Vegetable Entry

- [ ] Vegetable code search works.
- [ ] Full vegetable name is displayed.
- [ ] Packaging selection works.
- [ ] Gross weight input works.
- [ ] Net billing weight preview is correct.
- [ ] Price input works.
- [ ] Package quantity input works.
- [ ] Packaging rent preview is correct.
- [ ] Configured blank-rent behaviour is correct.
- [ ] Invalid inputs are rejected.

### Keyboard Workflow

- [ ] Enter follows the approved field order.
- [ ] Two deliberate Enter presses add one valid line.
- [ ] Holding Enter does not duplicate a line.
- [ ] Previous farmer code is selected for the next line.
- [ ] + recalls the previous vegetable.
- [ ] + accepts the displayed previous price.
- [ ] Buyer and date remain unchanged between lines.
- [ ] Existing Cashier shortcuts remain unchanged.

### Draft Management

- [ ] New draft creation works.
- [ ] Draft saving works.
- [ ] Draft reopening works.
- [ ] Draft line editing works.
- [ ] Selected line removal works.
- [ ] Whole-draft discard works.
- [ ] Cancelling discard preserves the draft.
- [ ] Multiple drafts for one buyer remain separate.
- [ ] F10 saves and closes.
- [ ] Failed F10 save preserves input.
- [ ] Saved drafts survive restart.

### Financial Preview

- [ ] Vegetable subtotal is correct.
- [ ] Total package quantity is correct.
- [ ] Packaging rent is correct.
- [ ] Grand total is correct.
- [ ] Approved rounding is correct.
- [ ] Existing per-bag weight data is preserved.
- [ ] Historical purchases remain read-only.
- [ ] Previous debt is not added to draft totals.

### LAN and Offline

- [ ] Drafts can be continued from authorized LAN terminals.
- [ ] Concurrent draft edits are handled safely.
- [ ] Internet outage does not block supported local work.
- [ ] Host failure blocks unsafe durable mutations.
- [ ] Unknown save outcomes are resolved safely.
- [ ] Recovery restrictions remain effective.

### Financial Safety

- [ ] No new sale is posted.
- [ ] No farmer entitlement is posted.
- [ ] No payment is posted.
- [ ] No commission ledger entry is created.
- [ ] No refund is created.
- [ ] No posted return is created.
- [ ] No final bill number is consumed.
- [ ] Existing financial reports remain unchanged.
- [ ] Existing price history remains unchanged.
- [ ] Feature flag remains OFF by default.

---

## 57. Business Decision Register

Review and update the existing Phase 43A decision register.

Do not create competing decision IDs.

Verify the following unresolved implementation details.

### Draft Lifecycle

- When a new durable draft is created.
- Whether valid line additions are saved immediately.
- How incomplete current-line input is preserved.
- Empty draft behaviour.
- Existing draft discard lifecycle.

### Keyboard Recall

- Previous vegetable scope.
- Previous price source and precedence.
- Behaviour after draft reopening.
- Behaviour after date or buyer changes.

### Packaging Entry

- Default package selection.
- Per-bag weight compatibility.
- Aggregate weight entry.
- Blank rent handling.
- Authorized manual rent overrides.

### Draft Configuration Changes

- Behaviour when package rules change.
- Behaviour when commission configuration changes.
- Existing saved preview validity.
- Required revalidation before Phase 43F finalization.

### Temporary Identities

- Safe draft reference support.
- Cross-day identity reuse.
- Existing historical lookup.
- Remaining ledger integration dependencies.

### Historical Purchase Queries

- Exact buyer/date/price filtering behaviour.
- Applicable price-recall source.
- Authorized historical information.

Do not silently invent business or accounting policies.

Record the affected functionality and phase dependency.

Keep unsafe functionality unavailable
until the relevant decision is resolved.

---

## 58. QA Evidence Requirements

For every executed test, record:

- Test case ID.
- Related user flow ID.
- Git commit SHA.
- Environment.
- Local database migration version.
- Cloud schema version, where relevant.
- Test stall.
- Staff identity and role.
- Terminal identifier.
- Draft ID.
- Draft line IDs.
- Buyer identity ID.
- Farmer identity IDs.
- Vegetable and package IDs.
- Applicable calculation rule reference.
- Draft version.
- Operation ID, where applicable.
- Expected result.
- Actual result.
- Screenshot or log reference.
- PASS / FAIL / BLOCKED / NOT RUN.
- Relevant issue or blocker.
- Retest result.

Do not record unexecuted tests as PASS.

Distinguish:

- Automated component tests.
- Local service integration tests.
- Live Desktop tests.
- Live LAN tests.
- Offline tests.
- Backup and recovery tests.
- Financial regression tests.

Do not describe draft-only verification
as successful financial posting verification.

---

## 59. Required Deliverables

Follow the existing repository documentation conventions.

Create or update documents equivalent to:

1. phase-43e-implementation-summary.md
2. phase-43e-buyer-draft-workflow.md
3. phase-43e-keyboard-entry-contracts.md
4. phase-43e-draft-persistence-and-concurrency.md
5. phase-43e-identity-and-catalog-integration.md
6. phase-43e-test-results.md
7. phase-43e-acceptance-checklist.md

Update the existing Phase 43A traceability matrix.

Record:

- U02 implementation status.
- U03 integration status.
- U04 implementation status.
- U05 implementation status.
- U22 implementation status.
- Existing draft services reused.
- Keyboard behaviour.
- Temporary identity compatibility.
- Packaging calculation compatibility.
- Database migration changes.
- Existing Cashier compatibility.
- Test results.
- Remaining blockers.
- Dependencies for Phase 43F.

Use existing trackers and ADRs
instead of creating unnecessary duplicate documents.

---

## 60. Acceptance Criteria

Phase 43E is complete only when:

- [ ] Relevant previous-phase dependencies are verified.
- [ ] Existing draft services are reused where appropriate.
- [ ] Buyer Bill popup follows Layout B.
- [ ] Dashboard remains visible behind the popup.
- [ ] F10 opens the new Buyer Bill workspace.
- [ ] F10 safely saves and closes the draft.
- [ ] Buyer short-code selection works.
- [ ] Farmer short-code selection works.
- [ ] Two-character suggestions work.
- [ ] Authorized inline registration works.
- [ ] Temporary identity draft integration is verified
      for all enabled functionality.
- [ ] Duplicate short codes are prevented.
- [ ] Vegetable selection works.
- [ ] Packaging selection works.
- [ ] Gross weight entry works.
- [ ] Net weight preview is correct.
- [ ] Existing per-package weight information is preserved.
- [ ] Price input works.
- [ ] Package quantity input works.
- [ ] Packaging rent calculation is correct.
- [ ] Approved rounding is correct.
- [ ] Enter navigation follows the approved sequence.
- [ ] Previous vegetable recall works.
- [ ] Previous price recall works.
- [ ] Held Enter cannot duplicate a line.
- [ ] Buyer and date persist between lines.
- [ ] Draft lines can be added.
- [ ] Draft lines can be edited.
- [ ] Selected draft lines can be removed.
- [ ] Whole-draft discard is explicit and safe.
- [ ] Buyer draft return works as a draft adjustment.
- [ ] Historical purchase information remains read-only.
- [ ] Draft totals use authoritative calculations.
- [ ] Saved drafts appear on the Dashboard.
- [ ] Multiple drafts for one buyer remain distinguishable.
- [ ] Saved drafts survive application restart.
- [ ] Saved drafts survive host-service restart.
- [ ] Authorized LAN draft handoff works.
- [ ] Concurrent draft overwrites are prevented.
- [ ] Failed saves preserve entered information.
- [ ] Unknown save outcomes are handled safely.
- [ ] Offline behaviour remains correct.
- [ ] Existing recovery restrictions remain effective.
- [ ] U02–U05 and U22 are verified within authorized scope.
- [ ] No posted sale is created by the new draft workflow.
- [ ] No farmer entitlement is created by draft activity.
- [ ] No financial payment is posted.
- [ ] No final document number is consumed.
- [ ] Existing financial records remain unchanged.
- [ ] Existing market price history remains unchanged.
- [ ] Existing Cashier workflows remain operational.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Existing permissions remain unchanged.
- [ ] Required migrations are non-destructive.
- [ ] Applicable regression tests pass.
- [ ] Required QA evidence is recorded.
- [ ] Feature flag remains disabled by default.
- [ ] Draft contracts are ready for Phase 43F.

If an unresolved identity or calculation dependency
prevents safe integration, keep the affected path disabled.

Record independent completed functionality separately.

Do not declare blocked functionality fully accepted.

---

## 61. Completion Report

After implementing Phase 43E, provide the following report.

### Phase Status

- Implementation: COMPLETE / INCOMPLETE
- Acceptance: PASS / FAIL / BLOCKED
- Manual QA: PASS / FAIL / NOT RUN
- Temporary Draft Integration: READY / BLOCKED
- Phase 43F Readiness: READY / BLOCKED

### Implementation Summary

Describe:

- Buyer Bill popup.
- Buyer and farmer selection.
- Inline registration.
- Temporary identity integration.
- Vegetable selection.
- Packaging selection.
- Weight entry.
- Price entry.
- Package quantity.
- Packaging rent.
- Calculation previews.
- Keyboard navigation.
- Previous vegetable recall.
- Previous price recall.
- Draft CRUD.
- F10 save and close.
- Historical purchase information.
- Dashboard integration.
- LAN draft handoff.

### Files Changed

List:

- Files created.
- Files updated.
- Existing components reused.
- Existing services reused.
- Existing calculation utilities reused.
- Database migrations.
- API contract changes.
- Synchronization changes.

### Financial Safety Verification

Confirm whether:

- Draft activity creates any posted sale.
- Draft activity creates any farmer entitlement.
- Draft activity consumes final bill numbers.
- Draft activity changes outstanding balances.
- Draft activity changes financial reports.
- Draft activity changes market price history.

Provide actual test evidence.

### Security and Compatibility

Confirm:

- Billing Staff role isolation.
- Existing permission preservation.
- Existing Cashier workflow compatibility.
- Existing Cashier shortcut compatibility.
- Tenant isolation.
- Temporary identity safety.
- Draft concurrency protection.
- Recovery restrictions.

### Testing Results

Provide:

- Automated tests executed.
- Manual tests executed.
- Passed tests.
- Failed tests.
- Blocked tests.
- Unexecuted tests.
- LAN handoff results.
- Concurrency results.
- Offline results.
- Backup and recovery results.
- Performance measurements.
- Regression test results.

### Remaining Limitations

Identify:

- Unsupported temporary identity paths.
- Unresolved calculation dependencies.
- Pending live QA.
- Existing permission restrictions.
- Remaining draft compatibility issues.
- Deferred finalization functionality.
- Deferred payment and Bill-to-Bill functionality.

### Manual Tasks

Provide simple, beginner-friendly developer testing instructions.

At minimum:

1. Start the existing local stall service.
2. Apply any required migration using existing commands.
3. Enable the Billing Staff workspace:

       $env:POLIVO_BILLING_STAFF_WORKSPACE = "1"

4. Start or restart Desktop using the existing command.
5. Sign in using the intended local Billing Staff account.
6. Press F10.
7. Select a registered buyer.
8. Select a registered farmer.
9. Select an active vegetable.
10. Enter weight, price and package information using Enter.
11. Add two draft lines.
12. Test previous vegetable recall using +.
13. Test previous price recall using +.
14. Press F10 to save and close.
15. Reopen the saved draft.
16. Edit a selected line.
17. Remove a selected line.
18. Verify saved values.
19. Verify no financial posting occurred.
20. Test another authorized LAN terminal where available.
21. Return the feature flag to its default OFF state.

Only request external Supabase, Clerk or other configuration
when genuinely required by the implementation.

Separate essential developer checks from full live acceptance QA.

### Readiness for Phase 43F

State whether Phase 43F can safely begin.

Verify readiness of:

- Stable draft identity.
- Buyer and farmer references.
- Temporary identity dependencies.
- Draft calculation contracts.
- Packaging rule references.
- Draft concurrency protection.
- Draft version handling.
- Existing finalization service compatibility.
- Financial no-posting guarantees.

Identify any unresolved dependency that must be completed
before enabling the new financial finalization workflow.

---

## 62. Final Instructions

Implement Phase 43E only.

Do not automatically start Phase 43F.

Do not redesign Cashier functionalities.

Do not modify existing Cashier keyboard shortcuts.

Do not grant additional staff capabilities.

Do not create duplicate buyer draft services.

Do not create duplicate financial calculation engines.

Do not bypass temporary identity restrictions.

Do not invent individual package weights.

Do not silently overwrite concurrent draft updates.

Do not discard operator input on failed saves.

Do not automatically interpret blank rent as zero.

Do not change existing financial calculation policies.

Do not modify historical finalized records.

Do not create posted sales.

Do not create farmer entitlements.

Do not consume final document numbers.

Do not post payments.

Do not implement Bill-to-Bill allocations.

Do not create official financial print documents.

Do not introduce destructive database migrations.

Keep the existing system operational.

Keep the Billing Staff workspace disabled by default.

Reuse existing architecture, services and components.

Resolve regressions before declaring completion.

After the applicable acceptance criteria have passed,
create a Phase 43E checkpoint using the project's
existing version-control conventions.

Next Phase:

43F — Buyer Finalization and Posted Bill View
