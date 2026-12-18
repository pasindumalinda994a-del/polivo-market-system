import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  billingStaffDashboardResponseSchema,
  type BillingStaffDashboardQuery,
  type BillingStaffDashboardResponse,
  type BillingStaffOpenRow,
  type BillingStaffPaidRow,
  type BillingStaffAdvanceRow,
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@polivo/ui";
import { ChevronLeft, ChevronRight, Moon, Plus, Sun, X } from "lucide-react";

import { AccountMenu, roleLabelFor } from "../shell/AccountMenu";
import { HeaderStatusIcon } from "../shell/HeaderStatusIcon";
import { formatClockTime, useClock } from "../shell/use-clock";
import { createBillingStaffShortcutListener } from "./billing-staff-shortcuts";
import { BillingStaffStateView } from "./BillingStaffStateView";
import {
  isEditableKeyboardTarget,
  resolveSectionStep,
  sectionFromFocusTarget,
  type WorkspaceSection,
} from "./billing-workspace-keyboard";
import {
  EMPTY_BILL_WORKSPACE,
  activateBillTab,
  activeBillTab,
  closeBillTab,
  openBillDocument,
  setBillTabUnsaved,
  stepBillTab,
  updateBillTabContext,
  type BillWorkspaceState,
} from "./billing-workspace-tabs";
import { stepIsoDate } from "./buyer-bill-draft";
import {
  applyBillingStaffShortcut,
  CLOSED_POPUP,
  destinationMode,
  markPopupReady,
  openPopup,
  closeDeepestLayer,
  type BillingStaffPopupType,
  type PopupContext,
  type PopupLayerKind,
  type PopupState,
} from "./popup-controller";
import { REPORT_SHORTCUTS, canViewFinancialReports } from "./reports-statements";
import { PartyLayerContext, type PartyExtraLayer } from "./party-layer-context";
import { mapCloudSyncStatus, mapLocalBillingAvailability } from "./status-presentation";

const REFRESH_MS = 10_000;
/** Buyer/farmer list panes: compact on laptop, full width on large monitors (1920px+). */
const SIDE_PANE_WIDTH = "w-[13.5rem] shrink-0 min-[1920px]:w-[20rem]";
const BILLING_THEME_STORAGE_KEY = "polivo.billing.theme";

type BillingTheme = "light" | "dark";
type BuyerListTab = "drafts" | "remaining" | "received";
type FarmerListTab = "unpaid" | "remaining" | "paid";
type WorkspaceDateFilter = { mode: "today" } | { mode: "date"; date: string } | { mode: "all" };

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

const BUYER_LIST_TABS: {
  id: BuyerListTab;
  label: string;
  shortLabel: string;
  tone: DashboardTone;
  searchKey: CardKey;
}[] = [
  {
    id: "drafts",
    label: "Working bills",
    shortLabel: "Draft",
    tone: "open",
    searchKey: "buyerOpen",
  },
  {
    id: "remaining",
    label: "Credit",
    shortLabel: "Credit",
    tone: "remaining",
    searchKey: "buyerRemaining",
  },
  {
    id: "received",
    label: "Completed",
    shortLabel: "Complete",
    tone: "settled",
    searchKey: "buyerReceived",
  },
];

