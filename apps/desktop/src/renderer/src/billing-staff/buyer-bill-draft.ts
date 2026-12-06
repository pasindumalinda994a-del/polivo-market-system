import type { SaleDraftLineInput, SaleDraftLineRecordDto } from "@polivo/contracts";
import {
  DomainError,
  calculatePackageRulePreview,
  moneyMinorFromMajorDecimalString,
  previewBuyerBillTotals,
  weightHundredthsFromMajorDecimalString,
  weightHundredthsToMajorDecimalString,
  type PackageRulePreviewResult,
} from "@polivo/domain";

import { newClientId } from "../billing/billing-format";

/** Accepted draft line held in the Buyer Bill popup before/after durable save. */
export type BuyerBillAcceptedLine = {
  lineId: string;
  farmerId: string;
  farmerShortCode: string;
  farmerDisplayName: string;
  vegetableId: string;
  vegetableShortCode: string;
  vegetableDisplayName: string;
  packageTypeId: string;
  packageTypeShortCode: string;
  packageTypeDisplayName: string;
  packageQuantity: number;
  grossWeightHundredths: number;
  packagingWeightHundredths: number;
  netWeightHundredths: number;
  unitPricePerKgMinor: number;
  /** Preview-only rent used for Layout B summary; not posted while Decision 02 is open. */
  rentPerPackageMinor: number;
  totalPackagingRentMinor: number;
  vegetableValueMinor: number;
  buyerLineTotalMinor: number;
};

export type BuyerBillLineDraftInput = {
  lineId?: string;
  farmerId: string;
  farmerShortCode: string;
  farmerDisplayName: string;
  vegetableId: string;
  vegetableShortCode: string;
  vegetableDisplayName: string;
  packageTypeId: string;
  packageTypeShortCode: string;
  packageTypeDisplayName: string;
  quantityText: string;
  grossWeightText: string;
  unitPriceText: string;
  /** Explicit rent override text; blank means use configured rent for preview. */
  rentText: string;
  deductionPerPackageHundredths: number;
  configuredRentPerPackageMinor: number;
};

export type BuyerBillLineBuildResult =
  | { ok: true; line: BuyerBillAcceptedLine; saleLine: SaleDraftLineInput }
  | { ok: false; message: string; field?: string };

function parseNonNegativeInt(value: string, label: string): number {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new DomainError("REQUIRED", `Enter ${label}.`);
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new DomainError("INVALID_QUANTITY", `${label} must be a whole number.`);
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new DomainError("INVALID_QUANTITY", `${label} must be a whole number.`);
  }
  return parsed;
}

function resolveRentPerPackageMinor(
  rentText: string,
  configuredRentPerPackageMinor: number,
): { rentPerPackageMinor: number; usedConfiguredDefault: boolean } {
  const trimmed = rentText.trim();
  if (trimmed.length === 0) {
    return {
      rentPerPackageMinor: configuredRentPerPackageMinor,
      usedConfiguredDefault: true,
    };
  }
  return {
    rentPerPackageMinor: moneyMinorFromMajorDecimalString(trimmed),
    usedConfiguredDefault: false,
  };
}

/**
 * Build an accepted Layout B line and the Phase 22 sale-draft payload.
 * Packaging rent stays preview-only; durable storage uses weight + price only.
 */
