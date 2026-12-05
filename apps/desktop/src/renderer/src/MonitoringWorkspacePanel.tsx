import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Checkbox,
  Label,
  PageHeader,
} from "@polivo/ui";

type MonitoringObservation = {
  componentId: string;
  status: string;
  reasonCode: string;
  summary?: string | null;
  safeNextAction?: string | null;
};

type MonitoringStatus = {
  observedAt: string;
  restriction: string;
  restrictionSummary: string | null;
  localBillingAvailable: boolean;
  externalDeliveryMessage: string;
  observations: MonitoringObservation[];
  activeAlertCount: number;
};

type MonitoringIncident = {
  incidentId: string;
  ruleId: string;
  severity: string;
  state: string;
  summary: string;
  reasonCode: string;
  runbookId: string;
  openedAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  deliveryState: string;
  deliveryMessage: string | null;
  safeNextAction: string | null;
};

type DiagnosticPreview = {
  estimatedByteLength: number;
  includedInventory: string[];
  excludedInventory: string[];
  sharingNote: string;
  fromObservedAt: string | null;
  toObservedAt: string;
};

const CATEGORY_OPTIONS = [
  "health",
  "sync",
  "configuration",
  "backup",
  "recovery",
  "printing",
  "alerts",
  "bounded_logs",
] as const;

type MonitoringWorkspacePanelProps = {
  hostAvailable: boolean;
  signedIn: boolean;
  canView: boolean;
  canAcknowledge: boolean;
  canExport: boolean;
  staffKey: string | null;
};

