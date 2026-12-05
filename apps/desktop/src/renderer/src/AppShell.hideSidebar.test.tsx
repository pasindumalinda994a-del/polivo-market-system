import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AppShell } from "@polivo/ui";

afterEach(() => {
  cleanup();
});

describe("AppShell hideSidebar", () => {
  it("omits the application sidebar landmark when hideSidebar is true", () => {
    const { rerender } = render(
      <AppShell navigation={[{ id: "billing", label: "Billing", href: "#billing", available: true }]}>
        <p>Main</p>
      </AppShell>,
    );
    expect(screen.getByRole("complementary", { name: "Application" })).toBeInTheDocument();

    rerender(
      <AppShell
        hideSidebar
        navigation={[]}
        statusArea={<span>Host status</span>}
      >
        <p>Main</p>
      </AppShell>,
    );
    expect(screen.queryByRole("complementary", { name: "Application" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open navigation" })).not.toBeInTheDocument();
    expect(screen.getByText("Host status")).toBeInTheDocument();
    expect(screen.getByText("Main")).toBeInTheDocument();
    expect(screen.getByRole("main").className).toMatch(/overflow-hidden/);
  });
});
