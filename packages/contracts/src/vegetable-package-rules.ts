import { z } from "zod";

import { nonNegativeMoneyMinorSchema, weightHundredthsSchema } from "./financial.js";
import { absoluteTimestampSchema, opaqueIdSchema } from "./primitives.js";
import { catalogRevisionSchema } from "./vegetables.js";

export const vegetablePackageRuleRecordSchema = z.strictObject({
  id: opaqueIdSchema,
  vegetableId: opaqueIdSchema,
  packageTypeId: opaqueIdSchema,
  deductionWeightHundredths: weightHundredthsSchema,
  rentPerPackageMinor: nonNegativeMoneyMinorSchema,
  isActive: z.boolean(),
  revision: catalogRevisionSchema,
  createdAt: absoluteTimestampSchema,
  updatedAt: absoluteTimestampSchema,
});

export type VegetablePackageRuleDto = z.infer<typeof vegetablePackageRuleRecordSchema>;

export const saveVegetablePackageRuleRequestSchema = z.strictObject({
  /** Null creates the rule. A number updates that revision. */
  expectedRevision: catalogRevisionSchema.nullable(),
  deductionWeightHundredths: weightHundredthsSchema,
  rentPerPackageMinor: nonNegativeMoneyMinorSchema,
});

export type SaveVegetablePackageRuleRequest = z.infer<typeof saveVegetablePackageRuleRequestSchema>;

export const vegetablePackageRuleStatusSchema = z.enum(["active", "inactive"]);

export const changeVegetablePackageRuleStatusRequestSchema = z.strictObject({
  expectedRevision: catalogRevisionSchema,
  status: vegetablePackageRuleStatusSchema,
});

export type ChangeVegetablePackageRuleStatusRequest = z.infer<
  typeof changeVegetablePackageRuleStatusRequestSchema
>;

export const listVegetablePackageRulesResponseSchema = z.strictObject({
  items: z.array(vegetablePackageRuleRecordSchema),
});

export type ListVegetablePackageRulesResponse = z.infer<
  typeof listVegetablePackageRulesResponseSchema
>;

export const VEGETABLE_PACKAGE_RULE_EVENT_SCHEMA_VERSION = "1";
export const VEGETABLE_PACKAGE_RULE_SAVED_EVENT_TYPE = "polivo.vegetable_package_rule.saved";
export const VEGETABLE_PACKAGE_RULE_STATUS_CHANGED_EVENT_TYPE =
  "polivo.vegetable_package_rule.status_changed";

export const vegetablePackageRuleEventPayloadSchema = z.strictObject({
  rule: vegetablePackageRuleRecordSchema,
  previous: vegetablePackageRuleRecordSchema.nullable(),
  stallId: opaqueIdSchema,
});

export type VegetablePackageRuleEventPayload = z.infer<
  typeof vegetablePackageRuleEventPayloadSchema
>;

export const catalogCalculationPreviewRequestSchema = z.strictObject({
  vegetableId: opaqueIdSchema,
  packageTypeId: opaqueIdSchema,
  grossWeightHundredths: weightHundredthsSchema,
  packageQuantity: z.number().int().nonnegative().safe().max(200),
  pricePerKgMinor: nonNegativeMoneyMinorSchema,
  expectedRuleRevision: catalogRevisionSchema,
});

export type CatalogCalculationPreviewRequest = z.infer<
  typeof catalogCalculationPreviewRequestSchema
>;

export const catalogCalculationCommissionSchema = z.strictObject({
  policyId: z.string().min(1).max(128),
  versionId: z.string().min(1).max(128),
  bandId: z.string().min(1).max(128),
  appliedRatePerKgMinor: nonNegativeMoneyMinorSchema,
  commissionMinor: nonNegativeMoneyMinorSchema,
  farmerEntitlementMinor: z.number().int().safe(),
});

export const catalogCalculationPreviewResponseSchema = z.strictObject({
  grossWeightHundredths: weightHundredthsSchema,
  packageQuantity: z.number().int().nonnegative().safe(),
  deductionPerPackageHundredths: weightHundredthsSchema,
  totalWeightDeductionHundredths: weightHundredthsSchema,
  netBillingWeightHundredths: weightHundredthsSchema,
  pricePerKgMinor: nonNegativeMoneyMinorSchema,
  vegetableValueMinor: nonNegativeMoneyMinorSchema,
  rentPerPackageMinor: nonNegativeMoneyMinorSchema,
  totalPackagingRentMinor: nonNegativeMoneyMinorSchema,
  buyerLineTotalMinor: nonNegativeMoneyMinorSchema,
  unroundedBuyerTotalMinor: nonNegativeMoneyMinorSchema,
  nearestRupeeTotalMinor: nonNegativeMoneyMinorSchema,
  roundingDifferenceMinor: z.number().int().safe(),
  roundingAuthoritative: z.literal(false),
  roundingRuleId: z.literal("nearest_rupee_half_up_proposal_v1"),
  postingEnabled: z.literal(false),
  zeroNetWeight: z.boolean(),
  zeroNetPostable: z.literal(false),
  ruleId: opaqueIdSchema,
  ruleRevision: catalogRevisionSchema,
  commissionAvailability: z.enum(["included", "not_authorized", "no_active_policy"]),
  commission: catalogCalculationCommissionSchema.nullable(),
});

export type CatalogCalculationPreviewResponse = z.infer<
  typeof catalogCalculationPreviewResponseSchema
>;
