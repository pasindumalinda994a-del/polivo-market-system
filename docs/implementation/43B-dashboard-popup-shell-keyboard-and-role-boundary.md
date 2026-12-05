
# Phase 43B — Dashboard, Popup Shell, Keyboard and Role Boundary

## 1. Project Context

Project: Polivo Market System

The original Phases 01–43 and the Phase 43A baseline inspection
are prerequisites for this phase.

The objective is to introduce the new Billing Staff workspace
according to the latest approved design, without breaking
the existing system.

This phase focuses only on:

- Billing Staff Main Dashboard.
- Six primary billing status cards.
- Dashboard search and recent bills.
- Reusable popup architecture.
- Keyboard navigation.
- Billing Staff role isolation.
- Local service connectivity and system status.
- Common UI states.

Do not implement new financial operations in this phase.

---

## 2. Required Reference Documents

Before implementation, review:

1. Polivo-Billing-Staff-Roadmap-43A-43M-20261130.md
2. Polivo-Billing-Staff-Design-Review-SI(3).html
3. Test Cases Document (User Scenarios), if available.
4. Original five Billing Staff user scenarios.
5. Phase 43A baseline inspection documents.
6. Phase 43A role and capability matrix.
7. Phase 43A safety contracts.
8. Phase 43A business rule decisions.
9. Existing project Cursor Rules and ADRs.

Use the latest approved design as the target UI specification.

Relevant design sections:

- Layout D — Main Dashboard.
- Section 04 — User flows.
- Section 05 — Transaction and financial states.
- Section 06 — Keyboard and screen states.
- Section 07 — Confirmed business rules.

Relevant user flow:

- U01 — Dashboard card search.
- Shared navigation foundation for U02–U47.

Do not implement the complete U02–U47 functionalities yet.

---

## 3. Dependencies

### Required Previous Phase

- Phase 43A — Baseline Inspection, Scope and Safety Contracts.

### Existing Phase Foundations

| Phase | Existing Foundation |
|---|---|
| 07 | Brand design system and application shells |
| 15 | Local staff authentication and offline access |
| 16 | Desktop service connection and LAN terminals |
| 23 | Existing keyboard-first POS |
| 28 | Account statements and outstanding balances |
| 34 | Sync reconciliation and recovery interface |
| 39 | Restore and host replacement |
| 40 | Monitoring and support diagnostics |
| 41 | Security and access verification |
| 42 | Financial and failure testing |
| 43 | Performance and capacity validation |

Reuse existing components, contracts and services wherever possible.

Do not create duplicate business logic.

---

## 4. Strict Implementation Scope

### 4.1 In Scope

- Billing Staff-specific workspace.
- Dashboard layout.
- Six independently searchable billing cards.
- Recent bills table.
- Dashboard navigation.
- Popup shell.
- Popup routing and context.
- Keyboard shortcut management.
- Read-only service projections.
- Dashboard refresh mechanisms.
- Billing availability and connectivity indicators.
- Permission-aware UI.
- Common UI loading and error states.
- Accessibility.
- Regression testing.

### 4.2 Out of Scope

Do not implement or modify:

- Cashier Dashboard.
- Cashier functionalities.
- Existing Cashier keyboard shortcuts.
- Staff financial permission grants.
- Buyer or farmer CRUD operations.
- Temporary party identity creation.
- Vegetable or packaging business rules.
- Bill calculation rules.
- Nearest-rupee rounding.
- Packaging rent calculations.
- Commission calculations.
- New buyer bill creation logic.
- Farmer bill generation logic.
- New payment or allocation operations.
- Advances.
- Cheque operations.
- Returns and refunds.
- Financial corrections or reversals.
- Daily expenses.
- New financial reports.
- Original Phase 44.

Existing supported operations may remain accessible through
their original authorized entry points.

Phase 43B must not introduce new financial mutations.

---

## 5. Inspect Phase 43A Implementation

Before writing code, locate and review the actual implementation
and documentation completed during Phase 43A.

Verify:

- Billing Staff role identification.
- Existing Cashier role identification.
- Billing Staff feature flag.
- Current capability matrix.
- Desktop application routing.
- Existing keyboard handlers.
- Existing dashboard components.
- Existing service balance queries.
- Existing monitoring and readiness contracts.
- Existing error-handling components.
- Existing UI design system.
- Existing automated tests.

Use actual repository paths.

Do not invent endpoint names, capability names,
database tables or application routes.

If Phase 43A safety contracts are incomplete,
resolve the relevant blockers before implementing this phase.

Unresolved financial policy decisions do not need to block
read-only shell work, provided affected functionality remains
unavailable and no unsafe permission or financial changes occur.

---

## 6. Billing Staff Feature Flag

Use the Billing Staff rollout boundary established in Phase 43A.

The existing feature flag is:

    isBillingStaffWorkspaceEnabled()

Inspect its actual implementation and configuration mechanism.

### Requirements

- The feature flag remains disabled by default.
- Phase 43B may read the existing feature flag.
- Do not enable the feature globally.
- The new workspace is accessible only to the intended
  Billing Staff identity.
- Existing Billing and Cashier screens remain available
  when the feature flag is disabled.
- Existing authorization requirements remain effective.
- Switching the feature flag does not modify financial records.
- Other user roles must not automatically enter the new workspace.

Do not introduce a second competing rollout mechanism.

### Expected Behaviour

| Feature Flag | Role | Result |
|---|---|---|
| OFF | Billing Staff | Existing authorized workflow |
| ON | Billing Staff | New Billing Staff workspace |
| OFF | Cashier | Existing Cashier workspace |
| ON | Cashier | Existing Cashier workspace |
| ON | Unauthorized role | Existing role-specific access rules |

Feature flags control availability.

They do not grant permissions.

---

## 7. Role and Permission Boundary

Preserve the current capability matrix established in Phase 43A.

### Important

The target design describes future Billing Staff permissions.

Those target permissions must not be treated as existing grants.

Until Phase 43A Decision 01 is approved and implemented
in the appropriate later phase, Billing Staff must not receive
additional financial capabilities.

In particular, do not grant new permission to:

- Receive buyer payments.
- Pay farmers.
- Reverse payments.
- Correct finalized bills.
- Cancel finalized bills.
- Process refunds.
- Process returns.
- View restricted financial reports.
- Record expenses.

Preserve any capabilities that are already legitimately granted
by the existing system.

Do not remove existing Cashier capabilities.

Do not change role templates or authorization policies.

