import { describe, expect, it } from "vitest";

import { isBillingStaffWorkspaceEnabled } from "./billing-staff-rollout.js";
import {
  BILLING_STAFF_DEFAULT_CAPABILITIES,
  CASHIER_DEFAULT_CAPABILITIES,
  recommendedCapabilitiesForProfile,
} from "./permissions.js";

describe("Billing Staff workspace rollout", () => {
  it("stays disabled unless a test passes an explicit override", () => {
    expect(isBillingStaffWorkspaceEnabled()).toBe(false);
    expect(isBillingStaffWorkspaceEnabled(false)).toBe(false);
    expect(isBillingStaffWorkspaceEnabled(true)).toBe(true);
  });

  it("does not change the recommended billing staff or cashier grants", () => {
    expect(recommendedCapabilitiesForProfile("billing_staff")).toEqual(
      BILLING_STAFF_DEFAULT_CAPABILITIES,
    );
    expect([...BILLING_STAFF_DEFAULT_CAPABILITIES]).toEqual([
      "bills.create",
      "bills.edit_draft",
      "bills.finalize",
      "bills.change_selling_price",
      "parties.register_edit",
      "catalog.manage",
      "commission.manage",
      "accounts.view",
      "accounts.opening_prepare",
      "documents.print",
      "documents.reprint",
      "inventory.manage_arrivals",
    ]);
    expect(recommendedCapabilitiesForProfile("cashier")).toEqual(CASHIER_DEFAULT_CAPABILITIES);
    expect([...CASHIER_DEFAULT_CAPABILITIES]).toEqual([
      "payments.receive_trader",
      "payments.pay_farmer",
      "payments.record_cheque",
      "reports.view_financial",
      "accounts.view",
      "documents.print",
    ]);
    expect(BILLING_STAFF_DEFAULT_CAPABILITIES).not.toContain("payments.receive_trader");
    expect(BILLING_STAFF_DEFAULT_CAPABILITIES).not.toContain("reports.view_financial");
    expect(BILLING_STAFF_DEFAULT_CAPABILITIES).not.toContain("bills.correct_finalized");
    expect(CASHIER_DEFAULT_CAPABILITIES).not.toContain("bills.finalize");
    expect(CASHIER_DEFAULT_CAPABILITIES).not.toContain("documents.reprint");
  });
});
