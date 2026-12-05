import { PACKAGE_WEIGHT_ENTRY_MAX_ROWS } from "./package-weights.js";
import {
  calculateCommission,
  type CommissionCalculationResult,
  type CommissionPolicy,
} from "./commission.js";
import {
  DomainError,
  roundHalfUpRatio,
  roundMoneyTimesWeight,
  sumMoneyMinor,
  type MoneyMinor,
  type WeightHundredths,
} from "./money.js";
import { netWeightHundredths } from "./weight.js";

/**
 * Proposed nearest-rupee step for a future buyer bill.
 * Not an accepted posting rule. ADR 0003 still sums line paisa.
 */
export const BILL_NEAREST_RUPEE_ROUNDING_ID = "nearest_rupee_half_up_proposal_v1" as const;

const PAISA_PER_RUPEE = 100n;

export type NearestRupeeProposal = {
  unroundedTotalMinor: MoneyMinor;
  nearestRupeeTotalMinor: MoneyMinor;
  roundingDifferenceMinor: MoneyMinor;
  authoritative: false;
  roundingRuleId: typeof BILL_NEAREST_RUPEE_ROUNDING_ID;
};

function assertSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new DomainError("INVALID_INTEGER", `${label} must be a safe integer`);
  }
}

function assertNonNegative(value: number, label: string): void {
  assertSafeInteger(value, label);
  if (value < 0) {
    throw new DomainError("INVALID_INTEGER", `${label} must be a non-negative safe integer`);
  }
}

/**
 * Round one bill total to the nearest rupee using half-up on an exact half rupee.
 * The result is a proposal. Callers must not post it while Decision 03 is unresolved.
 */
export function roundBillTotalToNearestRupee(totalMinor: MoneyMinor): NearestRupeeProposal {
  assertNonNegative(totalMinor, "Bill total");
  const rupees = roundHalfUpRatio(BigInt(totalMinor), PAISA_PER_RUPEE);
  const nearest = BigInt(rupees) * PAISA_PER_RUPEE;
  if (nearest > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new DomainError("OVERFLOW", "Rounded bill total exceeds safe integer range");
  }
  const nearestRupeeTotalMinor = Number(nearest);
  return {
    unroundedTotalMinor: totalMinor,
    nearestRupeeTotalMinor,
    roundingDifferenceMinor: nearestRupeeTotalMinor - totalMinor,
    authoritative: false,
    roundingRuleId: BILL_NEAREST_RUPEE_ROUNDING_ID,
  };
}

/** Sum already-rounded line totals, then apply the non-authoritative nearest-rupee proposal once. */
export function previewBuyerBillTotals(
  lineTotalsMinor: readonly MoneyMinor[],
): NearestRupeeProposal & {
  postingEnabled: false;
} {
  return {
    ...roundBillTotalToNearestRupee(sumMoneyMinor(lineTotalsMinor)),
    postingEnabled: false,
  };
}

export type PackageRulePreviewInput = {
  grossWeightHundredths: WeightHundredths;
  packageQuantity: number;
  deductionPerPackageHundredths: WeightHundredths;
  rentPerPackageMinor: MoneyMinor;
  pricePerKgMinor: MoneyMinor;
  /** When omitted, commission and farmer entitlement are not calculated. */
  commissionPolicy?: CommissionPolicy | null;
};

export type PackageRulePreviewResult = {
  grossWeightHundredths: WeightHundredths;
  packageQuantity: number;
  deductionPerPackageHundredths: WeightHundredths;
  totalWeightDeductionHundredths: WeightHundredths;
  netBillingWeightHundredths: WeightHundredths;
  pricePerKgMinor: MoneyMinor;
  vegetableValueMinor: MoneyMinor;
  rentPerPackageMinor: MoneyMinor;
  totalPackagingRentMinor: MoneyMinor;
  buyerLineTotalMinor: MoneyMinor;
  rounding: NearestRupeeProposal;
  postingEnabled: false;
  zeroNetWeight: boolean;
  zeroNetPostable: false;
  commission: CommissionCalculationResult | null;
  farmerEntitlementMinor: MoneyMinor | null;
};

