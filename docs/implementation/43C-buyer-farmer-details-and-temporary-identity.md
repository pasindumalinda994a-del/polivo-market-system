
# Phase 43C — Buyer/Farmer Details and Temporary Identity

## 1. Project Context

Project: Polivo Market System

The original Phases 01–43 established the existing working system.

Phase 43A established the baseline, implementation scope,
role boundaries and safety contracts.

Phase 43B introduced the Billing Staff Dashboard, popup shell,
keyboard navigation and role-specific workspace.

Phase 43C updates Buyer and Farmer management functionalities
and introduces a reusable temporary identity mechanism
for future Billing Staff billing workflows.

The objective is to allow Billing Staff to quickly identify,
register, search, update and deactivate buyers and farmers
without interrupting the billing process.

All existing financial records, historical documents,
permissions and Cashier functionalities must remain protected.

---

## 2. Required Reference Documents

Before implementation, review:

1. Polivo-Billing-Staff-Roadmap-43A-43M-20261130.md
2. Polivo-Billing-Staff-Design-Review-SI(3).html
3. Original five Billing Staff user scenarios.
4. Test Cases Document (User Scenarios), if available.
5. Phase 43A baseline inspection and safety contracts.
6. Phase 43A role and capability matrix.
7. Phase 43A business rule decision register.
8. Phase 43B implementation and acceptance reports.
9. 17-farmer-management.md
10. 18-buyer-trader-management.md
11. Existing project Cursor Rules and ADRs.

Relevant Grey Box Layouts:

- P — Buyer and Farmer Details.
- B — Buyer Bill identity selection.
- F — Farmer Bill identity selection.
- D — Main Dashboard party references.

Relevant design requirements:

- Registered buyer and farmer short codes.
- Suggestions after two characters.
- Inline registration using Enter.
- Temporary identity selection using Esc.
- Temporary short codes ending with a dot (.).
- Duplicate short-code prevention.
- Historical bill and balance preservation.
- Maximum three-stage user flows.

---

## 3. Dependencies

### Required Previous Phase

Phase 43B — Dashboard, Popup Shell, Keyboard and Role Boundary.

Verify that the relevant Phase 43B acceptance criteria have passed.

### Existing Phase Foundations

| Phase | Existing Foundation |
|---|---|
| 05 | Shared contracts and validation |
| 09 | Local SQLite schema and migrations |
| 10 | Local data access and transactions |
| 11 | Supabase schema and tenant isolation |
| 15 | Local staff authentication and offline access |
| 16 | Desktop service connection and LAN terminals |
| 17 | Farmer management |
| 18 | Buyer and trader management |
| 21 | Financial ledgers and opening balances |
| 22 | Buyer billing service |
| 24 | Farmer entitlements and bill generation |
| 28 | Statements and outstanding balances |
| 31–35 | Cloud synchronization and reconciliation |
| 38–40 | Backup, recovery and monitoring |
| 41–43 | Security, financial testing and performance |

Reuse the existing implementation wherever possible.

Do not rebuild existing buyer and farmer services unnecessarily.

---

## 4. Phase Objectives

- Implement the Buyer Details popup.
- Implement the Farmer Details popup.
- Reuse existing authorized CRUD operations.
- Implement fast short-code and name search.
- Implement reusable party autocomplete components.
- Implement inline permanent party registration.
- Implement temporary buyer and farmer identities.
- Prevent duplicate short codes.
- Preserve historical names and bill references.
- Maintain stable financial identity references.
- Support offline and multi-terminal operation.
- Preserve cloud synchronization compatibility.
- Prepare identity components for Phase 43E and Phase 43G.

---

## 5. Strict Implementation Scope

### 5.1 In Scope

- Buyer create, read, update and deactivate.
- Farmer create, read, update and deactivate.
- Buyer and farmer search.
- Active and inactive party filtering.
- Buyer and farmer details popup.
- Keyboard-first party selection.
- Inline registration component.
- Temporary party identities.
- Short-code normalization.
- Short-code uniqueness.
- Historical identity preservation.
- Temporary-to-permanent identity policy.
- Party identity audit history.
- Identity-related synchronization.
- Database compatibility for temporary identities.
- Multi-terminal identity creation safety.
- Relevant Dashboard integration.
- Automated testing and regression testing.

### 5.2 Out of Scope

Do not implement or modify:

- Cashier UI or workflows.
- Existing Cashier keyboard shortcuts.
- Staff financial permission grants.
- New buyer bill creation workflow.
- Buyer bill finalization.
- Farmer bill generation.
- Financial calculation rules.
- Packaging calculations.
- Commission calculations.
- Payment posting.
- Payment allocations.
- Farmer advances.
- Cheque operations.
- Finalized bill corrections.
- Financial reversals.
- Returns and refunds.
- Resale and disposal.
- Daily expenses.
- New financial reports.
- Original Phase 44.

Implement reusable identity components for future billing popups.

Do not implement the complete Buyer Bill or Farmer Bill
workflows during this phase.

---

## 6. Inspect the Existing Implementation

Before writing code, inspect the actual repository.

Identify:

- Existing buyer database tables.
- Existing farmer database tables.
- Existing buyer and farmer service handlers.
- Existing CRUD request and response contracts.
- Existing party validation schemas.
- Existing short-code rules.
- Existing search functionality.
- Existing active and inactive status handling.
- Existing approval requirements.
- Existing buyer and farmer identifiers.
- Existing financial foreign-key relationships.
- Existing historical document snapshots.
- Existing synchronization event types.
- Existing capability requirements.
- Existing automated tests.

Determine whether the current implementation supports:

1. Permanent registered buyers and farmers.
2. Temporary or unregistered parties.
3. Reusable temporary short codes.
4. Historical party names.
5. Outstanding balances linked to temporary identities.
6. Cross-terminal party identification.
7. Cloud synchronization of temporary identities.

Classify each requirement as:

- REUSE
- ADAPT
- NEW
- CONFLICT
- BLOCKED

Use actual repository paths, contracts and capability names.

Do not assume that a feature exists simply because
it appears in a previous roadmap phase.

---

## 7. Billing Staff Role Boundary

Reuse the existing Billing Staff workspace feature flag:

    isBillingStaffWorkspaceEnabled()

The feature flag must remain disabled by default.

Preserve the role isolation established during Phase 43B.

### Requirements

- Only intended Billing Staff users can access the new workspace.
- Existing buyer and farmer management capabilities are respected.
- Existing approval requirements remain effective.
- Unauthorized users cannot create or update parties.
- Temporary identity creation requires an explicitly authorized
  service operation.
- Temporary identity must not become a way to bypass
  permanent registration restrictions.
- Cashier permissions remain unchanged.
- Other roles remain unchanged.

