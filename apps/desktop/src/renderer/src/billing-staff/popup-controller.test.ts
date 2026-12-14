import { describe, expect, it } from "vitest";

import {
  applyBillingStaffShortcut,
  CLOSED_POPUP,
  destinationMode,
  pushPopupLayer,
} from "./popup-controller";

const STAFF = ["bills.create", "parties.register_edit", "catalog.manage", "documents.print"];

describe("billing staff popup controller", () => {
  it("opens one overlay shell and ignores a second function key", () => {
    const opened = applyBillingStaffShortcut(CLOSED_POPUP, "history", {
      capabilities: STAFF,
      invokingControlId: "billing-staff-nav-history",
      unsaved: false,
    });
    expect(opened.lifecycle).toBe("opening");
    expect(opened.context?.mode).toBe("existing");
    expect(opened.context?.popupType).toBe("history");
    const ignored = applyBillingStaffShortcut(opened, "catalog", {
      capabilities: STAFF,
      invokingControlId: "billing-staff-nav-catalog",
      unsaved: false,
    });
    expect(ignored.context?.popupType).toBe("history");
  });

  it("leaves buyer and farmer bill shortcuts for the workspace tab host", () => {
    const buyer = applyBillingStaffShortcut(CLOSED_POPUP, "buyer_bill", {
      capabilities: STAFF,
      invokingControlId: "billing-staff-nav-buyer_bill",
      unsaved: false,
    });
    expect(buyer).toEqual(CLOSED_POPUP);
    const farmer = applyBillingStaffShortcut(CLOSED_POPUP, "farmer_bill", {
      capabilities: STAFF,
      invokingControlId: "billing-staff-nav-farmer_bill",
      unsaved: false,
    });
    expect(farmer).toEqual(CLOSED_POPUP);
  });

  it("closes one layer and keeps an unsaved primary shell open", () => {
    const opened = applyBillingStaffShortcut(CLOSED_POPUP, "catalog", {
      capabilities: STAFF,
      invokingControlId: "billing-staff-nav-catalog",
      unsaved: false,
    });
    const layered = pushPopupLayer(opened, "suggestion");
    const afterEscape = applyBillingStaffShortcut(layered, "close_layer", {
      capabilities: STAFF,
      invokingControlId: "billing-staff-nav-catalog",
      unsaved: false,
    });
    expect(afterEscape.layers).toEqual(["primary"]);
    expect(afterEscape.lifecycle).not.toBe("closed");
    const blocked = applyBillingStaffShortcut(afterEscape, "close_layer", {
      capabilities: STAFF,
      invokingControlId: "billing-staff-nav-catalog",
      unsaved: true,
    });
    expect(blocked.lifecycle).not.toBe("closed");
    expect(blocked.guardMessage).toMatch(/Unsaved billing input/);
  });

  it("keeps reports forbidden for the billing staff capability set", () => {
    expect(destinationMode("reports", STAFF)).toBe("forbidden");
    expect(destinationMode("returns", STAFF)).toBe("existing");
    expect(destinationMode("returns", ["accounts.view"])).toBe("forbidden");
    expect(destinationMode("buyer_bill", STAFF)).toBe("existing");
    expect(destinationMode("buyer_bill", ["bills.finalize"])).toBe("existing");
    expect(destinationMode("buyer_bill", ["accounts.view"])).toBe("forbidden");
    expect(destinationMode("farmer_bill", STAFF)).toBe("existing");
    expect(destinationMode("farmer_bill", ["bills.finalize"])).toBe("existing");
    expect(destinationMode("farmer_bill", ["accounts.view"])).toBe("forbidden");
    expect(destinationMode("history", STAFF)).toBe("existing");
    expect(destinationMode("history", ["accounts.view"])).toBe("forbidden");
  });

  it("opens Layout Q when account viewing is allowed and report totals stay capability-gated", () => {
    expect(destinationMode("reports", ["accounts.view"])).toBe("existing");
    expect(destinationMode("reports", ["reports.view_financial"])).toBe("existing");
  });

  it("opens Settings when any settings capability is present", () => {
    expect(destinationMode("print_settings", STAFF)).toBe("existing");
    expect(destinationMode("print_settings", ["commission.manage"])).toBe("existing");
    expect(destinationMode("print_settings", ["accounts.view"])).toBe("forbidden");
  });

  it("keeps staff administration owner-only regardless of capabilities", () => {
    expect(destinationMode("staff_admin", STAFF)).toBe("forbidden");
    expect(destinationMode("staff_admin", STAFF, { isLocalOwner: false })).toBe("forbidden");
    expect(destinationMode("staff_admin", [], { isLocalOwner: true })).toBe("existing");
  });
});
