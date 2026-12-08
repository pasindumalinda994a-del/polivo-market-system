import { useState } from "react";
import { Alert, AlertDescription, AlertTitle, Button, cn, Input, Label } from "@polivo/ui";
import { Check, RefreshCw } from "lucide-react";

import type { HostSetupStatus } from "../../../preload/index";
import { HostSetupPanel } from "../HostSetupPanel";
import { PreAuthCard, PreAuthLayout } from "./PreAuthLayout";

export type SetupScreenEnrollment = {
  installationId: string;
  pairingState: "idle" | "redeemed" | "waiting_host_confirm" | "paired" | "failed";
  stallDisplayName: string | null;
  hostDeviceId: string | null;
  hasHostTrustPins: boolean;
} | null;

export type SetupScreenProps = {
  enrollment: SetupScreenEnrollment;
  paired: boolean;
  /** Host identity verified; sign-in can proceed. */
  verified: boolean;
  hostDown: boolean;
  identityFailed: boolean;
  pending: boolean;
  error: string | null;
  info: string | null;
  enrollmentSecret: string;
  onEnrollmentSecretChange: (value: string) => void;
  hostAddress: string;
  onHostAddressChange: (value: string) => void;
  hostPort: string;
  onHostPortChange: (value: string) => void;
  onEnroll: () => void;
  onConfigureHost: () => void;
  onRetryHost: () => void;
  /** Shown once verified so an operator who re-opened Setup can return to sign-in. */
  onContinueToSignIn?: () => void;
};

export type SetupStepId = "host" | "pair" | "verify";
type StepState = "done" | "current" | "upcoming";

const STEPS: { id: SetupStepId; title: string; hint: string }[] = [
  { id: "host", title: "Prepare host PC", hint: "Only on the stall host PC" },
  { id: "pair", title: "Pair this terminal", hint: "Every billing PC" },
  { id: "verify", title: "Verify stall host", hint: "Confirm the stall name" },
];

/** Default unpaired step: host preparation while the host still needs activation or an owner. */
export function defaultSetupStep(
  paired: boolean,
  hostStatus: Pick<HostSetupStatus, "suggestedNextStep"> | null,
): SetupStepId {
  if (paired) {
    return "verify";
  }
  if (
    hostStatus?.suggestedNextStep === "activate_host" ||
    hostStatus?.suggestedNextStep === "create_owner"
  ) {
    return "host";
  }
  return "pair";
}

export function pairingStateLabel(enrollment: SetupScreenEnrollment): string {
  const stall = enrollment?.stallDisplayName ?? "the stall";
  switch (enrollment?.pairingState) {
    case "redeemed":
      return "Secret accepted. Finishing pairing…";
    case "waiting_host_confirm":
      return "Waiting for the host to confirm";
    case "paired":
      return `Paired with ${stall}`;
    case "failed":
      return "Pairing failed. Paste a new secret and try again.";
    default:
      return "Not paired yet";
  }
}

/**
 * Pre-sign-in setup: host activation, terminal enrollment, and host address verification,
 * shown one step at a time (ADR 0028). Handlers stay in App.tsx.
 */