Do not grant new capabilities in this phase.

If temporary identity creation requires a capability that does
not currently exist, document the dependency on Phase 43A
Decision 01 and keep the affected write operation disabled
until appropriately approved and implemented.

Feature flags must not grant authorization.

Every durable identity mutation must be validated
by the authoritative local stall service.

---

## 8. Buyer and Farmer Details Popup

Implement Grey Box Layout P using the reusable popup shell
created during Phase 43B.

Use one shared popup architecture with two modes:

- Buyer Details.
- Farmer Details.

Reuse shared components where appropriate.

Preserve separate buyer and farmer domain rules.

### 8.1 Navigation

| Dashboard Control | Keyboard Shortcut | Popup Mode |
|---|---|---|
| Buyers | F6 | Buyer Details |
| Farmers | F7 | Farmer Details |

The Main Dashboard must remain mounted and visible
behind the active popup.

Do not navigate to a separate full-page management screen.

### 8.2 Grey Box Layout

    +----------------------------------------------------------+
    | BUYER DETAILS / FARMER DETAILS                     Close |
    +----------------------------------------------------------+
    | Search by Short Code / Name       Status: Active / All   |
    +----------------------------------------------------------+
    | Short Code | Name          | Status       | Action       |
    |------------|---------------|--------------|--------------|
    | KA         | Kamal         | Active       | Edit         |
    | NI         | Nimal         | Active       | Edit         |
    | SU         | Sunil         | Inactive     | View         |
    |                                                          |
    |                    Scrollable List                       |
    +----------------------------------------------------------+
    | Short Code: [          ]                                 |
    | Full Name:  [                             ]              |
    | Status:     [ Active ]                                   |
    | Related Documents: [ Statement ]                         |
    +----------------------------------------------------------+
    | Close          New Party         Deactivate       Save   |
    +----------------------------------------------------------+

This is the structural Grey Box reference.

Use the latest design document and existing Polivo
design system for the final implementation.

### 8.3 Layout Requirements

- Search field at the top.
- Active and inactive status filtering.
- Scrollable party list.
- Compact inline details editor.
- Clear selected-party state.
- Existing supported contact fields, where applicable.
- Permission-aware Save and Deactivate actions.
- Authorized statement link.
- Keyboard-accessible controls.
- Field-level validation.
- Clear success and error feedback.

Keep the list and editor within the same popup.

Do not introduce unnecessary nested popups.

---

## 9. Buyer Management — CRUD

Implement Buyer Details using existing buyer/trader services.

### 9.1 Create Buyer — U35

User flow:

    Dashboard → F6 → Enter Details and Save

Required fields:

- Short code.
- Buyer name.
- Other fields required by the existing domain contract.

Requirements:

- Validate the short code.
- Validate the buyer name.
- Check permanent and temporary code collisions.
- Preserve existing registration approval requirements.
- Save through the local service.
- Display the authoritative resulting status.
- Refresh the buyer list after a successful save.
- Return the stable buyer ID to the UI.

Do not automatically activate a buyer
if the existing approval process requires a pending status.

### 9.2 Read Buyer — U36

User flow:

    Dashboard → F6 → Search and Select Buyer

Display authorized information:

- Buyer short code.
- Buyer name.
- Current status.
- Existing supported contact information.
- Related documents, when authorized.

Do not expose restricted financial balances
through the party details popup.

### 9.3 Update Buyer — U37

User flow:

    Dashboard → F6 → Edit Details and Save

Requirements:

- Preserve the existing stable buyer ID.
- Validate updated information.
- Respect existing short-code change restrictions.
- Check collisions when an authorized code change is supported.
- Preserve existing historical documents.
- Refresh current party details and supported selectors.

Updated master information applies to future transactions.

Do not rewrite historical finalized bill snapshots.

Changing a buyer's master details is not the same as
correcting the buyer assigned to a finalized bill.

Finalized bill corrections belong to Phase 43I.

### 9.4 Deactivate Buyer — U38

User flow:

    Dashboard → F6 → Review Usage and Deactivate

Requirements:

- Use the existing supported deactivation operation.
- Display the current buyer status.
- Show existing usage or dependency information where supported.
- Require a clear confirmation.
- Record a reason using existing audit conventions.
- Remove the inactive buyer from ordinary new-sale suggestions
  according to the existing domain rules.
- Preserve historical bills, payments and balances.

Do not hard-delete referenced buyers.

An inactive buyer with an outstanding balance must remain
identifiable in authorized historical and settlement workflows.

Deactivation must not cancel or settle any financial obligation.

---

## 10. Farmer Management — CRUD

Implement Farmer Details using existing farmer services.

### 10.1 Create Farmer — U39

User flow:

    Dashboard → F7 → Enter Details and Save

Required fields:

- Short code.
- Farmer name.
- Other fields required by the existing domain contract.

Requirements:

- Validate required fields.
- Check permanent and temporary code collisions.
- Preserve existing registration approval requirements.
- Save through the authoritative local service.
- Refresh the farmer list.
- Return the stable farmer ID.

### 10.2 Read Farmer — U40

User flow:

    Dashboard → F7 → Search and Select Farmer

Display authorized information:

- Farmer short code.
- Farmer name.
- Current status.
- Existing supported contact information.
- Authorized related documents.

### 10.3 Update Farmer — U41

User flow:

    Dashboard → F7 → Edit Details and Save

Requirements:

- Preserve the stable farmer ID.
- Validate changes.
- Preserve existing historical sale lines.
- Preserve existing farmer entitlements.
- Preserve previous farmer bill documents.
- Preserve payments and advances.
- Refresh current master information.

Do not automatically reassign previous sale lines
to another farmer.

### 10.4 Deactivate Farmer — U42

User flow:

    Dashboard → F7 → Review Usage and Deactivate

Requirements:

- Use the existing deactivation operation.
- Display the current farmer status.
- Require confirmation.
- Record the reason using existing audit conventions.
- Exclude the farmer from ordinary new-sale selection
  according to existing domain rules.
- Preserve previous farmer bills.
- Preserve outstanding farmer obligations.
- Preserve advances and payments.
- Preserve authorized historical access.

Do not hard-delete referenced farmers.

Deactivation must not remove money owed to the farmer.

---

## 11. Party Search

Implement reusable buyer and farmer search functionality.

### 11.1 Supported Search

Search using:

- Short code.
- Full name.
- Other existing supported searchable fields.

Use existing normalization and search conventions.

Support Sinhala and English names according to
the current application capabilities.

### 11.2 Search Filters

Support:

- Active parties.
- Inactive parties.
- All authorized permanent parties.
- Other existing statuses, such as pending approval,
  when supported by the existing system.

