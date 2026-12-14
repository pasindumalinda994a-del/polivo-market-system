import { createHash } from "node:crypto";

import {
  SALE_FINALIZED_EVENT_SCHEMA_VERSION,
  SALE_FINALIZED_EVENT_TYPE,
  TRADER_BILL_ISSUED_EVENT_SCHEMA_VERSION,
  TRADER_BILL_ISSUED_EVENT_TYPE,
  abandonSaleDraftRequestSchema,
  createSaleDraftRequestSchema,
  finalizeSaleRequestSchema,
  finalizeSaleResponseSchema,
  saleDraftRecordSchema,
  saleFinalizedEventPayloadSchema,
  salePreviewResponseSchema,
  traderBillRecordSchema,
  updateSaleDraftRequestSchema,
  type AbandonSaleDraftRequest,
  type CreateSaleDraftRequest,
  type FinalizeSaleRequest,
  type FinalizeSaleResponse,
  type SaleDraftLineInput,
  type SaleDraftRecordDto,
  type SalePreviewResponse,
  type TraderBillRecordDto,
  type UpdateSaleDraftRequest,
} from "@polivo/contracts";
import {
  DuplicateFinancialEventError,
  RevisionConflictError,
  allocateNextBillSequence,
  allocateNextDraftSequence,
  ensureBillSequencesForStall,
  ensureDraftSequenceForStall,
  ensurePartyAccount,
  abandonSaleDraftWithExpectedRevision,
  finalizeSaleWithExpectedRevision,
  getBuyerById,
  getCommissionBandSetById,
  getCommissionPolicyState,
  getFarmerById,
  getPackageTypeById,
  getPartyAccount,
  findOpenSaleDraftId,
  getSaleById,
  getTraderBillById,
  getTraderBillBySaleId,
  getVegetableById,
  getStallPrintIdentity,
  insertFinalizedTraderBill,
  insertSaleDraft,
  listCommissionBandsForSet,
  listLockedFarmerBilledSaleLines,
  replaceSaleDraftWithExpectedRevision,
  type InsertSaleDraftLineInput,
  type SaleLineRecord,
  type SaleRecord,
  type TxHandle,
} from "@polivo/db-local";
import {
  COMMISSION_ALGORITHM_VERSION,
  COMMISSION_RATE_BASIS_PER_KG_MINOR,
  COMMISSION_ROUNDING_RULE_ID,
  DomainError,
  SALE_EVENT_FINALIZED,
  SALE_SOURCE_TYPE,
  buildSaleCalculationFingerprintMaterial,
  calculateSaleBillWithPolicy,
  formatDraftReference,
  formatBillNumber,
  validateCommissionPolicy,
  validateSaleBillForFinalization,
  type CommissionBand,
  type CommissionPolicy,
  type PolicySaleLineInput,
} from "@polivo/domain";

import type { ExecutionContext } from "../context/execution-context.js";
import { AppError, conflictError, notFoundError, validationError } from "../errors/app-error.js";
import {
  assertTemporaryBuyerReusableForNewDraft,
  assertTemporaryFarmerReusableForDraftLine,
  ensurePartyAccountReadyForPosting,
  OPEN_WORKING_BILL_CONFLICT_MESSAGE,
  rejectTemporaryForFinancialWrite,
} from "./party-identity.js";
import { postLedgerEntries } from "../ledger/post-with-injection.js";
import {
  runIdempotentCommand,
  writeAuditAndOutbox,
  type CommandDefinition,
  type CommandDeps,
} from "./command-runner.js";

export { OPEN_WORKING_BILL_CONFLICT_MESSAGE };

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

export function loadActiveDomainCommissionPolicy(
  database: { db: import("@polivo/db-local").LocalDatabase["db"] } | TxHandle,
  stallId: string,
): CommissionPolicy | null {
  const state = getCommissionPolicyState(database, stallId);
  if (state === null || state.activeBandSetId === null) {
    return null;
  }
  const bandSet = getCommissionBandSetById(database, stallId, state.activeBandSetId);
  if (bandSet === null) {
    throw conflictError("Active commission policy points to a missing version.");
  }
  const bands = listCommissionBandsForSet(database, stallId, state.activeBandSetId);
  const domainBands: CommissionBand[] = bands.map((band) => {
    if (band.minPricePerKgMinor === null) {
      throw conflictError("Commission band is missing a minimum price bound.");
    }
    return {
      id: band.id,
      minPricePerKgMinor: band.minPricePerKgMinor,
      maxPricePerKgMinor: band.maxPricePerKgMinor,
      ratePerKgMinor: band.ratePerKgMinor,
    };
  });
  try {
    return validateCommissionPolicy({
      policyId: stallId,
      versionId: bandSet.id,
      rateBasis: COMMISSION_RATE_BASIS_PER_KG_MINOR,
      roundingRuleId: COMMISSION_ROUNDING_RULE_ID,
      algorithmVersion: COMMISSION_ALGORITHM_VERSION,
      bands: domainBands,
    });
  } catch (error) {
    mapDomainError(error);
  }
}

function saleLinesToPolicyInputs(lines: readonly SaleLineRecord[]): PolicySaleLineInput[] {
  return lines.map((line) => {
    if (line.farmerId === null || line.packageTypeId === null) {
      throw validationError("Draft line is missing farmer or package type.", [
        {
          path: "lines",
          code: "INCOMPLETE_DRAFT",
          message: "Each line requires farmer and package type references.",
        },
      ]);
    }
    return {
      lineId: line.id,
      farmerId: line.farmerId,
      vegetableId: line.vegetableId,
      packageTypeId: line.packageTypeId,
      unitPricePerKgMinor: line.unitPricePerKgMinor,
      notes: line.notes,
      weights: {
        rows: line.weights.map((row) => ({
          rowKey: row.rowKey,
          packageTypeId: row.packageTypeId ?? undefined,
          grossWeightHundredths: row.grossWeightHundredths,
        })),
        packagingWeightHundredths: line.packagingWeightHundredths,
      },
    };
  });
}

function sumLineManRentMinor(lines: readonly { manRentMinor?: number }[]): number {
  return lines.reduce((sum, line) => sum + (line.manRentMinor ?? 0), 0);
}

function sumLinePackagingRentMinor(lines: readonly { packagingRentMinor?: number }[]): number {
  return lines.reduce((sum, line) => sum + (line.packagingRentMinor ?? 0), 0);
}