export function MonitoringWorkspacePanel({
  hostAvailable,
  signedIn,
  canView,
  canAcknowledge,
  canExport,
  staffKey,
}: MonitoringWorkspacePanelProps) {
  const [status, setStatus] = useState<MonitoringStatus | null>(null);
  const [incidents, setIncidents] = useState<MonitoringIncident[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [categories, setCategories] = useState<string[]>(["health", "sync", "backup", "alerts"]);
  const [preview, setPreview] = useState<DiagnosticPreview | null>(null);

  const refresh = useCallback(async () => {
    if (!hostAvailable || !signedIn || !canView || !window.polivoMonitoring) {
      setStatus(null);
      setIncidents([]);
      return;
    }
    const [statusResult, alertsResult] = await Promise.all([
      window.polivoMonitoring.getStatus(),
      window.polivoMonitoring.listAlerts({ includeResolved: false }),
    ]);
    if (!statusResult.ok) {
      setError(statusResult.message);
      return;
    }
    if (!alertsResult.ok) {
      setError(alertsResult.message);
      return;
    }
    setError(null);
    setStatus(statusResult.data as MonitoringStatus);
    setIncidents((alertsResult.data as { incidents: MonitoringIncident[] }).incidents);
  }, [canView, hostAvailable, signedIn]);

  useEffect(() => {
    void refresh();
  }, [refresh, staffKey]);

  async function acknowledge(incidentId: string): Promise<void> {
    if (!window.polivoMonitoring || busy || !canAcknowledge) {
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await window.polivoMonitoring.acknowledgeAlert({ incidentId });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setMessage("Alert acknowledged. The condition remains visible until it recovers.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function runPreview(): Promise<void> {
    if (!window.polivoMonitoring || busy || !canExport || categories.length === 0) {
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await window.polivoMonitoring.previewDiagnostics({
        categories: categories as Array<(typeof CATEGORY_OPTIONS)[number]>,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setPreview(result.data as DiagnosticPreview);
    } finally {
      setBusy(false);
    }
  }

  async function runExport(): Promise<void> {
    if (!window.polivoMonitoring || busy || !canExport || categories.length === 0) {
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await window.polivoMonitoring.exportDiagnostics({
        categories: categories as Array<(typeof CATEGORY_OPTIONS)[number]>,
      });
      if (!result.ok) {
        if (result.code !== "CANCELLED") {
          setError(result.message);
        }
        return;
      }
      const savedPath = (result.data as { savedPath?: string }).savedPath;
      setMessage(
        savedPath
          ? `Support diagnostics saved to ${savedPath}. Sharing is a separate action.`
          : "Support diagnostics created. Sharing is a separate action.",
      );
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!canView) {
    return (
      <section className="space-y-3" aria-labelledby="monitoring-heading">
        <PageHeader
          title="Monitoring"
          description="Operational status and alerts require monitoring.view."
        />
        <Alert>
          <AlertTitle>Permission required</AlertTitle>
          <AlertDescription>Ask an owner to grant monitoring.view.</AlertDescription>
        </Alert>
      </section>
    );
  }

  return (
    <section className="space-y-4" aria-labelledby="monitoring-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="Monitoring"
          description="Local service health, alerts, and redacted support diagnostics."
        />
        <Button type="button" variant="outline" disabled={busy || !hostAvailable || !signedIn} onClick={() => void refresh()}>
          Refresh
        </Button>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Monitoring unavailable</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {message ? (
        <Alert>
          <AlertTitle>Update</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      ) : null}

      {!hostAvailable || !signedIn ? (
        <Alert>
          <AlertTitle>Sign in required</AlertTitle>
          <AlertDescription>
            Connect to the stall service and sign in to view operational status.
          </AlertDescription>
        </Alert>
      ) : null}

      {status ? (
        <div className="space-y-3">
          <Alert>
            <AlertTitle>External delivery</AlertTitle>
            <AlertDescription>{status.externalDeliveryMessage}</AlertDescription>
          </Alert>

          <div className="grid gap-2 text-sm">
            <div>
              Local billing available:{" "}
              <Badge variant={status.localBillingAvailable ? "success" : "error"}>
                {status.localBillingAvailable ? "yes" : "no"}
              </Badge>
            </div>
            <div>
              Restriction: <strong>{status.restriction}</strong>
              {status.restrictionSummary ? ` — ${status.restrictionSummary}` : null}
            </div>
            <div>Active alerts: {status.activeAlertCount}</div>
            <div className="text-muted-foreground">Observed at {status.observedAt}</div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-medium">Component observations</h3>
            <ul className="space-y-2">
              {status.observations.map((obs) => (
                <li key={obs.componentId} className="rounded-md border border-border px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong>{obs.componentId}</strong>
                    <Badge variant="outline">{obs.status}</Badge>
                    <span className="text-muted-foreground">{obs.reasonCode}</span>
                  </div>
                  {obs.summary ? <p className="mt-1">{obs.summary}</p> : null}
                  {obs.safeNextAction ? (
                    <p className="mt-1 text-muted-foreground">Next: {obs.safeNextAction}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      <div className="space-y-2">
        <h3 className="text-sm font-medium">Active alerts</h3>
        {incidents.length === 0 ? (
          <p className="text-sm text-muted-foreground">No open or acknowledged alerts.</p>
        ) : (
          <ul className="space-y-2">
            {incidents.map((incident) => (
              <li key={incident.incidentId} className="rounded-md border border-border px-3 py-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={incident.severity === "critical" ? "error" : "outline"}>
                    {incident.severity}
                  </Badge>
                  <Badge variant="outline">{incident.state}</Badge>
                  <span>{incident.summary}</span>
                </div>
                <p className="mt-1 text-muted-foreground">
                  {incident.reasonCode} · delivery: {incident.deliveryState}
                  {incident.deliveryMessage ? ` (${incident.deliveryMessage})` : ""}
                </p>
                {incident.safeNextAction ? (
                  <p className="mt-1">Next: {incident.safeNextAction}</p>
                ) : null}
                {incident.state === "open" && canAcknowledge ? (
                  <Button
                    type="button"
                    size="sm"
                    className="mt-2"
                    disabled={busy}
                    onClick={() => void acknowledge(incident.incidentId)}
                  >
                    Acknowledge
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-medium">Support diagnostics</h3>
        <p className="text-sm text-muted-foreground">
          Preview and export an allowlisted bundle. Saving locally does not share with support.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {CATEGORY_OPTIONS.map((category) => {
            const checked = categories.includes(category);
            return (
              <label key={category} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={checked}
                  disabled={!canExport || busy}
                  onCheckedChange={(next) => {
                    setCategories((current) => {
                      if (next) {
                        return current.includes(category) ? current : [...current, category];
                      }
                      return current.filter((value) => value !== category);
                    });
                  }}
                />
                <Label>{category}</Label>
              </label>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!canExport || busy || categories.length === 0}
            onClick={() => void runPreview()}
          >
            Preview
          </Button>
          <Button
            type="button"
            disabled={!canExport || busy || categories.length === 0}
            onClick={() => void runExport()}
          >
            Export and save
          </Button>
        </div>
        {preview ? (
          <Alert>
            <AlertTitle>Preview</AlertTitle>
            <AlertDescription>
              <p>
                Estimated size ~{preview.estimatedByteLength} bytes · window{" "}
                {preview.fromObservedAt ?? "default"} → {preview.toObservedAt}
              </p>
              <p className="mt-1">{preview.sharingNote}</p>
              <p className="mt-1">Excluded: {preview.excludedInventory.slice(0, 8).join(", ")}…</p>
            </AlertDescription>
          </Alert>
        ) : null}
        {!canExport ? (
          <p className="text-sm text-muted-foreground">
            Export requires support.export_diagnostics.
          </p>
        ) : null}
      </div>
    </section>
  );
}
