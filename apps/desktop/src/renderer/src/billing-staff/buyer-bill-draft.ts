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
 * A null `businessDate` matches every listed draft. Buyer entry always passes the working date,
 * so a previous day's draft is not treated as today's bill.
 */
export function pickOpenWorkingDraft(
  items: readonly OpenWorkingDraftCandidate[],
  businessDate: string | null,
): OpenWorkingDraftCandidate | null {
  const matching =
    businessDate === null
      ? [...items]
      : items.filter((item) => item.businessDate === businessDate);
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
 * After create conflict reopens an existing draft, keep server lines and append
 * any pending local lines that are not already on that draft.
 */
export function mergeReopenedDraftLines(
  baseLines: readonly BuyerBillAcceptedLine[],
  pendingLines: readonly BuyerBillAcceptedLine[],
): BuyerBillAcceptedLine[] {
  const baseIds = new Set(baseLines.map((line) => line.lineId));
  const additions = pendingLines.filter((line) => !baseIds.has(line.lineId));
  return [...baseLines, ...additions];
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

export type BuyerBillCloseAction =
  | "noop"
  | "close_directly"
  | "save_and_close"
  /** An unfinished line is open: ask the operator to drop it before closing. */
  | "confirm_drop_entry";

export type BuyerBillEscapeAction = "noop" | "clear_entry" | "dismiss_confirm";

/**
 * Decide what F10 / "Back / F10 save & close" should do for a draft Buyer Bill popup.
 *
 * - Ignore while a request or initial load is in flight.
 * - An unfinished in-progress line never blocks closing: ask the operator to drop it first
 *   (`confirm_drop_entry`). The post-drop action is resolved again with `entryDirty: false`.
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
    return "confirm_drop_entry";
  }
  if (!input.dirty) {
    return "close_directly";
  }
  if (input.saleId === null && input.lineCount === 0) {
    return "close_directly";
  }
  return "save_and_close";
}

/**
 * Decide what a plain Esc does on the primary Buyer Bill popup before the generic close path runs.
 *
 * - While the drop-line confirmation is open, Esc dismisses it and keeps editing.
 * - While an unfinished line is open, Esc clears only that line (accepted lines are untouched).
 * - Otherwise the generic close path applies (`noop` here, handled by the workspace).
 */
export function resolveBuyerBillEscapeAction(input: {
  busy: boolean;
  loading: boolean;
  entryDirty: boolean;
  confirmDropOpen: boolean;
}): BuyerBillEscapeAction {
  if (input.confirmDropOpen) {
    return "dismiss_confirm";
  }
  if (input.busy || input.loading) {
    return "noop";
  }
  if (input.entryDirty) {
    return "clear_entry";
  }
  return "noop";
}

/**
 * Step the highlighted index in the Buyer Bill recent-drafts carousel.
 *
 * - `next` (ArrowRight): `null -> 0 -> 1 -> ... -> 0`.
 * - `prev` (ArrowLeft): `null -> count - 1 -> ... -> 0`.
 * - Empty list (`count <= 0`): always `null`.
 */
export function stepDraftCarouselIndex(
  currentIndex: number | null,
  direction: "prev" | "next",
  count: number,
): number | null {
  if (count <= 0) {
    return null;
  }
  if (currentIndex === null || currentIndex < 0 || currentIndex >= count) {
    return direction === "next" ? 0 : count - 1;
  }
  return direction === "next" ? (currentIndex + 1) % count : (currentIndex - 1 + count) % count;
}

const DECIMAL_INPUT_PATTERN = /^\d*(\.\d{0,2})?$/;
const WHOLE_NUMBER_INPUT_PATTERN = /^\d*$/;

/** True when a decimal field value (Gross kg, Price / kg, Man rent) contains only digits and up to 2 decimal places. */
export function isAllowedDecimalInput(value: string): boolean {
  return DECIMAL_INPUT_PATTERN.test(value);
}

/** True when a whole-number field value (Package qty) contains digits only. */
export function isAllowedWholeNumberInput(value: string): boolean {
  return WHOLE_NUMBER_INPUT_PATTERN.test(value);
}

/**
 * Return true when a keydown event should be prevented on a numeric-only input.
 * Allows modifier shortcuts, non-printable keys (Backspace, Tab, Enter, Arrows, F-keys, Shift),
 * digits 0-9, and a single decimal point in decimal mode.
 */
export function shouldBlockNumericKeyDown(
  event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean },
  currentValue: string,
  mode: "decimal" | "integer",
): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return false;
  }
  if (event.key.length > 1) {
    return false;
  }
  if (/^\d$/.test(event.key)) {
    return false;
  }
  if (mode === "decimal" && event.key === "." && !currentValue.includes(".")) {
    return false;
  }
  return true;
}

