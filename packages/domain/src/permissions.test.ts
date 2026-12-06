import { describe, expect, it } from "vitest";

import {
  areKnownCapabilities,
  BILLING_STAFF_DEFAULT_CAPABILITIES,
  CASHIER_DEFAULT_CAPABILITIES,
  effectiveLocalCapabilities,
  normalizeCapabilitySet,
  PERMISSION_CAPABILITIES,
  recommendedCapabilitiesForProfile,
  unknownCapabilities,
} from "./permissions.js";

describe("permission capability helpers", () => {
  it("accepts known capabilities and rejects unknowns", () => {
    expect(areKnownCapabilities(["bills.create", "reports.view_financial"])).toBe(true);
    expect(areKnownCapabilities(["bills.create", "not.a.capability"])).toBe(false);
    expect(unknownCapabilities(["bills.create", "not.a.capability"])).toEqual(["not.a.capability"]);
  });

  it("normalizes duplicates while preserving order", () => {
    expect(normalizeCapabilitySet(["bills.create", "bills.finalize", "bills.create"])).toEqual([
      "bills.create",
      "bills.finalize",
    ]);
    expect(normalizeCapabilitySet(["bills.create", "evil.cap"])).toBeNull();
  });

  it("returns recommended profiles without treating them as enforced grants", () => {
    expect(recommendedCapabilitiesForProfile("billing_staff")).toContain("bills.create");
    expect(recommendedCapabilitiesForProfile("billing_staff")).toContain("catalog.manage");
    expect(recommendedCapabilitiesForProfile("billing_staff")).toContain("commission.manage");
    expect(recommendedCapabilitiesForProfile("billing_staff")).toContain("accounts.view");
    expect(recommendedCapabilitiesForProfile("billing_staff")).toContain(
      "accounts.opening_prepare",
    );
    expect(recommendedCapabilitiesForProfile("billing_staff")).toContain("documents.print");
    expect(recommendedCapabilitiesForProfile("billing_staff")).toContain("documents.reprint");
    expect(recommendedCapabilitiesForProfile("billing_staff")).not.toContain(
      "accounts.opening_post",
    );
    expect(recommendedCapabilitiesForProfile("billing_staff")).not.toContain(
      "accounts.opening_correct",
    );
    expect(recommendedCapabilitiesForProfile("cashier")).toContain("payments.receive_trader");
    expect(recommendedCapabilitiesForProfile("cashier")).toContain("accounts.view");
    expect(recommendedCapabilitiesForProfile("cashier")).toContain("documents.print");
    expect(recommendedCapabilitiesForProfile("cashier")).not.toContain("documents.reprint");
    expect(recommendedCapabilitiesForProfile("cashier")).not.toContain("catalog.manage");
    expect(recommendedCapabilitiesForProfile("cashier")).not.toContain("commission.manage");
    expect(recommendedCapabilitiesForProfile("cashier")).not.toContain("accounts.opening_prepare");
  });

  it("expands local owners to the full catalog even when the snapshot is empty", () => {
    expect(effectiveLocalCapabilities({ isLocalOwner: true, snapshotCapabilities: [] })).toEqual([
      ...PERMISSION_CAPABILITIES,
    ]);
    expect(
      effectiveLocalCapabilities({
        isLocalOwner: true,
        snapshotCapabilities: ["bills.create"],
      }),
    ).toContain("parties.register_edit");
    expect(effectiveLocalCapabilities({ isLocalOwner: true, snapshotCapabilities: [] })).toContain(
      "catalog.manage",
    );
    expect(effectiveLocalCapabilities({ isLocalOwner: true, snapshotCapabilities: [] })).toContain(
      "commission.manage",
    );
    expect(effectiveLocalCapabilities({ isLocalOwner: true, snapshotCapabilities: [] })).toContain(
      "accounts.opening_post",
    );
  });

  it("uses the snapshot for non-owners", () => {
    expect(
      effectiveLocalCapabilities({
        isLocalOwner: false,
        snapshotCapabilities: ["parties.register_edit", "bills.create"],
      }),
    ).toEqual(["parties.register_edit", "bills.create"]);
    expect(effectiveLocalCapabilities({ isLocalOwner: false, snapshotCapabilities: [] })).toEqual(
      [],
    );
  });

  it("includes Phase 34 sync operator capabilities", () => {
    for (const cap of [
      "sync.view",
      "sync.reconcile",
      "sync.retry",
      "sync.recover",
      "sync.export_diagnostics",
    ] as const) {
      expect(PERMISSION_CAPABILITIES).toContain(cap);
      expect(recommendedCapabilitiesForProfile("cashier")).not.toContain(cap);
    }
  });

  it("includes Phase 38 backup capabilities", () => {
    for (const cap of [
      "backups.view",
      "backups.create",
      "backups.manage_policy",
      "backups.manage_destinations",
      "backups.verify",
      "backups.prune",
      "backups.restore",
    ] as const) {
      expect(PERMISSION_CAPABILITIES).toContain(cap);
      expect(recommendedCapabilitiesForProfile("cashier")).not.toContain(cap);
    }
  });

  it("includes Phase 39 recovery capabilities", () => {
    for (const cap of [
      "recovery.inspect",
      "recovery.prepare",
      "recovery.authorize_restore",
      "recovery.authorize_replace",
      "recovery.cutover",
      "recovery.view_diagnostics",
      "recovery.cancel",
    ] as const) {
      expect(PERMISSION_CAPABILITIES).toContain(cap);
      expect(recommendedCapabilitiesForProfile("cashier")).not.toContain(cap);
    }
  });

  it("includes Phase 40 monitoring and support capabilities", () => {
    for (const cap of [
      "monitoring.view",
      "monitoring.acknowledge",
      "support.export_diagnostics",
    ] as const) {
      expect(PERMISSION_CAPABILITIES).toContain(cap);
      expect(recommendedCapabilitiesForProfile("cashier")).not.toContain(cap);
      expect(effectiveLocalCapabilities({ isLocalOwner: true, snapshotCapabilities: [] })).toContain(
        cap,
      );
    }
  });

  it("keeps the recommended billing staff and cashier grants unchanged", () => {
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
