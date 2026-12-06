import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CashierWorkspace } from "./CashierWorkspace";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("CashierWorkspace", () => {
  it("renders the shared header, status, account menu, and an empty-state body for a cashier", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 6, 14, 5, 0));
    const user = userEvent.setup();
    const onSwitchStaff = vi.fn();
    render(
      <CashierWorkspace
        stallName="Test stall"
        staffDisplayName="Cash One"
        accessRole="cashier"
        connectionState="signed_in"
        canViewSync={false}
        onSwitchStaff={onSwitchStaff}
        onSignOut={() => undefined}
        loadReadiness={async () => ({ ok: true, status: "ready", reasonCode: "READY" })}
      />,
    );

    const workspace = screen.getByLabelText("Cashier workspace");
    const header = workspace.querySelector("header");
    expect(header).not.toBeNull();
    const clock = screen.getByText("14:05");
    expect(clock.tagName).toBe("TIME");
    expect(header).toContainElement(clock);
    expect(screen.queryByText(/Working date/)).not.toBeInTheDocument();
    expect(await screen.findByText("Local billing: Available")).toBeInTheDocument();
    expect(screen.getByText("Cloud sync: Unknown")).toBeInTheDocument();
    expect(screen.getByText("Cashier workspace is not available yet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /F10/ })).not.toBeInTheDocument();

    const trigger = screen.getByRole("button", { name: "Account menu" });
    expect(header).toContainElement(trigger);
    expect(within(trigger).getByText("Test stall")).toBeInTheDocument();
    expect(within(trigger).getByText("Cashier")).toBeInTheDocument();
    expect(screen.queryByText("Cash One")).not.toBeInTheDocument();

    await user.click(trigger);
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("Cash One")).toBeInTheDocument();
    expect(within(menu).getByText("Cashier")).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Switch to/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Staff" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Switch staff" }));
    expect(onSwitchStaff).toHaveBeenCalledTimes(1);
  });

  it("offers the owner a switch back to the billing workspace", async () => {
    const user = userEvent.setup();
    const onSwitchWorkspace = vi.fn();
    render(
      <CashierWorkspace
        stallName="Test stall"
        staffDisplayName="Owner One"
        accessRole="owner"
        connectionState="signed_in"
        canViewSync={false}
        onSwitchStaff={() => undefined}
        onSignOut={() => undefined}
        switchWorkspaceLabel="Billing workspace"
        onSwitchWorkspace={onSwitchWorkspace}
        loadReadiness={async () => ({ ok: false, message: "skip" })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("Owner")).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Switch to Billing workspace" }));
    expect(onSwitchWorkspace).toHaveBeenCalledTimes(1);
  });
});
