import { describe, expect, it } from "vitest";

import {
  farmerBillPreviewRequestSchema,
  issueFarmerBillRequestSchema,
  listFarmerSalesQuerySchema,
  listFarmerSalesResponseSchema,
} from "./farmer-billing.js";

describe("farmer billing contracts", () => {
  it("rejects duplicate source line ids", () => {
    const result = farmerBillPreviewRequestSchema.safeParse({
      farmerId: "farmer-1",
      sourceLineIds: ["line-1", "line-1"],
    });
    expect(result.success).toBe(false);
  });

  it("requires nonempty unique source selection for issue", () => {
    const empty = issueFarmerBillRequestSchema.safeParse({
      farmerId: "farmer-1",
      sourceLineIds: [],
      expectedSelectionFingerprint: "a".repeat(64),
    });
    expect(empty.success).toBe(false);

    const ok = issueFarmerBillRequestSchema.safeParse({
      farmerId: "farmer-1",
      sourceLineIds: ["line-1"],
      expectedSelectionFingerprint: "a".repeat(64),
    });
    expect(ok.success).toBe(true);
  });

  it("requires farmerId on sales list query", () => {
    const missing = listFarmerSalesQuerySchema.safeParse({});
    expect(missing.success).toBe(false);
    const ok = listFarmerSalesQuerySchema.safeParse({ farmerId: "farmer-1" });
    expect(ok.success).toBe(true);
  });

  it("parses farmer sales responses with or without pendingDraftLines", () => {
    const base = {
      summary: {
        farmerId: "farmer-1",
        matchingLineCount: 0,
        unbilledLineCount: 0,
        billedLineCount: 0,
        totalNetWeightHundredths: 0,
        totalSaleAmountMinor: 0,
        totalCommissionMinor: 0,
        totalFarmerReceivesMinor: 0,
      },
      items: [],
      nextCursor: null,
    };
    const withoutPending = listFarmerSalesResponseSchema.parse(base);
    expect(withoutPending.pendingDraftLines).toEqual([]);

    const withPending = listFarmerSalesResponseSchema.parse({
      ...base,
      pendingDraftLines: [
        {
          saleLineId: "line-1",
          saleId: "sale-1",
          draftReference: "D-00001",
          traderId: "buyer-1",
          traderShortCode: "KA",
          traderDisplayName: "Buyer KA",
          businessDate: "2026-12-09",
          vegetableId: "veg-1",
          vegetableCode: "CA",
          vegetableDisplayName: "Carrot",
          packageCount: 1,
          grossWeightHundredths: 1000,
          unitPricePerKgMinor: 10_000,
        },
      ],
    });
    expect(withPending.pendingDraftLines).toHaveLength(1);
  });
});
