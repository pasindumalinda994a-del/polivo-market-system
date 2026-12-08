import { useEffect, useId, useState } from "react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  EmptyState,
  Input,
  Label,
  LoadingState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  ScrollPanel,
  TableHead,
  TableHeader,
  TableRow,
} from "@polivo/ui";
import {
  DomainError,
  moneyMinorFromMajorDecimalString,
  weightHundredthsFromMajorDecimalString,
  weightHundredthsToMajorDecimalString,
} from "@polivo/domain";

import { formatMoneyMinor } from "../billing/billing-format";
import { formatDashboardMoney } from "./format";
import { POPUP_COLUMN, POPUP_COLUMNS, POPUP_VIEW } from "./popup-layout";
import {
  buildRuleDraftsFromRules,
  buildVegetableRuleDraftsFromRules,
  configuredPackageRuleCount,
  configuredPeers,
  configuredVegetableRuleCount,
  peersWithoutActiveRule,
} from "./vegetable-package-rule-ui";

type CatalogRecord = {
  id: string;
  shortCode: string;
  displayName: string;
  isActive: boolean;
  revision: number;
};

type Category = "vegetables" | "packaging";
type ActiveFilter = "active" | "inactive" | "all";
type EditorMode = "create" | "edit";

type PackageRuleRecord = {
  id: string;
  vegetableId: string;
  packageTypeId: string;
  deductionWeightHundredths: number;
  rentPerPackageMinor: number;
  isActive: boolean;
  revision: number;
};

type PreviewData = {
  netBillingWeightHundredths: number;
  vegetableValueMinor: number;
  totalPackagingRentMinor: number;
  buyerLineTotalMinor: number;
  nearestRupeeTotalMinor: number;
  roundingAuthoritative: false;
  postingEnabled: false;
  zeroNetWeight: boolean;
  commissionAvailability: "included" | "not_authorized" | "no_active_policy";
  commission: {
    appliedRatePerKgMinor: number;
    commissionMinor: number;
    farmerEntitlementMinor: number;
  } | null;
};

type BillingStaffCatalogPopupProps = {
  hostAvailable: boolean;
  signedIn: boolean;
  canManage: boolean;
  staffKey: string | null;
  /** Fired after a packaging rule is saved/removed so open buyer bills can refetch. */
  onRulesChanged?: () => void;
};

function newKey(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function parseMajor(value: string, kind: "weight" | "money"): number {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new DomainError("REQUIRED", kind === "weight" ? "Enter a weight." : "Enter an amount.");
  }
  return kind === "weight"
    ? weightHundredthsFromMajorDecimalString(trimmed)
    : moneyMinorFromMajorDecimalString(trimmed);
}

function mapRuleRecord(item: {
  id: string;
  vegetableId: string;
  packageTypeId: string;
  deductionWeightHundredths: number;
  rentPerPackageMinor: number;
  isActive: boolean;
  revision: number;
}): PackageRuleRecord {
  return {
    id: item.id,
    vegetableId: item.vegetableId,
    packageTypeId: item.packageTypeId,
    deductionWeightHundredths: item.deductionWeightHundredths,
    rentPerPackageMinor: item.rentPerPackageMinor,
    isActive: item.isActive,
    revision: item.revision,
  };
}

