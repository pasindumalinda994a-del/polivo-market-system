import { useEffect, useState, useTransition, type ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle, Button, cn, Input, Label } from "@polivo/ui";
import { Check } from "lucide-react";

import type { HostSetupStatus } from "../../preload/index";

type HostSetupPanelProps = {
  onStatus?: (status: HostSetupStatus) => void;
  /** Moves to the terminal pairing step (shown once the host is ready, and for non-host PCs). */
  onContinueToPairing?: () => void;
};

type SubStepState = "done" | "current" | "upcoming";

function SubStep({
  index,
  title,
  state,
  summary,
  children,
}: {
  index: number;
  title: string;
  state: SubStepState;
  summary?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex gap-3.5 border-t border-border pt-5 first:border-t-0 first:pt-0",
        state === "upcoming" && "opacity-70",
      )}
      aria-label={title}
    >
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors",
          state === "done" && "bg-state-success-bg text-state-success",
          state === "current" && "bg-primary text-primary-foreground",
          state === "upcoming" && "bg-state-neutral-bg text-state-neutral",
        )}
      >
        {state === "done" ? <Check className="h-4 w-4" /> : index}
      </span>
      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="type-card-title">{title}</h3>
          <span
            className={cn(
              "type-meta font-medium",
              state === "done" ? "text-state-success" : "text-muted-foreground",
            )}
          >
            {state === "done" ? "Done" : state === "current" ? "Next" : "Later"}
          </span>
        </div>
        {summary ? <div className="text-sm leading-5 text-muted-foreground">{summary}</div> : null}
        {children}
      </div>
    </section>
  );
}