Temporary identities must not appear as ordinary
registered buyers or farmers in the master management list.

Temporary identity lookup belongs to the dedicated
billing identity selector or authorized history lookup.

### 11.3 Search Behaviour

- Preserve the current search while editing.
- Refresh results after successful mutations.
- Ignore outdated search responses.
- Display loading states.
- Display an appropriate no-results message.
- Distinguish service failure from empty results.
- Support existing pagination or bounded results.
- Preserve usable keyboard navigation.

Do not load the entire party database unnecessarily.

---

## 12. Reusable Party Identity Selector

Create a reusable identity-selection component
for future Buyer Bill and Farmer Bill workflows.

The component must support:

- Buyer mode.
- Farmer mode.
- Existing registered parties.
- Existing reusable temporary identities.
- Inline permanent registration.
- Explicit temporary identity creation.
- Stable identity selection.

This component will be integrated into the full Buyer Bill
workflow during Phase 43E and Farmer Bill workflow
during Phase 43G, where relevant.

### 12.1 Conceptual Layout

    Buyer / Farmer Short Code

    [ KA                         ]

    Suggestions:

    > KA  — Kamal        Registered
      KAN — Kantha       Registered
      KA. — Temporary    History available

Actual results must respect the uniqueness rules.

KA and KA. cannot identify two different people
within the same party type and stall.

Do not display conflicting identities as valid choices.

### 12.2 Autocomplete Behaviour

When the operator enters two characters:

- Search matching authorized identities.
- Display matching short codes and names.
- Distinguish registered and temporary identities.
- Highlight the current selection.
- Support keyboard selection.
- Use stable identifiers instead of display names.

An exact valid short code may also be resolved directly
according to existing lookup conventions.

### 12.3 Keyboard Controls

| Key | Behaviour |
|---|---|
| Arrow Down | Select next suggestion |
| Arrow Up | Select previous suggestion |
| Enter | Confirm selected identity |
| Esc | Close suggestion list or active inline panel |
| Tab | Move to the next supported field |
| Shift + Tab | Move to previous field |

Repeated Enter events must not create duplicate identities.

The component must not intercept existing Cashier shortcuts.

---

## 13. Registered Party Selection

When an existing registered short code is entered:

1. Resolve the exact identity through the local service.
2. Display the short code and party name.
3. Validate whether the party can be selected
   for the requested operation.
4. Return the existing stable identity reference.
5. Close the suggestion list.
6. Restore focus or move to the next expected field.

Do not create another party when a matching identity exists.

Do not automatically select a similar but different short code.

For inactive or pending parties, apply the existing
selection and approval restrictions.

---

## 14. Inline Permanent Registration

When the operator enters an unknown short code without a dot,
and presses Enter after lookup completes, display a compact
inline registration panel.

### 14.1 Grey Box Layout

    +------------------------------------------------+
    | Party not found                                |
    |                                                |
    | Short Code: [ NI ]                             |
    | Name:       [                         ]        |
    |                                                |
    | Save / Enter                Temporary / Esc    |
    +------------------------------------------------+

The short code and entered information must be preserved.

### 14.2 Save — Enter

When the operator selects Save:

- Validate all required registration fields.
- Check existing identity and short-code collisions.
- Verify the required capability.
- Apply existing registration approval rules.
- Create the registered party through the local service.
- Return its stable identifier when selection is permitted.
- Close the inline registration panel.
- Restore the original billing field flow.

If registration requires approval, display the real status.

Do not treat a pending registration as an approved party.

### 14.3 Temporary — Esc

When Esc is pressed inside the explicit
unknown-party registration panel:

- Close the permanent registration panel.
- Do not create a permanent buyer or farmer.
- Resolve or prepare the corresponding temporary identity.
- Validate permissions and uniqueness.
- Continue only if the temporary identity is supported
  for the intended operation.
- Restore the original identity field context.

Outside this specific panel, Esc must retain
the Phase 43B close-layer behaviour.

Do not globally make Esc create temporary identities.

Do not silently create unused permanent or temporary records
when a user simply closes the parent popup.

---

## 15. Temporary Identity — Core Requirement

Temporary identities allow Billing Staff to prepare bills
for buyers or farmers who are not permanently registered.

Example:

    Permanent-style short code: KA

    Temporary short code: KA.

The trailing dot identifies a temporary party.

The operator must be able to enter a short code ending
with a dot without opening the permanent registration panel.

### 15.1 Temporary Identity Requirements

A temporary identity must:

- Have a stable identifier.
- Belong to one stall.
- Belong to one party type.
- Preserve its displayed short code.
- Remain separate from ordinary permanent master records.
- Support subsequent identity lookup.
- Preserve related historical bill references.
- Remain identifiable across different working dates.
- Remain identifiable after application restart.
- Remain identifiable after host-service restart.
- Remain identifiable across authorized LAN terminals.
- Support approved cloud synchronization.
- Support backup and restore.

Temporary identity does not mean temporary financial history.

Do not create a new identity every time
the same temporary short code is entered.

### 15.2 Identity Lifecycle

Use an explicit lifecycle compatible with the current domain model.

Conceptually:

    Unknown Code
         |
         v
    Temporary Identity
         |
         +---- Reused in Later Bill
         |
         +---- Authorized Permanent Promotion
         |
         +---- Inactive / Historical Only

Do not introduce unsupported lifecycle states unnecessarily.

Inspect the actual identity and master-record architecture
before selecting the implementation approach.

---

## 16. Explicit Dot Short-Code Flow

Example:

    Operator enters KA.
              |
              v
    Normalize and resolve code
              |
              v
    Existing temporary identity?
       /                  \
     Yes                   No
      |                     |
    Reuse              Check reservation,
    existing           permissions and collision
    identity                 |
                             v
                       Prepare or create
                       temporary identity

### Expected Behaviour

- No permanent registration panel opens.
- Existing temporary identity is reused.
- Unknown temporary identity is created only through
  the authorized service contract when required.
- A conflicting permanent identity is rejected.
- An unauthorized temporary creation is rejected.
- The returned identity has a stable reference.
- Focus returns to the expected field.

If the required ledger-compatible identity model is not ready,
keep temporary billing unavailable.

Do not allow temporary short-code text alone
to act as an authoritative financial identity.

---

## 17. Temporary Identity Reuse and History

When the same temporary short code is entered
on a later working day, resolve the same identity.

Example:

    Day 01:

    Temporary Buyer: KA.
    Bill: T-444444
    Outstanding: Rs.20,000

    Day 02:

    Enter KA.

Expected target behaviour:

- Resolve the original temporary identity.
- Retrieve its authorized historical bills.
- Retrieve its authoritative outstanding amount.
- Preserve the previous bill reference.
- Do not create a duplicate temporary identity.
- Do not require permanent registration.

