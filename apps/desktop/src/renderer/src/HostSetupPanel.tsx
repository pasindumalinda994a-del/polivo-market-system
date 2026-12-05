import { useEffect, useState, useTransition } from "react";
import { Alert, AlertDescription, AlertTitle, Button, Input, Label } from "@polivo/ui";

import type { HostSetupStatus } from "../../preload/index";

type HostSetupPanelProps = {
  onStatus?: (status: HostSetupStatus) => void;
};

export function HostSetupPanel({ onStatus }: HostSetupPanelProps) {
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
    <section className="mb-6 space-y-3 rounded-md border border-border p-4">
      <h2 className="text-base font-semibold">Host PC setup</h2>
      <p className="text-sm text-muted-foreground">
        Use this on the stall host computer. Default database path is{" "}
        <span className="font-mono">C:\PolivoData\stall.sqlite</span>. After activation, run
        stall-service with the same path before pairing this Desktop as a terminal.
      </p>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Host setup failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {info ? (
        <Alert>
          <AlertTitle>Host setup</AlertTitle>
          <AlertDescription>{info}</AlertDescription>
        </Alert>
      ) : null}

      {status ? (
        <p className="text-sm">
          Next step:{" "}
          <span className="font-medium">
            {status.suggestedNextStep === "activate_host"
              ? "Activate host"
              : status.suggestedNextStep === "create_owner"
                ? "Create local owner"
                : "Pair terminal and sign in"}
          </span>
          {status.databaseExists ? " · database exists" : " · new database"}
        </p>
      ) : null}

      <div className="space-y-1">
        <Label htmlFor="host-db-path">Local database path</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="host-db-path"
            value={databasePath}
            onChange={(event) => setDatabasePath(event.target.value)}
            autoComplete="off"
            disabled={pending}
          />
          <Button type="button" variant="secondary" disabled={pending} onClick={savePath}>
            Save path
          </Button>
        </div>
      </div>

      {!hostDone ? (
        <div className="space-y-2 border-t border-border pt-3">
          <Label htmlFor="host-enroll-secret">Host enrollment secret (from Devices)</Label>
          <Input
            id="host-enroll-secret"
            value={hostSecret}
            onChange={(event) => setHostSecret(event.target.value)}
            autoComplete="off"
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
      ) : (
        <p className="text-sm text-muted-foreground">
          Host activated
          {status?.lastActivation?.deviceId
            ? ` (${status.lastActivation.deviceId.slice(0, 12)}…)`
            : ""}
          .
        </p>
      )}

      {hostDone && !ownerDone ? (
        <div className="space-y-2 border-t border-border pt-3">
          <p className="text-sm text-muted-foreground">
            Issue a local owner setup grant on the web Setup page, then paste it here.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="owner-code">Staff code</Label>
              <Input
                id="owner-code"
                value={ownerCode}
                onChange={(event) => setOwnerCode(event.target.value)}
                autoComplete="off"
                disabled={pending}
              />
            </div>
            <div className="space-y-1">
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
          <div className="space-y-1">
            <Label htmlFor="setup-grant-secret">Setup grant secret</Label>
            <Input
              id="setup-grant-secret"
              value={setupGrantSecret}
              onChange={(event) => setSetupGrantSecret(event.target.value)}
              autoComplete="off"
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

      {ownerDone ? (
        <p className="text-sm text-muted-foreground">
          Local owner {status?.lastOwnerSetup?.staffCode} is ready. Pair this terminal next, then
          sign in.
        </p>
      ) : null}
    </section>
  );
}