export function SetupScreen({
  enrollment,
  paired,
  verified,
  hostDown,
  identityFailed,
  pending,
  error,
  info,
  enrollmentSecret,
  onEnrollmentSecretChange,
  hostAddress,
  onHostAddressChange,
  hostPort,
  onHostPortChange,
  onEnroll,
  onConfigureHost,
  onRetryHost,
  onContinueToSignIn,
}: SetupScreenProps) {
  const [hostStatus, setHostStatus] = useState<HostSetupStatus | null>(null);
  const [selectedStep, setSelectedStep] = useState<SetupStepId | null>(null);

  const activeStep: SetupStepId = paired
    ? "verify"
    : selectedStep === "host" || selectedStep === "pair"
      ? selectedStep
      : defaultSetupStep(paired, hostStatus);

  const hostReady =
    hostStatus?.suggestedNextStep === "pair_terminal" ||
    hostStatus?.suggestedNextStep === "sign_in";

  function stepState(id: SetupStepId): StepState {
    if (id === activeStep) {
      return id === "verify" && verified ? "done" : "current";
    }
    if (id === "host") {
      return paired || hostReady ? "done" : "upcoming";
    }
    if (id === "pair") {
      return paired ? "done" : "upcoming";
    }
    return verified ? "done" : "upcoming";
  }

  const aside = (
    <>
      <div className="space-y-1.5">
        <p className="text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-text-inverse/60">
          Setup
        </p>
        <p className="text-xl font-semibold tracking-tight lg:text-2xl">Set up this PC</p>
      </div>
      <nav aria-label="Setup steps">
        <ol className="space-y-1.5">
          {STEPS.map((step, index) => {
            const state = stepState(step.id);
            const selectable = !paired && step.id !== "verify";
            const isActive = step.id === activeStep;
            const body = (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full border text-sm font-semibold transition-colors",
                    state === "done" && "border-transparent bg-state-success-bg text-state-success",
                    state === "current" && "border-transparent bg-bg-surface text-text-primary",
                    state === "upcoming" && "border-white/25 text-text-inverse/70",
                  )}
                >
                  {state === "done" ? <Check className="h-4 w-4" /> : index + 1}
                </span>
                <span className="min-w-0 text-left">
                  <span className="block text-[0.9375rem] font-medium leading-5">{step.title}</span>
                  <span className="mt-0.5 block text-xs leading-4 text-text-inverse/65">
                    {state === "done" ? "Done" : step.hint}
                  </span>
                </span>
              </>
            );
            const rowClass = cn(
              "flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 transition-colors",
              isActive && "bg-white/12 ring-1 ring-inset ring-white/15",
            );
            return (
              <li key={step.id}>
                {selectable ? (
                  <button
                    type="button"
                    className={cn(
                      rowClass,
                      "hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg-navigation",
                    )}
                    aria-current={isActive ? "step" : undefined}
                    onClick={() => setSelectedStep(step.id)}
                  >
                    {body}
                  </button>
                ) : (
                  <div className={rowClass} aria-current={isActive ? "step" : undefined}>
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      {enrollment ? (
        <p className="mt-auto text-xs leading-5 text-text-inverse/55">
          Terminal ID{" "}
          <span className="font-mono text-text-inverse/80">
            {enrollment.installationId.slice(0, 8)}…
          </span>
        </p>
      ) : null}
    </>
  );

  const screenAlerts =
    error || info ? (
      <div aria-live="polite" className="space-y-2">
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Action failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {info ? (
          <Alert variant="info">
            <AlertDescription>{info}</AlertDescription>
          </Alert>
        ) : null}
      </div>
    ) : null;

  return (
    <PreAuthLayout aside={aside}>
      {!paired ? (
        <div hidden={activeStep !== "host"}>
          <PreAuthCard
            footer={
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto px-0"
                onClick={() => setSelectedStep("pair")}
              >
                This PC is not the stall host? Pair this terminal
              </Button>
            }
          >
            <StepHeading
              step={1}
              title="Prepare host PC"
              description="Do this once, on the PC that keeps the stall's billing data."
            />
            <HostSetupPanel
              onStatus={setHostStatus}
              onContinueToPairing={() => setSelectedStep("pair")}
            />
          </PreAuthCard>
        </div>
      ) : null}

      {!paired && activeStep === "pair" ? (
        <PreAuthCard>
          <StepHeading
            step={2}
            title="Pair this terminal"
            description="Create a one-time pairing secret on the owner Devices page, then paste it here."
          />
          {screenAlerts}
          <div className="rounded-lg border border-border bg-bg-base px-3.5 py-2.5">
            <p className="type-label">Status</p>
            <p className="type-value mt-0.5">{pairingStateLabel(enrollment)}</p>
          </div>
          <form
            className="space-y-4"
            aria-label="Pair this terminal"
            onSubmit={(event) => {
              event.preventDefault();
              if (!pending && enrollmentSecret.trim().length >= 32) {
                onEnroll();
              }
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="enrollment-secret">Enrollment secret</Label>
              <Input
                id="enrollment-secret"
                value={enrollmentSecret}
                onChange={(event) => onEnrollmentSecretChange(event.target.value)}
                autoComplete="off"
                spellCheck={false}
                disabled={pending}
              />
              <p className="type-meta">
                Pairing connects to the stall host at{" "}
                <span className="font-mono text-text-primary">
                  {hostAddress || "127.0.0.1"}:{hostPort || "3040"}
                </span>
                . Pair on the host PC first.
              </p>
            </div>
            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={pending}
              disabled={pending || enrollmentSecret.trim().length < 32}
            >
              Pair this terminal
            </Button>
          </form>
        </PreAuthCard>
      ) : null}

      {paired ? (
        <PreAuthCard>
          <StepHeading
            step={3}
            title="Verify stall host"
            description="Enter the network address of the stall host PC. On the host PC itself, use 127.0.0.1."
          />
          <div className="rounded-lg border border-border bg-bg-base px-4 py-3">
            <p className="type-label">Paired stall</p>
            <p className="mt-0.5 text-base font-semibold tracking-tight text-text-primary">
              {enrollment?.stallDisplayName ?? "Unknown stall"}
            </p>
            {enrollment?.hostDeviceId ? (
              <p className="mt-1 font-mono text-xs text-muted-foreground">
                {enrollment.hostDeviceId}
              </p>
            ) : null}
          </div>
          {screenAlerts}
          {!enrollment?.hasHostTrustPins ? (
            <Alert variant="destructive">
              <AlertTitle>Trust pins missing</AlertTitle>
              <AlertDescription>
                Re-pair this terminal on the stall host after upgrading the service. Do not send
                staff credentials until host identity can be verified.
              </AlertDescription>
            </Alert>
          ) : null}
          {hostDown || identityFailed ? (
            <Alert variant="warning">
              <AlertTitle>
                {identityFailed
                  ? "Host identity could not be verified"
                  : "Stall host is not reachable"}
              </AlertTitle>
              <AlertDescription>
                Check the address and that the host PC is on, then retry.
              </AlertDescription>
            </Alert>
          ) : null}
          <form
            className="space-y-4"
            aria-label="Verify stall host"
            onSubmit={(event) => {
              event.preventDefault();
              if (!pending && enrollment?.hasHostTrustPins && hostAddress.trim().length > 0) {
                onConfigureHost();
              }
            }}
          >
            <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
              <div className="space-y-2">
                <Label htmlFor="host-address">Host address</Label>
                <Input
                  id="host-address"
                  value={hostAddress}
                  onChange={(event) => onHostAddressChange(event.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono"
                  disabled={pending}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="host-port">Port</Label>
                <Input
                  id="host-port"
                  value={hostPort}
                  onChange={(event) => onHostPortChange(event.target.value)}
                  inputMode="numeric"
                  autoComplete="off"
                  className="font-mono tabular-nums"
                  disabled={pending}
                />
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="submit"
                size="lg"
                variant={verified && onContinueToSignIn ? "secondary" : "default"}
                className="flex-1"
                loading={pending}
                disabled={
                  pending || !enrollment?.hasHostTrustPins || hostAddress.trim().length === 0
                }
              >
                Verify host
              </Button>
              {hostDown || identityFailed ? (
                <Button
                  type="button"
                  size="lg"
                  variant="secondary"
                  disabled={pending}
                  onClick={onRetryHost}
                >
                  <RefreshCw aria-hidden="true" />
                  Retry connection
                </Button>
              ) : null}
            </div>
          </form>
          {verified && onContinueToSignIn ? (
            <div className="space-y-4 border-t border-border pt-6">
              <Alert variant="success">
                <AlertTitle>Host verified</AlertTitle>
                <AlertDescription>
                  Connected to {enrollment?.stallDisplayName ?? "the stall"}. Staff can sign in now.
                </AlertDescription>
              </Alert>
              <Button
                type="button"
                size="lg"
                className="w-full"
                disabled={pending}
                onClick={onContinueToSignIn}
              >
                Continue to sign-in
              </Button>
            </div>
          ) : null}
        </PreAuthCard>
      ) : null}
    </PreAuthLayout>
  );
}

function StepHeading({
  step,
  title,
  description,
}: {
  step: number;
  title: string;
  description: string;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-muted-foreground">
        Step {step} of 3
      </p>
      <h1 className="text-[1.625rem] font-semibold leading-8 tracking-tight text-text-primary sm:text-[1.75rem] sm:leading-9">
        {title}
      </h1>
      <p className="text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}