The same principle applies to temporary farmers
and their outstanding obligations or advances.

Phase 43C establishes identity lookup and linkage.

Actual billing, payment allocation and new financial operations
belong to their respective later phases.

Do not create unsupported financial fixtures
to simulate successful temporary billing.

If the existing financial service cannot yet create bills
for temporary identities, verify the identity foundation
and record end-to-end billing verification as pending.

---

## 18. Short-Code Normalization

Establish a consistent short-code normalization policy
using the existing domain conventions.

The policy must define:

- Whitespace handling.
- Letter case handling.
- Allowed characters.
- Minimum and maximum lengths.
- Trailing dot handling.
- Temporary identity marker.
- Displayed short code.
- Normalized uniqueness key.

Conceptual example:

| Entered Code | Normalized Base | Identity Type |
|---|---|---|
| KA | KA | Registered lookup or registration |
| ka | KA | Registered lookup or registration |
| KA. | KA | Temporary |
| ka. | KA | Temporary |

Use the existing case-normalization policy where compatible.

Do not silently change historical displayed short codes.

Reject malformed codes according to the validated contract.

Examples requiring validation:

- Empty code.
- Dot-only code.
- Multiple trailing dots.
- Disallowed characters.
- Code exceeding supported length.

Do not impose new restrictions on existing valid historical
codes without a documented compatibility policy.

---

## 19. Short-Code Uniqueness

Short-code uniqueness must be enforced
by the authoritative local service and durable storage.

The conceptual uniqueness scope is:

    Stall ID + Party Type + Normalized Base Short Code

### 19.1 Permanent and Temporary Collision

Within the same stall and party type:

    Registered buyer KA
    Temporary buyer KA.

These must not represent two different people.

If KA is already registered, attempting to create KA.
as another buyer must be rejected.

If KA. is already reserved by a temporary buyer,
attempting to create KA for another person must be rejected.

### 19.2 Buyer and Farmer Separation

The same short code may exist for different party types.

Example:

    Buyer KA
    Farmer KA

Expected:

- Allowed.
- Separate stable identities.
- Separate historical records.
- Separate financial obligations.

### 19.3 Stall Separation

The same short code may exist in different stalls.

Example:

    Stall A — Buyer KA
    Stall B — Buyer KA

Expected:

- Allowed.
- Independent tenant-scoped identities.
- No cross-stall data exposure.

### 19.4 Inactive Code Reservation

Define how inactive short codes remain reserved.

Recommended safe default:

- Referenced inactive identities retain their code reservation.
- Existing code reuse policies are preserved only when they
  cannot cause historical or financial ambiguity.
- No code is silently reassigned to another person.

Record any conflict with the existing implementation
in the Phase 43A decision register.

### 19.5 Database-Level Protection

Use appropriate durable uniqueness constraints or
transactional reservation mechanisms.

A client-side duplicate check alone is insufficient.

Prevent concurrent terminals from creating
conflicting permanent and temporary identities.

---

## 20. Temporary-to-Permanent Registration

Inspect and define a safe promotion policy for temporary
identities that later become permanently registered.

Example:

    Existing temporary buyer: KA.
    Historical buyer bills: 5
    Outstanding: Rs.20,000

The same person requests permanent registration as KA.

### Required Safety Contracts

- Explicitly confirm that both identities represent
  the same person.
- Verify the required authorization.
- Preserve the existing stable identity or use an explicitly
  supported identity-linking mechanism.
- Preserve all historical bills.
- Preserve outstanding balances.
- Preserve payment references.
- Preserve advances and credits.
- Preserve audit history.
- Preserve original displayed short-code snapshots.
- Do not duplicate financial obligations.

Conceptual result:

    Before:

    KA. — Temporary Identity

    After:

    KA — Registered Identity

    Historical documents remain linked to the same
    underlying financial identity.

Do not silently merge two existing identities.

Do not reassign financial records based only on matching codes.

If the existing schema cannot support safe promotion,
document the required identity architecture and keep promotion
unavailable until an approved compatible implementation exists.

Promotion is not required to bypass the existing
registration approval process.

---

## 21. Database Architecture

Inspect existing master and financial relationships
before introducing any new schema.

### 21.1 Prefer Existing Identity Support

Reuse an existing common party identity model
if it already supports the required functionality.

Otherwise, design a minimal additive compatible extension.

Possible implementation responsibilities:

- Stable party identity.
- Party type.
- Stall scope.
- Registration classification.
- Normalized code reservation.
- Displayed short code.
- Permanent master association, where applicable.
- Lifecycle status.
- Audit metadata.

These are conceptual responsibilities.

Do not create tables simply because they are listed here.

Use actual repository naming and architecture.

### 21.2 Foreign-Key Compatibility

Inspect relationships involving:

- Buyer drafts.
- Finalized buyer bills.
- Sale lines.
- Farmer entitlements.
- Farmer bills.
- Opening balances.
- Payments.
- Allocations.
- Credits.
- Advances.
- Historical documents.
- Synchronization records.

If existing financial records require a permanent master
foreign key, temporary identity support must not:

- Bypass foreign-key constraints.
- Use invalid identifiers.
- Store only an unlinked short code.
- Create orphan ledger references.
- Register fake permanent parties.
- Duplicate the financial ledger.

Establish a compatible stable identity reference
before enabling temporary billing.

### 21.3 Migration Safety

If database migrations are required:

- Use the next available migration version.
- Preserve existing primary keys.
- Preserve existing foreign keys.
- Preserve existing financial records.
- Preserve existing pending outbox events.
- Preserve historical documents.
- Preserve existing document counters.
- Support existing registered parties.
- Detect existing normalized-code collisions before
  enforcing new uniqueness constraints.
- Do not silently merge conflicting existing records.

Add only necessary migration changes.

Do not reset existing databases.

---

## 22. Local Service Contracts

Reuse existing buyer and farmer endpoints.

Extend only the contracts necessary for Phase 43C.

Conceptual operation responsibilities:

| Operation | Purpose |
|---|---|
| Search parties | Find authorized registered parties |
| Read party | Retrieve existing details |
| Create party | Register a buyer or farmer |
| Update party | Update authorized master details |
| Deactivate party | Deactivate without losing history |
| Resolve identity | Resolve a stable party reference |
| Search temporary identities | Find reusable temporary codes |
| Prepare/create temporary identity | Establish authorized identity |
| Promote identity | Optional approved permanent registration |

Use actual repository conventions.

Do not introduce duplicate endpoints if suitable
implementations already exist.

### Service Requirements

Every durable mutation must validate:

- Authenticated staff session.
- Active stall.
- Device authorization.
- Required existing capability.
- Applicable service readiness restrictions.
- Party type.
- Current identity state.
- Short-code validity.
- Short-code uniqueness.
- Existing approval requirements.

Use appropriate database transactions.

Use the established idempotency mechanism
for retryable mutations where applicable.

A timeout must not create duplicate identities
when the request is retried.

---

## 23. Historical Data and Financial Integrity

Party master changes must never silently modify
existing financial history.

### Preserve

- Original buyer bill numbers.
- Original farmer bill numbers.
- Original party IDs.
- Original sale-line references.
- Historical party name and code snapshots.
- Outstanding balances.
- Farmer entitlements.
- Opening balances.
- Payments.
- Allocations.
- Credits.
- Advances.
- Corrections and reversals.
- Printed document contents.

### Master Update Example

Original bill:

    Buyer Code: KA
    Buyer Name: Kamal
    Bill Number: T-444444

The buyer's registered name is later updated.

Expected:

- New transactions use updated approved master information.
- Original finalized documents retain their stored snapshots.
- Existing outstanding balances remain linked.
- Historical bills remain searchable.

If the existing implementation reads historical names
directly from mutable master records, document the gap
and introduce a compatible preservation strategy
before enabling changes that would alter document history.

Do not fabricate unknown historical values.

---

## 24. Dashboard Integration

Integrate the updated identity components with the
Phase 43B Billing Staff Dashboard.

### Requirements

- Refresh authorized party references after master updates.
- Preserve current Dashboard searches.
- Preserve scroll positions where practical.
- Preserve stable bill and draft identifiers.
- Continue displaying historical codes when required.
- Do not generate financial records during refresh.
- Do not recalculate financial balances in the renderer.

When an inactive or temporary party appears in a historical bill,
the relevant bill must remain identifiable.

The Dashboard must remain visible behind
Buyer and Farmer Details popups.

Closing a popup must restore focus to its invoking control.

---

## 25. Offline and Multi-Terminal Behaviour

Preserve the existing offline-first architecture.

### 25.1 Internet Unavailable

When the authoritative local host remains available
and the existing authorization and approval rules permit:

- Party search continues locally.
- Existing authorized party creation continues locally.
- Existing authorized updates continue locally.
- Temporary identity lookup continues locally.
- Authorized temporary identity creation continues locally.
- Changes are queued for synchronization when required.

Do not bypass online approval requirements
merely because internet access is unavailable.

### 25.2 LAN Host Unavailable

When the local host cannot be reached:

- Display the connection failure.
- Preserve unsaved input safely.
- Disable durable identity mutations.
- Do not invent local financial identities in the renderer.
- Resolve uncertain request outcomes before retrying.

### 25.3 Concurrent Terminal Operations

Example:

    Terminal A attempts to register Buyer KA.

    Terminal B attempts to create Temporary Buyer KA.

Expected:

- Only one conflicting reservation succeeds.
- The other operation receives a clear collision result.
- No duplicate identities are created.
- No existing financial reference changes.

Test simultaneous permanent/permanent,
temporary/temporary and permanent/temporary creation.

### 25.4 Cross-Terminal Reuse

A party created on Terminal A must become available
on Terminal B through the existing local service.

The same temporary code must resolve to the same
stable identity across both terminals.

---

## 26. Cloud Synchronization Compatibility

Inspect the existing synchronization implementation.

Determine how registered buyer and farmer identities
are represented in existing events and cloud projections.

If temporary identities introduce new durable data,
extend the synchronization pipeline only as necessary.

### Requirements

- Preserve existing local outbox behaviour.
- Preserve tenant isolation.
- Preserve identity identifiers.
- Preserve registration classification.
- Preserve normalized code reservations.
- Preserve relevant audit metadata.
- Preserve existing event ordering guarantees.
- Preserve idempotent cloud ingestion.
- Prevent duplicate cloud identities.
- Support compatible cloud readers.
- Preserve historical party references.

Identity events must be applied in an order that allows
dependent future financial events to resolve their identities.

Do not send unsupported event types to production.

If the cloud implementation cannot safely represent
temporary identities, keep the affected feature disabled
until the required contracts are available.

Verify that existing pending events remain processable.

---

## 27. Backup and Recovery Compatibility

Any new durable identity data must be included
in the existing backup and recovery architecture.

Verify:

- Local SQLite backup contains the identity records.
- Existing backup verification remains successful.
- Restored identities retain their original IDs.
- Restored code reservations remain effective.
- Historical financial references remain valid.
- Existing pending synchronization events remain safe.
- Host replacement does not duplicate temporary identities.
- Forward migration remains compatible.

Do not modify the existing recovery security rules.

Do not bypass document-number recovery restrictions.

Use an isolated development recovery environment
for restore testing.

---

## 28. Audit and Error Handling

Reuse existing audit and error-handling conventions.

For successful durable identity mutations, record
the appropriate existing audit information:

- Stall.
- Party identity.
- Party type.
- Staff operator.
- Action.
- Relevant old and new values.
- Reason, where required.
- Timestamp.
- Operation ID, where applicable.

Use the existing timestamp convention.

Display timestamps as YYYY-MM-DD HH:mm:ss
where required by the design.

Do not expose sensitive credentials or unnecessary
personal information in logs.

### Common UI States

| State | Expected Behaviour |
|---|---|
| Loading | Display progress and disable unsupported actions |
| Empty | Display no registered parties |
| No Match | Display no matching identity |
| Unknown Code | Offer permitted registration options |
| Duplicate Code | Explain the existing code reservation |
| Inactive Party | Explain selection restrictions |
| Pending Approval | Display actual registration status |
| Temporary Identity | Display clear temporary classification |
| Forbidden | Explain insufficient permission |
| Validation Error | Preserve input and show field error |
| LAN Conflict | Refresh authoritative identity information |
| Host Unavailable | Disable durable writes |
| Unknown Outcome | Resolve original request before retry |
| Success | Display confirmed operation result |

Do not represent a failed lookup as an unknown code
that can immediately be registered.

---

## 29. User Flow Mapping

| ID | Functionality | Layout | Maximum Stages |
|---|---|---|---|
| U03 | Inline registration or temporary identity | B / P | 3 |
| U35 | Create buyer | P | 3 |
| U36 | View buyer | P | 2 |
| U37 | Update buyer | P | 3 |
| U38 | Deactivate buyer | P | 3 |
| U39 | Create farmer | P | 3 |
| U40 | View farmer | P | 2 |
| U41 | Update farmer | P | 3 |
| U42 | Deactivate farmer | P | 3 |

Phase 43C completes the identity component portion of U03.

Full U03 acceptance, including saving and reopening
the associated buyer draft, belongs to Phase 43E.

Do not mark the complete U03 billing workflow as passed
based only on identity component tests.

