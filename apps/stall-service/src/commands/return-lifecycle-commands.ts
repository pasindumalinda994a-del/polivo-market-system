import { createHash } from "node:crypto";

import {
  deferredRefundCommitBlockedResponseSchema,
  deferredRefundCommitRequestSchema,
  deferredRefundPreviewRequestSchema,
  deferredRefundPreviewResponseSchema,
  disposalCommitBlockedResponseSchema,
  disposalCommitRequestSchema,
  disposalPreviewRequestSchema,
  disposalPreviewResponseSchema,
  resaleFinalizeBlockedResponseSchema,
  resaleFinalizeRequestSchema,
  resalePreviewRequestSchema,
  resalePreviewResponseSchema,
  returnCreditItemSchema,
  returnLotDetailSchema,
  type DeferredRefundCommitBlockedResponse,
  type DeferredRefundPreviewResponse,
  type DisposalCommitBlockedResponse,
  type DisposalPreviewResponse,
  type ResaleFinalizeBlockedResponse,
  type ResalePreviewResponse,
  type ReturnCreditItemDto,
  type ReturnLotDetailDto,
} from "@polivo/contracts";
import {
  NotFoundError,
  getReturnCreditById,
  getReturnLotById,
  type LocalDatabase,
  type ReturnCreditRecord,
  type ReturnLotRecord,
} from "@polivo/db-local";
import {
  DEFERRED_REFUND_COMMIT_BLOCKED_MESSAGE,
  DISPOSAL_COMMIT_BLOCKED_MESSAGE,
  DomainError,
  RESALE_FINALIZE_BLOCKED_MESSAGE,
  buildDeferredRefundPreviewFingerprintMaterial,
  buildDisposalPreviewFingerprintMaterial,
  buildResalePreviewFingerprintMaterial,
  computeDeferredRefundImpactPreview,
  computeDisposalImpactPreview,
  computeResaleImpactPreview,
  listDeferredRefundCommitBlockers,
  listDisposalCommitBlockers,
  listResaleFinalizeBlockers,
  normalizeReturnReason,
} from "@polivo/domain";

import { AppError, notFoundError, validationError } from "../errors/app-error.js";

function mapDomainError(error: unknown): never {
  if (error instanceof DomainError) {
    throw validationError(error.message, [
      { path: error.code, code: error.code, message: error.message },
    ]);
  }
  throw error;
}

function hashFingerprint(material: string): string {
  return createHash("sha256").update(material, "utf8").digest("hex");
}

export function toReturnLotDetail(lot: ReturnLotRecord): ReturnLotDetailDto {
  return returnLotDetailSchema.parse({
    returnLotId: lot.id,
    physicalReturnId: lot.physicalReturnId,
    operationId: lot.operationId,
    sourceSaleLineId: lot.sourceSaleLineId,
    vegetableId: lot.vegetableId,
    vegetableCode: lot.vegetableCode,
    vegetableDisplayName: lot.vegetableDisplayName,
    farmerId: lot.farmerId,
    traderId: lot.traderId,
    traderBillId: lot.traderBillId,
    traderBillNumber: lot.traderBillNumber,
    receivedWeightHundredths: lot.receivedWeightHundredths,
    resoldWeightHundredths: lot.resoldWeightHundredths,
    disposedWeightHundredths: lot.disposedWeightHundredths,
    availableWeightHundredths: lot.availableWeightHundredths,
    presentationStatus: lot.presentationStatus,
    costBasisStatus: lot.costBasisStatus,
    profitLossStatus: "undetermined",
    businessDate: lot.businessDate,
    createdAt: lot.createdAt,
  });
}

export function toReturnCreditItem(credit: ReturnCreditRecord): ReturnCreditItemDto {
  return returnCreditItemSchema.parse({
    creditId: credit.id,
    traderId: credit.traderId,
    traderCode: credit.traderCode,
    traderDisplayName: credit.traderDisplayName,
    sourceReturnOperationId: credit.sourceReturnOperationId,
    sourceSaleLineId: credit.sourceSaleLineId,
    traderBillNumber: credit.traderBillNumber,
    originalCreditMinor: credit.originalCreditMinor,
    appliedMinor: credit.appliedMinor,
    refundedMinor: credit.refundedMinor,
    availableCreditMinor: credit.availableCreditMinor,
    businessDate: credit.businessDate,
    recordedAt: credit.recordedAt,
    status: "open",
  });
}

function loadLot(database: LocalDatabase, stallId: string, returnLotId: string): ReturnLotRecord {
  try {
    return getReturnLotById(database, stallId, returnLotId);
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw notFoundError(error.message);
    }
    throw error;
  }
}

