import { useEffect, useId, useState } from "react";
import { Alert, AlertDescription, AlertTitle, Button, Input, Label } from "@polivo/ui";

type PrinterOption = { name: string; displayName: string; isDefault: boolean };

type PrinterConfig = {
  printerSystemName: string;
  displayLabel: string;
  paperProfile: "thermal-80mm-test" | "a4-paged-test";
  copyCount: 1;
};

export type PrintSettingsPopupProps = {
  hostAvailable: boolean;
  signedIn: boolean;
  canConfigure: boolean;
  onSaved?: () => void;
  onRequestClose: () => void;
};

export function PrintSettingsPopup({
  hostAvailable,
  signedIn,
  canConfigure,
  onSaved,
  onRequestClose,
}: PrintSettingsPopupProps) {
  const formId = useId();
  const [printers, setPrinters] = useState<PrinterOption[]>([]);
  const [config, setConfig] = useState<PrinterConfig | null>(null);
  const [draftPrinter, setDraftPrinter] = useState("");
  const [draftProfile, setDraftProfile] =
    useState<PrinterConfig["paperProfile"]>("thermal-80mm-test");
  const [stallName, setStallName] = useState("");
  const [stallAddress, setStallAddress] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const api = window.polivoPrint;
      if (!api) {
        setError("Print bridge unavailable.");
        return;
      }
      const listed = await api.listPrinters();
      if (cancelled) {
        return;
      }
      if (listed.ok) {
        setPrinters((listed.data as PrinterOption[]) ?? []);
      }
      const current = await api.getConfig();
      if (cancelled) {
        return;
      }
      if (current.ok) {
        const next = (current.data as PrinterConfig | null) ?? null;
        setConfig(next);
        if (next) {
          setDraftPrinter(next.printerSystemName);
          setDraftProfile(next.paperProfile);
        }
      }
      if (signedIn && hostAvailable) {
        const identity = await api.getStallIdentity();
        if (cancelled) {
          return;
        }
        if (identity.ok) {
          const data = identity.data as {
            displayName?: string;
            address?: string | null;
          };
          setStallName(data.displayName ?? "");
          setStallAddress(data.address ?? "");
          setError(null);
        } else {
          setError(identity.message);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hostAvailable, signedIn]);

  async function savePreferences(): Promise<void> {
    const api = window.polivoPrint;
    if (!api || !canConfigure) {
      setError("Missing documents.print / print configuration capability.");
      return;
    }
    const selected = printers.find((printer) => printer.name === draftPrinter);
    if (!selected) {
      setError("Select a system printer before saving preferences.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await api.setConfig({
      printerSystemName: selected.name,
      displayLabel: selected.displayName,
      paperProfile: draftProfile,
      copyCount: 1,
    });
    if (!result.ok) {
      setBusy(false);
      setError(result.message);
      return;
    }
    setConfig(result.data as PrinterConfig);
    if (signedIn && hostAvailable && stallName.trim().length > 0) {
      const identity = await api.setStallIdentity({
        displayName: stallName.trim(),
        address: stallAddress.trim().length > 0 ? stallAddress.trim() : null,
      });
      if (!identity.ok) {
        setBusy(false);
        setError(identity.message);
        return;
      }
    }
    setBusy(false);
    setMessage("Printer preferences saved for this terminal. Test print does not post financials.");
    onSaved?.();
  }

  async function printTestPage(): Promise<void> {
    const api = window.polivoPrint;
    if (!api || !config) {
      setError("Configure and save a printer before printing the test page.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await api.print({
      documentKind: "test_page",
      documentId: `test-${Date.now()}`,
      classification: "initial",
      paperProfile: config.paperProfile,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    const data = result.data as { outcome?: string };
    setMessage(`Test page attempt outcome: ${data.outcome ?? "unknown"}`);
  }

  return (
    <div className="space-y-4" aria-label="Print settings">
      <header>
        <h3 className="type-section">Print Settings</h3>
        <p className="text-sm text-muted-foreground">
          Terminal-local printer preferences and nonfinancial test printing. Profiles remain test
          profiles until physical acceptance.
        </p>
      </header>

      {message ? (
        <Alert>
          <AlertTitle>Status</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      ) : null}
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Print settings error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <section
        className="space-y-2 rounded-lg border border-border p-4"
        aria-label="Printer preferences"
      >
        <Label htmlFor={`${formId}-printer`}>System printer</Label>
        <select
          id={`${formId}-printer`}
          className="h-8 w-full rounded-sm border border-input bg-bg-surface px-2 text-sm"
          value={draftPrinter}
          disabled={!canConfigure}
          onChange={(event) => setDraftPrinter(event.target.value)}
        >
          <option value="">Select printer…</option>
          {printers.map((printer) => (
            <option key={printer.name} value={printer.name}>
              {printer.displayName}
              {printer.isDefault ? " (Windows default)" : ""}
            </option>
          ))}
        </select>
        <Label htmlFor={`${formId}-profile`}>Paper profile</Label>
        <select
          id={`${formId}-profile`}
          className="h-8 w-full rounded-sm border border-input bg-bg-surface px-2 text-sm"
          value={draftProfile}
          disabled={!canConfigure}
          onChange={(event) => setDraftProfile(event.target.value as PrinterConfig["paperProfile"])}
        >
          <option value="thermal-80mm-test">thermal-80mm-test (uncalibrated)</option>
          <option value="a4-paged-test">a4-paged-test (uncalibrated)</option>
        </select>
        <p className="text-sm text-muted-foreground">
          Current status:{" "}
          {config ? `${config.displayLabel} / ${config.paperProfile}` : "Not configured"}
        </p>
      </section>

      <section
        className="space-y-2 rounded-lg border border-border p-4"
        aria-label="Stall print identity"
      >
        <Label htmlFor={`${formId}-stall-name`}>Stall display name</Label>
        <Input
          id={`${formId}-stall-name`}
          value={stallName}
          onChange={(event) => setStallName(event.target.value)}
          disabled={!signedIn || !hostAvailable || !canConfigure}
        />
        <Label htmlFor={`${formId}-stall-address`}>Address (optional)</Label>
        <Input
          id={`${formId}-stall-address`}
          value={stallAddress}
          onChange={(event) => setStallAddress(event.target.value)}
          disabled={!signedIn || !hostAvailable || !canConfigure}
        />
      </section>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={onRequestClose}>
          Close
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy || !config}
          onClick={() => void printTestPage()}
        >
          Test Print
        </Button>
        <Button
          type="button"
          disabled={busy || !canConfigure || draftPrinter.length === 0}
          onClick={() => void savePreferences()}
        >
          Save Preferences
        </Button>
      </div>
    </div>
  );
}
