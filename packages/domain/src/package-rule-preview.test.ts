import { describe, expect, it } from "vitest";

import { ADR_REFERENCE_COMMISSION_POLICY } from "./commission.js";
import { DomainError } from "./money.js";
import { calculatePackageRulePreview, previewBuyerBillTotals } from "./package-rule-preview.js";

const KG = 100;
const RS = 100;

describe("package rule preview", () => {
  it("matches the four packaging examples and does not treat them as posted totals", () => {
    const cases = [
      { deductionKg: 4, rentRs: 180, netKg: 21, rent: 18000, buyer: 228000 },
      { deductionKg: 0, rentRs: 100, netKg: 25, rent: 10000, buyer: 260000 },
      { deductionKg: 0, rentRs: 0, netKg: 25, rent: 0, buyer: 250000 },
      { deductionKg: 0, rentRs: 0, netKg: 25, rent: 0, buyer: 250000 },
    ];
    for (const item of cases) {
      const preview = calculatePackageRulePreview({
        grossWeightHundredths: 25 * KG,
        packageQuantity: 1,
        deductionPerPackageHundredths: item.deductionKg * KG,
        rentPerPackageMinor: item.rentRs * RS,
        pricePerKgMinor: 100 * RS,
        commissionPolicy: ADR_REFERENCE_COMMISSION_POLICY,
      });
      expect(preview.netBillingWeightHundredths).toBe(item.netKg * KG);
      expect(preview.totalPackagingRentMinor).toBe(item.rent);
      expect(preview.buyerLineTotalMinor).toBe(item.buyer);
      expect(preview.vegetableValueMinor).toBe(item.netKg * 100 * RS);
      expect(preview.postingEnabled).toBe(false);
      expect(preview.rounding.authoritative).toBe(false);
      expect(preview.farmerEntitlementMinor).toBe(
        preview.vegetableValueMinor - 5 * item.netKg * RS,
      );
    }
  });

  it("multiplies quantity for rent and deduction and rejects a negative net", () => {
    const rent = calculatePackageRulePreview({
      grossWeightHundredths: 25 * KG,
      packageQuantity: 2,
      deductionPerPackageHundredths: 0,
      rentPerPackageMinor: 50 * RS,
      pricePerKgMinor: 100 * RS,
    });
    expect(rent.totalPackagingRentMinor).toBe(100 * RS);
    expect(rent.buyerLineTotalMinor).toBe(250000 + 10000);

    const net = calculatePackageRulePreview({
      grossWeightHundredths: 25 * KG,
      packageQuantity: 2,
      deductionPerPackageHundredths: 4 * KG,
      rentPerPackageMinor: 0,
      pricePerKgMinor: 100 * RS,
    });
    expect(net.netBillingWeightHundredths).toBe(17 * KG);

    expect(() =>
      calculatePackageRulePreview({
        grossWeightHundredths: 5 * KG,
        packageQuantity: 2,
        deductionPerPackageHundredths: 4 * KG,
        rentPerPackageMinor: 180 * RS,
        pricePerKgMinor: 100 * RS,
      }),
    ).toThrow(DomainError);
    expect(net.postingEnabled).toBe(false);
  });

  it("uses the commission engine on net weight, including band edges", () => {
    const prices = [
      { priceRs: 199, commissionRs: 50 },
      { priceRs: 200, commissionRs: 150 },
      { priceRs: 400, commissionRs: 150 },
      { priceRs: 401, commissionRs: 500 },
    ];
    for (const item of prices) {
      const preview = calculatePackageRulePreview({
        grossWeightHundredths: 10 * KG,
        packageQuantity: 1,
        deductionPerPackageHundredths: 0,
        rentPerPackageMinor: 0,
        pricePerKgMinor: item.priceRs * RS,
        commissionPolicy: ADR_REFERENCE_COMMISSION_POLICY,
      });
      expect(preview.commission?.commissionMinor).toBe(item.commissionRs * RS);
    }

    const atTwoHundred = calculatePackageRulePreview({
      grossWeightHundredths: 10 * KG,
      packageQuantity: 1,
      deductionPerPackageHundredths: 0,
      rentPerPackageMinor: 0,
      pricePerKgMinor: 200 * RS,
      commissionPolicy: ADR_REFERENCE_COMMISSION_POLICY,
    });
    expect(atTwoHundred.vegetableValueMinor).toBe(2000 * RS);
    expect(atTwoHundred.commission?.commissionMinor).toBe(150 * RS);
    expect(atTwoHundred.farmerEntitlementMinor).toBe(1850 * RS);

    const fractional = [19999, 20000, 40000, 40001];
    const rates = [500, 1500, 1500, 5000];
    fractional.forEach((price, index) => {
      const preview = calculatePackageRulePreview({
        grossWeightHundredths: 10 * KG,
        packageQuantity: 1,
        deductionPerPackageHundredths: 0,
        rentPerPackageMinor: 0,
        pricePerKgMinor: price,
        commissionPolicy: ADR_REFERENCE_COMMISSION_POLICY,
      });
      expect(preview.commission?.appliedRatePerKgMinor).toBe(rates[index]);
    });
  });

  it("keeps buyer rent off the farmer entitlement and shares one billing weight", () => {
    const preview = calculatePackageRulePreview({
      grossWeightHundredths: 25 * KG,
      packageQuantity: 1,
      deductionPerPackageHundredths: 4 * KG,
      rentPerPackageMinor: 180 * RS,
      pricePerKgMinor: 100 * RS,
      commissionPolicy: ADR_REFERENCE_COMMISSION_POLICY,
    });
    expect(preview.netBillingWeightHundredths).toBe(21 * KG);
    expect(preview.vegetableValueMinor).toBe(2100 * RS);
    expect(preview.buyerLineTotalMinor).toBe(2280 * RS);
    expect(preview.commission?.commissionMinor).toBe(105 * RS);
    expect(preview.farmerEntitlementMinor).toBe(1995 * RS);
    expect(preview.farmerEntitlementMinor).toBe(
      preview.vegetableValueMinor - (preview.commission?.commissionMinor ?? 0),
    );
  });

  it("rounds the bill once and marks the nearest rupee non-authoritative", () => {
    const bill = previewBuyerBillTotals([10040, 10040]);
    expect(bill.unroundedTotalMinor).toBe(20080);
    expect(bill.nearestRupeeTotalMinor).toBe(20100);
    expect(bill.roundingDifferenceMinor).toBe(20);
    expect(bill.authoritative).toBe(false);
    expect(bill.postingEnabled).toBe(false);

    expect(previewBuyerBillTotals([10049]).nearestRupeeTotalMinor).toBe(10000);
    expect(previewBuyerBillTotals([10050]).nearestRupeeTotalMinor).toBe(10100);
    expect(previewBuyerBillTotals([10051]).nearestRupeeTotalMinor).toBe(10100);
  });

  it("returns a zero net without posting it and rejects bad quantities", () => {
    const zero = calculatePackageRulePreview({
      grossWeightHundredths: 4 * KG,
      packageQuantity: 1,
      deductionPerPackageHundredths: 4 * KG,
      rentPerPackageMinor: 0,
      pricePerKgMinor: 100 * RS,
    });
    expect(zero.zeroNetWeight).toBe(true);
    expect(zero.zeroNetPostable).toBe(false);
    expect(zero.netBillingWeightHundredths).toBe(0);

    expect(() =>
      calculatePackageRulePreview({
        grossWeightHundredths: 25 * KG,
        packageQuantity: -1,
        deductionPerPackageHundredths: 0,
        rentPerPackageMinor: 0,
        pricePerKgMinor: 100 * RS,
      }),
    ).toThrow(DomainError);
  });
});
