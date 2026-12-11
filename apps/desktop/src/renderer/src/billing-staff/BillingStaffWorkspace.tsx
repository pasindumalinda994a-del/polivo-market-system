import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  billingStaffDashboardResponseSchema,
  type BillingStaffDashboardQuery,
  type BillingStaffDashboardResponse,
  type BillingStaffOpenRow,
  type BillingStaffPaidRow,
  type BillingStaffRecentLine,
  type BillingStaffRemainingRow,
} from "@polivo/contracts";
import {
  Button,
  DensityProvider,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@polivo/ui";
import { Moon, Sun } from "lucide-react";

import { AccountMenu, roleLabelFor } from "../shell/AccountMenu";
import { HeaderStatusIcon } from "../shell/HeaderStatusIcon";
import { formatClockTime, useClock } from "../shell/use-clock";
import { createBillingStaffShortcutListener } from "./billing-staff-shortcuts";
import { BillingStaffStateView } from "./BillingStaffStateView";
import { formatDashboardMoney } from "./format";
import {
  applyBillingStaffShortcut,
  CLOSED_POPUP,
  destinationMode,
  markPopupReady,
  openPopup,
  closeDeepestLayer,
  type BillingStaffPopupType,
  type PopupContext,
  type PopupState,
} from "./popup-controller";
import { REPORT_SHORTCUTS, canViewFinancialReports } from "./reports-statements";
import { PartyLayerContext, type PartyExtraLayer } from "./party-layer-context";
import { mapCloudSyncStatus, mapLocalBillingAvailability } from "./status-presentation";

const REFRESH_MS = 10_000;
/** Recent bills preview only; card queries keep the shared dashboard limit. */
const RECENT_BILLS_VISIBLE = 3;
const BILLING_THEME_STORAGE_KEY = "polivo.billing.theme";

type BillingTheme = "light" | "dark";

function readInitialBillingTheme(): BillingTheme {
  try {
    return window.localStorage.getItem(BILLING_THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

type CardKey =
  | "buyerReceived"
  | "buyerRemaining"
  | "buyerOpen"
  | "farmerPaid"
  | "farmerRemaining"
  | "farmerOpen";

const EMPTY_SEARCHES: Record<CardKey, string> = {
  buyerReceived: "",
  buyerRemaining: "",
  buyerOpen: "",
  farmerPaid: "",
  farmerRemaining: "",
  farmerOpen: "",
};

type DashboardResult =
  { ok: true; data: BillingStaffDashboardResponse } | { ok: false; code: string; message: string };

type ReadinessResult =
  { ok: true; status: "ready" | "not_ready"; reasonCode: string } | { ok: false; message: string };

type SyncSnapshot = { state: string; pendingEventCount: number; sourceReady: boolean } | null;

const POPUP_TITLES: Record<BillingStaffPopupType, string> = {
  buyer_bill: "Buyer bill",
  farmer_bill: "Farmer bill",
  history: "History",
  farmers: "Farmers",
  buyers: "Buyers",
  catalog: "Vegetables & packaging",
  print_settings: "Settings",
  returns: "Returns",
  reports: "Reports",
  staff_admin: "Staff",
};

async function defaultLoadDashboard(query: BillingStaffDashboardQuery): Promise<DashboardResult> {
  const result = await window.polivoBillingStaff?.getDashboard(query);
  if (result === undefined) {
    return { ok: false, code: "UNAVAILABLE", message: "Dashboard bridge is missing." };
  }
  if (!result.ok) {
    return result;
  }
  const parsed = billingStaffDashboardResponseSchema.safeParse(result.data);
  if (!parsed.success) {
    return {
      ok: false,
      code: "INVALID",
      message: "Dashboard response did not match the contract.",
    };
  }
  return { ok: true, data: parsed.data };
}

async function defaultLoadReadiness(): Promise<ReadinessResult> {
  const result = await window.polivoBillingStaff?.getReadiness();
  if (result === undefined) {
    return { ok: false, message: "Readiness bridge is missing." };
  }
  return result;
}

export type BillingStaffWorkspaceProps = {
  stallName: string;
  staffDisplayName: string;
  /** Header role label. Owners and billing staff share this workspace (ADR 0028). */
  accessRole: "owner" | "billing_staff";
  capabilities: readonly string[];
  connectionState: string;
  canViewSync: boolean;
  staffActionsDisabled?: boolean;
  onSwitchStaff: () => void;
  onSignOut: () => void;
  /** Owner only: enables the Staff account-menu entry and the staff_admin popup. */
  isLocalOwner?: boolean;
  /** Owner only: label of the other workspace offered in the account menu. */
  switchWorkspaceLabel?: string | null;
  onSwitchWorkspace?: () => void;
  renderExistingPanel: (
    popupType: BillingStaffPopupType,
    context: PopupContext,
    helpers: {
      onUnsavedChange: (unsaved: boolean) => void;
      onRegisterSaveClose: (handler: (() => Promise<boolean>) | null) => void;
      onRegisterEscapeEntry: (handler: (() => boolean) | null) => void;
      onDraftMutated: () => void;
      onRequestClose: () => void;
      /** Bumps when F5 packaging rules change so Buyer Bill can refetch. */
      packageRulesEpoch: number;
      onPackageRulesChanged: () => void;
      onOpenResaleBuyerBill: (input: {
        returnLotId: string;
        vegetableId: string;
        buyerId: string;
        resaleQuantityHundredths: number;
        resaleUnitPricePerKgMinor: number;
      }) => void;
      onOpenReports: (input: {
        reportType?: string | null;
        partyId?: string | null;
        statementPartyKind?: "farmer" | "trader" | null;
        invokingControlId: string;
      }) => void;
    },
  ) => ReactNode;
  loadDashboard?: (query: BillingStaffDashboardQuery) => Promise<DashboardResult>;
  loadReadiness?: () => Promise<ReadinessResult>;
  loadSync?: () => Promise<SyncSnapshot>;
};

export function BillingStaffWorkspace({
  stallName,
  staffDisplayName,
  accessRole,
  capabilities,
  connectionState,
  canViewSync,
  staffActionsDisabled = false,
  onSwitchStaff,
  onSignOut,
  isLocalOwner = false,
  switchWorkspaceLabel = null,
  onSwitchWorkspace,
  renderExistingPanel,
  loadDashboard = defaultLoadDashboard,
  loadReadiness = defaultLoadReadiness,
  loadSync,
}: BillingStaffWorkspaceProps) {
  const roleLabel = roleLabelFor(accessRole);
  const clockTime = formatClockTime(useClock());
  const [searches, setSearches] = useState(EMPTY_SEARCHES);
  const [dashboard, setDashboard] = useState<BillingStaffDashboardResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [loading, setLoading] = useState(true);
  const [readiness, setReadiness] = useState<ReadinessResult | null>(null);
  const [sync, setSync] = useState<SyncSnapshot>(null);
  const [popup, setPopup] = useState<PopupState>(CLOSED_POPUP);
  const [packageRulesEpoch, setPackageRulesEpoch] = useState(0);
  const searchesRef = useRef(searches);
  const requestId = useRef(0);
  const invokingRef = useRef<string | null>(null);
  const identityEscapeRef = useRef<((layer: PartyExtraLayer) => void) | null>(null);
  const identityLayerOwnerRef = useRef<string | null>(null);
  const identityEscapeOwnerRef = useRef<string | null>(null);
  const unsavedRef = useRef(false);
  const saveCloseRef = useRef<(() => Promise<boolean>) | null>(null);
  const escapeEntryRef = useRef<(() => boolean) | null>(null);
  const partyLayers = useMemo(
    () => ({
      setLayer(layer: PartyExtraLayer | null, ownerId: string) {
        if (layer === null) {
          if (identityLayerOwnerRef.current !== ownerId) {
            return;
          }
          identityLayerOwnerRef.current = null;
          setPopup((current) => {
            if (current.lifecycle === "closed") {
              return current;
            }
            return {
              ...current,
              layers: current.layers.filter((item) => item === "primary"),
            };
          });
          return;
        }
        identityLayerOwnerRef.current = ownerId;
        setPopup((current) => {
          if (current.lifecycle === "closed") {
            return current;
          }
          const base = current.layers.filter((item) => item === "primary");
          return { ...current, layers: [...base, layer] };
        });
      },
      registerEscape(handler: ((layer: PartyExtraLayer) => void) | null, ownerId: string) {
        if (handler === null) {
          if (identityEscapeOwnerRef.current === ownerId) {
            identityEscapeOwnerRef.current = null;
            identityEscapeRef.current = null;
          }
          return;
        }
        identityEscapeOwnerRef.current = ownerId;
        identityEscapeRef.current = handler;
      },
    }),
    [],
  );
  searchesRef.current = searches;

  async function refresh() {
    const current = requestId.current + 1;
    requestId.current = current;
    const query: BillingStaffDashboardQuery = {
      limit: 20,
      buyerReceivedSearch: blankToUndefined(searchesRef.current.buyerReceived),
      buyerRemainingSearch: blankToUndefined(searchesRef.current.buyerRemaining),
      buyerOpenSearch: blankToUndefined(searchesRef.current.buyerOpen),
      farmerPaidSearch: blankToUndefined(searchesRef.current.farmerPaid),
      farmerRemainingSearch: blankToUndefined(searchesRef.current.farmerRemaining),
      farmerOpenSearch: blankToUndefined(searchesRef.current.farmerOpen),
    };
    const [dashboardResult, readinessResult, syncResult] = await Promise.all([
      loadDashboard(query),
      loadReadiness(),
      canViewSync && loadSync ? loadSync() : Promise.resolve(null),
    ]);
    if (requestId.current !== current) {
      return;
    }
    setReadiness(readinessResult);
    setSync(syncResult);
    if (!dashboardResult.ok) {
      if (dashboardResult.code === "STALE") {
        return;
      }
      setLoadError(dashboardResult.message);
      setStale(true);
      setLoading(false);
      return;
    }
    setDashboard(dashboardResult.data);
    setLoadError(null);
    setStale(false);
    setLoading(false);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh();
    }, 200);
    return () => window.clearTimeout(timer);
    // Searches are the refresh input. The interval below covers background refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searches, canViewSync]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void refresh();
    }, REFRESH_MS);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canViewSync]);

  useEffect(() => {
    if (popup.lifecycle === "opening") {
      setPopup((current) => markPopupReady(current));
    }
  }, [popup.lifecycle]);

  useEffect(() => {
    if (popup.lifecycle !== "closed" || invokingRef.current === null) {
      return;
    }
    const control = document.getElementById(invokingRef.current);
    control?.focus();
  }, [popup.lifecycle]);

  useEffect(() => {
    const listener = createBillingStaffShortcutListener((action) => {
      if (
        action === "buyer_bill" &&
        popup.lifecycle !== "closed" &&
        popup.context?.popupType === "buyer_bill" &&
        popup.context.mode === "existing"
      ) {
        const saveClose = saveCloseRef.current;
        if (saveClose) {
          void saveClose();
          return;
        }
      }
      setPopup((current) => {
        if (action === "close_layer") {
          const top = current.layers[current.layers.length - 1];
          if (top === "inline" || top === "suggestion") {
            identityEscapeRef.current?.(top);
            return closeDeepestLayer(current, false);
          }
        }
        const next = applyBillingStaffShortcut(current, action, {
          capabilities,
          invokingControlId: `billing-staff-nav-${action}`,
          unsaved: unsavedRef.current,
          context: { workingDate: dashboard?.workingDate ?? null },
        });
        if (next.lifecycle !== "closed" && next.context !== null) {
          invokingRef.current = next.context.invokingControlId;
        }
        if (next.lifecycle === "closed") {
          unsavedRef.current = false;
          saveCloseRef.current = null;
          escapeEntryRef.current = null;
        }
        return next;
      });
    });
    listener.attach(window);
    return () => listener.detach(window);
  }, [
    capabilities,
    dashboard?.workingDate,
    popup.context?.mode,
    popup.context?.popupType,
    popup.lifecycle,
  ]);

  function openDestination(
    popupType: BillingStaffPopupType,
    controlId: string,
    context: Partial<PopupContext> = {},
  ) {
    setPopup((current) => {
      if (current.lifecycle !== "closed") {
        return current;
      }
      invokingRef.current = controlId;
      return openPopup(current, {
        popupType,
        mode: destinationMode(popupType, capabilities, { isLocalOwner }),
        invokingControlId: controlId,
        partyId: context.partyId ?? null,
        billId: context.billId ?? null,
        draftId: context.draftId ?? null,
        draftReference: context.draftReference ?? null,
        saleId: context.saleId ?? null,
        saleLineId: context.saleLineId ?? null,
        workingDate: context.workingDate ?? dashboard?.workingDate ?? null,
        saleType: context.saleType ?? null,
        returnLotId: context.returnLotId ?? null,
        resaleQuantityHundredths: context.resaleQuantityHundredths ?? null,
        resaleUnitPricePerKgMinor: context.resaleUnitPricePerKgMinor ?? null,
        reportType: context.reportType ?? null,
        statementPartyKind: context.statementPartyKind ?? null,
      });
    });
  }

  const local = mapLocalBillingAvailability({
    connectionState,
    readiness: readiness?.ok ? readiness : null,
    readinessFailed: readiness !== null && !readiness.ok,
  });
  const cloud = mapCloudSyncStatus({
    canViewSync,
    hostUnavailable: local.status === "host_unavailable",
    sync,
  });
  const recentLines = dashboard?.recentLines.items.slice(0, RECENT_BILLS_VISIBLE) ?? [];
  const reportsAuthorized = canViewFinancialReports(capabilities);

  const activePopupType = popup.lifecycle !== "closed" ? (popup.context?.popupType ?? null) : null;
  const [theme, setTheme] = useState<BillingTheme>(readInitialBillingTheme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.dataset.theme = "dark";
    } else {
      delete root.dataset.theme;
    }
    try {
      window.localStorage.setItem(BILLING_THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors in restricted environments
    }
    return () => {
      delete root.dataset.theme;
    };
  }, [theme]);

  return (
    <PartyLayerContext.Provider value={partyLayers}>
      <section className="flex h-full min-h-0 flex-col gap-3" aria-label={`${roleLabel} workspace`}>
        <header className="shrink-0 rounded-lg border border-border border-t-2 [border-top-color:var(--bg-navigation)] bg-bg-surface px-3 py-2 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <nav
              className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5"
              aria-label={`${roleLabel} main menu`}
            >
              <div className="flex items-center gap-1.5">
                <NavButton
                  id="billing-staff-nav-buyer_bill"
                  label="F10 New bill"
                  tone="primary"
                  active={activePopupType === "buyer_bill"}
                  onClick={() => openDestination("buyer_bill", "billing-staff-nav-buyer_bill")}
                />
                <NavButton
                  id="billing-staff-nav-farmer_bill"
                  label="F9 Farmer bill"
                  tone="secondary"
                  active={activePopupType === "farmer_bill"}
                  onClick={() => openDestination("farmer_bill", "billing-staff-nav-farmer_bill")}
                />
              </div>
              <span aria-hidden="true" className="mx-1 hidden h-5 w-px bg-border sm:inline-block" />
              <div className="flex flex-wrap items-center gap-1">
                <NavButton
                  id="billing-staff-nav-history"
                  label="F8 History"
                  tone="toolbar"
                  active={activePopupType === "history"}
                  onClick={() => openDestination("history", "billing-staff-nav-history")}
                />
                <NavButton
                  id="billing-staff-nav-farmers"
                  label="F7 Farmers"
                  tone="toolbar"
                  active={activePopupType === "farmers"}
                  onClick={() => openDestination("farmers", "billing-staff-nav-farmers")}
                />
                <NavButton
                  id="billing-staff-nav-buyers"
                  label="F6 Buyers"
                  tone="toolbar"
                  active={activePopupType === "buyers"}
                  onClick={() => openDestination("buyers", "billing-staff-nav-buyers")}
                />
                <NavButton
                  id="billing-staff-nav-catalog"
                  label="F5 Vegetables"
                  tone="toolbar"
                  active={activePopupType === "catalog"}
                  onClick={() => openDestination("catalog", "billing-staff-nav-catalog")}
                />
                <NavButton
                  id="billing-staff-nav-returns"
                  label="Returns"
                  tone="toolbar"
                  active={activePopupType === "returns"}
                  onClick={() => openDestination("returns", "billing-staff-nav-returns")}
                />
                <NavButton
                  id="billing-staff-nav-print_settings"
                  label="F4 Settings"
                  tone="toolbar"
                  active={activePopupType === "print_settings"}
                  onClick={() =>
                    openDestination("print_settings", "billing-staff-nav-print_settings")
                  }
                />
              </div>
            </nav>
            <p className="type-meta shrink-0 rounded-md border border-border bg-state-neutral-bg/80 px-2.5 py-1 text-center font-medium">
              Working date ·{" "}
              <span className="font-semibold text-text-primary tabular-nums">
                {dashboard?.workingDate ?? "pending"}
              </span>{" "}
              · <time className="font-semibold text-text-primary tabular-nums">{clockTime}</time>
            </p>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
              <HeaderStatusIcon kind="local" status={local.status} detail={local.detail} />
              <HeaderStatusIcon kind="cloud" status={cloud.status} detail={cloud.detail} />
              <ThemeToggleButton
                theme={theme}
                onToggle={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
              />
              <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-border" />
              <AccountMenu
                stallName={stallName}
                staffDisplayName={staffDisplayName}
                roleLabel={roleLabel}
                disabled={staffActionsDisabled}
                onSwitchStaff={onSwitchStaff}
                onSignOut={onSignOut}
                onOpenStaffAdmin={
                  isLocalOwner
                    ? () => openDestination("staff_admin", "billing-staff-account-menu")
                    : undefined
                }
                switchWorkspaceLabel={switchWorkspaceLabel}
                onSwitchWorkspace={onSwitchWorkspace}
              />
            </div>
          </div>
        </header>

        {stale && dashboard ? (
          <BillingStaffStateView state="stale" onRetry={() => void refresh()} />
        ) : null}
        {loadError && !dashboard ? (
          <BillingStaffStateView state="error" onRetry={() => void refresh()} />
        ) : null}

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 xl:grid-cols-2">
          <div className={SIDE_WELL.buyer}>
            <div className="flex shrink-0 items-baseline justify-between gap-2">
              <h2 className="type-section flex items-center gap-2">
                <SideMark side="buyer" />
                Buyers
              </h2>
              <p className="type-meta">
                Distinct buyer bills:{" "}
                <span className="type-figure">{dashboard?.distinctBuyerBillCount ?? "—"}</span>
              </p>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-3">
              <DashboardCard
                title="Unpaid / drafts"
                side="buyer"
                tone="open"
                search={searches.buyerOpen}
                onSearch={(value) => setSearches((current) => ({ ...current, buyerOpen: value }))}
                loading={loading && !dashboard}
                failed={Boolean(loadError) && !dashboard}
                searching={searches.buyerOpen.trim().length > 0}
                empty={dashboard !== null && dashboard.buyerOpen.items.length === 0}
              >
                {dashboard?.buyerOpen.items.map((row) => (
                  <OpenButton
                    key={`${row.recordKind}-${row.recordId}`}
                    row={row}
                    onOpen={openDestination}
                    side="buyer"
                  />
                ))}
              </DashboardCard>
              <DashboardCard
                title="Remaining balance"
                side="buyer"
                tone="remaining"
                search={searches.buyerRemaining}
                onSearch={(value) =>
                  setSearches((current) => ({ ...current, buyerRemaining: value }))
                }
                loading={loading && !dashboard}
                failed={Boolean(loadError) && !dashboard}
                searching={searches.buyerRemaining.trim().length > 0}
                empty={dashboard !== null && dashboard.buyerRemaining.items.length === 0}
              >
                {dashboard?.buyerRemaining.items.map((row) => (
                  <RemainingButton
                    key={row.billId}
                    row={row}
                    onOpen={openDestination}
                    side="buyer"
                  />
                ))}
              </DashboardCard>
              <DashboardCard
                title="Received payments"
                side="buyer"
                tone="settled"
                search={searches.buyerReceived}
                onSearch={(value) =>
                  setSearches((current) => ({ ...current, buyerReceived: value }))
                }
                loading={loading && !dashboard}
                failed={Boolean(loadError) && !dashboard}
                searching={searches.buyerReceived.trim().length > 0}
                empty={dashboard !== null && dashboard.buyerReceived.items.length === 0}
              >
                {dashboard?.buyerReceived.items.map((row) => (
                  <PaidButton key={row.billId} row={row} onOpen={openDestination} />
                ))}
              </DashboardCard>
            </div>
          </div>
          <div className={SIDE_WELL.farmer}>
            <div className="flex shrink-0 items-baseline justify-between gap-2">
              <h2 className="type-section flex items-center gap-2">
                <SideMark side="farmer" />
                Farmers
              </h2>
              <p className="type-meta">
                Distinct farmer bills:{" "}
                <span className="type-figure">{dashboard?.distinctFarmerBillCount ?? "—"}</span>
              </p>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-3">
              <DashboardCard
                title="Unpaid / unissued"
                side="farmer"
                tone="open"
                search={searches.farmerOpen}
                onSearch={(value) => setSearches((current) => ({ ...current, farmerOpen: value }))}
                loading={loading && !dashboard}
                failed={Boolean(loadError) && !dashboard}
                searching={searches.farmerOpen.trim().length > 0}
                empty={dashboard !== null && dashboard.farmerOpen.items.length === 0}
              >
                {dashboard?.farmerOpen.items.map((row) => (
                  <OpenButton
                    key={`${row.recordKind}-${row.recordId}`}
                    row={row}
                    onOpen={openDestination}
                    side="farmer"
                  />
                ))}
              </DashboardCard>
              <DashboardCard
                title="Remaining payable"
                side="farmer"
                tone="remaining"
                search={searches.farmerRemaining}
                onSearch={(value) =>
                  setSearches((current) => ({ ...current, farmerRemaining: value }))
                }
                loading={loading && !dashboard}
                failed={Boolean(loadError) && !dashboard}
                searching={searches.farmerRemaining.trim().length > 0}
                empty={dashboard !== null && dashboard.farmerRemaining.items.length === 0}
              >
                {dashboard?.farmerRemaining.items.map((row) => (
                  <RemainingButton
                    key={row.billId}
                    row={row}
                    onOpen={openDestination}
                    side="farmer"
                  />
                ))}
              </DashboardCard>
              <DashboardCard
                title="Paid to farmers"
                side="farmer"
                tone="settled"
                search={searches.farmerPaid}
                onSearch={(value) => setSearches((current) => ({ ...current, farmerPaid: value }))}
                loading={loading && !dashboard}
                failed={Boolean(loadError) && !dashboard}
                searching={searches.farmerPaid.trim().length > 0}
                empty={dashboard !== null && dashboard.farmerPaid.items.length === 0}
              >
                {dashboard?.farmerPaid.items.map((row) => (
                  <PaidButton key={row.billId} row={row} onOpen={openDestination} side="farmer" />
                ))}
              </DashboardCard>
            </div>
          </div>
        </div>

        <section
          className="shrink-0 overflow-hidden rounded-lg border border-border bg-bg-surface shadow-[0_1px_2px_rgb(16_47_70_/_0.04)]"
          aria-label="Recent bills"
        >
          <div className="flex items-baseline justify-between gap-2 border-b border-border bg-state-neutral-bg/50 px-3 py-1.5">
            <h2 className="type-card-title">Recent bills</h2>
            <p className="type-meta">Latest {RECENT_BILLS_VISIBLE} lines</p>
          </div>
          <Table className="text-sm">
            <TableHeader className="bg-state-neutral-bg/90">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="h-8 px-3 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Bill
                </TableHead>
                <TableHead className="h-8 px-3 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Buyer
                </TableHead>
                <TableHead className="h-8 px-3 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Farmer
                </TableHead>
                <TableHead className="h-8 px-3 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Vegetable
                </TableHead>
                <TableHead className="h-8 px-3 text-right text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Weight
                </TableHead>
                <TableHead className="h-8 px-3 text-right text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Bags
                </TableHead>
                <TableHead className="h-8 px-3 text-right text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Price
                </TableHead>
                <TableHead className="h-8 px-3 text-right text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Rent
                </TableHead>
                <TableHead className="h-8 px-3 text-right text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Total
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentLines.map((row) => (
                <RecentRow key={row.saleLineId} row={row} onOpen={openDestination} />
              ))}
            </TableBody>
          </Table>
          {loading && !dashboard ? <BillingStaffStateView state="loading" /> : null}
          {dashboard && dashboard.recentLines.items.length === 0 ? (
            <BillingStaffStateView state="empty" />
          ) : null}
        </section>

        <nav
          className="flex shrink-0 flex-wrap items-center gap-1.5 rounded-lg border border-border bg-bg-surface px-3 py-2 shadow-[0_1px_2px_rgb(16_47_70_/_0.04)]"
          aria-label={`${roleLabel} reports`}
        >
          <NavButton
            id="billing-staff-nav-reports"
            label="Reports"
            tone="secondary"
            active={activePopupType === "reports"}
            onClick={() => openDestination("reports", "billing-staff-nav-reports")}
          />
          <span aria-hidden="true" className="mx-1 hidden h-5 w-px bg-border sm:inline-block" />
          <div className="flex flex-wrap items-center gap-1">
            {REPORT_SHORTCUTS.map((shortcut) => (
              <NavButton
                key={shortcut.id}
                id={`billing-staff-report-${shortcut.id}`}
                label={shortcut.label}
                tone="toolbar"
                disabled={!reportsAuthorized}
                onClick={() =>
                  openDestination("reports", `billing-staff-report-${shortcut.id}`, {
                    reportType: shortcut.reportType,
                  })
                }
              />
            ))}
          </div>
        </nav>

        <Dialog
          open={popup.lifecycle !== "closed"}
          onOpenChange={(open) => {
            if (!open) {
              setPopup((current) =>
                applyBillingStaffShortcut(current, "close_layer", {
                  capabilities,
                  invokingControlId:
                    current.context?.invokingControlId ?? "billing-staff-nav-buyer_bill",
                  unsaved: unsavedRef.current,
                }),
              );
            }
          }}
        >
          <DialogContent
            data-testid="billing-staff-popup-frame"
            className="flex h-[calc(100vh-3rem)] max-h-[52rem] w-[calc(100vw-3rem)] max-w-[80rem] flex-col gap-3 overflow-hidden p-5"
            onEscapeKeyDown={(event) => {
              const top = popup.layers[popup.layers.length - 1];
              if (top === "inline" || top === "suggestion") {
                event.preventDefault();
                return;
              }
              // Primary Buyer Bill: clear an unfinished line (or dismiss the drop prompt) first.
              // Radix dismisses on document capture, so this must run here, not on window.
              // preventDefault stops Radix from closing; a second Esc takes the normal close path.
              if (
                top === "primary" &&
                popup.context?.popupType === "buyer_bill" &&
                popup.context.mode === "existing" &&
                escapeEntryRef.current?.() === true
              ) {
                event.preventDefault();
              }
            }}
          >
            <DensityProvider value="compact">
              <DialogHeader className="shrink-0 border-b border-border pb-2.5">
                <DialogTitle className="text-lg leading-7">
                  {popup.context ? POPUP_TITLES[popup.context.popupType] : roleLabel}
                </DialogTitle>
                <DialogDescription className="sr-only">
                  {popup.context?.mode === "existing"
                    ? "The dashboard stays open behind this popup."
                    : "This popup does not submit a financial change."}
                </DialogDescription>
              </DialogHeader>
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                {popup.context?.mode === "existing" && popup.lifecycle === "ready" ? (
                  renderExistingPanel(popup.context.popupType, popup.context, {
                    onUnsavedChange: (unsaved) => {
                      unsavedRef.current = unsaved;
                    },
                    onRegisterSaveClose: (handler) => {
                      saveCloseRef.current = handler;
                    },
                    onRegisterEscapeEntry: (handler) => {
                      escapeEntryRef.current = handler;
                    },
                    onDraftMutated: () => {
                      void refresh();
                    },
                    packageRulesEpoch,
                    onPackageRulesChanged: () => {
                      setPackageRulesEpoch((current) => current + 1);
                    },
                    onRequestClose: () => {
                      unsavedRef.current = false;
                      saveCloseRef.current = null;
                      setPopup(CLOSED_POPUP);
                    },
                    onOpenResaleBuyerBill: (input) => {
                      unsavedRef.current = false;
                      saveCloseRef.current = null;
                      invokingRef.current = "returns-open-resale-buyer-bill";
                      setPopup(
                        openPopup(CLOSED_POPUP, {
                          popupType: "buyer_bill",
                          mode: destinationMode("buyer_bill", capabilities),
                          invokingControlId: "returns-open-resale-buyer-bill",
                          partyId: input.buyerId,
                          billId: null,
                          draftId: null,
                          draftReference: null,
                          saleId: null,
                          saleLineId: null,
                          workingDate: dashboard?.workingDate ?? null,
                          saleType: "returned_stock_resale",
                          returnLotId: input.returnLotId,
                          resaleQuantityHundredths: input.resaleQuantityHundredths,
                          resaleUnitPricePerKgMinor: input.resaleUnitPricePerKgMinor,
                        }),
                      );
                    },
                    onOpenReports: (input) => {
                      unsavedRef.current = false;
                      saveCloseRef.current = null;
                      invokingRef.current = input.invokingControlId;
                      setPopup(
                        openPopup(CLOSED_POPUP, {
                          popupType: "reports",
                          mode: destinationMode("reports", capabilities),
                          invokingControlId: input.invokingControlId,
                          partyId: input.partyId ?? null,
                          billId: null,
                          draftId: null,
                          draftReference: null,
                          saleId: null,
                          saleLineId: null,
                          workingDate: dashboard?.workingDate ?? null,
                          reportType: input.reportType ?? null,
                          statementPartyKind: input.statementPartyKind ?? null,
                        }),
                      );
                    },
                  })
                ) : (
                  <PopupNotice popup={popup} />
                )}
              </div>
              {popup.guardMessage ? (
                <p className="shrink-0 text-sm text-state-error">{popup.guardMessage}</p>
              ) : null}
              {popup.context?.popupType !== "buyer_bill" ? (
                <div className="flex shrink-0 justify-end border-t border-border pt-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setPopup((current) =>
                        applyBillingStaffShortcut(current, "close_layer", {
                          capabilities,
                          invokingControlId:
                            current.context?.invokingControlId ?? "billing-staff-nav-buyer_bill",
                          unsaved: unsavedRef.current,
                        }),
                      )
                    }
                  >
                    Close
                  </Button>
                </div>
              ) : null}
            </DensityProvider>
          </DialogContent>
        </Dialog>
      </section>
    </PartyLayerContext.Provider>
  );
}