const FARMER_LIST_TABS: {
  id: FarmerListTab;
  label: string;
  shortLabel: string;
  tone: DashboardTone;
  searchKey: CardKey;
}[] = [
  { id: "unpaid", label: "Unpaid", shortLabel: "Unpaid", tone: "open", searchKey: "farmerOpen" },
  {
    id: "remaining",
    label: "Advances",
    shortLabel: "Advance",
    tone: "remaining",
    searchKey: "farmerRemaining",
  },
  { id: "paid", label: "Paid", shortLabel: "Paid", tone: "settled", searchKey: "farmerPaid" },
];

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
    const path = parsed.error.issues[0]?.path;
    const where = path === undefined || path.length === 0 ? "response" : path.map(String).join(".");
    return {
      ok: false,
      code: "INVALID",
      message: `Dashboard response did not match the contract at ${where}.`,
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

function stepListTabId<T extends string>(
  tabs: readonly { id: T }[],
  current: T,
  direction: "prev" | "next",
): T {
  const index = tabs.findIndex((tab) => tab.id === current);
  if (index < 0 || tabs.length === 0) {
    return current;
  }
  const nextIndex =
    direction === "next" ? (index + 1) % tabs.length : (index + tabs.length - 1) % tabs.length;
  return tabs[nextIndex]?.id ?? current;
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
      /** When Ctrl+←/→ lands on middle, focus the bill's primary entry field (e.g. Farmer short code). */
      onRegisterEntryFocus: (handler: (() => void) | null) => void;
      onDraftMutated: () => void;
      onRequestClose: () => void;
      /** Keep Open bills tab label in sync (party code / draft ref / bill id). */
      onBillTabMetaChange: (
        patch: Partial<
          Pick<PopupContext, "partyId" | "partyShortCode" | "draftReference" | "draftId" | "billId">
        >,
      ) => void;
      /** After Shift with a selected party: focus the matching side list. */
      onShiftToSideList: (side: "buyer" | "farmer") => void;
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
  const [dateFilter, setDateFilter] = useState<WorkspaceDateFilter>({ mode: "today" });
  const [dashboard, setDashboard] = useState<BillingStaffDashboardResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [loading, setLoading] = useState(true);
  const [readiness, setReadiness] = useState<ReadinessResult | null>(null);
  const [sync, setSync] = useState<SyncSnapshot>(null);
  const [popup, setPopup] = useState<PopupState>(CLOSED_POPUP);
  const [billWorkspace, setBillWorkspace] = useState<BillWorkspaceState>(EMPTY_BILL_WORKSPACE);
  const [packageRulesEpoch, setPackageRulesEpoch] = useState(0);
  const [focusedSection, setFocusedSection] = useState<WorkspaceSection>("workspace");
  const [buyerListTab, setBuyerListTab] = useState<BuyerListTab>("drafts");
  const [farmerListTab, setFarmerListTab] = useState<FarmerListTab>("unpaid");
  const [buyerSelectedIndex, setBuyerSelectedIndex] = useState(0);
  const [farmerSelectedIndex, setFarmerSelectedIndex] = useState(0);
  const [tabLayers, setTabLayers] = useState<PopupLayerKind[]>(["primary"]);
  const searchesRef = useRef(searches);
  const dateFilterRef = useRef(dateFilter);
  const isFirstSearchEffectRef = useRef(true);
  const requestId = useRef(0);
  const invokingRef = useRef<string | null>(null);
  const identityEscapeRef = useRef<((layer: PartyExtraLayer) => void) | null>(null);
  const identityLayerOwnerRef = useRef<string | null>(null);
  const identityEscapeOwnerRef = useRef<string | null>(null);
  const unsavedRef = useRef(false);
  const tabUnsavedRef = useRef<Record<string, boolean>>({});
  const saveCloseRef = useRef<(() => Promise<boolean>) | null>(null);
  const escapeEntryRef = useRef<(() => boolean) | null>(null);
  const billEntryFocusRef = useRef<(() => void) | null>(null);
  const popupOpenRef = useRef(false);
  const billWorkspaceRef = useRef(billWorkspace);
  const focusedSectionRef = useRef(focusedSection);
  const buyerListTabRef = useRef(buyerListTab);
  const farmerListTabRef = useRef(farmerListTab);
  const buyerSelectedIndexRef = useRef(buyerSelectedIndex);
  const farmerSelectedIndexRef = useRef(farmerSelectedIndex);
  const buyerSelectedControlIdRef = useRef<string | null>(null);
  const farmerSelectedControlIdRef = useRef<string | null>(null);
  const buyerPaneRef = useRef<HTMLElement | null>(null);
  const farmerPaneRef = useRef<HTMLElement | null>(null);
  const workspacePaneRef = useRef<HTMLElement | null>(null);
  const panesRootRef = useRef<HTMLDivElement | null>(null);
  const dashboardRef = useRef(dashboard);

  popupOpenRef.current = popup.lifecycle !== "closed";
  billWorkspaceRef.current = billWorkspace;
  focusedSectionRef.current = focusedSection;
  buyerListTabRef.current = buyerListTab;
  farmerListTabRef.current = farmerListTab;
  buyerSelectedIndexRef.current = buyerSelectedIndex;
  farmerSelectedIndexRef.current = farmerSelectedIndex;
  dashboardRef.current = dashboard;

  const partyLayers = useMemo(
    () => ({
      setLayer(layer: PartyExtraLayer | null, ownerId: string) {
        if (popupOpenRef.current) {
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
          return;
        }
        if (layer === null) {
          if (identityLayerOwnerRef.current !== ownerId) {
            return;
          }
          identityLayerOwnerRef.current = null;
          setTabLayers((current) => current.filter((item) => item === "primary"));
          return;
        }
        identityLayerOwnerRef.current = ownerId;
        setTabLayers(["primary", layer]);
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
  dateFilterRef.current = dateFilter;

  async function refresh() {
    const current = requestId.current + 1;
    requestId.current = current;
    const activeDateFilter = dateFilterRef.current;
    const businessDate: BillingStaffDashboardQuery["businessDate"] =
      activeDateFilter.mode === "today"
        ? "today"
        : activeDateFilter.mode === "date"
          ? activeDateFilter.date
          : undefined;
    const query: BillingStaffDashboardQuery = {
      limit: 20,
      businessDate,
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
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateFilter, canViewSync]);

  useEffect(() => {
    if (isFirstSearchEffectRef.current) {
      isFirstSearchEffectRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void refresh();
    }, 200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searches]);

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

  function buildBillContext(
    popupType: "buyer_bill" | "farmer_bill",
    controlId: string,
    context: Partial<PopupContext> = {},
  ): PopupContext {
    return {
      popupType,
      mode: destinationMode(popupType, capabilities, { isLocalOwner }),
      invokingControlId: controlId,
      partyId: context.partyId ?? null,
      partyShortCode: context.partyShortCode ?? null,
      billId: context.billId ?? null,
      draftId: context.draftId ?? null,
      draftReference: context.draftReference ?? null,
      saleId: context.saleId ?? null,
      saleLineId: context.saleLineId ?? null,
      paymentId: context.paymentId ?? null,
      workingDate: context.workingDate ?? dashboardRef.current?.workingDate ?? null,
      saleType: context.saleType ?? null,
      returnLotId: context.returnLotId ?? null,
      resaleQuantityHundredths: context.resaleQuantityHundredths ?? null,
      resaleUnitPricePerKgMinor: context.resaleUnitPricePerKgMinor ?? null,
      reportType: context.reportType ?? null,
      statementPartyKind: context.statementPartyKind ?? null,
    };
  }

  function focusSideListPane(side: "buyer" | "farmer", controlId?: string | null) {
    const pane = side === "buyer" ? buyerPaneRef.current : farmerPaneRef.current;
    if (!pane) {
      return;
    }
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      !pane.contains(active) &&
      isEditableKeyboardTarget(active)
    ) {
      active.blur();
    }
    const byId = controlId ? document.getElementById(controlId) : null;
    const selected =
      byId instanceof HTMLElement
        ? byId
        : pane.querySelector<HTMLElement>('[aria-selected="true"]');
    if (selected) {
      selected.focus();
      if (typeof selected.scrollIntoView === "function") {
        selected.scrollIntoView({ block: "nearest" });
      }
      return;
    }
    pane.focus();
  }

  function focusWorkspaceChrome() {
    setFocusedSection("workspace");
    window.setTimeout(() => {
      billEntryFocusRef.current?.();
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        workspacePaneRef.current?.contains(active) &&
        active !== workspacePaneRef.current
      ) {
        return;
      }
      const activeTabId = billWorkspaceRef.current.activeTabId;
      if (activeTabId) {
        const tabButton = document.getElementById(`billing-bill-tab-${activeTabId}`);
        if (tabButton instanceof HTMLElement) {
          tabButton.focus();
          return;
        }
      }
      workspacePaneRef.current?.focus();
    }, 0);
  }

  function shiftToSideList(side: "buyer" | "farmer") {
    setFocusedSection(side);
    if (side === "buyer") {
      setBuyerListTab("drafts");
      setBuyerSelectedIndex(0);
    } else {
      setFarmerListTab("unpaid");
      setFarmerSelectedIndex(0);
    }
    // Defer past bill popup focus effects so the side row keeps keyboard focus.
    window.setTimeout(() => {
      const rows =
        side === "buyer"
          ? buyerRowsForTab(dashboardRef.current, "drafts")
          : farmerRowsForTab(dashboardRef.current, "unpaid");
      const first = rows[0] ?? null;
      if (side === "buyer") {
        buyerSelectedControlIdRef.current = first?.controlId ?? null;
      } else {
        farmerSelectedControlIdRef.current = first?.controlId ?? null;
      }
      focusSideListPane(side, first?.controlId ?? null);
    }, 0);
  }

  /** Ctrl section cycle keeps the list tab and row the operator was using. */
  function focusSideSection(side: "buyer" | "farmer") {
    setFocusedSection(side);
    window.setTimeout(() => {
      const rows =
        side === "buyer"
          ? buyerRowsForTab(dashboardRef.current, buyerListTabRef.current)
          : farmerRowsForTab(dashboardRef.current, farmerListTabRef.current);
      const selectedIndex =
        side === "buyer" ? buyerSelectedIndexRef.current : farmerSelectedIndexRef.current;
      const index = Math.min(selectedIndex, Math.max(0, rows.length - 1));
      const controlId =
        rows[index]?.controlId ??
        (side === "buyer" ? buyerSelectedControlIdRef.current : farmerSelectedControlIdRef.current);
      if (side === "buyer") {
        setBuyerSelectedIndex(index);
        buyerSelectedControlIdRef.current = controlId;
      } else {
        setFarmerSelectedIndex(index);
        farmerSelectedControlIdRef.current = controlId;
      }
      focusSideListPane(side, controlId);
    }, 0);
  }

  function shiftSectionCycle(
    from: WorkspaceSection = focusedSectionRef.current,
    direction: "prev" | "next" = "next",
  ) {
    const next = resolveSectionStep(from, direction);
    if (next === "buyer") {
      focusSideSection("buyer");
      return;
    }
    if (next === "farmer") {
      focusSideSection("farmer");
      return;
    }
    focusWorkspaceChrome();
  }

  function openBillTab(
    kind: "buyer_bill" | "farmer_bill",
    controlId: string,
    context: Partial<PopupContext> = {},
    options: { forceNew?: boolean } = {},
  ) {
    if (popupOpenRef.current) {
      return;
    }
    const mode = destinationMode(kind, capabilities, { isLocalOwner });
    if (mode !== "existing") {
      setPopup(
        openPopup(CLOSED_POPUP, {
          ...buildBillContext(kind, controlId, context),
          mode,
        }),
      );
      return;
    }
    invokingRef.current = controlId;
    setFocusedSection("workspace");
    setTabLayers(["primary"]);
    setBillWorkspace((current) =>
      openBillDocument(current, {
        kind,
        context: buildBillContext(kind, controlId, context),
        forceNew: options.forceNew,
      }),
    );
    focusWorkspaceChrome();
  }

  function openOverlayDestination(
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
        paymentId: context.paymentId ?? null,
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

  function openDestination(
    popupType: BillingStaffPopupType,
    controlId: string,
    context: Partial<PopupContext> = {},
  ) {
    if (popupType === "buyer_bill" || popupType === "farmer_bill") {
      openBillTab(popupType, controlId, context);
      return;
    }
    openOverlayDestination(popupType, controlId, context);
  }

  const openBillTabRef = useRef(openBillTab);
  openBillTabRef.current = openBillTab;
  const tabLayersRef = useRef(tabLayers);
  tabLayersRef.current = tabLayers;

  useEffect(() => {
    const listener = createBillingStaffShortcutListener((action) => {
      if (action === "buyer_bill") {
        openBillTabRef.current(
          "buyer_bill",
          "billing-staff-nav-buyer_bill",
          {},
          { forceNew: true },
        );
        return;
      }
      if (action === "farmer_bill") {
        openBillTabRef.current(
          "farmer_bill",
          "billing-staff-nav-farmer_bill",
          {},
          { forceNew: true },
        );
        return;
      }
      if (action === "close_layer" && !popupOpenRef.current) {
        const layers = tabLayersRef.current;
        const top = layers[layers.length - 1];
        if (top === "inline" || top === "suggestion") {
          identityEscapeRef.current?.(top);
          setTabLayers((current) => current.filter((item) => item === "primary"));
          return;
        }
        const active = activeBillTab(billWorkspaceRef.current);
        if (
          active &&
          (active.kind === "buyer_bill" || active.kind === "farmer_bill") &&
          active.context.mode === "existing" &&
          escapeEntryRef.current?.() === true
        ) {
          return;
        }
        if (active) {
          const unsaved = tabUnsavedRef.current[active.id] === true;
          setBillWorkspace((current) =>
            closeBillTab(
              {
                ...current,
                tabs: current.tabs.map((tab) => (tab.id === active.id ? { ...tab, unsaved } : tab)),
              },
              active.id,
            ),
          );
          setTabLayers(["primary"]);
        }
        return;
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
          context: { workingDate: dashboardRef.current?.workingDate ?? null },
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
  }, [capabilities]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (popupOpenRef.current) {
        return;
      }
      if (event.key === "Escape") {
        return;
      }

      // Ctrl+← / Ctrl+→ cycle Buyer ↔ workspace ↔ Farmer (avoids Windows Sticky Keys from bare Shift).
      // Still runs when focus is in a bill INPUT so operators can leave the middle pane after typing.
      if (
        (event.key === "ArrowLeft" || event.key === "ArrowRight") &&
        event.ctrlKey &&
        !event.altKey &&
        !event.metaKey
      ) {
        event.preventDefault();
        shiftSectionCycle(focusedSectionRef.current, event.key === "ArrowLeft" ? "prev" : "next");
        return;
      }

      const section = focusedSectionRef.current;

      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        if (event.ctrlKey || event.metaKey || event.altKey) {
          return;
        }
        if (isEditableKeyboardTarget(event.target)) {
          return;
        }
        const direction = event.key === "ArrowLeft" ? "prev" : "next";
        if (section === "buyer") {
          event.preventDefault();
          setBuyerListTab((current) => stepListTabId(BUYER_LIST_TABS, current, direction));
          return;
        }
        if (section === "farmer") {
          event.preventDefault();
          setFarmerListTab((current) => stepListTabId(FARMER_LIST_TABS, current, direction));
          return;
        }
        if (section === "workspace") {
          if (billWorkspaceRef.current.tabs.length === 0) {
            return;
          }
          event.preventDefault();
          setTabLayers(["primary"]);
          setBillWorkspace((current) => stepBillTab(current, direction));
          focusWorkspaceChrome();
        }
        return;
      }

      if (section !== "buyer" && section !== "farmer") {
        return;
      }
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown" && event.key !== "Enter") {
        return;
      }
      if (isEditableKeyboardTarget(event.target) && event.key !== "Enter") {
        if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          return;
        }
      }

      const dash = dashboardRef.current;
      const rows =
        section === "buyer"
          ? buyerRowsForTab(dash, buyerListTabRef.current)
          : farmerRowsForTab(dash, farmerListTabRef.current);
      if (rows.length === 0) {
        return;
      }

      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        const setter = section === "buyer" ? setBuyerSelectedIndex : setFarmerSelectedIndex;
        const currentIndex =
          section === "buyer" ? buyerSelectedIndexRef.current : farmerSelectedIndexRef.current;
        const delta = event.key === "ArrowUp" ? -1 : 1;
        const next = Math.max(0, Math.min(rows.length - 1, currentIndex + delta));
        setter(next);
        const row = rows[next];
        if (row) {
          if (section === "buyer") {
            buyerSelectedControlIdRef.current = row.controlId;
          } else {
            farmerSelectedControlIdRef.current = row.controlId;
          }
          window.setTimeout(() => {
            focusSideListPane(section, row.controlId);
          }, 0);
        }
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        const index =
          section === "buyer" ? buyerSelectedIndexRef.current : farmerSelectedIndexRef.current;
        const row = rows[Math.max(0, Math.min(rows.length - 1, index))];
        if (!row) {
          return;
        }
        openListedBill(section, row);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const root = panesRootRef.current;
    if (!root) {
      return;
    }
    function onFocusIn(event: FocusEvent) {
      const section = sectionFromFocusTarget(event.target);
      if (section) {
        setFocusedSection(section);
      }
    }
    root.addEventListener("focusin", onFocusIn);
    return () => root.removeEventListener("focusin", onFocusIn);
  }, []);

  useEffect(() => {
    setBuyerSelectedIndex(0);
    buyerSelectedControlIdRef.current = null;
  }, [buyerListTab]);

  useEffect(() => {
    setFarmerSelectedIndex(0);
    farmerSelectedControlIdRef.current = null;
  }, [farmerListTab]);

  useEffect(() => {
    const rows = buyerRowsForTab(dashboard, buyerListTab);
    if (rows.length === 0) {
      setBuyerSelectedIndex(0);
      buyerSelectedControlIdRef.current = null;
      return;
    }
    const selectedId = buyerSelectedControlIdRef.current;
    if (selectedId) {
      const index = rows.findIndex((row) => row.controlId === selectedId);
      if (index >= 0) {
        setBuyerSelectedIndex(index);
        return;
      }
    }
    setBuyerSelectedIndex((current) => {
      const next = Math.min(current, rows.length - 1);
      buyerSelectedControlIdRef.current = rows[next]?.controlId ?? null;
      return next;
    });
  }, [dashboard?.buyerOpen, dashboard?.buyerRemaining, dashboard?.buyerReceived, buyerListTab]);

  useEffect(() => {
    const rows = farmerRowsForTab(dashboard, farmerListTab);
    if (rows.length === 0) {
      setFarmerSelectedIndex(0);
      farmerSelectedControlIdRef.current = null;
      return;
    }
    const selectedId = farmerSelectedControlIdRef.current;
    if (selectedId) {
      const index = rows.findIndex((row) => row.controlId === selectedId);
      if (index >= 0) {
        setFarmerSelectedIndex(index);
        return;
      }
    }
    setFarmerSelectedIndex((current) => {
      const next = Math.min(current, rows.length - 1);
      farmerSelectedControlIdRef.current = rows[next]?.controlId ?? null;
      return next;
    });
  }, [dashboard?.farmerOpen, dashboard?.farmerAdvances, dashboard?.farmerPaid, farmerListTab]);

  function openListedBill(side: "buyer" | "farmer", row: ListedBillRow) {
    if (row.kind === "open") {
      openDestination(side === "buyer" ? "buyer_bill" : "farmer_bill", row.controlId, {
        partyId: row.partyId,
        partyShortCode: row.partyShortCode,
        billId: row.recordKind === "unpaid_bill" ? row.recordId : null,
        draftId: side === "buyer" && row.recordKind === "draft" ? row.recordId : null,
        draftReference: openRowDraftReference(side, row),
        saleLineId: row.recordKind === "unissued_entitlement" ? row.recordId : null,
        workingDate: side === "farmer" ? row.businessDate : undefined,
      });
      return;
    }
    if (row.kind === "advance") {
      openDestination("farmer_bill", row.controlId, {
        partyId: row.partyId,
        partyShortCode: row.partyShortCode,
        billId: null,
        paymentId: row.paymentId,
        workingDate: row.businessDate,
      });
      return;
    }
    openDestination(side === "buyer" ? "buyer_bill" : "farmer_bill", row.controlId, {
      partyId: row.partyId,
      partyShortCode: row.partyShortCode,
      billId: row.billId,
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
  const reportsAuthorized = canViewFinancialReports(capabilities);
  const serverWorkingDate = dashboard?.workingDate ?? null;
  const activeDateValue = dateFilter.mode === "date" ? dateFilter.date : (serverWorkingDate ?? "");
  const isAllDates = dateFilter.mode === "all";
  const isFilteringPastDate =
    dateFilter.mode === "date" &&
    serverWorkingDate !== null &&
    dateFilter.date !== serverWorkingDate;
  const canStepPrevDate = !isAllDates && activeDateValue.length > 0;
  const canStepNextDate =
    dateFilter.mode === "date" &&
    activeDateValue.length > 0 &&
    (serverWorkingDate === null || activeDateValue < serverWorkingDate);

  function handleStepDate(deltaDays: number) {
    if (!activeDateValue) {
      return;
    }
    const nextDate = stepIsoDate(activeDateValue, deltaDays);
    if (serverWorkingDate !== null && nextDate >= serverWorkingDate) {
      setDateFilter({ mode: "today" });
      return;
    }
    setDateFilter({ mode: "date", date: nextDate });
  }

  function handleDateInputChange(nextDate: string) {
    if (!nextDate || (serverWorkingDate !== null && nextDate >= serverWorkingDate)) {
      setDateFilter({ mode: "today" });
      return;
    }
    setDateFilter({ mode: "date", date: nextDate });
  }

  const activePopupType = popup.lifecycle !== "closed" ? (popup.context?.popupType ?? null) : null;
  const hasBuyerTab = billWorkspace.tabs.some((tab) => tab.kind === "buyer_bill");
  const hasFarmerTab = billWorkspace.tabs.some((tab) => tab.kind === "farmer_bill");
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
                  active={hasBuyerTab || activePopupType === "buyer_bill"}
                  onClick={() =>
                    openBillTab(
                      "buyer_bill",
                      "billing-staff-nav-buyer_bill",
                      {},
                      { forceNew: true },
                    )
                  }
                />
                <NavButton
                  id="billing-staff-nav-farmer_bill"
                  label="F9 Farmer bill"
                  tone="secondary"
                  active={hasFarmerTab || activePopupType === "farmer_bill"}
                  onClick={() =>
                    openBillTab(
                      "farmer_bill",
                      "billing-staff-nav-farmer_bill",
                      {},
                      { forceNew: true },
                    )
                  }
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
            <div
              role="group"
              aria-label="Working date filter"
              title={
                isFilteringPastDate && serverWorkingDate
                  ? `Viewing ${activeDateValue} · New bills post to Today (${serverWorkingDate})`
                  : isAllDates && serverWorkingDate
                    ? `Viewing all dates · New bills post to Today (${serverWorkingDate})`
                    : undefined
              }
              className={`type-meta inline-flex h-8 shrink-0 items-center gap-1 rounded-md border px-2 font-medium transition-colors ${
                isFilteringPastDate
                  ? "border-state-info/50 bg-state-info-bg/50"
                  : isAllDates
                    ? "border-accent-primary/40 bg-bg-selected/70"
                    : "border-border bg-state-neutral-bg/80"
              }`}
            >
              <span className="shrink-0 text-text-muted">Working date</span>
              <div className="inline-flex h-6 w-[10.5rem] shrink-0 items-center justify-center rounded-sm border border-border/80 bg-bg-surface/90 px-0.5">
                {serverWorkingDate === null ? (
                  <span className="font-semibold text-text-primary tabular-nums">pending</span>
                ) : isAllDates ? (
                  <span className="text-xs font-semibold text-accent-primary">All dates</span>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      className="h-5 w-5 shrink-0 p-0"
                      aria-label="Previous working date"
                      disabled={!canStepPrevDate}
                      onClick={() => handleStepDate(-1)}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <input
                      type="date"
                      aria-label="Working date"
                      value={activeDateValue}
                      max={serverWorkingDate}
                      onChange={(event) => handleDateInputChange(event.target.value)}
                      className={`h-5 w-[7.25rem] shrink-0 border-0 bg-transparent px-1 text-center text-xs font-semibold tabular-nums focus-visible:outline-none ${
                        isFilteringPastDate ? "text-state-info" : "text-text-primary"
                      }`}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      className="h-5 w-5 shrink-0 p-0"
                      aria-label="Next working date"
                      disabled={!canStepNextDate}
                      onClick={() => handleStepDate(1)}
                    >
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="xs"
                className={`h-6 w-[3rem] shrink-0 justify-center px-1.5 text-[11px] font-semibold ${
                  isFilteringPastDate
                    ? "border-state-info/40 bg-bg-surface/90 text-state-info hover:bg-bg-surface"
                    : ""
                }`}
                disabled={serverWorkingDate === null || (!isFilteringPastDate && !isAllDates)}
                onClick={() => setDateFilter({ mode: "today" })}
              >
                Today
              </Button>
              <Button
                type="button"
                variant={isAllDates ? "outline" : "ghost"}
                size="xs"
                aria-pressed={isAllDates}
                className={`h-6 w-[2.25rem] shrink-0 justify-center px-1.5 text-[11px] ${
                  isAllDates
                    ? "border-accent-primary/40 bg-bg-surface/90 font-semibold text-accent-primary"
                    : "font-medium text-text-muted hover:bg-bg-surface/80 hover:text-text-primary"
                }`}
                disabled={serverWorkingDate === null || isAllDates}
                onClick={() => setDateFilter({ mode: "all" })}
              >
                All
              </Button>
              <span aria-hidden="true" className="mx-0.5 h-3.5 w-px shrink-0 bg-border" />
              <time className="w-[2.75rem] shrink-0 text-center font-semibold text-text-primary tabular-nums">
                {clockTime}
              </time>
            </div>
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
          <BillingStaffStateView state="stale" detail={loadError} onRetry={() => void refresh()} />
        ) : null}
        {loadError && !dashboard ? (
          <BillingStaffStateView state="error" onRetry={() => void refresh()} />
        ) : null}

        <div ref={panesRootRef} className="flex min-h-0 flex-1 gap-3">
          <aside
            ref={buyerPaneRef}
            tabIndex={-1}
            data-section="buyer"
            data-focused={focusedSection === "buyer" ? "true" : "false"}
            onMouseDown={() => {
              setFocusedSection("buyer");
              const rows = buyerRowsForTab(dashboardRef.current, buyerListTabRef.current);
              const index = Math.min(buyerSelectedIndexRef.current, Math.max(0, rows.length - 1));
              const controlId = rows[index]?.controlId ?? buyerSelectedControlIdRef.current;
              window.setTimeout(() => {
                focusSideListPane("buyer", controlId);
              }, 0);
            }}
            className={`${SIDE_PANE_WIDTH} ${SIDE_WELL.buyer} ${
              focusedSection === "buyer"
                ? "ring-2 ring-ring ring-offset-1 ring-offset-focus-gap"
                : ""
            }`}
            aria-label="Buyer bills"
          >
            <div className="flex shrink-0 items-baseline justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-text-primary min-[1920px]:text-[1.125rem] min-[1920px]:leading-7">
                <SideMark side="buyer" />
                Buyers
              </h2>
              <p className="type-meta">
                <span className="type-figure">{dashboard?.distinctBuyerBillCount ?? "—"}</span>
              </p>
            </div>
            <Tabs
              value={buyerListTab}
              onValueChange={(value) => setBuyerListTab(value as BuyerListTab)}
              className="flex min-h-0 flex-1 flex-col gap-2"
            >
              <TabsList className={SIDE_TAB_LIST_CLASS}>
                {BUYER_LIST_TABS.map((tab) => (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className={`${SIDE_TAB_TRIGGER_CLASS} ${TONE_TAB_ACTIVE[tab.tone]}`}
                  >
                    {tab.shortLabel}
                  </TabsTrigger>
                ))}
              </TabsList>
              {BUYER_LIST_TABS.map((tab) => (
                <TabsContent
                  key={tab.id}
                  value={tab.id}
                  forceMount
                  className="mt-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
                >
                  <SideListCard
                    title={tab.label}
                    side="buyer"
                    tone={tab.tone}
                    search={searches[tab.searchKey]}
                    onSearch={(value) =>
                      setSearches((current) => ({ ...current, [tab.searchKey]: value }))
                    }
                    loading={loading && !dashboard}
                    failed={Boolean(loadError) && !dashboard}
                    searching={searches[tab.searchKey].trim().length > 0}
                    empty={dashboard !== null && buyerRowsForTab(dashboard, tab.id).length === 0}
                  >
                    {tab.id === "drafts"
                      ? dashboard?.buyerOpen.items.map((row, index) => (
                          <OpenButton
                            key={`${row.recordKind}-${row.recordId}`}
                            row={row}
                            side="buyer"
                            selected={buyerListTab === "drafts" && index === buyerSelectedIndex}
                            onOpen={openDestination}
                            onSelect={() => {
                              setFocusedSection("buyer");
                              setBuyerSelectedIndex(index);
                              buyerSelectedControlIdRef.current = `billing-staff-row-${row.recordId}`;
                            }}
                          />
                        ))
                      : null}
                    {tab.id === "remaining"
                      ? dashboard?.buyerRemaining.items.map((row, index) => (
                          <RemainingButton
                            key={row.billId}
                            row={row}
                            side="buyer"
                            selected={buyerListTab === "remaining" && index === buyerSelectedIndex}
                            onOpen={openDestination}
                            onSelect={() => {
                              setFocusedSection("buyer");
                              setBuyerSelectedIndex(index);
                              buyerSelectedControlIdRef.current = `billing-staff-row-${row.billId}-remaining`;
                            }}
                          />
                        ))
                      : null}
                    {tab.id === "received"
                      ? dashboard?.buyerReceived.items.map((row, index) => (
                          <PaidButton
                            key={row.billId}
                            row={row}
                            selected={buyerListTab === "received" && index === buyerSelectedIndex}
                            onOpen={openDestination}
                            onSelect={() => {
                              setFocusedSection("buyer");
                              setBuyerSelectedIndex(index);
                              buyerSelectedControlIdRef.current = `billing-staff-row-${row.billId}-paid`;
                            }}
                          />
                        ))
                      : null}
                  </SideListCard>
                </TabsContent>
              ))}
            </Tabs>
          </aside>

          <section
            ref={workspacePaneRef}
            tabIndex={-1}
            data-section="workspace"
            data-focused={focusedSection === "workspace" ? "true" : "false"}
            data-testid="billing-workspace-pane"
            onMouseDown={() => setFocusedSection("workspace")}
            className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-bg-surface ${
              focusedSection === "workspace"
                ? "ring-2 ring-ring ring-offset-1 ring-offset-focus-gap"
                : ""
            }`}
            aria-label="Billing workspace"
          >
            <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-border bg-state-neutral-bg/40 px-2 py-1.5">
              <div
                className="flex min-w-0 flex-1 items-center gap-1"
                role="tablist"
                aria-label="Open bills"
              >
                {billWorkspace.tabs.map((tab) => {
                  const selected = tab.id === billWorkspace.activeTabId;
                  return (
                    <div
                      key={tab.id}
                      className={`inline-flex max-w-[12rem] shrink-0 items-center gap-1 rounded-sm border px-2 py-1 text-xs font-semibold ${
                        selected
                          ? "border-accent-primary/40 bg-bg-surface text-text-primary"
                          : "border-transparent bg-transparent text-text-muted hover:bg-bg-surface/80"
                      }`}
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        id={`billing-bill-tab-${tab.id}`}
                        className="min-w-0 truncate"
                        onClick={() => {
                          setFocusedSection("workspace");
                          setBillWorkspace((current) => activateBillTab(current, tab.id));
                          setTabLayers(["primary"]);
                          focusWorkspaceChrome();
                        }}
                      >
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <SideMark side={tab.kind === "buyer_bill" ? "buyer" : "farmer"} />
                          <span className="truncate">
                            {tab.title}
                            {tab.unsaved || tabUnsavedRef.current[tab.id] ? " •" : ""}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Close ${tab.title}`}
                        className="inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-text-muted hover:bg-state-error-bg hover:text-state-error"
                        onClick={() => {
                          const unsaved = tabUnsavedRef.current[tab.id] === true;
                          setBillWorkspace((current) =>
                            closeBillTab(
                              {
                                ...current,
                                tabs: current.tabs.map((item) =>
                                  item.id === tab.id ? { ...item, unsaved } : item,
                                ),
                              },
                              tab.id,
                            ),
                          );
                        }}
                      >
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      id="billing-staff-tab-add-buyer_bill"
                      aria-label="New buyer bill"
                      className="inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-text-muted hover:bg-bg-surface hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-focus-gap"
                      onClick={() =>
                        openBillTab(
                          "buyer_bill",
                          "billing-staff-tab-add-buyer_bill",
                          {},
                          { forceNew: true },
                        )
                      }
                    >
                      <Plus className="size-4" aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">New buyer bill (F10)</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            {billWorkspace.tabs.length === 0 ? (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
                <p className="type-section text-text-primary">Billing workspace</p>
                <p className="type-meta max-w-sm">
                  Press <span className="type-kbd">F10</span> for a buyer bill or{" "}
                  <span className="type-kbd">F9</span> for a farmer bill. Select a list row and
                  press <span className="type-kbd">Enter</span> to open it here.
                </p>
              </div>
            ) : (
              <>
                {billWorkspace.guardMessage ? (
                  <p className="shrink-0 px-3 py-1.5 text-sm text-state-error">
                    {billWorkspace.guardMessage}
                  </p>
                ) : null}
                <div className="relative flex min-h-0 flex-1 flex-col">
                  {billWorkspace.tabs.map((tab) => {
                    const selected = tab.id === billWorkspace.activeTabId;
                    return (
                      <div
                        key={tab.id}
                        role="tabpanel"
                        aria-labelledby={`billing-bill-tab-${tab.id}`}
                        hidden={!selected}
                        className={
                          selected ? "flex min-h-0 flex-1 flex-col overflow-hidden p-3" : "hidden"
                        }
                      >
                        <DensityProvider value="compact">
                          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                            {tab.context.mode === "existing" ? (
                              renderExistingPanel(tab.kind, tab.context, {
                                onUnsavedChange: (unsaved) => {
                                  // Ref-only when unchanged — BuyerBillPopup effects depend on this
                                  // callback identity and must not setState on every parent render.
                                  const previous = tabUnsavedRef.current[tab.id] === true;
                                  tabUnsavedRef.current[tab.id] = unsaved;
                                  if (selected) {
                                    unsavedRef.current = unsaved;
                                  }
                                  if (previous === unsaved) {
                                    return;
                                  }
                                  setBillWorkspace((current) => {
                                    const existing = current.tabs.find(
                                      (item) => item.id === tab.id,
                                    );
                                    if (!existing || existing.unsaved === unsaved) {
                                      return current;
                                    }
                                    return setBillTabUnsaved(current, tab.id, unsaved);
                                  });
                                },
                                onRegisterSaveClose: (handler) => {
                                  if (!selected) {
                                    return;
                                  }
                                  saveCloseRef.current = handler;
                                },
                                onRegisterEscapeEntry: (handler) => {
                                  if (!selected) {
                                    return;
                                  }
                                  escapeEntryRef.current = handler;
                                },
                                onRegisterEntryFocus: (handler) => {
                                  if (!selected) {
                                    return;
                                  }
                                  billEntryFocusRef.current = handler;
                                },
                                onDraftMutated: () => {
                                  void refresh();
                                },
                                onBillTabMetaChange: (patch) => {
                                  setBillWorkspace((current) =>
                                    updateBillTabContext(current, tab.id, patch),
                                  );
                                },
                                onShiftToSideList: shiftToSideList,
                                packageRulesEpoch,
                                onPackageRulesChanged: () => {
                                  setPackageRulesEpoch((current) => current + 1);
                                },
                                onRequestClose: () => {
                                  tabUnsavedRef.current[tab.id] = false;
                                  if (selected) {
                                    unsavedRef.current = false;
                                    saveCloseRef.current = null;
                                    escapeEntryRef.current = null;
                                    billEntryFocusRef.current = null;
                                  }
                                  setBillWorkspace((current) =>
                                    closeBillTab(current, tab.id, { force: true }),
                                  );
                                  setTabLayers(["primary"]);
                                },
                                onOpenResaleBuyerBill: (input) => {
                                  openBillTab(
                                    "buyer_bill",
                                    "returns-open-resale-buyer-bill",
                                    {
                                      partyId: input.buyerId,
                                      saleType: "returned_stock_resale",
                                      returnLotId: input.returnLotId,
                                      resaleQuantityHundredths: input.resaleQuantityHundredths,
                                      resaleUnitPricePerKgMinor: input.resaleUnitPricePerKgMinor,
                                    },
                                    { forceNew: true },
                                  );
                                },
                                onOpenReports: (input) => {
                                  openOverlayDestination("reports", input.invokingControlId, {
                                    partyId: input.partyId ?? null,
                                    reportType: input.reportType ?? null,
                                    statementPartyKind: input.statementPartyKind ?? null,
                                  });
                                },
                              })
                            ) : (
                              <BillingStaffStateView
                                state={
                                  tab.context.mode === "forbidden" ? "forbidden" : "unimplemented"
                                }
                              />
                            )}
                          </div>
                        </DensityProvider>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          <aside
            ref={farmerPaneRef}
            tabIndex={-1}
            data-section="farmer"
            data-focused={focusedSection === "farmer" ? "true" : "false"}
            onMouseDown={() => {
              setFocusedSection("farmer");
              const rows = farmerRowsForTab(dashboardRef.current, farmerListTabRef.current);
              const index = Math.min(farmerSelectedIndexRef.current, Math.max(0, rows.length - 1));
              const controlId = rows[index]?.controlId ?? farmerSelectedControlIdRef.current;
              window.setTimeout(() => {
                focusSideListPane("farmer", controlId);
              }, 0);
            }}
            className={`${SIDE_PANE_WIDTH} ${SIDE_WELL.farmer} ${
              focusedSection === "farmer"
                ? "ring-2 ring-ring ring-offset-1 ring-offset-focus-gap"
                : ""
            }`}
            aria-label="Farmer bills"
          >
            <div className="flex shrink-0 items-baseline justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-text-primary min-[1920px]:text-[1.125rem] min-[1920px]:leading-7">
                <SideMark side="farmer" />
                Farmers
              </h2>
              <p className="type-meta">
                <span className="type-figure">{dashboard?.distinctFarmerBillCount ?? "—"}</span>
              </p>
            </div>
            <Tabs
              value={farmerListTab}
              onValueChange={(value) => setFarmerListTab(value as FarmerListTab)}
              className="flex min-h-0 flex-1 flex-col gap-2"
            >
              <TabsList className={SIDE_TAB_LIST_CLASS}>
                {FARMER_LIST_TABS.map((tab) => (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className={`${SIDE_TAB_TRIGGER_CLASS} ${TONE_TAB_ACTIVE[tab.tone]}`}
                  >
                    {tab.shortLabel}
                  </TabsTrigger>
                ))}
              </TabsList>
              {FARMER_LIST_TABS.map((tab) => (
                <TabsContent
                  key={tab.id}
                  value={tab.id}
                  forceMount
                  className="mt-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
                >
                  <SideListCard
                    title={tab.label}
                    side="farmer"
                    tone={tab.tone}
                    search={searches[tab.searchKey]}
                    onSearch={(value) =>
                      setSearches((current) => ({ ...current, [tab.searchKey]: value }))
                    }
                    loading={loading && !dashboard}
                    failed={Boolean(loadError) && !dashboard}
                    searching={searches[tab.searchKey].trim().length > 0}
                    empty={dashboard !== null && farmerRowsForTab(dashboard, tab.id).length === 0}
                  >
                    {tab.id === "unpaid"
                      ? dashboard?.farmerOpen.items.map((row, index) => (
                          <OpenButton
                            key={`${row.recordKind}-${row.recordId}`}
                            row={row}
                            side="farmer"
                            selected={farmerListTab === "unpaid" && index === farmerSelectedIndex}
                            onOpen={openDestination}
                            onSelect={() => {
                              setFocusedSection("farmer");
                              setFarmerSelectedIndex(index);
                              farmerSelectedControlIdRef.current = `billing-staff-row-${row.recordId}`;
                            }}
                          />
                        ))
                      : null}
                    {tab.id === "remaining"
                      ? dashboard?.farmerAdvances.items.map((row, index) => (
                          <AdvanceButton
                            key={row.paymentId}
                            row={row}
                            selected={
                              farmerListTab === "remaining" && index === farmerSelectedIndex
                            }
                            onOpen={openDestination}
                            onSelect={() => {
                              setFocusedSection("farmer");
                              setFarmerSelectedIndex(index);
                              farmerSelectedControlIdRef.current = `billing-staff-row-${row.paymentId}-advance`;
                            }}
                          />
                        ))
                      : null}
                    {tab.id === "paid"
                      ? dashboard?.farmerPaid.items.map((row, index) => (
                          <PaidButton
                            key={row.billId}
                            row={row}
                            side="farmer"
                            selected={farmerListTab === "paid" && index === farmerSelectedIndex}
                            onOpen={openDestination}
                            onSelect={() => {
                              setFocusedSection("farmer");
                              setFarmerSelectedIndex(index);
                              farmerSelectedControlIdRef.current = `billing-staff-row-${row.billId}-paid`;
                            }}
                          />
                        ))
                      : null}
                  </SideListCard>
                </TabsContent>
              ))}
            </Tabs>
          </aside>
        </div>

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
                    current.context?.invokingControlId ?? "billing-staff-nav-history",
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
                    onRegisterEntryFocus: () => {
                      // Overlay bills are not Open bills tabs.
                    },
                    onDraftMutated: () => {
                      void refresh();
                    },
                    onBillTabMetaChange: () => {
                      // Overlay bills are not Open bills tabs.
                    },
                    onShiftToSideList: shiftToSideList,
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
                      setPopup(CLOSED_POPUP);
                      openBillTab(
                        "buyer_bill",
                        "returns-open-resale-buyer-bill",
                        {
                          partyId: input.buyerId,
                          saleType: "returned_stock_resale",
                          returnLotId: input.returnLotId,
                          resaleQuantityHundredths: input.resaleQuantityHundredths,
                          resaleUnitPricePerKgMinor: input.resaleUnitPricePerKgMinor,
                        },
                        { forceNew: true },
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
              <div className="flex shrink-0 justify-end border-t border-border pt-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setPopup((current) =>
                      applyBillingStaffShortcut(current, "close_layer", {
                        capabilities,
                        invokingControlId:
                          current.context?.invokingControlId ?? "billing-staff-nav-history",
                        unsaved: unsavedRef.current,
                      }),
                    )
                  }
                >
                  Close
                </Button>
              </div>
            </DensityProvider>
          </DialogContent>
        </Dialog>
      </section>
    </PartyLayerContext.Provider>
  );
}

const ROW_BUTTON_CLASS =
  "group w-full rounded-lg border border-border bg-bg-surface px-2 py-1.5 text-left text-xs shadow-[0_1px_1px_rgba(15,23,42,0.03)] transition-[color,background-color,border-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:border-accent-primary/40 hover:bg-bg-selected hover:shadow-[0_2px_6px_rgba(15,23,42,0.06)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 min-[1920px]:px-2.5 min-[1920px]:py-2 min-[1920px]:text-sm";

const ROW_SELECTED_CLASS =
  "border-accent-primary/50 bg-bg-selected shadow-[0_2px_6px_rgba(15,23,42,0.06)]";

type DashboardSide = "buyer" | "farmer";
type DashboardTone = "open" | "remaining" | "settled";

const SIDE_WELL: Record<DashboardSide, string> = {
  buyer:
    "flex min-h-0 flex-col gap-2 rounded-lg border border-border bg-[color-mix(in_srgb,var(--bg-navigation)_7%,var(--bg-base))] p-2 min-[1920px]:p-2.5",
  farmer:
    "flex min-h-0 flex-col gap-2 rounded-lg border border-border bg-[color-mix(in_srgb,var(--brand-leaf)_8%,var(--bg-base))] p-2 min-[1920px]:p-2.5",
};

const SIDE_EDGE: Record<DashboardSide, string> = {
  buyer: "border-l-[3px] [border-left-color:var(--bg-navigation)]",
  farmer: "border-l-[3px] [border-left-color:var(--brand-leaf)]",
};

const TONE_BAND: Record<DashboardTone, string> = {
  open: "bg-state-warning-bg [&_h3]:text-state-warning",
  remaining: "bg-state-info-bg [&_h3]:text-state-info",
  settled: "bg-state-success-bg [&_h3]:text-state-success",
};

const SIDE_TAB_LIST_CLASS =
  "grid h-auto w-full shrink-0 grid-cols-3 gap-1 rounded-md bg-bg-surface/70 p-1";

const SIDE_TAB_TRIGGER_CLASS =
  "h-auto min-h-8 whitespace-normal px-0.5 py-1 text-[11px] font-semibold leading-tight text-text-muted shadow-none data-[state=active]:shadow-sm";

const TONE_TAB_ACTIVE: Record<DashboardTone, string> = {
  open: "data-[state=active]:bg-state-warning-bg data-[state=active]:text-state-warning",
  remaining: "data-[state=active]:bg-state-info-bg data-[state=active]:text-state-info",
  settled: "data-[state=active]:bg-state-success-bg data-[state=active]:text-state-success",
};

function openRowDraftReference(
  side: "buyer" | "farmer",
  row: {
    recordKind: BillingStaffOpenRow["recordKind"];
    recordId: string;
    draftReference: string | null;
  },
): string | null {
  if (
    side === "buyer" &&
    row.recordKind === "draft" &&
    row.draftReference !== null &&
    row.draftReference !== row.recordId
  ) {
    return row.draftReference;
  }
  if (side === "farmer" && row.recordKind === "unissued_entitlement" && row.draftReference) {
    return row.draftReference;
  }
  return null;
}

type ListedBillRow =
  | {
      kind: "open";
      controlId: string;
      partyId: string;
      partyShortCode: string;
      recordId: string;
      recordKind: BillingStaffOpenRow["recordKind"];
      draftReference: string | null;
      businessDate: string;
    }
  | {
      kind: "bill";
      controlId: string;
      partyId: string;
      partyShortCode: string;
      billId: string;
    }
  | {
      kind: "advance";
      controlId: string;
      partyId: string;
      partyShortCode: string;
      paymentId: string;
      businessDate: string;
    };

function buyerRowsForTab(
  dashboard: BillingStaffDashboardResponse | null,
  tab: BuyerListTab,
): ListedBillRow[] {
  if (!dashboard) {
    return [];
  }
  if (tab === "drafts") {
    return dashboard.buyerOpen.items.map((row) => ({
      kind: "open" as const,
      controlId: `billing-staff-row-${row.recordId}`,
      partyId: row.partyId,
      partyShortCode: row.partyShortCode,
      recordId: row.recordId,
      recordKind: row.recordKind,
      draftReference: row.draftReference,
      businessDate: row.businessDate,
    }));
  }
  if (tab === "remaining") {
    return dashboard.buyerRemaining.items.map((row) => ({
      kind: "bill" as const,
      controlId: `billing-staff-row-${row.billId}-remaining`,
      partyId: row.partyId,
      partyShortCode: row.partyShortCode,
      billId: row.billId,
    }));
  }
  return dashboard.buyerReceived.items.map((row) => ({
    kind: "bill" as const,
    controlId: `billing-staff-row-${row.billId}-paid`,
    partyId: row.partyId,
    partyShortCode: row.partyShortCode,
    billId: row.billId,
  }));
}

function farmerRowsForTab(
  dashboard: BillingStaffDashboardResponse | null,
  tab: FarmerListTab,
): ListedBillRow[] {
  if (!dashboard) {
    return [];
  }
  if (tab === "unpaid") {
    return dashboard.farmerOpen.items.map((row) => ({
      kind: "open" as const,
      controlId: `billing-staff-row-${row.recordId}`,
      partyId: row.partyId,
      partyShortCode: row.partyShortCode,
      recordId: row.recordId,
      recordKind: row.recordKind,
      draftReference: row.draftReference,
      businessDate: row.businessDate,
    }));
  }
  if (tab === "remaining") {
    return dashboard.farmerAdvances.items.map((row) => ({
      kind: "advance" as const,
      controlId: `billing-staff-row-${row.paymentId}-advance`,
      partyId: row.partyId,
      partyShortCode: row.partyShortCode,
      paymentId: row.paymentId,
      businessDate: row.businessDate,
    }));
  }
  return dashboard.farmerPaid.items.map((row) => ({
    kind: "bill" as const,
    controlId: `billing-staff-row-${row.billId}-paid`,
    partyId: row.partyId,
    partyShortCode: row.partyShortCode,
    billId: row.billId,
  }));
}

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
          <span className="min-w-0 truncate font-mono text-xs font-semibold tabular-nums text-text-primary min-[1920px]:text-sm">
            {documentNumber}
          </span>
        </>
      ) : null}
    </span>
  );
}

function SideListCard({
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
      <div className={`shrink-0 px-2 py-1 min-[1920px]:px-2.5 min-[1920px]:py-1.5 ${TONE_BAND[tone]}`}>
        <h3 className="text-sm font-semibold text-text-primary min-[1920px]:text-[0.9375rem] min-[1920px]:leading-[1.375rem]">
          {title}
        </h3>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 p-2 min-[1920px]:p-2.5">
        <Input
          aria-label={`${title} search`}
          value={search}
          placeholder="Short code or bill"
          onChange={(event) => onSearch(event.target.value)}
          className="h-8 shrink-0 rounded-sm px-2 py-1 text-xs font-medium min-[1920px]:text-sm"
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
  onSelect,
  selected = false,
  side = "buyer",
}: {
  row: BillingStaffPaidRow;
  side?: "buyer" | "farmer";
  selected?: boolean;
  onSelect?: () => void;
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
      aria-selected={selected}
      className={`${ROW_BUTTON_CLASS} ${selected ? ROW_SELECTED_CLASS : ""}`}
      onClick={() => {
        onSelect?.();
        onOpen(side === "buyer" ? "buyer_bill" : "farmer_bill", controlId, {
          partyId: row.partyId,
          partyShortCode: row.partyShortCode,
          billId: row.billId,
        });
      }}
      onFocus={() => onSelect?.()}
    >
      <DashboardRowContent partyShortCode={row.partyShortCode} documentNumber={row.billNumber} />
    </button>
  );
}

function AdvanceButton({
  row,
  onOpen,
  onSelect,
  selected = false,
}: {
  row: BillingStaffAdvanceRow;
  selected?: boolean;
  onSelect?: () => void;
  onOpen: (
    popupType: BillingStaffPopupType,
    controlId: string,
    context: Partial<PopupContext>,
  ) => void;
}) {
  const controlId = `billing-staff-row-${row.paymentId}-advance`;
  return (
    <button
      id={controlId}
      type="button"
      aria-selected={selected}
      className={`${ROW_BUTTON_CLASS} ${selected ? ROW_SELECTED_CLASS : ""}`}
      onClick={() => {
        onSelect?.();
        onOpen("farmer_bill", controlId, {
          partyId: row.partyId,
          partyShortCode: row.partyShortCode,
          billId: null,
          paymentId: row.paymentId,
          workingDate: row.businessDate,
        });
      }}
      onFocus={() => onSelect?.()}
    >
      <DashboardRowContent
        partyShortCode={row.partyShortCode}
        documentNumber={row.referenceNumber}
      />
    </button>
  );
}

function RemainingButton({
  row,
  side,
  onOpen,
  onSelect,
  selected = false,
}: {
  row: BillingStaffRemainingRow;
  side: "buyer" | "farmer";
  selected?: boolean;
  onSelect?: () => void;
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
      aria-selected={selected}
      className={`${ROW_BUTTON_CLASS} ${selected ? ROW_SELECTED_CLASS : ""}`}
      onClick={() => {
        onSelect?.();
        onOpen(side === "buyer" ? "buyer_bill" : "farmer_bill", controlId, {
          partyId: row.partyId,
          partyShortCode: row.partyShortCode,
          billId: row.billId,
        });
      }}
      onFocus={() => onSelect?.()}
    >
      <DashboardRowContent partyShortCode={row.partyShortCode} documentNumber={row.billNumber} />
    </button>
  );
}

function OpenButton({
  row,
  side,
  onOpen,
  onSelect,
  selected = false,
}: {
  row: BillingStaffOpenRow;
  side: "buyer" | "farmer";
  selected?: boolean;
  onSelect?: () => void;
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
      aria-selected={selected}
      className={`${ROW_BUTTON_CLASS} ${selected ? ROW_SELECTED_CLASS : ""}`}
      onClick={() => {
        onSelect?.();
        onOpen(side === "buyer" ? "buyer_bill" : "farmer_bill", controlId, {
          partyId: row.partyId,
          partyShortCode: row.partyShortCode,
          billId: row.recordKind === "unpaid_bill" ? row.recordId : null,
          draftId: side === "buyer" && row.recordKind === "draft" ? row.recordId : null,
          draftReference: openRowDraftReference(side, row),
          saleLineId: row.recordKind === "unissued_entitlement" ? row.recordId : null,
          workingDate: side === "farmer" ? row.businessDate : undefined,
        });
      }}
      onFocus={() => onSelect?.()}
    >
      <DashboardRowContent partyShortCode={row.partyShortCode} documentNumber={documentNumber} />
    </button>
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