### UI Authorization

Every Dashboard control and popup action must respect:

- Authenticated staff identity.
- Active stall.
- Device authorization.
- Existing capability requirements.
- Local billing readiness.
- Feature availability.

Unavailable functionality must be hidden or disabled according
to existing application conventions.

Where useful, display the reason an action is unavailable.

Never rely on client-side checks as the only security boundary.

The local service remains authoritative.

---

## 8. Main Dashboard Architecture

Create the new Billing Staff Main Dashboard.

Reuse the existing Polivo design system, shared components,
spacing, typography, colours and application conventions.

Do not redesign the application-wide brand system.

### 8.1 Main Layout

The Main Dashboard must remain mounted and visible
behind every Billing Staff popup.

Use the following structure:

    +-----------------------------------------------------------+
    | POLIVO | Billing Staff | Stall | Date | System Status     |
    +-----------------------------------------------------------+
    | BUYERS                     | FARMERS                     |
    +---------+---------+--------+---------+---------+---------+
    |Received |Remaining|Unpaid /|Paid to  |Remaining|Unpaid / |
    |Payments |Balance  |Drafts  |Farmers  |Payable  |Unissued |
    | Search  | Search  | Search | Search  | Search  | Search  |
    |         |         |        |         |         |         |
    | Bill    | Bill    | Bill   | Bill    | Bill    | Bill    |
    | Rows    | Rows    | Rows   | Rows    | Rows    | Rows    |
    +---------+---------+--------+---------+---------+---------+
    | Recent Bills                                              |
    | Buyer | Farmer | Vegetable | Weight | Bags | Price | Total|
    +-----------------------------------------------------------+
    | F10 | F9 | F8 | F7 | F6 | F5 | F4 | Returns | Reports     |
    +-----------------------------------------------------------+

This is the structural Grey Box reference.

Use the latest design document for the final layout details.

### 8.2 Dashboard Layout Requirements

- Buyers occupy the left three cards.
- Farmers occupy the right three cards.
- Each card has an independent search field.
- Each card has independently scrollable results.
- Recent bills remain accessible.
- Main navigation remains accessible.
- Important amounts and bill references are easy to read.
- Loading or error states must not cause excessive layout shifts.
- Use available desktop screen space efficiently.
- Avoid unnecessary decorative elements and animations.

Optimize for fast daily billing operations.

---

## 9. Dashboard Header

The Dashboard header must display available, authorized
information from existing application and service contracts.

Required information:

- Polivo branding.
- Billing Staff workspace label.
- Active stall name or code.
- Current working date.
- Local billing availability.
- Cloud synchronization status.

Use the existing authenticated session for staff context.

Use existing working-date and timezone conventions.

Do not use the renderer clock as the authoritative source
for financial transaction dates.

### 9.1 Local Billing Availability

Display the current service-derived billing readiness.

Possible states include:

- Available.
- Connecting.
- Host unavailable.
- Maintenance.
- Recovery restricted.
- Authorization required.

Use actual service status values.

Do not introduce new business restriction states unless
the existing service contracts require a compatible extension.

### 9.2 Cloud Synchronization Status

Display cloud synchronization separately from local readiness.

Possible states include:

- Up to date.
- Pending synchronization.
- Offline.
- Retry required.
- Unknown.

An internet outage must not automatically indicate
that local billing is unavailable.

---

## 10. Six Dashboard Cards

Use the existing local stall service as the authoritative
source of billing records, settlement status and balances.

Do not calculate financial balances in the renderer.

Do not introduce an independent financial ledger
for Dashboard card presentation.

### 10.1 Buyer Card 01 — Received Payments

Display buyer bills with an authoritative settled amount.

Include:

- Fully paid bills.
- Partially paid bills.

Display each row with:

- Buyer short code.
- Bill number.
- Settlement status.
- Amount settled.
- Relevant date or time when available.

Use clear labels:

- Fully Paid.
- Partially Paid.

Do not label every bill in this card as fully paid.

### 10.2 Buyer Card 02 — Remaining Outstanding Balance

Display the remaining balance of partially settled buyer bills.

Display:

- Buyer short code.
- Original bill number.
- Remaining outstanding amount.
- Partial settlement status.

The row must retain the original bill identity.

Do not create a separate bill to represent the remaining balance.

### 10.3 Buyer Card 03 — Unpaid Bills and Drafts

Display:

- Existing buyer drafts.
- Finalized unpaid buyer bills.

Clearly distinguish their states.

For draft rows, display:

- Buyer short code.
- Draft reference.
- Relevant draft time.
- Draft status.

For finalized unpaid rows, display:

- Buyer short code.
- Finalized bill number.
- Outstanding amount.
- Unpaid status.

Drafts must not be included in posted financial totals.

Do not generate a final bill number for a draft.

### 10.4 Farmer Card 01 — Payments Made to Farmers

Display farmer bills with an authoritative settled amount.

Include:

- Fully paid farmer bills.
- Partially paid farmer bills.

Display:

- Farmer short code.
- Original farmer bill number.
- Amount settled.
- Fully Paid or Partially Paid status.

Do not include unallocated advances as payments
against a specific bill.

### 10.5 Farmer Card 02 — Remaining Farmer Payable

Display farmer bills with a partially settled obligation
and a remaining payable balance.

Display:

- Farmer short code.
- Original farmer bill number.
- Remaining payable amount.
- Relevant settlement status.

The remaining amount retains the original farmer bill reference.

### 10.6 Farmer Card 03 — Unpaid Farmers and Unissued Entitlements

Display existing authorized records for:

- Unpaid farmer bills.
- Eligible unissued farmer entitlements.

Clearly distinguish:

- Unissued Entitlement.
- Unpaid Bill.

Do not fabricate farmer bill numbers for unissued entitlements.

Do not create a new farmer bill or entitlement
when the Dashboard is loaded.

Unissued posted entitlements may already represent genuine
financial obligations under existing ledger rules.

Do not exclude them from authoritative financial totals
merely because a farmer bill has not yet been issued.

---

## 11. Dashboard Financial Presentation Rules

These requirements apply to the presentation of
existing authoritative financial records.

They do not authorize changes to financial calculations.

### 11.1 Fully Paid Buyer

Example:

    Bill Number: T-444444
    Bill Total: Rs.100,000
    Settled Amount: Rs.100,000
    Outstanding: Rs.0

Expected Dashboard:

- Buyer Card 01: Rs.100,000 — Fully Paid.
- Buyer Card 02: No remaining-balance row.
- Buyer Card 03: No unpaid row.

### 11.2 Partially Paid Buyer

Example:

    Bill Number: T-444445
    Bill Total: Rs.100,000
    Settled Amount: Rs.80,000
    Outstanding: Rs.20,000

Expected Dashboard:

- Buyer Card 01: Rs.80,000 — Partially Paid.
- Buyer Card 02: Rs.20,000 — Remaining.
- Buyer Card 03: No unpaid row.

Both displayed rows reference the same bill ID.

### 11.3 Partially Paid Farmer

Example:

    Bill Number: F-111111
    Farmer Obligation: Rs.200,000
    Settled Amount: Rs.50,000
    Remaining Payable: Rs.150,000

Expected Dashboard:

- Farmer Card 01: Rs.50,000 — Partially Paid.
- Farmer Card 02: Rs.150,000 — Remaining.
- Farmer Card 03: No unpaid row.

Both displayed rows reference the same farmer bill ID.

### 11.4 Unpaid and Draft States

An unpaid finalized bill must remain distinct
from an unposted draft.

Printing status must remain independent
from financial settlement status.

A finalized bill with a failed print remains finalized.

### 11.5 Distinct Bill Counting

A partially paid bill may appear in two cards.

It must not be counted as two unique bills.

If Dashboard summaries include bill counts,
use authoritative distinct bill identifiers.

Do not add card amounts together and present the result
as a financial report.

### 11.6 Credits and Advances

Keep available unapplied credits and advances separate
from bill-specific settled amounts.

Use existing service-supported definitions.

If the current service cannot distinguish these amounts,
document the gap and do not fabricate the classification.

---

## 12. Dashboard Search

Implement an independent search field at the top
of each of the six cards.

### 12.1 Search Requirements

Support searching by existing authorized fields:

- Buyer short code.
- Farmer short code.
- Finalized bill number.
- Existing draft reference, when supported.

Use existing normalization and search conventions.

Support case-insensitive short-code matching
where consistent with the existing identity contract.

Preserve the entered search value when a popup is closed.

Searching one card must not change another card's filter.

### 12.2 Search Results

Search results must retain their original stable identifiers.

When two drafts belong to the same buyer,
both drafts must be distinguishable.

Example:

    KA — Draft — 09:20
    KA — Draft — 09:35

Selecting either row must preserve its exact draft ID.

Never open the latest bill merely because
multiple records share a party short code.

### 12.3 Search Performance

Reuse existing server-side query and pagination conventions.

For large datasets:

- Avoid loading complete financial history unnecessarily.
- Use appropriate pagination or virtualization.
- Avoid unbounded requests.
- Cancel or ignore obsolete search responses.
- Prevent older responses from replacing newer results.
- Preserve usable keyboard navigation.

Use the existing Phase 43 performance baseline.

### 12.4 Empty Search Results

Display an appropriate empty state.

Example:

    No matching bills found.

Allow staff to clear the relevant search filter.

Do not represent a failed service request as an empty result.

---

## 13. Recent Bills Table

Create the Recent Bills section below the six cards.

Use existing authorized local service data.

### 13.1 Required Columns

| Column | Description |
|---|---|
| Bill Number | Original bill reference |
| Buyer | Buyer short code |
| Farmer | Farmer short code |
| Vegetable | Vegetable code or name |
| Weight | Existing billed weight |
| Bags | Package quantity |
| Price | Price per kg |
| Rent | Existing recorded rent, if supported |
| Total | Authoritative recorded line total |

Use existing recorded values and snapshots.

If rent is not currently supported by the service,
display it as unavailable or omit the unsupported value
according to the approved UI convention.

Do not invent a zero amount.

### 13.2 Table Behaviour

- Support vertical scrolling.
- Support horizontal scrolling when necessary.
- Use stable row identifiers.
- Maintain readable column alignment.
- Keep relevant headers visible.
- Use existing query ordering and date conventions.
- Avoid loading excessive historical records.

### 13.3 Row Selection

Selecting a row must retain the exact context:

- Bill ID.
- Sale line ID, where available.
- Buyer ID.
- Farmer ID.
- Relevant date.

Do not identify a financial record using display labels alone.

Open an existing authorized view or a safe popup mode.

If the target functionality has not yet been implemented,
show an unavailable state without allowing mutation.

---

## 14. Dashboard Navigation

Create the primary Billing Staff navigation controls.

| Control | Shortcut | Target Layout | Full Implementation |
|---|---|---|---|
| New Bill | F10 | B — Buyer Bill | 43E–43F |
| Farmer Bill | F9 | F — Farmer Bill | 43G |
| History | F8 | H — History | 43I |
| Farmers | F7 | P — Farmer Details | 43C |
| Buyers | F6 | P — Buyer Details | 43C |
| Vegetables | F5 | V — Catalog | 43D |
| Settings | F4 | S — Print Settings | 43I |
| Returns | Button | R — Returns | 43J–43K |
| Reports | Button | Q — Reports | 43L |

Phase 43B establishes the navigation targets
and reusable popup architecture.

Do not implement all destination workflows in this phase.

For each destination:

1. Check feature availability.
2. Check existing authorization.
3. Open the supported authorized view when available.
4. Otherwise show a safe unavailable state or disable the control.

Do not expose unfinished financial forms
with functioning submission buttons.

---

## 15. Popup Architecture

Implement a reusable Billing Staff popup system.

All future Billing Staff workflows will use this architecture.

### 15.1 Core Requirements

- Main Dashboard remains mounted.
- Main Dashboard remains visible behind the popup.
- Only one primary popup is active at a time.
- Do not navigate to separate full-page Billing Staff screens.
- Related actions use inline panels or popup modes.
- Preserve the relevant source record context.
- Closing a popup restores Dashboard focus.
- Dashboard filters and scroll positions remain intact.

Reuse existing modal, dialog and accessibility components
from the current project.

Do not introduce an unnecessary modal framework.

### 15.2 Popup Layout

Use a reusable structure similar to:

    +------------------------------------------------------+
    | Popup Title                                  Close  |
    +------------------------------------------------------+
    | Context / Status / Validation                       |
    +------------------------------------------------------+
    |                                                      |
    | Main Content                                         |
    |                                                      |
    | Scrollable Table or Form                             |
    |                                                      |
    +------------------------------------------------------+
    | Summary / Footer / Actions                           |
    +------------------------------------------------------+