const ROW_BUTTON_CLASS =
  "group w-full rounded-lg border border-border bg-bg-surface px-2.5 py-2 text-left text-sm shadow-[0_1px_1px_rgba(15,23,42,0.03)] transition-[color,background-color,border-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:border-accent-primary/40 hover:bg-bg-selected hover:shadow-[0_2px_6px_rgba(15,23,42,0.06)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1";

type DashboardSide = "buyer" | "farmer";
type DashboardTone = "open" | "remaining" | "settled";

/** Pale brand wash so the two sides read apart before any card title. */
const SIDE_WELL: Record<DashboardSide, string> = {
  buyer:
    "flex min-h-0 flex-col gap-2 rounded-lg border border-border bg-[color-mix(in_srgb,var(--bg-navigation)_7%,var(--bg-base))] p-2.5",
  farmer:
    "flex min-h-0 flex-col gap-2 rounded-lg border border-border bg-[color-mix(in_srgb,var(--brand-leaf)_8%,var(--bg-base))] p-2.5",
};

const SIDE_EDGE: Record<DashboardSide, string> = {
  buyer: "border-l-[3px] [border-left-color:var(--bg-navigation)]",
  farmer: "border-l-[3px] [border-left-color:var(--brand-leaf)]",
};

/** Status wash plus a title color that beats `type-card-title`. Unpaid stays amber, never red. */
const TONE_BAND: Record<DashboardTone, string> = {
  open: "bg-state-warning-bg [&_h3]:text-state-warning",
  remaining: "bg-state-info-bg [&_h3]:text-state-info",
  settled: "bg-state-success-bg [&_h3]:text-state-success",
};