function computeLinePackagingRentMinor(
  packageQuantity: number,
  rentPerPackageMinor: number,
): number {
  const product = BigInt(packageQuantity) * BigInt(rentPerPackageMinor);
  if (product > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw conflictError("Line packaging rent exceeds safe integer range.");
  }
  return Number(product);
}

function fingerprintFor(
  draftRevision: number,
  traderId: string,
  businessDate: string,
  policy: CommissionPolicy,
  bill: ReturnType<typeof calculateSaleBillWithPolicy>,
  linePackageQuantities: readonly number[],
  linePackagingRents: readonly number[],
  lineManRents: readonly number[],
): string {
  const material = buildSaleCalculationFingerprintMaterial({
    draftRevision,
    policyId: policy.policyId,
    versionId: policy.versionId,
    traderId,
    businessDate,
    lines: bill.lines,
  });
  return createHash("sha256")
    .update(
      `${material}|pkgQtys:${linePackageQuantities.join(",")}|pkgRents:${linePackagingRents.join(",")}|manRents:${lineManRents.join(",")}`,
      "utf8",
    )
    .digest("hex");
}

function todayUtcCalendarDate(nowIso: string): string {
  return nowIso.slice(0, 10);
}

function toDraftDto(sale: SaleRecord): SaleDraftRecordDto {
  if (sale.status !== "draft") {
    throw conflictError("Sale is not an editable draft.");
  }
  return saleDraftRecordSchema.parse({
    id: sale.id,
    stallId: sale.stallId,
    traderId: sale.traderId,
    businessDate: sale.businessDate,
    status: "draft",
    revision: sale.revision,
    draftReference: sale.draftReference,
    packagingRentMinor: sumLinePackagingRentMinor(sale.lines),
    manRentMinor: sumLineManRentMinor(sale.lines),
    lines: sale.lines.map((line) => ({
      lineId: line.id,
      lineOrder: line.lineOrder,
      farmerId: line.farmerId ?? "",
      vegetableId: line.vegetableId,
      packageTypeId: line.packageTypeId ?? "",
      unitPricePerKgMinor: line.unitPricePerKgMinor,
      packagingWeightHundredths: line.packagingWeightHundredths,
      packageQuantity: line.packageQuantity,
      rentPerPackageMinor: line.rentPerPackageMinor,
      packagingRentMinor: line.packagingRentMinor,
      manRentMinor: line.manRentMinor,
      weights: line.weights.map((weight) => ({
        rowKey: weight.rowKey,
        packageTypeId: weight.packageTypeId ?? undefined,
        grossWeightHundredths: weight.grossWeightHundredths,
      })),
      notes: line.notes,
    })),
    createdAt: sale.createdAt,
    updatedAt: sale.updatedAt,
  });
}

function assertActiveBuyer(
  tx: TxHandle,
  stallId: string,
  traderId: string,
  options?: { allowTemporary?: boolean },
) {
  const buyer = getBuyerById(tx, stallId, traderId);
  if (buyer === null) {
    throw notFoundError("Buyer not found for this stall.");
  }
  if (!buyer.isActive) {
    throw conflictError("Buyer is inactive and cannot be used on a sale.");
  }
  if (!options?.allowTemporary) {
    rejectTemporaryForFinancialWrite(buyer, "Buyer");
  }
  return buyer;
}

function assertActiveFarmer(
  tx: TxHandle,
  stallId: string,
  farmerId: string,
  options?: { allowTemporary?: boolean },
) {
  const farmer = getFarmerById(tx, stallId, farmerId);
  if (farmer === null) {
    throw notFoundError("Farmer not found for this stall.");
  }
  if (!farmer.isActive) {
    throw conflictError("Farmer is inactive and cannot be used on a sale.");
  }
  if (!options?.allowTemporary) {
    rejectTemporaryForFinancialWrite(farmer, "Farmer");
  }
  return farmer;
}

function assertActiveVegetable(tx: TxHandle, stallId: string, vegetableId: string) {
  const vegetable = getVegetableById(tx, stallId, vegetableId);
  if (vegetable === null) {
    throw notFoundError("Vegetable not found for this stall.");
  }
  if (!vegetable.isActive) {
    throw conflictError("Vegetable is inactive and cannot be used on a sale.");
  }
  return vegetable;
}

function assertActivePackageType(tx: TxHandle, stallId: string, packageTypeId: string) {
  const packageType = getPackageTypeById(tx, stallId, packageTypeId);
  if (packageType === null) {
    throw notFoundError("Package type not found for this stall.");
  }
  if (!packageType.isActive) {
    throw conflictError("Package type is inactive and cannot be used on a sale.");
  }
  return packageType;
}

function assertAccountOpened(
  tx: TxHandle,
  stallId: string,
  partyKind: "farmer" | "trader",
  partyId: string,
  label: string,
): void {
  const account = getPartyAccount(tx, stallId, partyKind, partyId);
  if (account === null || account.openingStatus === "not_opened") {
    throw conflictError(`${label} account is not ready for operational posting.`);
  }
}

function mapDraftLinesForInsert(
  deps: CommandDeps,
  lines: readonly SaleDraftLineInput[],
): InsertSaleDraftLineInput[] {
  return lines.map((line) => {
    const lineId = line.lineId ?? deps.createId();
    const packageQuantity = line.packageQuantity ?? Math.max(line.weights.rows.length, 1);
    const rentPerPackageMinor = line.rentPerPackageMinor ?? 0;
    const packagingRentMinor = computeLinePackagingRentMinor(packageQuantity, rentPerPackageMinor);
    return {
      id: lineId,
      farmerId: line.farmerId,
      vegetableId: line.vegetableId,
      packageTypeId: line.packageTypeId,
      unitPricePerKgMinor: line.unitPricePerKgMinor,
      packagingWeightHundredths: line.weights.packagingWeightHundredths ?? 0,
      packageQuantity,
      rentPerPackageMinor,
      packagingRentMinor,
      manRentMinor: line.manRentMinor ?? 0,
      notes: line.notes ?? null,
      weights: line.weights.rows.map((row, index) => ({
        id: deps.createId(),
        rowKey: row.rowKey,
        packageIndex: index + 1,
        packageTypeId: row.packageTypeId ?? null,
        grossWeightHundredths: row.grossWeightHundredths,
      })),
    };
  });
}

