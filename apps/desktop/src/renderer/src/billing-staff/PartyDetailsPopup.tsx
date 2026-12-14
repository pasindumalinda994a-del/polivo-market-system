import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Plus,
  Search,
  UserMinus,
  UserPlus,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Input,
  Label,
  ScrollPanel,
} from "@polivo/ui";

import type { BuyerRecord, FarmerRecord } from "../../../preload/index";

import { AccountStatementPanel } from "../AccountStatementPanel";
import { POPUP_COLUMN, POPUP_COLUMNS } from "./popup-layout";

type PartyRecord = FarmerRecord | BuyerRecord;
type PartyKind = "buyer" | "farmer";
type ActiveFilter = "active" | "all";
type ClassificationFilter = "all" | "permanent" | "temporary";
type CreateMode = "permanent" | "temporary";

type PartyClient = {
  list: (input: {
    q?: string;
    active?: ActiveFilter;
    classification?: ClassificationFilter;
    limit?: number;
  }) => Promise<
    { ok: true; data: { items: PartyRecord[] }; stale?: boolean } | { ok: false; message: string }
  >;
  create: (
    input: {
      shortCode: string;
      displayName: string;
      contactNumber?: string | null;
      locality?: string | null;
    },
    idempotencyKey: string,
  ) => Promise<{ ok: true; data: PartyRecord } | { ok: false; message: string }>;
  createTemporary: (
    input: { shortCode: string; displayName?: string },
    idempotencyKey: string,
  ) => Promise<{ ok: true; data: PartyRecord } | { ok: false; message: string }>;
  update: (
    id: string,
    input: {
      expectedRevision: number;
      displayName?: string;
      contactNumber?: string | null;
      locality?: string | null;
    },
    idempotencyKey: string,
  ) => Promise<{ ok: true; data: PartyRecord } | { ok: false; message: string }>;
  changeStatus: (
    id: string,
    input: { expectedRevision: number; status: "active" | "inactive"; reason?: string },
    idempotencyKey: string,
  ) => Promise<{ ok: true; data: PartyRecord } | { ok: false; message: string }>;
};

type PartyDetailsPopupProps = {
  kind: PartyKind;
  hostAvailable: boolean;
  signedIn: boolean;
  canManage: boolean;
  canViewAccounts: boolean;
  staffKey: string | null;
  onOpenReports?: (input: {
    reportType?: string | null;
    partyId?: string | null;
    statementPartyKind?: "farmer" | "trader" | null;
    invokingControlId: string;
  }) => void;
};

function clientFor(kind: PartyKind): PartyClient | null {
  const bridge = kind === "buyer" ? window.polivoBuyers : window.polivoFarmers;
  if (bridge?.list === undefined || bridge.create === undefined || bridge.update === undefined) {
    return null;
  }
  return bridge as PartyClient;
}

