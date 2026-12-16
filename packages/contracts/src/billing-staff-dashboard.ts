import { z } from "zod";

import {
  draftReferenceSchema,
  nonNegativeMoneyMinorSchema,
  weightHundredthsSchema,
} from "./financial.js";
import {
  PAGINATION_DEFAULT_LIMIT,
  paginationCursorSchema,
  paginationLimitQuerySchema,
} from "./pagination.js";
import { absoluteTimestampSchema, calendarDateSchema, opaqueIdSchema } from "./primitives.js";

const optionalSearchSchema = z
  .string()
  .trim()
  .max(64)
  .optional()
  .transform((value) => (value === undefined || value.length === 0 ? undefined : value));

export const billingStaffDashboardQuerySchema = z.strictObject({
  limit: paginationLimitQuerySchema.default(PAGINATION_DEFAULT_LIMIT),
  businessDate: z.union([calendarDateSchema, z.literal("today")]).optional(),
  buyerReceivedSearch: optionalSearchSchema,
  buyerReceivedCursor: paginationCursorSchema.optional(),
  buyerRemainingSearch: optionalSearchSchema,
  buyerRemainingCursor: paginationCursorSchema.optional(),
  buyerOpenSearch: optionalSearchSchema,
  buyerOpenCursor: paginationCursorSchema.optional(),
  farmerPaidSearch: optionalSearchSchema,
  farmerPaidCursor: paginationCursorSchema.optional(),
  farmerRemainingSearch: optionalSearchSchema,
  farmerRemainingCursor: paginationCursorSchema.optional(),
  farmerOpenSearch: optionalSearchSchema,
  farmerOpenCursor: paginationCursorSchema.optional(),
  recentCursor: paginationCursorSchema.optional(),
});

export type BillingStaffDashboardQuery = z.infer<typeof billingStaffDashboardQuerySchema>;

const shortCodeSchema = z.string().min(1).max(64);
const billNumberSchema = z.string().min(1).max(64);

export const billingStaffPaidRowSchema = z.strictObject({
  billId: opaqueIdSchema,
  partyId: opaqueIdSchema,
  partyShortCode: shortCodeSchema,
  billNumber: billNumberSchema,
  settlementLabel: z.enum(["fully_paid", "partially_paid"]),
  settledAmountMinor: nonNegativeMoneyMinorSchema,
  businessDate: calendarDateSchema,
  recordedAt: absoluteTimestampSchema.nullable(),
});

export const billingStaffRemainingRowSchema = z.strictObject({
  billId: opaqueIdSchema,
  partyId: opaqueIdSchema,
  partyShortCode: shortCodeSchema,
  billNumber: billNumberSchema,
  remainingAmountMinor: nonNegativeMoneyMinorSchema,
  settlementLabel: z.enum(["unpaid", "partially_paid"]),
  businessDate: calendarDateSchema,
});

export const billingStaffAdvanceRowSchema = z.strictObject({
  paymentId: opaqueIdSchema,
  partyId: opaqueIdSchema,
  partyShortCode: shortCodeSchema,
  referenceNumber: z.string().min(1).max(64),
  unappliedAmountMinor: nonNegativeMoneyMinorSchema,
  businessDate: calendarDateSchema,
});

export const billingStaffOpenRowSchema = z.strictObject({
  recordKind: z.enum(["draft", "unpaid_bill", "unissued_entitlement"]),
  recordId: opaqueIdSchema,
  partyId: opaqueIdSchema,
  partyShortCode: shortCodeSchema,
  billNumber: billNumberSchema.nullable(),
  draftReference: z.string().min(1).max(128).nullable(),
  amountMinor: nonNegativeMoneyMinorSchema.nullable(),
  settlementLabel: z.enum(["draft", "unpaid", "unissued_entitlement"]),
  businessDate: calendarDateSchema,
  recordedAt: absoluteTimestampSchema.nullable(),
});

export const billingStaffRecentLineSchema = z.strictObject({
  saleLineId: opaqueIdSchema,
  saleId: opaqueIdSchema,
  billId: opaqueIdSchema.nullable(),
  billNumber: billNumberSchema.nullable(),
  /** Source draft reference preserved on the finalized sale (ADR 0029); display fallback only. */
  draftReference: draftReferenceSchema.nullable(),
  buyerId: opaqueIdSchema,
  buyerShortCode: shortCodeSchema,
  farmerId: opaqueIdSchema.nullable(),
  farmerShortCode: shortCodeSchema.nullable(),
  vegetableCode: z.string().min(1).max(64),
  weightHundredths: weightHundredthsSchema.nullable(),
  packageCount: z.number().int().nonnegative(),
  pricePerKgMinor: nonNegativeMoneyMinorSchema.nullable(),
  packagingRentMinor: nonNegativeMoneyMinorSchema.default(0),
  lineTotalMinor: nonNegativeMoneyMinorSchema.nullable(),
  businessDate: calendarDateSchema,
  /** True when packaging rent is stored on finalized sale lines (migration 031+). */
  rentSupported: z.boolean(),
});

function cardPage<T extends z.ZodType>(item: T) {
  return z.strictObject({
    items: z.array(item),
    nextCursor: paginationCursorSchema.nullable(),
  });
}

export const billingStaffDashboardResponseSchema = z.strictObject({
  stallId: opaqueIdSchema,
  observedAt: absoluteTimestampSchema,
  workingDate: calendarDateSchema,
  distinctBuyerBillCount: z.number().int().nonnegative(),
  distinctFarmerBillCount: z.number().int().nonnegative(),
  buyerReceived: cardPage(billingStaffPaidRowSchema),
  buyerRemaining: cardPage(billingStaffRemainingRowSchema),
  buyerOpen: cardPage(billingStaffOpenRowSchema),
  farmerPaid: cardPage(billingStaffPaidRowSchema),
  farmerRemaining: cardPage(billingStaffRemainingRowSchema),
  farmerAdvances: cardPage(billingStaffAdvanceRowSchema),
  farmerOpen: cardPage(billingStaffOpenRowSchema),
  recentLines: cardPage(billingStaffRecentLineSchema),
});

export type BillingStaffPaidRow = z.infer<typeof billingStaffPaidRowSchema>;
export type BillingStaffRemainingRow = z.infer<typeof billingStaffRemainingRowSchema>;
export type BillingStaffAdvanceRow = z.infer<typeof billingStaffAdvanceRowSchema>;
export type BillingStaffOpenRow = z.infer<typeof billingStaffOpenRowSchema>;
export type BillingStaffRecentLine = z.infer<typeof billingStaffRecentLineSchema>;
export type BillingStaffDashboardResponse = z.infer<typeof billingStaffDashboardResponseSchema>;