function loadCredit(
  database: LocalDatabase,
  stallId: string,
  creditId: string,
): ReturnCreditRecord {
  try {
    return getReturnCreditById(database, stallId, creditId);
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw notFoundError(error.message);
    }
    throw error;
  }
}

export function previewDeferredRefund(
  database: LocalDatabase,
  stallId: string,
  rawRequest: unknown,
): DeferredRefundPreviewResponse {
  const request = deferredRefundPreviewRequestSchema.parse(rawRequest);
  const credit = loadCredit(database, stallId, request.creditId);

  if (request.expectedCreditAvailableMinor !== credit.availableCreditMinor) {
    throw new AppError({
      code: "CONFLICT",
      message: "Available return credit changed. Refresh the refund preview.",
    });
  }

  if (request.refundMethod !== "cash") {
    throw validationError("Only cash deferred refunds are supported.", [
      {
        path: "refundMethod",
        code: "UNSUPPORTED_REFUND_METHOD",
        message: "Only cash deferred refunds are supported.",
      },
    ]);
  }

  let reason: string;
  let impact: DeferredRefundPreviewResponse["impact"];
  try {
    reason = normalizeReturnReason(request.reason);
    impact = computeDeferredRefundImpactPreview({
      availableCreditMinor: credit.availableCreditMinor,
      refundAmountMinor: request.refundAmountMinor,
    });
  } catch (error) {
    mapDomainError(error);
  }

  const fingerprint = hashFingerprint(
    buildDeferredRefundPreviewFingerprintMaterial({
      creditId: request.creditId,
      refundAmountMinor: request.refundAmountMinor,
      refundMethod: "cash",
      reason,
      expectedCreditAvailableMinor: request.expectedCreditAvailableMinor,
      impact,
    }),
  );

  return deferredRefundPreviewResponseSchema.parse({
    credit: toReturnCreditItem(credit),
    impact,
    previewFingerprint: fingerprint,
    commitAllowed: false,
    commitBlockers: listDeferredRefundCommitBlockers(),
    commitBlockedMessage: DEFERRED_REFUND_COMMIT_BLOCKED_MESSAGE,
  });
}

export function commitDeferredRefundBlocked(
  database: LocalDatabase,
  stallId: string,
  rawRequest: unknown,
): DeferredRefundCommitBlockedResponse {
  const request = deferredRefundCommitRequestSchema.parse(rawRequest);
  const preview = previewDeferredRefund(database, stallId, {
    creditId: request.creditId,
    refundAmountMinor: request.refundAmountMinor,
    refundMethod: request.refundMethod,
    reason: request.reason,
    expectedCreditAvailableMinor: request.expectedCreditAvailableMinor,
  });
  if (preview.previewFingerprint !== request.previewFingerprint) {
    throw new AppError({
      code: "CONFLICT",
      message: "Deferred refund preview is stale. Refresh Preview before confirming.",
    });
  }
  return deferredRefundCommitBlockedResponseSchema.parse({
    committed: false,
    operationId: request.operationId,
    commitBlockers: preview.commitBlockers,
    message: DEFERRED_REFUND_COMMIT_BLOCKED_MESSAGE,
  });
}

export function previewResale(
  database: LocalDatabase,
  stallId: string,
  rawRequest: unknown,
): ResalePreviewResponse {
  const request = resalePreviewRequestSchema.parse(rawRequest);
  const lot = loadLot(database, stallId, request.sourceReturnLotId);

  if (request.vegetableId !== lot.vegetableId) {
    throw validationError("Resale vegetable must match the returned lot vegetable.", [
      {
        path: "vegetableId",
        code: "VEGETABLE_MISMATCH",
        message: "Resale vegetable must match the returned lot vegetable.",
      },
    ]);
  }

  if (request.expectedAvailableHundredths !== lot.availableWeightHundredths) {
    throw new AppError({
      code: "CONFLICT",
      message: "Returned-lot available quantity changed. Refresh the resale preview.",
    });
  }

  let impact: ResalePreviewResponse["impact"];
  try {
    const computed = computeResaleImpactPreview({
      availableWeightHundredths: lot.availableWeightHundredths,
      resaleQuantityHundredths: request.resaleQuantityHundredths,
      resaleUnitPricePerKgMinor: request.resaleUnitPricePerKgMinor,
    });
    impact = {
      saleType: "returned_stock_resale",
      resaleQuantityHundredths: computed.resaleQuantityHundredths,
      remainingLotAfterHundredths: computed.remainingLotAfterHundredths,
      resaleProceedsMinor: computed.resaleProceedsMinor,
      farmerEntitlementMinor: 0,
      costBasisStatus: lot.costBasisStatus,
      profitLossStatus: "undetermined",
    };
  } catch (error) {
    mapDomainError(error);
  }

  const fingerprint = hashFingerprint(
    buildResalePreviewFingerprintMaterial({
      sourceReturnLotId: request.sourceReturnLotId,
      buyerId: request.buyerId,
      vegetableId: request.vegetableId,
      resaleQuantityHundredths: request.resaleQuantityHundredths,
      resaleUnitPricePerKgMinor: request.resaleUnitPricePerKgMinor,
      expectedAvailableHundredths: request.expectedAvailableHundredths,
      impact: {
        resaleQuantityHundredths: impact.resaleQuantityHundredths,
        remainingLotAfterHundredths: impact.remainingLotAfterHundredths,
        resaleProceedsMinor: impact.resaleProceedsMinor,
        farmerEntitlementMinor: 0,
        saleType: "returned_stock_resale",
      },
    }),
  );

  return resalePreviewResponseSchema.parse({
    lot: toReturnLotDetail(lot),
    impact,
    previewFingerprint: fingerprint,
    finalizeAllowed: false,
    commitBlockers: listResaleFinalizeBlockers(),
    finalizeBlockedMessage: RESALE_FINALIZE_BLOCKED_MESSAGE,
  });
}