export function HostSetupPanel({ onStatus, onContinueToPairing }: HostSetupPanelProps) {
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<HostSetupStatus | null>(null);
  const [databasePath, setDatabasePath] = useState("C:\\PolivoData\\stall.sqlite");
  const [hostSecret, setHostSecret] = useState("");
  const [ownerCode, setOwnerCode] = useState("OWNER1");
  const [ownerSecret, setOwnerSecret] = useState("");
  const [setupGrantSecret, setSetupGrantSecret] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    void window.polivoHostSetup
      ?.getStatus()
      .then((next) => {
        setStatus(next);
        setDatabasePath(next.databasePath);
        onStatus?.(next);
      })
      .catch(() => setStatus(null));
  }, [onStatus]);

  function refresh(next: HostSetupStatus, message: string) {
    setStatus(next);
    setDatabasePath(next.databasePath);
    onStatus?.(next);
    setInfo(message);
  }

  function savePath() {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      try {
        if (!window.polivoHostSetup) {
          setError("Host setup bridge is unavailable.");
          return;
        }
        const next = await window.polivoHostSetup.setDatabasePath(databasePath.trim());
        refresh(next, `Database path saved: ${next.databasePath}`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to save database path.");
      }
    });
  }

  function activateHost() {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      try {
        if (!window.polivoHostSetup) {
          setError("Host setup bridge is unavailable.");
          return;
        }
        await window.polivoHostSetup.setDatabasePath(databasePath.trim());
        const next = await window.polivoHostSetup.activateHost({
          enrollmentSecret: hostSecret.trim(),
          enrollmentBaseUrl: "http://localhost:3000",
          deploymentEnvironment: "development",
        });
        setHostSecret("");
        refresh(
          next,
          next.lastActivation?.resumed
            ? "Host activation resumed. Start stall-service with this database path, then create the local owner."
            : "Host activated. Start stall-service with this database path, then create the local owner from a Setup grant.",
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Host activation failed.");
      }
    });
  }

  function setupOwner() {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      try {
        if (!window.polivoHostSetup) {
          setError("Host setup bridge is unavailable.");
          return;
        }
        const next = await window.polivoHostSetup.setupOwner({
          staffCode: ownerCode.trim(),
          secret: ownerSecret,
          setupGrantSecret: setupGrantSecret.trim(),
          enrollmentBaseUrl: "http://localhost:3000",
        });
        setOwnerSecret("");
        setSetupGrantSecret("");
        refresh(
          next,
          `Local owner ${next.lastOwnerSetup?.staffCode ?? ownerCode} created. Pair this terminal, verify the host, then sign in.`,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Local owner setup failed.");
      }
    });
  }

  const hostDone = status?.lastActivation?.activationState === "activated";
  const ownerDone = Boolean(status?.lastOwnerSetup);

  return (
    <div className="space-y-0">
      {error || info ? (
        <div aria-live="polite" className="mb-5 space-y-2">
          {error ? (
            <Alert variant="destructive">
              <AlertTitle>Host setup failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          {info ? (
            <Alert variant="info">
              <AlertDescription>{info}</AlertDescription>
            </Alert>
          ) : null}
        </div>
      ) : null}

      <SubStep
        index={1}
        title="Database location"
        state={hostDone ? "done" : "current"}
        summary={
          status
            ? status.databaseExists
              ? "An existing stall database was found at this path."
              : "A new stall database will be created at this path."
            : "Where this PC keeps the stall's billing data."
        }
      >
        <div className="space-y-2">
          <Label htmlFor="host-db-path">Local database path</Label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              id="host-db-path"
              value={databasePath}
              onChange={(event) => setDatabasePath(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-base"
              disabled={pending}
            />
            <Button
              type="button"
              variant="secondary"
              className="h-11 shrink-0 sm:w-auto"
              disabled={pending}
              onClick={savePath}
            >
              Save path
            </Button>
          </div>
        </div>
      </SubStep>

      <SubStep
        index={2}
        title="Activate this PC as host"
        state={hostDone ? "done" : "current"}
        summary={
          hostDone
            ? `This PC is the stall host${
                status?.lastActivation?.deviceId
                  ? ` (${status.lastActivation.deviceId.slice(0, 12)}…)`
                  : ""
              }. Start stall-service with the same database path.`
            : "Create a host enrollment secret on the owner Devices page, then paste it here."
        }
      >
        {!hostDone ? (
          <div className="space-y-2">
            <Label htmlFor="host-enroll-secret">Host enrollment secret (from Devices)</Label>
            <Input
              id="host-enroll-secret"
              value={hostSecret}
              onChange={(event) => setHostSecret(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              disabled={pending}
            />
            <Button
              type="button"
              disabled={pending || hostSecret.trim().length < 32}
              onClick={activateHost}
            >
              Activate this PC as host
            </Button>
          </div>
        ) : null}
      </SubStep>

      <SubStep
        index={3}
        title="Create the local owner"
        state={ownerDone ? "done" : hostDone ? "current" : "upcoming"}
        summary={
          ownerDone
            ? `Local owner ${status?.lastOwnerSetup?.staffCode ?? ""} is ready.`
            : hostDone
              ? "Issue a local owner setup grant on the web Setup page, then paste it here."
              : "Available after the host is activated."
        }
      >
        {hostDone && !ownerDone ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="owner-code">Staff code</Label>
                <Input
                  id="owner-code"
                  value={ownerCode}
                  onChange={(event) => setOwnerCode(event.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  disabled={pending}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="owner-secret">Owner secret</Label>
                <Input
                  id="owner-secret"
                  type="password"
                  value={ownerSecret}
                  onChange={(event) => setOwnerSecret(event.target.value)}
                  autoComplete="new-password"
                  disabled={pending}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="setup-grant-secret">Setup grant secret</Label>
              <Input
                id="setup-grant-secret"
                value={setupGrantSecret}
                onChange={(event) => setSetupGrantSecret(event.target.value)}
                autoComplete="off"
                spellCheck={false}
                disabled={pending}
              />
            </div>
            <Button
              type="button"
              disabled={
                pending ||
                ownerCode.trim().length < 2 ||
                ownerSecret.length < 4 ||
                setupGrantSecret.trim().length < 32
              }
              onClick={setupOwner}
            >
              Create local owner
            </Button>
          </div>
        ) : null}
      </SubStep>

      {ownerDone && onContinueToPairing ? (
        <div className="mt-5 space-y-4 border-t border-border pt-5">
          <Alert variant="success">
            <AlertTitle>Host PC is ready</AlertTitle>
            <AlertDescription>Pair this terminal next, then sign in.</AlertDescription>
          </Alert>
          <Button type="button" className="w-full" size="lg" onClick={onContinueToPairing}>
            Continue to pair this terminal
          </Button>
        </div>
      ) : null}
    </div>
  );
}
