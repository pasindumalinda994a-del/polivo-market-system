import { z } from "zod";

import { nonNegativeMoneyMinorSchema } from "./financial.js";
import {
  PAGINATION_DEFAULT_LIMIT,
  paginationCursorSchema,
  paginationLimitQuerySchema,
} from "./pagination.js";
import { absoluteTimestampSchema, calendarDateSchema, opaqueIdSchema } from "./primitives.js";

export const RETURN_REASON_MAX_LENGTH = 500;

export const returnModeSchema = z.enum(["buyer", "farmer"]);
export type ReturnModeDto = z.infer<typeof returnModeSchema>;

export const returnQuantityBasisSchema = z.enum(["billing_weight"]);
export type ReturnQuantityBasisDto = z.infer<typeof returnQuantityBasisSchema>;

export const excessSettlementChoiceSchema = z.enum(["refund_now", "retain_credit"]);
export type ExcessSettlementChoiceDto = z.infer<typeof excessSettlementChoiceSchema>;

export const returnEligibilityCodeSchema = z.enum([
  "allowed",
  "blocked_not_finalized",
  "blocked_cancelled",
  "blocked_superseded",
  "blocked_corrected_use_replacement",
  "blocked_missing_snapshot",
  "blocked_temporary_party",
  "blocked_unsupported",
  "blocked_decision_01",
  "blocked_decision_04",
  "blocked_decision_06",
  "blocked_decision_07",
]);
export type ReturnEligibilityCodeDto = z.infer<typeof returnEligibilityCodeSchema>;

export const returnCommitBlockerSchema = z.enum([
  "decision_01_capability",
  "decision_04_farmer_overpayment",
  "decision_06_returned_stock",
  "decision_07_refund_and_return_credit",
]);
export type ReturnCommitBlockerDto = z.infer<typeof returnCommitBlockerSchema>;

export const returnPreviewFingerprintSchema = z
  .string()
  .regex(/^[a-f0-9]{64}$/, "Preview fingerprint must be a SHA-256 hex digest");

export const returnReasonSchema = z
  .string()
  .trim()
  .min(1)
  .max(RETURN_REASON_MAX_LENGTH);

export const weightHundredthsSchema = z.number().int().safe().nonnegative();
export const positiveWeightHundredthsSchema = z.number().int().safe().positive();

export const searchReturnSourcesQuerySchema = z.strictObject({
  query: z.string().trim().min(1).max(128).optional(),
  billNumber: z.string().trim().min(1).max(64).optional(),
  partyQuery: z.string().trim().min(1).max(128).optional(),
  businessDateFrom: calendarDateSchema.optional(),
  businessDateTo: calendarDateSchema.optional(),
  returnMode: returnModeSchema.optional(),
  limit: paginationLimitQuerySchema.default(PAGINATION_DEFAULT_LIMIT),
  cursor: paginationCursorSchema.optional(),
});
export type SearchReturnSourcesQuery = z.infer<typeof searchReturnSourcesQuerySchema>;

export const returnSourceLineSchema = z.strictObject({
  saleLineId: opaqueIdSchema,
  saleId: opaqueIdSchema,
  traderBillId: opaqueIdSchema.nullable(),
  traderBillNumber: z.string().nullable(),
  farmerBillId: opaqueIdSchema.nullable(),
  farmerBillNumber: z.string().nullable(),
  traderId: opaqueIdSchema.nullable(),
  traderCode: z.string().nullable(),
  traderDisplayName: z.string().nullable(),
  farmerId: opaqueIdSchema.nullable(),
  farmerCode: z.string().nullable(),
  farmerDisplayName: z.string().nullable(),
  vegetableId: opaqueIdSchema,
  vegetableCode: z.string().nullable(),
  vegetableDisplayName: z.string().nullable(),
  businessDate: calendarDateSchema,
  correctionStatus: z.enum(["active", "reversed", "superseded"]),
  soldWeightHundredths: weightHundredthsSchema,
  previouslyReturnedHundredths: weightHundredthsSchema,
  remainingReturnableHundredths: weightHundredthsSchema,
  originalUnitPricePerKgMinor: nonNegativeMoneyMinorSchema,
  originalCommissionRatePerKgMinor: nonNegativeMoneyMinorSchema,
  sourceBillOutstandingMinor: nonNegativeMoneyMinorSchema,
  eligibilityCode: returnEligibilityCodeSchema,
  eligibilityMessage: z.string().min(1),
});
export type ReturnSourceLineDto = z.infer<typeof returnSourceLineSchema>;