export function buildBuyerBillLine(input: BuyerBillLineDraftInput): BuyerBillLineBuildResult {
  let packageQuantity: number;
  let grossWeightHundredths: number;
  let unitPricePerKgMinor: number;
  let rentPerPackageMinor: number;
  try {
    packageQuantity = parseNonNegativeInt(input.quantityText, "package quantity");
    if (packageQuantity < 1) {
      return { ok: false, message: "Enter a package quantity of at least 1.", field: "quantity" };
    }
    grossWeightHundredths = weightHundredthsFromMajorDecimalString(input.grossWeightText.trim());
    unitPricePerKgMinor = moneyMinorFromMajorDecimalString(input.unitPriceText.trim());
    rentPerPackageMinor = resolveRentPerPackageMinor(
      input.rentText,
      input.configuredRentPerPackageMinor,
    ).rentPerPackageMinor;
  } catch (error) {
    const message = error instanceof DomainError ? error.message : "Invalid line input.";
    return { ok: false, message };
  }

  if (unitPricePerKgMinor < 0) {
    return { ok: false, message: "Price cannot be negative.", field: "price" };
  }
  if (rentPerPackageMinor < 0) {
    return { ok: false, message: "Rent cannot be negative.", field: "rent" };
  }

  let preview: PackageRulePreviewResult;
  try {
    preview = calculatePackageRulePreview({
      grossWeightHundredths,
      packageQuantity,
      deductionPerPackageHundredths: input.deductionPerPackageHundredths,
      rentPerPackageMinor,
      pricePerKgMinor: unitPricePerKgMinor,
    });
  } catch (error) {
    const message = error instanceof DomainError ? error.message : "Calculation failed.";
    return { ok: false, message };
  }

  if (preview.zeroNetWeight) {
    return {
      ok: false,
      message: "Net billing weight is zero. Adjust gross weight or package quantity.",
      field: "gross",
    };
  }

  const lineId = input.lineId ?? newClientId("line");
  const rowKey = newClientId("pkg");
  const saleLine: SaleDraftLineInput = {
    lineId,
    farmerId: input.farmerId,
    vegetableId: input.vegetableId,
    packageTypeId: input.packageTypeId,
    unitPricePerKgMinor,
    weights: {
      rows: [
        {
          rowKey,
          packageTypeId: input.packageTypeId,
          grossWeightHundredths,
        },
      ],
      packagingWeightHundredths: preview.totalWeightDeductionHundredths,
    },
  };

  return {
    ok: true,
    saleLine,
    line: {
      lineId,
      farmerId: input.farmerId,
      farmerShortCode: input.farmerShortCode,
      farmerDisplayName: input.farmerDisplayName,
      vegetableId: input.vegetableId,
      vegetableShortCode: input.vegetableShortCode,
      vegetableDisplayName: input.vegetableDisplayName,
      packageTypeId: input.packageTypeId,
      packageTypeShortCode: input.packageTypeShortCode,
      packageTypeDisplayName: input.packageTypeDisplayName,
      packageQuantity,
      grossWeightHundredths,
      packagingWeightHundredths: preview.totalWeightDeductionHundredths,
      netWeightHundredths: preview.netBillingWeightHundredths,
      unitPricePerKgMinor,
      rentPerPackageMinor,
      totalPackagingRentMinor: preview.totalPackagingRentMinor,
      vegetableValueMinor: preview.vegetableValueMinor,
      buyerLineTotalMinor: preview.buyerLineTotalMinor,
    },
  };
}

/** Rehydrate a saved Phase 22 draft line into Layout B display fields (rent preview defaults to 0). */
export function acceptedLineFromSaleDraftLine(
  line: SaleDraftLineRecordDto,
  refs: {
    farmerShortCode: string;
    farmerDisplayName: string;
    vegetableShortCode: string;
    vegetableDisplayName: string;
    packageTypeShortCode: string;
    packageTypeDisplayName: string;
  },
): BuyerBillAcceptedLine {
  const grossWeightHundredths =
    line.weights.reduce((sum, row) => sum + row.grossWeightHundredths, 0) || 0;
  const packageQuantity = Math.max(line.weights.length, 1);
  const netWeightHundredths = Math.max(0, grossWeightHundredths - line.packagingWeightHundredths);
  let vegetableValueMinor = 0;
  try {
    const preview = calculatePackageRulePreview({
      grossWeightHundredths,
      packageQuantity,
      deductionPerPackageHundredths:
        packageQuantity > 0
          ? Math.floor(line.packagingWeightHundredths / packageQuantity)
          : line.packagingWeightHundredths,
      rentPerPackageMinor: 0,
      pricePerKgMinor: line.unitPricePerKgMinor,
    });
    vegetableValueMinor = preview.vegetableValueMinor;
  } catch {
    vegetableValueMinor = 0;
  }
  return {
    lineId: line.lineId,
    farmerId: line.farmerId,
    farmerShortCode: refs.farmerShortCode,
    farmerDisplayName: refs.farmerDisplayName,
    vegetableId: line.vegetableId,
    vegetableShortCode: refs.vegetableShortCode,
    vegetableDisplayName: refs.vegetableDisplayName,
    packageTypeId: line.packageTypeId,
    packageTypeShortCode: refs.packageTypeShortCode,
    packageTypeDisplayName: refs.packageTypeDisplayName,
    packageQuantity,
    grossWeightHundredths,
    packagingWeightHundredths: line.packagingWeightHundredths,
    netWeightHundredths,
    unitPricePerKgMinor: line.unitPricePerKgMinor,
    rentPerPackageMinor: 0,
    totalPackagingRentMinor: 0,
    vegetableValueMinor,
    buyerLineTotalMinor: vegetableValueMinor,
  };
}