function validateDraftReferences(
  tx: TxHandle,
  stallId: string,
  traderId: string,
  lines: readonly SaleDraftLineInput[],
  options?: { excludeSaleId?: string; lockedLineIds?: ReadonlySet<string> },
): void {
  const buyer = assertActiveBuyer(tx, stallId, traderId, { allowTemporary: true });
  assertTemporaryBuyerReusableForNewDraft(tx, {
    stallId,
    buyer,
    excludeSaleId: options?.excludeSaleId,
  });
  for (const line of lines) {
    const farmer = assertActiveFarmer(tx, stallId, line.farmerId, { allowTemporary: true });
    if (line.lineId === undefined || !options?.lockedLineIds?.has(line.lineId)) {
      assertTemporaryFarmerReusableForDraftLine(tx, { stallId, farmer });
    }
    assertActiveVegetable(tx, stallId, line.vegetableId);
    assertActivePackageType(tx, stallId, line.packageTypeId);
  }
}

function assertLockedLinesUnchanged(
  existing: SaleRecord,
  lockedMap: Map<string, string>,
  incomingLines: readonly SaleDraftLineInput[],
): void {
  if (lockedMap.size === 0) {
    return;
  }
  const existingById = new Map(existing.lines.map((line) => [line.id, line]));
  const incomingById = new Map<string, SaleDraftLineInput>();
  for (const line of incomingLines) {
    if (line.lineId !== undefined) {
      incomingById.set(line.lineId, line);
    }
  }

  for (const [lockedLineId, farmerBillNumber] of lockedMap.entries()) {
    const prev = existingById.get(lockedLineId);
    const next = incomingById.get(lockedLineId);
    if (prev === undefined) {
      continue;
    }
    if (next === undefined) {
      throw conflictError(
        `Cannot remove a line already included on farmer bill ${farmerBillNumber}.`,
      );
    }
    const prevWeights = prev.weights.map((w) => w.grossWeightHundredths);
    const nextWeights = next.weights.rows.map((w) => w.grossWeightHundredths);
    const weightsEqual =
      prevWeights.length === nextWeights.length &&
      prevWeights.every((value, idx) => value === nextWeights[idx]);
    const sameLine =
      prev.farmerId === next.farmerId &&
      prev.vegetableId === next.vegetableId &&
      prev.packageTypeId === next.packageTypeId &&
      prev.unitPricePerKgMinor === next.unitPricePerKgMinor &&
      prev.packagingWeightHundredths === (next.weights.packagingWeightHundredths ?? 0) &&
      prev.packageQuantity === (next.packageQuantity ?? Math.max(next.weights.rows.length, 1)) &&
      weightsEqual;
    if (!sameLine) {
      throw conflictError(
        `Cannot modify a line already included on farmer bill ${farmerBillNumber}.`,
      );
    }
  }
}

function applyLockedLineSnapshots(
  sale: SaleRecord,
  lockedIds: ReadonlySet<string>,
  bill: ReturnType<typeof calculateSaleBillWithPolicy>,
): ReturnType<typeof calculateSaleBillWithPolicy> {
  if (lockedIds.size === 0) {
    return bill;
  }
  const existingById = new Map(sale.lines.map((line) => [line.id, line]));
  const mergedLines = bill.lines.map((line) => {
    if (line.lineId === undefined || !lockedIds.has(line.lineId)) {
      return line;
    }
    const stored = existingById.get(line.lineId);
    if (
      stored === undefined ||
      stored.lineSaleAmountMinor === null ||
      stored.appliedCommissionAmountMinor === null ||
      stored.farmerReceivesMinor === null ||
      stored.traderPaysMinor === null ||
      stored.netWeightHundredths === null ||
      stored.commissionPolicyId === null ||
      stored.commissionVersionId === null ||
      stored.commissionBandId === null
    ) {
      return line;
    }
    return {
      ...line,
      grossWeightHundredths: stored.grossWeightHundredths ?? line.grossWeightHundredths,
      netWeightHundredths: stored.netWeightHundredths,
      saleAmountMinor: stored.lineSaleAmountMinor,
      traderPaysMinor: stored.traderPaysMinor,
      farmerReceivesBeforeDeductionsMinor: stored.farmerReceivesMinor,
      commission: {
        ...line.commission,
        policyId: stored.commissionPolicyId,
        versionId: stored.commissionVersionId,
        bandId: stored.commissionBandId,
        appliedRatePerKgMinor:
          stored.appliedCommissionRatePerKgMinor ?? line.commission.appliedRatePerKgMinor,
        commissionMinor: stored.appliedCommissionAmountMinor,
      },
    };
  });

  const farmerEntitlements = new Map<string, number>();
  let totalSaleAmountMinor = 0;
  let totalCommissionMinor = 0;
  let totalTraderPaysMinor = 0;
  let totalFarmerReceivesBeforeDeductionsMinor = 0;
  for (const line of mergedLines) {
    totalSaleAmountMinor += line.saleAmountMinor;
    totalCommissionMinor += line.commission.commissionMinor;
    totalTraderPaysMinor += line.traderPaysMinor;
    totalFarmerReceivesBeforeDeductionsMinor += line.farmerReceivesBeforeDeductionsMinor;
    farmerEntitlements.set(
      line.farmerId,
      (farmerEntitlements.get(line.farmerId) ?? 0) + line.farmerReceivesBeforeDeductionsMinor,
    );
  }

  return {
    ...bill,
    lines: mergedLines,
    totalSaleAmountMinor,
    totalCommissionMinor,
    totalTraderPaysMinor,
    totalFarmerReceivesBeforeDeductionsMinor,
    farmerEntitlements,
  };
}

