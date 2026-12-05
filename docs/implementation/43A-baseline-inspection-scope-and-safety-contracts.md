
# Phase 43A — Baseline Inspection, Scope and Safety Contracts

## 1. Project Context

Project: Polivo Market System

Phases 01–43 have been completed, and the existing system is working well.

The next objective is to update the Billing Staff functionalities,
user flows, and UI/UX design according to the latest approved design
and user scenarios.

These updates will be implemented through Phases 43A–43M.

After completing and validating all Billing Staff updates,
development will resume from the original Phase 44.

This phase establishes the technical foundation, implementation scope,
compatibility requirements, and safety contracts for the upcoming updates.

Do not implement the Billing Staff redesign in this phase.

---

## 2. Required Documents

Before making any changes, locate, read, and analyse:

1. All original Polivo Roadmap Files from Phase 01 to Phase 43.
2. Polivo-Billing-Staff-Design-Review-SI(3).html
3. Test Cases Document (User Scenarios).
4. The original five Billing Staff user scenarios.
5. Polivo-Billing-Staff-Roadmap-43A-43M-20261130.md
6. Existing project documentation, ADRs, and Cursor Rules.
7. Existing database schemas and migrations.
8. Existing automated tests and manual QA documentation.

Use the latest design document as the target Billing Staff specification.

Compare it with the actual implementation and previous business rules.

If any required document is missing, record it as a blocker.
Do not invent missing requirements or silently resolve conflicting
financial rules.

---

## 3. Phase Objectives

- Understand the current Phase 43 implementation.
- Identify existing Billing Staff functionalities.
- Identify reusable components and services.
- Identify missing functionalities and user-flow conflicts.
- Establish the Billing Staff and Cashier scope boundaries.
- Verify existing financial calculation rules.
- Establish database and API compatibility requirements.
- Create a complete user-scenario traceability matrix.
- Establish a verified testing and recovery baseline.
- Prepare the system for Phase 43B.

---

## 4. Strict Implementation Scope

### 4.1 In Scope

Analyse the following Billing Staff functionalities:

1. Main Dashboard.
2. Buyer Billing (CRUD).
   - Before completing a bill.
   - Bill-to-Bill.
   - Completed bill.
3. Farmer Billing (CRUD).
   - Before completing a bill.
   - Advance bill.
   - Completed bill.
4. Buyer Details (CRUD).
5. Farmer Details (CRUD).
6. Seller / Buyer Returns.
   - Before completing a bill.
   - Bill-to-Bill.
   - Completed bill.
7. Farmer Returns.
   - Before completing a bill.
   - Advance bill.
   - Completed bill.
8. Vegetable and Packaging Catalog.
9. All authorized Billing Staff reports.
10. Bill history.
11. Bill corrections and cancellations.
12. Payments and payment allocations.
13. Refunds and return credits.
14. Returned vegetable resale and disposal.
15. Bill printing and reprinting.
16. Authorized daily expense recording.
17. Keyboard shortcuts and popup navigation.

### 4.2 Out of Scope

Do not redesign or modify the following workflows:

- Cashier functionalities.
- Cashier Dashboard.
- Cashier navigation and keyboard shortcuts.
- Stall Owner Dashboard.
- Market Admin Dashboard.
- Platform Admin Dashboard.
- Public website.
- Existing onboarding workflows.
- Original Phase 44 and subsequent phases.

Shared services may be extended in later phases only when necessary
to support Billing Staff requirements.

Existing callers and workflows must remain compatible.

Do not change financial behaviour during Phase 43A.

---

## 5. Inspect the Existing Repository

### 5.1 Repository Structure

Analyse the actual repository and identify:

- Desktop application.
- Web application.
- Local stall service.
- Shared contracts.
- Shared validation schemas.
- UI component library.
- Business domain packages.
- Financial calculation services.
- SQLite database package.
- Supabase integration.
- Authentication services.
- Synchronization services.
- Backup and recovery services.
- Printing services.
- Automated testing infrastructure.

Use actual repository paths.

Do not create duplicate packages or services when suitable
implementations already exist.

### 5.2 Existing Technology Stack

Preserve the existing technology stack and architecture.

Verify the current implementation of:

- Electron.
- Vite.
- React.
- Next.js.
- Fastify.
- SQLite.
- Supabase.
- Clerk.
- Tailwind CSS.
- shadcn/ui.
- pnpm monorepo.
- Existing testing infrastructure.

Do not introduce unnecessary dependencies or frameworks.

### 5.3 Baseline Information

Record:

- Current Git branch.
- Current Git commit SHA.
- Existing uncommitted changes.
- Application versions.
- Local database migration version.
- Cloud database migration version.
- Existing environment configuration requirements.
- Existing build and test commands.
- Known issues.
- Current implementation status.

Do not expose secrets, credentials, recovery keys,
or sensitive production information.

