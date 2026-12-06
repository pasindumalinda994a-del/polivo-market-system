import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { HeaderStatusIcon } from "./HeaderStatusIcon";

afterEach(() => {
  cleanup();
});

describe("HeaderStatusIcon", () => {
  it("renders local status as an icon with an accessible label and no visible text", () => {
    render(
      <HeaderStatusIcon kind="local" status="available" detail="Local billing is available." />,
    );

    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("tabindex", "0");
    expect(status.querySelectorAll("svg")).toHaveLength(1);
    const label = within(status).getByText("Local billing: Available");
    expect(label).toHaveClass("sr-only");
    expect(screen.queryByText("Local billing is available.")).not.toBeInTheDocument();
  });

  it("shows the label and detail in a tooltip on keyboard focus", async () => {
    const user = userEvent.setup();
    render(
      <HeaderStatusIcon
        kind="cloud"
        status="unknown"
        detail="Cloud synchronization status could not be read."
      />,
    );

    await user.tab();
    expect(screen.getByRole("status")).toHaveFocus();
    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip).toHaveTextContent("Cloud sync: Unknown");
    expect(tooltip).toHaveTextContent("Cloud synchronization status could not be read.");
  });
});
