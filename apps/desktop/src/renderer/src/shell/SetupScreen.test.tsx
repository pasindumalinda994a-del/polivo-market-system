import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  defaultSetupStep,
  pairingStateLabel,
  SetupScreen,
  type SetupScreenEnrollment,
  type SetupScreenProps,
} from "./SetupScreen";

type HostSetupWindow = Window & { polivoHostSetup?: unknown };

afterEach(() => {
  cleanup();
  delete (window as HostSetupWindow).polivoHostSetup;
});

function stubHostSetup(suggestedNextStep: "activate_host" | "create_owner" | "pair_terminal") {
  (window as HostSetupWindow).polivoHostSetup = {
    getStatus: vi.fn().mockResolvedValue({
      databasePath: "C:\\PolivoData\\stall.sqlite",
      databaseExists: false,
      lastActivation: null,
      lastOwnerSetup: null,
      suggestedNextStep,
    }),
  };
}

const pairedEnrollment: SetupScreenEnrollment = {
  installationId: "1a2b3c4d5e6f",
  pairingState: "paired",
  stallDisplayName: "Stall A",
  hostDeviceId: "host-device-1",
  hasHostTrustPins: true,
};

function renderSetup(overrides: Partial<SetupScreenProps> = {}) {
  const props: SetupScreenProps = {
    enrollment: null,
    paired: false,
    verified: false,
    hostDown: false,
    identityFailed: false,
    pending: false,
    error: null,
    info: null,
    enrollmentSecret: "",
    onEnrollmentSecretChange: vi.fn(),
    hostAddress: "127.0.0.1",
    onHostAddressChange: vi.fn(),
    hostPort: "3040",
    onHostPortChange: vi.fn(),
    onEnroll: vi.fn(),
    onConfigureHost: vi.fn(),
    onRetryHost: vi.fn(),
    ...overrides,
  };
  render(<SetupScreen {...props} />);
  return props;
}

describe("defaultSetupStep", () => {
  it("chooses the step from pairing and host status", () => {
    expect(defaultSetupStep(true, null)).toBe("verify");
    expect(defaultSetupStep(false, { suggestedNextStep: "activate_host" })).toBe("host");
    expect(defaultSetupStep(false, { suggestedNextStep: "create_owner" })).toBe("host");
    expect(defaultSetupStep(false, { suggestedNextStep: "pair_terminal" })).toBe("pair");
    expect(defaultSetupStep(false, null)).toBe("pair");
  });
});

describe("pairingStateLabel", () => {
  it("uses plain language instead of raw pairing states", () => {
    expect(pairingStateLabel(null)).toBe("Not paired yet");
    expect(pairingStateLabel({ ...pairedEnrollment, pairingState: "waiting_host_confirm" })).toBe(
      "Waiting for the host to confirm",
    );
    expect(pairingStateLabel(pairedEnrollment)).toBe("Paired with Stall A");
  });
});

describe("SetupScreen", () => {
  it("opens on Prepare host PC while the host still needs activation", async () => {
    stubHostSetup("activate_host");
    renderSetup();

    expect(await screen.findByRole("heading", { name: "Prepare host PC", level: 1 })).toBeVisible();
    expect(screen.getByLabelText("Host enrollment secret (from Devices)")).toBeInTheDocument();
  });

  it("switches to pairing from the not-host link", async () => {
    stubHostSetup("activate_host");
    const user = userEvent.setup();
    renderSetup();

    await screen.findByRole("heading", { name: "Prepare host PC", level: 1 });
    await user.click(
      screen.getByRole("button", { name: "This PC is not the stall host? Pair this terminal" }),
    );

    expect(screen.getByRole("heading", { name: "Pair this terminal", level: 1 })).toBeVisible();
    expect(screen.getByText("Not paired yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pair this terminal" })).toBeDisabled();
  });

  it("opens on pairing when the host is already prepared", async () => {
    stubHostSetup("pair_terminal");
    renderSetup();

    expect(
      await screen.findByRole("heading", { name: "Pair this terminal", level: 1 }),
    ).toBeVisible();
  });

  it("shows Continue to sign-in once the host is verified", async () => {
    const user = userEvent.setup();
    const onContinueToSignIn = vi.fn();
    renderSetup({
      enrollment: pairedEnrollment,
      paired: true,
      verified: true,
      onContinueToSignIn,
    });

    expect(screen.getByRole("heading", { name: "Verify stall host", level: 1 })).toBeVisible();
    expect(screen.getByText("Host verified")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Continue to sign-in" }));
    expect(onContinueToSignIn).toHaveBeenCalledTimes(1);
  });

  it("offers retry when the paired host is unreachable", async () => {
    const user = userEvent.setup();
    const props = renderSetup({ enrollment: pairedEnrollment, paired: true, hostDown: true });

    expect(screen.getByText("Stall host is not reachable")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry connection" }));
    expect(props.onRetryHost).toHaveBeenCalledTimes(1);
  });
});
