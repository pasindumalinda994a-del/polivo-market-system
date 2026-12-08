import { describe, expect, it } from "vitest";

import {
  buildRuleDraftsFromRules,
  buildVegetableRuleDraftsFromRules,
  configuredPackageRuleCount,
  configuredPeers,
  configuredVegetableRuleCount,
  formatPackagesWithRulesLabel,
  peersWithoutActiveRule,
  sortPackageTypesByRuleStatus,
  sortVegetablesByRuleStatus,
} from "./vegetable-package-rule-ui";

describe("vegetable-package-rule-ui", () => {
  it("rebuilds drafts from the loaded vegetable only (no merge / no leak)", () => {
    const drafts = buildRuleDraftsFromRules(
      [
        {
          packageTypeId: "pkg-bag",
          deductionWeightHundredths: 200,
          rentPerPackageMinor: 10_000,
        },
        {
          packageTypeId: "pkg-inactive",
          deductionWeightHundredths: 100,
          rentPerPackageMinor: 500,
          isActive: false,
        },
      ],
      {
        weight: (hundredths) => `${(hundredths / 100).toFixed(2)}`,
        money: (minor) => `${(minor / 100).toFixed(2)}`,
      },
    );
    expect(drafts).toEqual({
      "pkg-bag": { deduction: "2.00", rent: "100.00" },
    });
    expect(drafts["pkg-box"]).toBeUndefined();
    expect(drafts["pkg-inactive"]).toBeUndefined();
  });

  it("builds packaging-side drafts keyed by vegetable", () => {
    const drafts = buildVegetableRuleDraftsFromRules(
      [
        {
          vegetableId: "veg-a",
          deductionWeightHundredths: 50,
          rentPerPackageMinor: 1500,
        },
      ],
      {
        weight: (hundredths) => `${(hundredths / 100).toFixed(2)}`,
        money: (minor) => `${(minor / 100).toFixed(2)}`,
      },
    );
    expect(drafts).toEqual({
      "veg-a": { deduction: "0.50", rent: "15.00" },
    });
  });

  it("sorts saved package rules before missing rows", () => {
    const sorted = sortPackageTypesByRuleStatus(
      [
        { id: "pkg-missing", shortCode: "zz" },
        { id: "pkg-saved", shortCode: "aa" },
        { id: "pkg-other-missing", shortCode: "mm" },
      ],
      [{ packageTypeId: "pkg-saved" }],
    );
    expect(sorted.map((item) => item.id)).toEqual([
      "pkg-saved",
      "pkg-missing",
      "pkg-other-missing",
    ]);
  });

  it("sorts saved vegetable rules before missing on packaging side", () => {
    const sorted = sortVegetablesByRuleStatus(
      [{ id: "veg-b" }, { id: "veg-a" }, { id: "veg-c" }],
      [
        { vegetableId: "veg-a", isActive: true },
        { vegetableId: "veg-c", isActive: false },
      ],
    );
    expect(sorted.map((item) => item.id)).toEqual(["veg-a", "veg-b", "veg-c"]);
  });

  it("counts configured rules against all package types", () => {
    expect(
      configuredPackageRuleCount(4, [
        { packageTypeId: "a" },
        { packageTypeId: "b", isActive: false },
        { packageTypeId: "a" },
      ]),
    ).toEqual({ configured: 1, total: 4 });
    expect(
      configuredVegetableRuleCount(3, [
        { vegetableId: "v1", isActive: true },
        { vegetableId: "v2", isActive: false },
      ]),
    ).toEqual({ configured: 1, total: 3 });
  });

  it("formats the F10 packages-with-rules hint", () => {
    expect(formatPackagesWithRulesLabel([])).toBeNull();
    expect(formatPackagesWithRulesLabel([{ shortCode: "bg1" }, { shortCode: "bx1" }])).toBe(
      "Packages with rules: bg1, bx1",
    );
  });

  it("lists configured peers and peers without an active rule for add controls", () => {
    const peers = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const rules = [
      { packageTypeId: "a", isActive: true },
      { packageTypeId: "b", isActive: false },
    ];
    expect(configuredPeers(peers, rules, "packageTypeId").map((item) => item.id)).toEqual(["a"]);
    expect(peersWithoutActiveRule(peers, rules, "packageTypeId").map((item) => item.id)).toEqual([
      "b",
      "c",
    ]);
    expect(
      peersWithoutActiveRule(peers, rules, "packageTypeId", ["c"]).map((item) => item.id),
    ).toEqual(["b"]);
  });
});
