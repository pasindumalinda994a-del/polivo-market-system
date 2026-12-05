/**
 * Canonical Phase 42 market-day fixture identifiers and expected oracle steps.
 * Synthetic only — never copy production records.
 */

import {
  ORACLE_ADR_BANDS,
  ORACLE_EMPTY_BALANCES,
  oracleApplyFinalize,
  oracleApplyOpening,
  oracleApplyPayment,
  oracleSaleBill,
  type OraclePartyBalance,
} from "../../financial-oracle/oracle.ts";

export const MARKET_DAY_BUSINESS_DATE = "2026-11-27";

export const MARKET_DAY_STALLS = {
  primary: { stallId: "stall-market-a", tenantId: "tenant-market-a" },
  secondary: { stallId: "stall-market-b", tenantId: "tenant-market-b" },
} as const;

export const MARKET_DAY_BANDS = [
  { id: "band-low", minPricePerKgMinor: 0, maxPricePerKgMinor: 19_999, ratePerKgMinor: 500 },
  { id: "band-mid", minPricePerKgMinor: 20_000, maxPricePerKgMinor: 40_000, ratePerKgMinor: 1_500 },
  { id: "band-high", minPricePerKgMinor: 40_001, maxPricePerKgMinor: null, ratePerKgMinor: 5_000 },
] as const;

export const MARKET_DAY_WEIGHT_ROWS = {
  bagA: 3_200,
  bagB: 2_850,
  bagC: 1_925,
  total: 7_975,
} as const;

/** Cheque number with leading zeros (ADR 0018). */
export const MARKET_DAY_CHEQUE_NUMBER = "001234";

/**
 * Expected balances after the scripted primary-stall market day (simplified two-party model).
 * Steps match the integration market-day journey.
 */
export function expectedPrimaryMarketDayBalances(): {
  afterOpenings: OraclePartyBalance;
  afterBoundarySale: OraclePartyBalance;
  afterWeightSale: OraclePartyBalance;
  afterPartialBuyerPayment: OraclePartyBalance;
  afterFarmerCheque: OraclePartyBalance;
} {
  let balances = { ...ORACLE_EMPTY_BALANCES };
  // Farmer opening nonzero; trader explicit zero.
  balances = oracleApplyOpening(balances, "farmer", 50_000);
  balances = oracleApplyOpening(balances, "trader", 0);
  const afterOpenings = { ...balances };

  // Boundary sale: 10 kg @ Rs 200/kg (mid band)
  const boundary = oracleSaleBill(ORACLE_ADR_BANDS, [
    { pricePerKgMinor: 20_000, grossWeightHundredths: 1_000 },
  ]);
  balances = oracleApplyFinalize(balances, boundary);
  const afterBoundarySale = { ...balances };

  // Weight-entry sale: 79.75 kg @ Rs 250/kg
  const weightSale = oracleSaleBill(ORACLE_ADR_BANDS, [
    {
      pricePerKgMinor: 25_000,
      grossWeightHundredths: MARKET_DAY_WEIGHT_ROWS.total,
    },
  ]);
  balances = oracleApplyFinalize(balances, weightSale);
  const afterWeightSale = { ...balances };

  // Partial buyer receipt 100_000
  balances = oracleApplyPayment(balances, "receive_trader", 100_000);
  const afterPartialBuyerPayment = { ...balances };

  // Farmer cheque payout 50_000 (opening settlement-like)
  balances = oracleApplyPayment(balances, "pay_farmer", 50_000);
  const afterFarmerCheque = { ...balances };

  return {
    afterOpenings,
    afterBoundarySale,
    afterWeightSale,
    afterPartialBuyerPayment,
    afterFarmerCheque,
  };
}

export { ORACLE_ADR_BANDS, ORACLE_EMPTY_BALANCES };