Do not discard existing user changes.

---

## 6. Analyse Existing Phase Dependencies

Review the following completed phase groups.

| Existing Phases | Inspection Area |
|---|---|
| 01–07 | Architecture, tooling, contracts, testing and design system |
| 08–11 | Business rules, SQLite, transactions and cloud schema |
| 12–16 | Authentication, roles, devices and LAN terminals |
| 17–18 | Farmer and buyer management |
| 19–20 | Vegetable catalog, packaging and commission |
| 21–24 | Ledgers, opening balances and billing |
| 25–28 | Corrections, reversals, payments, cheques and statements |
| 29–30 | Printing, reports and exports |
| 31–35 | Cloud synchronization and reconciliation |
| 36–37 | Administration, public website and onboarding |
| 38–40 | Backups, recovery and monitoring |
| 41–43 | Security, financial testing and performance |

For each relevant implementation, determine whether it should be:

- REUSE: Existing functionality already satisfies the requirement.
- ADAPT: Existing functionality needs a compatible update.
- NEW: Required functionality does not currently exist.
- CONFLICT: Existing implementation conflicts with the new design.
- BLOCKED: Required information or a dependency is missing.

Do not assume that a feature exists simply because it was included
in a previous roadmap phase.

Verify the actual implementation.

---

## 7. Billing Staff Role and Permission Audit

### 7.1 Identify Existing Roles

Inspect the actual authentication and authorization model.

Identify:

- Billing Staff.
- Cashier.
- Stall Owner.
- Stall Admin.
- Market Admin.
- Platform Admin.
- Other existing staff roles, if applicable.

Determine how Billing Staff and Cashier are currently distinguished.

If they currently share the same role, document the conflict and
propose a compatible separation strategy.

Do not silently rename roles or modify Cashier permissions.

### 7.2 Capability Audit

Inspect existing capabilities for:

| Functionality | Required Inspection |
|---|---|
| Buyer billing | Create, read, edit draft and finalize |
| Farmer billing | Prepare, issue and read |
| Buyer management | Create, read, update and deactivate |
| Farmer management | Create, read, update and deactivate |
| Payments | Receive and pay |
| Bill-to-Bill | Payment allocation |
| Advances | Record and allocate |
| Cheques | Record and confirm handover |
| Corrections | Correct finalized transactions |
| Cancellation | Cancel and reverse |
| Returns | Buyer and farmer returns |
| Refunds | Refund cash or apply credit |
| Payment reversal | Reverse existing payment |
| Catalog | Manage vegetables and packaging |
| Reports | View authorized financial reports |
| Export | Export authorized data |
| Printing | Print and reprint |
| Expenses | Record daily expenses |

The latest design permits Billing Staff to perform the specified
Billing Staff operations, including returns, corrections, refunds,
reversals, reports, and expenses.

Compare these requirements with the current capability matrix.

Document any permission conflicts before changing existing grants.

### 7.3 Security Boundaries

Preserve:

- Stall-level tenant isolation.
- Local staff authentication.
- Device authentication.
- Session validation.
- Server-side capability checks.
- Offline authorization rules.
- Revoked device restrictions.
- Recovery and maintenance restrictions.
- Existing owner and platform administration boundaries.

Never rely only on hiding a UI button to enforce authorization.

All financial mutations must remain protected by the local service.

---

## 8. Billing Staff Rollout Boundary

Establish an isolated implementation boundary for the upcoming
Billing Staff workspace.

Prefer an existing role-specific feature rollout mechanism.

If none exists, introduce a minimal Billing Staff-only feature flag.

Requirements:

- Existing workflows remain available.
- Cashier UI remains unchanged.
- Cashier keyboard shortcuts remain unchanged.
- Other roles are not automatically granted new capabilities.
- Incomplete Billing Staff functionalities remain disabled.
- Existing financial records remain accessible.
- Disabling the new workspace does not remove posted transactions.
- Older clients cannot create incompatible or unsafe transactions.

Do not implement the new Dashboard or popup screens yet.

---

## 9. UI/UX Safety Contracts

Establish the following design contracts for all subsequent phases.

### 9.1 Main Dashboard

The Billing Staff Main Dashboard must remain mounted and visible
behind the active popup.

All Billing Staff workflows must open as popups.

Do not introduce separate full-page Billing Staff workspaces.

The Main Dashboard will contain six primary sections.

#### Buyer Sections — Left Side

1. Received Payments.
2. Remaining Outstanding Payments.
3. Unpaid Bills and Drafts.

#### Farmer Sections — Right Side

1. Payments Made to Farmers.
2. Remaining Farmer Outstanding Payments.
3. Unpaid Farmers and Unissued Entitlements.

A partially settled bill may appear in both the paid and
remaining-balance sections.

Both entries must reference the same original bill ID.

Drafts must be visually distinguished from finalized unpaid bills.

