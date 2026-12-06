import { describe, expect, it } from "vitest";

import {
  TEMPORARY_DRAFT_BLOCKED_MESSAGE,
  UNSAVED_DRAFT_REFERENCE_LABEL,
  blankRentNeedsConfirm,
  buildBuyerBillLine,
  isTemporaryParty,
  missingPackagingRuleMessage,
  packagingRulesLoadFailedMessage,
  resolveDraftReferenceLabel,
  summarizeBuyerBillLines,
  toSaleDraftLines,
} from "./buyer-bill-draft";

describe("buyer-bill-draft", () => {
  it("maps gross, qty, and package deduction into a Phase 22 sale line", () => {
    const built = buildBuyerBillLine({
      farmerId: "farmer-1",
      farmerShortCode: "SU",
      farmerDisplayName: "Sunil",
      vegetableId: "veg-1",
      vegetableShortCode: "CARROT",
      vegetableDisplayName: "Carrot",
      packageTypeId: "pkg-1",
      packageTypeShortCode: "BAG",
      packageTypeDisplayName: "Bag",
      quantityText: "2",
      grossWeightText: "25",
      unitPriceText: "100",
      rentText: "10",
      deductionPerPackageHundredths: 50,
      configuredRentPerPackageMinor: 1000,
    });
    expect(built.ok).toBe(true);
    if (!built.ok) {
      return;
    }
    expect(built.line.netWeightHundredths).toBe(2400);
    expect(built.line.vegetableValueMinor).toBe(240_000);
    expect(built.line.totalPackagingRentMinor).toBe(2000);
    expect(built.saleLine.weights.packagingWeightHundredths).toBe(100);
    expect(built.saleLine.weights.rows).toHaveLength(1);
    expect(built.saleLine.weights.rows[0]?.grossWeightHundredths).toBe(2500);
  });

  it("requires a second Enter confirm when rent is blank and configured rent is positive", () => {
    expect(blankRentNeedsConfirm("", 1500)).toBe(true);
    expect(blankRentNeedsConfirm("15.00", 1500)).toBe(false);
    expect(blankRentNeedsConfirm("", 0)).toBe(false);
  });

  it("blocks temporary parties from draft linkage", () => {
    expect(isTemporaryParty({ registrationClassification: "temporary" })).toBe(true);
    expect(isTemporaryParty({ registrationClassification: "permanent" })).toBe(false);
    expect(TEMPORARY_DRAFT_BLOCKED_MESSAGE).toMatch(/Temporary parties cannot be linked/);
  });

  it("names the vegetable and package and points at F5 Save rule when a packaging rule is missing", () => {
    const message = missingPackagingRuleMessage({
      vegetableShortCode: "CARROT",
      packageTypeShortCode: "BAG",
    });
    expect(message).toMatch(/CARROT \+ BAG/);
    expect(message).toMatch(/F5 Catalog/);
    expect(message).toMatch(/Save rule/);
    expect(message).toMatch(/reselect the vegetable/i);
    expect(message).not.toMatch(/Calculation path unavailable/);
  });

  it("distinguishes packaging-rule load failure from a missing rule", () => {
    expect(packagingRulesLoadFailedMessage("Host down")).toBe(
      "Could not load packaging rules. Host down",
    );
    expect(packagingRulesLoadFailedMessage()).toMatch(/catalog\.manage/);
  });

  it("summarizes lines once for nearest-rupee preview without posting", () => {
    const first = buildBuyerBillLine({
      lineId: "line-1",
      farmerId: "farmer-1",
      farmerShortCode: "SU",
      farmerDisplayName: "Sunil",
      vegetableId: "veg-1",
      vegetableShortCode: "CARROT",
      vegetableDisplayName: "Carrot",
      packageTypeId: "pkg-1",
      packageTypeShortCode: "BAG",
      packageTypeDisplayName: "Bag",
      quantityText: "1",
      grossWeightText: "1",
      unitPriceText: "100.40",
      rentText: "0",
      deductionPerPackageHundredths: 0,
      configuredRentPerPackageMinor: 0,
    });
    const second = buildBuyerBillLine({
      lineId: "line-2",
      farmerId: "farmer-1",
      farmerShortCode: "SU",
      farmerDisplayName: "Sunil",
      vegetableId: "veg-1",
      vegetableShortCode: "CARROT",
      vegetableDisplayName: "Carrot",
      packageTypeId: "pkg-1",
      packageTypeShortCode: "BAG",
      packageTypeDisplayName: "Bag",
      quantityText: "1",
      grossWeightText: "1",
      unitPriceText: "100.40",
      rentText: "0",
      deductionPerPackageHundredths: 0,
      configuredRentPerPackageMinor: 0,
    });
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) {
      return;
    }
    const summary = summarizeBuyerBillLines([first.line, second.line]);
    expect(summary.unroundedTotalMinor).toBe(20_080);
    expect(summary.nearestRupeeTotalMinor).toBe(20_100);
    expect(summary.postingEnabled).toBe(false);
    expect(summary.roundingAuthoritative).toBe(false);
    const saleLines = toSaleDraftLines([first.line, second.line]);
    expect(saleLines).toHaveLength(2);
    expect(saleLines[0]?.lineId).toBe("line-1");
  });

  it("prefers the D- draft reference over the sale id and labels unsaved drafts", () => {
    expect(
      resolveDraftReferenceLabel({ saleId: "3f9c1a2e-0000-4000-8000-000000000000", draftReference: "D-00012" }),
    ).toBe("D-00012");
    expect(
      resolveDraftReferenceLabel({ saleId: "legacy-sale-id", draftReference: null }),
    ).toBe("legacy-sale-id");
    expect(resolveDraftReferenceLabel({ saleId: null, draftReference: null })).toBe(
      UNSAVED_DRAFT_REFERENCE_LABEL,
    );
  });
});