export function PartyDetailsPopup({
  kind,
  hostAvailable,
  signedIn,
  canManage,
  canViewAccounts,
  staffKey,
  onOpenReports,
}: PartyDetailsPopupProps) {
  const title = kind === "buyer" ? "Buyer details" : "Farmer details";
  const noun = kind === "buyer" ? "buyer" : "farmer";
  const nounCapital = kind === "buyer" ? "Buyer" : "Farmer";

  const [query, setQuery] = useState("");
  const [active, setActive] = useState<ActiveFilter>("active");
  const [classification, setClassification] = useState<ClassificationFilter>("all");
  const [items, setItems] = useState<PartyRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [listMessage, setListMessage] = useState<string | null>(null);
  const [refreshEpoch, setRefreshEpoch] = useState(0);

  const [statementOpen, setStatementOpen] = useState(false);
  const [selected, setSelected] = useState<PartyRecord | null>(null);
  const [creating, setCreating] = useState(true);
  const [createMode, setCreateMode] = useState<CreateMode>("permanent");

  const [shortCode, setShortCode] = useState("");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [locality, setLocality] = useState("");

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reason, setReason] = useState("");

  const requestId = useRef(0);
  const shortCodeInputRef = useRef<HTMLInputElement | null>(null);
  const client = clientFor(kind);
  const ready = hostAvailable && signedIn && canManage && client !== null;

  function applyParty(party: PartyRecord | null, nextCreating: boolean, nextMode?: CreateMode) {
    setSelected(party);
    setCreating(nextCreating);
    if (nextMode !== undefined) {
      setCreateMode(nextMode);
    }
    setShortCode(party?.shortCode ?? "");
    setName(party?.displayName ?? "");
    setContact(party?.contactNumber ?? "");
    setLocality(party?.locality ?? "");
    setError(null);
    setFeedback(null);
  }

  function startNewParty(mode: CreateMode = "permanent") {
    applyParty(null, true, mode);
    window.setTimeout(() => shortCodeInputRef.current?.focus(), 0);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset popup state when staff or party kind changes
    applyParty(null, true, "permanent");
    setItems([]);
    setQuery("");
    setClassification("all");
    setActive("active");
  }, [staffKey, kind]);

  useEffect(() => {
    if (!ready || client === null) {
      return;
    }
    const current = requestId.current + 1;
    requestId.current = current;
    const delayMs = query.trim().length === 0 ? 0 : 200;
    const timer = window.setTimeout(() => {
      setLoading(true);
      void client
        .list({ q: query.trim() || undefined, active, classification, limit: 100 })
        .then((result) => {
          if (requestId.current !== current) {
            return;
          }
          setLoading(false);
          if (!result.ok) {
            setListMessage(result.message);
            return;
          }
          if (result.stale) {
            return;
          }
          setItems(result.data.items);
          setListMessage(
            result.data.items.length === 0
              ? classification === "temporary"
                ? `No temporary ${noun}s found.`
                : classification === "permanent"
                  ? `No registered ${noun}s found.`
                  : `No matching ${noun}s found.`
              : null,
          );
        });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [query, active, classification, refreshEpoch, ready, client, staffKey, kind, noun]);

  async function save() {
    if (client === null || busy) {
      return;
    }
    setError(null);
    setFeedback(null);

    if (creating) {
      const trimmedCode = shortCode.trim();
      if (trimmedCode.length === 0) {
        setError("Short code is required.");
        return;
      }

      if (createMode === "temporary") {
        const tempCode = trimmedCode.endsWith(".") ? trimmedCode : `${trimmedCode}.`;
        setBusy(true);
        const result = await client.createTemporary(
          { shortCode: tempCode, displayName: name.trim() || undefined },
          crypto.randomUUID(),
        );
        setBusy(false);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        applyParty(result.data, false);
        setFeedback(`Temporary ${noun} ${result.data.shortCode} is ready for billing.`);
        setRefreshEpoch((current) => current + 1);
        return;
      }

      if (name.trim().length === 0) {
        setError("Full name is required for a registered party.");
        return;
      }

      setBusy(true);
      const result = await client.create(
        {
          shortCode: trimmedCode,
          displayName: name.trim(),
          contactNumber: contact.trim() || null,
          locality: locality.trim() || null,
        },
        crypto.randomUUID(),
      );
      setBusy(false);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      applyParty(result.data, false);
      setFeedback(`${nounCapital} ${result.data.shortCode} registered and ready for billing.`);
      setRefreshEpoch((current) => current + 1);
      return;
    }

    if (selected === null) {
      setError(`Select a ${noun} first.`);
      return;
    }
    if (name.trim().length === 0) {
      setError("Full name is required.");
      return;
    }

    setBusy(true);
    const result = await client.update(
      selected.id,
      {
        expectedRevision: selected.revision,
        displayName: name.trim(),
        contactNumber: contact.trim() || null,
        locality: locality.trim() || null,
      },
      crypto.randomUUID(),
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    applyParty(result.data, false);
    setFeedback(`${nounCapital} ${result.data.shortCode} saved.`);
    setRefreshEpoch((current) => current + 1);
  }

  async function deactivate() {
    if (client === null || selected === null || reason.trim().length === 0) {
      setError("Enter a reason before deactivating.");
      return;
    }
    setBusy(true);
    const result = await client.changeStatus(
      selected.id,
      { expectedRevision: selected.revision, status: "inactive", reason: reason.trim() },
      crypto.randomUUID(),
    );
    setBusy(false);
    setConfirmOpen(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    applyParty(result.data, false);
    setFeedback(`${nounCapital} deactivated. Historical records stay available.`);
    setReason("");
    setRefreshEpoch((current) => current + 1);
  }

  function handleFormKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void save();
    }
  }

  const readOnly = !creating && selected !== null && !selected.isActive;
  const isTemporaryCreate = creating && createMode === "temporary";

  if (statementOpen && selected !== null) {
    return (
      <AccountStatementPanel
        fill
        partyKind={kind === "buyer" ? "trader" : "farmer"}
        partyId={selected.id}
        partyLabel={`${selected.shortCode} · ${selected.displayName}`}
        hostAvailable={hostAvailable}
        signedIn={signedIn}
        canView={canViewAccounts}
        staffKey={staffKey}
        onClose={() => setStatementOpen(false)}
      />
    );
  }

  return (
    <section
      className={`${POPUP_COLUMNS} grid-cols-[minmax(0,1fr)_minmax(0,25rem)]`}
      aria-label={title}
    >
      {/* Left directory column */}
      <div className={POPUP_COLUMN}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative min-w-52 flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id={`${kind}-search`}
              aria-label="Search by short code / name"
              className="pl-8"
              placeholder={`Search ${noun}s by code or name…`}
              value={query}
              disabled={!ready}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          <div
            role="group"
            aria-label="Party type filter"
            className="inline-flex rounded-md border border-border bg-state-neutral-bg/60 p-0.5"
          >
            {(
              [
                { id: "all", label: "All" },
                { id: "permanent", label: "Registered" },
                { id: "temporary", label: "Temporary" },
              ] as const
            ).map((tab) => {
              const activeTab = classification === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  disabled={!ready}
                  aria-pressed={activeTab}
                  onClick={() => setClassification(tab.id)}
                  className={`rounded-sm px-2.5 py-1 text-xs font-medium transition-colors ${
                    activeTab
                      ? "bg-bg-surface text-text-primary shadow-xs"
                      : "text-muted-foreground hover:text-text-primary"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <select
            aria-label="Status"
            className="h-8 rounded-md border border-input bg-bg-surface px-2 text-xs font-medium text-text-primary"
            value={active}
            disabled={!ready}
            onChange={(event) => setActive(event.target.value === "all" ? "all" : "active")}
          >
            <option value="active">Active only</option>
            <option value="all">Active & Inactive</option>
          </select>

          <Button
            type="button"
            disabled={!ready}
            onClick={() => startNewParty("permanent")}
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New {noun}
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-bg-surface">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="sticky top-0 z-10 border-b border-border bg-state-neutral-bg">
                <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Code
                </th>
                <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Name
                </th>
                <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Contact / Locality
                </th>
                <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Type
                </th>
                <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const isSelected = !creating && selected?.id === item.id;
                const isTemp = item.registrationClassification === "temporary";
                const meta = [item.contactNumber, item.locality].filter(Boolean).join(" · ");
                return (
                  <tr
                    key={item.id}
                    tabIndex={0}
                    onClick={() => applyParty(item, false)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        applyParty(item, false);
                      }
                    }}
                    className={`cursor-pointer border-b border-border transition-colors last:border-0 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-focus-ring ${
                      isSelected ? "bg-bg-selected" : "hover:bg-bg-selected/50"
                    }`}
                  >
                    <td className="px-3 py-2">
                      <span className="inline-block rounded-sm bg-state-neutral-bg px-1.5 py-0.5 font-mono text-xs font-semibold text-text-primary">
                        {item.shortCode}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-medium text-text-primary">{item.displayName}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{meta || "—"}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-block rounded-sm px-1.5 py-0.5 text-[11px] font-medium ${
                          isTemp
                            ? "bg-state-warning-bg text-state-warning"
                            : "bg-state-info-bg text-state-info"
                        }`}
                      >
                        {isTemp ? "Temporary" : "Registered"}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-block rounded-sm px-1.5 py-0.5 text-[11px] font-medium ${
                          item.isActive
                            ? "bg-state-success-bg text-state-success"
                            : "bg-state-neutral-bg text-muted-foreground"
                        }`}
                      >
                        {item.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {loading ? (
            <p className="px-3 py-3 text-sm text-muted-foreground">Loading {noun}s…</p>
          ) : null}
          {!loading && listMessage ? (
            <p className="px-3 py-3 text-sm text-muted-foreground">{listMessage}</p>
          ) : null}
        </div>
      </div>

      {/* Right quick-create / detail column */}
      <ScrollPanel framed={false} className="pr-1">
        <div className="space-y-3 rounded-lg border border-border border-t-2 border-t-bg-navigation bg-bg-surface p-3.5">
          <div className="flex items-start justify-between gap-2 border-b border-border pb-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 shrink-0 text-text-primary" aria-hidden="true" />
                <h3 className="truncate text-sm font-semibold text-text-primary">
                  {creating
                    ? `New ${noun}`
                    : selected !== null
                      ? `${selected.shortCode} · ${selected.displayName}`
                      : `Select a ${noun}`}
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {creating
                  ? isTemporaryCreate
                    ? "Walk-in code — stays held until bill is paid, then reusable."
                    : "Permanent stall directory record — ready for billing right away."
                  : selected !== null
                    ? selected.registrationClassification === "temporary"
                      ? "Temporary walk-in record"
                      : "Registered party record"
                    : `Click any ${noun} on the left or create a new one.`}
              </p>
            </div>
            {!creating && selected !== null ? (
              <span
                className={`shrink-0 rounded-sm px-1.5 py-0.5 text-[11px] font-medium ${
                  selected.registrationClassification === "temporary"
                    ? "bg-state-warning-bg text-state-warning"
                    : "bg-state-info-bg text-state-info"
                }`}
              >
                {selected.registrationClassification === "temporary" ? "Temporary" : "Registered"}
              </span>
            ) : null}
          </div>

          {creating ? (
            <div
              role="group"
              aria-label="Registration type"
              className="grid grid-cols-2 gap-1 rounded-md border border-border bg-state-neutral-bg/60 p-0.5"
            >
              <button
                type="button"
                disabled={!ready}
                aria-pressed={createMode === "permanent"}
                onClick={() => {
                  setCreateMode("permanent");
                  setError(null);
                }}
                className={`rounded-sm px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  createMode === "permanent"
                    ? "bg-bg-surface text-text-primary shadow-xs"
                    : "text-muted-foreground hover:text-text-primary"
                }`}
              >
                Registered
              </button>
              <button
                type="button"
                disabled={!ready}
                aria-pressed={createMode === "temporary"}
                onClick={() => {
                  setCreateMode("temporary");
                  setError(null);
                }}
                className={`rounded-sm px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  createMode === "temporary"
                    ? "bg-bg-surface text-text-primary shadow-xs"
                    : "text-muted-foreground hover:text-text-primary"
                }`}
              >
                Temporary (walk-in)
              </button>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2.5">
            <div className={isTemporaryCreate ? "col-span-2" : ""}>
              <Label htmlFor={`${kind}-code`}>Short code</Label>
              <Input
                ref={shortCodeInputRef}
                id={`${kind}-code`}
                value={shortCode}
                disabled={!ready || !creating}
                placeholder={isTemporaryCreate ? "e.g. KA. (dot added automatically)" : "e.g. KA"}
                onChange={(event) => setShortCode(event.target.value)}
                onKeyDown={handleFormKeyDown}
              />
            </div>
            <div className={isTemporaryCreate ? "col-span-2" : ""}>
              <Label htmlFor={`${kind}-name`}>
                {isTemporaryCreate ? "Display name (optional)" : "Full name"}
              </Label>
              <Input
                id={`${kind}-name`}
                value={name}
                disabled={!ready || readOnly}
                placeholder={isTemporaryCreate ? "Optional walk-in label" : `${nounCapital} name`}
                onChange={(event) => setName(event.target.value)}
                onKeyDown={handleFormKeyDown}
              />
            </div>
            {!isTemporaryCreate ? (
              <>
                <div>
                  <Label htmlFor={`${kind}-contact`}>Contact</Label>
                  <Input
                    id={`${kind}-contact`}
                    value={contact}
                    disabled={!ready || readOnly}
                    placeholder="Phone (optional)"
                    onChange={(event) => setContact(event.target.value)}
                    onKeyDown={handleFormKeyDown}
                  />
                </div>
                <div>
                  <Label htmlFor={`${kind}-locality`}>Locality</Label>
                  <Input
                    id={`${kind}-locality`}
                    value={locality}
                    disabled={!ready || readOnly}
                    placeholder="Town / village"
                    onChange={(event) => setLocality(event.target.value)}
                    onKeyDown={handleFormKeyDown}
                  />
                </div>
              </>
            ) : null}
          </div>

          {feedback ? (
            <div
              role="status"
              className="flex items-center gap-2 rounded-md border border-state-success/30 bg-state-success-bg px-2.5 py-1.5 text-xs font-medium text-state-success"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{feedback}</span>
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-md border border-state-error/30 bg-state-error-bg px-2.5 py-1.5 text-xs font-medium text-state-error"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          {!ready ? (
            <p className="text-xs text-muted-foreground">
              Party changes need a signed-in session that can register parties.
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2.5">
            <Button
              type="button"
              disabled={!ready || busy || readOnly || (!creating && selected === null)}
              onClick={() => void save()}
            >
              {creating
                ? isTemporaryCreate
                  ? `Create temporary ${noun}`
                  : `Register ${noun}`
                : "Save changes"}
            </Button>
            {!creating && selected !== null && selected.isActive ? (
              <Button
                type="button"
                variant="outline"
                disabled={!ready || busy}
                onClick={() => setConfirmOpen(true)}
                className="gap-1.5"
              >
                <UserMinus className="h-4 w-4" aria-hidden="true" />
                Deactivate
              </Button>
            ) : null}
          </div>

          {canViewAccounts && !creating && selected !== null ? (
            <div className="flex flex-wrap gap-2 border-t border-border pt-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStatementOpen(true)}
                className="gap-1.5"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                Statement
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  onOpenReports?.({
                    invokingControlId: `${kind}-open-reports`,
                    partyId: selected.id,
                    statementPartyKind: kind === "farmer" ? "farmer" : "trader",
                    reportType: "outstanding",
                  })
                }
              >
                Open in Reports
              </Button>
            </div>
          ) : null}
        </div>
      </ScrollPanel>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate {noun}</AlertDialogTitle>
            <AlertDialogDescription>
              {selected?.shortCode} stays on historical bills. This does not settle a balance.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Label htmlFor={`${kind}-reason`}>Reason</Label>
          <Input
            id={`${kind}-reason`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button type="button" onClick={() => void deactivate()} disabled={busy}>
              Confirm deactivate
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