export function buildSalePreview(
  database: { db: import("@polivo/db-local").LocalDatabase["db"] } | TxHandle,
  sale: SaleRecord,
): SalePreviewResponse {
  if (sale.status !== "draft") {
    throw conflictError("Only draft sales can be previewed.");
  }

  const policy = loadActiveDomainCommissionPolicy(database, sale.stallId);
  const lineInputs =
    sale.lines.length === 0
      ? []
      : sale.lines.every((line) => line.farmerId !== null && line.packageTypeId !== null)
        ? saleLinesToPolicyInputs(sale.lines)
        : [];

  const totalPackagingRentMinor = sumLinePackagingRentMinor(sale.lines);
  const totalManRentMinor = sumLineManRentMinor(sale.lines);
  const readiness = validateSaleBillForFinalization(policy, lineInputs);
  if (policy === null || !readiness.ready) {
    return salePreviewResponseSchema.parse({
      saleId: sale.id,
      draftRevision: sale.revision,
      draftReference: sale.draftReference,
      traderId: sale.traderId,
      businessDate: sale.businessDate,
      commissionPolicyId: policy?.policyId ?? null,
      commissionVersionId: policy?.versionId ?? null,
      calculationFingerprint: null,
      readyToFinalize: false,
      issues: readiness.issues,
      lines: [],
      totalSaleAmountMinor: null,
      packagingRentMinor: totalPackagingRentMinor,
      manRentMinor: totalManRentMinor,
      totalCommissionMinor: null,
      totalTraderPaysMinor: null,
      totalFarmerReceivesBeforeDeductionsMinor: null,
    });
  }

  const lockedRows = listLockedFarmerBilledSaleLines(database, sale.stallId, sale.id);
  const lockedIds = new Set(lockedRows.map((row) => row.saleLineId));
  const bill = applyLockedLineSnapshots(
    sale,
    lockedIds,
    calculateSaleBillWithPolicy(policy, lineInputs),
  );
  const lineById = new Map(sale.lines.map((line) => [line.id, line]));
  const linePackageQuantities = bill.lines.map(
    (line) => lineById.get(line.lineId ?? "")?.packageQuantity ?? 1,
  );
  const lineRentPerPackage = bill.lines.map(
    (line) => lineById.get(line.lineId ?? "")?.rentPerPackageMinor ?? 0,
  );
  const linePackagingRents = bill.lines.map(
    (line) => lineById.get(line.lineId ?? "")?.packagingRentMinor ?? 0,
  );
  const lineManRents = bill.lines.map((line) => lineById.get(line.lineId ?? "")?.manRentMinor ?? 0);
  const manRentIssues = bill.lines.flatMap((line, lineIndex) => {
    const linePackagingRent = linePackagingRents[lineIndex] ?? 0;
    const lineManRent = lineManRents[lineIndex] ?? 0;
    if (lineManRent > line.saleAmountMinor + linePackagingRent) {
      return [
        {
          code: "MAN_RENT_EXCEEDS_LINE_TOTAL",
          message: "Man rent cannot exceed the line buyer subtotal.",
          lineIndex,
        },
      ];
    }
    return [];
  });
  if (manRentIssues.length > 0) {
    return salePreviewResponseSchema.parse({
      saleId: sale.id,
      draftRevision: sale.revision,
      draftReference: sale.draftReference,
      traderId: sale.traderId,
      businessDate: sale.businessDate,
      commissionPolicyId: policy.policyId,
      commissionVersionId: policy.versionId,
      calculationFingerprint: null,
      readyToFinalize: false,
      issues: manRentIssues,
      lines: [],
      totalSaleAmountMinor: bill.totalSaleAmountMinor,
      packagingRentMinor: totalPackagingRentMinor,
      manRentMinor: totalManRentMinor,
      totalCommissionMinor: bill.totalCommissionMinor,
      totalTraderPaysMinor: null,
      totalFarmerReceivesBeforeDeductionsMinor: bill.totalFarmerReceivesBeforeDeductionsMinor,
    });
  }
  const netTraderPaysMinor =
    bill.totalSaleAmountMinor + totalPackagingRentMinor - totalManRentMinor;
  const calculationFingerprint = fingerprintFor(
    sale.revision,
    sale.traderId,
    sale.businessDate,
    policy,
    bill,
    linePackageQuantities,
    linePackagingRents,
    lineManRents,
  );

  return salePreviewResponseSchema.parse({
    saleId: sale.id,
    draftRevision: sale.revision,
    draftReference: sale.draftReference,
    traderId: sale.traderId,
    businessDate: sale.businessDate,
    commissionPolicyId: policy.policyId,
    commissionVersionId: policy.versionId,
    calculationFingerprint,
    readyToFinalize: true,
    issues: [],
    lines: bill.lines.map((line, index) => {
      const packageQuantity = linePackageQuantities[index] ?? 1;
      const rentPerPackageMinor = lineRentPerPackage[index] ?? 0;
      const linePackagingRent = linePackagingRents[index] ?? 0;
      const lineManRent = lineManRents[index] ?? 0;
      return {
        lineId: line.lineId ?? "",
        farmerId: line.farmerId,
        vegetableId: line.vegetableId,
        packageTypeId: line.packageTypeId,
        unitPricePerKgMinor: line.unitPricePerKgMinor,
        packageQuantity,
        grossWeightHundredths: line.grossWeightHundredths,
        packagingWeightHundredths: line.packagingWeightHundredths,
        netWeightHundredths: line.netWeightHundredths,
        saleAmountMinor: line.saleAmountMinor,
        rentPerPackageMinor,
        packagingRentMinor: linePackagingRent,
        commissionPolicyId: line.commission.policyId,
        commissionVersionId: line.commission.versionId,
        commissionBandId: line.commission.bandId,
        appliedCommissionRatePerKgMinor: line.commission.appliedRatePerKgMinor,
        commissionAmountMinor: line.commission.commissionMinor,
        manRentMinor: lineManRent,
        traderPaysMinor: line.saleAmountMinor + linePackagingRent - lineManRent,
        farmerReceivesBeforeDeductionsMinor: line.farmerReceivesBeforeDeductionsMinor,
      };
    }),
    totalSaleAmountMinor: bill.totalSaleAmountMinor,
    packagingRentMinor: totalPackagingRentMinor,
    manRentMinor: totalManRentMinor,
    totalCommissionMinor: bill.totalCommissionMinor,
    totalTraderPaysMinor: netTraderPaysMinor,
    totalFarmerReceivesBeforeDeductionsMinor: bill.totalFarmerReceivesBeforeDeductionsMinor,
  });
}