export const searchReturnSourcesResponseSchema = z.strictObject({
  items: z.array(returnSourceLineSchema),
  nextCursor: paginationCursorSchema.nullable(),
  totalCount: z.number().int().nonnegative(),
});
export type SearchReturnSourcesResponse = z.infer<typeof searchReturnSourcesResponseSchema>;

export const returnSourceDetailSchema = returnSourceLineSchema.extend({
  sourceRevision: z.number().int().positive(),
  packagingRentMinor: nonNegativeMoneyMinorSchema,
  lineSaleAmountMinor: nonNegativeMoneyMinorSchema.nullable(),
  traderPaysMinor: nonNegativeMoneyMinorSchema.nullable(),
  farmerReceivesMinor: nonNegativeMoneyMinorSchema.nullable(),
  appliedCommissionAmountMinor: nonNegativeMoneyMinorSchema.nullable(),
});
export type ReturnSourceDetailDto = z.infer<typeof returnSourceDetailSchema>;

export const returnableQuantityResponseSchema = z.strictObject({
  saleLineId: opaqueIdSchema,
  soldWeightHundredths: weightHundredthsSchema,
  previouslyReturnedHundredths: weightHundredthsSchema,
  remainingReturnableHundredths: weightHundredthsSchema,
  quantityBasis: returnQuantityBasisSchema,
});
export type ReturnableQuantityResponse = z.infer<typeof returnableQuantityResponseSchema>;

export const returnImpactPreviewSchema = z.strictObject({
  returnedWeightHundredths: positiveWeightHundredthsSchema,
  remainingReturnableAfterHundredths: weightHundredthsSchema,
  grossReturnValueMinor: nonNegativeMoneyMinorSchema,
  commissionReductionMinor: nonNegativeMoneyMinorSchema,
  farmerEntitlementPortionMinor: nonNegativeMoneyMinorSchema,
  debtReductionMinor: nonNegativeMoneyMinorSchema,
  remainingOutstandingMinor: nonNegativeMoneyMinorSchema,
  excessMinor: nonNegativeMoneyMinorSchema,
  excessSettlementRequired: z.boolean(),
  packagingRentRefundedMinor: z.literal(0),
});
export type ReturnImpactPreviewDto = z.infer<typeof returnImpactPreviewSchema>;

export const returnPreviewRequestSchema = z.strictObject({
  sourceSaleLineId: opaqueIdSchema,
  returnMode: returnModeSchema,
  returnedWeightHundredths: positiveWeightHundredthsSchema,
  quantityBasis: returnQuantityBasisSchema.default("billing_weight"),
  reason: returnReasonSchema,
  excessSettlementChoice: excessSettlementChoiceSchema.nullable().optional(),
  physicalGoodsReceived: z.boolean(),
  lossReason: returnReasonSchema.nullable().optional(),
  expectedSourceRevision: z.number().int().positive(),
});
export type ReturnPreviewRequest = z.infer<typeof returnPreviewRequestSchema>;

export const returnPreviewResponseSchema = z.strictObject({
  source: returnSourceDetailSchema,
  impact: returnImpactPreviewSchema,
  previewFingerprint: returnPreviewFingerprintSchema,
  commitAllowed: z.literal(false),
  commitBlockers: z.array(returnCommitBlockerSchema).min(1),
  commitBlockedMessage: z.string().min(1),
  excessSettlementChoice: excessSettlementChoiceSchema.nullable(),
  physicalGoodsReceived: z.boolean(),
  lossReason: z.string().nullable(),
  resaleDisposalDeferredToPhase: z.literal("43K"),
});
export type ReturnPreviewResponse = z.infer<typeof returnPreviewResponseSchema>;

export const returnCommitRequestSchema = z.strictObject({
  sourceSaleLineId: opaqueIdSchema,
  returnMode: returnModeSchema,
  returnedWeightHundredths: positiveWeightHundredthsSchema,
  quantityBasis: returnQuantityBasisSchema.default("billing_weight"),
  reason: returnReasonSchema,
  excessSettlementChoice: excessSettlementChoiceSchema.nullable().optional(),
  physicalGoodsReceived: z.boolean(),
  lossReason: returnReasonSchema.nullable().optional(),
  expectedSourceRevision: z.number().int().positive(),
  previewFingerprint: returnPreviewFingerprintSchema,
  operationId: opaqueIdSchema,
});
export type ReturnCommitRequest = z.infer<typeof returnCommitRequestSchema>;

