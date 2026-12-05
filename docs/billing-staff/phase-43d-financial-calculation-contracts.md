# Phase 43D financial calculation contracts

**Date:** 2026-12-03  
**Status:** Preview only. Sale posting is unchanged.

The preview calculator is `calculatePackageRulePreview` in `@polivo/domain`. It calls the existing `netWeightHundredths`, `roundMoneyTimesWeight`, `sumMoneyMinor`, and, when a policy is supplied, `calculateCommission`. It does not replace `calculateSaleLineWithPolicy` or `calculateSaleBillWithPolicy`.

## Line formulas

```
total deduction = package quantity × deduction per package
net billing weight = gross weight − total deduction
vegetable value = net billing weight × price per kg
packaging rent = package quantity × rent per package
buyer line total = vegetable value + packaging rent
```

Quantity is a count. It is not added as money. Deduction is applied once. Farmer entitlement, when calculated, is vegetable value minus commission on that same net weight. Buyer rent is not subtracted from the farmer.

A negative net throws `NEGATIVE_NET_WEIGHT`. It is not replaced with zero. A zero net is returned with `zeroNetPostable: false` and `postingEnabled: false`.

Commission uses the active configured policy. The ADR reference bands are test fixtures only. They are not hardcoded in the renderer. If commission per kilogram exceeds the vegetable price, the entitlement is the arithmetic difference. No new cap was added.

## Service

`POST /catalog/calculation-preview` body:

```
vegetableId, packageTypeId, grossWeightHundredths,
packageQuantity, pricePerKgMinor, expectedRuleRevision
```

The service loads the rule. It does not accept a client-supplied deduction or rent as the authority. Missing, inactive, and stale rules are rejected. The response always sets `postingEnabled` and `roundingAuthoritative` to false.

`commissionAvailability` is `included`, `not_authorized`, or `no_active_policy`. Commission fields are omitted unless the session already has `commission.manage`.

The route does not allocate a document number or write `sales`, `sale_lines`, `ledger_entries`, `trader_bills`, or `sync_outbox`.
