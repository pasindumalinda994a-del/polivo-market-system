import { describe, expect, it } from "vitest";

import {
  UNSAVED_DRAFT_REFERENCE_LABEL,
  acceptedLineFromSaleDraftLine,
  activePackageTypeIdsFromRules,
  buildBuyerBillLine,
  draftHasTemporaryParty,
  filterDraftItemsByQuery,
  filterPackagesByActiveRules,
  filterTraderBillsByQuery,
  isAllowedDecimalInput,
  isAllowedWholeNumberInput,
  isTemporaryParty,
  missingPackagingRuleMessage,
  noPackagingRulesForVegetableMessage,
  packagingRulesLoadFailedMessage,
  parseManRentInput,
  mergeReopenedDraftLines,
  pickOpenWorkingDraft,
  resolveBuyerBillCloseAction,
  resolveBuyerBillEscapeAction,
  resolveDraftReferenceLabel,
  shouldBlockNumericKeyDown,
  stepDraftCarouselIndex,
  stepIsoDate,
  summarizeBuyerBillLines,
  toSaleDraftLines,
  validateGrossKgForAdvance,
  validatePackageQtyForAdvance,
  validatePriceForAdvance,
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

  it("picks any-date open draft when businessDate is null (temporary buyer)", () => {
    const picked = pickOpenWorkingDraft(
      [
        {
          id: "older-day",
          businessDate: "2026-12-07",
          lineCount: 1,
          updatedAt: "2026-12-07T04:00:00.000Z",
        },
        {
          id: "newer-other-day",
          businessDate: "2026-12-06",
          lineCount: 2,
          updatedAt: "2026-12-08T01:00:00.000Z",
        },
      ],
      null,
    );
    expect(picked?.id).toBe("newer-other-day");
  });

  it("merges reopened draft lines with pending local additions", () => {
    const base = [
      {
        lineId: "server-1",
        farmerId: "f1",
        farmerShortCode: "SU",
        farmerDisplayName: "Sunil",
        vegetableId: "v1",
        vegetableShortCode: "TV",
        vegetableDisplayName: "Tomato",
        packageTypeId: "p1",
        packageTypeShortCode: "bg1",
        packageTypeDisplayName: "Bag",
        packageQuantity: 1,
        grossWeightHundredths: 1000,
        packagingWeightHundredths: 0,
        netWeightHundredths: 1000,
        unitPricePerKgMinor: 10_000,
        rentPerPackageMinor: 0,
        totalPackagingRentMinor: 0,
        manRentMinor: 0,
        vegetableValueMinor: 100_000,
        buyerLineTotalMinor: 100_000,
      },
    ];
    const pending = [
      base[0]!,
      {
        ...base[0]!,
        lineId: "local-new",
        grossWeightHundredths: 2000,
        netWeightHundredths: 2000,
        vegetableValueMinor: 200_000,
        buyerLineTotalMinor: 200_000,
      },
    ];
    const merged = mergeReopenedDraftLines(base, pending);
    expect(merged.map((line) => line.lineId)).toEqual(["server-1", "local-new"]);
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
    // In-progress line input: ask the operator to drop that line; it never blocks closing.
    expect(
      resolveBuyerBillCloseAction({
        busy: false,
        loading: false,
        dirty: false,
        entryDirty: true,
        saleId: null,
        lineCount: 0,
      }),
    ).toBe("confirm_drop_entry");
    expect(
      resolveBuyerBillCloseAction({
        busy: false,
        loading: false,
        dirty: true,
        entryDirty: true,
        saleId: "sale-1",
        lineCount: 2,
      }),
    ).toBe("confirm_drop_entry");
    expect(
      resolveBuyerBillCloseAction({
        busy: true,
        loading: false,
        dirty: false,
        entryDirty: true,
        saleId: null,
        lineCount: 0,
      }),
    ).toBe("noop");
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

  it("decides plain Esc on Buyer Bill: dismiss drop prompt, clear unfinished line, or fall through", () => {
    // Open drop-line prompt: Esc dismisses it first.
    expect(
      resolveBuyerBillEscapeAction({
        busy: false,
        loading: false,
        entryDirty: true,
        confirmDropOpen: true,
      }),
    ).toBe("dismiss_confirm");
    // Unfinished line: Esc clears only that line.
    expect(
      resolveBuyerBillEscapeAction({
        busy: false,
        loading: false,
        entryDirty: true,
        confirmDropOpen: false,
      }),
    ).toBe("clear_entry");
    // No unfinished line: normal close path (second Esc).
    expect(
      resolveBuyerBillEscapeAction({
        busy: false,
        loading: false,
        entryDirty: false,
        confirmDropOpen: false,
      }),
    ).toBe("noop");
    // In-flight request: do not touch the entry.
    expect(
      resolveBuyerBillEscapeAction({
        busy: true,
        loading: false,
        entryDirty: true,
        confirmDropOpen: false,
      }),
    ).toBe("noop");
  });

  it("steps through recent drafts with wrap-around for ArrowRight and ArrowLeft", () => {
    expect(stepDraftCarouselIndex(null, "next", 0)).toBeNull();
    expect(stepDraftCarouselIndex(null, "prev", 0)).toBeNull();
    expect(stepDraftCarouselIndex(null, "next", 3)).toBe(0);
    expect(stepDraftCarouselIndex(0, "next", 3)).toBe(1);
    expect(stepDraftCarouselIndex(2, "next", 3)).toBe(0);
    expect(stepDraftCarouselIndex(null, "prev", 3)).toBe(2);
    expect(stepDraftCarouselIndex(0, "prev", 3)).toBe(2);
    expect(stepDraftCarouselIndex(2, "prev", 3)).toBe(1);
  });

  it("filters numeric inputs and validates Gross kg, Price / kg, and Package qty before Enter advance", () => {
    expect(isAllowedDecimalInput("")).toBe(true);
    expect(isAllowedDecimalInput("12")).toBe(true);
    expect(isAllowedDecimalInput("12.5")).toBe(true);
    expect(isAllowedDecimalInput("12.50")).toBe(true);
    expect(isAllowedDecimalInput("12.505")).toBe(false);
    expect(isAllowedDecimalInput("12a")).toBe(false);
    expect(isAllowedDecimalInput("-12")).toBe(false);
    expect(isAllowedDecimalInput("1.2.3")).toBe(false);

    expect(isAllowedWholeNumberInput("")).toBe(true);
    expect(isAllowedWholeNumberInput("5")).toBe(true);
    expect(isAllowedWholeNumberInput("5.5")).toBe(false);
    expect(isAllowedWholeNumberInput("5a")).toBe(false);

    const noMods = { ctrlKey: false, metaKey: false, altKey: false };
    expect(shouldBlockNumericKeyDown({ key: "a", ...noMods }, "", "decimal")).toBe(true);
    expect(shouldBlockNumericKeyDown({ key: "-", ...noMods }, "", "decimal")).toBe(true);
    expect(shouldBlockNumericKeyDown({ key: "5", ...noMods }, "", "decimal")).toBe(false);
    expect(shouldBlockNumericKeyDown({ key: ".", ...noMods }, "12", "decimal")).toBe(false);
    expect(shouldBlockNumericKeyDown({ key: ".", ...noMods }, "12.5", "decimal")).toBe(true);
    expect(shouldBlockNumericKeyDown({ key: ".", ...noMods }, "12", "integer")).toBe(true);
    expect(shouldBlockNumericKeyDown({ key: "Backspace", ...noMods }, "12", "integer")).toBe(false);
    expect(
      shouldBlockNumericKeyDown(
        { key: "v", ctrlKey: true, metaKey: false, altKey: false },
        "",
        "decimal",
      ),
    ).toBe(false);

    expect(validateGrossKgForAdvance("").ok).toBe(false);
    expect(validateGrossKgForAdvance("0").ok).toBe(false);
    expect(validateGrossKgForAdvance(".").ok).toBe(false);
    expect(validateGrossKgForAdvance("12.5").ok).toBe(true);

    expect(validatePriceForAdvance("").ok).toBe(false);
    expect(validatePriceForAdvance("0").ok).toBe(false);
    expect(validatePriceForAdvance("125.50").ok).toBe(true);

    expect(validatePackageQtyForAdvance("").ok).toBe(false);
    expect(validatePackageQtyForAdvance("0").ok).toBe(false);
    expect(validatePackageQtyForAdvance("1.5").ok).toBe(false);
    expect(validatePackageQtyForAdvance("3").ok).toBe(true);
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

  it("steps ISO dates across month and year boundaries without timezone drift", () => {
    expect(stepIsoDate("2026-12-10", -1)).toBe("2026-12-09");
    expect(stepIsoDate("2026-12-10", 1)).toBe("2026-12-11");
    expect(stepIsoDate("2026-03-01", -1)).toBe("2026-02-28");
    expect(stepIsoDate("2026-01-01", -1)).toBe("2025-12-31");
    expect(stepIsoDate("not-a-date", -1)).toBe("not-a-date");
  });

  it("filters open draft items by reference, buyer name, or short code", () => {
    const drafts = [
      {
        id: "d1",
        draftReference: "D-00012",
        traderDisplayName: "Kamal Perera",
        traderShortCode: "KP1",
      },
      {
        id: "d2",
        draftReference: "D-00015",
        traderDisplayName: "Nimal Silva",
        traderShortCode: "NS2",
      },
    ];
    expect(filterDraftItemsByQuery(drafts, "")).toHaveLength(2);
    expect(filterDraftItemsByQuery(drafts, "kamal")).toEqual([drafts[0]]);
    expect(filterDraftItemsByQuery(drafts, "NS2")).toEqual([drafts[1]]);
    expect(filterDraftItemsByQuery(drafts, "00012")).toEqual([drafts[0]]);
    expect(filterDraftItemsByQuery(drafts, "zzz")).toEqual([]);
  });

  it("filters finalized trader bills by bill number, buyer name, short code, or date", () => {
    const bills = [
      {
        billNumber: "B-00101",
        traderDisplayName: "Kamal Perera",
        traderShortCode: "KP1",
        businessDate: "2026-12-09",
      },
      {
        billNumber: "B-00102",
        traderDisplayName: "Nimal Silva",
        traderShortCode: "NS2",
        businessDate: "2026-12-10",
      },
    ];
    expect(filterTraderBillsByQuery(bills, "")).toHaveLength(2);
    expect(filterTraderBillsByQuery(bills, "b-00101")).toEqual([bills[0]]);
    expect(filterTraderBillsByQuery(bills, "nimal")).toEqual([bills[1]]);
    expect(filterTraderBillsByQuery(bills, "2026-12-09")).toEqual([bills[0]]);
  });
});
