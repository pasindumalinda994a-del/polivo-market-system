import { mapVegetablePackageRuleRow, type VegetablePackageRuleRecord } from "../mapping/records.js";
import { RevisionConflictError, type DbExecutor } from "./types.js";

const RULE_COLUMNS = `id, stall_id, vegetable_id, package_type_id, deduction_weight_hundredths,
  rent_per_package_minor, is_active, revision, created_at, updated_at`;

export function getVegetablePackageRuleById(
  executor: DbExecutor,
  stallId: string,
  ruleId: string,
): VegetablePackageRuleRecord | null {
  const row = executor.db
    .prepare(
      `SELECT ${RULE_COLUMNS}
       FROM vegetable_package_rules
       WHERE id = ? AND stall_id = ?`,
    )
    .get(ruleId, stallId) as Record<string, unknown> | undefined;
  if (row === undefined) {
    return null;
  }
  return mapVegetablePackageRuleRow(row);
}

export function getVegetablePackageRule(
  executor: DbExecutor,
  stallId: string,
  vegetableId: string,
  packageTypeId: string,
): VegetablePackageRuleRecord | null {
  const row = executor.db
    .prepare(
      `SELECT ${RULE_COLUMNS}
       FROM vegetable_package_rules
       WHERE stall_id = ? AND vegetable_id = ? AND package_type_id = ?`,
    )
    .get(stallId, vegetableId, packageTypeId) as Record<string, unknown> | undefined;
  if (row === undefined) {
    return null;
  }
  return mapVegetablePackageRuleRow(row);
}

export function listVegetablePackageRules(
  executor: DbExecutor,
  stallId: string,
  vegetableId: string,
): VegetablePackageRuleRecord[] {
  const rows = executor.db
    .prepare(
      `SELECT ${RULE_COLUMNS}
       FROM vegetable_package_rules
       WHERE stall_id = ? AND vegetable_id = ?
       ORDER BY package_type_id ASC
       LIMIT 200`,
    )
    .all(stallId, vegetableId) as Record<string, unknown>[];
  return rows.map((row) => mapVegetablePackageRuleRow(row));
}

/** Rules for one package type across vegetables (F5 Packaging-side editor). */
export function listPackageTypeVegetableRules(
  executor: DbExecutor,
  stallId: string,
  packageTypeId: string,
): VegetablePackageRuleRecord[] {
  const rows = executor.db
    .prepare(
      `SELECT ${RULE_COLUMNS}
       FROM vegetable_package_rules
       WHERE stall_id = ? AND package_type_id = ?
       ORDER BY vegetable_id ASC
       LIMIT 200`,
    )
    .all(stallId, packageTypeId) as Record<string, unknown>[];
  return rows.map((row) => mapVegetablePackageRuleRow(row));
}

export type InsertVegetablePackageRuleInput = {
  id: string;
  stallId: string;
  vegetableId: string;
  packageTypeId: string;
  deductionWeightHundredths: number;
  rentPerPackageMinor: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export function insertVegetablePackageRule(
  executor: DbExecutor,
  input: InsertVegetablePackageRuleInput,
): VegetablePackageRuleRecord {
  executor.db
    .prepare(
      `INSERT INTO vegetable_package_rules (
         id, stall_id, vegetable_id, package_type_id, deduction_weight_hundredths,
         rent_per_package_minor, is_active, revision, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    )
    .run(
      input.id,
      input.stallId,
      input.vegetableId,
      input.packageTypeId,
      input.deductionWeightHundredths,
      input.rentPerPackageMinor,
      input.isActive ? 1 : 0,
      input.createdAt,
      input.updatedAt,
    );
  const created = getVegetablePackageRuleById(executor, input.stallId, input.id);
  if (created === null) {
    throw new Error("Vegetable package rule insert did not persist.");
  }
  return created;
}

export type VegetablePackageRuleUpdate = {
  expectedRevision: number;
  deductionWeightHundredths: number;
  rentPerPackageMinor: number;
  updatedAt: string;
};

export function updateVegetablePackageRuleWithExpectedRevision(
  executor: DbExecutor,
  stallId: string,
  ruleId: string,
  update: VegetablePackageRuleUpdate,
): number {
  const result = executor.db
    .prepare(
      `UPDATE vegetable_package_rules
       SET deduction_weight_hundredths = ?,
           rent_per_package_minor = ?,
           revision = revision + 1,
           updated_at = ?
       WHERE id = ? AND stall_id = ? AND revision = ?`,
    )
    .run(
      update.deductionWeightHundredths,
      update.rentPerPackageMinor,
      update.updatedAt,
      ruleId,
      stallId,
      update.expectedRevision,
    );
  if (result.changes !== 1) {
    throw new RevisionConflictError();
  }
  return update.expectedRevision + 1;
}

export function setVegetablePackageRuleActiveWithExpectedRevision(
  executor: DbExecutor,
  stallId: string,
  ruleId: string,
  update: { expectedRevision: number; isActive: boolean; updatedAt: string },
): number {
  const result = executor.db
    .prepare(
      `UPDATE vegetable_package_rules
       SET is_active = ?, revision = revision + 1, updated_at = ?
       WHERE id = ? AND stall_id = ? AND revision = ?`,
    )
    .run(update.isActive ? 1 : 0, update.updatedAt, ruleId, stallId, update.expectedRevision);
  if (result.changes !== 1) {
    throw new RevisionConflictError();
  }
  return update.expectedRevision + 1;
}