export const returnCommitBlockedResponseSchema = z.strictObject({
  committed: z.literal(false),
  operationId: opaqueIdSchema,
  commitBlockers: z.array(returnCommitBlockerSchema).min(1),
  message: z.string().min(1),
});
export type ReturnCommitBlockedResponse = z.infer<typeof returnCommitBlockedResponseSchema>;

export const returnHistoryItemSchema = z.strictObject({
  returnId: opaqueIdSchema,
  operationId: opaqueIdSchema,
  sourceSaleLineId: opaqueIdSchema,
  traderBillNumber: z.string().nullable(),
  farmerBillNumber: z.string().nullable(),
  returnedWeightHundredths: positiveWeightHundredthsSchema,
  grossReturnValueMinor: nonNegativeMoneyMinorSchema,
  commissionReductionMinor: nonNegativeMoneyMinorSchema,
  returnLotId: opaqueIdSchema.nullable(),
  recordedAt: absoluteTimestampSchema,
  businessDate: calendarDateSchema,
  reason: z.string().min(1),
  status: z.literal("committed"),
});
export type ReturnHistoryItemDto = z.infer<typeof returnHistoryItemSchema>;

export const listReturnHistoryQuerySchema = z.strictObject({
  sourceSaleLineId: opaqueIdSchema.optional(),
  saleId: opaqueIdSchema.optional(),
  traderBillId: opaqueIdSchema.optional(),
  limit: paginationLimitQuerySchema.default(PAGINATION_DEFAULT_LIMIT),
  cursor: paginationCursorSchema.optional(),
});
export type ListReturnHistoryQuery = z.infer<typeof listReturnHistoryQuerySchema>;

export const listReturnHistoryResponseSchema = z.strictObject({
  items: z.array(returnHistoryItemSchema),
  nextCursor: paginationCursorSchema.nullable(),
  totalCount: z.number().int().nonnegative(),
});
export type ListReturnHistoryResponse = z.infer<typeof listReturnHistoryResponseSchema>;

export const costBasisStatusSchema = z.enum(["undetermined", "approved", "unresolved"]);
export type CostBasisStatusDto = z.infer<typeof costBasisStatusSchema>;

export const returnLotPresentationStatusSchema = z.enum([
  "available",
  "partially_resold",
  "partially_disposed",
  "exhausted",
  "restricted",
  "cost_basis_unresolved",
]);
export type ReturnLotPresentationStatusDto = z.infer<typeof returnLotPresentationStatusSchema>;

export const saleTypeSchema = z.enum(["normal", "returned_stock_resale"]);
export type SaleTypeDto = z.infer<typeof saleTypeSchema>;

export const refundMethodSchema = z.enum(["cash"]);
export type RefundMethodDto = z.infer<typeof refundMethodSchema>;

export const phase43KCommitBlockerSchema = returnCommitBlockerSchema;
export type Phase43KCommitBlockerDto = z.infer<typeof phase43KCommitBlockerSchema>;

export const returnLotDetailSchema = z.strictObject({
  returnLotId: opaqueIdSchema,
  physicalReturnId: opaqueIdSchema,
  operationId: opaqueIdSchema,
  sourceSaleLineId: opaqueIdSchema,
  vegetableId: opaqueIdSchema,
  vegetableCode: z.string().nullable(),
  vegetableDisplayName: z.string().nullable(),
  farmerId: opaqueIdSchema.nullable(),
  traderId: opaqueIdSchema.nullable(),
  traderBillId: opaqueIdSchema.nullable(),
  traderBillNumber: z.string().nullable(),
  receivedWeightHundredths: positiveWeightHundredthsSchema,
  resoldWeightHundredths: weightHundredthsSchema,
  disposedWeightHundredths: weightHundredthsSchema,
  availableWeightHundredths: weightHundredthsSchema,
  presentationStatus: returnLotPresentationStatusSchema,
  costBasisStatus: costBasisStatusSchema,
  profitLossStatus: z.enum(["undetermined", "determined"]),
  businessDate: calendarDateSchema,
  createdAt: absoluteTimestampSchema,
});
export type ReturnLotDetailDto = z.infer<typeof returnLotDetailSchema>;

export const listReturnLotsQuerySchema = z.strictObject({
  query: z.string().trim().min(1).max(128).optional(),
  vegetableId: opaqueIdSchema.optional(),
  availableOnly: z.coerce.boolean().optional(),
  limit: paginationLimitQuerySchema.default(PAGINATION_DEFAULT_LIMIT),
  cursor: paginationCursorSchema.optional(),
});
export type ListReturnLotsQuery = z.infer<typeof listReturnLotsQuerySchema>;

