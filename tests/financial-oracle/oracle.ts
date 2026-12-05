/**
 * Independent financial reference model for Phase 42.
 *
 * Reimplements ADR 0003 / 0005 / 0014–0018 formulas with local bigint math.
 * Do NOT import production calculateCommission / calculateSaleBillWithPolicy
 * as the expected-value source.
 */

export type MoneyMinor = number;
export type WeightHundredths = number;

export type OracleCommissionBand = {
  id: string;
  minPricePerKgMinor: MoneyMinor;
  maxPricePerKgMinor: MoneyMinor | null;
  ratePerKgMinor: MoneyMinor;
};

/** ADR 0003/0005 default bands in paisa/kg (TEST/REFERENCE ONLY). */
export const ORACLE_ADR_BANDS: readonly OracleCommissionBand[] = [
  { id: "oracle-below-200", minPricePerKgMinor: 0, maxPricePerKgMinor: 19_999, ratePerKgMinor: 500 },
  {
    id: "oracle-200-400",
    minPricePerKgMinor: 20_000,
    maxPricePerKgMinor: 40_000,
    ratePerKgMinor: 1_500,
  },
  {
    id: "oracle-above-400",
    minPricePerKgMinor: 40_001,
    maxPricePerKgMinor: null,
    ratePerKgMinor: 5_000,
  },
];

export class OracleError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "OracleError";
    this.code = code;
  }
}

function assertSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new OracleError("INVALID_INTEGER", `${label} must be a safe integer`);
  }
}

/** Half-up ratio (numerator / denominator) → integer minor units. */
export function oracleRoundHalfUpRatio(numerator: bigint, denominator: bigint): MoneyMinor {
  if (denominator === 0n) {
    throw new OracleError("DIVISION_BY_ZERO", "Denominator must not be zero");
  }
  const negative = numerator < 0n !== denominator < 0n;
  const absNum = numerator < 0n ? -numerator : numerator;
  const absDen = denominator < 0n ? -denominator : denominator;
  const quotient = absNum / absDen;
  const remainder = absNum % absDen;
  const rounded = remainder * 2n >= absDen ? quotient + 1n : quotient;
  const signed = negative ? -rounded : rounded;
  if (signed > BigInt(Number.MAX_SAFE_INTEGER) || signed < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new OracleError("OVERFLOW", "Rounded amount exceeds safe integer range");
  }
  return Number(signed);
}

/** pricePerKgMinor × weightHundredths / 100, half-up to paisa. */
export function oracleRoundMoneyTimesWeight(
  pricePerKgMinor: MoneyMinor,
  weightHundredths: WeightHundredths,
): MoneyMinor {
  assertSafeInteger(pricePerKgMinor, "pricePerKgMinor");
  assertSafeInteger(weightHundredths, "weightHundredths");
  return oracleRoundHalfUpRatio(BigInt(pricePerKgMinor) * BigInt(weightHundredths), 100n);
}

export function oracleSelectBand(
  bands: readonly OracleCommissionBand[],
  pricePerKgMinor: MoneyMinor,
): OracleCommissionBand {
  assertSafeInteger(pricePerKgMinor, "pricePerKgMinor");
  for (const band of bands) {
    const maxOk = band.maxPricePerKgMinor === null || pricePerKgMinor <= band.maxPricePerKgMinor;
    if (pricePerKgMinor >= band.minPricePerKgMinor && maxOk) {
      return band;
    }
  }
  throw new OracleError("NO_BAND", `No commission band for price ${pricePerKgMinor}`);
}

export function oracleCommissionForNetWeight(
  bands: readonly OracleCommissionBand[],
  pricePerKgMinor: MoneyMinor,
  netWeightHundredths: WeightHundredths,
): { band: OracleCommissionBand; commissionMinor: MoneyMinor } {
  const band = oracleSelectBand(bands, pricePerKgMinor);
  return {
    band,
    commissionMinor: oracleRoundMoneyTimesWeight(band.ratePerKgMinor, netWeightHundredths),
  };
}

export type OracleSaleLineInput = {
  pricePerKgMinor: MoneyMinor;
  grossWeightHundredths: WeightHundredths;
  packagingWeightHundredths?: WeightHundredths;
};

