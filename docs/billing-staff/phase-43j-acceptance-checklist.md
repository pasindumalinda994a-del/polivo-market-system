# Phase 43J — Acceptance checklist

## Developer readiness (search / preview)

- [x] Layout R implemented
- [x] Dashboard / Buyer / Farmer / History entry points
- [x] Source search + eligibility
- [x] Returnable quantity formula
- [x] Authoritative preview (debt-first, commission, rent = 0)
- [x] Confirm Return gated / blocked
- [x] Migration `025` non-destructive
- [x] Feature flag default-off
- [x] Focused automated tests recorded PASS (domain 6, stall-service 2, desktop 15; typechecks)
- [ ] Developer smoke executed (manual Electron)

## Financial acceptance (blocked until decisions)

- [ ] Decision 01 capability grants approved
- [ ] Decision 04 farmer overpayment / stall-loss approved
- [ ] Decision 06 returned-stock / cost basis approved
- [ ] Decision 07 refund / return-credit command approved
- [ ] U23–U27 posting verified
- [ ] U10 return-credit creation + 43H apply verified
- [ ] Atomic / idempotent / concurrent posting verified
- [ ] Sync / backup compatibility verified
- [ ] Electron J01–J54 evidence recorded

## Deferred (must stay incomplete)

- [ ] U28 later refund — 43K
- [ ] U29 resale — 43K
- [ ] U30 disposal — 43K
- [ ] Return reports — 43L

**Full Phase 43J acceptance: BLOCKED** while Decisions 01/04/06/07 remain unresolved.