Support different content sizes for future layouts.

### 15.3 Popup Context

The popup controller must support relevant context such as:

- Popup type.
- Popup mode.
- Invoking Dashboard control.
- Existing party ID.
- Existing bill ID.
- Existing draft ID.
- Existing source line ID.
- Relevant working date.
- Existing authorization context.

Adapt this structure to actual repository conventions.

Do not store authoritative financial balances
as mutable popup state.

### 15.4 Popup Lifecycle

Support the following lifecycle:

    CLOSED
      |
      v
    OPENING
      |
      v
    LOADING
      |
      v
    READY
      |
      v
    CLOSING
      |
      v
    CLOSED

Additional common states may include:

- Unavailable.
- Forbidden.
- Error.
- Stale.
- Operation pending.

These are UI states, not new financial transaction states.

### 15.5 Popup Closing

Support closing through:

- Close button.
- Esc key.
- Supported navigation toggle.

Provide a reusable close guard for future forms
with unsaved information.

Phase 43B must not implement new draft persistence.

Actual F10 draft save-and-close behaviour
will be completed in Phase 43E.

If an existing authorized draft component is reused,
preserve its established save and close behaviour.

Never silently discard unsaved financial input.

---

## 16. Keyboard Shortcut Management

Implement keyboard shortcut handling
for the new Billing Staff workspace only.

### 16.1 Shortcut Mapping

| Key | Action |
|---|---|
| F10 | Open Buyer Bill popup |
| F9 | Open Farmer Bill popup |
| F8 | Open History popup |
| F7 | Open Farmer Details popup |
| F6 | Open Buyer Details popup |
| F5 | Open Vegetable Catalog popup |
| F4 | Open authorized Print Settings popup |
| Esc | Close active inline panel or popup |
| Tab | Move focus forward |
| Shift + Tab | Move focus backward |
| Space | Operate the focused checkbox or control |
| Enter | Operate the focused supported control |

The future buyer billing keyboard sequence
and + recall functionality belong to Phase 43E.

Do not implement financial submission shortcuts in this phase.

### 16.2 Shortcut Scope

Register the new keyboard handlers only when:

- Billing Staff workspace feature flag is enabled.
- The authenticated user is the intended Billing Staff role.
- The new Billing Staff workspace is mounted.

Remove handlers when:

- The workspace unmounts.
- The staff session ends.
- The active workspace changes.
- The feature is disabled.

Prevent duplicate event listeners.

### 16.3 Existing Shortcut Protection

Inspect the existing:

    billing-shortcuts.ts

Preserve all existing Ctrl-based shortcuts, including:

- Ctrl+N.
- Ctrl+S.
- Ctrl+Enter.
- All other existing shortcuts.

Do not replace or globally redefine them.

Do not modify Cashier keyboard behaviour.

F4–F10 belong to the new Billing Staff workspace only.

### 16.4 Shortcut Conflict Rules

- When no popup is active, authorized function-key shortcuts
  can open their corresponding popup.
- When a popup is active, unrelated navigation shortcuts
  must not open a second primary popup.
- F10 may close the active Buyer Bill shell safely.
- Actual draft saving on F10 belongs to Phase 43E.
- Repeated keydown events must not open duplicate popups.
- Keyboard events must respect focused controls.
- Do not intercept normal typing unnecessarily.
- Do not intercept assistive technology shortcuts.

### 16.5 Esc Behaviour

Esc must close the deepest active UI layer first.

Example:

    Suggestion List
        ↓
    Inline Panel
        ↓
    Primary Popup
        ↓
    Main Dashboard

Do not close multiple layers from one keypress.

---

## 17. Focus Management and Accessibility

Implement consistent keyboard focus behaviour.

### 17.1 On Popup Open

- Store the invoking control.
- Move focus to the appropriate initial control.
- Keep keyboard focus within the active popup.
- Provide a clear accessible popup title.

### 17.2 While Popup Is Open

- Support Tab and Shift+Tab.
- Preserve visible focus indicators.
- Ensure buttons and fields have accessible labels.
- Allow scrolling without losing keyboard access.
- Keep the background Dashboard visible but non-interactive
  while a modal popup is active.

### 17.3 On Popup Close

- Restore focus to the invoking card, row or button.
- Restore existing Dashboard scroll position.
- Preserve Dashboard search filters.
- If the original control no longer exists,
  focus a suitable remaining control.

Do not move focus unexpectedly during background refresh.

### 17.4 Display Requirements

- Use readable financial values.
- Maintain sufficient text contrast.
- Do not communicate status using colour alone.
- Support existing Sinhala and English text rendering.
- Follow existing localization conventions.
- Avoid introducing an unrelated localization system.

---

## 18. Maximum Three-Stage User Flows

Establish the navigation foundation for future Billing Staff
workflows.

The standard flow is:

    Step 01 — Open from Main Dashboard.

    Step 02 — Select, enter, edit or review information
              within the same popup workspace.

    Step 03 — Confirm and return to Main Dashboard.

Read-only tasks may require only two stages.

### Phase 43B Navigation Examples

#### Dashboard Search — U01

    Search card → Review matching record

#### Buyer Billing Entry

    Dashboard → Buyer Bill popup shell

#### Farmer Billing Entry

    Dashboard → Farmer Bill popup shell

#### Buyer Management Entry

    Dashboard → Buyer Details popup shell

#### Reports Entry

    Dashboard → Authorized report popup or unavailable state

These are navigation foundations only.

Do not mark future financial user flows as complete.

---

## 19. Dashboard Data Architecture

Inspect existing local service query contracts before implementation.

Prefer reusing existing:

- Buyer bill queries.
- Farmer bill queries.
- Draft queries.
- Outstanding balance queries.
- Entitlement queries.
- Recent sales queries.
- Monitoring queries.
- Authentication and capability contracts.

### 19.1 Read-Only Dashboard Projection

If existing queries do not provide the required Dashboard structure,
introduce a minimal compatible read-only service projection.

Requirements:

- Authoritative data comes from the local stall service.
- Preserve stall isolation.
- Enforce existing authorization.
- Return stable record identifiers.
- Return authoritative financial amounts and statuses.
- Use consistent query cutoffs where required.
- Support pagination and filtering.
- Do not post financial transactions.
- Do not modify existing API behaviour.

Use actual repository naming conventions.

Do not add financial database tables for Dashboard presentation.

### 19.2 Permission-Aware Data

Do not expose restricted financial information
through a new Dashboard endpoint.

