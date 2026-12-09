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
  /** Preserved for finalize gating and line edit; omit when identity lookup failed. */
  farmerRegistrationClassification?: "permanent" | "temporary";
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
  /** Per-line man rent deduction (minor units >= 0). Reduces buyer payable only. */
  manRentMinor: number;
  vegetableValueMinor: number;
  buyerLineTotalMinor: number;
};

export type BuyerBillLineDraftInput = {
  lineId?: string;
  farmerId: string;
  farmerShortCode: string;
  farmerDisplayName: string;
  farmerRegistrationClassification?: "permanent" | "temporary";
  vegetableId: string;
  vegetableShortCode: string;
  vegetableDisplayName: string;
  packageTypeId: string;
  packageTypeShortCode: string;
  packageTypeDisplayName: string;
  quantityText: string;
  grossWeightText: string;
  unitPriceText: string;
  manRentText?: string;
  deductionPerPackageHundredths: number;
  /** F5 vegetable×package rule rent; preview-only while Decision 02 is open. */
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

/**
 * Build an accepted Layout B line and the Phase 22 sale-draft payload.
 * Packaging rent stays preview-only from the F5 rule; durable storage uses weight + price only.
 * There is no line-level rent override on Buyer Bill.
 */
export function buildBuyerBillLine(input: BuyerBillLineDraftInput): BuyerBillLineBuildResult {
  let packageQuantity: number;
  let grossWeightHundredths: number;
  let unitPricePerKgMinor: number;
  try {
    packageQuantity = parseNonNegativeInt(input.quantityText, "package quantity");
    if (packageQuantity < 1) {
      return { ok: false, message: "Enter a package quantity of at least 1.", field: "quantity" };
    }
    grossWeightHundredths = weightHundredthsFromMajorDecimalString(input.grossWeightText.trim());
    unitPricePerKgMinor = moneyMinorFromMajorDecimalString(input.unitPriceText.trim());
  } catch (error) {
    const message = error instanceof DomainError ? error.message : "Invalid line input.";
    return { ok: false, message };
  }

  const rentPerPackageMinor = input.configuredRentPerPackageMinor;
  if (unitPricePerKgMinor < 0) {
    return { ok: false, message: "Price cannot be negative.", field: "price" };
  }
  if (rentPerPackageMinor < 0) {
    return {
      ok: false,
      message: "Configured packaging rent cannot be negative.",
      field: "package",
    };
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

  const parsedManRent = parseManRentInput(input.manRentText ?? "");
  if (!parsedManRent.ok) {
    return { ok: false, message: parsedManRent.message, field: "man_rent" };
  }
  if (parsedManRent.amountMinor > preview.buyerLineTotalMinor) {
    return {
      ok: false,
      message: "Man rent cannot exceed the line buyer subtotal.",
      field: "man_rent",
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
    packageQuantity,
    rentPerPackageMinor,
    manRentMinor: parsedManRent.amountMinor,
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
      farmerRegistrationClassification: input.farmerRegistrationClassification,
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
      manRentMinor: parsedManRent.amountMinor,
      vegetableValueMinor: preview.vegetableValueMinor,
      buyerLineTotalMinor: preview.buyerLineTotalMinor - parsedManRent.amountMinor,
    },
  };
}

/** Rehydrate a saved draft line into Layout B display fields, preserving persisted bag qty and packaging rent. */
export function acceptedLineFromSaleDraftLine(
  line: SaleDraftLineRecordDto,
  refs: {
    farmerShortCode: string;
    farmerDisplayName: string;
    farmerRegistrationClassification?: "permanent" | "temporary";
    vegetableShortCode: string;
    vegetableDisplayName: string;
    packageTypeShortCode: string;
    packageTypeDisplayName: string;
  },
): BuyerBillAcceptedLine {
  const grossWeightHundredths =
    line.weights.reduce((sum, row) => sum + row.grossWeightHundredths, 0) || 0;
  const packageQuantity = Math.max(line.packageQuantity ?? line.weights.length, 1);
  const netWeightHundredths = Math.max(0, grossWeightHundredths - line.packagingWeightHundredths);
  const rentPerPackageMinor = line.rentPerPackageMinor ?? 0;
  const totalPackagingRentMinor = line.packagingRentMinor ?? packageQuantity * rentPerPackageMinor;
  let vegetableValueMinor: number;
  try {
    const preview = calculatePackageRulePreview({
      grossWeightHundredths,
      packageQuantity: 1,
      deductionPerPackageHundredths: line.packagingWeightHundredths,
      rentPerPackageMinor: 0,
      pricePerKgMinor: line.unitPricePerKgMinor,
    });
    vegetableValueMinor = preview.vegetableValueMinor;
  } catch {
    vegetableValueMinor = 0;
  }
  const manRentMinor = line.manRentMinor ?? 0;
  return {
    lineId: line.lineId,
    farmerId: line.farmerId,
    farmerShortCode: refs.farmerShortCode,
    farmerDisplayName: refs.farmerDisplayName,
    farmerRegistrationClassification: refs.farmerRegistrationClassification,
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
    rentPerPackageMinor,
    totalPackagingRentMinor,
    manRentMinor,
    vegetableValueMinor,
    buyerLineTotalMinor: Math.max(0, vegetableValueMinor + totalPackagingRentMinor - manRentMinor),
  };
}

export function parseManRentInput(
  raw: string,
): { ok: true; amountMinor: number } | { ok: false; message: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: true, amountMinor: 0 };
  }
  if (trimmed.startsWith("-")) {
    return { ok: false, message: "Man rent cannot be negative." };
  }
  try {
    const amountMinor = moneyMinorFromMajorDecimalString(trimmed);
    if (amountMinor < 0) {
      return { ok: false, message: "Man rent cannot be negative." };
    }
    return { ok: true, amountMinor };
  } catch (error) {
    const message = error instanceof DomainError ? error.message : "Enter a valid man rent amount.";
    return { ok: false, message };
  }
}

