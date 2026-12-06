import { describe, expect, it } from "vitest";

import { statusLabel } from "./connection-status-label";

describe("statusLabel", () => {
  it("dedupes when staff display name equals stall display name", () => {
    expect(
      statusLabel(
        {
          state: "signed_in",
          staffDisplayName: "Polivo Test Stall A",
          verifiedStallDisplayName: "Polivo Test Stall A",
        },
        null,
      ),
    ).toBe("Polivo Test Stall A");
  });

  it("keeps staff · stall when names differ", () => {
    expect(
      statusLabel(
        {
          state: "signed_in",
          staffDisplayName: "Cashier One",
          verifiedStallDisplayName: "Polivo Test Stall A",
        },
        null,
      ),
    ).toBe("Cashier One · Polivo Test Stall A");
  });

  it("trims before comparing signed-in names", () => {
    expect(
      statusLabel(
        {
          state: "signed_in",
          staffDisplayName: "  Stall Name  ",
          verifiedStallDisplayName: "Stall Name",
        },
        null,
      ),
    ).toBe("Stall Name");
  });
});
