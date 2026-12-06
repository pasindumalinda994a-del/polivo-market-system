import { createRef } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SignInScreen, type SignInScreenProps } from "./SignInScreen";

afterEach(() => {
  cleanup();
});

function renderSignIn(overrides: Partial<SignInScreenProps> = {}) {
  const props: SignInScreenProps = {
    verifiedStallDisplayName: "Stall A",
    configuredHostLabel: "127.0.0.1:3040",
    hostDown: false,
    pending: false,
    error: null,
    info: null,
    staffCode: "",
    onStaffCodeChange: vi.fn(),
    staffSecret: "",
    onStaffSecretChange: vi.fn(),
    staffCodeRef: createRef<HTMLInputElement>(),
    staffSecretRef: createRef<HTMLInputElement>(),
    onSubmit: vi.fn(),
    onRetryHost: vi.fn(),
    onChangeHost: vi.fn(),
    ...overrides,
  };
  render(<SignInScreen {...props} />);
  return props;
}

describe("SignInScreen", () => {
  it("shows the verified stall, focuses staff code, and disables submit until both fields are filled", () => {
    renderSignIn({ staffCode: "OWNER1" });

    expect(screen.getByRole("heading", { name: "Sign in", level: 1 })).toBeInTheDocument();
    expect(screen.getAllByText("Stall A").length).toBeGreaterThan(0);
    expect(screen.getByText("Verified host")).toBeInTheDocument();
    expect(screen.getByLabelText("Staff code")).toHaveFocus();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled();
  });

  it("submits when both fields are filled", async () => {
    const user = userEvent.setup();
    const props = renderSignIn({ staffCode: "OWNER1", staffSecret: "secret" });

    const submit = screen.getByRole("button", { name: "Sign in" });
    expect(submit).toBeEnabled();
    await user.click(submit);
    expect(props.onSubmit).toHaveBeenCalledTimes(1);
  });

  it("toggles the secret visibility", async () => {
    const user = userEvent.setup();
    renderSignIn();

    const secret = screen.getByLabelText("Secret");
    expect(secret).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show secret" }));
    expect(secret).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "Hide secret" }));
    expect(secret).toHaveAttribute("type", "password");
  });

  it("shows the pending label while signing in", () => {
    renderSignIn({ staffCode: "OWNER1", staffSecret: "secret", pending: true });

    const submit = screen.getByRole("button", { name: "Signing in…" });
    expect(submit).toBeDisabled();
    expect(submit).toHaveAttribute("aria-busy", "true");
  });

  it("replaces sign-in with a retry action when the host is down", async () => {
    const user = userEvent.setup();
    const props = renderSignIn({ hostDown: true, staffCode: "OWNER1", staffSecret: "secret" });

    expect(screen.getByText("Stall host is not reachable")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign in" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Staff code")).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Retry connection" }));
    expect(props.onRetryHost).toHaveBeenCalledTimes(1);
  });

  it("keeps Change host connection as a footer action", async () => {
    const user = userEvent.setup();
    const props = renderSignIn();

    await user.click(screen.getByRole("button", { name: "Change host connection" }));
    expect(props.onChangeHost).toHaveBeenCalledTimes(1);
  });
});