function totalDeductionHundredths(
  packageQuantity: number,
  deductionPerPackageHundredths: WeightHundredths,
): WeightHundredths {
  const product = BigInt(packageQuantity) * BigInt(deductionPerPackageHundredths);
  if (product > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new DomainError("OVERFLOW", "Total package deduction exceeds safe integer range");
  }
  return Number(product);
}

function totalRentMinor(packageQuantity: number, rentPerPackageMinor: MoneyMinor): MoneyMinor {
  const product = BigInt(packageQuantity) * BigInt(rentPerPackageMinor);
  if (product > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new DomainError("OVERFLOW", "Total packaging rent exceeds safe integer range");
  }
  return Number(product);
}

/**
 * Read-only line preview. Deduction and rent must be explicit configured values.
 * A missing rule is rejected by the service before this function runs.
 * This function does not post a sale, ledger entry, or document number.
 */
export function calculatePackageRulePreview(
  input: PackageRulePreviewInput,
): PackageRulePreviewResult {
  assertNonNegative(input.grossWeightHundredths, "Gross weight");
  assertNonNegative(input.deductionPerPackageHundredths, "Deduction per package");
  assertNonNegative(input.rentPerPackageMinor, "Rent per package");
  assertNonNegative(input.pricePerKgMinor, "Price per kg");
  if (!Number.isSafeInteger(input.packageQuantity) || input.packageQuantity < 0) {
    throw new DomainError("INVALID_QUANTITY", "Package quantity must be a non-negative integer");
  }
  if (input.packageQuantity > PACKAGE_WEIGHT_ENTRY_MAX_ROWS) {
    throw new DomainError(
      "INVALID_QUANTITY",
      `Package quantity cannot exceed ${PACKAGE_WEIGHT_ENTRY_MAX_ROWS}`,
    );
  }

  const totalWeightDeductionHundredths = totalDeductionHundredths(
    input.packageQuantity,
    input.deductionPerPackageHundredths,
  );
  const netBillingWeightHundredths = netWeightHundredths(
    input.grossWeightHundredths,
    totalWeightDeductionHundredths,
  );
  const vegetableValueMinor = roundMoneyTimesWeight(
    input.pricePerKgMinor,
    netBillingWeightHundredths,
  );
  const totalPackagingRentMinor = totalRentMinor(input.packageQuantity, input.rentPerPackageMinor);
  const buyerLineTotalMinor = sumMoneyMinor([vegetableValueMinor, totalPackagingRentMinor]);
  const rounding = roundBillTotalToNearestRupee(buyerLineTotalMinor);

  let commission: CommissionCalculationResult | null = null;
  let farmerEntitlementMinor: MoneyMinor | null = null;
  if (input.commissionPolicy != null) {
    commission = calculateCommission(input.commissionPolicy, {
      sellingPricePerKgMinor: input.pricePerKgMinor,
      netWeightHundredths: netBillingWeightHundredths,
    });
    const entitlement = BigInt(vegetableValueMinor) - BigInt(commission.commissionMinor);
    if (
      entitlement > BigInt(Number.MAX_SAFE_INTEGER) ||
      entitlement < BigInt(Number.MIN_SAFE_INTEGER)
    ) {
      throw new DomainError("OVERFLOW", "Farmer entitlement exceeds safe integer range");
    }
    farmerEntitlementMinor = Number(entitlement);
  }

  return {
    grossWeightHundredths: input.grossWeightHundredths,
    packageQuantity: input.packageQuantity,
    deductionPerPackageHundredths: input.deductionPerPackageHundredths,
    totalWeightDeductionHundredths,
    netBillingWeightHundredths,
    pricePerKgMinor: input.pricePerKgMinor,
    vegetableValueMinor,
    rentPerPackageMinor: input.rentPerPackageMinor,
    totalPackagingRentMinor,
    buyerLineTotalMinor,
    rounding,
    postingEnabled: false,
    zeroNetWeight: netBillingWeightHundredths === 0,
    zeroNetPostable: false,
    commission,
    farmerEntitlementMinor,
  };
}