export function summarizeBuyerBillLines(lines: readonly BuyerBillAcceptedLine[]): {
  vegetableSubtotalMinor: number;
  manRentMinor: number;
  netBuyerTotalMinor: number;
  packageCount: number;
  packagingRentMinor: number;
  unroundedTotalMinor: number;
  nearestRupeeTotalMinor: number;
  roundingDifferenceMinor: number;
  postingEnabled: false;
  roundingAuthoritative: false;
} {
  const vegetableSubtotalMinor = lines.reduce((sum, line) => sum + line.vegetableValueMinor, 0);
  const manRentMinor = lines.reduce((sum, line) => sum + line.manRentMinor, 0);
  const packagingRentMinor = lines.reduce((sum, line) => sum + line.totalPackagingRentMinor, 0);
  const packageCount = lines.reduce((sum, line) => sum + line.packageQuantity, 0);
  const totals = previewBuyerBillTotals(lines.map((line) => line.buyerLineTotalMinor));
  return {
    vegetableSubtotalMinor,
    manRentMinor,
    netBuyerTotalMinor: Math.max(0, vegetableSubtotalMinor + packagingRentMinor - manRentMinor),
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
    packageQuantity: line.packageQuantity,
    rentPerPackageMinor: line.rentPerPackageMinor,
    manRentMinor: line.manRentMinor,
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

/** True when the buyer or any accepted line farmer is temporary (Finish stays blocked). */
export function draftHasTemporaryParty(
  buyer: { registrationClassification?: "permanent" | "temporary" } | null,
  lines: readonly BuyerBillAcceptedLine[],
): boolean {
  if (buyer !== null && isTemporaryParty(buyer)) {
    return true;
  }
  return lines.some((line) => line.farmerRegistrationClassification === "temporary");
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

/** Empty package picker when the selected vegetable has no active rules yet. */
export function noPackagingRulesForVegetableMessage(vegetableShortCode: string): string {
  return (
    `No packaging rules for ${vegetableShortCode}. ` +
    "Open F5 Catalog, select this vegetable, enter deduction and rent for each package, " +
    "then click Save rule on that package row (not Save name)."
  );
}

/** Package ids that have an active vegetable×package rule. */
export function activePackageTypeIdsFromRules(
  rules: readonly { packageTypeId: string; isActive: boolean }[],
): Set<string> {
  return new Set(rules.filter((rule) => rule.isActive).map((rule) => rule.packageTypeId));
}

/** Keep only packages that have an active rule for the selected vegetable. */
export function filterPackagesByActiveRules<T extends { id: string }>(
  packages: readonly T[],
  rules: readonly { packageTypeId: string; isActive: boolean }[],
): T[] {
  const allowed = activePackageTypeIdsFromRules(rules);
  return packages.filter((item) => allowed.has(item.id));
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

export type OpenWorkingDraftCandidate = {
  id: string;
  businessDate: string;
  lineCount: number;
  updatedAt: string;
};

/**
 * One open draft per buyer per working date.
 * Prefer the latest draft that already has lines. If every match is empty, use the latest empty one.
 */
export function pickOpenWorkingDraft(
  items: readonly OpenWorkingDraftCandidate[],
  businessDate: string,
): OpenWorkingDraftCandidate | null {
  const matching = items.filter((item) => item.businessDate === businessDate);
  if (matching.length === 0) {
    return null;
  }
  const withLines = matching.filter((item) => item.lineCount > 0);
  const pool = withLines.length > 0 ? withLines : matching;
  return pool.reduce((best, item) => {
    if (item.updatedAt !== best.updatedAt) {
      return item.updatedAt > best.updatedAt ? item : best;
    }
    return item.id > best.id ? item : best;
  });
}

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

export type BuyerBillCloseAction = "noop" | "close_directly" | "save_and_close";

/**
 * Decide what F10 / "Back / F10 save & close" should do for a draft Buyer Bill popup.
 *
 * - Ignore while a request or initial load is in flight.
 * - Preserve unsaved in-progress line input by routing through save validation (Phase 43E §38.3).
 * - Close directly when nothing changed, or when no draft has been created and zero lines were
 *   accepted (no empty 0-line draft is created on close).
 * - Otherwise save durably and close only if the save succeeds.
 */
export function resolveBuyerBillCloseAction(input: {
  busy: boolean;
  loading: boolean;
  dirty: boolean;
  entryDirty: boolean;
  saleId: string | null;
  lineCount: number;
}): BuyerBillCloseAction {
  if (input.busy || input.loading) {
    return "noop";
  }
  if (input.entryDirty) {
    return "save_and_close";
  }
  if (!input.dirty) {
    return "close_directly";
  }
  if (input.saleId === null && input.lineCount === 0) {
    return "close_directly";
  }
  return "save_and_close";
}