### 9.2 Maximum Three-Stage User Flows

All normal Billing Staff workflows should follow:

1. Open the required popup from the Dashboard.
2. Enter, select, edit, or review the required information.
3. Confirm the action and return to the Dashboard.

Read-only workflows may require only two stages.

Multiple input fields inside the same popup do not count as
additional navigation stages.

Do not bypass required validation, financial review,
or permission checks to achieve the three-stage limit.

### 9.3 Popup Behaviour

- Only one primary popup may be active.
- Use inline panels and modes for related actions.
- Avoid unnecessary nested popups.
- Maintain the Dashboard behind the popup.
- Preserve input when validation fails.
- Support horizontal and vertical scrolling.
- Maintain accessible keyboard focus.
- Restore focus to the invoking Dashboard control after closing.
- Refresh affected Dashboard data after a successful local commit.

### 9.4 Keyboard Shortcuts

| Shortcut | Function |
|---|---|
| F10 | Create buyer bill / safely save and close draft |
| F9 | Farmer bill |
| F8 | Bill history |
| F7 | Farmer management |
| F6 | Buyer management |
| F5 | Vegetable and packaging catalog |
| F4 | Authorized print settings |
| Enter | Select, navigate or confirm according to context |
| Esc | Close suggestion, inline panel or popup |
| + | Recall previous vegetable or price in the relevant field |
| Tab | Navigate between controls |
| Shift + Tab | Navigate backwards |
| Space | Toggle checkbox |

Keyboard handlers must be scoped to the Billing Staff workspace.

Prevent conflicts with the existing Cashier keyboard controls.

Prevent repeated key events from submitting duplicate transactions.

---

## 10. Grey Box Layout Mapping

Review every layout from the latest design document.

| Layout ID | Screen | Planned Implementation |
|---|---|---|
| D | Main Dashboard | 43B |
| P | Buyer and Farmer Details | 43C |
| V | Vegetables and Packaging | 43D |
| B | Buyer Bill | 43E, 43F, 43H |
| F | Farmer Bill | 43G, 43H |
| A | Bill-to-Bill and Allocations | 43H, 43K |
| H | Bill History and Documents | 43I |
| C | Corrections and Reversals | 43I |
| S | Print Settings | 43I |
| R | Returns and Resale | 43J, 43K |
| Q | Reports and Statements | 43L |

For each layout, identify:

- Existing screen or component.
- Existing navigation method.
- Existing data source.
- Required reusable UI components.
- Existing service functionality.
- Missing service functionality.
- Required permissions.
- Related user scenarios.
- Implementation risks.

Do not build these layouts in Phase 43A.

---

## 11. Financial Safety Contracts

Inspect the existing financial domain implementation and establish
the following target business rules.

If a target rule conflicts with the current financial implementation,
record the conflict and resolve it before the affected implementation
phase.

Do not modify historical financial records.

### 11.1 Weight Calculation

Billing Staff enters the gross weight, including packaging.

Net Billing Weight:

    Net Weight = Gross Weight - (Package Quantity × Deduction per Package)

The buyer's vegetable value and farmer's entitlement must use
the same applicable billing weight.

Example packaging rules:

| Package Type | Deduction per Package | Rent per Package |
|---|---:|---:|
| Tomato Box | 4 kg | Rs.180 |
| Bag Type 1 | 0 kg | Rs.100 |
| Bag Type 2 | 0 kg | Rs.0 example default |
| Cardboard Box | 0 kg | Rs.0 example default |

Example with one Tomato Box:

- Gross weight: 25 kg.
- Deduction: 4 kg.
- Billing weight: 21 kg.
- Packaging rent: Rs.180.

Staff with appropriate permissions must be able to configure
packaging rules.

Inspect the existing configuration scope, precision, and effective
date behaviour.

Reject impossible or negative billing weights.

Preserve the packaging rules used for previously finalized bills.

### 11.2 Buyer Bill Calculation

    Vegetable Value = Billing Weight × Price per kg

    Packaging Rent = Package Quantity × Rent per Package

    Buyer Bill Total = Sum of Vegetable Values + Total Packaging Rent

The package quantity itself is not a monetary value.

### 11.3 Commission Calculation

Verify the existing configurable commission engine.

The confirmed example commission rules are:

| Price per kg | Commission per kg |
|---|---:|
| Below Rs.200 | Rs.5 |
| Rs.200–400 inclusive | Rs.15 |
| Above Rs.400 | Rs.50 |

Example:

- Billing weight: 10 kg.
- Price per kg: Rs.200.
- Gross vegetable value: Rs.2,000.
- Commission: Rs.150.
- Farmer entitlement: Rs.1,850 before other approved charges.

Use the existing configurable commission engine.

Do not hardcode commission rules in the UI.

Preserve the historical commission snapshot for each transaction.

### 11.4 Monetary Rounding