If the existing Billing Staff role is not permitted
to access particular amounts or records:

- Return only authorized information.
- Display an explicit restricted or unavailable state.
- Document the capability gap.
- Do not grant a new capability in Phase 43B.

The Dashboard layout may be completed while a restricted
data section awaits the relevant approved permission decision.

### 19.3 Consistent Financial Read Model

Where multiple cards are populated from related data,
use a consistent service-derived snapshot or cutoff.

Prevent inconsistent states caused by mixing
old and new balances during refresh.

Use existing ledger and statement definitions.

---

## 20. Dashboard Refresh and Multi-Terminal Behaviour

Dashboard information must reflect authoritative local changes.

Reuse existing refresh, subscription, polling
or query invalidation mechanisms.

### 20.1 Local Changes

Refresh relevant Dashboard data after existing supported
financial operations complete successfully.

Examples:

- Existing bill finalization.
- Existing authorized payment.
- Existing authorized reversal.
- Existing draft update.

Do not implement these operations as part of Phase 43B.

### 20.2 LAN Changes

When another authorized terminal updates a record,
the Dashboard must refresh through the established
local service mechanism.

Verify:

- Updated balances appear correctly.
- Newly available drafts appear.
- Changed settlement statuses are reflected.
- The same bill is not duplicated incorrectly.
- Existing search filters remain unchanged.
- Existing scroll positions remain stable where practical.

### 20.3 Refresh Safety

- Avoid unnecessary full application reloads.
- Avoid uncontrolled polling.
- Avoid overlapping refresh requests where possible.
- Ignore obsolete responses.
- Do not reset operator input.
- Mark unavailable or stale results appropriately.
- Do not represent outdated financial amounts as current.

If the existing service does not provide change notifications,
use a bounded compatible refresh strategy based on
the existing performance requirements.

---

## 21. Offline and Connectivity Behaviour

Preserve the existing offline-first architecture.

### 21.1 Internet Unavailable

When the authoritative local host remains available,
and billing readiness permits operations:

- Dashboard queries continue locally.
- Existing authorized local workflows remain available.
- Cloud synchronization displays its actual pending/offline state.
- Do not block local work simply because internet is unavailable.

### 21.2 LAN Host Unavailable

When the local host is unavailable:

- Display the connectivity failure.
- Disable unsupported financial actions.
- Mark retained results as stale or unavailable.
- Do not display stale amounts as confirmed current balances.
- Provide the existing reconnection mechanism.

### 21.3 Host Reconnection

When the host becomes available again:

- Revalidate the authenticated session.
- Refresh service readiness.
- Refresh authorized Dashboard data.
- Restore available controls only after confirmation.

### 21.4 Recovery and Maintenance

Respect existing restrictions, including:

    recovery_maintenance

Use the actual restriction values from the service.

If the existing monitoring service reports unsafe recovery
or document-number continuation:

- Display the service-provided reason.
- Disable affected financial entry points.
- Do not override the restriction.
- Direct the operator to the authorized stall owner
  or existing recovery workflow.

Do not modify recovery or document numbering logic.

---

## 22. Common UI States

Create reusable UI state components for future popups
and Dashboard sections.

| State | Expected Behaviour |
|---|---|
| Loading | Show loading indicator; prevent unsupported actions |
| Empty | Show an appropriate empty-data message |
| No Match | Show no matching search results |
| Ready | Display authoritative available data |
| Validation Error | Show field-level error and preserve input |
| Forbidden | Explain unavailable permission |
| Maintenance | Display existing service restriction |
| Host Unavailable | Show connection failure and retry |
| Offline | Distinguish internet loss from host loss |
| Stale Data | Mark previously loaded data as outdated |
| Conflict | Display conflict information and require refresh |
| Unknown Outcome | Prevent unsafe duplicate submission |
| Print Failed | Distinguish print failure from financial status |
| Success | Display confirmed operation result |
| Unimplemented | Show functionality unavailable in current phase |

Use existing design system components where possible.

Implement reusable presentation contracts
for future financial failure states.

Do not create actual payment, printing or financial retry
operations to demonstrate these states.

Use isolated test fixtures for unavailable future states.

---

## 23. Performance Requirements

The Billing Staff Dashboard must support fast
market billing operations.

Reuse the performance baseline established
during Phases 43 and 43A.

Verify:

- Dashboard initial loading.
- Independent card search performance.
- Popup opening and closing.
- Keyboard responsiveness.
- Recent bills table rendering.
- Background refresh behaviour.
- Large datasets.
- Multi-terminal updates.
- Application memory usage.

### Implementation Requirements

- Avoid unnecessary component re-rendering.
- Avoid duplicating large financial datasets.
- Use stable row keys.
- Reuse existing query caching conventions.
- Use pagination or virtualization where appropriate.
- Clean up event listeners on unmount.
- Cancel obsolete requests where supported.
- Avoid unnecessary animations.
- Do not introduce heavy dependencies without justification.

Do not invent new performance thresholds.

Use existing Phase 43 acceptance thresholds where applicable.

Record the new Dashboard measurements for later
Phase 43M performance comparison.

---

## 24. Database, API and Architecture Restrictions

Phase 43B should primarily be a UI and read-model update.

Do not introduce:

- New financial transaction tables.
- New financial posting rules.
- Financial ledger changes.
- Document counter changes.
- New payment event types.
- New return event types.
- New expense event types.
- Destructive database migrations.
- Changes to historical financial snapshots.

Prefer no database migrations in this phase.

If a read-model optimization genuinely requires a migration,
document the need and compatibility implications first.

Preserve:

- Existing SQLite data.
- Existing Supabase data.
- Existing synchronization events.
- Existing backups.
- Existing recovery behaviour.
- Existing Cashier API contracts.
- Existing tenant boundaries.

Do not introduce financial write endpoints.

---

## 25. Suggested Component Responsibilities

Use the actual repository structure.

The following are conceptual responsibilities,
not mandatory filenames.

### Billing Staff Workspace

- Role-specific workspace container.
- Feature flag integration.
- Dashboard and popup lifecycle.

### Dashboard Header

- Stall information.
- Working date.
- Local billing readiness.
- Cloud synchronization status.

### Dashboard Card

- Card title.
- Independent search.
- Authorized record list.
- Loading, empty and error states.
- Scroll management.

### Dashboard Bill Row

- Stable record reference.
- Party short code.
- Bill number or draft reference.
- Authoritative amount.
- Status label.
- Context-aware selection.