export function BillingStaffCatalogPopup({
  hostAvailable,
  signedIn,
  canManage,
  staffKey,
  onRulesChanged,
}: BillingStaffCatalogPopupProps) {
  const searchId = useId();
  const [category, setCategory] = useState<Category>("vegetables");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [status, setStatus] = useState<ActiveFilter>("active");
  const [items, setItems] = useState<CatalogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState<EditorMode | null>(null);
  const [selected, setSelected] = useState<CatalogRecord | null>(null);
  const [shortCode, setShortCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [packageTypes, setPackageTypes] = useState<CatalogRecord[]>([]);
  const [vegetables, setVegetables] = useState<CatalogRecord[]>([]);
  const [rules, setRules] = useState<PackageRuleRecord[]>([]);
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, { deduction: string; rent: string }>>(
    {},
  );
  /** Peer id in the rule matrix: packageTypeId on Vegetables, vegetableId on Packaging. */
  const [selectedRulePeerId, setSelectedRulePeerId] = useState<string | null>(null);
  /** Unsaved “Add package/vegetable” rows staged in the assign table. */
  const [stagedPeerIds, setStagedPeerIds] = useState<string[]>([]);
  const [grossText, setGrossText] = useState("25");
  const [quantityText, setQuantityText] = useState("1");
  const [priceText, setPriceText] = useState("100");
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [previewMessage, setPreviewMessage] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setSelected(null);
    setEditorMode(null);
    setShortCode("");
    setDisplayName("");
    setRules([]);
    setRuleDrafts({});
    setPreview(null);
    setPreviewMessage(null);
    setSelectedRulePeerId(null);
    setStagedPeerIds([]);
    setPackageTypes([]);
    setVegetables([]);
  }, [category, staffKey]);

  useEffect(() => {
    if (!hostAvailable || !signedIn || !canManage) {
      return;
    }
    const bridge = category === "vegetables" ? window.polivoVegetables : window.polivoPackageTypes;
    if (!bridge) {
      setError("Catalog bridge is missing.");
      return;
    }
    let cancelled = false;
    setLoading(true);
    void bridge
      .list({ q: debouncedQuery, active: status, limit: 100 })
      .then((result) => {
        if (cancelled) {
          return;
        }
        if (!result.ok) {
          setError(result.message);
          setItems([]);
          return;
        }
        setItems(result.data.items);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [category, debouncedQuery, status, hostAvailable, signedIn, canManage, staffKey, info]);

  useEffect(() => {
    if (category !== "vegetables" || selected === null || editorMode !== "edit") {
      return;
    }
    if (!window.polivoPackageTypes || !window.polivoPackageRules) {
      setError("Packaging rules bridge is missing. Restart Desktop and try again.");
      return;
    }
    let cancelled = false;
    setRuleDrafts({});
    setRules([]);
    setSelectedRulePeerId(null);
    setStagedPeerIds([]);
    setPreview(null);
    setPreviewMessage(null);
    void window.polivoPackageTypes.list({ active: "all", limit: 100 }).then((result) => {
      if (cancelled) {
        return;
      }
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setPackageTypes(result.data.items);
    });
    void window.polivoPackageRules.list(selected.id).then((result) => {
      if (cancelled) {
        return;
      }
      if (!result.ok) {
        setError(
          result.message.trim().length > 0
            ? `Could not load packaging rules. ${result.message}`
            : "Could not load packaging rules. Check host connection and catalog.manage.",
        );
        setRules([]);
        setRuleDrafts({});
        return;
      }
      const mapped = result.data.items.map(mapRuleRecord);
      setRules(mapped);
      setRuleDrafts(
        buildRuleDraftsFromRules(mapped, {
          weight: weightHundredthsToMajorDecimalString,
          money: formatMoneyMinor,
        }),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [category, selected, editorMode, info]);

  useEffect(() => {
    if (category !== "packaging" || selected === null || editorMode !== "edit") {
      return;
    }
    if (!window.polivoVegetables || !window.polivoPackageRules?.listByPackageType) {
      setError("Packaging rules bridge is missing. Restart Desktop and try again.");
      return;
    }
    let cancelled = false;
    setRuleDrafts({});
    setRules([]);
    setSelectedRulePeerId(null);
    setStagedPeerIds([]);
    setPreview(null);
    setPreviewMessage(null);
    void window.polivoVegetables.list({ active: "all", limit: 100 }).then((result) => {
      if (cancelled) {
        return;
      }
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setVegetables(result.data.items);
    });
    void window.polivoPackageRules.listByPackageType(selected.id).then((result) => {
      if (cancelled) {
        return;
      }
      if (!result.ok) {
        setError(
          result.message.trim().length > 0
            ? `Could not load packaging rules. ${result.message}`
            : "Could not load packaging rules. Check host connection and catalog.manage.",
        );
        setRules([]);
        setRuleDrafts({});
        return;
      }
      const mapped = result.data.items.map(mapRuleRecord);
      setRules(mapped);
      setRuleDrafts(
        buildVegetableRuleDraftsFromRules(mapped, {
          weight: weightHundredthsToMajorDecimalString,
          money: formatMoneyMinor,
        }),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [category, selected, editorMode, info]);

  function beginCreate() {
    setEditorMode("create");
    setSelected(null);
    setShortCode("");
    setDisplayName("");
    setRules([]);
    setRuleDrafts({});
    setSelectedRulePeerId(null);
    setStagedPeerIds([]);
    setPreview(null);
    setPreviewMessage(null);
    setError(null);
    setInfo(null);
  }

  function beginEdit(record: CatalogRecord) {
    setEditorMode("edit");
    setSelected(record);
    setShortCode(record.shortCode);
    setDisplayName(record.displayName);
    setRules([]);
    setRuleDrafts({});
    setSelectedRulePeerId(null);
    setStagedPeerIds([]);
    setPreview(null);
    setPreviewMessage(null);
    setError(null);
  }

  function stagePeer(peerId: string): void {
    setStagedPeerIds((current) => (current.includes(peerId) ? current : [...current, peerId]));
    setRuleDrafts((current) => ({
      ...current,
      [peerId]: current[peerId] ?? { deduction: "", rent: "" },
    }));
    setSelectedRulePeerId(peerId);
  }

  function unstagePeer(peerId: string): void {
    setStagedPeerIds((current) => current.filter((id) => id !== peerId));
    setRuleDrafts((current) => {
      const next = { ...current };
      delete next[peerId];
      return next;
    });
    if (selectedRulePeerId === peerId) {
      setSelectedRulePeerId(null);
      setPreview(null);
    }
  }

  async function saveMaster() {
    const bridge = category === "vegetables" ? window.polivoVegetables : window.polivoPackageTypes;
    if (!bridge || busy) {
      return;
    }
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (editorMode === "create") {
        const result = await bridge.create(
          { shortCode, displayName },
          newKey(`${category}-create`),
        );
        if (!result.ok) {
          setError(result.message);
          return;
        }
        setInfo(`Created ${result.data.shortCode}.`);
        beginEdit(result.data);
        return;
      }
      if (!selected) {
        return;
      }
      const result = await bridge.update(
        selected.id,
        { expectedRevision: selected.revision, displayName },
        newKey(`${category}-update`),
      );
      if (!result.ok) {
        setError(
          result.conflict
            ? "This record changed on another terminal. Reload it and retry."
            : result.message,
        );
        return;
      }
      setInfo(`Saved ${result.data.shortCode}.`);
      setSelected(result.data);
    } finally {
      setBusy(false);
    }
  }

  async function changeMasterStatus() {
    const bridge = category === "vegetables" ? window.polivoVegetables : window.polivoPackageTypes;
    if (!bridge || !selected || busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const next = selected.isActive ? "inactive" : "active";
      const result = await bridge.changeStatus(
        selected.id,
        { expectedRevision: selected.revision, status: next },
        newKey(`${category}-status`),
      );
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSelected(result.data);
      setInfo(
        next === "inactive" ? "Deactivated. Historical records stay in place." : "Activated.",
      );
    } finally {
      setBusy(false);
    }
  }

  function upsertLocalRule(saved: PackageRuleRecord, draftKey: string): void {
    setRules((current) => {
      const next = current.filter(
        (rule) =>
          !(rule.vegetableId === saved.vegetableId && rule.packageTypeId === saved.packageTypeId),
      );
      next.push(saved);
      return next;
    });
    setRuleDrafts((current) => ({
      ...current,
      [draftKey]: {
        deduction: weightHundredthsToMajorDecimalString(saved.deductionWeightHundredths),
        rent: formatMoneyMinor(saved.rentPerPackageMinor),
      },
    }));
  }

  async function ensureRuleActive(
    vegetableId: string,
    packageTypeId: string,
    rule: PackageRuleRecord,
  ): Promise<PackageRuleRecord | null> {
    if (rule.isActive || !window.polivoPackageRules) {
      return rule;
    }
    const activated = await window.polivoPackageRules.changeStatus(
      vegetableId,
      packageTypeId,
      { expectedRevision: rule.revision, status: "active" },
      newKey("rule-activate"),
    );
    if (!activated.ok) {
      setError(
        activated.conflict
          ? "This packaging rule changed. Reload it and retry."
          : activated.message,
      );
      return null;
    }
    return mapRuleRecord(activated.data);
  }

  async function saveRuleForPair(vegetableId: string, packageTypeId: string, draftKey: string) {
    if (!selected || busy) {
      return;
    }
    if (!window.polivoPackageRules) {
      setError("Packaging rules bridge is missing. Restart Desktop and try again.");
      return;
    }
    const draft = ruleDrafts[draftKey] ?? { deduction: "", rent: "" };
    const existing =
      rules.find(
        (rule) => rule.vegetableId === vegetableId && rule.packageTypeId === packageTypeId,
      ) ?? null;
    setBusy(true);
    setError(null);
    setPreview(null);
    try {
      const deductionWeightHundredths = parseMajor(draft.deduction, "weight");
      const rentPerPackageMinor = parseMajor(draft.rent, "money");
      const result = await window.polivoPackageRules.save(
        vegetableId,
        packageTypeId,
        {
          expectedRevision: existing?.revision ?? null,
          deductionWeightHundredths,
          rentPerPackageMinor,
        },
        newKey("rule-save"),
      );
      if (!result.ok) {
        setError(
          result.conflict ? "This packaging rule changed. Reload it and retry." : result.message,
        );
        return;
      }
      let saved = mapRuleRecord(result.data);
      const activated = await ensureRuleActive(vegetableId, packageTypeId, saved);
      if (activated === null) {
        return;
      }
      saved = activated;
      upsertLocalRule(saved, draftKey);
      setStagedPeerIds((current) => current.filter((id) => id !== draftKey));
      setInfo("Packaging rule saved. Existing bills were not changed.");
      setSelectedRulePeerId(draftKey);
      onRulesChanged?.();
    } catch (caught) {
      setError(
        caught instanceof DomainError
          ? caught.message
          : "Enter a deduction and a rent. Use 0 only when the charge is explicitly zero.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function removeRuleForPair(vegetableId: string, packageTypeId: string, draftKey: string) {
    if (!selected || busy) {
      return;
    }
    if (!window.polivoPackageRules) {
      setError("Packaging rules bridge is missing. Restart Desktop and try again.");
      return;
    }
    const existing = rules.find(
      (rule) =>
        rule.vegetableId === vegetableId && rule.packageTypeId === packageTypeId && rule.isActive,
    );
    if (!existing) {
      return;
    }
    setBusy(true);
    setError(null);
    setPreview(null);
    try {
      const result = await window.polivoPackageRules.changeStatus(
        vegetableId,
        packageTypeId,
        { expectedRevision: existing.revision, status: "inactive" },
        newKey("rule-remove"),
      );
      if (!result.ok) {
        setError(
          result.conflict ? "This packaging rule changed. Reload it and retry." : result.message,
        );
        return;
      }
      const removed = mapRuleRecord(result.data);
      setRules((current) => {
        const next = current.filter(
          (rule) =>
            !(
              rule.vegetableId === removed.vegetableId &&
              rule.packageTypeId === removed.packageTypeId
            ),
        );
        next.push(removed);
        return next;
      });
      setRuleDrafts((current) => {
        const next = { ...current };
        delete next[draftKey];
        return next;
      });
      setInfo("Packaging rule removed. Existing bills were not changed.");
      if (selectedRulePeerId === draftKey) {
        setSelectedRulePeerId(null);
        setPreview(null);
      }
      onRulesChanged?.();
    } finally {
      setBusy(false);
    }
  }

  async function runPreview() {
    if (!selected || !selectedRulePeerId || !window.polivoPackageRules) {
      setPreviewMessage("Select a saved packaging rule before previewing.");
      return;
    }
    const vegetableId = category === "vegetables" ? selected.id : selectedRulePeerId;
    const packageTypeId = category === "vegetables" ? selectedRulePeerId : selected.id;
    const rule = rules.find(
      (item) =>
        item.vegetableId === vegetableId && item.packageTypeId === packageTypeId && item.isActive,
    );
    if (!rule) {
      setPreview(null);
      setPreviewMessage("Missing packaging rule. Zero deduction and zero rent were not assumed.");
      return;
    }
    if (!/^\d+$/.test(quantityText.trim())) {
      setPreviewMessage("Package quantity must be a whole number.");
      return;
    }
    setBusy(true);
    setPreviewMessage(null);
    try {
      const result = await window.polivoPackageRules.preview({
        vegetableId,
        packageTypeId,
        grossWeightHundredths: parseMajor(grossText, "weight"),
        packageQuantity: Number.parseInt(quantityText.trim(), 10),
        pricePerKgMinor: parseMajor(priceText, "money"),
        expectedRuleRevision: rule.revision,
      });
      if (!result.ok) {
        setPreview(null);
        setPreviewMessage(result.message);
        return;
      }
      setPreview(result.data);
    } catch (caught) {
      setPreview(null);
      setPreviewMessage(
        caught instanceof DomainError ? caught.message : "Check the weight, quantity, and price.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!hostAvailable) {
    return (
      <EmptyState
        title="Host unavailable"
        description="Durable catalog changes stay disabled until the stall host is reachable."
      />
    );
  }
  if (!signedIn) {
    return (
      <EmptyState title="Sign in required" description="Sign in before managing the catalog." />
    );
  }
  if (!canManage) {
    return (
      <EmptyState
        title="Catalog management is restricted"
        description="This session does not have catalog.manage. The feature flag does not grant it."
      />
    );
  }

  const noMatch = !loading && debouncedQuery.trim().length > 0 && items.length === 0;
  const empty = !loading && debouncedQuery.trim().length === 0 && items.length === 0;
  const vegRuleConfigCounts = configuredPackageRuleCount(packageTypes.length, rules);
  const configuredPackages = configuredPeers(packageTypes, rules, "packageTypeId");
  const packagesToAssign = [
    ...configuredPackages,
    ...packageTypes.filter(
      (item) =>
        stagedPeerIds.includes(item.id) && !configuredPackages.some((peer) => peer.id === item.id),
    ),
  ];
  const packagesAvailableToAdd = peersWithoutActiveRule(
    packageTypes,
    rules,
    "packageTypeId",
    stagedPeerIds,
  );
  const pkgRuleConfigCounts = configuredVegetableRuleCount(vegetables.length, rules);
  const configuredVeggies = configuredPeers(vegetables, rules, "vegetableId");
  const vegetablesToAssign = [
    ...configuredVeggies,
    ...vegetables.filter(
      (item) =>
        stagedPeerIds.includes(item.id) && !configuredVeggies.some((peer) => peer.id === item.id),
    ),
  ];
  const vegetablesAvailableToAdd = peersWithoutActiveRule(
    vegetables,
    rules,
    "vegetableId",
    stagedPeerIds,
  );
  const selectedPeerHasSavedRule =
    selectedRulePeerId !== null &&
    rules.some((rule) => {
      if (!rule.isActive) {
        return false;
      }
      return category === "vegetables"
        ? rule.packageTypeId === selectedRulePeerId
        : rule.vegetableId === selectedRulePeerId;
    });

  function renderPreviewBlock() {
    return (
      <>
        <div className="grid grid-cols-4 gap-3">
          <div className="space-y-1">
            <Label htmlFor={`${searchId}-gross`}>Preview gross weight (kg)</Label>
            <Input
              id={`${searchId}-gross`}
              value={grossText}
              onChange={(event) => setGrossText(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${searchId}-qty`}>Package quantity</Label>
            <Input
              id={`${searchId}-qty`}
              value={quantityText}
              onChange={(event) => setQuantityText(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${searchId}-price`}>Price per kg (Rs)</Label>
            <Input
              id={`${searchId}-price`}
              value={priceText}
              onChange={(event) => setPriceText(event.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void runPreview()}
            >
              Preview
            </Button>
          </div>
        </div>
        {previewMessage ? <p className="text-sm text-destructive">{previewMessage}</p> : null}
        {preview ? (
          <div className="space-y-1 rounded-lg border border-border bg-state-neutral-bg/60 p-3 text-sm">
            <p>
              Billing weight:{" "}
              {weightHundredthsToMajorDecimalString(preview.netBillingWeightHundredths)} kg
            </p>
            <p>
              <span className="type-label">Vegetable value:</span>{" "}
              <span className="type-figure">
                {formatDashboardMoney(preview.vegetableValueMinor)}
              </span>
            </p>
            <p>
              <span className="type-label">Packaging rent:</span>{" "}
              <span className="type-figure">
                {formatDashboardMoney(preview.totalPackagingRentMinor)}
              </span>
            </p>
            <p>
              Unrounded buyer total, used by current posting:{" "}
              {formatDashboardMoney(preview.buyerLineTotalMinor)}
            </p>
            <p>
              Nearest-rupee proposal: {formatDashboardMoney(preview.nearestRupeeTotalMinor)}. Not
              used for posting until Decision 03 is accepted.
            </p>
            {preview.zeroNetWeight ? <p>Zero net weight is not postable.</p> : null}
            {preview.commission ? (
              <p>
                Commission {formatDashboardMoney(preview.commission.commissionMinor)} at{" "}
                {formatDashboardMoney(preview.commission.appliedRatePerKgMinor)}/kg. Farmer
                entitlement {formatDashboardMoney(preview.commission.farmerEntitlementMinor)}.
              </p>
            ) : (
              <p>
                {preview.commissionAvailability === "not_authorized"
                  ? "Commission is hidden because this session lacks commission.manage."
                  : "No active commission policy is configured."}
              </p>
            )}
          </div>
        ) : null}
      </>
    );
  }

  return (
    <div className={POPUP_VIEW}>
      <div className="grid grid-cols-[1fr_12rem_10rem] gap-3">
        <div className="space-y-1">
          <Label htmlFor={searchId}>Search</Label>
          <Input
            id={searchId}
            value={query}
            placeholder="Code or name"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label>Category</Label>
          <Select value={category} onValueChange={(value) => setCategory(value as Category)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="vegetables">Vegetables</SelectItem>
              <SelectItem value="packaging">Packaging</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Status</Label>
          <Select value={status} onValueChange={(value) => setStatus(value as ActiveFilter)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="all">All</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Catalog</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {info ? (
        <Alert>
          <AlertTitle>Saved</AlertTitle>
          <AlertDescription>{info}</AlertDescription>
        </Alert>
      ) : null}

      <div className={`${POPUP_COLUMNS} grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]`}>
        <div className={POPUP_COLUMN}>
          {loading ? <LoadingState label="Loading catalog" /> : null}
          {empty ? (
            <EmptyState
              title="No catalog records"
              description="Create a vegetable or package type."
            />
          ) : null}
          {noMatch ? (
            <EmptyState title="No matching records" description="Try another code or name." />
          ) : null}

          {items.length > 0 ? (
            <TableContainer fill>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow
                      key={item.id}
                      data-state={selected?.id === item.id ? "selected" : undefined}
                      onClick={() => beginEdit(item)}
                    >
                      <TableCell className="font-semibold">{item.shortCode}</TableCell>
                      <TableCell>{item.displayName}</TableCell>
                      <TableCell className="text-muted-foreground">kg</TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.isActive ? "Active" : "Inactive"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : null}
        </div>

        <ScrollPanel framed={false} className="space-y-3 pr-1">
          {editorMode ? (
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-state-neutral-bg/60 p-3">
              <div className="space-y-1">
                <Label htmlFor={`${searchId}-code`}>Code</Label>
                <Input
                  id={`${searchId}-code`}
                  value={shortCode}
                  disabled={editorMode === "edit" || busy}
                  onChange={(event) => setShortCode(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${searchId}-name`}>Name</Label>
                <Input
                  id={`${searchId}-name`}
                  value={displayName}
                  disabled={busy}
                  onChange={(event) => setDisplayName(event.target.value)}
                />
              </div>
              <p className="text-sm text-muted-foreground">Unit: kg</p>
              <p className="text-sm text-muted-foreground">
                Status:{" "}
                {editorMode === "create" ? "New" : selected?.isActive ? "Active" : "Inactive"}
              </p>
            </div>
          ) : null}

          {category === "vegetables" && editorMode === "edit" && selected ? (
            <div className="space-y-2">
              <h3 className="type-card-title">Packages for this vegetable</h3>
              <p className="text-sm text-muted-foreground" data-testid="configured-rule-count">
                Configured: {vegRuleConfigCounts.configured} / {vegRuleConfigCounts.total} packages
              </p>
              <p className="text-sm text-muted-foreground">
                Select which package types this vegetable uses. Add a package, enter deduction (kg)
                and rent, then <strong>Save rule</strong>. <strong>Remove</strong> drops it for new
                bills. Footer <strong>Save name</strong> only renames the vegetable. Blank is not
                zero — type 0 when intentional.
              </p>
              {packageTypes.length === 0 ? (
                <EmptyState
                  title="No package types"
                  description="Create a package type in Packaging before assigning rules."
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-[14rem] flex-1 space-y-1">
                      <Label>Add package type</Label>
                      <Select
                        value=""
                        disabled={busy || packagesAvailableToAdd.length === 0}
                        onValueChange={(value) => {
                          if (value) {
                            stagePeer(value);
                          }
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue
                            placeholder={
                              packagesAvailableToAdd.length === 0
                                ? "All packages assigned"
                                : "Choose a package…"
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {packagesAvailableToAdd.map((packageType) => (
                            <SelectItem key={packageType.id} value={packageType.id}>
                              {packageType.shortCode} — {packageType.displayName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {packagesToAssign.length === 0 ? (
                    <EmptyState
                      title="No packages assigned"
                      description="Use Add package type to attach packaging rules to this vegetable."
                    />
                  ) : (
                    <TableContainer>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Package</TableHead>
                            <TableHead>Deduction/package</TableHead>
                            <TableHead>Rent/package</TableHead>
                            <TableHead>Rule</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {packagesToAssign.map((packageType) => {
                            const rule =
                              rules.find(
                                (item) => item.packageTypeId === packageType.id && item.isActive,
                              ) ?? null;
                            const draft = ruleDrafts[packageType.id] ?? {
                              deduction: "",
                              rent: "",
                            };
                            const staged = stagedPeerIds.includes(packageType.id) && !rule;
                            return (
                              <TableRow
                                key={packageType.id}
                                data-state={
                                  selectedRulePeerId === packageType.id ? "selected" : undefined
                                }
                                onClick={() => setSelectedRulePeerId(packageType.id)}
                              >
                                <TableCell>
                                  {packageType.shortCode} — {packageType.displayName}
                                  {packageType.isActive ? "" : " (inactive)"}
                                </TableCell>
                                <TableCell onClick={(event) => event.stopPropagation()}>
                                  <Input
                                    aria-label={`${packageType.displayName} deduction`}
                                    value={draft.deduction}
                                    disabled={busy}
                                    onChange={(event) =>
                                      setRuleDrafts((current) => ({
                                        ...current,
                                        [packageType.id]: {
                                          ...draft,
                                          deduction: event.target.value,
                                        },
                                      }))
                                    }
                                  />
                                </TableCell>
                                <TableCell onClick={(event) => event.stopPropagation()}>
                                  <Input
                                    aria-label={`${packageType.displayName} rent`}
                                    value={draft.rent}
                                    disabled={busy}
                                    onChange={(event) =>
                                      setRuleDrafts((current) => ({
                                        ...current,
                                        [packageType.id]: {
                                          ...draft,
                                          rent: event.target.value,
                                        },
                                      }))
                                    }
                                  />
                                </TableCell>
                                <TableCell onClick={(event) => event.stopPropagation()}>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs text-muted-foreground">
                                      {rule ? `Saved rev ${rule.revision}` : "Not saved"}
                                    </span>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      disabled={busy}
                                      onClick={() =>
                                        void saveRuleForPair(
                                          selected.id,
                                          packageType.id,
                                          packageType.id,
                                        )
                                      }
                                    >
                                      {rule ? `Save rev ${rule.revision}` : "Save rule"}
                                    </Button>
                                    {rule ? (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        disabled={busy}
                                        onClick={() =>
                                          void removeRuleForPair(
                                            selected.id,
                                            packageType.id,
                                            packageType.id,
                                          )
                                        }
                                      >
                                        Remove
                                      </Button>
                                    ) : staged ? (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        disabled={busy}
                                        onClick={() => unstagePeer(packageType.id)}
                                      >
                                        Cancel
                                      </Button>
                                    ) : null}
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </>
              )}
              {selectedPeerHasSavedRule ? renderPreviewBlock() : null}
            </div>
          ) : null}

          {category === "packaging" && editorMode === "edit" && selected ? (
            <div className="space-y-2">
              <h3 className="type-card-title">Vegetables for this package</h3>
              <p className="text-sm text-muted-foreground" data-testid="configured-rule-count">
                Configured: {pkgRuleConfigCounts.configured} / {pkgRuleConfigCounts.total}{" "}
                vegetables
              </p>
              <p className="text-sm text-muted-foreground">
                Add vegetables that use this package, then set deduction (kg) and rent and{" "}
                <strong>Save rule</strong>. This is the same vegetable × package rule as on
                Vegetables. <strong>Remove</strong> drops it for new bills. Footer{" "}
                <strong>Save name</strong> only renames the package. Blank is not zero — type 0 when
                intentional.
              </p>
              {vegetables.length === 0 ? (
                <EmptyState
                  title="No vegetables"
                  description="Create a vegetable in Vegetables before adding rules."
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-[14rem] flex-1 space-y-1">
                      <Label>Add vegetable</Label>
                      <Select
                        value=""
                        disabled={busy || vegetablesAvailableToAdd.length === 0}
                        onValueChange={(value) => {
                          if (value) {
                            stagePeer(value);
                          }
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue
                            placeholder={
                              vegetablesAvailableToAdd.length === 0
                                ? "All vegetables assigned"
                                : "Choose a vegetable…"
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {vegetablesAvailableToAdd.map((vegetable) => (
                            <SelectItem key={vegetable.id} value={vegetable.id}>
                              {vegetable.shortCode} — {vegetable.displayName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {vegetablesToAssign.length === 0 ? (
                    <EmptyState
                      title="No vegetables assigned"
                      description="Use Add vegetable to attach this package to vegetables."
                    />
                  ) : (
                    <TableContainer>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Vegetable</TableHead>
                            <TableHead>Deduction/package</TableHead>
                            <TableHead>Rent/package</TableHead>
                            <TableHead>Rule</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {vegetablesToAssign.map((vegetable) => {
                            const rule =
                              rules.find(
                                (item) => item.vegetableId === vegetable.id && item.isActive,
                              ) ?? null;
                            const draft = ruleDrafts[vegetable.id] ?? {
                              deduction: "",
                              rent: "",
                            };
                            const staged = stagedPeerIds.includes(vegetable.id) && !rule;
                            return (
                              <TableRow
                                key={vegetable.id}
                                data-state={
                                  selectedRulePeerId === vegetable.id ? "selected" : undefined
                                }
                                onClick={() => setSelectedRulePeerId(vegetable.id)}
                              >
                                <TableCell>
                                  {vegetable.shortCode} — {vegetable.displayName}
                                  {vegetable.isActive ? "" : " (inactive)"}
                                </TableCell>
                                <TableCell onClick={(event) => event.stopPropagation()}>
                                  <Input
                                    aria-label={`${vegetable.displayName} deduction`}
                                    value={draft.deduction}
                                    disabled={busy}
                                    onChange={(event) =>
                                      setRuleDrafts((current) => ({
                                        ...current,
                                        [vegetable.id]: {
                                          ...draft,
                                          deduction: event.target.value,
                                        },
                                      }))
                                    }
                                  />
                                </TableCell>
                                <TableCell onClick={(event) => event.stopPropagation()}>
                                  <Input
                                    aria-label={`${vegetable.displayName} rent`}
                                    value={draft.rent}
                                    disabled={busy}
                                    onChange={(event) =>
                                      setRuleDrafts((current) => ({
                                        ...current,
                                        [vegetable.id]: {
                                          ...draft,
                                          rent: event.target.value,
                                        },
                                      }))
                                    }
                                  />
                                </TableCell>
                                <TableCell onClick={(event) => event.stopPropagation()}>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs text-muted-foreground">
                                      {rule ? `Saved rev ${rule.revision}` : "Not saved"}
                                    </span>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      disabled={busy}
                                      onClick={() =>
                                        void saveRuleForPair(
                                          vegetable.id,
                                          selected.id,
                                          vegetable.id,
                                        )
                                      }
                                    >
                                      {rule ? `Save rev ${rule.revision}` : "Save rule"}
                                    </Button>
                                    {rule ? (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        disabled={busy}
                                        onClick={() =>
                                          void removeRuleForPair(
                                            vegetable.id,
                                            selected.id,
                                            vegetable.id,
                                          )
                                        }
                                      >
                                        Remove
                                      </Button>
                                    ) : staged ? (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        disabled={busy}
                                        onClick={() => unstagePeer(vegetable.id)}
                                      >
                                        Cancel
                                      </Button>
                                    ) : null}
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </>
              )}
            </div>
          ) : null}

          {!editorMode ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
              Select a record to edit it, or choose New vegetable / New package type.
            </p>
          ) : null}
        </ScrollPanel>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={beginCreate} disabled={busy}>
          {category === "vegetables" ? "New vegetable" : "New package type"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => void changeMasterStatus()}
          disabled={busy || editorMode !== "edit" || !selected}
        >
          {selected?.isActive === false ? "Activate" : "Deactivate"}
        </Button>
        <Button
          type="button"
          onClick={() => void saveMaster()}
          disabled={busy || editorMode === null}
        >
          Save name
        </Button>
      </div>
    </div>
  );
}
