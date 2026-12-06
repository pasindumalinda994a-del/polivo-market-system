import { useEffect, useRef, useState } from "react";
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
import { PartyIdentitySelector } from "./PartyIdentitySelector";
import { POPUP_COLUMN, POPUP_COLUMNS } from "./popup-layout";

type PartyRecord = FarmerRecord | BuyerRecord;
type PartyKind = "buyer" | "farmer";
type ActiveFilter = "active" | "all";

type PartyClient = {
  list: (input: {
    q?: string;
    active?: ActiveFilter;
    classification?: "permanent";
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
  suggest: PartyIdentityBridge["suggest"];
  resolve: PartyIdentityBridge["resolve"];
  createTemporary: PartyIdentityBridge["createTemporary"];
};

type PartyIdentityBridge = {
  suggest: (
    query: string,
  ) => Promise<{ ok: true; data: { items: PartyRecord[] } } | { ok: false; message: string }>;
  resolve: (
    code: string,
  ) => Promise<{ ok: true; data: PartyRecord } | { ok: false; code: string; message: string }>;
  createTemporary: (
    input: { shortCode: string; displayName?: string },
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
  if (bridge?.list === undefined || bridge.suggest === undefined || bridge.resolve === undefined) {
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
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<ActiveFilter>("active");
  const [items, setItems] = useState<PartyRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [listMessage, setListMessage] = useState<string | null>(null);
  const [statementOpen, setStatementOpen] = useState(false);
  const [selected, setSelected] = useState<PartyRecord | null>(null);
  const [shortCode, setShortCode] = useState("");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [locality, setLocality] = useState("");
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reason, setReason] = useState("");
  const requestId = useRef(0);
  const client = clientFor(kind);
  const ready = hostAvailable && signedIn && canManage && client !== null;

  function applyParty(party: PartyRecord | null, nextCreating: boolean) {
    setSelected(party);
    setCreating(nextCreating);
    setShortCode(party?.shortCode ?? "");
    setName(party?.displayName ?? "");
    setContact(party?.contactNumber ?? "");
    setLocality(party?.locality ?? "");
    setError(null);
  }

  useEffect(() => {
    applyParty(null, false);
    setItems([]);
    setQuery("");
  }, [staffKey, kind]);

  useEffect(() => {
    if (!ready || client === null) {
      return;
    }
    const current = requestId.current + 1;
    requestId.current = current;
    const timer = window.setTimeout(() => {
      setLoading(true);
      void client
        .list({ q: query, active, classification: "permanent", limit: 50 })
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
          setListMessage(result.data.items.length === 0 ? "No matching registered parties." : null);
        });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query, active, ready, client, staffKey, kind]);

  async function save() {
    if (client === null || busy) {
      return;
    }
    if (name.trim().length === 0 || (creating && shortCode.trim().length === 0)) {
      setError("Short code and name are required.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = creating
      ? await client.create(
          {
            shortCode: shortCode.trim(),
            displayName: name.trim(),
            contactNumber: contact.trim() || null,
            locality: locality.trim() || null,
          },
          crypto.randomUUID(),
        )
      : selected === null
        ? { ok: false as const, message: "Select a party first." }
        : await client.update(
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
    setFeedback(creating ? "Party registered." : "Party saved.");
    setQuery(result.data.shortCode);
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
    setFeedback("Party deactivated. Historical records stay available.");
    setReason("");
  }

  const readOnly = selected !== null && !selected.isActive;
  const noun = kind === "buyer" ? "buyer" : "farmer";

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
      className={`${POPUP_COLUMNS} grid-cols-[minmax(0,1fr)_minmax(0,24rem)]`}
      aria-label={title}
    >
      <div className={POPUP_COLUMN}>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1">
            <Label htmlFor={`${kind}-search`}>Search by short code / name</Label>
            <Input
              id={`${kind}-search`}
              value={query}
              disabled={!ready}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <label className="type-label">
            Status
            <select
              className="ml-2 h-8 rounded-sm border border-input bg-bg-surface px-2 text-sm font-normal text-text-primary"
              value={active}
              disabled={!ready}
              onChange={(event) => setActive(event.target.value === "all" ? "all" : "active")}
            >
              <option value="active">Active</option>
              <option value="all">All</option>
            </select>
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-bg-surface">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="sticky top-0 border-b border-border bg-state-neutral-bg">
                <th className="px-3 py-2 text-xs font-semibold text-muted-foreground">
                  Short code
                </th>
                <th className="px-3 py-2 text-xs font-semibold text-muted-foreground">Name</th>
                <th className="px-3 py-2 text-xs font-semibold text-muted-foreground">Status</th>
                <th className="px-3 py-2 text-xs font-semibold text-muted-foreground">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-border transition-colors last:border-0 hover:bg-bg-selected/60"
                >
                  <td className="px-3 py-1.5 font-semibold">{item.shortCode}</td>
                  <td className="px-3 py-1.5">{item.displayName}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">
                    {item.isActive ? "Active" : "Inactive"}
                  </td>
                  <td className="px-3 py-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => applyParty(item, false)}
                    >
                      {item.isActive ? "Edit" : "View"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading ? (
            <p className="px-3 py-2 text-sm text-muted-foreground">Loading parties.</p>
          ) : null}
          {!loading && listMessage ? (
            <p className="px-3 py-2 text-sm text-muted-foreground">{listMessage}</p>
          ) : null}
        </div>
      </div>
      <ScrollPanel framed={false} className="space-y-3 pr-1">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor={`${kind}-code`}>Short code</Label>
            <Input
              id={`${kind}-code`}
              value={shortCode}
              disabled={!ready || !creating}
              onChange={(event) => setShortCode(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor={`${kind}-name`}>Full name</Label>
            <Input
              id={`${kind}-name`}
              value={name}
              disabled={!ready || readOnly}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor={`${kind}-contact`}>Contact</Label>
            <Input
              id={`${kind}-contact`}
              value={contact}
              disabled={!ready || readOnly}
              onChange={(event) => setContact(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor={`${kind}-locality`}>Locality</Label>
            <Input
              id={`${kind}-locality`}
              value={locality}
              disabled={!ready || readOnly}
              onChange={(event) => setLocality(event.target.value)}
            />
          </div>
        </div>
        <p className="text-sm">
          Status: {selected === null ? "New" : selected.isActive ? "Active" : "Inactive"}
        </p>
        {canViewAccounts && selected !== null ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setStatementOpen(true)}>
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
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => applyParty(null, true)}
            disabled={!ready}
          >
            New party
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!ready || selected === null || !selected.isActive}
            onClick={() => setConfirmOpen(true)}
          >
            Deactivate
          </Button>
          <Button
            type="button"
            disabled={!ready || readOnly || (!creating && selected === null)}
            onClick={() => void save()}
          >
            Save
          </Button>
        </div>
        {feedback ? <p className="text-sm">{feedback}</p> : null}
        {error ? <p className="text-sm text-state-error">{error}</p> : null}
        {!ready ? (
          <p className="text-sm">
            Party changes need a signed-in session that can register parties.
          </p>
        ) : null}
        <PartyIdentitySelector
          kind={kind}
          client={client}
          disabled={!ready}
          onCommit={(party) => {
            applyParty(party, false);
            setFeedback(
              party.registrationClassification === "temporary"
                ? `Temporary ${noun} ${party.shortCode} is ready. Billing with it stays unavailable.`
                : `Selected ${party.shortCode}.`,
            );
          }}
        />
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
            <Button
              type="button"
              disabled={busy || reason.trim().length === 0}
              onClick={() => void deactivate()}
            >
              Deactivate
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