export function finalizeResaleBlocked(
  database: LocalDatabase,
  stallId: string,
  rawRequest: unknown,
): ResaleFinalizeBlockedResponse {
  const request = resaleFinalizeRequestSchema.parse(rawRequest);
  const preview = previewResale(database, stallId, {
    sourceReturnLotId: request.sourceReturnLotId,
    buyerId: request.buyerId,
    vegetableId: request.vegetableId,
    resaleQuantityHundredths: request.resaleQuantityHundredths,
    resaleUnitPricePerKgMinor: request.resaleUnitPricePerKgMinor,
    expectedAvailableHundredths: request.expectedAvailableHundredths,
  });
  if (preview.previewFingerprint !== request.previewFingerprint) {
    throw new AppError({
      code: "CONFLICT",
      message: "Resale preview is stale. Refresh Preview before finalizing.",
    });
  }
  return resaleFinalizeBlockedResponseSchema.parse({
    finalized: false,
    operationId: request.operationId,
    commitBlockers: preview.commitBlockers,
    message: RESALE_FINALIZE_BLOCKED_MESSAGE,
  });
}

export function previewDisposal(
  database: LocalDatabase,
  stallId: string,
  rawRequest: unknown,
): DisposalPreviewResponse {
  const request = disposalPreviewRequestSchema.parse(rawRequest);
  const lot = loadLot(database, stallId, request.returnLotId);

  if (request.expectedAvailableHundredths !== lot.availableWeightHundredths) {
    throw new AppError({
      code: "CONFLICT",
      message: "Returned-lot available quantity changed. Refresh the disposal preview.",
    });
  }

  let reason: string;
  let impact: DisposalPreviewResponse["impact"];
  try {
    reason = normalizeReturnReason(request.reason);
    impact = computeDisposalImpactPreview({
      availableWeightHundredths: lot.availableWeightHundredths,
      disposalQuantityHundredths: request.disposalQuantityHundredths,
      costBasisStatus: lot.costBasisStatus,
    });
  } catch (error) {
    mapDomainError(error);
  }

  const fingerprint = hashFingerprint(
    buildDisposalPreviewFingerprintMaterial({
      returnLotId: request.returnLotId,
      disposalQuantityHundredths: request.disposalQuantityHundredths,
      reason,
      expectedAvailableHundredths: request.expectedAvailableHundredths,
      impact,
    }),
  );

  return disposalPreviewResponseSchema.parse({
    lot: toReturnLotDetail(lot),
    impact,
    previewFingerprint: fingerprint,
    commitAllowed: false,
    commitBlockers: listDisposalCommitBlockers(),
    commitBlockedMessage: DISPOSAL_COMMIT_BLOCKED_MESSAGE,
  });
}

export function commitDisposalBlocked(
  database: LocalDatabase,
  stallId: string,
  rawRequest: unknown,
): DisposalCommitBlockedResponse {
  const request = disposalCommitRequestSchema.parse(rawRequest);
  const preview = previewDisposal(database, stallId, {
    returnLotId: request.returnLotId,
    disposalQuantityHundredths: request.disposalQuantityHundredths,
    reason: request.reason,
    expectedAvailableHundredths: request.expectedAvailableHundredths,
  });
  if (preview.previewFingerprint !== request.previewFingerprint) {
    throw new AppError({
      code: "CONFLICT",
      message: "Disposal preview is stale. Refresh Preview before confirming.",
    });
  }
  return disposalCommitBlockedResponseSchema.parse({
    committed: false,
    operationId: request.operationId,
    commitBlockers: preview.commitBlockers,
    message: DISPOSAL_COMMIT_BLOCKED_MESSAGE,
  });
}
