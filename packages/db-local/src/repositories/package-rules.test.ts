import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { initializeNewDatabase, type LocalDatabase } from "../connection.js";
import { RevisionConflictError } from "./types.js";
import { insertPackageType, insertVegetable } from "./catalog.js";
import {
  getVegetablePackageRule,
  insertVegetablePackageRule,
  listPackageTypeVegetableRules,
  updateVegetablePackageRuleWithExpectedRevision,
} from "./package-rules.js";

const tempRoots: string[] = [];
const openLocals: LocalDatabase[] = [];

function createBoundDb(): LocalDatabase {
  const root = mkdtempSync(join(tmpdir(), "polivo-rules-"));
  tempRoots.push(root);
  const local = initializeNewDatabase(join(root, "test.sqlite"));
  openLocals.push(local);
  local.db
    .prepare(
      `INSERT INTO stall_binding (id, stall_id, tenant_id, bound_at)
       VALUES (1, 'stall-1', 'tenant-1', '2026-12-03T00:00:00.000Z')`,
    )
    .run();
  return local;
}

afterEach(() => {
  while (openLocals.length > 0) {
    openLocals.pop()?.close();
  }
  while (tempRoots.length > 0) {
    const root = tempRoots.pop();
    if (root !== undefined) {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

describe("vegetable package rules", () => {
  it("stores an explicit rule and rejects a stale revision without rewriting other rows", async () => {
    const local = createBoundDb();
    const now = "2026-12-03T00:00:00.000Z";
    const vegetable = insertVegetable(local, {
      id: "veg-1",
      stallId: "stall-1",
      shortCode: "TO",
      displayName: "Tomato",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    const packageType = insertPackageType(local, {
      id: "pkg-1",
      stallId: "stall-1",
      shortCode: "BOX",
      displayName: "Box",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    const rule = insertVegetablePackageRule(local, {
      id: "rule-1",
      stallId: "stall-1",
      vegetableId: vegetable.id,
      packageTypeId: packageType.id,
      deductionWeightHundredths: 400,
      rentPerPackageMinor: 18000,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    expect(rule.revision).toBe(1);
    expect(
      getVegetablePackageRule(local, "stall-1", vegetable.id, packageType.id)?.rentPerPackageMinor,
    ).toBe(18000);

    updateVegetablePackageRuleWithExpectedRevision(local, "stall-1", rule.id, {
      expectedRevision: 1,
      deductionWeightHundredths: 300,
      rentPerPackageMinor: 20000,
      updatedAt: now,
    });
    expect(() =>
      updateVegetablePackageRuleWithExpectedRevision(local, "stall-1", rule.id, {
        expectedRevision: 1,
        deductionWeightHundredths: 0,
        rentPerPackageMinor: 0,
        updatedAt: now,
      }),
    ).toThrow(RevisionConflictError);

    const current = getVegetablePackageRule(local, "stall-1", vegetable.id, packageType.id);
    expect(current?.deductionWeightHundredths).toBe(300);
    expect(current?.revision).toBe(2);
    const saleCount = local.db.prepare("SELECT COUNT(*) AS count FROM sales").get() as {
      count: number;
    };
    expect(saleCount.count).toBe(0);
  });

  it("lists rules for a package type across vegetables", () => {
    const local = createBoundDb();
    const now = "2026-12-03T00:00:00.000Z";
    const vegetableA = insertVegetable(local, {
      id: "veg-a",
      stallId: "stall-1",
      shortCode: "TA",
      displayName: "Tomato A",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    const vegetableB = insertVegetable(local, {
      id: "veg-b",
      stallId: "stall-1",
      shortCode: "TB",
      displayName: "Tomato B",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    const packageType = insertPackageType(local, {
      id: "pkg-1",
      stallId: "stall-1",
      shortCode: "BOX",
      displayName: "Box",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    insertVegetablePackageRule(local, {
      id: "rule-a",
      stallId: "stall-1",
      vegetableId: vegetableA.id,
      packageTypeId: packageType.id,
      deductionWeightHundredths: 100,
      rentPerPackageMinor: 1000,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    insertVegetablePackageRule(local, {
      id: "rule-b",
      stallId: "stall-1",
      vegetableId: vegetableB.id,
      packageTypeId: packageType.id,
      deductionWeightHundredths: 200,
      rentPerPackageMinor: 2000,
      isActive: false,
      createdAt: now,
      updatedAt: now,
    });
    const listed = listPackageTypeVegetableRules(local, "stall-1", packageType.id);
    expect(listed.map((rule) => rule.vegetableId).sort()).toEqual(["veg-a", "veg-b"]);
    expect(listed.find((rule) => rule.vegetableId === "veg-b")?.isActive).toBe(false);
  });
});