export type OracleSaleLineResult = {
  netWeightHundredths: WeightHundredths;
  saleMinor: MoneyMinor;
  commissionMinor: MoneyMinor;
  farmerReceivesMinor: MoneyMinor;
  bandId: string;
  appliedRatePerKgMinor: MoneyMinor;
};

export function oracleNetWeight(
  grossWeightHundredths: WeightHundredths,
  packagingWeightHundredths = 0,
): WeightHundredths {
  assertSafeInteger(grossWeightHundredths, "grossWeightHundredths");
  assertSafeInteger(packagingWeightHundredths, "packagingWeightHundredths");
  const net = grossWeightHundredths - packagingWeightHundredths;
  if (net < 0) {
    throw new OracleError("NEGATIVE_NET_WEIGHT", "Net weight must not be negative");
  }
  return net;
}

export function oracleSaleLine(
  bands: readonly OracleCommissionBand[],
  input: OracleSaleLineInput,
): OracleSaleLineResult {
  const net = oracleNetWeight(input.grossWeightHundredths, input.packagingWeightHundredths ?? 0);
  const saleMinor = oracleRoundMoneyTimesWeight(input.pricePerKgMinor, net);
  const { band, commissionMinor } = oracleCommissionForNetWeight(bands, input.pricePerKgMinor, net);
  return {
    netWeightHundredths: net,
    saleMinor,
    commissionMinor,
    farmerReceivesMinor: saleMinor - commissionMinor,
    bandId: band.id,
    appliedRatePerKgMinor: band.ratePerKgMinor,
  };
}

export type OracleSaleBillResult = {
  lines: OracleSaleLineResult[];
  totalTraderPaysMinor: MoneyMinor;
  totalCommissionMinor: MoneyMinor;
  totalFarmerReceivesMinor: MoneyMinor;
  totalNetWeightHundredths: WeightHundredths;
};

export function oracleSaleBill(
  bands: readonly OracleCommissionBand[],
  lines: readonly OracleSaleLineInput[],
): OracleSaleBillResult {
  const computed = lines.map((line) => oracleSaleLine(bands, line));
  return {
    lines: computed,
    totalTraderPaysMinor: computed.reduce((s, l) => s + l.saleMinor, 0),
    totalCommissionMinor: computed.reduce((s, l) => s + l.commissionMinor, 0),
    totalFarmerReceivesMinor: computed.reduce((s, l) => s + l.farmerReceivesMinor, 0),
    totalNetWeightHundredths: computed.reduce((s, l) => s + l.netWeightHundredths, 0),
  };
}

/** Sum weight rows (hundredths). Edit/remove semantics are caller's responsibility. */
export function oracleSumWeightHundredths(rows: readonly WeightHundredths[]): WeightHundredths {
  let total = 0;
  for (const row of rows) {
    assertSafeInteger(row, "weightHundredths");
    if (row < 0) {
      throw new OracleError("NEGATIVE_WEIGHT", "Weight row must not be negative");
    }
    total += row;
  }
  return total;
}

/**
 * Explicit allocation conservation: allocated sum must not exceed payment amount.
 * Unapplied remainder becomes credit/advance (ADR 0017) — not a second money movement.
 */
export function oracleAllocationRemainder(
  paymentAmountMinor: MoneyMinor,
  allocatedAmountsMinor: readonly MoneyMinor[],
): MoneyMinor {
  assertSafeInteger(paymentAmountMinor, "paymentAmountMinor");
  let allocated = 0;
  for (const amount of allocatedAmountsMinor) {
    assertSafeInteger(amount, "allocatedAmount");
    if (amount < 0) {
      throw new OracleError("NEGATIVE_ALLOCATION", "Allocation amounts must be non-negative");
    }
    allocated += amount;
  }
  if (allocated > paymentAmountMinor) {
    throw new OracleError("OVER_ALLOCATION", "Allocated amounts exceed payment");
  }
  return paymentAmountMinor - allocated;
}

/** Outstanding after obligation − allocated (floor at 0 for display invariants). */
export function oracleOutstandingAfterAllocation(
  obligationMinor: MoneyMinor,
  allocatedMinor: MoneyMinor,
): MoneyMinor {
  assertSafeInteger(obligationMinor, "obligationMinor");
  assertSafeInteger(allocatedMinor, "allocatedMinor");
  if (allocatedMinor < 0) {
    throw new OracleError("NEGATIVE_ALLOCATION", "Allocated amount must be non-negative");
  }
  const remaining = obligationMinor - allocatedMinor;
  if (remaining < 0) {
    throw new OracleError("OVER_ALLOCATION", "Allocation exceeds obligation");
  }
  return remaining;
}