---

## 30. Required Development Order

### Step 01 — Inspect Existing Services

- Inspect existing buyer and farmer implementation.
- Review database relationships.
- Review existing permissions and approval rules.
- Review historical identity snapshots.
- Identify temporary identity gaps.

### Step 02 — Implement Party Details Popup

- Reuse the Phase 43B popup shell.
- Implement Buyer Details mode.
- Implement Farmer Details mode.
- Connect authorized existing CRUD services.
- Implement search and status filtering.

### Step 03 — Establish Identity Contracts

- Define normalized code rules.
- Define permanent and temporary identity relationships.
- Define code reservation behaviour.
- Define inactive-code policy.
- Define promotion policy.

### Step 04 — Implement Temporary Identity Foundation

- Reuse or extend durable identity storage.
- Implement authorized identity resolution.
- Implement uniqueness enforcement.
- Implement concurrent creation safety.
- Preserve existing foreign-key relationships.

### Step 05 — Implement Reusable Identity Selector

- Buyer and farmer modes.
- Suggestions after two characters.
- Arrow-key and Enter selection.
- Inline registration.
- Esc temporary selection.
- Explicit dot handling.
- Focus restoration.

### Step 06 — Integrate Synchronization and Recovery

- Extend existing event contracts only when necessary.
- Verify compatible local and cloud readers.
- Verify backup and restore.
- Verify pending event compatibility.

### Step 07 — Test and Validate

- Execute Phase 43C-specific tests.
- Execute existing buyer/farmer regression tests.
- Execute security and financial integrity tests.
- Record unresolved blockers.
- Update the traceability matrix.

---

## 31. Phase 43C Test Cases

Use a dedicated development or QA stall.

Do not perform destructive testing against production data.

Use existing authorized staff identities and
supported test infrastructure.

### C01 — Buyer CRUD (U35–U38)

Steps:

1. Open the Billing Staff Dashboard.
2. Press F6.
3. Create Buyer KA using authorized registration.
4. Search for KA.
5. Update the buyer's name.
6. Verify an existing historical bill remains accessible.
7. Deactivate the buyer.

Expected Result:

- Buyer is created successfully when authorized.
- Search returns the correct buyer.
- Stable buyer ID remains unchanged after editing.
- Existing approval requirements remain effective.
- Historical documents remain unchanged.
- Deactivated buyer remains historically identifiable.
- No referenced buyer is hard-deleted.
- Existing balances remain unchanged.

### C02 — Farmer CRUD (U39–U42)

Steps:

1. Open the Billing Staff Dashboard.
2. Press F7.
3. Create Farmer SU.
4. Search for SU.
5. Update the farmer's name.
6. Verify an existing entitlement or historical bill.
7. Deactivate the farmer.

Expected Result:

- Farmer CRUD works within the authorized scope.
- Stable farmer ID remains unchanged.
- Historical records remain accessible.
- Existing farmer entitlements remain unchanged.
- Existing payments and advances remain unchanged.
- No referenced farmer is hard-deleted.

### C03 — Inline Registration and Temporary Identity (U03)

Steps:

1. Open the identity selector test environment.
2. Enter two characters.
3. Select an existing party using arrows and Enter.
4. Enter an unused short code.
5. Complete authorized inline registration using Save.
6. Enter another unused short code.
7. Use Esc in the registration panel.
8. Repeat using an explicit dot code, such as MA.

Expected Result:

- Suggestions appear after two characters.
- Keyboard selection returns the correct identity.
- Inline Save registers the party when authorized.
- Esc does not create a permanent master record.
- Explicit dot selection skips permanent registration.
- Temporary identity has a stable reference.
- Focus returns to the correct field.
- Repeated Enter does not create duplicate identities.

If the full temporary billing dependency is unavailable,
verify the restricted behaviour and record the blocker.

### C04 — Short-Code Collision and Tenant Isolation

Steps:

1. Create or prepare registered Buyer KA in Test Stall A.
2. Attempt to create Temporary Buyer KA.
3. Attempt to register another Buyer KA.
4. Attempt case-equivalent codes.
5. Create Farmer KA in Test Stall A.
6. Create Buyer KA in Test Stall B.
7. Repeat conflicting creation concurrently on two terminals.

Expected Result:

- Same-type normalized collisions are rejected.
- KA and KA. cannot identify different buyers
  within the same stall.
- Buyer and farmer code namespaces remain separate.
- Stall namespaces remain separate.
- Concurrent creation cannot bypass uniqueness enforcement.
- No unauthorized cross-stall data is exposed.

### C05 — Temporary Identity Persistence

Steps:

1. Create an authorized temporary identity.
2. Record its stable identifier.
3. Restart the Desktop application.
4. Restart the local stall service.
5. Resolve the same code on another authorized terminal.
6. Synchronize using the supported development environment.
7. Verify the resulting cloud identity.
8. Verify existing historical financial linkage where supported.

Expected Result:

- The same temporary identity is resolved.
- No duplicate identity is created.
- Cloud identity remains consistent.
- Existing financial references remain valid.
- Unauthorized CRUD is rejected.

If temporary financial posting is not yet supported,
record the financial linkage test as pending for Phase 43E
and the relevant later financial phases.

### C06 — Historical Document Integrity

Steps:

1. Select an existing registered party with finalized documents.
2. Record the document identifiers and original snapshots.
3. Update the party's master information.
4. Reopen the historical documents.
5. Compare outstanding balances before and after.

Expected Result:

- Historical document snapshots remain unchanged.
- Stable identity references remain valid.
- Existing bills remain searchable.
- Outstanding balances remain unchanged.
- No correction or financial event is created
  solely because master details changed.

### C07 — Inactive Identity Protection

Steps:

1. Select a party with existing historical transactions.
2. Deactivate the party.
3. Search ordinary new-billing suggestions.
4. Search historical records.
5. Attempt to assign the reserved code to another person.

Expected Result:

- Inactive selection follows existing domain rules.
- Historical records remain accessible.
- Existing obligations remain available
  to authorized settlement workflows.
- Unsafe short-code reassignment is rejected.

### C08 — Temporary Identity Promotion

Execute only when a compatible promotion operation
has been approved and implemented.

Steps:

1. Create Temporary Buyer NI.
2. Record its stable identity.
3. Establish supported historical linkage.
4. Request permanent registration for the same person.
5. Complete the authorized promotion process.
6. Inspect identity and historical references.

Expected Result:

- No duplicate financial identity is created.
- Historical references remain valid.
- Original document snapshots remain unchanged.
- Outstanding balances remain unchanged.
- Promotion is audited.
- Existing approval requirements remain effective.

If promotion is not yet supported, verify that the
operation is unavailable and document the dependency.

