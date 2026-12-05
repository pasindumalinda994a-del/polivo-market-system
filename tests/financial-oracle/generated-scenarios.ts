/**
 * Seeded deterministic operation sequences for Phase 42 §20.
 * Compare each step against the independent oracle; keep failing seeds as regressions.
 */

import {
  ORACLE_ADR_BANDS,
  ORACLE_EMPTY_BALANCES,
  oracleApplyFinalize,
  oracleApplyPayment,
  oracleSaleBill,
  type OraclePartyBalance,
} from "./oracle.ts";

export type GeneratedOp =
  | { kind: "finalize"; pricePerKgMinor: number; weightHundredths: number }
  | { kind: "receive_trader"; amountMinor: number }
  | { kind: "pay_farmer"; amountMinor: number };

export type GeneratedStepResult = {
  op: GeneratedOp;
  balances: OraclePartyBalance;
};

/** Mulberry32 — small seeded PRNG for reproducible sequences. */
export function createSeededRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateMarketSequence(seed: number, length: number): GeneratedOp[] {
  const rng = createSeededRng(seed);
  const ops: GeneratedOp[] = [];
  for (let i = 0; i < length; i += 1) {
    const roll = rng();
    if (roll < 0.5) {
      const prices = [19_999, 20_000, 25_000, 40_000, 40_001] as const;
      const weights = [500, 1_000, 2_550, 10_000] as const;
      ops.push({
        kind: "finalize",
        pricePerKgMinor: prices[Math.floor(rng() * prices.length)]!,
        weightHundredths: weights[Math.floor(rng() * weights.length)]!,
      });
    } else if (roll < 0.75) {
      ops.push({
        kind: "receive_trader",
        amountMinor: [10_000, 50_000, 100_000][Math.floor(rng() * 3)]!,
      });
    } else {
      ops.push({
        kind: "pay_farmer",
        amountMinor: [10_000, 50_000, 100_000][Math.floor(rng() * 3)]!,
      });
    }
  }
  return ops;
}

/**
 * Walk a sequence applying only ops that preserve non-negative outstanding
 * under the simplified party-balance model (skip overpaying ops).
 */
export function replayGeneratedSequence(ops: readonly GeneratedOp[]): GeneratedStepResult[] {
  let balances = { ...ORACLE_EMPTY_BALANCES };
  const steps: GeneratedStepResult[] = [];
  for (const op of ops) {
    if (op.kind === "finalize") {
      const bill = oracleSaleBill(ORACLE_ADR_BANDS, [
        { pricePerKgMinor: op.pricePerKgMinor, grossWeightHundredths: op.weightHundredths },
      ]);
      balances = oracleApplyFinalize(balances, bill);
    } else if (op.kind === "receive_trader") {
      if (op.amountMinor > balances.traderReceivableMinor) {
        continue;
      }
      balances = oracleApplyPayment(balances, "receive_trader", op.amountMinor);
    } else if (op.amountMinor <= balances.farmerPayableMinor) {
      balances = oracleApplyPayment(balances, "pay_farmer", op.amountMinor);
    }
    steps.push({ op, balances: { ...balances } });
  }
  return steps;
}

/** Known regression seeds (extend when a generated sequence fails). */
export const ORACLE_REGRESSION_SEEDS = [42, 20261127, 7] as const;