function toTraderBillDto(args: {
  bill: ReturnType<typeof insertFinalizedTraderBill>;
  sale: SaleRecord;
}): TraderBillRecordDto {
  return traderBillRecordSchema.parse({
    id: args.bill.id,
    stallId: args.bill.stallId,
    saleId: args.bill.saleId,
    traderId: args.bill.traderId,
    traderShortCode: args.bill.traderShortCode,
    traderDisplayName: args.bill.traderDisplayName,
    billType: "trader",
    billNumber: args.bill.billNumber,
    businessDate: args.bill.businessDate,
    status: "finalized",
    totalAmountMinor: args.bill.totalAmountMinor,
    packagingRentMinor: args.bill.packagingRentMinor,
    manRentMinor: args.bill.manRentMinor,
    paymentStatus: args.bill.paymentStatus,
    commissionPolicyId: args.bill.commissionPolicyId,
    commissionVersionId: args.bill.commissionVersionId,
    calculationFingerprint: args.bill.calculationFingerprint,
    lines: args.sale.lines.map((line) => ({
      lineId: line.id,
      lineOrder: line.lineOrder,
      farmerId: line.farmerId!,
      farmerShortCode: line.farmerShortCode!,
      farmerDisplayName: line.farmerDisplayName!,
      vegetableId: line.vegetableId,
      vegetableCode: line.vegetableShortCode!,
      vegetableDisplayName: line.vegetableDisplayName!,
      packageTypeId: line.packageTypeId!,
      packageTypeCode: line.packageTypeShortCode!,
      packageTypeDisplayName: line.packageTypeDisplayName!,
      unitPricePerKgMinor: line.unitPricePerKgMinor,
      packagingWeightHundredths: line.packagingWeightHundredths,
      packageQuantity: line.packageQuantity,
      rentPerPackageMinor: line.rentPerPackageMinor,
      packagingRentMinor: line.packagingRentMinor,
      weights: line.weights.map((weight) => ({
        rowKey: weight.rowKey,
        packageTypeId: weight.packageTypeId ?? undefined,
        grossWeightHundredths: weight.grossWeightHundredths,
      })),
      grossWeightHundredths: line.grossWeightHundredths!,
      netWeightHundredths: line.netWeightHundredths!,
      saleAmountMinor: line.lineSaleAmountMinor!,
      commissionPolicyId: line.commissionPolicyId!,
      commissionVersionId: line.commissionVersionId!,
      commissionBandId: line.commissionBandId!,
      appliedCommissionRatePerKgMinor: line.appliedCommissionRatePerKgMinor!,
      commissionAmountMinor: line.appliedCommissionAmountMinor!,
      manRentMinor: line.manRentMinor,
      traderPaysMinor: line.traderPaysMinor!,
      farmerReceivesBeforeDeductionsMinor: line.farmerReceivesMinor!,
      notes: line.notes,
    })),
    totalCommissionMinor: args.bill.totalCommissionMinor,
    totalFarmerReceivesBeforeDeductionsMinor: args.bill.totalFarmerReceivesMinor,
    postingId: args.bill.postingId,
    finalizedAt: args.bill.finalizedAt,
    createdAt: args.bill.createdAt,
    updatedAt: args.bill.updatedAt,
  });
}

function createDraftDefinition(
  deps: CommandDeps,
): CommandDefinition<CreateSaleDraftRequest, SaleDraftRecordDto> {
  return {
    type: "sale.draft.create",
    version: "1",
    requiredCapability: BILLS_CREATE_CAPABILITY,
    scopeToPrincipal: true,
    execute: ({ tx, context, input }) => {
      validateDraftReferences(tx, context.stallId, input.traderId, input.lines);
      const now = deps.now();
      const businessDate = input.businessDate ?? todayUtcCalendarDate(now);
      const openDraftId = findOpenSaleDraftId(tx, {
        stallId: context.stallId,
        traderId: input.traderId,
        businessDate,
      });
      if (openDraftId !== null) {
        throw conflictError(OPEN_WORKING_BILL_CONFLICT_MESSAGE);
      }
      ensureBillSequencesForStall(tx, context.stallId);
      // ADR 0029: human-readable draft reference from the per-stall draft counter.
      // Allocated inside this transaction; never consumes a trader (T-) bill number.
      ensureDraftSequenceForStall(tx, context.stallId);
      const draftReference = formatDraftReference(allocateNextDraftSequence(tx, context.stallId));
      const mappedLines = mapDraftLinesForInsert(deps, input.lines);
      const created = insertSaleDraft(tx, {
        id: deps.createId(),
        stallId: context.stallId,
        traderId: input.traderId,
        businessDate,
        draftReference,
        packagingRentMinor: sumLinePackagingRentMinor(mappedLines),
        manRentMinor: sumLineManRentMinor(input.lines),
        lines: mappedLines,
        createdAt: now,
        updatedAt: now,
      });
      return toDraftDto(created);
    },
    serializeResult: (result) => JSON.stringify(result),
    deserializeResult: (resultRef) => saleDraftRecordSchema.parse(JSON.parse(resultRef)),
  };
}

export type UpdateSaleDraftCommandInput = UpdateSaleDraftRequest & { saleId: string };

function updateDraftDefinition(
  deps: CommandDeps,
): CommandDefinition<UpdateSaleDraftCommandInput, SaleDraftRecordDto> {
  return {
    type: "sale.draft.update",
    version: "1",
    requiredCapability: BILLS_EDIT_DRAFT_CAPABILITY,
    scopeToPrincipal: true,
    execute: ({ tx, context, input }) => {
      const existing = getSaleById(tx, context.stallId, input.saleId);
      if (existing === null) {
        throw notFoundError("Sale draft not found for this stall.");
      }
      if (existing.status !== "draft") {
        throw conflictError("Only draft sales can be updated.");
      }
      const buyerOrDateChanged =
        existing.traderId !== input.traderId || existing.businessDate !== input.businessDate;
      if (buyerOrDateChanged) {
        const openDraftId = findOpenSaleDraftId(tx, {
          stallId: context.stallId,
          traderId: input.traderId,
          businessDate: input.businessDate,
          excludeSaleId: existing.id,
        });
        if (openDraftId !== null) {
          throw conflictError(OPEN_WORKING_BILL_CONFLICT_MESSAGE);
        }
      }
      const lockedRows = listLockedFarmerBilledSaleLines(tx, context.stallId, existing.id);
      const lockedMap = new Map(lockedRows.map((row) => [row.saleLineId, row.billNumber]));
      assertLockedLinesUnchanged(existing, lockedMap, input.lines);
      const lockedLineIds = new Set(lockedMap.keys());
      validateDraftReferences(tx, context.stallId, input.traderId, input.lines, {
        excludeSaleId: existing.id,
        lockedLineIds,
      });
      try {
        const mappedLines = mapDraftLinesForInsert(deps, input.lines);
        const updated = replaceSaleDraftWithExpectedRevision(tx, {
          stallId: context.stallId,
          saleId: input.saleId,
          expectedRevision: input.expectedRevision,
          traderId: input.traderId,
          businessDate: input.businessDate,
          packagingRentMinor: sumLinePackagingRentMinor(mappedLines),
          manRentMinor: sumLineManRentMinor(input.lines),
          lines: mappedLines,
          lockedLineIds,
          updatedAt: deps.now(),
        });
        return toDraftDto(updated);
      } catch (error) {
        if (error instanceof RevisionConflictError) {
          throw conflictError(error.message);
        }
        throw error;
      }
    },
    serializeResult: (result) => JSON.stringify(result),
    deserializeResult: (resultRef) => saleDraftRecordSchema.parse(JSON.parse(resultRef)),
  };
}