### Recent Bills Table

- Existing sale line data.
- Pagination or scrolling.
- Exact source record selection.

### Dashboard Navigation

- Function-key labels.
- Permission-aware controls.
- Popup entry points.

### Popup Shell

- Title.
- Content area.
- Footer.
- Close guard.
- Focus management.
- Scroll behaviour.

### Popup Controller

- Active popup type.
- Popup context.
- Mode transitions.
- Open and close lifecycle.

### Billing Staff Shortcut Handler

- Workspace-specific keyboard handling.
- Existing shortcut conflict protection.

### Common UI State Components

- Loading.
- Empty.
- Error.
- Forbidden.
- Offline.
- Stale.
- Maintenance.
- Unavailable.

Avoid unnecessary abstractions.

Keep component boundaries consistent with
existing application architecture.

---

## 26. Required Development Order

Implement Phase 43B in the following sequence.

### Step 01 — Verify Baseline

- Review Phase 43A outputs.
- Locate the existing workspace feature flag.
- Locate the existing role and capability contracts.
- Identify existing read APIs.
- Verify Cashier shortcut behaviour.

### Step 02 — Create Workspace Boundary

- Integrate the existing feature flag.
- Restrict the new workspace to Billing Staff.
- Preserve legacy navigation.

### Step 03 — Implement Dashboard Layout

- Header.
- Buyer card group.
- Farmer card group.
- Recent bills section.
- Navigation controls.

### Step 04 — Connect Read-Only Data

- Use existing authorized service queries.
- Implement minimal compatible projections if needed.
- Display authoritative statuses and amounts.
- Implement independent search.

### Step 05 — Implement Popup Shell

- Single active popup.
- Popup context.
- Open and close lifecycle.
- Focus management.
- Safe unavailable destinations.

### Step 06 — Implement Keyboard Navigation

- Register F4–F10 only in the Billing Staff workspace.
- Preserve existing Ctrl shortcuts.
- Implement Esc and focus behaviour.

### Step 07 — Implement Status and Refresh

- Local billing readiness.
- Cloud synchronization status.
- Dashboard refresh.
- LAN and host connectivity.
- Common UI states.

### Step 08 — Test and Validate

- Execute Phase 43B-specific tests.
- Execute impacted existing regression tests.
- Compare financial records before and after.
- Verify feature flag OFF behaviour.
- Record evidence and unresolved blockers.

---

## 27. Phase 43B Test Cases

Use a dedicated development or QA stall.

Do not test against live production financial records.

Create financial fixtures through existing authorized workflows
or established automated test infrastructure.

Do not bypass permissions to prepare fixtures.

### B01 — Dashboard Search (U01)

Steps:

1. Enable the new workspace in the test environment.
2. Sign in as an authorized Billing Staff user.
3. Search each of the six cards by short code.
4. Search existing finalized records by bill number.
5. Test two drafts belonging to the same buyer.
6. Select each matching record.

Expected Result:

- Correct matching records appear.
- Each card has an independent search filter.
- Multiple drafts are distinguishable.
- Selection preserves the exact record ID.
- No new financial record is created.

### B02 — Dashboard Partial Settlement

Prepare existing authorized fixtures:

Buyer:

    Total: Rs.100,000
    Settled: Rs.80,000
    Remaining: Rs.20,000

Farmer:

    Obligation: Rs.200,000
    Settled: Rs.50,000
    Remaining: Rs.150,000

Steps:

1. Open the Dashboard.
2. Inspect the buyer received and remaining cards.
3. Inspect the farmer paid and remaining cards.
4. Compare displayed amounts with the service response.
5. Verify original bill identifiers.

Expected Result:

- Buyer received card displays Rs.80,000.
- Buyer remaining card displays Rs.20,000.
- Farmer paid card displays Rs.50,000.
- Farmer remaining card displays Rs.150,000.
- Partial records use the same original bill ID.
- Unique bill counts are not duplicated.
- All amounts match authoritative service values.

If the current Billing Staff capability restricts these amounts,
verify the restricted presentation and record the live
role-specific amount verification as BLOCKED.

### B03 — Popup and Keyboard Navigation

Steps:

1. Open the Billing Staff Dashboard.
2. Test F10, F9, F8, F7, F6, F5 and F4.
3. Test Returns and Reports navigation.
4. Test Tab and Shift+Tab.
5. Press unrelated shortcuts while a popup is open.
6. Close using Esc.
7. Reopen using the original control.

Expected Result:

- Supported authorized destinations open correctly.
- Unsupported destinations are safely unavailable.
- Only one primary popup is active.
- Dashboard remains visible behind the popup.
- Focus stays within the popup.
- Closing restores focus.
- No duplicate popup opens.
- No financial operation is triggered.

### B04 — Offline, Host and Recovery Restrictions

Steps:

1. Open the Dashboard with the local host available.
2. Disconnect internet while maintaining LAN.
3. Observe local readiness and cloud status.
4. Disconnect the terminal from the host.
5. Restore the connection.
6. Test an existing simulated or isolated recovery restriction.

Expected Result:

- Internet loss does not automatically block local billing.
- Cloud and local readiness are displayed separately.
- Host disconnection is clearly displayed.
- Stale data is identified.
- Financial actions remain restricted when necessary.
- Recovery restrictions cannot be bypassed.

### B05 — Role and Cashier Isolation

Steps:

1. Sign in as Billing Staff.
2. Attempt an unauthorized operation through the UI.
3. Attempt the same operation directly through
   the existing service test infrastructure.
4. Test cross-stall record access.
5. Sign in as Cashier.
6. Test the original Cashier navigation and shortcuts.

Expected Result:

- Unauthorized actions are rejected.
- Cross-stall access is rejected.
- No new capabilities are granted.
- Cashier UI remains unchanged.
- Existing Cashier shortcuts remain operational.
- Cashier does not enter the new Billing Staff workspace.

### B06 — Feature Flag OFF

Steps:

1. Disable the Billing Staff workspace feature flag.
2. Restart or remount the application as required.
3. Sign in as Billing Staff.
4. Sign in as Cashier.
5. Test existing authorized workflows.

Expected Result:

- Existing Billing Staff entry points remain available.
- Existing Cashier entry points remain available.
- The new workspace is not active.
- New function-key handlers are not registered.
- No financial data changes because of the feature flag.

### B07 — Draft and Finalized Status Separation

Prepare:

- Existing buyer draft.
- Existing finalized unpaid buyer bill.
- Existing unpaid farmer bill.
- Existing unissued farmer entitlement.

Steps:

1. Open the relevant Dashboard cards.
2. Compare displayed states and references.
3. Compare financial totals with the existing ledger.

Expected Result:

- Drafts are clearly identified.
- Drafts do not have fabricated final bill numbers.
- Unpaid finalized bills remain distinguishable.
- Unissued entitlements remain distinguishable.
- Drafts are excluded from posted financial totals.
- Genuine existing entitlements retain their financial status.

### B08 — Fully Paid Record Classification

Steps:

1. Prepare an existing fully paid buyer bill.
2. Prepare an existing fully paid farmer bill.
3. Open the Dashboard.
4. Inspect the six cards.

Expected Result:

- Fully paid records appear in the corresponding paid card.
- Fully paid records do not appear as outstanding.
- Original document references remain unchanged.
- Amounts match the authoritative service.

### B09 — Recent Bills Exact Selection

Steps:

1. Prepare several existing sale lines for the same buyer.
2. Include different farmers and vegetables.
3. Open the Recent Bills table.
4. Select a specific historical row.

Expected Result:

- Displayed values match existing recorded values.
- Correct bill and line identifiers are preserved.
- The selected row does not open an unrelated latest bill.
- Unsupported destinations remain safe.

### B10 — Multi-Terminal Dashboard Refresh

Steps:

1. Open the Billing Staff Dashboard on Terminal A.
2. Use an existing authorized workflow on Terminal B
   to update a synthetic bill or payment.
3. Observe Terminal A through its established refresh mechanism.

Expected Result:

- Relevant card data refreshes.
- Authoritative balances are displayed.
- No duplicate record is created.
- Existing searches remain unchanged.
- Scroll and focus remain usable.
- Cashier behaviour on Terminal B remains unchanged.

### B11 — Popup Focus and State Preservation

Steps:

1. Enter a search value in a Dashboard card.
2. Scroll to a matching record.
3. Open its authorized popup or safe destination.
4. Navigate within the popup using the keyboard.
5. Close the popup.

Expected Result:

- Search value is preserved.
- Dashboard remains mounted.
- Scroll position is preserved where practical.
- Focus returns to the original control.
- No input is silently discarded by an existing form.

### B12 — Common UI States

Use isolated component fixtures and existing service
failure-testing infrastructure.

Verify:

- Loading.
- Empty.
- No matching results.
- Forbidden.
- Service error.
- Maintenance.
- Host unavailable.
- Stale response.
- Unavailable destination.
- Unknown operation outcome presentation.
- Print failure presentation.

Expected Result:

- Every supported state has a clear presentation.
- Failed requests are not displayed as empty results.
- Unsafe actions remain disabled.
- No unsupported financial operation is introduced.

### B13 — Keyboard Listener Cleanup

Steps:

1. Open the new Billing Staff workspace.
2. Navigate away.
3. Reopen the workspace repeatedly.
4. Sign out.
5. Sign in using the existing Cashier identity.
6. Test F4–F10 and existing Ctrl shortcuts.

Expected Result:

- No duplicate listeners remain.
- No repeated popup opening occurs.
- Billing Staff handlers are removed outside their workspace.
- Existing Cashier shortcuts are unaffected.

### B14 — Dashboard Performance

Steps:

1. Use the established Phase 43 test dataset.
2. Load the new Dashboard.
3. Search each card.
4. Open and close popup shells repeatedly.
5. Trigger existing background data refresh.
6. Record performance measurements.

Expected Result:

- Dashboard remains responsive.
- Search remains usable with large datasets.
- No excessive request traffic occurs.
- No unbounded list rendering occurs.
- No persistent event-listener or memory leak is detected.
- Relevant measurements are recorded against the baseline.

### B15 — No Financial Mutation Regression

Steps:

1. Record the synthetic stall's existing financial baseline.
2. Open the new Dashboard.
3. Search cards and recent bills.
4. Open and close every popup shell.
5. Test navigation shortcuts.
6. Toggle the feature flag.
7. Compare financial records with the original baseline.

Expected Result:

- No new sale is created.
- No new farmer entitlement is created.
- No payment is created.
- No refund is created.
- No reversal is created.
- No financial ledger entry is modified.
- No final document number is allocated.
- No financial synchronization event is generated
  solely by the new workspace activity.

---

## 28. Existing Regression Testing

Discover and use the actual repository test commands.

Execute applicable existing checks:

- Lint.
- Type checking.
- Unit tests.
- Integration tests.
- Desktop build.
- Local service build, if changed.
- Existing authentication tests.
- Existing authorization tests.
- Existing tenant isolation tests.
- Existing keyboard shortcut tests.
- Existing financial calculation tests.
- Existing Cashier workflow tests.
- Existing offline and LAN tests.
- Existing monitoring and recovery restriction tests.
- Applicable Phase 41–43 regression tests.

Do not change existing test expectations
to hide a regression.

Do not replace production data with test fixtures.

---

## 29. Manual QA Checklist

Use an authorized development or QA environment.

### Dashboard

- [ ] Main Dashboard opens correctly.
- [ ] Buyer cards appear on the left.
- [ ] Farmer cards appear on the right.
- [ ] All six cards are independently searchable.
- [ ] Drafts and finalized bills are distinguishable.
- [ ] Partial records retain the same bill ID.
- [ ] Authorized amounts match the local service.
- [ ] Recent bills display correct source information.

### Popup Architecture

- [ ] Dashboard remains visible behind the popup.
- [ ] Only one primary popup opens.
- [ ] Popup closes correctly.
- [ ] Focus remains inside the popup.
- [ ] Focus returns to the invoking control.
- [ ] Dashboard search values are preserved.
- [ ] Dashboard scroll positions remain usable.

### Keyboard

- [ ] F10 opens the Buyer Bill shell.
- [ ] F9 opens the Farmer Bill shell.
- [ ] F8 opens History when available.
- [ ] F7 opens the Farmer Details shell.
- [ ] F6 opens the Buyer Details shell.
- [ ] F5 opens the Catalog shell.
- [ ] F4 opens authorized Print Settings when available.
- [ ] Unavailable routes remain safely disabled or explained.
- [ ] Esc behaves correctly.
- [ ] Tab and Shift+Tab behave correctly.
- [ ] Existing Ctrl shortcuts remain unchanged.

### Security and Role Isolation