### C09 — Offline Party Management

Steps:

1. Start the local host and authorized terminal.
2. Disconnect internet while preserving LAN.
3. Search existing parties.
4. Create or update a party using an operation
   that is already authorized for offline use.
5. Resolve a supported temporary identity.
6. Restore internet connectivity.
7. Verify synchronization.

Expected Result:

- Authorized local operations remain available.
- Existing online approval requirements are not bypassed.
- Synchronization does not create duplicate identities.
- Local and cloud identity references remain consistent.

### C10 — Host Disconnection and Retry

Steps:

1. Open a party editor.
2. Enter valid registration information.
3. Disconnect the terminal from the local host.
4. Attempt to save.
5. Restore connectivity.
6. Retry using the established operation contract.
7. Simulate an uncertain response where supported.

Expected Result:

- Unsafe commits are blocked when the host is unavailable.
- Unsaved input is preserved safely.
- Unknown outcomes are resolved before new submissions.
- Duplicate identities are not created.

### C11 — Authorization and Approval Protection

Steps:

1. Sign in using a Billing Staff identity without
   the relevant master-management capability.
2. Attempt party creation and update.
3. Attempt temporary identity creation.
4. Attempt direct unauthorized service requests.
5. Test existing pending-approval parties.

Expected Result:

- Unauthorized mutations are rejected.
- No new capability is automatically granted.
- Temporary identity does not bypass authorization.
- Existing registration approvals remain effective.
- No restricted financial data is exposed.

### C12 — Keyboard and Popup Regression

Steps:

1. Press F6.
2. Search and select a buyer.
3. Close using Esc.
4. Press F7.
5. Search and select a farmer.
6. Test inline registration focus behaviour.
7. Sign in as Cashier.
8. Test existing Cashier keyboard shortcuts.

Expected Result:

- Correct popup modes open.
- Only one primary popup is active.
- Dashboard remains visible behind the popup.
- Focus restoration works.
- Existing Cashier shortcuts remain unchanged.

### C13 — Backup and Restore

Steps:

1. Prepare registered and supported temporary identities.
2. Create a development database backup.
3. Verify the backup.
4. Restore it into an isolated environment.
5. Resolve the restored short codes.
6. Verify identity references and reservations.

Expected Result:

- Restored identities retain their stable IDs.
- Existing financial relationships remain intact.
- Duplicate code prevention remains effective.
- Backup and recovery functionality remains operational.

### C14 — Existing Financial Regression

Steps:

1. Record the current synthetic financial baseline.
2. Execute authorized party-management operations.
3. Execute supported identity-resolution operations.
4. Compare existing ledger and document records.

Expected Result:

- No sale is created by party management.
- No payment is created.
- No farmer entitlement is created.
- No financial calculation changes.
- No outstanding balance is changed.
- No finalized bill number is allocated.
- Existing financial records remain intact.

### C15 — Search and Identity Performance

Steps:

1. Use the established Phase 43 test dataset.
2. Search registered buyers and farmers.
3. Test autocomplete queries.
4. Test repeated temporary identity resolution.
5. Test concurrent requests from multiple terminals.
6. Record measured performance.

Expected Result:

- Searches remain responsive.
- Lookup results are bounded.
- Outdated responses do not replace newer results.
- Duplicate identities are prevented.
- No unnecessary database or request load is introduced.
- Measurements are recorded against existing baselines.

### C16 — Migration and Legacy Compatibility

Execute when identity schema or service contracts change.

Steps:

1. Prepare a copy of an existing Phase 43B database.
2. Record existing master and financial records.
3. Apply the required additive migration.
4. Verify existing parties and historical documents.
5. Execute existing buyer/farmer workflows.
6. Execute existing Cashier workflows.
7. Verify pending outbox events.

Expected Result:

- Existing records migrate successfully.
- Existing IDs and relationships remain unchanged.
- Existing registered-party callers remain compatible.
- Existing Cashier behaviour remains unchanged.
- Pending synchronization events remain processable.
- No destructive migration is required.

---

## 32. Existing Regression Testing

Discover and use actual repository test commands.

Execute applicable checks:

- Lint.
- Type checking.
- Unit tests.
- Integration tests.
- Desktop build.
- Local service build.
- Shared contract tests.
- Buyer management tests.
- Farmer management tests.
- Authentication tests.
- Capability tests.
- Tenant isolation tests.
- Database migration tests.
- Financial integrity tests.
- Synchronization tests.
- Backup and recovery tests.
- Existing Cashier regression tests.
- Applicable Phase 41–43 tests.

Do not change existing test expectations
merely to make failing tests pass.

Record existing and newly introduced failures separately.

---

## 33. Manual QA Checklist

### Buyer Details

- [ ] F6 opens Buyer Details.
- [ ] Buyer list loads correctly.
- [ ] Short-code search works.
- [ ] Name search works.
- [ ] Authorized creation works.
- [ ] Authorized editing works.
- [ ] Authorized deactivation works.
- [ ] Historical bills remain accessible.

### Farmer Details

- [ ] F7 opens Farmer Details.
- [ ] Farmer list loads correctly.
- [ ] Short-code search works.
- [ ] Name search works.
- [ ] Authorized creation works.
- [ ] Authorized editing works.
- [ ] Authorized deactivation works.
- [ ] Existing farmer entitlements remain unchanged.

### Temporary Identity

- [ ] Suggestions appear after two characters.
- [ ] Arrow and Enter selection works.
- [ ] Unknown code opens inline registration.
- [ ] Authorized Save registers the party.
- [ ] Esc uses the permitted temporary identity flow.
- [ ] Explicit dot code skips permanent registration.
- [ ] Temporary identities are not listed as permanent parties.
- [ ] The same temporary code resolves the same identity.
- [ ] Temporary identity survives restart.
- [ ] Temporary identity is available across LAN terminals.
- [ ] KA and KA. cannot identify different same-type parties.
- [ ] Buyer and farmer may use the same short code.
- [ ] Different stalls may use the same short code.
- [ ] Concurrent duplicate creation is prevented.

### Historical Integrity

- [ ] Existing historical documents remain unchanged.
- [ ] Existing financial references remain valid.
- [ ] Inactive parties remain historically identifiable.
- [ ] Outstanding balances remain unchanged.
- [ ] No unsafe identity merge occurs.
- [ ] No orphan financial references exist.

### Integration and Security

- [ ] Existing capabilities remain unchanged.
- [ ] Existing approval requirements remain effective.
- [ ] Temporary identity does not bypass permissions.
- [ ] Offline behaviour remains correct.
- [ ] LAN host failure is handled safely.
- [ ] Synchronization remains compatible.
- [ ] Backup and restore remain operational.
- [ ] Cashier workflows remain unchanged.
- [ ] Feature flag remains disabled by default.