export type AbandonSaleDraftCommandInput = AbandonSaleDraftRequest & { saleId: string };

function abandonDraftDefinition(
  deps: CommandDeps,
): CommandDefinition<AbandonSaleDraftCommandInput, SaleDraftRecordDto> {
  return {
    type: "sale.draft.abandon",
    version: "1",
    requiredCapability: BILLS_EDIT_DRAFT_CAPABILITY,
    scopeToPrincipal: true,
    execute: ({ tx, context, input }) => {
      const existing = getSaleById(tx, context.stallId, input.saleId);
      if (existing === null) {
        throw notFoundError("Sale draft not found for this stall.");
      }
      if (existing.status !== "draft") {
        throw conflictError("Only draft sales can be abandoned.");
      }
      const lockedRows = listLockedFarmerBilledSaleLines(tx, context.stallId, existing.id);
      if (lockedRows.length > 0) {
        const billNumbers = [...new Set(lockedRows.map((row) => row.billNumber))].join(", ");
        throw conflictError(
          `Cannot abandon draft because one or more lines are already included on farmer bill ${billNumbers}.`,
        );
      }
      try {
        const abandoned = abandonSaleDraftWithExpectedRevision(
          tx,
          context.stallId,
          input.saleId,
          input.expectedRevision,
          deps.now(),
        );
        // Abandoned drafts are cancelled; return last draft-shaped snapshot before cancel status.
        return saleDraftRecordSchema.parse({
          ...toDraftDto({
            ...existing,
            revision: abandoned.revision,
            updatedAt: abandoned.updatedAt,
          }),
          // status remains draft in DTO contract for abandon response of prior content;
          // callers should treat abandon as success when command completes.
        });
      } catch (error) {
        if (error instanceof RevisionConflictError) {
          throw conflictError(error.message);
        }
        throw error;
      }
    },
    serializeResult: (result) => JSON.stringify(result),
    deserializeResult: (resultRef) => saleDraftRecordSchema.parse(JSON.parse(resultRef)),
  };
}

export type FinalizeSaleCommandInput = FinalizeSaleRequest & { saleId: string };

function finalizeDefinition(
  deps: CommandDeps,
): CommandDefinition<FinalizeSaleCommandInput, FinalizeSaleResponse> {
  return {
    type: "sale.finalize",
    version: "1",
    requiredCapability: BILLS_FINALIZE_CAPABILITY,
    scopeToPrincipal: true,
    execute: ({
      tx,
      context,
      input,
    }: {
      tx: TxHandle;
      context: ExecutionContext;
      input: FinalizeSaleCommandInput;
    }) => {
      try {
        return executeFinalizeSale(deps, tx, context, input);
      } catch (error) {
        if (error instanceof AppError) {
          throw error;
        }
        const message = error instanceof Error ? error.message : "Sale finalization failed.";
        throw new AppError({
          code: "INTERNAL_ERROR",
          message,
          exposeMessage: true,
          cause: error,
        });
      }
    },
    serializeResult: (result) => JSON.stringify(result),
    deserializeResult: (resultRef) => finalizeSaleResponseSchema.parse(JSON.parse(resultRef)),
  };
}