- [ ] Feature flag remains OFF by default.
- [ ] Feature flag OFF preserves existing screens.
- [ ] Only intended Billing Staff can enter the new workspace.
- [ ] Cashier workspace remains unchanged.
- [ ] No new capabilities have been granted.
- [ ] Unauthorized service access is rejected.
- [ ] Cross-stall access is rejected.

### Connectivity

- [ ] Local readiness is displayed.
- [ ] Cloud synchronization status is displayed separately.
- [ ] Internet outage behaviour is correct.
- [ ] LAN host disconnection behaviour is correct.
- [ ] Recovery restrictions remain effective.
- [ ] Reconnection refreshes authorized Dashboard data.

### Financial Safety

- [ ] No new financial posting operations.
- [ ] No changes to bill calculations.
- [ ] No changes to commission calculations.
- [ ] No changes to payment allocations.
- [ ] No changes to document counters.
- [ ] No destructive database changes.
- [ ] Existing financial records remain unchanged.

---

## 30. QA Evidence Requirements

For every executed test, record:

- Test case ID.
- Related user flow ID.
- Git commit SHA.
- Environment.
- Test stall.
- Staff role.
- Terminal.
- Relevant fixture IDs.
- Expected result.
- Actual result.
- Screenshot or log reference.
- PASS / FAIL / BLOCKED.
- Relevant defect or blocker.
- Retest result, if required.

Do not mark unexecuted tests as PASS.

Distinguish automated verification from manual live QA.

A simulated permission state does not replace actual
role-specific authorization verification.

---

## 31. Required Deliverables

Follow existing repository documentation conventions.

Create or update documents equivalent to:

1. phase-43b-implementation-summary.md
2. phase-43b-dashboard-and-popup-contracts.md
3. phase-43b-keyboard-shortcuts.md
4. phase-43b-test-results.md
5. phase-43b-acceptance-checklist.md

Update the existing Phase 43A traceability matrix.

Record:

- U01 implementation and test status.
- Shared navigation foundation for U02–U47.
- Remaining functionality dependencies.
- Existing unresolved permission decisions.
- Read-only API changes, if any.
- Existing regression test results.

Do not create duplicate documents if the existing
project tracker already covers these requirements.

---

## 32. Acceptance Criteria

Phase 43B is complete only when:

- [ ] Phase 43A prerequisites have been verified.
- [ ] Existing Billing Staff feature flag is reused.
- [ ] Feature flag remains disabled by default.
- [ ] New Billing Staff workspace is role-isolated.
- [ ] Main Dashboard follows Layout D.
- [ ] Six Dashboard cards are implemented.
- [ ] Authorized card amounts come from the local service.
- [ ] Partial settlement uses the same original bill ID.
- [ ] Drafts are excluded from posted financial totals.
- [ ] All six cards support independent search.
- [ ] U01 Dashboard search has been verified.
- [ ] Recent bills preserve exact source identifiers.
- [ ] Dashboard navigation architecture is implemented.
- [ ] Reusable popup shell is implemented.
- [ ] Dashboard remains mounted behind popups.
- [ ] Only one primary popup can be active.
- [ ] Keyboard navigation is correctly scoped.
- [ ] Existing Cashier shortcuts remain unchanged.
- [ ] Popup focus management is verified.
- [ ] Common UI states are implemented.
- [ ] Local and cloud status remain distinct.
- [ ] LAN refresh and connectivity behaviour are verified.
- [ ] Recovery restrictions remain effective.
- [ ] Existing permissions remain unchanged.
- [ ] No new financial capabilities are granted.
- [ ] No new financial posting logic exists.
- [ ] No existing bill calculations have changed.
- [ ] No destructive migrations have been introduced.
- [ ] Existing Cashier functionality remains operational.
- [ ] Applicable regression tests pass.
- [ ] Performance measurements have been recorded.
- [ ] QA evidence is recorded.

If an existing permission prevents a target Dashboard amount
from being displayed, preserve the restriction.

Record the affected requirement and approval dependency.

Do not mark that requirement as fully verified
until the approved capability change has been implemented.

Do not bypass unresolved financial or security decisions
to declare Phase 43B complete.

A restricted development shell may be recorded separately
from full functional acceptance.

---

## 33. Completion Report

After implementation, provide the following report.

### Phase Status

- PASS / FAIL / BLOCKED

### Implementation Summary

Describe:

- Billing Staff workspace.
- Dashboard implementation.
- Six cards.
- Dashboard search.
- Recent bills.
- Popup architecture.
- Keyboard navigation.
- Connectivity status.
- Refresh behaviour.

### Files Changed

List:

- Files created.
- Files updated.
- Shared components reused.
- Existing services reused.
- Read-only service changes.
- Configuration changes.

### Security and Compatibility

Confirm:

- Feature flag default state.
- Billing Staff role isolation.
- Cashier UI and shortcut preservation.
- Existing capability preservation.
- Tenant isolation.
- Financial integrity.

### Testing Results

Provide:

- Automated tests executed.
- Manual tests executed.
- Passed tests.
- Failed tests.
- Blocked tests.
- Regression test results.
- Performance measurements.

### Remaining Limitations

Identify:

- Unavailable popup destinations.
- Existing permission restrictions.
- Missing read-only service functionality.
- Unresolved Phase 43A decisions.
- Pending live QA requirements.

### Manual Tasks

List any manual tasks I must complete.

Provide simple beginner-friendly instructions for:

- Starting required services.
- Enabling the feature in the development environment.
- Opening the Billing Staff workspace.
- Preparing existing authorized fixtures.
- Testing the six cards.
- Testing keyboard shortcuts.
- Testing LAN connectivity.
- Returning the feature flag to its default OFF state.

Do not require unnecessary Supabase, Clerk
or third-party configuration.

### Readiness for Phase 43C

State whether Phase 43C can safely begin.

Identify any remaining blockers relevant to Phase 43C.

---

## 34. Final Instructions

Implement Phase 43B only.

Do not automatically start Phase 43C.

Do not redesign Cashier functionalities.

Do not grant additional staff capabilities.

Do not introduce new financial posting operations.

Do not change existing financial calculations.

Keep the existing system operational.

Keep the new Billing Staff workspace disabled by default.

Reuse existing architecture and services.

Resolve regressions before declaring completion.

After the applicable acceptance criteria have passed,
create a Phase 43B checkpoint using the existing
project version-control conventions.

Next Phase:

43C — Buyer/Farmer Details and Temporary Identity
