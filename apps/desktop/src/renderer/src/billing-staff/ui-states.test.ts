import { describe, expect, it } from "vitest";

import { billingStaffUiCopy } from "./ui-states";

describe("billing staff presentational copy", () => {
  it("does not describe a failed load as an empty list", () => {
    expect(billingStaffUiCopy("error").description).toMatch(/not an empty list/);
    expect(billingStaffUiCopy("no_match").title).toBe("No matching bills found");
    expect(billingStaffUiCopy("empty").title).not.toBe(billingStaffUiCopy("error").title);
    expect(billingStaffUiCopy("unimplemented").description).toMatch(/No financial record/);
    expect(billingStaffUiCopy("print_failed").description).toMatch(/unchanged/);
  });
});
