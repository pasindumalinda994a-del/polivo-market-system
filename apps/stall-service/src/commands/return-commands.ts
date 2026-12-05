import { createHash } from "node:crypto";

import {
  returnCommitBlockedResponseSchema,
  returnCommitRequestSchema,
  returnPreviewRequestSchema,
  returnPreviewResponseSchema,
  returnSourceDetailSchema,
  returnableQuantityResponseSchema,
  type ReturnCommitBlockedResponse,
  type ReturnCommitRequest,
  type ReturnPreviewRequest,
  type ReturnPreviewResponse,
  type ReturnSourceDetailDto,
  type ReturnableQuantityResponse,
} from "@polivo/contracts";
import {
  NotFoundError,
  getReturnSourceBySaleLineId,
  type LocalDatabase,
  type ReturnSourceLineRecord,
} from "@polivo/db-local";
import {
  DomainError,
  RETURN_COMMIT_BLOCKED_MESSAGE,
  buildReturnPreviewFingerprintMaterial,
  computeReturnImpactPreview,
  listReturnCommitBlockers,
  normalizeReturnReason,
  requireExcessSettlementChoice,
} from "@polivo/domain";

import { AppError, notFoundError, validationError } from "../errors/app-error.js";

export const BILLS_CREATE_CAPABILITY = "bills.create";
export const BILLS_EDIT_DRAFT_CAPABILITY = "bills.edit_draft";
export const BILLS_FINALIZE_CAPABILITY = "bills.finalize";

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

function toSourceDetail(record: ReturnSourceLineRecord): ReturnSourceDetailDto {
  return returnSourceDetailSchema.parse({
    saleLineId: record.saleLineId,
    saleId: record.saleId,
    traderBillId: record.traderBillId,
    traderBillNumber: record.traderBillNumber,
    farmerBillId: record.farmerBillId,
    farmerBillNumber: record.farmerBillNumber,
    traderId: record.traderId,
    traderCode: record.traderCode,
    traderDisplayName: record.traderDisplayName,
    farmerId: record.farmerId,
    farmerCode: record.farmerCode,
    farmerDisplayName: record.farmerDisplayName,
    vegetableId: record.vegetableId,
    vegetableCode: record.vegetableCode,
    vegetableDisplayName: record.vegetableDisplayName,
    businessDate: record.businessDate,
    correctionStatus: record.correctionStatus,
    soldWeightHundredths: record.soldWeightHundredths,
    previouslyReturnedHundredths: record.previouslyReturnedHundredths,
    remainingReturnableHundredths: record.remainingReturnableHundredths,
    originalUnitPricePerKgMinor: record.originalUnitPricePerKgMinor,
    originalCommissionRatePerKgMinor: record.originalCommissionRatePerKgMinor,
    sourceBillOutstandingMinor: record.sourceBillOutstandingMinor,
    eligibilityCode: record.eligibilityCode,
    eligibilityMessage: record.eligibilityMessage,
    sourceRevision: record.sourceRevision,
    packagingRentMinor: record.packagingRentMinor,
    lineSaleAmountMinor: record.lineSaleAmountMinor,
    traderPaysMinor: record.traderPaysMinor,
    farmerReceivesMinor: record.farmerReceivesMinor,
    appliedCommissionAmountMinor: record.appliedCommissionAmountMinor,
  });
}

function loadSource(database: LocalDatabase, stallId: string, saleLineId: string): ReturnSourceLineRecord {
  try {
    return getReturnSourceBySaleLineId(database, stallId, saleLineId);
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw notFoundError(error.message);
    }
    throw error;
  }
}

function assertPreviewEligible(source: ReturnSourceLineRecord): void {
  if (source.eligibilityCode !== "allowed") {
    throw new AppError({
      code: "CONFLICT",
      message: source.eligibilityMessage,
    });
  }
}

export function readReturnableQuantity(
  database: LocalDatabase,
  stallId: string,
  saleLineId: string,
): ReturnableQuantityResponse {
  const source = loadSource(database, stallId, saleLineId);
  return returnableQuantityResponseSchema.parse({
    saleLineId: source.saleLineId,
    soldWeightHundredths: source.soldWeightHundredths,
    previouslyReturnedHundredths: source.previouslyReturnedHundredths,
    remainingReturnableHundredths: source.remainingReturnableHundredths,
    quantityBasis: "billing_weight",
  });
}

export function readReturnSourceDetail(
  database: LocalDatabase,
  stallId: string,
  saleLineId: string,
): ReturnSourceDetailDto {
  return toSourceDetail(loadSource(database, stallId, saleLineId));
}

