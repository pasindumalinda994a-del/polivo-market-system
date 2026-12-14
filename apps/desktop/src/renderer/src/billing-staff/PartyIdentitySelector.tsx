import { useEffect, useId, useRef, useState, type KeyboardEvent, type Ref } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from "@polivo/ui";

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

export type PartyIdentityRegistrationMode = "inline" | "popup";

type PartyIdentitySelectorProps = {
  kind: "buyer" | "farmer";
  client: IdentityClient | null;
  disabled: boolean;
  onCommit: (party: PartyRecord) => void;
  /** F10 buyer uses popup + Esc cancel; other surfaces keep Phase 43C inline/temporary. */
  registrationMode?: PartyIdentityRegistrationMode;
  /** Called when popup registration is dismissed without saving. */
  onCancelRegistration?: () => void;
  /** Parent can focus the short-code input (e.g. after buyer commit → farmer). */
  inputRef?: Ref<HTMLInputElement>;
  /**
   * Seed the short-code field on mount (remount via `key` to re-apply).
   * Used after F10 accept / draft continue so previous farmer code is editable and selectable.
   */
  initialQuery?: string;
  /** Optional keydown hook for parent shortcuts (e.g. empty-query ArrowLeft/ArrowRight draft carousel). Return true to consume. */
  onInputKeyDown?: (event: KeyboardEvent<HTMLInputElement>, query: string) => boolean | void;
  /** Optional notification when the operator edits the short-code input. */
  onQueryChange?: (query: string) => void;
  /** Buyer Bill popup: no bordered card, 36 px fast-entry input. Other surfaces keep the default. */
  compact?: boolean;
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
  registrationMode = "inline",
  onCancelRegistration,
  inputRef,
  initialQuery = "",
  onInputKeyDown,
  onQueryChange,
  compact = false,
}: PartyIdentitySelectorProps) {
  const labelId = useId();
  const listId = useId();
  const ownerId = useId();
  const layers = usePartyLayers();
  const [query, setQuery] = useState(initialQuery);
  const [items, setItems] = useState<PartyRecord[]>([]);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [inline, setInline] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const requestId = useRef(0);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const openRef = useRef(false);
  const queryRef = useRef("");
  const nameRef = useRef("");
  const registrationModeRef = useRef(registrationMode);
  const onCancelRegistrationRef = useRef(onCancelRegistration);
  const prepareTemporaryRef = useRef<(code: string, displayName: string) => Promise<void>>(
    async () => undefined,
  );
  const cancelRegistrationRef = useRef<() => void>(() => undefined);
  const skipCancelOnCloseRef = useRef(false);
  const clientRef = useRef(client);

  function dismissRegistration() {
    setInline(false);
    setName("");
    setMessage(null);
  }

  function cancelRegistration() {
    dismissRegistration();
    onCancelRegistrationRef.current?.();
  }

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

  useEffect(() => {
    openRef.current = open;
    queryRef.current = query;
    nameRef.current = name;
    registrationModeRef.current = registrationMode;
    onCancelRegistrationRef.current = onCancelRegistration;
    prepareTemporaryRef.current = prepareTemporary;
    cancelRegistrationRef.current = cancelRegistration;
    clientRef.current = client;
  });

  useEffect(() => {
    if (!inline && !open) {
      return;
    }
    layers.setLayer(inline ? "inline" : "suggestion", ownerId);
    layers.registerEscape((layer: PartyExtraLayer) => {
      if (layer === "suggestion") {
        setOpen(false);
        return;
      }
      if (registrationModeRef.current === "popup") {
        cancelRegistrationRef.current();
        return;
      }
      dismissRegistration();
      const code = queryRef.current.trim();
      if (code.length === 0 || clientRef.current === null) {
        return;
      }
      void prepareTemporaryRef.current(code, nameRef.current);
    }, ownerId);
    return () => {
      layers.registerEscape(null, ownerId);
      layers.setLayer(null, ownerId);
    };
    // client is read via clientRef so a fresh adapter identity cannot retrigger setLayer.
  }, [inline, open, layers, ownerId]);

  useEffect(() => {
    if (!inline || registrationMode !== "popup") {
      return;
    }
    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [inline, registrationMode]);

  useEffect(() => {
    const trimmed = query.trim();
    if (client === null || trimmed.length < 2 || inline) {
      // Reset suggestion list when the query is too short or registration is open.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear derived suggestion UI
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
    return () => {
      window.clearTimeout(timer);
      // Invalidate in-flight suggest so a late response cannot reopen the list.
      if (requestId.current === current) {
        requestId.current = current + 1;
      }
    };
  }, [query, client, inline]);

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
    const shortCode = query.trim();
    const displayName =
      trimmedName.length > 0 ? trimmedName : registrationMode === "popup" ? shortCode : "";
    if (displayName.length === 0) {
      setMessage("Enter the party name.");
      return;
    }
    setBusy(true);
    const result = await client.create({ shortCode, displayName }, crypto.randomUUID());
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    skipCancelOnCloseRef.current = true;
    dismissRegistration();
    onCommit(result.data);
  }

  async function saveAsTemporaryFromPopup() {
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      return;
    }
    const tempCode = trimmed.endsWith(".") ? trimmed : `${trimmed}.`;
    skipCancelOnCloseRef.current = true;
    dismissRegistration();
    await prepareTemporary(tempCode, name);
  }

  const trimmedCode = query.trim();
  const temporaryCandidateCode =
    trimmedCode.length > 0 ? (trimmedCode.endsWith(".") ? trimmedCode : `${trimmedCode}.`) : "";
  const canOfferTemporary =
    temporaryCandidateCode.length > 1 && isTemporaryCode(temporaryCandidateCode);
  const noun = kind === "buyer" ? "buyer" : "farmer";

  const registrationFields = (
    <>
      <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-state-neutral-bg/70 px-2.5 py-1.5">
        <span className="text-xs font-medium text-muted-foreground">Short code</span>
        <span className="font-mono text-sm font-semibold text-text-primary">{trimmedCode}</span>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${labelId}-name`}>Name</Label>
        <Input
          id={`${labelId}-name`}
          ref={nameInputRef}
          value={name}
          disabled={busy}
          placeholder={`Full name (optional — defaults to ${trimmedCode || "code"})`}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void saveInline();
            }
          }}
        />
      </div>
      {message ? <p className="text-sm text-state-error">{message}</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" disabled={busy} onClick={() => void saveInline()}>
            Save
          </Button>
          {registrationMode === "popup" && canOfferTemporary ? (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void saveAsTemporaryFromPopup()}
            >
              Use as Temporary ({temporaryCandidateCode})
            </Button>
          ) : null}
        </div>
        {registrationMode === "inline" ? (
          <span className="text-xs text-muted-foreground">Temporary / Esc</span>
        ) : (
          <span className="text-xs text-muted-foreground">Enter saves · Esc cancels</span>
        )}
      </div>
    </>
  );

  return (
    <div
      className={
        compact ? "relative space-y-1" : "relative space-y-2 rounded-lg border border-border p-3"
      }
    >
      <Label id={labelId} htmlFor={`${labelId}-input`}>
        {kind === "buyer" ? "Buyer" : "Farmer"} short code
      </Label>
      <Input
        id={`${labelId}-input`}
        ref={inputRef}
        value={query}
        disabled={disabled || busy}
        aria-autocomplete="list"
        aria-controls={open ? listId : undefined}
        placeholder="Short code"
        onChange={(event) => {
          const next = event.target.value;
          setQuery(next);
          setInline(false);
          onQueryChange?.(next);
        }}
        onKeyDown={(event) => {
          if (onInputKeyDown?.(event, query) === true) {
            return;
          }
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
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-auto rounded-md border border-border bg-bg-surface py-1 shadow-lg"
        >
          {items.length === 0 ? (
            <li className="px-3 py-1.5 text-sm text-muted-foreground">No matching identity</li>
          ) : null}
          {items.map((item, itemIndex) => {
            const showDisplayName =
              item.displayName.trim().toLowerCase() !== item.shortCode.trim().toLowerCase();
            return (
              <li key={item.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={itemIndex === index}
                  className={`flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-sm transition-colors ${
                    itemIndex === index ? "bg-bg-selected text-text-primary" : "text-text-primary"
                  }`}
                  onMouseEnter={() => setIndex(itemIndex)}
                  onClick={() => {
                    setOpen(false);
                    onCommit(item);
                  }}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 rounded-sm bg-state-neutral-bg px-1.5 py-0.5 font-mono text-xs font-semibold text-text-primary">
                      {item.shortCode}
                    </span>{" "}
                    {showDisplayName ? (
                      <span className="truncate">— {item.displayName}</span>
                    ) : null}
                  </span>
                  <span
                    className={`shrink-0 rounded-sm px-1.5 py-0.5 text-[11px] font-medium ${
                      item.registrationClassification === "temporary"
                        ? "bg-state-warning-bg text-state-warning"
                        : "bg-state-neutral-bg text-muted-foreground"
                    }`}
                  >
                    {item.registrationClassification === "temporary" ? "Temporary" : "Registered"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {inline && registrationMode === "inline" ? (
        <div className="space-y-2 rounded-lg border border-border p-3" aria-label="Party not found">
          <p className="text-sm font-medium">Party not found</p>
          {registrationFields}
        </div>
      ) : null}
      {registrationMode === "popup" ? (
        <Dialog
          open={inline}
          onOpenChange={(nextOpen) => {
            if (nextOpen) {
              return;
            }
            if (skipCancelOnCloseRef.current) {
              skipCancelOnCloseRef.current = false;
              dismissRegistration();
              return;
            }
            cancelRegistration();
          }}
        >
          <DialogContent
            className="max-w-md gap-3 p-5"
            aria-label="Party not found"
            onEscapeKeyDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              cancelRegistration();
            }}
          >
            <DialogHeader>
              <DialogTitle>Party not found</DialogTitle>
              <DialogDescription>
                Register this {noun} permanently, or use as a temporary walk-in code.
              </DialogDescription>
            </DialogHeader>
            {registrationFields}
          </DialogContent>
        </Dialog>
      ) : null}
      {message && !inline ? <p className="text-sm text-state-error">{message}</p> : null}
    </div>
  );
}
