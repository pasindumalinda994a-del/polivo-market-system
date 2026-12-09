import { saleDraftRecordSchema } from "@polivo/contracts";
import { describe, expect, it } from "vitest";

import { parseHostJson } from "./sales-billing.js";

describe("parseHostJson", () => {
  it("returns ok with parsed data for a valid sale draft payload including line manRentMinor", () => {
    const payload = {
      id: "sale-1",
      stallId: "stall-1",
      traderId: "trader-1",
      businessDate: "2026-12-09",
      status: "draft",
      revision: 2,
      draftReference: "D-00001",
      manRentMinor: 1000,
      lines: [
        {
          lineId: "line-1",
          lineOrder: 1,
          farmerId: "farmer-1",
          vegetableId: "veg-1",
          packageTypeId: "pkg-1",
          unitPricePerKgMinor: 10000,
          packagingWeightHundredths: 50,
          manRentMinor: 1000,
          weights: [
            {
              rowKey: "w-1",
              packageTypeId: "pkg-1",
              grossWeightHundredths: 1000,
            },
          ],
          notes: null,
        },
      ],
      createdAt: "2026-12-09T09:00:00.000Z",
      updatedAt: "2026-12-09T09:01:00.000Z",
    };

    const result = parseHostJson(saleDraftRecordSchema, JSON.stringify(payload));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.manRentMinor).toBe(1000);
      expect(result.data.lines[0]?.manRentMinor).toBe(1000);
    }
  });

  it("returns CONTRACT_MISMATCH when host response fails schema validation", () => {
    const result = parseHostJson(saleDraftRecordSchema, JSON.stringify({ unexpected: true }));
    expect(result).toEqual({
      ok: false,
      code: "CONTRACT_MISMATCH",
      message: "Desktop app and stall service schemas are out of sync. Restart the desktop app.",
    });
  });

  it("returns CONTRACT_MISMATCH when host response is not valid JSON", () => {
    const result = parseHostJson(saleDraftRecordSchema, "not-json");
    expect(result).toEqual({
      ok: false,
      code: "CONTRACT_MISMATCH",
      message:
        "Desktop app received an unreadable response from the stall service. Restart the desktop app.",
    });
  });
});
