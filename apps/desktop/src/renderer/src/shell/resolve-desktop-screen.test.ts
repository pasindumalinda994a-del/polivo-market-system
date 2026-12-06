import { describe, expect, it } from "vitest";

import {
  availableWorkspacesForRole,
  resolveDesktopScreen,
  switchWorkspaceTarget,
  workspaceForRole,
  type DesktopAccessRole,
  type DesktopWorkspace,
  type ResolveDesktopScreenInput,
} from "./resolve-desktop-screen";

const READY: ResolveDesktopScreenInput = {
  paired: true,
  verified: true,
  signedIn: true,
  accessRole: "billing_staff",
  ownerWorkspacePreference: null,
};

describe("resolveDesktopScreen", () => {
  it("routes to setup until the terminal is paired and the host is verified", () => {
    expect(resolveDesktopScreen({ ...READY, paired: false })).toBe("setup");
    expect(resolveDesktopScreen({ ...READY, verified: false })).toBe("setup");
    expect(resolveDesktopScreen({ ...READY, paired: false, signedIn: false })).toBe("setup");
  });

  it("routes to sign-in when verified but not signed in, regardless of role", () => {
    for (const accessRole of ["owner", "billing_staff", "cashier", null] as const) {
      expect(resolveDesktopScreen({ ...READY, signedIn: false, accessRole })).toBe("sign_in");
    }
  });

  it("routes each role to its workspace once signed in", () => {
    expect(resolveDesktopScreen({ ...READY, accessRole: "billing_staff" })).toBe("billing");
    expect(resolveDesktopScreen({ ...READY, accessRole: "cashier" })).toBe("cashier");
    expect(resolveDesktopScreen({ ...READY, accessRole: "owner" })).toBe("billing");
  });

  it("routes an unresolved role to the no-role screen instead of a workspace", () => {
    expect(resolveDesktopScreen({ ...READY, accessRole: null })).toBe("no_role");
    expect(
      resolveDesktopScreen({ ...READY, accessRole: null, ownerWorkspacePreference: "cashier" }),
    ).toBe("no_role");
  });

  it("honours the owner's saved workspace and ignores it for other roles", () => {
    expect(
      resolveDesktopScreen({ ...READY, accessRole: "owner", ownerWorkspacePreference: "cashier" }),
    ).toBe("cashier");
    expect(
      resolveDesktopScreen({ ...READY, accessRole: "owner", ownerWorkspacePreference: "billing" }),
    ).toBe("billing");
    expect(
      resolveDesktopScreen({
        ...READY,
        accessRole: "billing_staff",
        ownerWorkspacePreference: "cashier",
      }),
    ).toBe("billing");
    expect(
      resolveDesktopScreen({ ...READY, accessRole: "cashier", ownerWorkspacePreference: "billing" }),
    ).toBe("cashier");
  });
});

describe("workspace helpers", () => {
  it("lists available workspaces per role", () => {
    expect(availableWorkspacesForRole("owner")).toEqual(["billing", "cashier"]);
    expect(availableWorkspacesForRole("billing_staff")).toEqual(["billing"]);
    expect(availableWorkspacesForRole("cashier")).toEqual(["cashier"]);
    expect(availableWorkspacesForRole(null)).toEqual([]);
  });

  it("covers every role and preference combination", () => {
    const roles: Array<DesktopAccessRole | null> = ["owner", "billing_staff", "cashier", null];
    const prefs: Array<DesktopWorkspace | null> = ["billing", "cashier", null];
    const expected: Record<string, DesktopWorkspace | null> = {
      "owner:billing": "billing",
      "owner:cashier": "cashier",
      "owner:null": "billing",
      "billing_staff:billing": "billing",
      "billing_staff:cashier": "billing",
      "billing_staff:null": "billing",
      "cashier:billing": "cashier",
      "cashier:cashier": "cashier",
      "cashier:null": "cashier",
      "null:billing": null,
      "null:cashier": null,
      "null:null": null,
    };
    for (const role of roles) {
      for (const pref of prefs) {
        expect(workspaceForRole(role, pref)).toBe(expected[`${role}:${pref}`]);
      }
    }
  });

  it("only offers a switch target to the owner", () => {
    expect(switchWorkspaceTarget("owner", "billing")).toBe("cashier");
    expect(switchWorkspaceTarget("owner", "cashier")).toBe("billing");
    expect(switchWorkspaceTarget("billing_staff", "billing")).toBeNull();
    expect(switchWorkspaceTarget("cashier", "cashier")).toBeNull();
    expect(switchWorkspaceTarget(null, "billing")).toBeNull();
  });
});