Preserve financial precision during line calculations.

Round the final bill amount to the nearest rupee once.

Example:

    Rs.100.40 + Rs.100.40 = Rs.200.80

    Final Bill Total = Rs.201

Inspect and document:

- Monetary storage units.
- Decimal precision.
- Weight precision.
- Rounding tie behaviour.
- Ledger rounding differences.
- Farmer entitlement rounding.
- Commission rounding.
- Payment allocation rounding.

Do not use unsafe binary floating-point calculations for money.

### 11.5 Draft Bills

Draft bills must not create:

- Finalized sales.
- Buyer receivables.
- Farmer entitlements.
- Posted commission.
- Posted payments.
- Final financial documents.

Drafts must remain available after:

- Closing the popup.
- Restarting the application.
- Restarting the host service.
- Opening the draft from another authorized LAN terminal.

Document existing draft storage and concurrency behaviour.

### 11.6 Buyer Bill-to-Bill

Example:

- Buyer bill total: Rs.100,000.
- Amount received: Rs.80,000.
- Remaining outstanding: Rs.20,000.

The Dashboard must display:

- Received amount: Rs.80,000.
- Remaining amount: Rs.20,000.
- Same original bill reference in both sections.

Billing Staff selects the bills and specifies the amount allocated
to each bill.

Unselected bills must remain unchanged.

Overpayments must be explicitly:

- Returned to the buyer; or
- Stored as buyer credit.

### 11.7 Farmer Bill-to-Bill

Example:

- Farmer entitlement: Rs.200,000.
- Amount paid: Rs.50,000.
- Remaining payable: Rs.150,000.

The remaining amount must retain the original farmer bill reference.

Distinguish:

- Unallocated advance.
- Allocated advance.
- Partial settlement.
- Full settlement.

Applying an existing advance must not create another cash payout.

Issuing a farmer bill must not create the same entitlement twice.

Buyer settlement must not automatically trigger farmer payment.

### 11.8 Temporary Short Codes

Example:

    KA
    KA.

The dot indicates a temporary party identity.

Temporary identities:

- Do not appear as normal permanent master records.
- Must preserve bill history.
- Must retain previous outstanding balances.
- Must be reusable on subsequent days.
- Must remain identifiable after application restart.
- Must remain identifiable across authorized LAN terminals.

A permanent and temporary code with the same normalized base
must not belong to different people within the same party type
and stall.

A buyer and a farmer may use the same short code.

Inspect whether the current data model supports these requirements
without orphaning financial records.

### 11.9 Corrections and Cancellations

Draft records may be edited using existing draft operations.

Finalized financial records must not be silently overwritten
or deleted.

Use auditable corrections, replacements, or reversals.

For wrong-party corrections:

- Farmer corrections may apply to individual sale lines.
- Buyer corrections apply to the relevant complete buyer bill.
- Existing payments and allocations must be considered.
- Preserve original financial documents.
- Record the correction reason and operator.
- Reconcile affected balances and reports.

Document how settled wrong-party payments are handled.

Do not invent a financial adjustment when money cannot be recovered.

### 11.10 Returns

Returns must reference the original sale line.

Use:

- Original billed weight.
- Original price.
- Original commission snapshot.
- Previously returned quantity.
- Remaining returnable quantity.

Return settlement order:

1. Reduce the original bill's outstanding debt.
2. Refund any excess value or retain it as buyer credit.

Packaging rent is not refundable.

Example:

- Original bill: Rs.10,000.
- Amount received: Rs.8,000.
- Outstanding: Rs.2,000.
- Returned vegetable value: Rs.3,000.

Expected result:

- Outstanding reduced to Rs.0.
- Remaining Rs.1,000 becomes a refund or buyer credit.

Commission adjustment example:

    10 kg × Rs.15 commission = Rs.150

Reduce the commission report by Rs.150.

Do not subtract the same commission twice from the buyer refund.

If the farmer has already been fully paid:

- Preserve the original payout.
- The stall bears the loss.
- Record the reason and original bill reference.
- Record the returned quantity and financial value.
- Resale proceeds belong to the stall.

A normal authorized return has no additional fixed return time limit
or separate owner approval requirement in the latest design.

Do not confuse physical returns with draft edits or corrections.

### 11.11 Printing and Document Numbers

Preserve the existing document-number generation mechanism.

Do not reset existing buyer or farmer bill counters.

The example bill numbers in the design are not new starting numbers.

Financial posting and printing must remain separate operations.

A printer failure must not:

- Reverse a successful financial transaction.
- Create another payment.
- Create another bill.
- Allocate another bill number.

Reprinting must preserve the original document number
and include the required reprint identification and audit history.

---

## 12. Database and API Compatibility Contracts

### 12.1 Database Inspection

Identify existing tables and relationships for:

- Buyers and farmers.
- Vegetables and packaging.
- Commission rules.
- Draft bills.
- Finalized buyer bills.
- Sale lines.
- Farmer entitlements.
- Farmer bills.
- Opening balances.
- Payments.
- Allocations.
- Cheques.
- Corrections and reversals.
- Print documents and jobs.
- Audit logs.
- Synchronization events.
- Backup and recovery metadata.

Determine whether existing structures support the new requirements.

Document potential schema changes for later phases.

Do not introduce financial schema changes in Phase 43A.

### 12.2 Migration Rules

All future migrations must:

- Preserve existing financial records.
- Preserve historical document snapshots.
- Preserve identifiers and document counters.
- Preserve pending outbox events.
- Preserve existing ledger relationships.
- Support existing data.
- Avoid destructive changes.
- Support forward migration and compatible recovery.

Do not reset an existing database to simplify development.

### 12.3 API Compatibility

For each relevant service operation, record:

- Existing handler or endpoint.
- Request contract.
- Response contract.
- Validation.
- Required capability.
- Transaction boundary.
- Idempotency mechanism.
- Existing callers.
- Associated tests.
- Required future changes.

Preserve existing API behaviour for existing callers.

Do not break shared Cashier services.

### 12.4 Financial Transactions

All authoritative financial writes must:

- Execute through the local service.
- Validate the authenticated session.
- Validate stall and device scope.
- Validate the required capability.
- Validate billing readiness.
- Validate the current record state.
- Validate source documents and amounts.
- Use appropriate database transactions.
- Prevent duplicate submissions.
- Prevent concurrent over-allocation.

Use the existing idempotency and operation-ID mechanisms.

If a request times out, resolve the original operation result
before allowing a new financial submission.

---

## 13. Offline and Multi-Terminal Safety

Inspect the current offline-first architecture.

Preserve the following behaviour.

### Internet Unavailable

When the local host is available and authorized:

- Billing may continue.
- Transactions are saved locally.
- Synchronization remains pending.
- Cloud status is shown separately.

### LAN Host Unavailable

When a terminal cannot reach the authoritative local host:

- Financial commits must be disabled.
- Existing unsaved input should be preserved safely.
- The operator must see the reason.
- Unknown transaction results must be resolved before retrying.

### Concurrent Terminal Operations

When two terminals modify the same draft, bill, payment,
or outstanding balance:

- Detect conflicting updates.
- Prevent duplicate posting.
- Prevent duplicate bill numbering.
- Prevent overpayment allocation.
- Display the latest authoritative balance.
- Require a fresh preview when the previous result is stale.

### Recovery and Maintenance

Preserve all existing billing restrictions.

If recovery or document-number continuation is not safe,
Billing Staff must not be able to bypass the restriction.

---

## 14. Cloud Synchronization and Recovery Contracts

Inspect the existing implementation of:

- Local outbox.
- Cloud ingestion.
- Idempotent event processing.
- Configuration synchronization.
- Reconciliation.
- Web report freshness.
- Local backups.
- Cloud backups.
- Off-host backups.
- Database restoration.
- Host replacement.
- Monitoring and diagnostics.

For every future durable data change, document how it will affect:

1. Local storage.
2. Outbox events.
3. Cloud ingestion.
4. Cloud projections.
5. Existing and updated readers.
6. Report reconciliation.
7. Backup creation.
8. Backup restoration.
9. Version compatibility.

Do not send unsupported financial events to production.

Do not alter historical report results by reinterpreting
old records using new business rules.

---

## 15. User Scenario Traceability Matrix

Review all U01–U47 user flows from the latest design document.

Compare them against the original user scenarios and
any separate Test Cases Document.

Create a traceability matrix containing one row per user flow.

Required columns:

| Column | Description |
|---|---|
| User Flow ID | Original U01–U47 identifier |
| Functionality | User task |
| Scenario Reference | Original document reference |
| Grey Box Layout | D, B, F, A, H, C, R, P, V, Q or S |
| Current UI | Existing component or screen |
| Current Handler | Existing service operation |
| Request / Response | Existing contracts |
| Capability | Required permission |
| Database | Relevant tables and records |
| Financial Impact | Ledger and allocation effects |
| Documents | Related financial or print documents |
| Sync Events | Existing or required event types |
| Reports | Affected reports |
| Classification | REUSE / ADAPT / NEW / CONFLICT / BLOCKED |
| Target Phase | Implementation phase |
| Test Case | Associated test identifier |
| Owner | Responsible implementation or decision owner |
| Status | Current verification status |

Do not mark a functionality as implemented without inspecting
the actual code and relevant tests.

### 15.1 Required Coverage Groups