export const listReturnLotsResponseSchema = z.strictObject({
  items: z.array(returnLotDetailSchema),
  nextCursor: paginationCursorSchema.nullable(),
  totalCount: z.number().int().nonnegative(),
});
export type ListReturnLotsResponse = z.infer<typeof listReturnLotsResponseSchema>;

export const returnCreditItemSchema = z.strictObject({
  creditId: opaqueIdSchema,
  traderId: opaqueIdSchema,
  traderCode: z.string().nullable(),
  traderDisplayName: z.string().nullable(),
  sourceReturnOperationId: opaqueIdSchema,
  sourceSaleLineId: opaqueIdSchema,
  traderBillNumber: z.string().nullable(),
  originalCreditMinor: nonNegativeMoneyMinorSchema,
  appliedMinor: nonNegativeMoneyMinorSchema,
  refundedMinor: nonNegativeMoneyMinorSchema,
  availableCreditMinor: nonNegativeMoneyMinorSchema,
  businessDate: calendarDateSchema,
  recordedAt: absoluteTimestampSchema,
  status: z.literal("open"),
});
export type ReturnCreditItemDto = z.infer<typeof returnCreditItemSchema>;

export const listReturnCreditsQuerySchema = z.strictObject({
  query: z.string().trim().min(1).max(128).optional(),
  traderId: opaqueIdSchema.optional(),
  availableOnly: z.coerce.boolean().optional(),
  limit: paginationLimitQuerySchema.default(PAGINATION_DEFAULT_LIMIT),
  cursor: paginationCursorSchema.optional(),
});
export type ListReturnCreditsQuery = z.infer<typeof listReturnCreditsQuerySchema>;

export const listReturnCreditsResponseSchema = z.strictObject({
  items: z.array(returnCreditItemSchema),
  nextCursor: paginationCursorSchema.nullable(),
  totalCount: z.number().int().nonnegative(),
});
export type ListReturnCreditsResponse = z.infer<typeof listReturnCreditsResponseSchema>;

export const deferredRefundPreviewRequestSchema = z.strictObject({
  creditId: opaqueIdSchema,
  refundAmountMinor: z.number().int().safe().positive(),
  refundMethod: refundMethodSchema.default("cash"),
  reason: returnReasonSchema,
  expectedCreditAvailableMinor: nonNegativeMoneyMinorSchema,
});
export type DeferredRefundPreviewRequest = z.infer<typeof deferredRefundPreviewRequestSchema>;

export const deferredRefundImpactPreviewSchema = z.strictObject({
  refundAmountMinor: z.number().int().safe().positive(),
  remainingCreditMinor: nonNegativeMoneyMinorSchema,
  refundMethod: refundMethodSchema,
});
export type DeferredRefundImpactPreviewDto = z.infer<typeof deferredRefundImpactPreviewSchema>;

export const deferredRefundPreviewResponseSchema = z.strictObject({
  credit: returnCreditItemSchema,
  impact: deferredRefundImpactPreviewSchema,
  previewFingerprint: returnPreviewFingerprintSchema,
  commitAllowed: z.literal(false),
  commitBlockers: z.array(phase43KCommitBlockerSchema).min(1),
  commitBlockedMessage: z.string().min(1),
});
export type DeferredRefundPreviewResponse = z.infer<typeof deferredRefundPreviewResponseSchema>;

export const deferredRefundCommitRequestSchema = z.strictObject({
  creditId: opaqueIdSchema,
  refundAmountMinor: z.number().int().safe().positive(),
  refundMethod: refundMethodSchema.default("cash"),
  reason: returnReasonSchema,
  expectedCreditAvailableMinor: nonNegativeMoneyMinorSchema,
  previewFingerprint: returnPreviewFingerprintSchema,
  operationId: opaqueIdSchema,
});
export type DeferredRefundCommitRequest = z.infer<typeof deferredRefundCommitRequestSchema>;

export const deferredRefundCommitBlockedResponseSchema = z.strictObject({
  committed: z.literal(false),
  operationId: opaqueIdSchema,
  commitBlockers: z.array(phase43KCommitBlockerSchema).min(1),
  message: z.string().min(1),
});
export type DeferredRefundCommitBlockedResponse = z.infer<
  typeof deferredRefundCommitBlockedResponseSchema
>;

