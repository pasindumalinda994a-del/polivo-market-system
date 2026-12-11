import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { Input, Label } from "@polivo/ui";

export type ReferenceOption = {
  id: string;
  shortCode: string;
  displayName: string;
  active?: boolean;
};

export type ReferenceSearchResult =
  | { ok: true; items: ReferenceOption[]; stale?: boolean }
  | { ok: false; code: string; message: string };

type ReferenceComboboxProps = {
  id?: string;
  label: string;
  value: ReferenceOption | null;
  onChange: (value: ReferenceOption | null) => void;
  /** Async search callback for remote-backed lists. Optional when `options` is supplied. */
  search?: (query: string) => Promise<ReferenceSearchResult>;
  /** Synchronous option list rendered immediately on focus without async flash. */
  options?: ReferenceOption[];
  /** Loading flag for synchronous `options` mode. */
  optionsLoading?: boolean;
  /** Error message for synchronous `options` mode. */
  optionsError?: string | null;
  /** Optional custom filter/ranker for synchronous `options` mode. */
  filterOptions?: (options: ReferenceOption[], query: string) => ReferenceOption[];
  /** Message shown when the input is empty and the catalog itself has no items. */
  emptyMessage?: string;
  disabled?: boolean;
  placeholder?: string;
  /** Keep showing an inactive selection that is no longer searchable. */
  allowInactiveSelection?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  /** Called before built-in keys; if defaultPrevented, built-in handling is skipped. */
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  /** Debounce delay in ms before calling async search (0 for instant). */
  debounceMs?: number;
  /** Suppress the "Selected: CODE — Name" helper line below the input. */
  hideSelectedHint?: boolean;
};

function formatOption(option: ReferenceOption): string {
  return `${option.shortCode} — ${option.displayName}`;
}

function defaultFilterOptions(options: ReferenceOption[], query: string): ReferenceOption[] {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return options;
  }
  return options.filter(
    (option) =>
      option.shortCode.toLowerCase().includes(needle) ||
      option.displayName.toLowerCase().includes(needle),
  );
}

