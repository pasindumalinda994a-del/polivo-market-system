import { useEffect, useMemo, useRef, useState, type Ref } from "react";
import type {
  FarmerSaleLineRowDto,
  SaleDraftLineInput,
  SaleDraftLineRecordDto,
  SaleDraftRecordDto,
  UpdateSaleDraftRequest,
} from "@polivo/contracts";
import { weightHundredthsToMajorDecimalString } from "@polivo/domain";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  DialogDescription,
  DialogTitle,
  Input,
  Label,
  LoadingState,
} from "@polivo/ui";

import { formatMoneyMinor, formatWeightHundredths, newClientId } from "../billing/billing-format";
import { ReferenceCombobox, type ReferenceOption } from "../billing/ReferenceCombobox";
import { PartyIdentitySelector } from "./PartyIdentitySelector";
import {
  buildBuyerBillLine,
  filterPackagesByActiveRules,
  isAllowedDecimalInput,
  isAllowedWholeNumberInput,
  missingPackagingRuleMessage,
  shouldBlockNumericKeyDown,
  toSaleDraftLines,
} from "./buyer-bill-draft";
import { formatDashboardMoney } from "./format";

export const MISSING_EDIT_DRAFT_CAPABILITY_MESSAGE = "Missing bills.edit_draft capability.";

export const POSTED_SOURCE_LOCK_MESSAGE =
  "This line is on a posted buyer bill and is not changed here. Deselect it from preparation, or correct it from History (F8).";

const DRAFT_CONFLICT_MESSAGE =
  "This draft changed or the line is already on a farmer bill. Nothing else was written.";

const MISSING_PARTY_CAPABILITY_MESSAGE =
  "Party registration capability is required to select a buyer.";

/** Column the operator clicked. Number fields save on Enter; buyer and vegetable keep their own keys. */
export type DraftLineFocusTarget = "buyer" | "vegetable" | "gross" | "price" | "quantity";

type SelectedBuyer = {
  id: string;
  shortCode: string;
  displayName: string;
};

function buyerIdentityClient() {
  const bridge = window.polivoBuyers;
  if (!bridge?.suggest || !bridge.resolve || !bridge.create || !bridge.createTemporary) {
    return null;
  }
  return bridge;
}

async function loadDraftBuyer(traderId: string, fallbackName: string): Promise<SelectedBuyer> {
  if (window.polivoBuyers?.get) {
    const result = await window.polivoBuyers.get(traderId);
    if (result.ok) {
      return {
        id: result.data.id,
        shortCode: result.data.shortCode,
        displayName: result.data.displayName,
      };
    }
  }
  return { id: traderId, shortCode: fallbackName, displayName: fallbackName };
}

type PackageRule = {
  packageTypeId: string;
  deductionWeightHundredths: number;
  rentPerPackageMinor: number;
  isActive: boolean;
};

export type FarmerDraftLineEditProps = {
  source: FarmerSaleLineRowDto;
  farmerShortCode: string;
  farmerDisplayName: string;
  canEditDraft: boolean;
  canManageParties: boolean;
  focusTarget: DraftLineFocusTarget;
  hostAvailable: boolean;
  onUnsavedChange: (unsaved: boolean) => void;
  onRequestClose: () => void;
  onSaved: () => void;
};

/** Map a stored draft line back onto the update payload without rebuilding its weights. */
export function saleDraftLineRecordToInput(line: SaleDraftLineRecordDto): SaleDraftLineInput {
  return {
    lineId: line.lineId,
    farmerId: line.farmerId,
    vegetableId: line.vegetableId,
    packageTypeId: line.packageTypeId,
    unitPricePerKgMinor: line.unitPricePerKgMinor,
    packageQuantity: line.packageQuantity,
    rentPerPackageMinor: line.rentPerPackageMinor ?? 0,
    manRentMinor: line.manRentMinor ?? 0,
    weights: {
      rows: line.weights.map((row) => ({
        rowKey: row.rowKey,
        ...(row.packageTypeId ? { packageTypeId: row.packageTypeId } : {}),
        grossWeightHundredths: row.grossWeightHundredths,
      })),
      packagingWeightHundredths: line.packagingWeightHundredths,
    },
    notes: line.notes,
  };
}

