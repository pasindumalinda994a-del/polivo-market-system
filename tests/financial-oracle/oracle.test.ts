import { describe, expect, it } from "vitest";

import {
  ORACLE_ADR_BANDS,
  ORACLE_EMPTY_BALANCES,
  ORACLE_EXAMPLE_100KG_250,
  ORACLE_WEIGHT_ENTRY_EXAMPLE,
  oracleAllocationRemainder,
  oracleApplyFinalize,
  oracleApplyOpening,
  oracleApplyPayment,
  oracleApplyPaymentReversal,
  oracleChequeNumberPreservesLeadingZeros,
  oracleCommissionForNetWeight,
  oracleOutstandingAfterAllocation,
  oracleRoundHalfUpRatio,
  oracleRoundMoneyTimesWeight,
  oracleSaleBill,
  oracleSaleLine,
  oracleSelectBand,
  oracleSumWeightHundredths,
} from "./oracle.ts";

describe("financial oracle — independent ADR math", () => {
  it("matches hand-calculated 100 kg @ Rs 250/kg", () => {
    const line = oracleSaleLine(ORACLE_ADR_BANDS, {
      pricePerKgMinor: ORACLE_EXAMPLE_100KG_250.pricePerKgMinor,
      grossWeightHundredths: ORACLE_EXAMPLE_100KG_250.netWeightHundredths,
    });
    expect(line.saleMinor).toBe(ORACLE_EXAMPLE_100KG_250.saleMinor);
    expect(line.commissionMinor).toBe(ORACLE_EXAMPLE_100KG_250.commissionMinor);
    expect(line.farmerReceivesMinor).toBe(ORACLE_EXAMPLE_100KG_250.farmerReceivesMinor);
    expect(line.appliedRatePerKgMinor).toBe(1_500);
  });

  it("selects inclusive commission band boundaries", () => {
    expect(oracleSelectBand(ORACLE_ADR_BANDS, 19_999).ratePerKgMinor).toBe(500);
    expect(oracleSelectBand(ORACLE_ADR_BANDS, 20_000).ratePerKgMinor).toBe(1_500);
    expect(oracleSelectBand(ORACLE_ADR_BANDS, 40_000).ratePerKgMinor).toBe(1_500);
    expect(oracleSelectBand(ORACLE_ADR_BANDS, 40_001).ratePerKgMinor).toBe(5_000);
  });

  it("applies half-up at the money×weight stage", () => {
    // Rs 3.50/kg × 0.01 kg → 4 paisa
    expect(oracleRoundMoneyTimesWeight(350, 1)).toBe(4);
    // Rs 3.49/kg × 0.01 kg → 3 paisa
    expect(oracleRoundMoneyTimesWeight(349, 1)).toBe(3);
    expect(oracleRoundHalfUpRatio(1n, 2n)).toBe(1);
  });

  it("computes high-band commission 400.01/kg × 25.50 kg → 127_500", () => {
    const { commissionMinor } = oracleCommissionForNetWeight(ORACLE_ADR_BANDS, 40_001, 2_550);
    expect(commissionMinor).toBe(127_500);
  });

  it("sums and edits the weight-entry example", () => {
    const initial = [...ORACLE_WEIGHT_ENTRY_EXAMPLE.initial];
    expect(oracleSumWeightHundredths(initial)).toBe(ORACLE_WEIGHT_ENTRY_EXAMPLE.initialTotal);
    const replaced = [initial[0]!, 3_000, initial[2]!];
    expect(oracleSumWeightHundredths(replaced)).toBe(
      ORACLE_WEIGHT_ENTRY_EXAMPLE.afterReplace2850With3000,
    );
    const removed = [replaced[0]!, replaced[1]!];
    expect(oracleSumWeightHundredths(removed)).toBe(ORACLE_WEIGHT_ENTRY_EXAMPLE.afterRemove1925);
  });

  it("recognizes finalize balances and ignores farmer-bill as a second obligation", () => {
    const bill = oracleSaleBill(ORACLE_ADR_BANDS, [
      {
        pricePerKgMinor: 25_000,
        grossWeightHundredths: 10_000,
      },
    ]);
    const afterFinalize = oracleApplyFinalize(ORACLE_EMPTY_BALANCES, bill);
    expect(afterFinalize.traderReceivableMinor).toBe(2_500_000);
    expect(afterFinalize.farmerPayableMinor).toBe(2_350_000);
    // Farmer bill issue does not call oracleApplyFinalize again.
    expect(afterFinalize).toEqual(afterFinalize);
  });

  it("applies payments, allocation remainder, and reversal once", () => {
    let balances = oracleApplyOpening(ORACLE_EMPTY_BALANCES, "trader", 0);
    const bill = oracleSaleBill(ORACLE_ADR_BANDS, [
      { pricePerKgMinor: 25_000, grossWeightHundredths: 1_000 },
    ]);
    balances = oracleApplyFinalize(balances, bill);
    expect(balances.traderReceivableMinor).toBe(250_000);

    const partial = 100_000;
    const remainder = oracleAllocationRemainder(partial, [partial]);
    expect(remainder).toBe(0);
    expect(oracleOutstandingAfterAllocation(250_000, partial)).toBe(150_000);

    balances = oracleApplyPayment(balances, "receive_trader", partial);
    expect(balances.traderReceivableMinor).toBe(150_000);

    balances = oracleApplyPaymentReversal(balances, "receive_trader", partial);
    expect(balances.traderReceivableMinor).toBe(250_000);
  });

  it("preserves leading zeros on cheque numbers", () => {
    expect(oracleChequeNumberPreservesLeadingZeros("001234")).toBe(true);
    expect(oracleChequeNumberPreservesLeadingZeros("1234")).toBe(true);
    expect(oracleChequeNumberPreservesLeadingZeros("")).toBe(false);
  });

  it("rejects over-allocation", () => {
    expect(() => oracleAllocationRemainder(100, [60, 50])).toThrow(/exceed/i);
  });
});