export function ReferenceCombobox({
  id: idProp,
  label,
  value,
  onChange,
  search,
  options,
  optionsLoading = false,
  optionsError = null,
  filterOptions,
  emptyMessage = "No options available",
  disabled = false,
  placeholder = "Short code or name",
  allowInactiveSelection = true,
  inputRef: externalInputRef,
  onKeyDown: onKeyDownProp,
  debounceMs = 300,
  hideSelectedHint = false,
}: ReferenceComboboxProps) {
  const reactId = useId();
  const fieldId = idProp ?? reactId;
  const listboxId = `${fieldId}-listbox`;
  const internalRef = useRef<HTMLInputElement | null>(null);
  const inputRef = externalInputRef ?? internalRef;
  const requestIdRef = useRef(0);
  const blurTimerRef = useRef<number | null>(null);
  const optionRefs = useRef<Array<HTMLLIElement | null>>([]);

  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [hasResolved, setHasResolved] = useState(false);
  const [asyncItems, setAsyncItems] = useState<ReferenceOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [highlight, setHighlight] = useState(0);

  const isSyncMode = options !== undefined;
  const displayValue = editing ? query : value ? formatOption(value) : "";
  const trimmedQuery = query.trim();
  const effectiveQuery = debounceMs <= 0 || trimmedQuery === "" ? trimmedQuery : debouncedQuery;
  const activeFilterText = value && !editing ? "" : isSyncMode ? trimmedQuery : effectiveQuery;

  const syncItems = useMemo(() => {
    if (!options) {
      return [];
    }
    return filterOptions
      ? filterOptions(options, activeFilterText)
      : defaultFilterOptions(options, activeFilterText);
  }, [options, filterOptions, activeFilterText]);

  const items = isSyncMode ? syncItems : asyncItems;
  const safeHighlight = items.length === 0 ? 0 : Math.min(highlight, items.length - 1);
  const isLoading = isSyncMode ? optionsLoading : !hasResolved || searching;
  const isUnavailable = isSyncMode ? Boolean(optionsError) : unavailable;
  const activeError = isSyncMode ? optionsError : error;

  function clearBlurTimer() {
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      clearBlurTimer();
    };
  }, []);

  useEffect(() => {
    if (isSyncMode || debounceMs <= 0 || trimmedQuery === "") {
      return;
    }
    const handle = window.setTimeout(() => setDebouncedQuery(trimmedQuery), debounceMs);
    return () => window.clearTimeout(handle);
  }, [isSyncMode, trimmedQuery, debounceMs]);

  useEffect(() => {
    if (isSyncMode || !search || !open || disabled) {
      return;
    }
    const searchText = value && !editing ? "" : effectiveQuery;
    const requestId = ++requestIdRef.current;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled && requestId === requestIdRef.current) {
        setSearching(true);
        setError(null);
        setUnavailable(false);
      }
    });
    void (async () => {
      const result = await search(searchText);
      if (cancelled || requestId !== requestIdRef.current) {
        return;
      }
      if (!result || typeof result !== "object" || !("ok" in result)) {
        setSearching(false);
        setHasResolved(true);
        setUnavailable(true);
        setAsyncItems([]);
        setError("Search failed.");
        return;
      }
      if (!result.ok) {
        setSearching(false);
        setHasResolved(true);
        setUnavailable(true);
        setAsyncItems([]);
        setError(result.message);
        return;
      }
      if (result.stale) {
        return;
      }
      setSearching(false);
      setHasResolved(true);
      setAsyncItems(result.items);
      setHighlight(0);
      setUnavailable(false);
      setError(null);
    })();
    return () => {
      cancelled = true;
    };
  }, [isSyncMode, effectiveQuery, open, disabled, search, value, editing]);

  useEffect(() => {
    if (!open || items.length === 0) {
      return;
    }
    optionRefs.current[safeHighlight]?.scrollIntoView?.({ block: "nearest" });
  }, [open, safeHighlight, items.length]);

  function selectOption(option: ReferenceOption) {
    clearBlurTimer();
    onChange(option);
    setQuery("");
    setEditing(false);
    setHighlight(0);
    setOpen(false);
  }

  function clearSelection() {
    clearBlurTimer();
    onChange(null);
    setQuery("");
    setEditing(true);
    setHighlight(0);
    setOpen(true);
    queueMicrotask(() => inputRef.current?.focus());
  }

  const showInactiveWarning = allowInactiveSelection && value && value.active === false;

  return (
    <div className="relative space-y-1">
      <Label htmlFor={fieldId}>{label}</Label>
      <div className="flex gap-2">
        <Input
          id={fieldId}
          ref={inputRef}
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && items[safeHighlight] ? `${listboxId}-${safeHighlight}` : undefined
          }
          disabled={disabled}
          placeholder={placeholder}
          value={displayValue}
          autoComplete="off"
          onChange={(event) => {
            setEditing(true);
            setQuery(event.target.value);
            setHighlight(0);
            setOpen(true);
            if (value) {
              onChange(null);
            }
          }}
          onFocus={() => {
            clearBlurTimer();
            if (!disabled) {
              setOpen(true);
              setHighlight(0);
              if (!editing) {
                setQuery("");
                if (value) {
                  setEditing(true);
                }
              }
            }
          }}
          onBlur={() => {
            // Allow option mousedown to win before closing.
            clearBlurTimer();
            blurTimerRef.current = window.setTimeout(() => {
              blurTimerRef.current = null;
              setOpen(false);
              setEditing(false);
              setQuery("");
            }, 120);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) {
              return;
            }
            onKeyDownProp?.(event);
            if (event.defaultPrevented) {
              return;
            }
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setHighlight((current) => Math.min(current + 1, Math.max(0, items.length - 1)));
              return;
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              setHighlight((current) => Math.max(0, current - 1));
              return;
            }
            if (event.key === "Enter" && open && items[safeHighlight]) {
              event.preventDefault();
              selectOption(items[safeHighlight]!);
              return;
            }
            if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
            }
          }}
        />
        {value ? (
          <button
            type="button"
            className="rounded-md border border-border px-2 text-sm"
            disabled={disabled}
            onClick={clearSelection}
          >
            Clear
          </button>
        ) : null}
      </div>
      {value && (!hideSelectedHint || showInactiveWarning) ? (
        <p className="text-xs text-muted-foreground">
          {!hideSelectedHint ? `Selected: ${value.shortCode} — ${value.displayName}` : ""}
          {showInactiveWarning
            ? `${!hideSelectedHint ? " " : ""}(inactive — finalization may be blocked)`
            : ""}
        </p>
      ) : null}
      {open && !disabled ? (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-md border border-border bg-bg-surface py-1 shadow-lg"
        >
          {isLoading && items.length === 0 ? (
            <li className="px-3 py-1.5 text-sm text-muted-foreground">
              {activeFilterText.length > 0 ? "Searching…" : "Loading…"}
            </li>
          ) : isUnavailable ? (
            <li className="px-3 py-1.5 text-sm text-destructive">
              {activeError ??
                "Service unavailable. Results are not empty — try again when the host is reachable."}
            </li>
          ) : items.length === 0 ? (
            <li className="px-3 py-1.5 text-sm text-muted-foreground">
              {activeFilterText.length > 0 ? "No matches" : emptyMessage}
            </li>
          ) : (
            items.map((item, index) => {
              const isActive = index === safeHighlight;
              return (
                <li
                  key={item.id}
                  ref={(node) => {
                    optionRefs.current[index] = node;
                  }}
                  id={`${listboxId}-${index}`}
                  role="option"
                  aria-selected={isActive}
                  className={`flex cursor-pointer items-center gap-2.5 px-2.5 py-1.5 text-sm transition-colors ${
                    isActive
                      ? "bg-bg-selected font-medium text-text-primary"
                      : "text-text-primary hover:bg-bg-secondary"
                  }`}
                  onMouseEnter={() => setHighlight(index)}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    selectOption(item);
                  }}
                >
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-xs font-semibold ${
                      isActive
                        ? "bg-bg-surface text-text-primary"
                        : "bg-bg-secondary text-text-primary"
                    }`}
                  >
                    {item.shortCode}
                  </span>
                  <span className="truncate text-text-secondary">{item.displayName}</span>
                  {item.active === false ? (
                    <span className="ml-auto shrink-0 text-xs text-destructive">(inactive)</span>
                  ) : null}
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </div>
  );
}