/** Replace one line and send every other draft line back unchanged. */
export function buildDraftLineUpdate(input: {
  draft: SaleDraftRecordDto;
  edited: SaleDraftLineInput;
  traderId: string;
}): UpdateSaleDraftRequest {
  return {
    expectedRevision: input.draft.revision,
    traderId: input.traderId,
    businessDate: input.draft.businessDate,
    lines: input.draft.lines.map((line) =>
      line.lineId === input.edited.lineId ? input.edited : saleDraftLineRecordToInput(line),
    ),
  };
}

function useCloseOnEscape(onRequestClose: () => void): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.ctrlKey || event.altKey || event.metaKey) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onRequestClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onRequestClose]);
}

async function loadActiveCatalog(
  list: (input: {
    active?: "active" | "inactive" | "all";
    limit?: number;
    cursor?: string;
  }) => Promise<
    | {
        ok: true;
        data: {
          items: Array<{ id: string; shortCode: string; displayName: string; isActive: boolean }>;
          nextCursor: string | null;
        };
      }
    | { ok: false; message: string }
  >,
): Promise<ReferenceOption[]> {
  const collected: ReferenceOption[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  for (let page = 0; page < 20; page += 1) {
    const result = await list({
      active: "active",
      limit: 100,
      ...(cursor ? { cursor } : {}),
    });
    if (!result.ok) {
      throw new Error(result.message);
    }
    for (const item of result.data.items) {
      if (seen.has(item.id)) {
        continue;
      }
      seen.add(item.id);
      collected.push({
        id: item.id,
        shortCode: item.shortCode,
        displayName: item.displayName,
        active: item.isActive,
      });
    }
    if (!result.data.nextCursor || result.data.nextCursor === cursor) {
      break;
    }
    cursor = result.data.nextCursor;
  }
  return collected;
}

export function FarmerDraftLineEdit({
  source,
  farmerShortCode,
  farmerDisplayName,
  canEditDraft,
  canManageParties,
  focusTarget,
  hostAvailable,
  onUnsavedChange,
  onRequestClose,
  onSaved,
}: FarmerDraftLineEditProps) {
  useCloseOnEscape(onRequestClose);

  if (source.sourceStatus !== "draft") {
    return <PostedSourceLock source={source} onUnsavedChange={onUnsavedChange} />;
  }

  return (
    <DraftSourceEditor
      source={source}
      farmerShortCode={farmerShortCode}
      farmerDisplayName={farmerDisplayName}
      canEditDraft={canEditDraft}
      canManageParties={canManageParties}
      focusTarget={focusTarget}
      hostAvailable={hostAvailable}
      onUnsavedChange={onUnsavedChange}
      onSaved={onSaved}
    />
  );
}

function PostedSourceLock({
  source,
  onUnsavedChange,
}: {
  source: FarmerSaleLineRowDto;
  onUnsavedChange: (unsaved: boolean) => void;
}) {
  useEffect(() => {
    onUnsavedChange(false);
  }, [onUnsavedChange]);

  const billLabel = source.traderBillNumber ?? "Posted buyer bill";

  return (
    <div className="space-y-3" aria-label="Edit farmer source line">
      <header className="pr-10">
        <DialogTitle className="type-section">Edit line</DialogTitle>
        <DialogDescription>{billLabel}</DialogDescription>
      </header>
      <Alert>
        <AlertTitle>Posted buyer bill</AlertTitle>
        <AlertDescription>{POSTED_SOURCE_LOCK_MESSAGE}</AlertDescription>
      </Alert>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-border bg-bg-surface p-3 text-sm">
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
            Buyer
          </dt>
          <dd>{source.traderDisplayName}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
            Vegetable
          </dt>
          <dd>
            {source.vegetableCode} · {source.vegetableDisplayName}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
            Net kg
          </dt>
          <dd className="tabular-nums">{formatWeightHundredths(source.netWeightHundredths)}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
            Price
          </dt>
          <dd className="tabular-nums">{formatDashboardMoney(source.unitPricePerKgMinor)}</dd>
        </div>
      </dl>
    </div>
  );
}

function BuyerField({
  buyer,
  picking,
  canManageParties,
  disabled,
  inputRef,
  onPick,
  onCommit,
}: {
  buyer: SelectedBuyer | null;
  picking: boolean;
  canManageParties: boolean;
  disabled: boolean;
  inputRef?: Ref<HTMLInputElement>;
  onPick: () => void;
  onCommit: (party: { id: string; shortCode: string; displayName: string }) => void;
}) {
  if (buyer && !picking) {
    const showName =
      buyer.displayName.trim().toLowerCase() !== buyer.shortCode.trim().toLowerCase();
    return (
      <div className="space-y-1">
        <Label>Buyer short code</Label>
        <div className="flex h-8 min-w-0 items-center justify-between gap-2 rounded-sm border border-input bg-bg-surface pl-2 pr-1 text-sm">
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 rounded-sm bg-bg-selected px-1.5 py-0.5 font-mono text-xs font-semibold text-text-primary">
              {buyer.shortCode}
            </span>
            {showName ? (
              <span className="truncate font-medium text-text-primary">{buyer.displayName}</span>
            ) : null}
          </div>
          {canManageParties ? (
            <button
              type="button"
              className="inline-flex h-6 shrink-0 items-center rounded-sm px-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-state-neutral-bg hover:text-text-primary disabled:pointer-events-none disabled:opacity-40"
              disabled={disabled}
              onClick={onPick}
            >
              Change
            </button>
          ) : null}
        </div>
        {canManageParties ? null : (
          <p className="text-sm text-muted-foreground">{MISSING_PARTY_CAPABILITY_MESSAGE}</p>
        )}
      </div>
    );
  }

  if (!canManageParties) {
    return <p className="text-sm text-muted-foreground">{MISSING_PARTY_CAPABILITY_MESSAGE}</p>;
  }

  return (
    <div className="w-[18.5rem] max-w-full">
      <PartyIdentitySelector
        compact
        kind="buyer"
        client={buyerIdentityClient()}
        disabled={disabled}
        inputRef={inputRef}
        registrationMode="inline"
        onCommit={onCommit}
      />
    </div>
  );
}

function DraftSourceEditor({
  source,
  farmerShortCode,
  farmerDisplayName,
  canEditDraft,
  canManageParties,
  focusTarget,
  hostAvailable,
  onUnsavedChange,
  onSaved,
}: Omit<FarmerDraftLineEditProps, "onRequestClose">) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<SaleDraftRecordDto | null>(null);
  const [line, setLine] = useState<SaleDraftLineRecordDto | null>(null);
  const [vegetables, setVegetables] = useState<ReferenceOption[]>([]);
  const [packages, setPackages] = useState<ReferenceOption[]>([]);
  const [vegetable, setVegetable] = useState<ReferenceOption | null>(null);
  const [packageType, setPackageType] = useState<ReferenceOption | null>(null);
  const [rules, setRules] = useState<PackageRule[]>([]);
  const [rulesVegetableId, setRulesVegetableId] = useState<string | null>(null);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [grossText, setGrossText] = useState("");
  const [priceText, setPriceText] = useState("");
  const [qtyText, setQtyText] = useState("");
  const [manRentText, setManRentText] = useState("");
  const [buyer, setBuyer] = useState<SelectedBuyer | null>(null);
  const [pickingBuyer, setPickingBuyer] = useState(false);
  const [initialGross, setInitialGross] = useState("");
  const [initialPrice, setInitialPrice] = useState("");
  const [initialQty, setInitialQty] = useState("");
  const [initialManRent, setInitialManRent] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!window.polivoSalesBilling?.getDraft) {
        setError("Buyer draft bridge is unavailable.");
        setLoading(false);
        return;
      }
      if (!window.polivoVegetables?.list || !window.polivoPackageTypes?.list) {
        setError("Vegetable and package catalogs are unavailable.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const [draftResult, vegetableOptions, packageOptions] = await Promise.all([
          window.polivoSalesBilling.getDraft(source.saleId),
          loadActiveCatalog((input) => window.polivoVegetables!.list(input)),
          loadActiveCatalog((input) => window.polivoPackageTypes!.list(input)),
        ]);
        if (cancelled) {
          return;
        }
        if (!draftResult.ok) {
          setError(draftResult.message);
          setLoading(false);
          return;
        }
        const loaded = draftResult.data as SaleDraftRecordDto;
        const match = loaded.lines.find((item) => item.lineId === source.saleLineId) ?? null;
        if (!match) {
          setError("That line is no longer on the buyer draft.");
          setLoading(false);
          return;
        }
        const nextVegetables = [...vegetableOptions];
        if (
          !nextVegetables.some((item) => item.id === match.vegetableId) &&
          window.polivoVegetables?.get
        ) {
          const fetched = await window.polivoVegetables.get(match.vegetableId);
          if (cancelled) {
            return;
          }
          if (fetched.ok) {
            nextVegetables.push({
              id: fetched.data.id,
              shortCode: fetched.data.shortCode,
              displayName: fetched.data.displayName,
              active: fetched.data.isActive,
            });
          }
        }
        let nextPackages = packageOptions;
        if (!nextPackages.some((item) => item.id === match.packageTypeId)) {
          const allPackages = await loadActiveCatalog((input) =>
            window.polivoPackageTypes!.list({ ...input, active: "all" }),
          );
          if (cancelled) {
            return;
          }
          const found = allPackages.find((item) => item.id === match.packageTypeId);
          if (found) {
            nextPackages = [...nextPackages, found];
          }
        }
        const veg = nextVegetables.find((item) => item.id === match.vegetableId) ?? null;
        const pkg = nextPackages.find((item) => item.id === match.packageTypeId) ?? null;
        if (!veg || !pkg) {
          setError("Vegetable or package for this line is no longer available.");
          setLoading(false);
          return;
        }
        const gross = weightHundredthsToMajorDecimalString(
          match.weights.reduce((sum, row) => sum + row.grossWeightHundredths, 0),
        );
        const price = formatMoneyMinor(match.unitPricePerKgMinor);
        const qty = String(match.packageQuantity);
        const manRent = match.manRentMinor > 0 ? formatMoneyMinor(match.manRentMinor) : "";
        const loadedBuyer = await loadDraftBuyer(loaded.traderId, source.traderDisplayName);
        if (cancelled) {
          return;
        }
        setDraft(loaded);
        setLine(match);
        setBuyer(loadedBuyer);
        setPickingBuyer(focusTarget === "buyer" && canManageParties);
        setVegetables(nextVegetables);
        setPackages(nextPackages);
        setVegetable(veg);
        setPackageType(pkg);
        setGrossText(gross);
        setPriceText(price);
        setQtyText(qty);
        setManRentText(manRent);
        setInitialGross(gross);
        setInitialPrice(price);
        setInitialQty(qty);
        setInitialManRent(manRent);
        setLoading(false);
      } catch (loadError) {
        if (cancelled) {
          return;
        }
        setError(
          loadError instanceof Error ? loadError.message : "Could not load this draft line.",
        );
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [canManageParties, focusTarget, source.saleId, source.saleLineId, source.traderDisplayName]);

  const buyerInputRef = useRef<HTMLInputElement>(null);
  const vegetableInputRef = useRef<HTMLInputElement>(null);
  const grossRef = useRef<HTMLInputElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  const quantityRef = useRef<HTMLInputElement>(null);
  const focusedOnce = useRef(false);

  useEffect(() => {
    if (loading || focusedOnce.current) {
      return;
    }
    const target = focusTarget === "buyer" && !canManageParties ? "gross" : focusTarget;
    if (target === "buyer" && !pickingBuyer) {
      return;
    }
    const node =
      target === "buyer"
        ? buyerInputRef.current
        : target === "vegetable"
          ? vegetableInputRef.current
          : target === "price"
            ? priceRef.current
            : target === "quantity"
              ? quantityRef.current
              : grossRef.current;
    if (!node) {
      return;
    }
    focusedOnce.current = true;
    node.focus();
    node.select();
  }, [canManageParties, focusTarget, loading, pickingBuyer]);

  useEffect(() => {
    if (!vegetable || !window.polivoPackageRules) {
      return;
    }
    const vegetableId = vegetable.id;
    let cancelled = false;
    void window.polivoPackageRules.list(vegetableId).then((result) => {
      if (cancelled) {
        return;
      }
      if (!result.ok) {
        setRules([]);
        setRulesVegetableId(null);
        setRulesError(result.message);
        return;
      }
      setRules(
        result.data.items.map((item) => ({
          packageTypeId: item.packageTypeId,
          deductionWeightHundredths: item.deductionWeightHundredths,
          rentPerPackageMinor: item.rentPerPackageMinor,
          isActive: item.isActive,
        })),
      );
      setRulesVegetableId(vegetableId);
      setRulesError(null);
    });
    return () => {
      cancelled = true;
    };
  }, [vegetable]);

  const rulesReady = vegetable !== null && rulesVegetableId === vegetable.id;
  const activeRule =
    packageType && rulesReady
      ? (rules.find((rule) => rule.isActive && rule.packageTypeId === packageType.id) ?? null)
      : null;
  const packageOptions = useMemo(() => {
    const eligible = rulesReady ? filterPackagesByActiveRules(packages, rules) : packages;
    if (packageType && !eligible.some((item) => item.id === packageType.id)) {
      return [packageType, ...eligible];
    }
    return eligible;
  }, [packageType, packages, rules, rulesReady]);

  const formReady =
    !loading &&
    draft !== null &&
    line !== null &&
    buyer !== null &&
    vegetable !== null &&
    packageType !== null;
  const dirty =
    draft !== null &&
    line !== null &&
    buyer !== null &&
    vegetable !== null &&
    packageType !== null &&
    (grossText !== initialGross ||
      priceText !== initialPrice ||
      qtyText !== initialQty ||
      manRentText !== initialManRent ||
      buyer.id !== draft.traderId ||
      vegetable.id !== line.vegetableId ||
      packageType.id !== line.packageTypeId);

  useEffect(() => {
    onUnsavedChange(dirty);
  }, [dirty, onUnsavedChange]);

  async function saveLine(): Promise<void> {
    if (!canEditDraft) {
      setError(MISSING_EDIT_DRAFT_CAPABILITY_MESSAGE);
      return;
    }
    if (!hostAvailable) {
      setError("Stall service unreachable. Durable save is disabled.");
      return;
    }
    if (!draft || !line || !buyer || !vegetable || !packageType) {
      setError("This line is still loading.");
      return;
    }
    if (!rulesReady) {
      setError(rulesError ?? "Packaging rules are still loading.");
      return;
    }
    if (!activeRule) {
      setError(
        rulesError ??
          missingPackagingRuleMessage({
            vegetableShortCode: vegetable.shortCode,
            packageTypeShortCode: packageType.shortCode,
          }),
      );
      return;
    }
    const built = buildBuyerBillLine({
      lineId: line.lineId,
      farmerId: line.farmerId,
      farmerShortCode,
      farmerDisplayName,
      vegetableId: vegetable.id,
      vegetableShortCode: vegetable.shortCode,
      vegetableDisplayName: vegetable.displayName,
      packageTypeId: packageType.id,
      packageTypeShortCode: packageType.shortCode,
      packageTypeDisplayName: packageType.displayName,
      quantityText: qtyText,
      grossWeightText: grossText,
      unitPriceText: priceText,
      manRentText,
      deductionPerPackageHundredths: activeRule.deductionWeightHundredths,
      configuredRentPerPackageMinor: activeRule.rentPerPackageMinor,
    });
    if (!built.ok) {
      setError(built.message);
      return;
    }
    const [edited] = toSaleDraftLines([built.line]);
    if (!edited || !window.polivoSalesBilling?.updateDraft) {
      setError("Buyer draft bridge is unavailable.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await window.polivoSalesBilling.updateDraft(
      draft.id,
      buildDraftLineUpdate({ draft, edited, traderId: buyer.id }),
      newClientId("update"),
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.conflict ? result.message || DRAFT_CONFLICT_MESSAGE : result.message);
      return;
    }
    onSaved();
  }

  const draftLabel = source.draftReference ?? draft?.draftReference ?? "Draft";

  return (
    <div className="space-y-3" aria-label="Edit farmer source line">
      <header className="pr-10">
        <DialogTitle className="type-section">Edit line</DialogTitle>
        <DialogDescription>
          {draftLabel} · {farmerShortCode} {farmerDisplayName}
        </DialogDescription>
      </header>
      {!canEditDraft ? (
        <Alert variant="destructive">
          <AlertTitle>Not authorized</AlertTitle>
          <AlertDescription>{MISSING_EDIT_DRAFT_CAPABILITY_MESSAGE}</AlertDescription>
        </Alert>
      ) : null}
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Draft line</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {loading ? (
        <LoadingState label="Loading draft line…" />
      ) : (
        <div className="space-y-3 rounded-lg border border-border bg-bg-surface p-3">
          <BuyerField
            buyer={buyer}
            picking={pickingBuyer}
            canManageParties={canManageParties}
            disabled={busy || !canEditDraft}
            inputRef={buyerInputRef}
            onPick={() => setPickingBuyer(true)}
            onCommit={(party) => {
              setBuyer({
                id: party.id,
                shortCode: party.shortCode,
                displayName: party.displayName,
              });
              setPickingBuyer(false);
              setError(null);
            }}
          />
          <div className="grid grid-cols-2 gap-3">
            <ReferenceCombobox
              label="Vegetable"
              value={vegetable}
              options={vegetables}
              optionsLoading={loading}
              disabled={busy || !canEditDraft}
              inputRef={vegetableInputRef}
              onChange={setVegetable}
            />
            <ReferenceCombobox
              label="Package"
              value={packageType}
              options={packageOptions}
              optionsLoading={!rulesReady}
              optionsError={rulesError}
              disabled={busy || !canEditDraft || !vegetable}
              onChange={setPackageType}
            />
          </div>
          <div className="grid grid-cols-4 gap-3">
            <div className="space-y-1">
              <Label htmlFor="farmer-draft-gross">Gross kg</Label>
              <Input
                id="farmer-draft-gross"
                ref={grossRef}
                inputMode="decimal"
                autoComplete="off"
                className="text-right tabular-nums"
                value={grossText}
                disabled={busy || !canEditDraft}
                onChange={(event) => {
                  if (!isAllowedDecimalInput(event.target.value)) {
                    return;
                  }
                  setGrossText(event.target.value);
                  setError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.repeat) {
                    event.preventDefault();
                    void saveLine();
                    return;
                  }
                  if (shouldBlockNumericKeyDown(event, grossText, "decimal")) {
                    event.preventDefault();
                  }
                }}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="farmer-draft-price">Price / kg</Label>
              <Input
                id="farmer-draft-price"
                ref={priceRef}
                inputMode="decimal"
                autoComplete="off"
                className="text-right tabular-nums"
                value={priceText}
                disabled={busy || !canEditDraft}
                onChange={(event) => {
                  if (!isAllowedDecimalInput(event.target.value)) {
                    return;
                  }
                  setPriceText(event.target.value);
                  setError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.repeat) {
                    event.preventDefault();
                    void saveLine();
                    return;
                  }
                  if (shouldBlockNumericKeyDown(event, priceText, "decimal")) {
                    event.preventDefault();
                  }
                }}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="farmer-draft-qty">Package qty</Label>
              <Input
                id="farmer-draft-qty"
                ref={quantityRef}
                inputMode="numeric"
                autoComplete="off"
                className="text-right tabular-nums"
                value={qtyText}
                disabled={busy || !canEditDraft}
                onChange={(event) => {
                  if (!isAllowedWholeNumberInput(event.target.value)) {
                    return;
                  }
                  setQtyText(event.target.value);
                  setError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.repeat) {
                    event.preventDefault();
                    void saveLine();
                    return;
                  }
                  if (shouldBlockNumericKeyDown(event, qtyText, "integer")) {
                    event.preventDefault();
                  }
                }}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="farmer-draft-man-rent">Man rent (-)</Label>
              <Input
                id="farmer-draft-man-rent"
                inputMode="decimal"
                autoComplete="off"
                className="text-right tabular-nums"
                value={manRentText}
                disabled={busy || !canEditDraft}
                onChange={(event) => {
                  if (!isAllowedDecimalInput(event.target.value)) {
                    return;
                  }
                  setManRentText(event.target.value);
                  setError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.repeat) {
                    event.preventDefault();
                    void saveLine();
                    return;
                  }
                  if (shouldBlockNumericKeyDown(event, manRentText, "decimal")) {
                    event.preventDefault();
                  }
                }}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button
              type="button"
              disabled={busy || loading || !canEditDraft || !formReady || !rulesReady}
              onClick={() => void saveLine()}
            >
              {busy ? "Saving…" : "Save line"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