export const resalePreviewRequestSchema = z.strictObject({
  sourceReturnLotId: opaqueIdSchema,
  buyerId: opaqueIdSchema,
  vegetableId: opaqueIdSchema,
  resaleQuantityHundredths: positiveWeightHundredthsSchema,
  resaleUnitPricePerKgMinor: nonNegativeMoneyMinorSchema,
  expectedAvailableHundredths: weightHundredthsSchema,
});
export type ResalePreviewRequest = z.infer<typeof resalePreviewRequestSchema>;

export const resaleImpactPreviewSchema = z.strictObject({
  saleType: z.literal("returned_stock_resale"),
  resaleQuantityHundredths: positiveWeightHundredthsSchema,
  remainingLotAfterHundredths: weightHundredthsSchema,
  resaleProceedsMinor: nonNegativeMoneyMinorSchema,
  farmerEntitlementMinor: z.literal(0),
  costBasisStatus: costBasisStatusSchema,
  profitLossStatus: z.enum(["undetermined", "determined"]),
});
export type ResaleImpactPreviewDto = z.infer<typeof resaleImpactPreviewSchema>;

export const resalePreviewResponseSchema = z.strictObject({
  lot: returnLotDetailSchema,
  impact: resaleImpactPreviewSchema,
  previewFingerprint: returnPreviewFingerprintSchema,
  finalizeAllowed: z.literal(false),
  commitBlockers: z.array(phase43KCommitBlockerSchema).min(1),
  finalizeBlockedMessage: z.string().min(1),
});
export type ResalePreviewResponse = z.infer<typeof resalePreviewResponseSchema>;

export const resaleFinalizeRequestSchema = z.strictObject({
  sourceReturnLotId: opaqueIdSchema,
  buyerId: opaqueIdSchema,
  vegetableId: opaqueIdSchema,
  resaleQuantityHundredths: positiveWeightHundredthsSchema,
  resaleUnitPricePerKgMinor: nonNegativeMoneyMinorSchema,
  expectedAvailableHundredths: weightHundredthsSchema,
  previewFingerprint: returnPreviewFingerprintSchema,
  operationId: opaqueIdSchema,
});
export type ResaleFinalizeRequest = z.infer<typeof resaleFinalizeRequestSchema>;

export const resaleFinalizeBlockedResponseSchema = z.strictObject({
  finalized: z.literal(false),
  operationId: opaqueIdSchema,
  commitBlockers: z.array(phase43KCommitBlockerSchema).min(1),
  message: z.string().min(1),
});
export type ResaleFinalizeBlockedResponse = z.infer<typeof resaleFinalizeBlockedResponseSchema>;

export const disposalPreviewRequestSchema = z.strictObject({
  returnLotId: opaqueIdSchema,
  disposalQuantityHundredths: positiveWeightHundredthsSchema,
  reason: returnReasonSchema,
  expectedAvailableHundredths: weightHundredthsSchema,
});
export type DisposalPreviewRequest = z.infer<typeof disposalPreviewRequestSchema>;

export const disposalImpactPreviewSchema = z.strictObject({
  disposalQuantityHundredths: positiveWeightHundredthsSchema,
  remainingLotAfterHundredths: weightHundredthsSchema,
  costBasisStatus: costBasisStatusSchema,
  profitLossDetermined: z.literal(false),
});
export type DisposalImpactPreviewDto = z.infer<typeof disposalImpactPreviewSchema>;

export const disposalPreviewResponseSchema = z.strictObject({
  lot: returnLotDetailSchema,
  impact: disposalImpactPreviewSchema,
  previewFingerprint: returnPreviewFingerprintSchema,
  commitAllowed: z.literal(false),
  commitBlockers: z.array(phase43KCommitBlockerSchema).min(1),
  commitBlockedMessage: z.string().min(1),
});
export type DisposalPreviewResponse = z.infer<typeof disposalPreviewResponseSchema>;

export const disposalCommitRequestSchema = z.strictObject({
  returnLotId: opaqueIdSchema,
  disposalQuantityHundredths: positiveWeightHundredthsSchema,
  reason: returnReasonSchema,
  expectedAvailableHundredths: weightHundredthsSchema,
  previewFingerprint: returnPreviewFingerprintSchema,
  operationId: opaqueIdSchema,
});
export type DisposalCommitRequest = z.infer<typeof disposalCommitRequestSchema>;

export const disposalCommitBlockedResponseSchema = z.strictObject({
  committed: z.literal(false),
  operationId: opaqueIdSchema,
  commitBlockers: z.array(phase43KCommitBlockerSchema).min(1),
  message: z.string().min(1),
});
export type DisposalCommitBlockedResponse = z.infer<typeof disposalCommitBlockedResponseSchema>;
