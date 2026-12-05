import { describe, expect, it } from "vitest";

import {
  ORACLE_REGRESSION_SEEDS,
  generateMarketSequence,
  replayGeneratedSequence,
} from "./generated-scenarios.ts";

describe("financial oracle — generated sequences", () => {
  for (const seed of ORACLE_REGRESSION_SEEDS) {
    it(`replays seed ${seed} without negative outstanding`, () => {
      const ops = generateMarketSequence(seed, 24);
      const steps = replayGeneratedSequence(ops);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expect(step.balances.farmerPayableMinor).toBeGreaterThanOrEqual(0);
        expect(step.balances.traderReceivableMinor).toBeGreaterThanOrEqual(0);
      }
    });
  }
});