export function previewReturn(
  database: LocalDatabase,
  stallId: string,
  rawRequest: unknown,
): ReturnPreviewResponse {
  const request = returnPreviewRequestSchema.parse(rawRequest);
  const source = loadSource(database, stallId, request.sourceSaleLineId);
  assertPreviewEligible(source);

  if (request.expectedSourceRevision !== source.sourceRevision) {
    throw new AppError({
      code: "CONFLICT",
      message: "Source sale revision changed. Refresh the return preview.",
    });
  }

  if (request.quantityBasis !== "billing_weight") {
    throw validationError("Only billing_weight quantity basis is supported.", [
      {
        path: "quantityBasis",
        code: "UNSUPPORTED_QUANTITY_BASIS",
        message: "Only billing_weight quantity basis is supported.",
      },
    ]);
  }

  let reason: string;
  let impact: ReturnPreviewResponse["impact"];
  let excessSettlementChoice: ReturnPreviewResponse["excessSettlementChoice"];
  try {
    reason = normalizeReturnReason(request.reason);
    impact = computeReturnImpactPreview({
      effectiveSoldHundredths: source.soldWeightHundredths,
      previouslyReturnedHundredths: source.previouslyReturnedHundredths,
      requestedReturnHundredths: request.returnedWeightHundredths,
      originalUnitPricePerKgMinor: source.originalUnitPricePerKgMinor,
      originalCommissionRatePerKgMinor: source.originalCommissionRatePerKgMinor,
      sourceBillOutstandingMinor: source.sourceBillOutstandingMinor,
    });
    excessSettlementChoice = requireExcessSettlementChoice(
      impact.excessMinor,
      request.excessSettlementChoice ?? null,
    );
    if (request.lossReason) {
      normalizeReturnReason(request.lossReason);
    }
  } catch (error) {
    mapDomainError(error);
  }

  const fingerprint = hashFingerprint(
    buildReturnPreviewFingerprintMaterial({
      sourceSaleLineId: request.sourceSaleLineId,
      returnMode: request.returnMode,
      returnedWeightHundredths: request.returnedWeightHundredths,
      quantityBasis: request.quantityBasis,
      reason,
      excessSettlementChoice,
      physicalGoodsReceived: request.physicalGoodsReceived,
      lossReason: request.lossReason ?? null,
      impact,
      sourceRevision: source.sourceRevision,
    }),
  );

  const commitBlockers = listReturnCommitBlockers({
    includeFarmerPath: true,
    excessSettlementChoice,
    physicalGoodsReceived: request.physicalGoodsReceived,
  });

  return returnPreviewResponseSchema.parse({
    source: toSourceDetail(source),
    impact,
    previewFingerprint: fingerprint,
    commitAllowed: false,
    commitBlockers,
    commitBlockedMessage: RETURN_COMMIT_BLOCKED_MESSAGE,
    excessSettlementChoice,
    physicalGoodsReceived: request.physicalGoodsReceived,
    lossReason: request.lossReason ?? null,
    resaleDisposalDeferredToPhase: "43K",
  });
}

/**
 * Financial commit remains gated. Validates the request shape and returns a
 * structured blocked response without writing ledger, stock, refund, or credit rows.
 */
export function commitReturnBlocked(
  database: LocalDatabase,
  stallId: string,
  rawRequest: unknown,
): ReturnCommitBlockedResponse {
  const request = returnCommitRequestSchema.parse(rawRequest);
  // Re-run preview validation so callers cannot bypass quantity / eligibility checks.
  const preview = previewReturn(database, stallId, {
    sourceSaleLineId: request.sourceSaleLineId,
    returnMode: request.returnMode,
    returnedWeightHundredths: request.returnedWeightHundredths,
    quantityBasis: request.quantityBasis,
    reason: request.reason,
    excessSettlementChoice: request.excessSettlementChoice ?? null,
    physicalGoodsReceived: request.physicalGoodsReceived,
    lossReason: request.lossReason ?? null,
    expectedSourceRevision: request.expectedSourceRevision,
  } satisfies ReturnPreviewRequest);

  if (preview.previewFingerprint !== request.previewFingerprint) {
    throw new AppError({
      code: "CONFLICT",
      message: "Return preview is stale. Refresh Preview Impact before confirming.",
    });
  }

  return returnCommitBlockedResponseSchema.parse({
    committed: false,
    operationId: request.operationId,
    commitBlockers: preview.commitBlockers,
    message: RETURN_COMMIT_BLOCKED_MESSAGE,
  });
}