/** Cheque number must preserve leading zeros as opaque string (ADR 0018). */
export function oracleChequeNumberPreservesLeadingZeros(chequeNumber: string): boolean {
  return chequeNumber.length > 0 && chequeNumber === chequeNumber.trim() && /^\d+$/.test(chequeNumber);
}

export type OraclePartyBalance = {
  farmerPayableMinor: MoneyMinor;
  traderReceivableMinor: MoneyMinor;
};

/**
 * Apply finalize recognition: trader +sale, farmer +entitlement (ADR 0014 / Phase 22).
 * Farmer bill issue must NOT call this (document only).
 */
export function oracleApplyFinalize(
  balances: OraclePartyBalance,
  bill: OracleSaleBillResult,
): OraclePartyBalance {
  return {
    farmerPayableMinor: balances.farmerPayableMinor + bill.totalFarmerReceivesMinor,
    traderReceivableMinor: balances.traderReceivableMinor + bill.totalTraderPaysMinor,
  };
}

/** Payment post: reduce party balance by payment amount (natural-sign simplification). */
export function oracleApplyPayment(
  balances: OraclePartyBalance,
  direction: "receive_trader" | "pay_farmer",
  amountMinor: MoneyMinor,
): OraclePartyBalance {
  assertSafeInteger(amountMinor, "amountMinor");
  if (amountMinor < 0) {
    throw new OracleError("NEGATIVE_PAYMENT", "Payment amount must be non-negative");
  }
  if (direction === "receive_trader") {
    return {
      ...balances,
      traderReceivableMinor: balances.traderReceivableMinor - amountMinor,
    };
  }
  return {
    ...balances,
    farmerPayableMinor: balances.farmerPayableMinor - amountMinor,
  };
}

/** Full payment reversal restores the prior money movement once. */
export function oracleApplyPaymentReversal(
  balances: OraclePartyBalance,
  direction: "receive_trader" | "pay_farmer",
  amountMinor: MoneyMinor,
): OraclePartyBalance {
  assertSafeInteger(amountMinor, "amountMinor");
  if (amountMinor < 0) {
    throw new OracleError("NEGATIVE_PAYMENT", "Reversal amount must be non-negative");
  }
  if (direction === "receive_trader") {
    return {
      ...balances,
      traderReceivableMinor: balances.traderReceivableMinor + amountMinor,
    };
  }
  return {
    ...balances,
    farmerPayableMinor: balances.farmerPayableMinor + amountMinor,
  };
}

/** Opening: stall owes farmer (+) or buyer owes stall (+). Zero opening is explicit. */
export function oracleApplyOpening(
  balances: OraclePartyBalance,
  partyKind: "farmer" | "trader",
  amountMinor: MoneyMinor,
): OraclePartyBalance {
  assertSafeInteger(amountMinor, "amountMinor");
  if (partyKind === "farmer") {
    return { ...balances, farmerPayableMinor: balances.farmerPayableMinor + amountMinor };
  }
  return { ...balances, traderReceivableMinor: balances.traderReceivableMinor + amountMinor };
}

export const ORACLE_EMPTY_BALANCES: OraclePartyBalance = {
  farmerPayableMinor: 0,
  traderReceivableMinor: 0,
};

/** Hand-calculated reference: 100 kg @ Rs 250/kg mid band. */
export const ORACLE_EXAMPLE_100KG_250 = {
  pricePerKgMinor: 25_000,
  netWeightHundredths: 10_000,
  saleMinor: 2_500_000,
  commissionMinor: 150_000,
  farmerReceivesMinor: 2_350_000,
} as const;

/** Weight-entry example from Phase 42 guide §5 (hundredths). */
export const ORACLE_WEIGHT_ENTRY_EXAMPLE = {
  initial: [3_200, 2_850, 1_925] as const,
  initialTotal: 7_975,
  afterReplace2850With3000: 8_125,
  afterRemove1925: 6_200,
} as const;