| User Flow IDs | Functionality |
|---|---|
| U01 | Dashboard search |
| U02–U06 | Buyer draft and finalization |
| U07–U10 | Buyer payments and allocations |
| U11–U12 | Farmer bill preparation |
| U13–U17 | Farmer settlement, advance and cheque |
| U18–U21 | Correction, cancellation, reversal and reprint |
| U22–U24 | Buyer returns |
| U25–U27 | Farmer returns |
| U28–U30 | Refund, resale and disposal |
| U31–U33 | History, statements and reports |
| U34 | Print settings |
| U35–U38 | Buyer management |
| U39–U42 | Farmer management |
| U43–U46 | Vegetable and packaging management |
| U47 | Daily expense recording |

Use the individual implementation mappings in the master roadmap.

Do not omit scenarios because an existing screen has
a similar name or appearance.

---

## 16. Business Rules and Decision Register

Create a decision register for unresolved requirements.

At minimum, inspect:

### Decision 01 — Role Separation

- How Billing Staff is distinguished from Cashier.
- Which existing permissions require extension.
- Whether correction approval requirements conflict with the design.

### Decision 02 — Packaging Rules

- Vegetable-specific packaging configuration.
- Package deduction scope.
- Authorized manual overrides.
- Zero billing weight.
- Historical package-rule snapshots.

### Decision 03 — Financial Precision

- Rounding tie behaviour.
- Weight precision.
- Ledger rounding differences.
- Payment allocation precision.

### Decision 04 — Farmer Return After Partial Payment

- Adjustment of remaining entitlement.
- Treatment of previously paid amounts.
- Treatment of excess payout.
- Stall loss or recoverable advance policy.

### Decision 05 — Wrong-Party Settled Payments

- Correcting a transaction with existing allocations.
- Recording an unrecoverable incorrect payment.
- Preserving original documents and payments.

### Decision 06 — Returned Stock and Resale

- Returned-lot ownership.
- Resale cost basis.
- Resale profit and loss calculation.
- Disposal accounting.
- Farmer-only returns without a buyer physical return.

### Decision 07 — Expenses and Refunds

- Expense categories and accounts.
- Authorized payment methods.
- Immediate overpayment refunds.
- Refunds of previously posted credits.

For every unresolved decision, record:

- Requirement.
- Existing system behaviour.
- Proposed target behaviour.
- Financial impact.
- Affected phases.
- Recommended resolution.
- Required approval.
- Status.

Do not invent missing accounting policies.

Keep affected operations blocked until the relevant decision
has been resolved.

---

## 17. Prepare the Development and QA Environment

Use a dedicated development or QA stall.

Do not perform destructive testing on production data.

### 17.1 Required Environment

Prepare:

- Local host PC or equivalent test environment.
- Desktop application.
- Local stall service.
- Development Supabase environment.
- Authorized local staff accounts.
- Two LAN terminals or suitable test clients.
- Test printer or existing supported print test mechanism.
- Verified baseline backup.

### 17.2 Test Stalls

Prepare two isolated test stalls:

- Test Stall A.
- Test Stall B.

Use synthetic data to verify tenant isolation.

### 17.3 Required Test Data

Create or verify fixtures containing:

- Registered buyers.
- Registered farmers.
- Vegetables.
- Packaging types.
- Commission rules.
- Opening balances.
- Buyer draft bills.
- Finalized unpaid buyer bills.
- Partially paid buyer bills.
- Fully paid buyer bills.
- Farmer entitlements.
- Unpaid farmer bills.
- Partially paid farmer bills.
- Fully paid farmer bills.
- Farmer advances.
- Payment allocations.
- Cheque records.
- Printed financial documents.
- Existing corrections and reversals.
- Pending synchronization events.

Only use functionalities currently supported by the Phase 43 build.

Do not fake unsupported return or temporary-party records.

Record all baseline fixture IDs and expected values.

---

## 18. Establish Phase 43 Testing Baseline

Discover the actual project scripts and run the existing checks.

Required categories:

- Lint.
- Type checking.
- Unit tests.
- Integration tests.
- End-to-end tests.
- Desktop build.
- Local service build.
- Web build.
- Database migration tests.
- Financial calculation tests.
- Authorization tests.
- Tenant isolation tests.
- Offline operation tests.
- Synchronization tests.
- Backup and recovery tests.
- Performance and capacity tests.

Reuse the existing Phase 41, Phase 42, and Phase 43
testing infrastructure.

Do not change test expectations merely to make failing tests pass.

Record any existing failures and investigate their causes.

Distinguish pre-existing failures from newly introduced failures.

### 18.1 Performance Baseline

Record existing measured performance for relevant operations:

- Application startup.
- Dashboard data loading, where supported.
- Buyer and farmer search.
- Draft creation.
- Draft editing.
- Sale finalization.
- Payment allocation.
- Farmer bill generation.
- Report generation.
- Printing.
- Concurrent LAN operations.
- Synchronization processing.

Use the existing Phase 43 workload and acceptance thresholds.

Do not replace previously established thresholds with
unverified assumptions.