---

## 34. QA Evidence Requirements

For every executed test, record:

- Test case ID.
- Related user flow ID.
- Git commit SHA.
- Environment.
- Local schema version.
- Cloud schema version, if relevant.
- Test stall.
- Staff role.
- Terminal.
- Party type.
- Relevant identity IDs.
- Relevant bill or historical document IDs.
- Expected result.
- Actual result.
- Screenshot or log reference.
- PASS / FAIL / BLOCKED.
- Relevant issue or blocker.
- Retest result.

Do not mark unexecuted tests as PASS.

Distinguish between:

- Component verification.
- Local service integration verification.
- Live LAN verification.
- Cloud synchronization verification.
- Complete financial workflow verification.

---

## 35. Required Deliverables

Follow existing repository documentation conventions.

Create or update documents equivalent to:

1. phase-43c-implementation-summary.md
2. phase-43c-party-management-contracts.md
3. phase-43c-temporary-identity-contracts.md
4. phase-43c-short-code-and-collision-policy.md
5. phase-43c-data-and-sync-compatibility.md
6. phase-43c-test-results.md
7. phase-43c-acceptance-checklist.md

Update the existing Phase 43A traceability matrix.

Record:

- U35–U42 implementation status.
- U03 identity-component status.
- Remaining U03 integration dependencies.
- Existing permissions and restrictions.
- Temporary identity implementation approach.
- Database migration changes.
- Cloud synchronization changes.
- Promotion policy and implementation status.
- Test results.
- Remaining blockers.

Use existing trackers and ADRs rather than
creating duplicate documentation unnecessarily.

---

## 36. Acceptance Criteria

Phase 43C is complete only when:

- [ ] Relevant Phase 43B prerequisites are verified.
- [ ] Existing buyer and farmer services have been reused
      wherever appropriate.
- [ ] Buyer Details popup is implemented.
- [ ] Farmer Details popup is implemented.
- [ ] U35–U42 are implemented and verified
      within the authorized scope.
- [ ] Search and filtering work correctly.
- [ ] Existing stable party IDs are preserved.
- [ ] Referenced parties cannot be hard-deleted.
- [ ] Reusable party identity selector is implemented.
- [ ] Two-character suggestions work correctly.
- [ ] Inline registration respects existing approvals.
- [ ] Temporary identity flow is implemented safely.
- [ ] Explicit dot behaviour is supported.
- [ ] Temporary identities remain separate from permanent
      master lists.
- [ ] Normalized short-code uniqueness is enforced durably.
- [ ] Permanent/temporary collisions are prevented.
- [ ] Buyer and farmer identity namespaces remain separate.
- [ ] Stall identity namespaces remain separate.
- [ ] LAN race conditions are handled safely.
- [ ] Inactive-code reservation policy is documented.
- [ ] Temporary-to-permanent promotion policy is documented.
- [ ] Unsafe promotion and merging are prevented.
- [ ] Temporary identities have stable references.
- [ ] Temporary identities survive application and host restart.
- [ ] Temporary identity synchronization is verified
      for the enabled functionality.
- [ ] Required backup and recovery checks pass.
- [ ] Existing historical financial records remain unchanged.
- [ ] No orphan financial relationships are introduced.
- [ ] Existing Cashier workflows remain operational.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Existing staff permissions remain unchanged.
- [ ] No new financial posting operation is introduced.
- [ ] No financial calculation changes are introduced.
- [ ] Applicable automated regression tests pass.
- [ ] Relevant manual QA results are recorded.
- [ ] Feature flag remains disabled by default.

If temporary identity cannot yet be linked safely
to the existing financial data model, do not enable it
for actual billing.

Record the identity foundation as implemented only
when its applicable tests pass.

Record full temporary billing integration as pending
until the required service and ledger dependencies
are available.

Do not declare blocked functionality fully complete.

---

## 37. Completion Report

After completing Phase 43C, provide the following report.

### Phase Status

- PASS / FAIL / BLOCKED

### Implementation Summary

Describe:

- Buyer management implementation.
- Farmer management implementation.
- Popup integration.
- Search functionality.
- Identity selector.
- Inline registration.
- Temporary identity implementation.
- Short-code collision prevention.
- Identity lifecycle and promotion policy.

### Files Changed

List:

- Files created.
- Files updated.
- Existing services reused.
- Shared components reused.
- Database migrations.
- API contract changes.
- Synchronization contract changes.

### Security and Compatibility

Confirm:

- Existing capabilities are preserved.
- Existing approval requirements are preserved.
- Billing Staff remains isolated from Cashier.
- Tenant isolation remains effective.
- Historical financial records remain protected.
- Existing legacy callers remain compatible.

### Testing Results

Provide:

- Automated tests executed.
- Manual tests executed.
- Passed tests.
- Failed tests.
- Blocked tests.
- Migration results.
- LAN concurrency results.
- Synchronization results.
- Backup and recovery results.
- Performance measurements.
- Regression test results.

### Remaining Limitations

Identify:

- Unsupported temporary billing operations.
- Pending ledger integration requirements.
- Pending identity promotion requirements.
- Unresolved business-rule decisions.
- Existing permission restrictions.
- Pending live QA requirements.

### Manual Tasks

List any manual tasks I must complete.

Provide simple, beginner-friendly instructions for:

- Starting required services.
- Enabling the Billing Staff workspace in development.
- Testing Buyer Details.
- Testing Farmer Details.
- Testing short-code search.
- Testing temporary identities.
- Testing duplicate short codes.
- Testing two LAN terminals.
- Testing synchronization.
- Applying required migrations, if genuinely necessary.
- Returning the feature flag to its default OFF state.

Do not require unnecessary external service configuration.

### Readiness for Phase 43D

State whether Phase 43D can safely begin.

Identify remaining blockers relevant to Phase 43D
and later temporary-identity billing integration.

---

## 38. Final Instructions

Implement Phase 43C only.

Do not automatically start Phase 43D.

Do not redesign Cashier functionalities.

Do not modify existing Cashier keyboard shortcuts.

Do not grant new staff capabilities.

Do not bypass existing party approval requirements.

Do not create fake permanent party records
to support temporary billing.

Do not introduce orphan financial references.

Do not silently merge party identities.

Do not modify existing financial calculations.

Do not alter historical finalized documents.

Keep the existing system operational.

Keep the Billing Staff workspace disabled by default.

Reuse existing architecture, services and components.

Resolve regressions before declaring completion.

After the applicable acceptance criteria have passed,
create a Phase 43C checkpoint using the existing
project version-control conventions.

Next Phase:

43D — Vegetable Catalog, Package Rules and
Financial Calculation Compatibility