function executeFinalizeSale(
  deps: CommandDeps,
  tx: TxHandle,
  context: ExecutionContext,
  input: FinalizeSaleCommandInput,
): FinalizeSaleResponse {
  const existing = getSaleById(tx, context.stallId, input.saleId);
  if (existing === null) {
    throw notFoundError("Sale draft not found for this stall.");
  }
  if (existing.status === "finalized") {
    throw conflictError("Sale is already finalized.");
  }
  if (existing.status !== "draft") {
    throw conflictError("Only draft sales can be finalized.");
  }
  if (existing.revision !== input.expectedRevision) {
    throw conflictError("Sale draft revision is stale.");
  }
  if (existing.lines.length === 0) {
    throw validationError("Sale draft is incomplete.", [
      {
        path: "lines",
        code: "INCOMPLETE_DRAFT",
        message: "Sale requires at least one line before finalization.",
      },
    ]);
  }

  const now = deps.now();
  const buyer = assertActiveBuyer(tx, context.stallId, existing.traderId, { allowTemporary: true });
  ensurePartyAccountReadyForPosting(tx, {
    createId: deps.createId,
    stallId: context.stallId,
    partyKind: "trader",
    partyId: buyer.id,
    staffId: context.actorRef,
    now,
  });
  assertAccountOpened(tx, context.stallId, "trader", buyer.id, "Buyer");

  const lineInputs = saleLinesToPolicyInputs(existing.lines);
  for (const line of lineInputs) {
    const farmer = assertActiveFarmer(tx, context.stallId, line.farmerId, { allowTemporary: true });
    assertActiveVegetable(tx, context.stallId, line.vegetableId);
    assertActivePackageType(tx, context.stallId, line.packageTypeId);
    ensurePartyAccountReadyForPosting(tx, {
      createId: deps.createId,
      stallId: context.stallId,
      partyKind: "farmer",
      partyId: farmer.id,
      staffId: context.actorRef,
      now,
    });
    assertAccountOpened(tx, context.stallId, "farmer", line.farmerId, "Farmer");
  }

  const policy = loadActiveDomainCommissionPolicy(tx, context.stallId);
  if (policy === null) {
    throw conflictError("No active commission policy is available for finalization.");
  }

  const lockedRows = listLockedFarmerBilledSaleLines(tx, context.stallId, existing.id);
  const lockedIds = new Set(lockedRows.map((row) => row.saleLineId));

  let bill;
  try {
    bill = applyLockedLineSnapshots(
      existing,
      lockedIds,
      calculateSaleBillWithPolicy(policy, lineInputs),
    );
  } catch (error) {
    mapDomainError(error);
  }

  const lineById = new Map(existing.lines.map((line) => [line.id, line]));
  const linePackageQuantities = bill.lines.map(
    (line) => lineById.get(line.lineId ?? "")?.packageQuantity ?? 1,
  );
  const linePackagingRents = bill.lines.map(
    (line) => lineById.get(line.lineId ?? "")?.packagingRentMinor ?? 0,
  );
  const lineManRents = bill.lines.map((line) => lineById.get(line.lineId ?? "")?.manRentMinor ?? 0);
  for (let index = 0; index < bill.lines.length; index += 1) {
    const line = bill.lines[index]!;
    const linePackagingRent = linePackagingRents[index] ?? 0;
    const lineManRent = lineManRents[index] ?? 0;
    if (lineManRent > line.saleAmountMinor + linePackagingRent) {
      throw conflictError("Man rent cannot exceed the line buyer subtotal.");
    }
  }
  const totalPackagingRentMinor = sumLinePackagingRentMinor(existing.lines);
  const totalManRentMinor = sumLineManRentMinor(existing.lines);
  const netTraderPaysMinor =
    bill.totalSaleAmountMinor + totalPackagingRentMinor - totalManRentMinor;

  const calculationFingerprint = fingerprintFor(
    existing.revision,
    existing.traderId,
    existing.businessDate,
    policy,
    bill,
    linePackageQuantities,
    linePackagingRents,
    lineManRents,
  );
  if (calculationFingerprint !== input.expectedCalculationFingerprint) {
    throw conflictError(
      "Sale calculation is stale. Request a new preview and resubmit finalization.",
    );
  }

  ensureBillSequencesForStall(tx, context.stallId);
  const sequence = allocateNextBillSequence(tx, context.stallId, "trader");
  const billNumber = formatBillNumber("trader", sequence);
  const postingId = deps.createId();
  const traderBillId = deps.createId();

  ensurePartyAccount(tx, {
    id: deps.createId(),
    stallId: context.stallId,
    partyKind: "trader",
    partyId: buyer.id,
    createdAt: now,
    updatedAt: now,
  });

  // Exclude lines already posted via early farmer bill issuance so farmer ledgers are never double-posted.
  const unlockedFarmerEntitlements = new Map<string, number>();
  for (const line of bill.lines) {
    if (line.lineId !== undefined && lockedIds.has(line.lineId)) {
      continue;
    }
    unlockedFarmerEntitlements.set(
      line.farmerId,
      (unlockedFarmerEntitlements.get(line.farmerId) ?? 0) +
        line.farmerReceivesBeforeDeductionsMinor,
    );
  }

  for (const farmerId of unlockedFarmerEntitlements.keys()) {
    ensurePartyAccount(tx, {
      id: deps.createId(),
      stallId: context.stallId,
      partyKind: "farmer",
      partyId: farmerId,
      createdAt: now,
      updatedAt: now,
    });
  }

  const ledgerEntries = [
    {
      entryId: deps.createId(),
      partyKind: "trader" as const,
      partyId: buyer.id,
      amountMinor: netTraderPaysMinor,
    },
    ...[...unlockedFarmerEntitlements.entries()].map(([farmerId, amountMinor]) => ({
      entryId: deps.createId(),
      partyKind: "farmer" as const,
      partyId: farmerId,
      amountMinor,
    })),
  ];

  try {
    postLedgerEntries(tx, {
      postingId,
      stallId: context.stallId,
      sourceType: SALE_SOURCE_TYPE,
      sourceId: existing.id,
      financialEventType: SALE_EVENT_FINALIZED,
      eventSequence: 1,
      businessDate: existing.businessDate,
      recordedAt: now,
      actorStaffId: context.actorRef,
      description: `Sale finalize ${billNumber}`,
      currency: "LKR",
      entries: ledgerEntries,
    });
  } catch (error) {
    if (error instanceof DuplicateFinancialEventError) {
      throw conflictError(error.message);
    }
    throw error;
  }

  const lineSnapshots = bill.lines.map((line) => {
    const farmer = assertActiveFarmer(tx, context.stallId, line.farmerId, { allowTemporary: true });
    const vegetable = assertActiveVegetable(tx, context.stallId, line.vegetableId);
    const packageType = assertActivePackageType(tx, context.stallId, line.packageTypeId);
    const existingLine = lineById.get(line.lineId ?? "");
    const linePackagingRent = existingLine?.packagingRentMinor ?? 0;
    const lineManRent = existingLine?.manRentMinor ?? 0;
    return {
      lineId: line.lineId!,
      farmerId: farmer.id,
      farmerShortCode: farmer.shortCode,
      farmerDisplayName: farmer.displayName,
      vegetableShortCode: vegetable.shortCode,
      vegetableDisplayName: vegetable.displayName,
      packageTypeId: packageType.id,
      packageTypeShortCode: packageType.shortCode,
      packageTypeDisplayName: packageType.displayName,
      grossWeightHundredths: line.grossWeightHundredths,
      netWeightHundredths: line.netWeightHundredths,
      lineSaleAmountMinor: line.saleAmountMinor,
      appliedCommissionRatePerKgMinor: line.commission.appliedRatePerKgMinor,
      appliedCommissionAmountMinor: line.commission.commissionMinor,
      commissionPolicyId: line.commission.policyId,
      commissionVersionId: line.commission.versionId,
      commissionBandId: line.commission.bandId,
      traderPaysMinor: line.saleAmountMinor + linePackagingRent - lineManRent,
      farmerReceivesMinor: line.farmerReceivesBeforeDeductionsMinor,
    };
  });

  let finalizedSale: SaleRecord;
  try {
    finalizedSale = finalizeSaleWithExpectedRevision(tx, {
      stallId: context.stallId,
      saleId: existing.id,
      expectedRevision: input.expectedRevision,
      traderShortCode: buyer.shortCode,
      traderDisplayName: buyer.displayName,
      commissionPolicyId: policy.policyId,
      commissionVersionId: policy.versionId,
      calculationFingerprint,
      postingId,
      totalSaleAmountMinor: bill.totalSaleAmountMinor,
      totalCommissionMinor: bill.totalCommissionMinor,
      totalTraderPaysMinor: netTraderPaysMinor,
      totalFarmerReceivesMinor: bill.totalFarmerReceivesBeforeDeductionsMinor,
      lineSnapshots,
      finalizedAt: now,
      updatedAt: now,
    });
  } catch (error) {
    if (error instanceof RevisionConflictError) {
      throw conflictError(error.message);
    }
    throw error;
  }

  const stallPrintIdentity = getStallPrintIdentity(tx);
  const traderBill = insertFinalizedTraderBill(tx, {
    id: traderBillId,
    stallId: context.stallId,
    saleId: existing.id,
    traderId: buyer.id,
    traderShortCode: buyer.shortCode,
    traderDisplayName: buyer.displayName,
    stallDisplayName: stallPrintIdentity?.displayName ?? null,
    stallAddress: stallPrintIdentity?.address ?? null,
    billNumber,
    businessDate: existing.businessDate,
    totalAmountMinor: netTraderPaysMinor,
    packagingRentMinor: totalPackagingRentMinor,
    manRentMinor: totalManRentMinor,
    totalCommissionMinor: bill.totalCommissionMinor,
    totalFarmerReceivesMinor: bill.totalFarmerReceivesBeforeDeductionsMinor,
    commissionPolicyId: policy.policyId,
    commissionVersionId: policy.versionId,
    calculationFingerprint,
    postingId,
    finalizedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  const billDto = toTraderBillDto({ bill: traderBill, sale: finalizedSale });
  const eventPayload = saleFinalizedEventPayloadSchema.parse({
    saleId: existing.id,
    traderBillId: traderBill.id,
    billNumber,
    traderId: buyer.id,
    businessDate: existing.businessDate,
    totalAmountMinor: netTraderPaysMinor,
    totalCommissionMinor: bill.totalCommissionMinor,
    postingId,
    commissionPolicyId: policy.policyId,
    commissionVersionId: policy.versionId,
    calculationFingerprint,
    lineCount: bill.lines.length,
  });

  const transactionGroupId = deps.createId();
  writeAuditAndOutbox({
    tx,
    context,
    action: "sale.finalized",
    targetType: "sale",
    targetId: existing.id,
    eventType: SALE_FINALIZED_EVENT_TYPE,
    eventSchemaVersion: SALE_FINALIZED_EVENT_SCHEMA_VERSION,
    payload: eventPayload,
    eventId: deps.createId(),
    auditId: deps.createId(),
    now,
    transactionGroupId,
  });
  writeAuditAndOutbox({
    tx,
    context,
    action: "trader_bill.issued",
    targetType: "trader_bill",
    targetId: traderBill.id,
    eventType: TRADER_BILL_ISSUED_EVENT_TYPE,
    eventSchemaVersion: TRADER_BILL_ISSUED_EVENT_SCHEMA_VERSION,
    payload: eventPayload,
    eventId: deps.createId(),
    auditId: deps.createId(),
    now,
    transactionGroupId,
  });

  return finalizeSaleResponseSchema.parse({
    saleId: existing.id,
    traderBillId: traderBill.id,
    billNumber,
    postingId,
    bill: billDto,
  });
}

type CommandMeta = {
  requestId: string;
  idempotencyKey: string;
  deviceProof?: import("../auth/device-proof.js").DeviceProof;
  sessionSecret?: string;
  method?: string;
  path?: string;
};

export function runCreateSaleDraftCommand(
  deps: CommandDeps,
  input: CreateSaleDraftRequest,
  meta: CommandMeta,
): SaleDraftRecordDto {
  return runIdempotentCommand(deps, createDraftDefinition(deps), {
    input: createSaleDraftRequestSchema.parse(input),
    ...meta,
  });
}

export function runUpdateSaleDraftCommand(
  deps: CommandDeps,
  input: UpdateSaleDraftCommandInput,
  meta: CommandMeta,
): SaleDraftRecordDto {
  const { saleId, ...body } = input;
  return runIdempotentCommand(deps, updateDraftDefinition(deps), {
    input: { saleId, ...updateSaleDraftRequestSchema.parse(body) },
    ...meta,
  });
}

export function runAbandonSaleDraftCommand(
  deps: CommandDeps,
  input: AbandonSaleDraftCommandInput,
  meta: CommandMeta,
): SaleDraftRecordDto {
  const { saleId, ...body } = input;
  return runIdempotentCommand(deps, abandonDraftDefinition(deps), {
    input: { saleId, ...abandonSaleDraftRequestSchema.parse(body) },
    ...meta,
  });
}

export function runFinalizeSaleCommand(
  deps: CommandDeps,
  input: FinalizeSaleCommandInput,
  meta: CommandMeta,
): FinalizeSaleResponse {
  const { saleId, ...body } = input;
  return runIdempotentCommand(deps, finalizeDefinition(deps), {
    input: { saleId, ...finalizeSaleRequestSchema.parse(body) },
    ...meta,
  });
}

export function loadFinalizedTraderBillDto(
  database: { db: import("@polivo/db-local").LocalDatabase["db"] },
  stallId: string,
  billId: string,
): TraderBillRecordDto | null {
  const bill = getTraderBillById(database, stallId, billId);
  if (bill === null) {
    return null;
  }
  const sale = getSaleById(database, stallId, bill.saleId);
  if (sale === null || sale.status !== "finalized") {
    return null;
  }
  return toTraderBillDto({ bill, sale });
}

export function loadFinalizedTraderBillBySaleDto(
  database: { db: import("@polivo/db-local").LocalDatabase["db"] },
  stallId: string,
  saleId: string,
): TraderBillRecordDto | null {
  const bill = getTraderBillBySaleId(database, stallId, saleId);
  if (bill === null) {
    return null;
  }
  const sale = getSaleById(database, stallId, bill.saleId);
  if (sale === null || sale.status !== "finalized") {
    return null;
  }
  return toTraderBillDto({ bill, sale });
}