export function summarizeBuyerBillLines(lines: readonly BuyerBillAcceptedLine[]): {
  vegetableSubtotalMinor: number;
  packageCount: number;
  packagingRentMinor: number;
  unroundedTotalMinor: number;
  nearestRupeeTotalMinor: number;
  roundingDifferenceMinor: number;
  postingEnabled: false;
  roundingAuthoritative: false;
} {
  const vegetableSubtotalMinor = lines.reduce((sum, line) => sum + line.vegetableValueMinor, 0);
  const packagingRentMinor = lines.reduce((sum, line) => sum + line.totalPackagingRentMinor, 0);
  const packageCount = lines.reduce((sum, line) => sum + line.packageQuantity, 0);
  const totals = previewBuyerBillTotals(lines.map((line) => line.buyerLineTotalMinor));
  return {
    vegetableSubtotalMinor,
    packageCount,
    packagingRentMinor,
    unroundedTotalMinor: totals.unroundedTotalMinor,
    nearestRupeeTotalMinor: totals.nearestRupeeTotalMinor,
    roundingDifferenceMinor: totals.roundingDifferenceMinor,
    postingEnabled: false,
    roundingAuthoritative: false,
  };
}

export function toSaleDraftLines(lines: readonly BuyerBillAcceptedLine[]): SaleDraftLineInput[] {
  return lines.map((line) => ({
    lineId: line.lineId,
    farmerId: line.farmerId,
    vegetableId: line.vegetableId,
    packageTypeId: line.packageTypeId,
    unitPricePerKgMinor: line.unitPricePerKgMinor,
    weights: {
      rows: [
        {
          rowKey: `${line.lineId}-w0`,
          packageTypeId: line.packageTypeId,
          grossWeightHundredths: line.grossWeightHundredths,
        },
      ],
      packagingWeightHundredths: line.packagingWeightHundredths,
    },
  }));
}

export function formatWeightMajor(hundredths: number): string {
  return weightHundredthsToMajorDecimalString(hundredths);
}

export function isTemporaryParty(party: {
  registrationClassification?: "permanent" | "temporary";
}): boolean {
  return party.registrationClassification === "temporary";
}

export const TEMPORARY_DRAFT_BLOCKED_MESSAGE =
  "Temporary parties cannot be linked to buyer drafts yet. Register a permanent identity or wait for temporary draft linkage.";

export function blankRentNeedsConfirm(
  rentText: string,
  configuredRentPerPackageMinor: number,
): boolean {
  return rentText.trim().length === 0 && configuredRentPerPackageMinor > 0;
}

/** Fail-closed Layout B copy when veg×package has no active packaging rule. */
export function missingPackagingRuleMessage(input: {
  vegetableShortCode: string;
  packageTypeShortCode: string;
}): string {
  return (
    `No packaging rule for ${input.vegetableShortCode} + ${input.packageTypeShortCode}. ` +
    "Open F5 Catalog, select this vegetable, enter deduction and rent, click Save rule on that package row " +
    "(not Save name). Use 0 only when intentional. After saving, reselect the vegetable here if the error remains."
  );
}

/** Distinct from a true missing rule when GET package-rules fails. */
export function packagingRulesLoadFailedMessage(detail?: string): string {
  const trimmed = detail?.trim() ?? "";
  if (trimmed.length > 0) {
    return `Could not load packaging rules. ${trimmed}`;
  }
  return "Could not load packaging rules. Check host connection and catalog.manage, then reselect the vegetable.";
}

export const UNSAVED_DRAFT_REFERENCE_LABEL = "Unsaved draft";

/**
 * Header label for the read-only draft reference (ADR 0029).
 * Prefers the human-readable `D-00001` reference; falls back to the sale id only for drafts
 * created before migration 028; shows "Unsaved draft" before the first save.
 */
export function resolveDraftReferenceLabel(input: {
  saleId: string | null;
  draftReference: string | null | undefined;
}): string {
  if (input.draftReference && input.draftReference.length > 0) {
    return input.draftReference;
  }
  if (input.saleId && input.saleId.length > 0) {
    return input.saleId;
  }
  return UNSAVED_DRAFT_REFERENCE_LABEL;
}
