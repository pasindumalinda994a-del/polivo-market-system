import { useEffect, useId, useRef, useState } from "react";
import { Button, Input, Label } from "@polivo/ui";

import type { BuyerRecord, FarmerRecord } from "../../../preload/index";

import { usePartyLayers, type PartyExtraLayer } from "./party-layer-context";

type PartyRecord = FarmerRecord | BuyerRecord;

type IdentityClient = {
  suggest: (
    query: string,
  ) => Promise<{ ok: true; data: { items: PartyRecord[] } } | { ok: false; message: string }>;
  resolve: (
    code: string,
  ) => Promise<{ ok: true; data: PartyRecord } | { ok: false; code: string; message: string }>;
  create: (
    input: { shortCode: string; displayName: string },
    idempotencyKey: string,
  ) => Promise<{ ok: true; data: PartyRecord } | { ok: false; message: string }>;
  createTemporary: (
    input: { shortCode: string; displayName?: string },
    idempotencyKey: string,
  ) => Promise<{ ok: true; data: PartyRecord } | { ok: false; message: string }>;
};

type PartyIdentitySelectorProps = {
  kind: "buyer" | "farmer";
  client: IdentityClient | null;
  disabled: boolean;
  onCommit: (party: PartyRecord) => void;
};

function isTemporaryCode(value: string): boolean {
  const trimmed = value.trim();
  return /^[A-Za-z0-9][A-Za-z0-9_-]*\.$/.test(trimmed);
}

export function PartyIdentitySelector({
  kind,
  client,
  disabled,
  onCommit,
}: PartyIdentitySelectorProps) {
  const labelId = useId();
  const listId = useId();
  const layers = usePartyLayers();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<PartyRecord[]>([]);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [inline, setInline] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const requestId = useRef(0);
  const inlineRef = useRef(false);
  const openRef = useRef(false);
  const queryRef = useRef("");
  const nameRef = useRef("");
  inlineRef.current = inline;
  openRef.current = open;
  queryRef.current = query;
  nameRef.current = name;

  useEffect(() => {
    layers.registerEscape((layer: PartyExtraLayer) => {
      if (layer === "suggestion") {
        setOpen(false);
        return;
      }
      setInline(false);
      const code = queryRef.current.trim();
      if (code.length === 0 || client === null) {
        return;
      }
      void prepareTemporary(code, nameRef.current);
    });
    return () => layers.registerEscape(null);
  }, [client, layers]);

  useEffect(() => {
    if (inline) {
      layers.setLayer("inline");
      return;
    }
    if (open) {
      layers.setLayer("suggestion");
      return;
    }
    layers.setLayer(null);
  }, [inline, open, layers]);

  useEffect(() => {
    const trimmed = query.trim();
    if (client === null || trimmed.length < 2 || inline) {
      setItems([]);
      setOpen(false);
      return;
    }
    const current = requestId.current + 1;
    requestId.current = current;
    const timer = window.setTimeout(() => {
      void client.suggest(trimmed).then((result) => {
        if (requestId.current !== current) {
          return;
        }
        if (!result.ok) {
          setMessage(result.message);
          setItems([]);
          setOpen(false);
          return;
        }
        setMessage(null);
        setItems(result.data.items);
        setOpen(true);
        setIndex(0);
      });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query, client, inline]);

  async function prepareTemporary(code: string, displayName: string) {
    if (client === null || busy) {
      return;
    }
    setBusy(true);
    const result = await client.createTemporary(
      { shortCode: code, displayName: displayName.trim() || undefined },
      crypto.randomUUID(),
    );
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setMessage(null);
    setOpen(false);
    onCommit(result.data);
  }

  async function confirmQuery() {
    if (client === null || busy) {
      return;
    }
    const trimmed = query.trim();
    if (open && items.length > 0) {
      const selected = items[Math.min(index, items.length - 1)];
      if (selected !== undefined) {
        setOpen(false);
        onCommit(selected);
        return;
      }
    }
    if (trimmed.length === 0) {
      return;
    }
    setBusy(true);
    const resolved = await client.resolve(trimmed);
    setBusy(false);
    if (resolved.ok) {
      setOpen(false);
      setInline(false);
      onCommit(resolved.data);
      return;
    }
    if (resolved.code !== "NOT_FOUND") {
      setMessage(resolved.message);
      return;
    }
    if (isTemporaryCode(trimmed)) {
      await prepareTemporary(trimmed, name);
      return;
    }
    setInline(true);
    setOpen(false);
    setMessage(null);
  }

  async function saveInline() {
    if (client === null || busy) {
      return;
    }
    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      setMessage("Enter the party name.");
      return;
    }
    setBusy(true);
    const result = await client.create(
      { shortCode: query.trim(), displayName: trimmedName },
      crypto.randomUUID(),
    );
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setInline(false);
    setMessage(null);
    onCommit(result.data);
  }

  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <Label id={labelId} htmlFor={`${labelId}-input`}>
        {kind === "buyer" ? "Buyer" : "Farmer"} short code
      </Label>
      <Input
        id={`${labelId}-input`}
        value={query}
        disabled={disabled || busy}
        aria-autocomplete="list"
        aria-controls={open ? listId : undefined}
        placeholder="Short code"
        onChange={(event) => {
          setQuery(event.target.value);
          setInline(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && open) {
            event.preventDefault();
            setIndex((current) => Math.min(current + 1, Math.max(items.length - 1, 0)));
          } else if (event.key === "ArrowUp" && open) {
            event.preventDefault();
            setIndex((current) => Math.max(current - 1, 0));
          } else if (event.key === "Enter" || (event.key === "Tab" && open)) {
            event.preventDefault();
            void confirmQuery();
          }
        }}
      />
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Identity suggestions"
          className="max-h-40 overflow-auto rounded-md border border-border"
        >
          {items.length === 0 ? <li className="px-3 py-2 text-sm">No matching identity</li> : null}
          {items.map((item, itemIndex) => (
            <li key={item.id}>
              <button
                type="button"
                role="option"
                aria-selected={itemIndex === index}
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm ${itemIndex === index ? "bg-bg-secondary" : ""}`}
                onMouseEnter={() => setIndex(itemIndex)}
                onClick={() => {
                  setOpen(false);
                  onCommit(item);
                }}
              >
                <span>
                  {item.shortCode} — {item.displayName}
                </span>
                <span>
                  {item.registrationClassification === "temporary" ? "Temporary" : "Registered"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {inline ? (
        <div className="space-y-2 rounded-lg border border-border p-3" aria-label="Party not found">
          <p className="text-sm font-medium">Party not found</p>
          <p className="text-sm">Short code: {query.trim()}</p>
          <Label htmlFor={`${labelId}-name`}>Name</Label>
          <Input
            id={`${labelId}-name`}
            value={name}
            disabled={busy}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void saveInline();
              }
            }}
          />
          <div className="flex gap-2">
            <Button type="button" disabled={busy} onClick={() => void saveInline()}>
              Save
            </Button>
            <span className="self-center text-sm text-muted-foreground">Temporary / Esc</span>
          </div>
        </div>
      ) : null}
      {message ? <p className="text-sm text-state-error">{message}</p> : null}
    </div>
  );
}