The recorded measurements will be used for regression comparison
during Phase 43M.

---

## 19. Phase 43A Test Cases

### A01 — Existing Application and Role Verification

Steps:

1. Start the existing local stall service and Desktop application.
2. Connect an authorized LAN terminal.
3. Sign in using the existing staff roles.
4. Open their currently supported workflows.
5. Verify the current capabilities and access restrictions.

Expected Result:

- Existing application starts successfully.
- Authorized staff can access their existing functionalities.
- Unauthorized actions are rejected.
- Existing Cashier workflows remain unchanged.
- Actual role and capability mappings are documented.

### A02 — Existing Buyer and Farmer Financial Workflow

Steps:

1. Create a synthetic buyer sale.
2. Finalize the buyer bill.
3. Record a supported buyer payment.
4. Generate the associated farmer bill.
5. Record a supported farmer payment.
6. Print the financial documents.
7. Synchronize the transactions.
8. Compare local and cloud reports at a matching cutoff.

Expected Result:

- Buyer bill totals are correct.
- Commission is correct.
- Farmer entitlement is correct.
- Payments and allocations are correct.
- Original document references are preserved.
- Printed documents match the stored records.
- Local and synchronized cloud reports reconcile.
- Financial baseline evidence is recorded.

### A03 — Backup, Recovery, Security and Performance

Steps:

1. Create a backup of the synthetic test database.
2. Verify the backup.
3. Restore it in an isolated disposable environment.
4. Compare the restored financial records with the backup cutoff.
5. Execute existing Phase 41 security tests.
6. Execute existing Phase 42 financial and failure tests.
7. Execute existing Phase 43 performance tests.

Expected Result:

- Backup verification succeeds.
- Restored records match the selected backup.
- Document numbering remains safe.
- Existing security restrictions remain effective.
- Existing financial invariants remain valid.
- Existing performance results are recorded.
- No production records are overwritten.

### A04 — Complete User Scenario Coverage

Steps:

1. Review the original five user scenarios.
2. Review the latest design document.
3. Review all U01–U47 user flows.
4. Review the separate Test Cases Document, if available.
5. Compare each requirement with the actual repository.
6. Complete the traceability matrix.
7. Assign every requirement to its implementation phase.

Expected Result:

- All 47 design user flows are documented.
- All available original scenarios are covered.
- Existing functionalities are identified correctly.
- Missing functionalities are identified correctly.
- Conflicting requirements are recorded.
- Every user flow has an assigned test.
- Missing documents and unresolved decisions are explicitly recorded.

### A05 — Tenant Isolation

Steps:

1. Sign in to Test Stall A.
2. Attempt to access Test Stall B buyer records.
3. Attempt to access Test Stall B farmer records.
4. Attempt to access Test Stall B financial documents.
5. Attempt a cross-stall financial operation using an unauthorized scope.

Expected Result:

- Cross-stall access is rejected.
- No unauthorized financial data is exposed.
- No cross-stall mutation occurs.

### A06 — Existing Offline Behaviour

Steps:

1. Start the host and an authorized terminal.
2. Disconnect the internet while preserving LAN connectivity.
3. Execute an existing supported billing operation.
4. Verify local storage and synchronization status.
5. Restore internet connectivity.
6. Verify synchronization.
7. Disconnect the terminal from the local host.

Expected Result:

- Local billing works when the host is ready.
- Offline transactions remain available locally.
- Pending transactions synchronize without duplication.
- Financial commits are blocked when the authoritative host
  is unavailable.

### A07 — Existing Financial Idempotency

Steps:

1. Prepare a synthetic financial operation.
2. Submit the operation using the existing idempotency mechanism.
3. Retry the same operation.
4. Simulate repeated submission or an uncertain response
   using the existing failure-testing infrastructure.
5. Inspect the resulting documents and ledger records.

Expected Result:

- One logical operation creates one financial result.
- Duplicate payments are prevented.
- Duplicate bills are prevented.
- Existing operation references remain consistent.

### A08 — Cashier Regression and Rollout Isolation

Steps:

1. Sign in using the existing Cashier identity.
2. Inspect the Dashboard, navigation and keyboard shortcuts.
3. Execute existing supported Cashier operations.
4. Verify the Billing Staff rollout boundary.
5. Confirm that other roles do not receive unintended capabilities.

Expected Result:

- Cashier appearance and workflows remain unchanged.
- Existing Cashier functionality remains operational.
- Billing Staff rollout remains isolated.
- No unintended permission changes occur.

### A09 — Financial Baseline Reconciliation

Steps:

1. Record buyer outstanding balances.
2. Record farmer outstanding balances.
3. Record sales totals.
4. Record commission totals.
5. Record payment and advance totals.
6. Record report filters and cutoff timestamps.
7. Compare values against the authoritative financial records.

Expected Result:

- Existing reports reconcile with the ledger.
- Draft records are excluded from posted financial totals.
- Existing allocations are accounted for correctly.
- Baseline totals are available for future regression testing.

---

## 20. QA Evidence Requirements

Record the following for every executed test:

- Test case ID.
- Test description.
- Git commit SHA.
- Environment.
- Test stall.
- Staff role.
- Fixture IDs.
- Relevant bill numbers.
- Relevant operation IDs.
- Expected result.
- Actual result.
- Screenshot or log reference.
- PASS / FAIL / BLOCKED.
- Issue description, if applicable.

Do not record a test as PASS unless it was actually executed
and its result was verified.

Manual tests that require additional hardware or owner participation
must be clearly identified as pending until completed.

---

## 21. Required Deliverables

Follow the existing repository documentation conventions.

Create or update documents equivalent to:

1. phase-43a-baseline-inspection.md
2. phase-43a-functionality-gap-analysis.md
3. phase-43a-user-flow-traceability-matrix.md
4. phase-43a-role-capability-matrix.md
5. phase-43a-safety-contracts.md
6. phase-43a-business-rule-decisions.md
7. phase-43a-baseline-test-results.md
8. phase-43a-performance-baseline.md
9. phase-43a-acceptance-checklist.md

Use existing project trackers or ADRs instead of duplicate documents
where appropriate.

The documents must reference the actual inspected implementation.

---

## 22. Acceptance Criteria

Phase 43A is complete only when:

- [ ] Original Phase 01–43 roadmap files have been reviewed,
      or missing sources have been explicitly recorded.
- [ ] Latest Billing Staff design has been reviewed.
- [ ] Original user scenarios have been reviewed.
- [ ] Separate Test Cases Document has been reviewed if available.
- [ ] All U01–U47 user flows are mapped against the actual build.
- [ ] All 11 Grey Box Layouts are mapped to implementation phases.
- [ ] Existing functionality has been classified.
- [ ] Missing functionality has been identified.
- [ ] Financial conflicts have been documented.
- [ ] Billing Staff and Cashier role boundaries are established.
- [ ] Existing permissions are documented.
- [ ] Billing Staff rollout isolation is established.
- [ ] Financial safety contracts are documented.
- [ ] Database compatibility requirements are documented.
- [ ] API compatibility requirements are documented.
- [ ] Offline and LAN behaviour has been verified.
- [ ] Tenant isolation has been verified.
- [ ] Existing financial calculations have been verified.
- [ ] A verified baseline backup exists.
- [ ] Existing security and financial regression tests have passed.
- [ ] Existing performance baseline has been recorded.
- [ ] Existing Cashier workflows remain operational.
- [ ] No financial behaviour has been changed.
- [ ] No destructive database changes have been introduced.
- [ ] Existing test failures are resolved or explicitly identified
      as blockers.
- [ ] Unresolved business decisions are assigned to their
      affected phases.
- [ ] All required QA evidence has been recorded.

Do not proceed to the affected implementation work if a required
financial policy, source document, or safety contract is unresolved.

---

## 23. Completion Report

After completing Phase 43A, provide a clear implementation report
using the following structure.

### Phase Status

- PASS / FAIL / BLOCKED

### Repository Inspection

- Inspected packages.
- Relevant files.
- Current architecture.
- Existing implementation status.

### Functionality Analysis

- Reusable functionalities.
- Functionalities requiring adaptation.
- New functionalities.
- Conflicting functionalities.
- Blocked functionalities.

### Changes Made

- Files created.
- Files updated.
- Configuration changes.
- Rollout boundary changes.

### Testing Results

- Automated tests executed.
- Manual tests executed.
- Passed tests.
- Failed tests.
- Blocked tests.
- Performance baseline.
- Backup verification results.

### Business Rule Decisions

- Confirmed rules.
- Unresolved rules.
- Required owner approvals.

### Manual Tasks

List any manual tasks I must complete, including:

- Starting applications or services.
- Environment configuration.
- Supabase or Clerk configuration, if genuinely required.
- Test stall preparation.
- LAN terminal testing.
- Printer testing.
- Manual QA.
- Business rule approvals.

Provide exact, beginner-friendly instructions.

Do not perform destructive production changes.

### Readiness for Phase 43B

State whether the system is ready for Phase 43B.

Explain any remaining blockers.

---

## 24. Final Instructions

Implement Phase 43A only.

Do not start Phase 43B or any subsequent phase automatically.

Do not redesign existing Billing Staff screens yet.

Do not modify Cashier functionalities.

Do not unnecessarily rebuild existing working services.

Preserve all existing system functionality and financial integrity.

Resolve regressions before declaring Phase 43A complete.

After all Phase 43A acceptance criteria have passed,
create a Phase 43A checkpoint using the project's existing
version-control conventions.

Next Phase:

43B — Dashboard, Popup Shell, Keyboard and Role Boundary
