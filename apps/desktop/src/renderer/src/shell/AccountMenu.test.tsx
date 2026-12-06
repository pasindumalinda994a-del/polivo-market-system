import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AccountMenu, roleLabelFor } from "./AccountMenu";

afterEach(() => {
  cleanup();
});

describe("AccountMenu", () => {
  it("shows stall name and role on the trigger before the menu opens", () => {
    render(
      <AccountMenu
        stallName="Test stall"
        staffDisplayName="Owner One"
        roleLabel="Owner"
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
      />,
    );

    const trigger = screen.getByRole("button", { name: "Account menu" });
    expect(within(trigger).getByText("Test stall")).toBeInTheDocument();
    expect(within(trigger).getByText("Owner")).toBeInTheDocument();
    // Avatar + chevron.
    expect(trigger.querySelectorAll("svg")).toHaveLength(2);
    expect(screen.queryByText("Owner One")).not.toBeInTheDocument();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("shows owner-only Staff and Switch workspace entries when handlers are provided", async () => {
    const user = userEvent.setup();
    const onOpenStaffAdmin = vi.fn();
    const onSwitchWorkspace = vi.fn();
    render(
      <AccountMenu
        stallName="Test stall"
        staffDisplayName="Owner One"
        roleLabel="Owner"
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
        onOpenStaffAdmin={onOpenStaffAdmin}
        switchWorkspaceLabel="Cashier workspace"
        onSwitchWorkspace={onSwitchWorkspace}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    const menu = await screen.findByRole("menu");
    // Stall name lives on the trigger only; the menu header shows staff + role.
    expect(within(menu).queryByText("Test stall")).not.toBeInTheDocument();
    expect(within(menu).getByText("Owner One")).toBeInTheDocument();
    expect(within(menu).getByText("Owner")).toBeInTheDocument();

    await user.click(screen.getByRole("menuitem", { name: "Switch to Cashier workspace" }));
    expect(onSwitchWorkspace).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    await user.click(await screen.findByRole("menuitem", { name: "Staff" }));
    expect(onOpenStaffAdmin).toHaveBeenCalledTimes(1);
  });

  it("hides owner-only entries for billing staff and cashier and keeps Switch staff / Sign out", async () => {
    const user = userEvent.setup();
    const onSwitchStaff = vi.fn();
    const onSignOut = vi.fn();
    render(
      <AccountMenu
        stallName="Test stall"
        staffDisplayName="Cash One"
        roleLabel="Cashier"
        onSwitchStaff={onSwitchStaff}
        onSignOut={onSignOut}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("Cashier")).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Staff" })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Switch to/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("menuitem", { name: "Switch staff" }));
    expect(onSwitchStaff).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it("maps roles to labels", () => {
    expect(roleLabelFor("owner")).toBe("Owner");
    expect(roleLabelFor("billing_staff")).toBe("Billing Staff");
    expect(roleLabelFor("cashier")).toBe("Cashier");
  });
});
