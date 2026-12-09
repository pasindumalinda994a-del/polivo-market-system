import { describe, expect, it } from "vitest";

import {
  UNSAVED_DRAFT_REFERENCE_LABEL,
  acceptedLineFromSaleDraftLine,
  activePackageTypeIdsFromRules,
  buildBuyerBillLine,
  draftHasTemporaryParty,
  filterPackagesByActiveRules,
  isTemporaryParty,
  missingPackagingRuleMessage,
  noPackagingRulesForVegetableMessage,
  packagingRulesLoadFailedMessage,
  parseManRentInput,
  pickOpenWorkingDraft,
  resolveBuyerBillCloseAction,
  resolveDraftReferenceLabel,
  summarizeBuyerBillLines,
  toSaleDraftLines,
} from "./buyer-bill-draft";

describe("buyer-bill-draft", () => {
  it("maps gross, qty, and package deduction into a Phase 22 sale line using configured rent", () => {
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
      deductionPerPackageHundredths: 50,
      configuredRentPerPackageMinor: 1000,
    });
    expect(built.ok).toBe(true);
    if (!built.ok) {
      return;
    }
    expect(built.line.netWeightHundredths).toBe(2400);
    expect(built.line.vegetableValueMinor).toBe(240_000);
    expect(built.line.rentPerPackageMinor).toBe(1000);
    expect(built.line.totalPackagingRentMinor).toBe(2000);
    expect(built.saleLine.weights.packagingWeightHundredths).toBe(100);
    expect(built.saleLine.weights.rows).toHaveLength(1);
    expect(built.saleLine.weights.rows[0]?.grossWeightHundredths).toBe(2500);
  });

  it("detects temporary buyer or line farmer for finalize gating", () => {
    expect(isTemporaryParty({ registrationClassification: "temporary" })).toBe(true);
    expect(isTemporaryParty({ registrationClassification: "permanent" })).toBe(false);
    expect(draftHasTemporaryParty({ registrationClassification: "temporary" }, [])).toBe(true);
    expect(draftHasTemporaryParty({ registrationClassification: "permanent" }, [])).toBe(false);
    const permanentLine = {
      lineId: "line-1",
      farmerId: "farmer-1",
      farmerShortCode: "SU",
      farmerDisplayName: "Sunil",
      farmerRegistrationClassification: "permanent" as const,
      vegetableId: "veg-1",
      vegetableShortCode: "CARROT",
      vegetableDisplayName: "Carrot",
      packageTypeId: "pkg-1",
      packageTypeShortCode: "BAG",
      packageTypeDisplayName: "Bag",
      packageQuantity: 1,
      grossWeightHundredths: 1000,
      packagingWeightHundredths: 0,
      netWeightHundredths: 1000,
      unitPricePerKgMinor: 20_000,
      rentPerPackageMinor: 0,
      totalPackagingRentMinor: 0,
      vegetableValueMinor: 200_000,
      buyerLineTotalMinor: 200_000,
    };
    expect(
      draftHasTemporaryParty({ registrationClassification: "permanent" }, [permanentLine]),
    ).toBe(false);
    expect(
      draftHasTemporaryParty({ registrationClassification: "permanent" }, [
        { ...permanentLine, farmerRegistrationClassification: "temporary" },
      ]),
    ).toBe(true);
  });

  it("preserves farmer classification on accepted temporary lines", () => {
    const built = buildBuyerBillLine({
      farmerId: "farmer-temp",
      farmerShortCode: "fg.",
      farmerDisplayName: "fg.",
      farmerRegistrationClassification: "temporary",
      vegetableId: "veg-1",
      vegetableShortCode: "CARROT",
      vegetableDisplayName: "Carrot",
      packageTypeId: "pkg-1",
      packageTypeShortCode: "BAG",
      packageTypeDisplayName: "Bag",
      quantityText: "1",
      grossWeightText: "10",
      unitPriceText: "100",
      deductionPerPackageHundredths: 0,
      configuredRentPerPackageMinor: 0,
    });
    expect(built.ok).toBe(true);
    if (!built.ok) {
      return;
    }
    expect(built.line.farmerRegistrationClassification).toBe("temporary");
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

  it("filters package choices to active rules for the selected vegetable", () => {
    const rules = [
      { packageTypeId: "pkg-bag", isActive: true },
      { packageTypeId: "pkg-box", isActive: false },
      { packageTypeId: "pkg-crate", isActive: true },
    ];
    expect([...activePackageTypeIdsFromRules(rules)].sort()).toEqual(["pkg-bag", "pkg-crate"]);
    expect(
      filterPackagesByActiveRules(
        [
          { id: "pkg-bag", shortCode: "bg1" },
          { id: "pkg-box", shortCode: "bx1" },
          { id: "pkg-crate", shortCode: "cr1" },
          { id: "pkg-other", shortCode: "ot1" },
        ],
        rules,
      ).map((item) => item.shortCode),
    ).toEqual(["bg1", "cr1"]);
  });

  it("points at F5 when the vegetable has no packaging rules yet", () => {
    const message = noPackagingRulesForVegetableMessage("TV19");
    expect(message).toMatch(/No packaging rules for TV19/);
    expect(message).toMatch(/F5 Catalog/);
    expect(message).toMatch(/Save rule/);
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
      resolveDraftReferenceLabel({
        saleId: "3f9c1a2e-0000-4000-8000-000000000000",
        draftReference: "D-00012",
      }),
    ).toBe("D-00012");
    expect(resolveDraftReferenceLabel({ saleId: "legacy-sale-id", draftReference: null })).toBe(
      "legacy-sale-id",
    );
    expect(resolveDraftReferenceLabel({ saleId: null, draftReference: null })).toBe(
      UNSAVED_DRAFT_REFERENCE_LABEL,
    );
  });

  it("picks the latest open draft with lines for the working date", () => {
    const picked = pickOpenWorkingDraft(
      [
        {
          id: "empty-later",
          businessDate: "2026-12-08",
          lineCount: 0,
          updatedAt: "2026-12-08T04:00:00.000Z",
        },
        {
          id: "lines-older",
          businessDate: "2026-12-08",
          lineCount: 2,
          updatedAt: "2026-12-08T02:00:00.000Z",
        },
        {
          id: "lines-newer",
          businessDate: "2026-12-08",
          lineCount: 1,
          updatedAt: "2026-12-08T03:00:00.000Z",
        },
        {
          id: "other-day",
          businessDate: "2026-12-07",
          lineCount: 4,
          updatedAt: "2026-12-08T05:00:00.000Z",
        },
      ],
      "2026-12-08",
    );
    expect(picked?.id).toBe("lines-newer");
    expect(
      pickOpenWorkingDraft(
        [
          {
            id: "empty-a",
            businessDate: "2026-12-08",
            lineCount: 0,
            updatedAt: "2026-12-08T01:00:00.000Z",
          },
          {
            id: "empty-b",
            businessDate: "2026-12-08",
            lineCount: 0,
            updatedAt: "2026-12-08T02:00:00.000Z",
          },
        ],
        "2026-12-08",
      )?.id,
    ).toBe("empty-b");
    expect(pickOpenWorkingDraft([], "2026-12-08")).toBeNull();
  });

  it("decides F10 / Back close action across blank, unchanged, buyer-only, and dirty states", () => {
    expect(
      resolveBuyerBillCloseAction({
        busy: true,
        loading: false,
        dirty: false,
        entryDirty: false,
        saleId: null,
        lineCount: 0,
      }),
    ).toBe("noop");
    expect(
      resolveBuyerBillCloseAction({
        busy: false,
        loading: true,
        dirty: false,
        entryDirty: false,
        saleId: "sale-1",
        lineCount: 0,
      }),
    ).toBe("noop");
    // Fresh blank popup: close directly without error or save.
    expect(
      resolveBuyerBillCloseAction({
        busy: false,
        loading: false,
        dirty: false,
        entryDirty: false,
        saleId: null,
        lineCount: 0,
      }),
    ).toBe("close_directly");
    // Reopened existing draft with no changes: close directly without redundant PUT.
    expect(
      resolveBuyerBillCloseAction({
        busy: false,
        loading: false,
        dirty: false,
        entryDirty: false,
        saleId: "sale-1",
        lineCount: 2,
      }),
    ).toBe("close_directly");
    // Buyer picked, zero lines, no saved draft yet: close directly (no empty 0-line draft).
    expect(
      resolveBuyerBillCloseAction({
        busy: false,
        loading: false,
        dirty: true,
        entryDirty: false,
        saleId: null,
        lineCount: 0,
      }),
    ).toBe("close_directly");
    // In-progress line input: route through save validation so input is not silently discarded.
    expect(
      resolveBuyerBillCloseAction({
        busy: false,
        loading: false,
        dirty: false,
        entryDirty: true,
        saleId: null,
        lineCount: 0,
      }),
    ).toBe("save_and_close");
    // Existing draft modified (e.g. buyer cleared or lines edited): validate and save.
    expect(
      resolveBuyerBillCloseAction({
        busy: false,
        loading: false,
        dirty: true,
        entryDirty: false,
        saleId: "sale-1",
        lineCount: 0,
      }),
    ).toBe("save_and_close");
    // Unsaved accepted lines: save durably before closing.
    expect(
      resolveBuyerBillCloseAction({
        busy: false,
        loading: false,
        dirty: true,
        entryDirty: false,
        saleId: null,
        lineCount: 1,
      }),
    ).toBe("save_and_close");
  });

  it("parses bill-level man rent input and subtracts it from net buyer total", () => {
    expect(parseManRentInput("")).toEqual({ ok: true, amountMinor: 0 });
    expect(parseManRentInput("  ")).toEqual({ ok: true, amountMinor: 0 });
    expect(parseManRentInput("150")).toEqual({ ok: true, amountMinor: 15_000 });
    expect(parseManRentInput("150.50")).toEqual({ ok: true, amountMinor: 15_050 });
    expect(parseManRentInput("-10").ok).toBe(false);
    expect(parseManRentInput("abc").ok).toBe(false);

    const line = buildBuyerBillLine({
      lineId: "line-mr",
      farmerId: "f1",
      farmerShortCode: "F1",
      farmerDisplayName: "Farmer One",
      vegetableId: "v1",
      vegetableShortCode: "V1",
      vegetableDisplayName: "Carrot",
      packageTypeId: "p1",
      packageTypeShortCode: "BG",
      packageTypeDisplayName: "Bag",
      quantityText: "1",
      grossWeightText: "10",
      unitPriceText: "100",
      manRentText: "150",
      deductionPerPackageHundredths: 0,
      configuredRentPerPackageMinor: 0,
    });
    expect(line.ok).toBe(true);
    if (!line.ok) {
      return;
    }
    expect(line.line.manRentMinor).toBe(15_000);
    expect(line.line.buyerLineTotalMinor).toBe(85_000);
    const summary = summarizeBuyerBillLines([line.line]);
    expect(summary.vegetableSubtotalMinor).toBe(100_000);
    expect(summary.manRentMinor).toBe(15_000);
    expect(summary.netBuyerTotalMinor).toBe(85_000);

    const tooHigh = buildBuyerBillLine({
      lineId: "line-mr-high",
      farmerId: "f1",
      farmerShortCode: "F1",
      farmerDisplayName: "Farmer One",
      vegetableId: "v1",
      vegetableShortCode: "V1",
      vegetableDisplayName: "Carrot",
      packageTypeId: "p1",
      packageTypeShortCode: "BG",
      packageTypeDisplayName: "Bag",
      quantityText: "1",
      grossWeightText: "10",
      unitPriceText: "100",
      manRentText: "1500",
      deductionPerPackageHundredths: 0,
      configuredRentPerPackageMinor: 0,
    });
    expect(tooHigh.ok).toBe(false);
  });

  it("preserves packageQuantity, packaging rent, man rent, and netBuyerTotalMinor across draft reopen round-trip", () => {
    const built = buildBuyerBillLine({
      lineId: "line-pkg-rent",
      farmerId: "f1",
      farmerShortCode: "F1",
      farmerDisplayName: "Farmer One",
      vegetableId: "v1",
      vegetableShortCode: "V1",
      vegetableDisplayName: "Tomato",
      packageTypeId: "p1",
      packageTypeShortCode: "BX",
      packageTypeDisplayName: "Tomato Box",
      quantityText: "3",
      grossWeightText: "75",
      unitPriceText: "100",
      manRentText: "100",
      deductionPerPackageHundredths: 400,
      configuredRentPerPackageMinor: 18_000,
    });
    expect(built.ok).toBe(true);
    if (!built.ok) {
      return;
    }
    // 75 - 12 = 63 kg * 100 = 630,000; pkg rent = 3 * 18,000 = 54,000; man rent = 10,000 -> 674,000.
    expect(built.line.packageQuantity).toBe(3);
    expect(built.line.netWeightHundredths).toBe(6_300);
    expect(built.line.vegetableValueMinor).toBe(630_000);
    expect(built.line.totalPackagingRentMinor).toBe(54_000);
    expect(built.line.manRentMinor).toBe(10_000);
    expect(built.line.buyerLineTotalMinor).toBe(674_000);

    const summaryBefore = summarizeBuyerBillLines([built.line]);
    expect(summaryBefore.packageCount).toBe(3);
    expect(summaryBefore.packagingRentMinor).toBe(54_000);
    expect(summaryBefore.manRentMinor).toBe(10_000);
    expect(summaryBefore.netBuyerTotalMinor).toBe(674_000);

    const [payload] = toSaleDraftLines([built.line]);
    expect(payload?.packageQuantity).toBe(3);
    expect(payload?.rentPerPackageMinor).toBe(18_000);

    // Simulate GET /sales/drafts/:id reopen from stall-service.
    const reopened = acceptedLineFromSaleDraftLine(
      {
        lineId: built.line.lineId,
        lineOrder: 1,
        farmerId: built.line.farmerId,
        vegetableId: built.line.vegetableId,
        packageTypeId: built.line.packageTypeId,
        unitPricePerKgMinor: built.line.unitPricePerKgMinor,
        packagingWeightHundredths: built.line.packagingWeightHundredths,
        packageQuantity: 3,
        rentPerPackageMinor: 18_000,
        packagingRentMinor: 54_000,
        manRentMinor: 10_000,
        weights: [{ rowKey: "w0", grossWeightHundredths: 7_500 }],
        notes: null,
      },
      {
        farmerShortCode: "F1",
        farmerDisplayName: "Farmer One",
        vegetableShortCode: "V1",
        vegetableDisplayName: "Tomato",
        packageTypeShortCode: "BX",
        packageTypeDisplayName: "Tomato Box",
      },
    );
    expect(reopened.packageQuantity).toBe(3);
    expect(reopened.netWeightHundredths).toBe(6_300);
    expect(reopened.rentPerPackageMinor).toBe(18_000);
    expect(reopened.totalPackagingRentMinor).toBe(54_000);
    expect(reopened.manRentMinor).toBe(10_000);
    expect(reopened.buyerLineTotalMinor).toBe(674_000);

    const summaryAfter = summarizeBuyerBillLines([reopened]);
    expect(summaryAfter.packageCount).toBe(3);
    expect(summaryAfter.packagingRentMinor).toBe(54_000);
    expect(summaryAfter.netBuyerTotalMinor).toBe(674_000);
  });
});
