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
  /** Fired after a packaging rule is saved so open buyer bills can refetch. */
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
  const [rules, setRules] = useState<PackageRuleRecord[]>([]);
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, { deduction: string; rent: string }>>(
    {},
  );
  const [selectedPackageTypeId, setSelectedPackageTypeId] = useState<string | null>(null);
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
    setPreview(null);
    setPreviewMessage(null);
    setSelectedPackageTypeId(null);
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
        return;
      }
      setRules(result.data.items);
      const drafts: Record<string, { deduction: string; rent: string }> = {};
      for (const rule of result.data.items) {
        drafts[rule.packageTypeId] = {
          deduction: weightHundredthsToMajorDecimalString(rule.deductionWeightHundredths),
          rent: formatMoneyMinor(rule.rentPerPackageMinor),
        };
      }
      setRuleDrafts((current) => ({ ...current, ...drafts }));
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
    setPreview(null);
    setPreviewMessage(null);
    setError(null);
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

  async function saveRule(packageTypeId: string) {
    if (!selected || busy) {
      return;
    }
    if (!window.polivoPackageRules) {
      setError("Packaging rules bridge is missing. Restart Desktop and try again.");
      return;
    }
    const draft = ruleDrafts[packageTypeId] ?? { deduction: "", rent: "" };
    const existing = rules.find((rule) => rule.packageTypeId === packageTypeId) ?? null;
    setBusy(true);
    setError(null);
    setPreview(null);
    try {
      const deductionWeightHundredths = parseMajor(draft.deduction, "weight");
      const rentPerPackageMinor = parseMajor(draft.rent, "money");
      const result = await window.polivoPackageRules.save(
        selected.id,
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
      const saved = result.data;
      setRules((current) => {
        const next = current.filter((rule) => rule.packageTypeId !== saved.packageTypeId);
        next.push(saved);
        return next;
      });
      setRuleDrafts((current) => ({
        ...current,
        [saved.packageTypeId]: {
          deduction: weightHundredthsToMajorDecimalString(saved.deductionWeightHundredths),
          rent: formatMoneyMinor(saved.rentPerPackageMinor),
        },
      }));
      setInfo("Packaging rule saved. Existing bills were not changed.");
      setSelectedPackageTypeId(packageTypeId);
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

  async function runPreview() {
    if (!selected || !selectedPackageTypeId || !window.polivoPackageRules) {
      setPreviewMessage("Select a saved packaging rule before previewing.");
      return;
    }
    const rule = rules.find((item) => item.packageTypeId === selectedPackageTypeId);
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
        vegetableId: selected.id,
        packageTypeId: selectedPackageTypeId,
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
              <h3 className="type-card-title">
                {selected.shortCode} — {selected.displayName} packaging rules
              </h3>
              <p className="text-sm text-muted-foreground">
                Enter deduction (kg) and rent for each package, then click{" "}
                <strong>Save rule</strong> on that row. The footer <strong>Save name</strong> button
                only updates the vegetable name. A blank row is not zero — type 0 when the charge is
                intentional.
              </p>
              {packageTypes.length === 0 ? (
                <EmptyState
                  title="No package types"
                  description="Create a package type before configuring rules."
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
                      {packageTypes.map((packageType) => {
                        const rule =
                          rules.find((item) => item.packageTypeId === packageType.id) ?? null;
                        const draft = ruleDrafts[packageType.id] ?? { deduction: "", rent: "" };
                        return (
                          <TableRow
                            key={packageType.id}
                            data-state={
                              selectedPackageTypeId === packageType.id ? "selected" : undefined
                            }
                            onClick={() => setSelectedPackageTypeId(packageType.id)}
                          >
                            <TableCell>
                              {packageType.shortCode} — {packageType.displayName}
                              {packageType.isActive ? "" : " (inactive)"}
                            </TableCell>
                            <TableCell>
                              <Input
                                aria-label={`${packageType.displayName} deduction`}
                                value={draft.deduction}
                                disabled={busy}
                                onChange={(event) =>
                                  setRuleDrafts((current) => ({
                                    ...current,
                                    [packageType.id]: { ...draft, deduction: event.target.value },
                                  }))
                                }
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                aria-label={`${packageType.displayName} rent`}
                                value={draft.rent}
                                disabled={busy}
                                onChange={(event) =>
                                  setRuleDrafts((current) => ({
                                    ...current,
                                    [packageType.id]: { ...draft, rent: event.target.value },
                                  }))
                                }
                              />
                            </TableCell>
                            <TableCell>
                              <Button
                                type="button"
                                variant="outline"
                                disabled={busy}
                                onClick={() => void saveRule(packageType.id)}
                              >
                                {rule ? `Save rev ${rule.revision}` : "Save rule"}
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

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
                    Nearest-rupee proposal: {formatDashboardMoney(preview.nearestRupeeTotalMinor)}.
                    Not used for posting until Decision 03 is accepted.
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
            </div>
          ) : null}
          {!editorMode ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
              Select a record to edit it, or choose New.
            </p>
          ) : null}
        </ScrollPanel>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={beginCreate} disabled={busy}>
          New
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
