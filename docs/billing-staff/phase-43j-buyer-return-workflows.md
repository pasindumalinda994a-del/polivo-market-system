# Phase 43J — Buyer return workflows

## Implemented (preview)

- Unpaid / partial / fully paid debt-first math via `computeReturnImpactPreview`
- Packaging rent refund always `0`
- Excess requires explicit `refund_now` or `retain_credit` on preview
- Layout R Buyer Return mode + Buyer Bill / History entry points

## Blocked (commit)

- Durable debt reduction, immediate refund payment, return-generated credit — Decisions **01** and **07**
- Physical lot write when goods received — Decision **06**

U22 draft adjustments remain Layout B edits (not physical returns).