function SideMark({ side }: { side: DashboardSide }) {
  return (
    <span
      aria-hidden
      className={
        side === "buyer"
          ? "size-2.5 shrink-0 rounded-sm bg-bg-navigation"
          : "size-2.5 shrink-0 rounded-sm bg-brand-leaf"
      }
    />
  );
}

function blankToUndefined(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

function DashboardRowContent({
  partyShortCode,
  documentNumber,
}: {
  partyShortCode: string;
  documentNumber?: string | null;
}) {
  return (
    <span className="flex w-full items-center justify-between gap-2">
      <span className="inline-flex shrink-0 items-center rounded-sm bg-state-neutral-bg px-1.5 py-0.5 text-xs font-semibold tracking-wide text-text-primary transition-colors in-data-[tone=open]:bg-state-warning-bg in-data-[tone=remaining]:bg-state-info-bg in-data-[tone=settled]:bg-state-success-bg group-hover:bg-bg-selected">
        {partyShortCode}
      </span>
      {documentNumber ? (
        <>
          {" "}
          <span className="min-w-0 truncate font-mono text-sm font-semibold tabular-nums text-text-primary">
            {documentNumber}
          </span>
        </>
      ) : null}
    </span>
  );
}

function DashboardCard({
  title,
  side,
  tone,
  search,
  onSearch,
  loading,
  failed,
  searching,
  empty,
  children,
}: {
  title: string;
  side: DashboardSide;
  tone: DashboardTone;
  search: string;
  onSearch: (value: string) => void;
  loading: boolean;
  failed: boolean;
  searching: boolean;
  empty: boolean;
  children: ReactNode;
}) {
  return (
    <section
      data-side={side}
      data-tone={tone}
      className={`flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-bg-surface ${SIDE_EDGE[side]}`}
    >
      <div className={`shrink-0 px-2.5 py-1.5 ${TONE_BAND[tone]}`}>
        <h3 className="type-card-title">{title}</h3>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 p-2.5">
        <Input
          aria-label={`${title} search`}
          value={search}
          placeholder="Short code or bill"
          onChange={(event) => onSearch(event.target.value)}
          className="h-8 shrink-0 rounded-sm px-2 py-1 text-sm font-medium"
        />
        <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto">
          {loading ? <BillingStaffStateView state="loading" /> : null}
          {failed ? <BillingStaffStateView state="error" /> : null}
          {!loading && !failed && empty ? (
            <BillingStaffStateView state={searching ? "no_match" : "empty"} />
          ) : null}
          {children}
        </div>
      </div>
    </section>
  );
}

function PaidButton({
  row,
  onOpen,
  side = "buyer",
}: {
  row: BillingStaffPaidRow;
  side?: "buyer" | "farmer";
  onOpen: (
    popupType: BillingStaffPopupType,
    controlId: string,
    context: Partial<PopupContext>,
  ) => void;
}) {
  const controlId = `billing-staff-row-${row.billId}-paid`;
  return (
    <button
      id={controlId}
      type="button"
      className={ROW_BUTTON_CLASS}
      onClick={() =>
        onOpen(side === "buyer" ? "buyer_bill" : "farmer_bill", controlId, {
          partyId: row.partyId,
          billId: row.billId,
        })
      }
    >
      <DashboardRowContent partyShortCode={row.partyShortCode} documentNumber={row.billNumber} />
    </button>
  );
}

function RemainingButton({
  row,
  side,
  onOpen,
}: {
  row: BillingStaffRemainingRow;
  side: "buyer" | "farmer";
  onOpen: (
    popupType: BillingStaffPopupType,
    controlId: string,
    context: Partial<PopupContext>,
  ) => void;
}) {
  const controlId = `billing-staff-row-${row.billId}-remaining`;
  return (
    <button
      id={controlId}
      type="button"
      className={ROW_BUTTON_CLASS}
      onClick={() =>
        onOpen(side === "buyer" ? "buyer_bill" : "farmer_bill", controlId, {
          partyId: row.partyId,
          billId: row.billId,
        })
      }
    >
      <DashboardRowContent partyShortCode={row.partyShortCode} documentNumber={row.billNumber} />
    </button>
  );
}

function OpenButton({
  row,
  side,
  onOpen,
}: {
  row: BillingStaffOpenRow;
  side: "buyer" | "farmer";
  onOpen: (
    popupType: BillingStaffPopupType,
    controlId: string,
    context: Partial<PopupContext>,
  ) => void;
}) {
  const controlId = `billing-staff-row-${row.recordId}`;
  const documentNumber = row.billNumber ?? row.draftReference;
  return (
    <button
      id={controlId}
      type="button"
      className={ROW_BUTTON_CLASS}
      onClick={() =>
        onOpen(side === "buyer" ? "buyer_bill" : "farmer_bill", controlId, {
          partyId: row.partyId,
          billId: row.recordKind === "unpaid_bill" ? row.recordId : null,
          draftId: side === "buyer" && row.recordKind === "draft" ? row.recordId : null,
          draftReference:
            side === "buyer" && row.recordKind === "draft" && row.draftReference !== row.recordId
              ? row.draftReference
              : null,
          saleLineId: row.recordKind === "unissued_entitlement" ? row.recordId : null,
          workingDate: side === "farmer" ? row.businessDate : undefined,
        })
      }
    >
      <DashboardRowContent partyShortCode={row.partyShortCode} documentNumber={documentNumber} />
    </button>
  );
}

function RecentRow({
  row,
  onOpen,
}: {
  row: BillingStaffRecentLine;
  onOpen: (
    popupType: BillingStaffPopupType,
    controlId: string,
    context: Partial<PopupContext>,
  ) => void;
}) {
  const controlId = `billing-staff-line-${row.saleLineId}`;
  return (
    <TableRow className="border-border/70 transition-colors hover:bg-bg-selected/60">
      <TableCell className="h-8 px-3">
        <button
          id={controlId}
          type="button"
          className="font-mono text-[13px] font-semibold text-text-primary tabular-nums underline-offset-2 hover:text-accent-primary hover:underline"
          onClick={() =>
            onOpen("buyer_bill", controlId, {
              partyId: row.buyerId,
              billId: row.billId,
              saleId: row.saleId,
              saleLineId: row.saleLineId,
            })
          }
        >
          {row.billNumber ?? row.draftReference ?? row.saleId}
        </button>
      </TableCell>
      <TableCell className="h-8 px-3">
        <span className="inline-flex items-center rounded-sm bg-[color-mix(in_srgb,var(--bg-navigation)_9%,var(--bg-surface))] px-1.5 py-0.5 text-xs font-semibold tracking-wide text-text-primary">
          {row.buyerShortCode}
        </span>
      </TableCell>
      <TableCell className="h-8 px-3">
        {row.farmerShortCode ? (
          <span className="inline-flex items-center rounded-sm bg-[color-mix(in_srgb,var(--brand-leaf)_10%,var(--bg-surface))] px-1.5 py-0.5 text-xs font-semibold tracking-wide text-text-primary">
            {row.farmerShortCode}
          </span>
        ) : (
          <span className="text-text-muted">—</span>
        )}
      </TableCell>
      <TableCell className="h-8 px-3 font-medium text-text-muted">{row.vegetableCode}</TableCell>
      <TableCell className="h-8 px-3 text-right tabular-nums">
        {row.weightHundredths === null ? (
          <span className="text-xs text-text-muted">Unavailable</span>
        ) : (
          row.weightHundredths
        )}
      </TableCell>
      <TableCell className="h-8 px-3 text-right tabular-nums">{row.packageCount}</TableCell>
      <TableCell className="h-8 px-3 text-right tabular-nums">
        {row.pricePerKgMinor === null ? (
          <span className="text-xs text-text-muted">Unavailable</span>
        ) : (
          formatDashboardMoney(row.pricePerKgMinor)
        )}
      </TableCell>
      <TableCell className="h-8 px-3 text-right tabular-nums">
        {row.rentSupported ? (
          formatDashboardMoney(row.packagingRentMinor)
        ) : (
          <span className="text-xs text-text-muted">Unavailable</span>
        )}
      </TableCell>
      <TableCell className="type-figure h-8 px-3 text-right">
        {row.lineTotalMinor === null ? (
          <span className="text-xs font-normal text-text-muted">Unavailable</span>
        ) : (
          formatDashboardMoney(row.lineTotalMinor)
        )}
      </TableCell>
    </TableRow>
  );
}

function ThemeToggleButton({ theme, onToggle }: { theme: BillingTheme; onToggle: () => void }) {
  const isDark = theme === "dark";
  const label = isDark ? "Switch to light theme" : "Switch to dark theme";
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            id="billing-staff-theme-toggle"
            type="button"
            aria-label={label}
            aria-pressed={isDark}
            onClick={onToggle}
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-sm border border-border bg-state-neutral-bg text-text-primary transition-colors hover:bg-bg-selected focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-focus-gap"
          >
            {isDark ? (
              <Sun aria-hidden="true" className="size-4" />
            ) : (
              <Moon aria-hidden="true" className="size-4" />
            )}
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          <p className="font-semibold">{label}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

type NavButtonTone = "primary" | "secondary" | "toolbar" | "outline";

function NavButton({
  id,
  label,
  onClick,
  disabled = false,
  tone = "outline",
  active = false,
}: {
  id: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: NavButtonTone;
  active?: boolean;
}) {
  const shortcut = /^(F\d{1,2}) (.+)$/.exec(label);
  const variant = tone === "primary" ? "default" : tone === "toolbar" ? "ghost" : "outline";
  const toneClass =
    tone === "primary"
      ? "h-8 gap-1.5 rounded-md px-2.5 text-[13px] font-semibold shadow-[0_1px_2px_rgb(16_47_70_/_0.14)] active:translate-y-px"
      : tone === "secondary"
        ? active
          ? "h-8 gap-1.5 rounded-md border-accent-primary/40 bg-bg-selected px-2.5 text-[13px] font-semibold text-text-primary active:translate-y-px"
          : "h-8 gap-1.5 rounded-md border-[color-mix(in_srgb,var(--bg-navigation)_22%,var(--border-default))] bg-[color-mix(in_srgb,var(--bg-navigation)_8%,var(--bg-surface))] px-2.5 text-[13px] font-semibold text-text-primary hover:bg-[color-mix(in_srgb,var(--bg-navigation)_13%,var(--bg-surface))] active:translate-y-px"
        : tone === "toolbar"
          ? active
            ? "h-8 gap-1.5 rounded-md border border-accent-primary/35 bg-bg-selected px-2 text-[13px] font-semibold text-text-primary active:translate-y-px"
            : "h-8 gap-1.5 rounded-md border border-transparent px-2 text-[13px] font-medium text-text-primary hover:border-border hover:bg-bg-selected active:translate-y-px"
          : "gap-1.5 font-medium";
  const kbdClass =
    tone === "primary"
      ? "type-kbd border-white/25 bg-white/15 text-white"
      : tone === "secondary"
        ? "type-kbd border-[color-mix(in_srgb,var(--bg-navigation)_20%,var(--border-default))] bg-bg-surface/90 text-text-primary"
        : "type-kbd";

  return (
    <Button
      id={id}
      type="button"
      size="xs"
      variant={variant}
      aria-pressed={active || undefined}
      className={toneClass}
      onClick={onClick}
      disabled={disabled}
    >
      {shortcut ? (
        <>
          <span className={kbdClass}>{shortcut[1]}</span>
          <span>{` ${shortcut[2]}`}</span>
        </>
      ) : (
        label
      )}
    </Button>
  );
}

function PopupNotice({ popup }: { popup: PopupState }) {
  if (popup.lifecycle === "loading" || popup.lifecycle === "opening") {
    return <BillingStaffStateView state="loading" />;
  }
  if (popup.context?.mode === "forbidden" || popup.lifecycle === "forbidden") {
    return <BillingStaffStateView state="forbidden" />;
  }
  if (popup.lifecycle === "stale") {
    return <BillingStaffStateView state="stale" />;
  }
  if (popup.lifecycle === "error") {
    return <BillingStaffStateView state="error" />;
  }
  const context = popup.context;
  return (
    <div className="space-y-2">
      <BillingStaffStateView state="unimplemented" />
      {context ? (
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <ContextItem label="Bill id" value={context.billId} />
          <ContextItem label="Draft" value={context.draftReference ?? context.draftId} />
          <ContextItem label="Sale id" value={context.saleId} />
          <ContextItem label="Sale line id" value={context.saleLineId} />
          <ContextItem label="Party id" value={context.partyId} />
        </dl>
      ) : null}
    </div>
  );
}

function ContextItem({ label, value }: { label: string; value: string | null }) {
  if (value === null) {
    return null;
  }
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-mono text-xs">{value}</dd>
    </div>
  );
}