export type FieldAdvanceValidationResult = { ok: true } | { ok: false; message: string };

/** Validate Gross kg before Enter moves focus to Price / kg. */
export function validateGrossKgForAdvance(text: string): FieldAdvanceValidationResult {
  const trimmed = text.trim();
  if (trimmed.length === 0 || !isAllowedDecimalInput(trimmed)) {
    return { ok: false, message: "Enter a valid gross weight greater than 0." };
  }
  try {
    const hundredths = weightHundredthsFromMajorDecimalString(trimmed);
    if (hundredths <= 0) {
      return { ok: false, message: "Enter a valid gross weight greater than 0." };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: "Enter a valid gross weight greater than 0." };
  }
}

/** Validate Price / kg before Enter moves focus to Package qty. */
export function validatePriceForAdvance(text: string): FieldAdvanceValidationResult {
  const trimmed = text.trim();
  if (trimmed.length === 0 || !isAllowedDecimalInput(trimmed)) {
    return { ok: false, message: "Enter a valid price greater than 0." };
  }
  try {
    const minor = moneyMinorFromMajorDecimalString(trimmed);
    if (minor <= 0) {
      return { ok: false, message: "Enter a valid price greater than 0." };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: "Enter a valid price greater than 0." };
  }
}

/** Validate Package qty before Enter moves focus to Man rent (-). */
export function validatePackageQtyForAdvance(text: string): FieldAdvanceValidationResult {
  const trimmed = text.trim();
  if (trimmed.length === 0 || !isAllowedWholeNumberInput(trimmed)) {
    return { ok: false, message: "Enter a whole number package quantity of at least 1." };
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return { ok: false, message: "Enter a whole number package quantity of at least 1." };
  }
  return { ok: true };
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Step a YYYY-MM-DD calendar date by `deltaDays` using UTC to avoid DST/timezone drift.
 * Returns the original string unchanged if not a valid YYYY-MM-DD date.
 */
export function stepIsoDate(isoDate: string, deltaDays: number): string {
  const match = ISO_DATE_PATTERN.exec(isoDate.trim());
  if (!match) {
    return isoDate;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  if (Number.isNaN(dt.getTime())) {
    return isoDate;
  }
  const y = String(dt.getUTCFullYear()).padStart(4, "0");
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Filter open draft rows by buyer name, short code, or draft reference (case-insensitive).
 */
export function filterDraftItemsByQuery<
  T extends {
    id: string;
    draftReference?: string | null;
    traderDisplayName: string;
    traderShortCode?: string | null;
  },
>(items: readonly T[], query: string): T[] {
  const normalized = query.trim().toLowerCase();
  if (normalized.length === 0) {
    return [...items];
  }
  return items.filter((item) => {
    const ref = (item.draftReference ?? item.id).toLowerCase();
    const name = item.traderDisplayName.toLowerCase();
    const code = (item.traderShortCode ?? "").toLowerCase();
    return ref.includes(normalized) || name.includes(normalized) || code.includes(normalized);
  });
}

/**
 * Filter finalized trader bill rows by bill number, buyer name, short code, or business date.
 */
export function filterTraderBillsByQuery<
  T extends {
    billNumber: string;
    traderDisplayName?: string | null;
    traderShortCode?: string | null;
    businessDate?: string;
  },
>(items: readonly T[], query: string): T[] {
  const normalized = query.trim().toLowerCase();
  if (normalized.length === 0) {
    return [...items];
  }
  return items.filter((item) => {
    const billNo = item.billNumber.toLowerCase();
    const name = (item.traderDisplayName ?? "").toLowerCase();
    const code = (item.traderShortCode ?? "").toLowerCase();
    const date = (item.businessDate ?? "").toLowerCase();
    return (
      billNo.includes(normalized) ||
      name.includes(normalized) ||
      code.includes(normalized) ||
      date.includes(normalized)
    );
  });
}
