import { describe, expect, it } from "vitest";

import { shouldMountBillingStaffWorkspace } from "./workspace-gate";

describe("shouldMountBillingStaffWorkspace", () => {
  it("mounts for billing staff or owner while the flag is on", () => {
    const billingStaff = {
      signedIn: true,
      workspaceEnabled: true,
      accessRole: "billing_staff" as const,
    };
    expect(shouldMountBillingStaffWorkspace(billingStaff)).toBe(true);
    expect(
      shouldMountBillingStaffWorkspace({
        signedIn: true,
        workspaceEnabled: true,
        accessRole: "owner",
      }),
    ).toBe(true);
    expect(shouldMountBillingStaffWorkspace({ ...billingStaff, workspaceEnabled: false })).toBe(
      false,
    );
    expect(shouldMountBillingStaffWorkspace({ ...billingStaff, signedIn: false })).toBe(false);
    expect(shouldMountBillingStaffWorkspace({ ...billingStaff, accessRole: "cashier" })).toBe(false);
    expect(shouldMountBillingStaffWorkspace({ ...billingStaff, accessRole: null })).toBe(false);
  });
});
