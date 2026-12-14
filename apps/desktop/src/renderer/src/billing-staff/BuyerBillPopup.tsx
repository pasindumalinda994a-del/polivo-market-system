import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleX,
  FileText,
  Info,
  Pencil,
  Search,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { calculateCommission, type CommissionPolicy } from "@polivo/domain";
import type {
  EligibleObligationsResponse,
  FinalizeSaleResponse,
  PaymentRecordDto,
  SaleDraftListItemDto,
  SaleDraftRecordDto,
  SalePreviewResponse,
  TraderBillRecordDto,
  UnappliedPaymentsResponse,
} from "@polivo/contracts";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  LoadingState,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  ScrollPanel,
  TableHead,
  TableHeader,
  TableRow,
} from "@polivo/ui";
import type { BuyerRecord, FarmerRecord } from "../../../preload/index";
import { formatMoneyMinor, formatWeightHundredths, newClientId } from "../billing/billing-format";
import { classifyFinalizeFailure, shouldResolveFinalizeOutcome } from "../billing/finalize-failure";
import { ReferenceCombobox, type ReferenceOption } from "../billing/ReferenceCombobox";
import { PrintActions } from "../printing/PrintActions";
import {
  acceptedLineFromSaleDraftLine,
  buildBuyerBillLine,
  filterDraftItemsByQuery,
  filterPackagesByActiveRules,
  filterTraderBillsByQuery,
  formatWeightMajor,
  isAllowedDecimalInput,
  isAllowedWholeNumberInput,
  mergeReopenedDraftLines,
  missingPackagingRuleMessage,
  packagingRulesLoadFailedMessage,
  pickOpenWorkingDraft,
  resolveBuyerBillCloseAction,
  resolveBuyerBillEscapeAction,
  resolveDraftReferenceLabel,
  shouldBlockNumericKeyDown,
  stepDraftCarouselIndex,
  stepIsoDate,
  type OpenWorkingDraftCandidate,
  summarizeBuyerBillLines,
  toSaleDraftLines,
  validateGrossKgForAdvance,
  validatePackageQtyForAdvance,
  validatePriceForAdvance,
  type BuyerBillAcceptedLine,
} from "./buyer-bill-draft";
import { formatPackagesWithRulesLabel } from "./vegetable-package-rule-ui";
import {
  buildFinalizeConfirmSummary,
  checkFinalizePreconditions,
  postCurrentBillCashReceipt,
  postedBillOutstandingMinor,
  postedBillSettledMinor,
  resolveAmountReceivedToday,
  settlementLabelFromPaymentStatus,
  type BuyerBillViewMode,
  type FinalizeConfirmSummary,
  type FinalizeIntent,
} from "./buyer-bill-finalize";
import {
  EnterSubmitGuard,
  emptyRecallMemory,
  isPlusRecallKey,
  type BuyerBillRecallMemory,
} from "./buyer-bill-keyboard";
import { BillToBillAllocation } from "./BillToBillAllocation";
import {
  findObligationForBill,
  MISSING_RECEIVE_CAPABILITY_MESSAGE,
  type SettlementMode,
} from "./bill-to-bill-settlement";
import { CorrectionReversalPopup } from "./CorrectionReversalPopup";
import { ReturnsPopup } from "./ReturnsPopup";
import { formatDashboardMoney } from "./format";
import { MISSING_CORRECT_CAPABILITY_MESSAGE } from "./history-documents";
import { PartyIdentitySelector } from "./PartyIdentitySelector";
import type { PopupContext } from "./popup-controller";
import { POPUP_COLUMN, POPUP_COLUMNS, POPUP_VIEW } from "./popup-layout";
import { RESALE_FINALIZE_BLOCKED_UI_MESSAGE, formatReturnKg, formatReturnMoney } from "./returns";

type PartyRecord = FarmerRecord | BuyerRecord;

type PackageRuleSnapshot = {
  packageTypeId: string;
  deductionWeightHundredths: number;
  rentPerPackageMinor: number;
  revision: number;
  isActive: boolean;
};

type TraderBillListItem = {
  id: string;
  billNumber: string;
  businessDate: string;
  totalAmountMinor: number;
  paymentStatus: string;
  traderId?: string;
  traderDisplayName?: string;
  traderShortCode?: string;
};

export type BuyerBillPopupProps = {
  context: PopupContext;
  hostAvailable: boolean;
  signedIn: boolean;
  canCreate: boolean;
  canEditDraft: boolean;
  canFinalize: boolean;
  canPrint: boolean;
  canReceive: boolean;
  canCorrect: boolean;
  canCancel: boolean;
  canManageParties: boolean;
  staffKey: string | null;
  /** Incremented when F5 saves packaging rules so this popup refetches. */
  packageRulesEpoch?: number;
  onUnsavedChange: (unsaved: boolean) => void;
  onRegisterSaveClose: (handler: (() => Promise<boolean>) | null) => void;
  /** Lets the workspace Esc listener clear an unfinished line first. Returns true when it consumed Esc. */
  onRegisterEscapeEntry: (handler: (() => boolean) | null) => void;
  onDraftMutated: () => void;
  onRequestClose: () => void;
};

type FocusTarget =
  "buyer" | "farmer" | "vegetable" | "package" | "gross" | "price" | "quantity" | "man_rent";

function identityClient(kind: "buyer" | "farmer") {
  const bridge = kind === "buyer" ? window.polivoBuyers : window.polivoFarmers;
  if (!bridge?.suggest || !bridge.resolve || !bridge.create || !bridge.createTemporary) {
    return null;
  }
  // Return the stable preload bridge. A fresh bound adapter each render
  // retriggers PartyIdentitySelector's layer effect → infinite setLayer loop.
  return bridge;
}

function filterAndRankReferenceOptions(
  options: ReferenceOption[],
  query: string,
): ReferenceOption[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return options;
  }
  const ranked: Array<{ option: ReferenceOption; rank: number; index: number }> = [];
  for (let index = 0; index < options.length; index += 1) {
    const option = options[index]!;
    const code = option.shortCode.toLowerCase();
    const name = option.displayName.toLowerCase();
    let rank = -1;
    if (code === q) {
      rank = 0;
    } else if (code.startsWith(q)) {
      rank = 1;
    } else if (code.includes(q)) {
      rank = 2;
    } else if (name.startsWith(q)) {
      rank = 3;
    } else if (name.includes(q)) {
      rank = 4;
    }
    if (rank >= 0) {
      ranked.push({ option, rank, index });
    }
  }
  ranked.sort((a, b) => a.rank - b.rank || a.index - b.index);
  return ranked.map((entry) => entry.option);
}

const MAX_CATALOG_PAGES = 10;

type BillNoticeTone = "info" | "warning" | "error";

const BILL_NOTICE_STYLE: Record<BillNoticeTone, { Icon: LucideIcon; box: string; icon: string }> = {
  info: { Icon: Info, box: "border-border bg-bg-surface", icon: "text-state-info" },
  warning: { Icon: CircleAlert, box: "border-border bg-bg-surface", icon: "text-state-warning" },
  error: {
    Icon: CircleX,
    box: "border-state-error/40 bg-state-error-bg",
    icon: "text-state-error",
  },
};

/** One-line notice with an icon. Errors use role="alert"; the rest use role="status". */
function BillNotice({
  tone,
  children,
  action,
}: {
  tone: BillNoticeTone;
  children: ReactNode;
  action?: ReactNode;
}) {
  const style = BILL_NOTICE_STYLE[tone];
  const Icon = style.Icon;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex min-h-8 items-center gap-2 rounded-md border px-2.5 py-1 text-sm leading-5 text-text-primary",
        style.box,
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", style.icon)} aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function BuyerBillPopup({
  context,
  hostAvailable,
  signedIn,
  canCreate,
  canEditDraft,
  canFinalize,
  canPrint,
  canReceive,
  canCorrect,
  canCancel,
  canManageParties,
  staffKey,
  packageRulesEpoch = 0,
  onUnsavedChange,
  onRegisterSaveClose,
  onRegisterEscapeEntry,
  onDraftMutated,
  onRequestClose,
}: BuyerBillPopupProps) {
  const baseId = useId();
  const enterGuard = useRef(new EnterSubmitGuard());
  const finalizeInFlightRef = useRef(false);
  const finalizeKeyRef = useRef<string | null>(null);
  const printAfterFinalizeRef = useRef(false);
  const isReturnedStockResale = context.saleType === "returned_stock_resale";
  const effectiveCanFinalize = canFinalize && !isReturnedStockResale;
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(Boolean(context.draftId || context.billId));
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<BuyerBillViewMode>(context.billId ? "posted" : "draft");
  const [confirmSummary, setConfirmSummary] = useState<FinalizeConfirmSummary | null>(null);
  const [amountReceivedText, setAmountReceivedText] = useState("");
  const [finalizeIntent, setFinalizeIntent] = useState<FinalizeIntent>("finish");
  const [postedBill, setPostedBill] = useState<TraderBillRecordDto | null>(null);
  const [settlementMode, setSettlementMode] = useState<SettlementMode | null>(null);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [returnsOpen, setReturnsOpen] = useState(false);
  const [obligationRemainingMinor, setObligationRemainingMinor] = useState<number | null>(null);
  const [availableCreditMinor, setAvailableCreditMinor] = useState(0);
  const [autoPrintPending, setAutoPrintPending] = useState(false);
  const [saleId, setSaleId] = useState<string | null>(context.draftId);
  // ADR 0029 human-readable draft reference (D-00001). Display only; saleId stays the API key.
  const [draftReferenceValue, setDraftReferenceValue] = useState<string | null>(
    context.draftReference,
  );
  const [revision, setRevision] = useState<number | null>(null);
  const [businessDate, setBusinessDate] = useState(context.workingDate);
  const [billDateFilter, setBillDateFilter] = useState<string>(context.workingDate ?? "");
  const [buyer, setBuyer] = useState<PartyRecord | null>(null);
  const [lines, setLines] = useState<BuyerBillAcceptedLine[]>([]);
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [entryDirty, setEntryDirty] = useState(false);
  const [manRentText, setManRentText] = useState("");
  const [discardConfirm, setDiscardConfirm] = useState(false);
  /** F10 with an unfinished line: ask before dropping that line and closing. */
  const [dropEntryConfirm, setDropEntryConfirm] = useState(false);
  /** Confirmation popup before deleting a draft line (inline button, sidebar button, or Delete key). */
  const [deleteConfirmLine, setDeleteConfirmLine] = useState<BuyerBillAcceptedLine | null>(null);
  const [, setAdrPreview] = useState<SalePreviewResponse | null>(null);
  const [history, setHistory] = useState<TraderBillListItem[]>([]);
  const [historyScope, setHistoryScope] = useState<"date" | "all">("date");
  const [recentDrafts, setRecentDrafts] = useState<SaleDraftListItemDto[]>([]);
  const [selectedRecentDraftIndex, setSelectedRecentDraftIndex] = useState<number | null>(null);
  const [billsFinderOpen, setBillsFinderOpen] = useState(false);
  const [billsFinderTab, setBillsFinderTab] = useState<"drafts" | "bills">("drafts");
  const [billsFinderQuery, setBillsFinderQuery] = useState("");
  const [dateFinalizedBills, setDateFinalizedBills] = useState<TraderBillListItem[]>([]);
  const [dateFinalizedBillsLoading, setDateFinalizedBillsLoading] = useState(false);
  const [recall, setRecall] = useState<BuyerBillRecallMemory>(emptyRecallMemory());

  const [farmer, setFarmer] = useState<PartyRecord | null>(null);
  const [vegetable, setVegetable] = useState<ReferenceOption | null>(null);
  const [packageType, setPackageType] = useState<ReferenceOption | null>(null);
  const [allActiveVegetables, setAllActiveVegetables] = useState<ReferenceOption[] | null>(null);
  const [vegetablesLoadError, setVegetablesLoadError] = useState<string | null>(null);
  const [allActivePackages, setAllActivePackages] = useState<ReferenceOption[] | null>(null);
  const [packagesLoadError, setPackagesLoadError] = useState<string | null>(null);
  const [packageRules, setPackageRules] = useState<PackageRuleSnapshot[]>([]);
  const [packageRulesVegetableId, setPackageRulesVegetableId] = useState<string | null>(null);
  const [packageRulesLoadError, setPackageRulesLoadError] = useState<string | null>(null);
  const [, setPackagesWithRulesLabel] = useState<string | null>(null);
  const [activeCommissionPolicy, setActiveCommissionPolicy] = useState<CommissionPolicy | null>(
    null,
  );
  const [grossText, setGrossText] = useState("");
  const [priceText, setPriceText] = useState("");
  const [quantityText, setQuantityText] = useState("1");
  const [focusTarget, setFocusTarget] = useState<FocusTarget>("buyer");
  /** Remount farmer selector after accept / draft continue so initialQuery applies. */
  const [farmerSeedKey, setFarmerSeedKey] = useState(0);
  const [farmerSeedQuery, setFarmerSeedQuery] = useState("");

  const buyerInputRef = useRef<HTMLInputElement | null>(null);
  const farmerInputRef = useRef<HTMLInputElement | null>(null);
  const vegetableInputRef = useRef<HTMLInputElement | null>(null);
  const packageInputRef = useRef<HTMLInputElement | null>(null);
  const grossRef = useRef<HTMLInputElement | null>(null);
  const priceRef = useRef<HTMLInputElement | null>(null);
  const quantityRef = useRef<HTMLInputElement | null>(null);
  const manRentRef = useRef<HTMLInputElement | null>(null);
  const dropEntryButtonRef = useRef<HTMLButtonElement | null>(null);
  const confirmDeleteButtonRef = useRef<HTMLButtonElement | null>(null);
  const requestGen = useRef(0);
  const recentDraftsRequestGen = useRef(0);
  const dateFinalizedBillsRequestGen = useRef(0);
  const bareShiftPendingRef = useRef(false);
  const packageRulesRequestGen = useRef(0);
  const packagesWithRulesRequestGen = useRef(0);
  const autoMapPackageRequestGen = useRef(0);

  const draftMutationsAllowed = viewMode === "draft";
  const mutationsBlocked = !hostAvailable || !signedIn || !draftMutationsAllowed;
  const activeDateFilter = billDateFilter || context.workingDate || "";
  const isFilteringOtherDate = Boolean(
    activeDateFilter && context.workingDate && activeDateFilter !== context.workingDate,
  );
  const canStepNextDate = Boolean(
    activeDateFilter && (!context.workingDate || activeDateFilter < context.workingDate),
  );
  const filteredFinderDrafts = useMemo(
    () => filterDraftItemsByQuery(recentDrafts, billsFinderQuery),
    [recentDrafts, billsFinderQuery],
  );
  const filteredFinderBills = useMemo(
    () => filterTraderBillsByQuery(dateFinalizedBills, billsFinderQuery),
    [dateFinalizedBills, billsFinderQuery],
  );
  const buyerDraftOnFilterDate = useMemo(() => {
    if (!buyer || !isFilteringOtherDate) {
      return null;
    }
    return recentDrafts.find((draft) => draft.traderId === buyer.id && draft.id !== saleId) ?? null;
  }, [buyer, isFilteringOtherDate, recentDrafts, saleId]);
  const canMutate =
    hostAvailable && signedIn && (canCreate || canEditDraft) && !busy && draftMutationsAllowed;
  const rulesReadyForVegetable =
    vegetable !== null &&
    packageRulesVegetableId === vegetable.id &&
    packageRulesLoadError === null;
  const activeRule =
    vegetable && packageType && rulesReadyForVegetable
      ? (packageRules.find((rule) => rule.packageTypeId === packageType.id && rule.isActive) ??
        null)
      : null;
  const liveLinePreview = useMemo(() => {
    if (!activeRule || !grossText.trim() || !priceText.trim()) {
      return null;
    }
    const built = buildBuyerBillLine({
      farmerId: farmer?.id ?? "preview",
      farmerShortCode: farmer?.shortCode ?? "",
      farmerDisplayName: farmer?.displayName ?? "",
      vegetableId: vegetable?.id ?? "preview",
      vegetableShortCode: vegetable?.shortCode ?? "",
      vegetableDisplayName: vegetable?.displayName ?? "",
      packageTypeId: packageType?.id ?? "preview",
      packageTypeShortCode: packageType?.shortCode ?? "",
      packageTypeDisplayName: packageType?.displayName ?? "",
      quantityText,
      grossWeightText: grossText,
      unitPriceText: priceText,
      manRentText,
      deductionPerPackageHundredths: activeRule.deductionWeightHundredths,
      configuredRentPerPackageMinor: activeRule.rentPerPackageMinor,
    });
    if (!built.ok) {
      return null;
    }
    let commissionMinor: number | null = null;
    let commissionRatePerKgMinor: number | null = null;
    if (activeCommissionPolicy) {
      try {
        const calc = calculateCommission(activeCommissionPolicy, {
          sellingPricePerKgMinor: built.line.unitPricePerKgMinor,
          netWeightHundredths: built.line.netWeightHundredths,
        });
        commissionMinor = calc.commissionMinor;
        commissionRatePerKgMinor = calc.appliedRatePerKgMinor;
      } catch {
        commissionMinor = null;
        commissionRatePerKgMinor = null;
      }
    }
    return {
      netWeightHundredths: built.line.netWeightHundredths,
      buyerLineTotalMinor: built.line.buyerLineTotalMinor,
      commissionMinor,
      commissionRatePerKgMinor,
    };
  }, [
    activeRule,
    activeCommissionPolicy,
    farmer,
    vegetable,
    packageType,
    quantityText,
    grossText,
    priceText,
    manRentText,
  ]);

  useEffect(() => {
    onUnsavedChange(viewMode === "draft" && (dirty || entryDirty));
  }, [dirty, entryDirty, onUnsavedChange, viewMode]);

  useEffect(() => {
    if (!context.billId || !window.polivoSalesBilling) {
      return;
    }
    const gen = ++requestGen.current;
    setLoading(true);
    setViewMode("posted");
    void window.polivoSalesBilling.getTraderBill(context.billId).then((result) => {
      if (gen !== requestGen.current) {
        return;
      }
      if (!result.ok) {
        setError(result.message);
        setLoading(false);
        return;
      }
      const bill = result.data as TraderBillRecordDto;
      setPostedBill(bill);
      setInfo(`Posted buyer bill ${bill.billNumber}.`);
      setLoading(false);
      void refreshBuyerSettlementReads(bill);
    });
    // Load once per posted bill open.
  }, [context.billId, staffKey]);

  async function refreshBuyerSettlementReads(bill: TraderBillRecordDto) {
    if (window.polivoPayments) {
      const obligationsResult = await window.polivoPayments.listObligations({
        partyKind: "trader",
        partyId: bill.traderId,
        direction: "receive",
      });
      if (obligationsResult.ok) {
        const data = obligationsResult.data as EligibleObligationsResponse;
        const match = findObligationForBill(data.obligations, bill.id);
        setObligationRemainingMinor(match?.remainingMinor ?? null);
      }
    }
    if (window.polivoAccounts?.listUnappliedPayments) {
      const creditResult = await window.polivoAccounts.listUnappliedPayments({
        partyKind: "trader",
        partyId: bill.traderId,
      });
      if (creditResult.ok) {
        const data = creditResult.data as UnappliedPaymentsResponse;
        setAvailableCreditMinor(data.totalUnappliedMinor);
      }
    }
  }

  async function reloadPostedBillAfterSettlement(payment: PaymentRecordDto) {
    if (!postedBill || !window.polivoSalesBilling) {
      onDraftMutated();
      return;
    }
    const result = await window.polivoSalesBilling.getTraderBill(postedBill.id);
    if (result.ok) {
      const bill = result.data as TraderBillRecordDto;
      setPostedBill(bill);
      await refreshBuyerSettlementReads(bill);
      setInfo(
        `Receipt ${payment.referenceNumber} recorded. Bill ${bill.billNumber} is now ${settlementLabelFromPaymentStatus(bill.paymentStatus)}.`,
      );
    }
    setSettlementMode(null);
    onDraftMutated();
  }

  useEffect(() => {
    if (context.billId || !context.draftId || !window.polivoSalesBilling) {
      if (!context.billId && !context.draftId) {
        setLoading(false);
        setFocusTarget("buyer");
      }
      return;
    }
    const gen = ++requestGen.current;
    setLoading(true);
    setViewMode("draft");
    void window.polivoSalesBilling.getDraft(context.draftId).then(async (result) => {
      if (gen !== requestGen.current) {
        return;
      }
      if (!result.ok) {
        setError(result.message);
        setLoading(false);
        return;
      }
      const draft = result.data as SaleDraftRecordDto;
      await applyLoadedDraft(draft);
      setLoading(false);
    });
    // Load once per draft open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context.draftId, context.billId, staffKey]);

  useEffect(() => {
    if (!vegetable || !window.polivoPackageRules) {
      packageRulesRequestGen.current += 1;
      packagesWithRulesRequestGen.current += 1;
      setPackageRules([]);
      setPackageRulesVegetableId(null);
      setPackageRulesLoadError(null);
      setPackagesWithRulesLabel(null);
      return;
    }
    const vegetableId = vegetable.id;
    const gen = ++packageRulesRequestGen.current;
    setPackageRules([]);
    setPackageRulesVegetableId(null);
    setPackageRulesLoadError(null);
    setPackagesWithRulesLabel(null);
    void window.polivoPackageRules.list(vegetableId).then((result) => {
      if (gen !== packageRulesRequestGen.current) {
        return;
      }
      if (!result.ok) {
        setPackageRules([]);
        setPackageRulesVegetableId(null);
        const message = packagingRulesLoadFailedMessage(result.message);
        setPackageRulesLoadError(message);
        return;
      }
      setPackageRulesLoadError(null);
      setPackageRulesVegetableId(vegetableId);
      setPackageRules(
        result.data.items.map((item) => ({
          packageTypeId: item.packageTypeId,
          deductionWeightHundredths: item.deductionWeightHundredths,
          rentPerPackageMinor: item.rentPerPackageMinor,
          revision: item.revision,
          isActive: item.isActive,
        })),
      );
    });
  }, [vegetable, packageRulesEpoch]);

  useEffect(() => {
    if (!vegetable || !rulesReadyForVegetable) {
      packagesWithRulesRequestGen.current += 1;
      setPackagesWithRulesLabel(null);
      return;
    }
    const activeRules = packageRules.filter((rule) => rule.isActive);
    if (activeRules.length === 0) {
      packagesWithRulesRequestGen.current += 1;
      setPackagesWithRulesLabel(null);
      return;
    }
    if (!window.polivoPackageTypes) {
      setPackagesWithRulesLabel(null);
      return;
    }
    const gen = ++packagesWithRulesRequestGen.current;
    const allowedIds = new Set(activeRules.map((rule) => rule.packageTypeId));
    void window.polivoPackageTypes.list({ active: "active", limit: 100 }).then((result) => {
      if (gen !== packagesWithRulesRequestGen.current) {
        return;
      }
      if (!result.ok) {
        setPackagesWithRulesLabel(null);
        return;
      }
      const matched = result.data.items
        .filter((item) => allowedIds.has(item.id))
        .map((item) => ({ shortCode: item.shortCode }));
      setPackagesWithRulesLabel(formatPackagesWithRulesLabel(matched));
    });
  }, [vegetable, rulesReadyForVegetable, packageRules]);

  useEffect(() => {
    if (!packageType || !vegetable || !rulesReadyForVegetable) {
      return;
    }
    const stillValid = packageRules.some(
      (rule) => rule.packageTypeId === packageType.id && rule.isActive,
    );
    if (!stillValid) {
      setPackageType(null);
    }
  }, [packageType, vegetable, packageRules, rulesReadyForVegetable]);

  useEffect(() => {
    if (!vegetable || !rulesReadyForVegetable || packageType !== null) {
      autoMapPackageRequestGen.current += 1;
      return;
    }
    const activeRules = packageRules.filter((rule) => rule.isActive);
    if (activeRules.length > 1) {
      autoMapPackageRequestGen.current += 1;
      setFocusTarget("package");
      // Imperative focus: setFocusTarget is a no-op if already "package".
      packageInputRef.current?.focus();
      return;
    }
    if (activeRules.length !== 1) {
      autoMapPackageRequestGen.current += 1;
      return;
    }
    if (!window.polivoPackageTypes) {
      return;
    }
    const onlyRule = activeRules[0]!;
    const gen = ++autoMapPackageRequestGen.current;
    void window.polivoPackageTypes.list({ active: "active", limit: 100 }).then((result) => {
      if (gen !== autoMapPackageRequestGen.current) {
        return;
      }
      if (!result.ok) {
        return;
      }
      const match = result.data.items.find((item) => item.id === onlyRule.packageTypeId);
      if (!match) {
        return;
      }
      setPackageType({
        id: match.id,
        shortCode: match.shortCode,
        displayName: match.displayName,
        active: match.isActive,
      });
      setFocusTarget("gross");
      grossRef.current?.focus();
    });
  }, [vegetable, rulesReadyForVegetable, packageRules, packageType]);

  useEffect(() => {
    if (focusTarget === "buyer") {
      buyerInputRef.current?.focus();
    } else if (focusTarget === "farmer") {
      farmerInputRef.current?.focus();
    } else if (focusTarget === "vegetable") {
      vegetableInputRef.current?.focus();
    } else if (focusTarget === "package") {
      packageInputRef.current?.focus();
    } else if (focusTarget === "gross") {
      grossRef.current?.focus();
    } else if (focusTarget === "price") {
      priceRef.current?.focus();
    } else if (focusTarget === "quantity") {
      quantityRef.current?.focus();
    } else if (focusTarget === "man_rent") {
      manRentRef.current?.focus();
    }
  }, [focusTarget]);

  async function applyLoadedDraft(draft: SaleDraftRecordDto): Promise<BuyerBillAcceptedLine[]> {
    setSaleId(draft.id);
    setDraftReferenceValue(draft.draftReference);
    setRevision(draft.revision);
    setBusinessDate(draft.businessDate);
    const buyerResult = window.polivoBuyers
      ? await window.polivoBuyers.get(draft.traderId)
      : { ok: false as const, message: "Buyers bridge missing." };
    if (buyerResult.ok) {
      setBuyer(buyerResult.data);
      await loadHistory(buyerResult.data.id, activeDateFilter || draft.businessDate);
    } else {
      // Classification unknown until identity reload succeeds — do not invent permanent.
      setBuyer({
        id: draft.traderId,
        shortCode: "?",
        displayName: "Loaded buyer",
        isActive: true,
        revision: 1,
        contactNumber: null,
        locality: null,
        createdAt: draft.createdAt,
        updatedAt: draft.updatedAt,
      });
    }
    const packageLookup = new Map<string, { shortCode: string; displayName: string }>();
    if (window.polivoPackageTypes) {
      const packages = await window.polivoPackageTypes.list({ active: "all", limit: 100 });
      if (packages.ok) {
        for (const item of packages.data.items) {
          packageLookup.set(item.id, {
            shortCode: item.shortCode,
            displayName: item.displayName,
          });
        }
      }
    }
    const accepted: BuyerBillAcceptedLine[] = [];
    for (const line of draft.lines) {
      const [farmerResult, vegResult] = await Promise.all([
        window.polivoFarmers?.get(line.farmerId),
        window.polivoVegetables?.get(line.vegetableId),
      ]);
      const packageType = packageLookup.get(line.packageTypeId);
      accepted.push(
        acceptedLineFromSaleDraftLine(line, {
          farmerShortCode: farmerResult?.ok ? farmerResult.data.shortCode : "?",
          farmerDisplayName: farmerResult?.ok ? farmerResult.data.displayName : "Farmer",
          farmerRegistrationClassification: farmerResult?.ok
            ? farmerResult.data.registrationClassification
            : undefined,
          vegetableShortCode: vegResult?.ok ? vegResult.data.shortCode : "?",
          vegetableDisplayName: vegResult?.ok ? vegResult.data.displayName : "Vegetable",
          packageTypeShortCode: packageType?.shortCode ?? "?",
          packageTypeDisplayName: packageType?.displayName ?? "Package",
        }),
      );
    }
    setLines(accepted);
    setManRentText("");
    setDirty(false);
    setEntryDirty(false);
    setConflict(null);
    setError(null);
    if (accepted.length > 0) {
      const last = accepted[accepted.length - 1]!;
      setRecall({
        vegetableId: last.vegetableId,
        vegetableShortCode: last.vegetableShortCode,
        vegetableDisplayName: last.vegetableDisplayName,
        packageTypeId: last.packageTypeId,
        packageTypeShortCode: last.packageTypeShortCode,
        packageTypeDisplayName: last.packageTypeDisplayName,
        unitPriceText: formatMoneyMinor(last.unitPricePerKgMinor),
        farmerId: last.farmerId,
        farmerShortCode: last.farmerShortCode,
        farmerDisplayName: last.farmerDisplayName,
      });
      // §25: next line starts on seeded farmer short-code input, not a committed chip.
      prepareNextLineFarmerEntry();
    } else {
      setFarmer(null);
      setFarmerSeedQuery("");
      setFocusTarget("farmer");
    }
    return accepted;
  }

  const loadHistory = useCallback(async (traderId: string, dateFilter?: string): Promise<void> => {
    if (!window.polivoSalesBilling) {
      setHistory([]);
      return;
    }
    const result = await window.polivoSalesBilling.listTraderBills({
      traderId,
      limit: 10,
      ...(dateFilter ? { businessDateFrom: dateFilter, businessDateTo: dateFilter } : {}),
    });
    if (!result.ok) {
      setHistory([]);
      return;
    }
    const data = result.data as { items: TraderBillListItem[] };
    setHistory(data.items ?? []);
  }, []);

  useEffect(() => {
    if (!buyer || viewMode !== "draft") {
      return;
    }
    void loadHistory(buyer.id, historyScope === "date" ? activeDateFilter || undefined : undefined);
  }, [buyer, viewMode, activeDateFilter, historyScope, loadHistory]);

  function clearLineEntry(preserveFarmer: boolean): void {
    if (!preserveFarmer) {
      setFarmer(null);
    }
    setVegetable(null);
    setPackageType(null);
    setPackagesWithRulesLabel(null);
    setGrossText("");
    setPriceText("");
    setQuantityText("1");
    setManRentText("");
    setEditingLineId(null);
    setEntryDirty(false);
    setDropEntryConfirm(false);
  }

  /** Remount farmer input blank and focused for the next line entry. */
  function prepareNextLineFarmerEntry(): void {
    setFarmer(null);
    setFarmerSeedQuery("");
    setFarmerSeedKey((key) => key + 1);
    setFocusTarget("farmer");
    window.setTimeout(() => {
      const input = farmerInputRef.current;
      if (!input) {
        return;
      }
      input.focus();
    }, 0);
  }

  function markEntryDirty(): void {
    setEntryDirty(true);
  }

  type EnsureDraftResult = {
    saleId: string;
    revision: number;
    businessDate: string;
    /** Present when create conflicted and the existing draft was reopened. */
    reopenedBaseLines?: BuyerBillAcceptedLine[];
  };

  async function ensureDraft(): Promise<EnsureDraftResult | null> {
    if (!buyer) {
      setError("Select a buyer before saving.");
      return null;
    }
    if (saleId && revision !== null) {
      if (!businessDate) {
        setError("Working date is required before saving.");
        return null;
      }
      return { saleId, revision, businessDate };
    }
    if (!canCreate || !window.polivoSalesBilling) {
      setError("Missing bills.create capability or sales bridge.");
      return null;
    }
    setBusy(true);
    const createDate = context.workingDate ?? businessDate ?? undefined;
    const result = await window.polivoSalesBilling.createDraft(
      {
        traderId: buyer.id,
        businessDate: createDate,
        lines: [],
      },
      newClientId("create"),
    );
    setBusy(false);
    if (!result.ok) {
      if (result.conflict && buyer) {
        const lookup = await lookupWorkingDraft(buyer.id, createDate ?? null, {
          anyDate: buyer.registrationClassification === "temporary",
        });
        if (lookup.status === "opened") {
          setInfo("Opened the existing working bill.");
          setError(null);
          setConflict(null);
          return {
            saleId: lookup.saleId,
            revision: lookup.revision,
            businessDate: lookup.businessDate,
            reopenedBaseLines: lookup.lines,
          };
        }
      }
      setError(result.message);
      return null;
    }
    const draft = result.data as SaleDraftRecordDto;
    setSaleId(draft.id);
    setDraftReferenceValue(draft.draftReference);
    setRevision(draft.revision);
    setBusinessDate(draft.businessDate);
    setDirty(false);
    onDraftMutated();
    return { saleId: draft.id, revision: draft.revision, businessDate: draft.businessDate };
  }

  async function persistLines(
    nextLines: BuyerBillAcceptedLine[],
  ): Promise<{ draft: SaleDraftRecordDto; lines: BuyerBillAcceptedLine[]; reopened: boolean } | null> {
    if (!canEditDraft && !(saleId === null && canCreate)) {
      setError("Missing bills.edit_draft capability.");
      return null;
    }
    if (!hostAvailable) {
      setError("Stall service unreachable. Durable save is disabled.");
      return null;
    }
    const ensured = await ensureDraft();
    if (!ensured) {
      return null;
    }
    if (!window.polivoSalesBilling) {
      return null;
    }
    if (!canEditDraft) {
      setError("Missing bills.edit_draft capability to save lines.");
      return null;
    }
    const linesToSave = ensured.reopenedBaseLines
      ? mergeReopenedDraftLines(ensured.reopenedBaseLines, nextLines)
      : nextLines;
    const date = ensured.businessDate;
    if (!date) {
      setError("Working date is required before saving.");
      return null;
    }
    setBusy(true);
    setConflict(null);
    const result = await window.polivoSalesBilling.updateDraft(
      ensured.saleId,
      {
        expectedRevision: ensured.revision,
        traderId: buyer!.id,
        businessDate: date,
        lines: toSaleDraftLines(linesToSave),
      },
      newClientId("update"),
    );
    setBusy(false);
    if (!result.ok) {
      if (result.conflict) {
        setConflict(
          result.message ||
            "A newer draft version exists. Reload the authoritative draft, then save again.",
        );
        return null;
      }
      setError(result.message);
      return null;
    }
    const draft = result.data as SaleDraftRecordDto;
    setSaleId(draft.id);
    setDraftReferenceValue(draft.draftReference);
    setRevision(draft.revision);
    setBusinessDate(draft.businessDate);
    setLines(linesToSave);
    setDirty(false);
    const reopened = ensured.reopenedBaseLines !== undefined;
    setInfo(
      reopened
        ? "Opened the existing working bill and saved the new line."
        : "Draft saved. No financial posting occurred.",
    );
    onDraftMutated();
    return { draft, lines: linesToSave, reopened };
  }

  async function saveDraft(options: { dropEntry?: boolean } = {}): Promise<boolean> {
    // `dropEntry` is used right after the unfinished line was cleared; the closure's
    // `entryDirty` is still true in that case, so it must not block the save.
    if (entryDirty && !options.dropEntry) {
      setError("Finish or clear the in-progress line before saving the draft.");
      return false;
    }
    if (!buyer) {
      setError("Select a buyer before saving.");
      return false;
    }
    if (lines.length === 0 && saleId === null) {
      const created = await ensureDraft();
      return created !== null;
    }
    const saved = await persistLines(lines);
    return saved !== null;
  }

  const closeAction = resolveBuyerBillCloseAction({
    busy,
    loading,
    dirty,
    entryDirty,
    saleId,
    lineCount: lines.length,
  });

  async function saveAndClose(): Promise<boolean> {
    if (closeAction === "noop") {
      return false;
    }
    if (closeAction === "confirm_drop_entry") {
      // Unfinished line: ask first. Nothing is saved or discarded until the operator confirms.
      setDropEntryConfirm(true);
      return false;
    }
    if (closeAction === "close_directly") {
      onRequestClose();
      return true;
    }
    const ok = await saveDraft();
    if (ok) {
      onRequestClose();
    }
    return ok;
  }

  /** Confirmed from the drop-line prompt: discard only the unfinished line, then close. */
  async function dropEntryAndClose(): Promise<boolean> {
    if (busy || loading) {
      return false;
    }
    clearLineEntry(false);
    setError(null);
    const action = resolveBuyerBillCloseAction({
      busy,
      loading,
      dirty,
      entryDirty: false,
      saleId,
      lineCount: lines.length,
    });
    if (action !== "save_and_close") {
      onRequestClose();
      return true;
    }
    const ok = await saveDraft({ dropEntry: true });
    if (ok) {
      onRequestClose();
    }
    return ok;
  }

  /** Dismiss the drop-line prompt and return focus to the in-progress line. */
  function keepEditingEntry(): void {
    setDropEntryConfirm(false);
    grossRef.current?.focus();
  }

  /** Plain Esc from the workspace listener. Returns true when this popup consumed the key. */
  function handleEscapeEntry(): boolean {
    const action = resolveBuyerBillEscapeAction({
      busy,
      loading,
      entryDirty,
      confirmDropOpen: dropEntryConfirm && entryDirty,
    });
    if (action === "dismiss_confirm") {
      keepEditingEntry();
      return true;
    }
    if (action === "clear_entry") {
      clearLineEntry(true);
      setError(null);
      setInfo("In-progress line cleared. Press Esc again to close.");
      return true;
    }
    return false;
  }

  useEffect(() => {
    if (viewMode !== "draft") {
      onRegisterSaveClose(null);
      return () => onRegisterSaveClose(null);
    }
    onRegisterSaveClose(() => saveAndClose());
    return () => onRegisterSaveClose(null);
    // Re-register when save dependencies change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    buyer,
    lines,
    saleId,
    revision,
    entryDirty,
    dirty,
    busy,
    loading,
    hostAvailable,
    businessDate,
    viewMode,
  ]);

  useEffect(() => {
    if (viewMode !== "draft") {
      onRegisterEscapeEntry(null);
      return () => onRegisterEscapeEntry(null);
    }
    onRegisterEscapeEntry(() => handleEscapeEntry());
    return () => onRegisterEscapeEntry(null);
    // Re-register when the Esc decision inputs change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, loading, entryDirty, dropEntryConfirm, viewMode]);

  async function acceptLine(): Promise<void> {
    if (!enterGuard.current.begin({ repeat: false })) {
      return;
    }
    try {
      if (!canMutate) {
        setError(
          hostAvailable
            ? "Draft mutations are unavailable for this session."
            : "Stall service unreachable.",
        );
        return;
      }
      if (!buyer) {
        setError("Select a buyer first.");
        setFocusTarget("buyer");
        return;
      }
      if (!farmer) {
        setError("Select a farmer.");
        setFocusTarget("farmer");
        return;
      }
      if (!vegetable || !packageType) {
        setError("Select vegetable and package type.");
        return;
      }
      if (!activeRule) {
        setError(
          packageRulesLoadError ??
            missingPackagingRuleMessage({
              vegetableShortCode: vegetable.shortCode,
              packageTypeShortCode: packageType.shortCode,
            }),
        );
        return;
      }
      const built = buildBuyerBillLine({
        lineId: editingLineId ?? undefined,
        farmerId: farmer.id,
        farmerShortCode: farmer.shortCode,
        farmerDisplayName: farmer.displayName,
        farmerRegistrationClassification: farmer.registrationClassification,
        vegetableId: vegetable.id,
        vegetableShortCode: vegetable.shortCode,
        vegetableDisplayName: vegetable.displayName,
        packageTypeId: packageType.id,
        packageTypeShortCode: packageType.shortCode,
        packageTypeDisplayName: packageType.displayName,
        quantityText,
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
      const nextLines = editingLineId
        ? lines.map((line) => (line.lineId === editingLineId ? built.line : line))
        : [...lines, built.line];
      const saved = await persistLines(nextLines);
      if (!saved) {
        return;
      }
      setLines(saved.lines);
      setRecall({
        vegetableId: built.line.vegetableId,
        vegetableShortCode: built.line.vegetableShortCode,
        vegetableDisplayName: built.line.vegetableDisplayName,
        packageTypeId: built.line.packageTypeId,
        packageTypeShortCode: built.line.packageTypeShortCode,
        packageTypeDisplayName: built.line.packageTypeDisplayName,
        unitPriceText: formatMoneyMinor(built.line.unitPricePerKgMinor),
        farmerId: built.line.farmerId,
        farmerShortCode: built.line.farmerShortCode,
        farmerDisplayName: built.line.farmerDisplayName,
      });
      clearLineEntry(false);
      setSelectedLineId(built.line.lineId);
      setInfo(
        saved.reopened
          ? "Opened the existing working bill and saved the new line."
          : "Line accepted. Draft saved.",
      );
      prepareNextLineFarmerEntry();
      setError(null);
      void refreshAdrPreview(saved.draft.id);
    } finally {
      enterGuard.current.end();
    }
  }

  async function refreshAdrPreview(id: string): Promise<void> {
    if (!window.polivoSalesBilling || !canEditDraft) {
      return;
    }
    const result = await window.polivoSalesBilling.previewDraft(id);
    if (result.ok) {
      setAdrPreview(result.data as SalePreviewResponse);
    }
  }

  async function resolveFinalization(idempotencyKey: string, currentSaleId: string): Promise<void> {
    if (!window.polivoSalesBilling) {
      return;
    }
    const lookup = await window.polivoSalesBilling.lookupFinalization(idempotencyKey);
    if (lookup.ok) {
      const data = lookup.data as FinalizeSaleResponse;
      await clearFinalizeInFlight();
      enterPostedMode(data.bill, printAfterFinalizeRef.current);
      return;
    }
    const draftStatus = await window.polivoSalesBilling.getDraft(currentSaleId);
    if (draftStatus.ok) {
      setViewMode("outcome_unknown");
      setError(
        "Still checking whether the bill was finalized. Closing this popup does not cancel a submitted finalization.",
      );
      return;
    }
    if (draftStatus.code === "NOT_FOUND" || /finaliz/i.test(draftStatus.message)) {
      const billLookup = await window.polivoSalesBilling.listTraderBills({ limit: 5 });
      if (billLookup.ok && !billLookup.stale) {
        const data = billLookup.data as { items: Array<{ saleId: string; id: string }> };
        const match = data.items.find((item) => item.saleId === currentSaleId);
        if (match) {
          const bill = await window.polivoSalesBilling.getTraderBill(match.id);
          if (bill.ok) {
            await clearFinalizeInFlight();
            enterPostedMode(bill.data as TraderBillRecordDto, printAfterFinalizeRef.current);
            return;
          }
        }
      }
    }
    setViewMode("outcome_unknown");
  }

  async function clearFinalizeInFlight(): Promise<void> {
    await window.polivoSalesBilling?.clearFinalizeRecovery();
    finalizeInFlightRef.current = false;
    finalizeKeyRef.current = null;
  }

  function enterPostedMode(
    bill: TraderBillRecordDto,
    shouldPrint: boolean,
    receiptPosted = false,
  ): void {
    setPostedBill(bill);
    setConfirmSummary(null);
    setAmountReceivedText("");
    setAdrPreview(null);
    setDirty(false);
    setEntryDirty(false);
    setViewMode("posted");
    const issued = receiptPosted
      ? `Issued buyer bill ${bill.billNumber}. Cash received today was recorded.`
      : `Issued buyer bill ${bill.billNumber}. No payment was posted.`;
    setInfo(issued);
    onDraftMutated();
    if (shouldPrint && canPrint) {
      printAfterFinalizeRef.current = false;
      setAutoPrintPending(true);
      setInfo(
        receiptPosted
          ? `Issued buyer bill ${bill.billNumber}. Cash received today was recorded. Print uses the committed document and does not re-finalize.`
          : `Issued buyer bill ${bill.billNumber}. Print uses the committed document and does not re-finalize.`,
      );
    }
  }

  async function beginFinalizeReview(intent: FinalizeIntent): Promise<void> {
    const gate = checkFinalizePreconditions({
      canFinalize: effectiveCanFinalize,
      hostAvailable,
      signedIn,
      saleId,
      revision,
      buyer,
      lines,
      entryDirty,
      busy,
    });
    if (!gate.ok) {
      setError(gate.message);
      return;
    }
    if (intent === "finish_and_print" && !canPrint) {
      setError("Missing documents.print capability for Finish + Print.");
      return;
    }
    if (dirty) {
      const saved = await saveDraft();
      if (!saved) {
        return;
      }
    }
    if (!saleId || !window.polivoSalesBilling || !buyer) {
      setError("Save the draft before finalizing.");
      return;
    }
    setBusy(true);
    setError(null);
    const previewResult = await window.polivoSalesBilling.previewDraft(saleId);
    setBusy(false);
    if (!previewResult.ok) {
      if (previewResult.conflict) {
        setConflict(previewResult.message);
        return;
      }
      setError(previewResult.message);
      return;
    }
    const preview = previewResult.data as SalePreviewResponse;
    setAdrPreview(preview);
    if (!preview.readyToFinalize || !preview.calculationFingerprint) {
      setError(
        preview.issues.map((issue) => issue.message).join(" ") ||
          "Authoritative preview is not ready to finalize.",
      );
      return;
    }
    const summary = buildFinalizeConfirmSummary({
      buyerShortCode: buyer.shortCode,
      buyerDisplayName: buyer.displayName,
      workingDate: preview.businessDate,
      draftReference: preview.draftReference ?? draftReferenceValue ?? saleId,
      lines,
      preview,
      packagingRentPreviewMinor: summarizeBuyerBillLines(lines).packagingRentMinor,
      buyer,
    });
    setConfirmSummary(summary);
    setAmountReceivedText("");
    setFinalizeIntent(intent);
    printAfterFinalizeRef.current = intent === "finish_and_print";
    setViewMode("confirm");
    setInfo("Confirm finalization. Leave Amount received today blank to finish unpaid.");
  }

  async function confirmFinalize(): Promise<void> {
    if (!enterGuard.current.begin({ repeat: false })) {
      return;
    }
    try {
      if (!effectiveCanFinalize || !window.polivoSalesBilling || !saleId || !confirmSummary) {
        return;
      }
      if (!confirmSummary.readyToFinalize || !confirmSummary.calculationFingerprint) {
        setError("Review is not ready. Return to the draft and refresh the calculation.");
        setViewMode("draft");
        return;
      }
      const amountReceived = resolveAmountReceivedToday(
        canReceive ? amountReceivedText : "",
        confirmSummary.finalTotalMinor,
      );
      if (!amountReceived.ok) {
        setError(amountReceived.message);
        return;
      }
      const receivedNowMinor = amountReceived.receivedNowMinor;
      if (finalizeInFlightRef.current && finalizeKeyRef.current) {
        setViewMode("pending");
        await resolveFinalization(finalizeKeyRef.current, saleId);
        return;
      }
      const key = finalizeKeyRef.current ?? newClientId("finalize");
      finalizeKeyRef.current = key;
      finalizeInFlightRef.current = true;
      const payload = {
        expectedRevision: confirmSummary.draftRevision,
        expectedCalculationFingerprint: confirmSummary.calculationFingerprint,
      };
      await window.polivoSalesBilling.setFinalizeRecovery({
        saleId,
        idempotencyKey: key,
        expectedRevision: payload.expectedRevision,
        expectedCalculationFingerprint: payload.expectedCalculationFingerprint,
        startedAt: new Date().toISOString(),
      });
      setViewMode("pending");
      setBusy(true);
      setError(null);
      try {
        const result = await window.polivoSalesBilling.finalizeDraft(saleId, payload, key);
        if (!result.ok) {
          const kind = classifyFinalizeFailure({
            conflict: result.conflict,
            code: result.code,
            message: result.message,
          });
          if (shouldResolveFinalizeOutcome(kind)) {
            setViewMode("outcome_unknown");
            setError("Checking whether the bill was finalized…");
            await resolveFinalization(key, saleId);
            return;
          }
          await clearFinalizeInFlight();
          setBusy(false);
          if (
            kind === "definite_conflict" &&
            /revision|modified by another/i.test(result.message)
          ) {
            setConflict(result.message);
            setViewMode("draft");
            return;
          }
          setError(result.message);
          setViewMode("confirm");
          return;
        }
        const data = result.data as FinalizeSaleResponse;
        await clearFinalizeInFlight();
        const shouldPrint = printAfterFinalizeRef.current;
        let bill = data.bill;
        if (receivedNowMinor > 0) {
          const receipt = await postCurrentBillCashReceipt({
            partyId: buyer?.id ?? bill.traderId,
            billId: bill.id,
            amountMinor: receivedNowMinor,
            businessDate: confirmSummary.workingDate,
            idempotencyKey: newClientId("receipt"),
          });
          if (!receipt.ok) {
            printAfterFinalizeRef.current = false;
            setBusy(false);
            enterPostedMode(bill, false);
            setError(
              `${receipt.message} The bill is posted. Print was not started. Use Receive payment on this bill.`,
            );
            return;
          }
          try {
            const refreshed = await window.polivoSalesBilling.getTraderBill(bill.id);
            if (refreshed.ok) {
              bill = refreshed.data as TraderBillRecordDto;
            }
          } catch {
            // The receipt posted. Keep the bill returned by finalization if the refresh fails.
          }
        }
        setBusy(false);
        enterPostedMode(bill, shouldPrint, receivedNowMinor > 0);
        if (receivedNowMinor > 0) {
          void refreshBuyerSettlementReads(bill);
        }
      } catch {
        setBusy(false);
        setViewMode("outcome_unknown");
        setError("Checking whether the bill was finalized…");
        await resolveFinalization(key, saleId);
      }
    } finally {
      enterGuard.current.end();
    }
  }

  function cancelConfirm(): void {
    if (viewMode === "pending" || viewMode === "outcome_unknown") {
      setInfo(
        "A submitted finalization is not cancelled by leaving confirmation. Resolve the outcome before starting another finalize.",
      );
      return;
    }
    setConfirmSummary(null);
    setAmountReceivedText("");
    setViewMode("draft");
    setInfo(null);
  }

  async function triggerAutoPrint(documentId: string): Promise<void> {
    if (!canPrint || !window.polivoPrint) {
      setAutoPrintPending(false);
      return;
    }
    setAutoPrintPending(false);
    const api = window.polivoPrint;
    await api.flushPendingOutcome();
    const configResult = await api.getConfig();
    if (!configResult.ok || !configResult.data) {
      setError("Bill finalized. Print config is unavailable — use Retry Print on the posted bill.");
      return;
    }
    const result = await api.print({
      documentKind: "buyer_bill",
      documentId,
      classification: "initial",
    });
    if (!result.ok) {
      setError(
        `Bill finalized. Printing failed: ${result.message}. Use Retry Print — do not re-finalize.`,
      );
      return;
    }
    setInfo("Bill finalized and print job submitted for the committed document.");
  }

  useEffect(() => {
    if (!autoPrintPending || !postedBill) {
      return;
    }
    void triggerAutoPrint(postedBill.id);
    // Fire once when Finish + Print lands on the posted bill.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrintPending, postedBill?.id]);

  async function removeLineById(lineId: string): Promise<void> {
    setDeleteConfirmLine(null);
    const nextLines = lines.filter((line) => line.lineId !== lineId);
    const saved = await persistLines(nextLines);
    if (!saved) {
      return;
    }
    setLines(saved.lines);
    if (editingLineId === lineId) {
      clearLineEntry(false);
    }
    if (selectedLineId === lineId) {
      setSelectedLineId(null);
    }
    setInfo("Line removed. Draft saved.");
    void refreshAdrPreview(saved.draft.id);
  }

  function requestDeleteLine(line: BuyerBillAcceptedLine): void {
    if (mutationsBlocked || busy || loading) {
      return;
    }
    setSelectedLineId(line.lineId);
    setDeleteConfirmLine(line);
  }

  function removeSelectedLine(): void {
    if (!selectedLineId) {
      setError("Select a draft line to remove.");
      return;
    }
    const target = lines.find((line) => line.lineId === selectedLineId);
    if (!target) {
      return;
    }
    requestDeleteLine(target);
  }

  async function discardDraft(): Promise<void> {
    if (!saleId || revision === null || !window.polivoSalesBilling) {
      clearLineEntry(false);
      setLines([]);
      setSaleId(null);
      setDraftReferenceValue(null);
      setRevision(null);
      setDiscardConfirm(false);
      setManRentText("");
      setDirty(false);
      setEntryDirty(false);
      onRequestClose();
      return;
    }
    setBusy(true);
    const result = await window.polivoSalesBilling.abandonDraft(
      saleId,
      { expectedRevision: revision },
      newClientId("abandon"),
    );
    setBusy(false);
    if (!result.ok) {
      if (result.conflict) {
        setConflict(result.message);
        return;
      }
      setError(result.message);
      return;
    }
    setDiscardConfirm(false);
    onDraftMutated();
    onRequestClose();
  }

  async function reloadAuthoritative(): Promise<void> {
    if (!saleId || !window.polivoSalesBilling) {
      return;
    }
    setBusy(true);
    const result = await window.polivoSalesBilling.getDraft(saleId);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    await applyLoadedDraft(result.data as SaleDraftRecordDto);
    setConflict(null);
    setInfo("Reloaded the authoritative draft. Review before saving again.");
  }

  function loadLineIntoEntry(line: BuyerBillAcceptedLine, target: FocusTarget = "gross"): void {
    setEditingLineId(line.lineId);
    setSelectedLineId(line.lineId);
    if (target === "farmer") {
      setFarmer(null);
      setFarmerSeedQuery(line.farmerShortCode);
      setFarmerSeedKey((key) => key + 1);
    } else {
      setFarmer({
        id: line.farmerId,
        shortCode: line.farmerShortCode,
        displayName: line.farmerDisplayName,
        isActive: true,
        revision: 1,
        contactNumber: null,
        locality: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...(line.farmerRegistrationClassification
          ? { registrationClassification: line.farmerRegistrationClassification }
          : {}),
      });
    }
    setVegetable({
      id: line.vegetableId,
      shortCode: line.vegetableShortCode,
      displayName: line.vegetableDisplayName,
      active: true,
    });
    setPackageType({
      id: line.packageTypeId,
      shortCode: line.packageTypeShortCode,
      displayName: line.packageTypeDisplayName,
      active: true,
    });
    setGrossText(formatWeightMajor(line.grossWeightHundredths));
    setPriceText(formatMoneyMinor(line.unitPricePerKgMinor));
    setQuantityText(String(line.packageQuantity));
    setManRentText(line.manRentMinor > 0 ? formatMoneyMinor(line.manRentMinor) : "");
    setEntryDirty(true);
    setError(null);
    setFocusTarget(target);
    window.setTimeout(() => {
      const targetInput =
        target === "farmer"
          ? farmerInputRef.current
          : target === "vegetable"
            ? vegetableInputRef.current
            : target === "package"
              ? packageInputRef.current
              : target === "price"
                ? priceRef.current
                : target === "quantity"
                  ? quantityRef.current
                  : target === "man_rent"
                    ? manRentRef.current
                    : grossRef.current;
      targetInput?.focus();
      targetInput?.select();
    }, 0);
  }

  type WorkingDraftLookup =
    | {
        status: "opened";
        saleId: string;
        revision: number;
        businessDate: string;
        lines: BuyerBillAcceptedLine[];
      }
    | { status: "none" }
    | { status: "unavailable" };

  async function lookupWorkingDraft(
    traderId: string,
    date: string | null,
    options: { anyDate?: boolean } = {},
  ): Promise<WorkingDraftLookup> {
    const anyDate = options.anyDate === true;
    if (
      (!anyDate && !date) ||
      !window.polivoSalesBilling?.listDrafts ||
      !window.polivoSalesBilling.getDraft
    ) {
      return { status: "none" };
    }
    const listed = await window.polivoSalesBilling.listDrafts({
      traderId,
      ...(anyDate || !date ? {} : { businessDate: date }),
      limit: 20,
    });
    if (!listed.ok) {
      setError(listed.message);
      return { status: "unavailable" };
    }
    const data = listed.data as { items?: OpenWorkingDraftCandidate[] };
    const picked = pickOpenWorkingDraft(data.items ?? [], anyDate ? null : date);
    if (!picked) {
      return { status: "none" };
    }
    const loaded = await window.polivoSalesBilling.getDraft(picked.id);
    if (!loaded.ok) {
      setError(loaded.message);
      return { status: "unavailable" };
    }
    const draft = loaded.data as SaleDraftRecordDto;
    const lines = await applyLoadedDraft(draft);
    return {
      status: "opened",
      saleId: draft.id,
      revision: draft.revision,
      businessDate: draft.businessDate,
      lines,
    };
  }

  function resetToBuyerSelect(): void {
    setBuyer(null);
    setHistory([]);
    setLines([]);
    setSelectedLineId(null);
    setEditingLineId(null);
    setSaleId(null);
    setDraftReferenceValue(null);
    setRevision(null);
    setBusinessDate(context.workingDate);
    setManRentText("");
    setDirty(false);
    setEntryDirty(false);
    setRecall(emptyRecallMemory());
    setFarmer(null);
    setFarmerSeedQuery("");
    setVegetable(null);
    setPackageType(null);
    setGrossText("");
    setPriceText("");
    setQuantityText("1");
    setAdrPreview(null);
    setConflict(null);
    setError(null);
    setInfo(null);
    setFocusTarget("buyer");
  }

  async function shiftBuyer(): Promise<void> {
    if (!buyer || busy || !draftMutationsAllowed) {
      return;
    }
    const hadLines = lines.length > 0;
    clearLineEntry(false);
    if (hadLines) {
      const saved = await persistLines(lines);
      if (!saved) {
        return;
      }
    }
    resetToBuyerSelect();
    if (hadLines) {
      setInfo("Working bill saved. Select the next buyer.");
    }
  }

  async function loadRecentDrafts(): Promise<void> {
    if (!hostAvailable || !signedIn || !window.polivoSalesBilling?.listDrafts) {
      setRecentDrafts([]);
      setSelectedRecentDraftIndex(null);
      return;
    }
    const gen = ++recentDraftsRequestGen.current;
    const collected: SaleDraftListItemDto[] = [];
    let cursor: string | undefined;
    // Fetch open drafts for the active date filter (latest first) across pages.
    for (let page = 0; page < 10; page += 1) {
      const listed = await window.polivoSalesBilling.listDrafts({
        limit: 100,
        ...(activeDateFilter ? { businessDate: activeDateFilter } : {}),
        ...(cursor ? { cursor } : {}),
      });
      if (gen !== recentDraftsRequestGen.current) {
        return;
      }
      if (!listed.ok) {
        if (page === 0) {
          setRecentDrafts([]);
          setSelectedRecentDraftIndex(null);
        }
        return;
      }
      const data = listed.data as {
        items?: SaleDraftListItemDto[];
        nextCursor?: string | null;
      };
      collected.push(...(data.items ?? []));
      if (!data.nextCursor) {
        break;
      }
      cursor = data.nextCursor;
    }
    setRecentDrafts(collected);
    setSelectedRecentDraftIndex(null);
  }

  async function openRecentDraftById(draftId: string): Promise<void> {
    if (busy || loading || !window.polivoSalesBilling?.getDraft) {
      return;
    }
    setBusy(true);
    const loaded = await window.polivoSalesBilling.getDraft(draftId);
    setBusy(false);
    if (!loaded.ok) {
      setError(loaded.message);
      return;
    }
    setBillsFinderOpen(false);
    await applyLoadedDraft(loaded.data as SaleDraftRecordDto);
    setInfo("Opened the working bill.");
    setError(null);
  }

  async function openFinalizedBillById(billId: string): Promise<void> {
    if (busy || loading || !window.polivoSalesBilling?.getTraderBill) {
      return;
    }
    if (entryDirty) {
      setError("Save or clear the unfinished line before opening another bill.");
      return;
    }
    setBusy(true);
    const loaded = await window.polivoSalesBilling.getTraderBill(billId);
    setBusy(false);
    if (!loaded.ok) {
      setError(loaded.message);
      return;
    }
    setBillsFinderOpen(false);
    setPostedBill(loaded.data as TraderBillRecordDto);
    setViewMode("posted");
    setError(null);
  }

  const loadDateFinalizedBills = useCallback(async (): Promise<void> => {
    if (!hostAvailable || !signedIn || !window.polivoSalesBilling?.listTraderBills) {
      setDateFinalizedBills([]);
      return;
    }
    const gen = ++dateFinalizedBillsRequestGen.current;
    setDateFinalizedBillsLoading(true);
    const result = await window.polivoSalesBilling.listTraderBills({
      limit: 50,
      ...(activeDateFilter
        ? { businessDateFrom: activeDateFilter, businessDateTo: activeDateFilter }
        : {}),
    });
    if (gen !== dateFinalizedBillsRequestGen.current) {
      return;
    }
    setDateFinalizedBillsLoading(false);
    if (!result.ok) {
      setDateFinalizedBills([]);
      return;
    }
    const data = result.data as { items?: TraderBillListItem[] };
    setDateFinalizedBills(data.items ?? []);
  }, [hostAvailable, signedIn, activeDateFilter]);

  useEffect(() => {
    if (viewMode !== "draft" || loading || !hostAvailable || !signedIn) {
      return;
    }
    void loadRecentDrafts();
    // Refresh open drafts whenever entering draft mode or changing the filter date.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, buyer, loading, hostAvailable, signedIn, activeDateFilter]);

  useEffect(() => {
    if (!billsFinderOpen || viewMode !== "draft" || loading || !hostAvailable || !signedIn) {
      return;
    }
    void loadDateFinalizedBills();
  }, [billsFinderOpen, viewMode, loading, hostAvailable, signedIn, loadDateFinalizedBills]);

  useEffect(() => {
    if (
      viewMode !== "draft" ||
      busy ||
      loading ||
      dropEntryConfirm ||
      deleteConfirmLine !== null ||
      billsFinderOpen ||
      discardConfirm ||
      correctionOpen ||
      returnsOpen
    ) {
      bareShiftPendingRef.current = false;
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Shift" &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !event.repeat
      ) {
        bareShiftPendingRef.current = true;
      } else {
        bareShiftPendingRef.current = false;
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== "Shift" || !bareShiftPendingRef.current) {
        return;
      }
      bareShiftPendingRef.current = false;
      if (document.querySelector('[aria-label="Party not found"]') !== null) {
        return;
      }
      if (buyer !== null) {
        void shiftBuyer();
      } else {
        setFocusTarget("buyer");
        buyerInputRef.current?.focus();
        void loadRecentDrafts();
      }
    };
    const cancelBareShift = () => {
      bareShiftPendingRef.current = false;
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("pointerdown", cancelBareShift, true);
    window.addEventListener("blur", cancelBareShift);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("pointerdown", cancelBareShift, true);
      window.removeEventListener("blur", cancelBareShift);
    };
    // Keep standalone Shift tap synced with current buyer and draft state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    viewMode,
    busy,
    loading,
    dropEntryConfirm,
    deleteConfirmLine,
    billsFinderOpen,
    discardConfirm,
    correctionOpen,
    returnsOpen,
    buyer,
    lines,
    saleId,
    revision,
    hostAvailable,
    signedIn,
    businessDate,
  ]);

  useEffect(() => {
    if (
      viewMode !== "draft" ||
      mutationsBlocked ||
      busy ||
      loading ||
      dropEntryConfirm ||
      deleteConfirmLine !== null ||
      billsFinderOpen ||
      discardConfirm ||
      correctionOpen ||
      returnsOpen ||
      !selectedLineId
    ) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Delete" || event.ctrlKey || event.altKey || event.metaKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[aria-label="Party not found"]') !== null) {
        return;
      }
      const line = lines.find((item) => item.lineId === selectedLineId);
      if (!line) {
        return;
      }
      event.preventDefault();
      setDeleteConfirmLine(line);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    viewMode,
    mutationsBlocked,
    busy,
    loading,
    dropEntryConfirm,
    deleteConfirmLine,
    billsFinderOpen,
    discardConfirm,
    correctionOpen,
    returnsOpen,
    selectedLineId,
    lines,
  ]);

  async function commitBuyer(party: PartyRecord): Promise<void> {
    const lookupDate = activeDateFilter || context.workingDate;
    const anyDate = party.registrationClassification === "temporary";
    if ((lookupDate || anyDate) && window.polivoSalesBilling) {
      setBusy(true);
      const lookup = await lookupWorkingDraft(party.id, lookupDate, { anyDate });
      setBusy(false);
      if (lookup.status === "opened") {
        setInfo("Opened the working bill for this buyer.");
        setError(null);
        return;
      }
      if (lookup.status === "unavailable") {
        return;
      }
    }
    setBusinessDate(context.workingDate);
    setBuyer(party);
    setDirty(true);
    setError(null);
    if (isFilteringOtherDate && context.workingDate && !anyDate) {
      setInfo(
        `No open draft for ${party.displayName} on ${activeDateFilter}. Started a new bill on Today (${context.workingDate}).`,
      );
    }
    void loadHistory(party.id, activeDateFilter || undefined);
    setFocusTarget("farmer");
  }

  function commitFarmer(party: PartyRecord): void {
    setFarmer(party);
    markEntryDirty();
    setError(null);
    setFocusTarget("vegetable");
  }

  const loadAllActiveVegetables = useCallback(async (): Promise<void> => {
    if (typeof window.polivoVegetables?.list !== "function") {
      setVegetablesLoadError("Vegetables bridge missing.");
      return;
    }
    const collected: ReferenceOption[] = [];
    const seenIds = new Set<string>();
    let cursor: string | undefined;
    for (let page = 0; page < MAX_CATALOG_PAGES; page += 1) {
      const result = await window.polivoVegetables.list({
        active: "active",
        limit: 100,
        ...(cursor ? { cursor } : {}),
      });
      if (!result.ok) {
        setVegetablesLoadError(result.message);
        return;
      }
      for (const item of result.data.items) {
        if (seenIds.has(item.id)) {
          continue;
        }
        seenIds.add(item.id);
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
    setVegetablesLoadError(null);
    setAllActiveVegetables(collected);
  }, []);

  const loadAllActivePackages = useCallback(async (): Promise<void> => {
    if (typeof window.polivoPackageTypes?.list !== "function") {
      setPackagesLoadError("Package types bridge missing.");
      return;
    }
    const collected: ReferenceOption[] = [];
    const seenIds = new Set<string>();
    let cursor: string | undefined;
    for (let page = 0; page < MAX_CATALOG_PAGES; page += 1) {
      const result = await window.polivoPackageTypes.list({
        active: "active",
        limit: 100,
        ...(cursor ? { cursor } : {}),
      });
      if (!result.ok) {
        setPackagesLoadError(result.message);
        return;
      }
      for (const item of result.data.items) {
        if (seenIds.has(item.id)) {
          continue;
        }
        seenIds.add(item.id);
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
    setPackagesLoadError(null);
    setAllActivePackages(collected);
  }, []);

  useEffect(() => {
    if (!hostAvailable || !signedIn) {
      return;
    }
    void loadAllActiveVegetables();
    void loadAllActivePackages();
    if (typeof window.polivoCommissionPolicy?.getActive === "function") {
      let cancelled = false;
      void window.polivoCommissionPolicy
        .getActive()
        .then((res) => {
          if (cancelled || !res.ok || res.data.status !== "configured" || !res.data.activeVersion) {
            return;
          }
          setActiveCommissionPolicy({
            policyId: res.data.stallId,
            versionId: res.data.activeVersion.id,
            rateBasis: res.data.rateBasis,
            roundingRuleId: "half_up_money_times_weight_v1",
            algorithmVersion: "stall_default_bands_v1",
            bands: res.data.activeVersion.bands,
          });
        })
        .catch(() => {
          // Commission preview is optional; ignore if unavailable or unpermitted.
        });
      return () => {
        cancelled = true;
      };
    }
    return undefined;
  }, [hostAvailable, signedIn, packageRulesEpoch, loadAllActiveVegetables, loadAllActivePackages]);

  const eligiblePackagesForVegetable = useMemo(() => {
    if (!vegetable || !rulesReadyForVegetable || allActivePackages === null) {
      return [];
    }
    return filterPackagesByActiveRules(allActivePackages, packageRules);
  }, [vegetable, rulesReadyForVegetable, allActivePackages, packageRules]);

  function handlePlusInVegetable(): void {
    if (!recall.vegetableId || !recall.vegetableShortCode || !recall.vegetableDisplayName) {
      setInfo("No previous vegetable to recall.");
      return;
    }
    setVegetable({
      id: recall.vegetableId,
      shortCode: recall.vegetableShortCode,
      displayName: recall.vegetableDisplayName,
      active: true,
    });
    if (recall.packageTypeId && recall.packageTypeShortCode && recall.packageTypeDisplayName) {
      setPackageType({
        id: recall.packageTypeId,
        shortCode: recall.packageTypeShortCode,
        displayName: recall.packageTypeDisplayName,
        active: true,
      });
    } else {
      setPackageType(null);
    }
    markEntryDirty();
    setInfo(null);
    setFocusTarget("gross");
  }

  function handlePlusInPrice(): void {
    if (!recall.unitPriceText) {
      setInfo("No previous price to recall.");
      return;
    }
    setPriceText(recall.unitPriceText);
    markEntryDirty();
    setInfo(null);
    setFocusTarget("quantity");
  }

  const summary = summarizeBuyerBillLines(lines);
  const draftReference = resolveDraftReferenceLabel({
    saleId,
    draftReference: draftReferenceValue,
  });
  const finishEnabled =
    effectiveCanFinalize &&
    hostAvailable &&
    signedIn &&
    !busy &&
    viewMode === "draft" &&
    saleId !== null &&
    lines.length > 0 &&
    !entryDirty;

  if (!hostAvailable) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Host unavailable</AlertTitle>
        <AlertDescription>
          Durable draft mutations are disabled until the stall service is reachable.
        </AlertDescription>
      </Alert>
    );
  }

  if (!signedIn) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Sign in required</AlertTitle>
        <AlertDescription>Sign in as Billing Staff or Owner to edit buyer drafts.</AlertDescription>
      </Alert>
    );
  }

  if (loading) {
    return <LoadingState label={context.billId ? "Loading posted bill…" : "Loading draft…"} />;
  }

  if (viewMode === "posted" && postedBill && correctionOpen) {
    return (
      <div className={POPUP_VIEW}>
        <CorrectionReversalPopup
          mode="buyer_correction"
          target={{
            kind: "sale",
            saleId: postedBill.saleId,
            billId: postedBill.id,
            billNumber: postedBill.billNumber,
            sourceRevision: 1,
            paymentStatus: postedBill.paymentStatus,
          }}
          hostAvailable={hostAvailable}
          signedIn={signedIn}
          canCorrect={canCorrect}
          canCancel={canCancel}
          canReverse={false}
          staffKey={staffKey}
          onCompleted={() => {
            setCorrectionOpen(false);
            onDraftMutated();
          }}
          onRequestClose={() => setCorrectionOpen(false)}
        />
      </div>
    );
  }

  if (viewMode === "posted" && postedBill && returnsOpen) {
    return (
      <div className={POPUP_VIEW}>
        <ReturnsPopup
          entry={{
            returnMode: "buyer",
            saleId: postedBill.saleId,
            billId: postedBill.id,
            billNumber: postedBill.billNumber,
            partyId: postedBill.traderId,
          }}
          hostAvailable={hostAvailable}
          signedIn={signedIn}
          staffKey={staffKey}
          onRequestClose={() => setReturnsOpen(false)}
        />
      </div>
    );
  }

  if (viewMode === "posted" && postedBill && settlementMode) {
    return (
      <BillToBillAllocation
        mode={settlementMode}
        partyKind="trader"
        partyId={postedBill.traderId}
        partyShortCode={postedBill.traderShortCode}
        partyDisplayName={postedBill.traderDisplayName}
        isTemporaryParty={false}
        focusBillId={postedBill.id}
        paymentStatus={postedBill.paymentStatus}
        hostAvailable={hostAvailable}
        signedIn={signedIn}
        canReceive={canReceive}
        canPay={false}
        canCheque={false}
        canPrint={canPrint}
        staffKey={staffKey}
        onSettled={(payment) => void reloadPostedBillAfterSettlement(payment)}
        onRequestClose={() => setSettlementMode(null)}
        onUnsavedChange={onUnsavedChange}
      />
    );
  }

  if (viewMode === "posted" && postedBill) {
    const settledFromStatus = postedBillSettledMinor(postedBill);
    const outstandingFromStatus = postedBillOutstandingMinor(postedBill);
    const outstandingMinor =
      obligationRemainingMinor !== null ? obligationRemainingMinor : outstandingFromStatus;
    const settledMinor =
      outstandingMinor !== null
        ? postedBill.totalAmountMinor - outstandingMinor
        : settledFromStatus;
    const settlementDisabledReason = !canReceive
      ? "Missing payments.receive_trader (Decision 01 unresolved)."
      : postedBill.paymentStatus === "fully_paid"
        ? "Bill is fully paid."
        : null;
    return (
      <div className={POPUP_VIEW} aria-label="Posted buyer bill">
        <header className="grid grid-cols-2 gap-3 rounded-lg border border-border border-t-2 [border-top-color:var(--bg-navigation)] bg-bg-surface px-3.5 py-2.5 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)] md:grid-cols-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
              Bill No
            </p>
            <p className="font-mono text-sm font-semibold text-text-primary">
              {postedBill.billNumber}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
              Date
            </p>
            <p className="type-value tabular-nums">{postedBill.businessDate}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
              Buyer
            </p>
            <p className="type-value truncate">
              <span className="font-mono text-xs font-semibold">{postedBill.traderShortCode}</span>{" "}
              — {postedBill.traderDisplayName}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
              Status
            </p>
            <p className="type-value font-semibold">
              {settlementLabelFromPaymentStatus(postedBill.paymentStatus)}
            </p>
          </div>
        </header>
        {error ? <BillNotice tone="error">{error}</BillNotice> : null}
        {info ? <BillNotice tone="info">{info}</BillNotice> : null}
        <TableContainer fill>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-[11px] font-semibold uppercase tracking-[0.05em]">
                  Farmer
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-[0.05em]">
                  Vegetable
                </TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                  Net wt
                </TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                  Price
                </TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                  Buyer pays
                </TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                  Commission
                </TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                  Farmer entitlement
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...postedBill.lines].reverse().map((line) => (
                <TableRow key={line.lineId}>
                  <TableCell>
                    <span className="font-mono text-xs font-medium">{line.farmerShortCode}</span> —{" "}
                    {line.farmerDisplayName}
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs font-medium">{line.vegetableCode}</span> —{" "}
                    {line.vegetableDisplayName}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatWeightHundredths(line.netWeightHundredths)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoneyMinor(line.unitPricePerKgMinor)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatMoneyMinor(line.traderPaysMinor)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoneyMinor(line.commissionAmountMinor)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoneyMinor(line.farmerReceivesBeforeDeductionsMinor)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <section
          className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-bg-surface px-3.5 py-2.5 text-sm shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
          aria-label="Posted totals"
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {(postedBill.packagingRentMinor ?? 0) > 0 ? (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Pkg rent (+)
                </p>
                <p className="type-figure">
                  {formatDashboardMoney(postedBill.packagingRentMinor ?? 0)}
                </p>
              </div>
            ) : null}
            {(postedBill.manRentMinor ?? 0) > 0 ? (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Man rent (-)
                </p>
                <p className="type-figure">{formatDashboardMoney(postedBill.manRentMinor ?? 0)}</p>
              </div>
            ) : null}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Settled
              </p>
              <p className="type-figure">
                {settledMinor === null ? "—" : formatDashboardMoney(settledMinor)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Available credit
              </p>
              <p className="type-figure">{formatDashboardMoney(availableCreditMinor)}</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Outstanding
              </p>
              <p className="text-lg font-bold tabular-nums text-text-primary">
                {outstandingMinor === null ? "—" : formatDashboardMoney(outstandingMinor)}
              </p>
            </div>
            <div className="border-l border-border pl-6 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Bill total
              </p>
              <p className="text-xl font-bold tabular-nums text-text-primary">
                {formatDashboardMoney(postedBill.totalAmountMinor)}
              </p>
            </div>
          </div>
        </section>
        {canPrint ? <PrintActions documentKind="buyer_bill" documentId={postedBill.id} /> : null}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={settlementDisabledReason !== null}
              title={settlementDisabledReason ?? undefined}
              onClick={() => setSettlementMode("buyer_receipt")}
            >
              Receive payment
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={settlementDisabledReason !== null || availableCreditMinor <= 0}
              title={settlementDisabledReason ?? undefined}
              onClick={() => setSettlementMode("buyer_credit_apply")}
            >
              Apply credit
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!canCorrect}
              title={canCorrect ? undefined : MISSING_CORRECT_CAPABILITY_MESSAGE}
              onClick={() => setCorrectionOpen(true)}
            >
              Correction
            </Button>
            <Button type="button" variant="outline" onClick={() => setReturnsOpen(true)}>
              Return
            </Button>
          </div>
          <Button type="button" variant="outline" onClick={onRequestClose}>
            Close
          </Button>
        </div>
      </div>
    );
  }

  if (viewMode === "confirm" || viewMode === "pending" || viewMode === "outcome_unknown") {
    const amountReceived = confirmSummary
      ? resolveAmountReceivedToday(
          canReceive ? amountReceivedText : "",
          confirmSummary.finalTotalMinor,
        )
      : null;
    const outstandingAfterMinor =
      amountReceived && amountReceived.ok
        ? amountReceived.outstandingAfterFinalizationMinor
        : (confirmSummary?.outstandingAfterFinalizationMinor ?? 0);
    return (
      <div className="space-y-4" aria-label="Buyer bill finalization confirmation">
        <header className="space-y-0.5">
          <h3 className="type-section">
            {viewMode === "pending"
              ? "Finalization in progress"
              : viewMode === "outcome_unknown"
                ? "Finalization outcome unknown"
                : finalizeIntent === "finish_and_print"
                  ? "Confirm Finish + Print"
                  : "Confirm Finish"}
          </h3>
          <p className="text-sm text-muted-foreground">
            Enter cash received today, or leave blank to finish unpaid.
          </p>
        </header>
        {error ? <BillNotice tone="error">{error}</BillNotice> : null}
        {info ? <BillNotice tone="info">{info}</BillNotice> : null}
        {confirmSummary ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_18rem]">
            <section className="grid grid-cols-2 gap-3 rounded-lg border border-border border-t-2 [border-top-color:var(--bg-navigation)] bg-bg-surface p-3.5 text-sm shadow-[0_1px_2px_rgb(16_47_70_/_0.05)] sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Buyer
                </p>
                <p className="type-value">
                  <span className="font-mono text-xs font-semibold">
                    {confirmSummary.buyerShortCode}
                  </span>{" "}
                  — {confirmSummary.buyerDisplayName}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Date
                </p>
                <p className="type-value tabular-nums">{confirmSummary.workingDate}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Draft
                </p>
                <p className="font-mono text-xs font-semibold text-text-primary">
                  {confirmSummary.draftReference}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Lines
                </p>
                <p className="type-value tabular-nums">{confirmSummary.lineCount}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Billing weight
                </p>
                <p className="type-figure">
                  {formatWeightHundredths(confirmSummary.totalBillingWeightHundredths)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Package qty
                </p>
                <p className="type-value tabular-nums">{confirmSummary.packageQuantity}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Subtotal
                </p>
                <p className="type-figure">
                  {formatDashboardMoney(confirmSummary.vegetableSubtotalMinor)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Pkg rent (+)
                </p>
                <p className="type-figure">
                  {formatDashboardMoney(confirmSummary.packagingRentPreviewMinor)}
                </p>
              </div>
              {confirmSummary.manRentMinor > 0 ? (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                    Man rent (-)
                  </p>
                  <p className="type-figure">{formatDashboardMoney(confirmSummary.manRentMinor)}</p>
                </div>
              ) : null}
            </section>
            <section className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-bg-surface p-3.5 text-sm shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]">
              <div className="flex items-baseline justify-between border-b border-border pb-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Final total
                </p>
                <p className="text-xl font-bold tabular-nums text-text-primary">
                  {formatDashboardMoney(confirmSummary.finalTotalMinor)}
                </p>
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${baseId}-received-today`}>Amount received today</Label>
                <Input
                  id={`${baseId}-received-today`}
                  fieldSize="entry"
                  className="text-right tabular-nums"
                  inputMode="decimal"
                  autoComplete="off"
                  disabled={!canReceive || viewMode !== "confirm" || busy}
                  value={amountReceivedText}
                  placeholder="0"
                  onChange={(event) => {
                    setAmountReceivedText(event.target.value);
                    setError(null);
                  }}
                />
                {!canReceive ? (
                  <p className="text-xs text-muted-foreground">
                    {MISSING_RECEIVE_CAPABILITY_MESSAGE}
                  </p>
                ) : amountReceived && !amountReceived.ok ? (
                  <p className="text-xs text-destructive">{amountReceived.message}</p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Blank or 0 finishes the bill unpaid.
                  </p>
                )}
              </div>
              <div className="flex items-baseline justify-between border-t border-border pt-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Outstanding
                </p>
                <p className="text-base font-semibold tabular-nums text-text-primary">
                  {formatDashboardMoney(outstandingAfterMinor)}
                </p>
              </div>
            </section>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={viewMode === "pending"}
            onClick={cancelConfirm}
          >
            Back to draft
          </Button>
          {viewMode === "outcome_unknown" && saleId && finalizeKeyRef.current ? (
            <Button
              type="button"
              onClick={() => void resolveFinalization(finalizeKeyRef.current!, saleId)}
            >
              Resolve outcome
            </Button>
          ) : (
            <Button
              type="button"
              disabled={
                viewMode === "pending" ||
                busy ||
                !confirmSummary?.readyToFinalize ||
                (amountReceived !== null && !amountReceived.ok)
              }
              onClick={() => void confirmFinalize()}
            >
              {finalizeIntent === "finish_and_print" ? "Confirm Finish + Print" : "Confirm Finish"}
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`${POPUP_VIEW} relative`} aria-label="Buyer bill draft">
      {isReturnedStockResale ? (
        <BillNotice tone="warning">
          {RESALE_FINALIZE_BLOCKED_UI_MESSAGE}
          {context.returnLotId ? ` Lot ${context.returnLotId.slice(0, 8)}.` : ""}
          {context.resaleQuantityHundredths
            ? ` Qty ${formatReturnKg(context.resaleQuantityHundredths)}.`
            : ""}
          {context.resaleUnitPricePerKgMinor
            ? ` Price ${formatReturnMoney(context.resaleUnitPricePerKgMinor)}/kg.`
            : ""}{" "}
          Farmer entitlement stays zero.
        </BillNotice>
      ) : null}
      {error || conflict || info ? (
        <div className="pointer-events-none absolute bottom-14 left-2 right-[13.25rem] z-40 flex flex-col gap-1.5">
          {error ? (
            <div className="pointer-events-auto shadow-md">
              <BillNotice tone="error">{error}</BillNotice>
            </div>
          ) : null}
          {conflict ? (
            <div className="pointer-events-auto shadow-md">
              <BillNotice
                tone="error"
                action={
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => void reloadAuthoritative()}
                  >
                    Reload authoritative draft
                  </Button>
                }
              >
                {conflict}
              </BillNotice>
            </div>
          ) : null}
          {info ? (
            <div className="pointer-events-auto shadow-md">
              <BillNotice
                tone="info"
                action={
                  <button
                    type="button"
                    className="rounded-sm px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-state-neutral-bg hover:text-text-primary"
                    aria-label="Dismiss status"
                    onClick={() => setInfo(null)}
                  >
                    ×
                  </button>
                }
              >
                {info}
              </BillNotice>
            </div>
          ) : null}
        </div>
      ) : null}
      <Dialog
        open={dropEntryConfirm && entryDirty}
        onOpenChange={(open) => {
          if (!open) {
            keepEditingEntry();
          }
        }}
      >
        <DialogContent
          className="max-w-md gap-3 p-5"
          aria-label="Unfinished line"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            dropEntryButtonRef.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            grossRef.current?.focus();
          }}
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            keepEditingEntry();
          }}
        >
          <DialogHeader>
            <DialogTitle>Unfinished line</DialogTitle>
            <DialogDescription>
              The unfinished line will not be added. Accepted lines are kept.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => keepEditingEntry()}>
              Keep editing
            </Button>
            <Button
              ref={dropEntryButtonRef}
              type="button"
              disabled={busy || loading}
              onClick={() => void dropEntryAndClose()}
            >
              Drop line and close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteConfirmLine !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteConfirmLine(null);
          }
        }}
      >
        <DialogContent
          className="max-w-md gap-3 p-5"
          aria-label="Delete line"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            confirmDeleteButtonRef.current?.focus();
          }}
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setDeleteConfirmLine(null);
          }}
        >
          <DialogHeader>
            <DialogTitle>Delete line</DialogTitle>
            <DialogDescription>
              {deleteConfirmLine
                ? `${deleteConfirmLine.farmerShortCode} · ${deleteConfirmLine.vegetableShortCode} · ${formatWeightMajor(deleteConfirmLine.grossWeightHundredths)} kg · ${formatDashboardMoney(deleteConfirmLine.buyerLineTotalMinor)}`
                : "This line will be removed from the draft."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setDeleteConfirmLine(null)}>
              Cancel
            </Button>
            <Button
              ref={confirmDeleteButtonRef}
              type="button"
              variant="destructive"
              disabled={busy || loading || !deleteConfirmLine}
              onClick={() => {
                if (deleteConfirmLine) {
                  void removeLineById(deleteConfirmLine.lineId);
                }
              }}
            >
              Delete line
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={billsFinderOpen}
        onOpenChange={(open) => {
          if (!open) {
            setBillsFinderOpen(false);
          }
        }}
      >
        <DialogContent
          className="w-[34rem] max-w-[92vw]"
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setBillsFinderOpen(false);
          }}
        >
          <DialogHeader>
            <DialogTitle>Find buyer bills & drafts</DialogTitle>
            <DialogDescription>
              Filter open drafts and finalized bills by date and buyer. New bills always start on
              Today ({context.workingDate || "working date"}).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div
                className={cn(
                  "inline-flex h-8 shrink-0 items-center rounded-md border bg-bg-surface px-0.5",
                  isFilteringOtherDate
                    ? "border-state-info/50 bg-state-info-bg/40"
                    : "border-border",
                )}
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="h-6 w-6 p-0"
                  aria-label="Previous day in finder"
                  disabled={busy || loading || !activeDateFilter}
                  onClick={() => setBillDateFilter(stepIsoDate(activeDateFilter, -1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Input
                  type="date"
                  aria-label="Finder date"
                  className={cn(
                    "h-6 w-[7.75rem] border-0 bg-transparent px-1 text-xs tabular-nums shadow-none focus-visible:ring-0",
                    isFilteringOtherDate && "font-semibold text-state-info",
                  )}
                  value={activeDateFilter}
                  disabled={busy || loading}
                  onChange={(event) => {
                    const nextDate = event.target.value;
                    setBillDateFilter(nextDate || context.workingDate || "");
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="h-6 w-6 p-0"
                  aria-label="Next day in finder"
                  disabled={busy || loading || !canStepNextDate}
                  onClick={() => setBillDateFilter(stepIsoDate(activeDateFilter, 1))}
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="h-8 w-[3.25rem] shrink-0 justify-center px-1.5"
                disabled={busy || loading || !isFilteringOtherDate || !context.workingDate}
                onClick={() => setBillDateFilter(context.workingDate ?? "")}
              >
                Today
              </Button>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="text"
                aria-label="Filter bills by buyer or reference"
                placeholder="Filter by buyer name, code, or bill ref…"
                className="h-8 pl-8 pr-8 text-xs"
                value={billsFinderQuery}
                onChange={(event) => setBillsFinderQuery(event.target.value)}
              />
              {billsFinderQuery.length > 0 ? (
                <button
                  type="button"
                  aria-label="Clear bill filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-text-primary"
                  onClick={() => setBillsFinderQuery("")}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-md border border-border bg-state-neutral-bg/60 p-0.5 text-xs tabular-nums">
              <button
                type="button"
                className={cn(
                  "rounded-sm px-2.5 py-1 font-medium transition-colors",
                  billsFinderTab === "drafts"
                    ? "bg-bg-surface text-text-primary shadow-xs"
                    : "text-muted-foreground hover:text-text-primary",
                )}
                onClick={() => setBillsFinderTab("drafts")}
              >
                Open drafts ({filteredFinderDrafts.length})
              </button>
              <button
                type="button"
                className={cn(
                  "rounded-sm px-2.5 py-1 font-medium transition-colors",
                  billsFinderTab === "bills"
                    ? "bg-bg-surface text-text-primary shadow-xs"
                    : "text-muted-foreground hover:text-text-primary",
                )}
                onClick={() => setBillsFinderTab("bills")}
              >
                Finalized bills ({filteredFinderBills.length})
              </button>
            </div>

            <div className="h-72 overflow-y-auto rounded-md border border-border bg-bg-base/40">
              {billsFinderTab === "drafts" ? (
                filteredFinderDrafts.length === 0 ? (
                  <div className="flex h-full items-center justify-center px-3 text-center text-xs text-muted-foreground">
                    {billsFinderQuery.trim().length > 0
                      ? "No matching open drafts."
                      : `No open drafts on ${activeDateFilter || "this date"}.`}
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
                    {filteredFinderDrafts.map((draft) => (
                      <li key={draft.id}>
                        <button
                          type="button"
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-bg-selected"
                          disabled={busy || loading}
                          onClick={() => void openRecentDraftById(draft.id)}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="shrink-0 rounded-sm border border-border bg-bg-surface px-1.5 py-0.5 font-mono text-[11px] font-semibold text-text-primary">
                              {draft.draftReference ?? draft.id.slice(0, 8)}
                            </span>
                            <span className="truncate font-medium text-text-primary">
                              {draft.traderDisplayName}
                            </span>
                          </div>
                          <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                            {draft.lineCount} {draft.lineCount === 1 ? "line" : "lines"}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              ) : dateFinalizedBillsLoading ? (
                <div className="flex h-full items-center justify-center px-3 text-center text-xs text-muted-foreground">
                  Loading finalized bills…
                </div>
              ) : filteredFinderBills.length === 0 ? (
                <div className="flex h-full items-center justify-center px-3 text-center text-xs text-muted-foreground">
                  {billsFinderQuery.trim().length > 0
                    ? "No matching finalized bills."
                    : `No finalized bills on ${activeDateFilter || "this date"}.`}
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {filteredFinderBills.map((bill) => (
                    <li key={bill.id}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs tabular-nums transition-colors hover:bg-bg-selected"
                        disabled={busy || loading}
                        onClick={() => void openFinalizedBillById(bill.id)}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0 rounded-sm border border-border bg-bg-surface px-1.5 py-0.5 font-mono text-[11px] font-semibold text-text-primary">
                            {bill.billNumber}
                          </span>
                          <span className="truncate font-medium text-text-primary">
                            {bill.traderDisplayName ?? bill.businessDate}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-[11px] text-muted-foreground">
                            {bill.paymentStatus === "fully_paid"
                              ? "Paid"
                              : bill.paymentStatus === "partially_paid"
                                ? "Partial"
                                : bill.paymentStatus === "unpaid"
                                  ? "Unpaid"
                                  : bill.paymentStatus}
                          </span>
                          <span className="font-semibold text-text-primary">
                            {formatDashboardMoney(bill.totalAmountMinor)}
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <div className={`${POPUP_COLUMNS} grid-cols-[minmax(0,1fr)_12.5rem]`}>
        <div className={`${POPUP_COLUMN} gap-2`}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 rounded-lg border border-border border-t-2 [border-top-color:var(--bg-navigation)] bg-bg-surface px-3 py-1.5 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]">
            <section className="min-w-0" aria-label="Buyer selection">
              <div className="grid grid-cols-[18.5rem_minmax(0,1fr)] items-end gap-2">
                {buyer ? (
                  <div className="min-w-0 space-y-1">
                    <Label>Buyer short code</Label>
                    <div className="flex h-8 min-w-0 items-center justify-between gap-2 rounded-sm border border-input bg-bg-surface pl-2 pr-1 text-sm">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="shrink-0 rounded-sm bg-bg-selected px-1.5 py-0.5 font-mono text-xs font-semibold text-text-primary">
                          {buyer.shortCode}
                        </span>
                        {buyer.displayName.trim().toLowerCase() !==
                        buyer.shortCode.trim().toLowerCase() ? (
                          <span className="truncate font-medium text-text-primary">
                            {buyer.displayName}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          className="inline-flex h-6 items-center rounded-sm px-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-state-neutral-bg hover:text-text-primary disabled:pointer-events-none disabled:opacity-40"
                          disabled={mutationsBlocked || lines.length > 0}
                          onClick={() => {
                            setBuyer(null);
                            setHistory([]);
                            setDirty(true);
                            setFocusTarget("buyer");
                          }}
                        >
                          Change
                        </button>
                        <span className="h-3.5 w-px bg-border" aria-hidden="true" />
                        <button
                          type="button"
                          className="inline-flex h-6 items-center rounded-sm border border-border bg-state-neutral-bg px-2 text-[11px] font-semibold text-text-primary transition-colors hover:bg-bg-selected disabled:pointer-events-none disabled:opacity-40"
                          disabled={mutationsBlocked || busy}
                          onClick={() => void shiftBuyer()}
                        >
                          Shift
                        </button>
                      </div>
                    </div>
                  </div>
                ) : canManageParties ? (
                  <PartyIdentitySelector
                    compact
                    kind="buyer"
                    client={identityClient("buyer")}
                    inputRef={buyerInputRef}
                    disabled={mutationsBlocked || !canCreate || busy}
                    registrationMode="popup"
                    onCommit={commitBuyer}
                    onQueryChange={(nextQuery) => {
                      if (nextQuery.trim().length > 0) {
                        setSelectedRecentDraftIndex(null);
                      }
                    }}
                    onInputKeyDown={(event, query) => {
                      if (query.trim().length > 0 || recentDrafts.length === 0) {
                        return false;
                      }
                      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                        event.preventDefault();
                        setSelectedRecentDraftIndex((current) =>
                          stepDraftCarouselIndex(current, "next", recentDrafts.length),
                        );
                        return true;
                      }
                      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                        event.preventDefault();
                        setSelectedRecentDraftIndex((current) =>
                          stepDraftCarouselIndex(current, "prev", recentDrafts.length),
                        );
                        return true;
                      }
                      if (event.key === "Enter" && selectedRecentDraftIndex !== null) {
                        const picked = recentDrafts[selectedRecentDraftIndex];
                        if (picked) {
                          event.preventDefault();
                          void openRecentDraftById(picked.id);
                          return true;
                        }
                      }
                      return false;
                    }}
                    onCancelRegistration={() => {
                      setFocusTarget("farmer");
                      // Imperative focus: setFocusTarget is a no-op when already "farmer".
                      // Defer past Radix dialog focus restore on close.
                      window.setTimeout(() => {
                        farmerInputRef.current?.focus();
                      }, 0);
                    }}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Party registration capability is required to select a buyer.
                  </p>
                )}

                <div className="flex h-8 min-w-0 items-center">
                  {buyer ? (
                    buyerDraftOnFilterDate ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        className="h-8 max-w-full truncate border-state-info/40 bg-state-info-bg/40 px-2.5 text-xs text-state-info hover:bg-state-info-bg"
                        disabled={busy || loading}
                        onClick={() => void openRecentDraftById(buyerDraftOnFilterDate.id)}
                      >
                        Open {buyerDraftOnFilterDate.draftReference ?? "draft"}
                      </Button>
                    ) : null
                  ) : recentDrafts.length > 0 ? (
                    (() => {
                      const activeDraft =
                        selectedRecentDraftIndex !== null
                          ? (recentDrafts[selectedRecentDraftIndex] ?? null)
                          : null;
                      return (
                        <div
                          className={`flex h-8 w-full max-w-[15rem] items-center justify-between gap-1.5 rounded-md border px-2 text-xs ${
                            activeDraft
                              ? "border-accent-primary/40 bg-bg-selected text-text-primary"
                              : "border-border bg-state-neutral-bg/60 text-muted-foreground"
                          }`}
                          aria-label="Recent open drafts"
                          data-testid="buyer-recent-drafts"
                        >
                          {activeDraft && selectedRecentDraftIndex !== null ? (
                            <button
                              type="button"
                              className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                              disabled={busy || loading}
                              onClick={() => void openRecentDraftById(activeDraft.id)}
                            >
                              <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                                {selectedRecentDraftIndex + 1} / {recentDrafts.length}
                              </span>
                              <span className="truncate font-medium text-text-primary">
                                {activeDraft.draftReference ?? activeDraft.id.slice(0, 8)} ·{" "}
                                {activeDraft.traderDisplayName}
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="truncate text-left font-medium hover:text-text-primary"
                              disabled={busy || loading}
                              onClick={() => {
                                setBillsFinderTab("drafts");
                                setBillsFinderOpen(true);
                              }}
                            >
                              Open drafts ({recentDrafts.length})
                            </button>
                          )}
                          <div className="flex shrink-0 items-center gap-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              className="h-6 w-6 p-0"
                              aria-label="Previous open draft"
                              disabled={busy || loading}
                              onClick={() => {
                                setSelectedRecentDraftIndex((current) =>
                                  stepDraftCarouselIndex(current, "prev", recentDrafts.length),
                                );
                                buyerInputRef.current?.focus();
                              }}
                            >
                              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              className="h-6 w-6 p-0"
                              aria-label="Next open draft"
                              disabled={busy || loading}
                              onClick={() => {
                                setSelectedRecentDraftIndex((current) =>
                                  stepDraftCarouselIndex(current, "next", recentDrafts.length),
                                );
                                buyerInputRef.current?.focus();
                              }}
                            >
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      );
                    })()
                  ) : isFilteringOtherDate ? (
                    <div
                      className="flex h-8 w-full max-w-[15rem] items-center truncate rounded-md border border-border bg-state-neutral-bg/60 px-2.5 text-xs text-muted-foreground"
                      data-testid="buyer-recent-drafts-empty"
                    >
                      No open drafts for {activeDateFilter}.
                    </div>
                  ) : null}
                </div>
              </div>
            </section>
            <header
              className="flex shrink-0 items-center gap-1.5 border-l border-border pl-3"
              aria-label="Draft details"
            >
              <span
                className="inline-flex h-8 w-[6.75rem] shrink-0 items-center justify-center truncate rounded-sm border border-border bg-state-neutral-bg px-2 font-mono text-xs font-semibold text-text-primary"
                title={draftReference}
              >
                {draftReference}
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <Label htmlFor={`${baseId}-date-filter`} className="sr-only">
                  Date
                </Label>
                <div
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center rounded-md border bg-bg-surface px-0.5",
                    isFilteringOtherDate
                      ? "border-state-info/50 bg-state-info-bg/40"
                      : "border-border",
                  )}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="h-6 w-6 p-0"
                    aria-label="Previous day"
                    disabled={busy || loading || !activeDateFilter}
                    onClick={() => setBillDateFilter(stepIsoDate(activeDateFilter, -1))}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Input
                    id={`${baseId}-date-filter`}
                    type="date"
                    aria-label="Filter date"
                    className={cn(
                      "h-6 w-[7.75rem] border-0 bg-transparent px-1 text-xs tabular-nums shadow-none focus-visible:ring-0",
                      isFilteringOtherDate && "font-semibold text-state-info",
                    )}
                    value={activeDateFilter}
                    disabled={busy || loading}
                    onChange={(event) => {
                      const nextDate = event.target.value;
                      setBillDateFilter(nextDate || context.workingDate || "");
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="h-6 w-6 p-0"
                    aria-label="Next day"
                    disabled={busy || loading || !canStepNextDate}
                    onClick={() => setBillDateFilter(stepIsoDate(activeDateFilter, 1))}
                  >
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="h-8 w-[3.25rem] shrink-0 justify-center px-1.5"
                  disabled={busy || loading || !isFilteringOtherDate || !context.workingDate}
                  onClick={() => setBillDateFilter(context.workingDate ?? "")}
                >
                  Today
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="h-8 w-[4.75rem] shrink-0 justify-center gap-1 px-1.5"
                  aria-label="Find bills and drafts"
                  disabled={busy || loading}
                  onClick={() => {
                    setBillsFinderQuery(buyer?.shortCode ?? "");
                    setBillsFinderTab("drafts");
                    setBillsFinderOpen(true);
                  }}
                >
                  <FileText
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>Bills</span>
                  <span className="rounded-sm bg-state-neutral-bg px-1 font-mono text-[10px] font-semibold tabular-nums text-text-primary">
                    {recentDrafts.length}
                  </span>
                </Button>
              </div>
            </header>
          </div>

          <section
            className="space-y-1.5 rounded-lg border border-border bg-bg-surface p-2 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
            aria-label="Line entry"
          >
            <div className="grid grid-cols-3 items-end gap-2">
              {farmer ? (
                <div className="space-y-1">
                  <Label>
                    Farmer short code<span className="sr-only">Farmer:</span>
                  </Label>
                  <div className="flex h-8 min-w-0 items-center justify-between gap-2 rounded-sm border border-input bg-bg-surface pl-2 pr-1 text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 rounded-sm bg-bg-selected px-1.5 py-0.5 font-mono text-xs font-semibold text-text-primary">
                        {farmer.shortCode}
                      </span>
                      {farmer.displayName.trim().toLowerCase() !==
                      farmer.shortCode.trim().toLowerCase() ? (
                        <span className="truncate font-medium text-text-primary">
                          {farmer.displayName}
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      className="inline-flex h-6 shrink-0 items-center rounded-sm px-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-state-neutral-bg hover:text-text-primary disabled:pointer-events-none disabled:opacity-40"
                      disabled={mutationsBlocked}
                      onClick={() => {
                        setFarmer(null);
                        markEntryDirty();
                        setFocusTarget("farmer");
                      }}
                    >
                      Change
                    </button>
                  </div>
                </div>
              ) : canManageParties ? (
                <PartyIdentitySelector
                  compact
                  key={`farmer-seed-${farmerSeedKey}`}
                  kind="farmer"
                  client={identityClient("farmer")}
                  disabled={mutationsBlocked}
                  registrationMode="popup"
                  inputRef={farmerInputRef}
                  initialQuery={farmerSeedQuery}
                  onCommit={commitFarmer}
                  onCancelRegistration={() => {
                    setFocusTarget("vegetable");
                    window.setTimeout(() => {
                      vegetableInputRef.current?.focus();
                    }, 0);
                  }}
                />
              ) : (
                <p className="text-sm text-muted-foreground">Farmer selection unavailable.</p>
              )}
              <ReferenceCombobox
                id={`${baseId}-vegetable`}
                label="Vegetable"
                value={vegetable}
                hideSelectedHint
                disabled={mutationsBlocked || !buyer}
                inputRef={vegetableInputRef}
                options={allActiveVegetables ?? []}
                optionsLoading={allActiveVegetables === null && !vegetablesLoadError}
                optionsError={vegetablesLoadError}
                filterOptions={filterAndRankReferenceOptions}
                emptyMessage="No active vegetables"
                onChange={(value) => {
                  setVegetable(value);
                  setPackageType(null);
                  markEntryDirty();
                }}
                onKeyDown={(event) => {
                  if (event.repeat) {
                    event.preventDefault();
                    return;
                  }
                  if (isPlusRecallKey(event.key)) {
                    event.preventDefault();
                    handlePlusInVegetable();
                  }
                }}
              />
              <ReferenceCombobox
                id={`${baseId}-package`}
                label="Package"
                value={packageType}
                hideSelectedHint
                disabled={mutationsBlocked || !vegetable}
                inputRef={packageInputRef}
                options={eligiblePackagesForVegetable}
                optionsLoading={
                  Boolean(vegetable) &&
                  (!rulesReadyForVegetable || allActivePackages === null) &&
                  !packageRulesLoadError &&
                  !packagesLoadError
                }
                optionsError={packageRulesLoadError ?? packagesLoadError}
                filterOptions={filterAndRankReferenceOptions}
                emptyMessage="No packages configured for this vegetable"
                onChange={(value) => {
                  setPackageType(value);
                  markEntryDirty();
                  if (value) {
                    setFocusTarget("gross");
                    grossRef.current?.focus();
                  }
                }}
              />
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_9.5rem] items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor={`${baseId}-gross`}>Gross kg</Label>
                <Input
                  id={`${baseId}-gross`}
                  fieldSize="entry"
                  className="text-right tabular-nums"
                  ref={grossRef}
                  inputMode="decimal"
                  autoComplete="off"
                  value={grossText}
                  disabled={mutationsBlocked}
                  onChange={(event) => {
                    const next = event.target.value;
                    if (!isAllowedDecimalInput(next)) {
                      return;
                    }
                    setGrossText(next);
                    setError(null);
                    markEntryDirty();
                  }}
                  onKeyDown={(event) => {
                    if (event.repeat) {
                      event.preventDefault();
                      return;
                    }
                    if (event.key === "Enter") {
                      event.preventDefault();
                      const check = validateGrossKgForAdvance(grossText);
                      if (!check.ok) {
                        setError(check.message);
                        return;
                      }
                      setError(null);
                      if (editingLineId !== null) {
                        void acceptLine();
                        return;
                      }
                      setFocusTarget("price");
                      priceRef.current?.focus();
                      return;
                    }
                    if (shouldBlockNumericKeyDown(event, grossText, "decimal")) {
                      event.preventDefault();
                    }
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${baseId}-price`}>Price / kg</Label>
                <Input
                  id={`${baseId}-price`}
                  fieldSize="entry"
                  className="text-right tabular-nums"
                  ref={priceRef}
                  inputMode="decimal"
                  autoComplete="off"
                  value={priceText}
                  disabled={mutationsBlocked}
                  onChange={(event) => {
                    const next = event.target.value;
                    if (!isAllowedDecimalInput(next)) {
                      return;
                    }
                    setPriceText(next);
                    setError(null);
                    markEntryDirty();
                  }}
                  onKeyDown={(event) => {
                    if (event.repeat) {
                      event.preventDefault();
                      return;
                    }
                    if (isPlusRecallKey(event.key)) {
                      event.preventDefault();
                      handlePlusInPrice();
                      return;
                    }
                    if (event.key === "Enter") {
                      event.preventDefault();
                      const check = validatePriceForAdvance(priceText);
                      if (!check.ok) {
                        setError(check.message);
                        return;
                      }
                      setError(null);
                      if (editingLineId !== null) {
                        void acceptLine();
                        return;
                      }
                      setFocusTarget("quantity");
                      quantityRef.current?.focus();
                      return;
                    }
                    if (shouldBlockNumericKeyDown(event, priceText, "decimal")) {
                      event.preventDefault();
                    }
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${baseId}-qty`}>Package qty</Label>
                <Input
                  id={`${baseId}-qty`}
                  fieldSize="entry"
                  className="text-right tabular-nums"
                  ref={quantityRef}
                  inputMode="numeric"
                  autoComplete="off"
                  value={quantityText}
                  disabled={mutationsBlocked}
                  onChange={(event) => {
                    const next = event.target.value;
                    if (!isAllowedWholeNumberInput(next)) {
                      return;
                    }
                    setQuantityText(next);
                    setError(null);
                    markEntryDirty();
                  }}
                  onKeyDown={(event) => {
                    if (event.repeat) {
                      event.preventDefault();
                      return;
                    }
                    if (event.key === "Enter") {
                      event.preventDefault();
                      const check = validatePackageQtyForAdvance(quantityText);
                      if (!check.ok) {
                        setError(check.message);
                        return;
                      }
                      setError(null);
                      if (editingLineId !== null) {
                        void acceptLine();
                        return;
                      }
                      setFocusTarget("man_rent");
                      manRentRef.current?.focus();
                      return;
                    }
                    if (shouldBlockNumericKeyDown(event, quantityText, "integer")) {
                      event.preventDefault();
                    }
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${baseId}-man-rent`}>Man rent (-)</Label>
                <Input
                  id={`${baseId}-man-rent`}
                  fieldSize="entry"
                  className="text-right tabular-nums"
                  ref={manRentRef}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  value={manRentText}
                  disabled={mutationsBlocked}
                  onChange={(event) => {
                    const next = event.target.value;
                    if (!isAllowedDecimalInput(next)) {
                      return;
                    }
                    setManRentText(next);
                    setError(null);
                    markEntryDirty();
                  }}
                  onKeyDown={(event) => {
                    if (event.repeat) {
                      event.preventDefault();
                      return;
                    }
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void acceptLine();
                      return;
                    }
                    if (shouldBlockNumericKeyDown(event, manRentText, "decimal")) {
                      event.preventDefault();
                    }
                  }}
                />
              </div>
              <div className="flex items-center justify-end gap-1.5">
                <Button
                  type="button"
                  className="h-9 flex-1"
                  disabled={mutationsBlocked || busy}
                  onClick={() => void acceptLine()}
                >
                  {editingLineId ? "Update line" : "Add line"}
                </Button>
                {editingLineId ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="h-9 shrink-0 px-2"
                    onClick={() => clearLineEntry(true)}
                  >
                    Cancel
                  </Button>
                ) : null}
              </div>
            </div>
            <div
              className="grid grid-cols-5 divide-x divide-border rounded-md border border-border bg-state-neutral-bg/60 text-xs tabular-nums"
              aria-label="Line summary"
              data-testid="buyer-line-summary"
            >
              <div
                className="flex min-w-0 items-center justify-between gap-2 px-2.5 py-1"
                data-testid={activeRule ? "configured-packaging-rule" : undefined}
              >
                <span className="shrink-0 text-muted-foreground">Deduction</span>
                <span className="truncate font-medium text-text-primary">
                  {activeRule
                    ? `${formatWeightMajor(activeRule.deductionWeightHundredths)} kg`
                    : "—"}
                </span>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 px-2.5 py-1">
                <span className="shrink-0 text-muted-foreground">Rent</span>
                <span className="truncate font-medium text-text-primary">
                  {activeRule ? formatDashboardMoney(activeRule.rentPerPackageMinor) : "—"}
                </span>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 px-2.5 py-1">
                <span className="shrink-0 text-muted-foreground">Commission</span>
                <span className="truncate font-medium text-text-primary">
                  {liveLinePreview?.commissionMinor != null
                    ? formatDashboardMoney(liveLinePreview.commissionMinor)
                    : "—"}
                </span>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 px-2.5 py-1">
                <span className="shrink-0 text-muted-foreground">Net</span>
                <span className="truncate font-medium text-text-primary">
                  {liveLinePreview
                    ? `${formatWeightMajor(liveLinePreview.netWeightHundredths)} kg`
                    : "—"}
                </span>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 px-2.5 py-1">
                <span className="shrink-0 text-muted-foreground">Line total</span>
                <span className="truncate font-semibold text-text-primary">
                  {liveLinePreview
                    ? formatDashboardMoney(liveLinePreview.buyerLineTotalMinor)
                    : "—"}
                </span>
              </div>
            </div>
          </section>

          <section aria-label="Draft lines" className="flex min-h-40 flex-1 flex-col">
            <TableContainer fill>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Farmer
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Vegetable
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Gross
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Net
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Price
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Qty
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      PKG rent
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Man rent
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Total
                    </TableHead>
                    <TableHead className="w-16 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...lines].reverse().map((line) => {
                    const editColumn = (target: FocusTarget) => {
                      setSelectedLineId(line.lineId);
                      if (!mutationsBlocked) {
                        loadLineIntoEntry(line, target);
                      }
                    };
                    const cellClickClass = !mutationsBlocked ? "cursor-pointer" : undefined;
                    const isSelected = selectedLineId === line.lineId;
                    return (
                      <TableRow
                        key={line.lineId}
                        tabIndex={0}
                        data-selected={isSelected}
                        className={
                          isSelected
                            ? "bg-bg-selected shadow-[inset_3px_0_0_var(--accent-primary)]"
                            : undefined
                        }
                        onClick={() => setSelectedLineId(line.lineId)}
                      >
                        <TableCell
                          className={cellClickClass}
                          onDoubleClick={() => editColumn("farmer")}
                        >
                          <span className="inline-flex items-center rounded-sm bg-state-neutral-bg px-1.5 py-0.5 font-mono text-xs font-medium text-text-primary">
                            {line.farmerShortCode}
                          </span>
                        </TableCell>
                        <TableCell
                          className={cellClickClass}
                          onDoubleClick={() => editColumn("vegetable")}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <span className="rounded-sm bg-state-neutral-bg px-1.5 py-0.5 font-mono text-xs font-medium text-text-primary">
                              {line.vegetableShortCode}
                            </span>
                            <span className="font-medium text-text-primary">
                              {line.vegetableDisplayName}
                            </span>
                          </span>
                        </TableCell>
                        <TableCell
                          className={`text-right tabular-nums ${cellClickClass ?? ""}`}
                          onDoubleClick={() => editColumn("gross")}
                        >
                          {formatWeightMajor(line.grossWeightHundredths)}
                        </TableCell>
                        <TableCell
                          className={`text-right tabular-nums ${cellClickClass ?? ""}`}
                          onDoubleClick={() => editColumn("gross")}
                        >
                          {formatWeightMajor(line.netWeightHundredths)}
                        </TableCell>
                        <TableCell
                          className={`text-right tabular-nums ${cellClickClass ?? ""}`}
                          onDoubleClick={() => editColumn("price")}
                        >
                          {formatDashboardMoney(line.unitPricePerKgMinor)}
                        </TableCell>
                        <TableCell
                          className={`text-right tabular-nums ${cellClickClass ?? ""}`}
                          onDoubleClick={() => editColumn("quantity")}
                        >
                          {line.packageQuantity}
                        </TableCell>
                        <TableCell
                          className={`text-right tabular-nums ${cellClickClass ?? ""}`}
                          onDoubleClick={() => editColumn("quantity")}
                        >
                          {formatDashboardMoney(line.totalPackagingRentMinor)}
                        </TableCell>
                        <TableCell
                          className={`text-right tabular-nums ${cellClickClass ?? ""}`}
                          onDoubleClick={() => editColumn("man_rent")}
                        >
                          {formatDashboardMoney(line.manRentMinor)}
                        </TableCell>
                        <TableCell
                          className={`text-right font-semibold tabular-nums text-text-primary ${cellClickClass ?? ""}`}
                          onDoubleClick={() => editColumn("gross")}
                        >
                          {formatDashboardMoney(line.buyerLineTotalMinor)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              className="h-6 w-6 p-0 text-muted-foreground hover:text-text-primary"
                              aria-label={`Edit line ${line.vegetableShortCode}`}
                              title="Edit line"
                              disabled={mutationsBlocked || busy}
                              onClick={(event) => {
                                event.stopPropagation();
                                loadLineIntoEntry(line);
                              }}
                              onDoubleClick={(event) => {
                                event.stopPropagation();
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              className="h-6 w-6 p-0 text-muted-foreground hover:text-state-error"
                              aria-label={`Delete line ${line.vegetableShortCode}`}
                              title="Delete line"
                              disabled={mutationsBlocked || busy}
                              onClick={(event) => {
                                event.stopPropagation();
                                requestDeleteLine(line);
                              }}
                              onDoubleClick={(event) => {
                                event.stopPropagation();
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              {lines.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                  No accepted draft lines yet.
                </p>
              ) : null}
            </TableContainer>
          </section>

          <section
            className="grid grid-cols-[minmax(0,1fr)_auto] items-stretch overflow-hidden rounded-lg border border-border bg-bg-surface text-sm shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
            aria-label="Draft summary"
          >
            <div className="grid grid-cols-4 divide-x divide-border">
              <div className="flex flex-col justify-center px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Items · Bags
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-text-primary">
                  {lines.length} {lines.length === 1 ? "line" : "lines"} · {summary.packageCount}{" "}
                  {summary.packageCount === 1 ? "bag" : "bags"}
                </p>
              </div>
              <div className="flex flex-col justify-center px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Subtotal
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-text-primary">
                  {formatDashboardMoney(summary.vegetableSubtotalMinor)}
                </p>
              </div>
              <div className="flex flex-col justify-center px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  PKG rent (+)
                </p>
                <p
                  className={`mt-0.5 text-sm font-semibold tabular-nums ${
                    summary.packagingRentMinor > 0 ? "text-text-primary" : "text-muted-foreground"
                  }`}
                >
                  {formatDashboardMoney(summary.packagingRentMinor)}
                </p>
              </div>
              <div className="flex flex-col justify-center px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Man rent (-)
                </p>
                <p
                  className={`mt-0.5 text-sm font-semibold tabular-nums ${
                    summary.manRentMinor > 0 ? "text-text-primary" : "text-muted-foreground"
                  }`}
                >
                  {formatDashboardMoney(summary.manRentMinor)}
                </p>
              </div>
            </div>
            <div className="flex min-w-[12.5rem] flex-col justify-center border-l border-border bg-[color-mix(in_srgb,var(--bg-navigation)_6%,var(--bg-surface))] px-4 py-2 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Buyer total
              </p>
              <p className="mt-0.5 text-2xl font-bold leading-tight tabular-nums text-text-primary">
                {formatDashboardMoney(summary.netBuyerTotalMinor)}
              </p>
            </div>
          </section>
        </div>

        <div className={`${POPUP_COLUMN} gap-2`}>
          <aside
            className="space-y-2 rounded-lg border border-border bg-bg-surface p-2.5 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
            aria-label="Buyer bill actions"
          >
            <div className="space-y-1.5">
              <Button
                type="button"
                className="w-full"
                disabled={!finishEnabled}
                onClick={() => void beginFinalizeReview("finish")}
              >
                Finish
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                disabled={!finishEnabled || !canPrint}
                onClick={() => void beginFinalizeReview("finish_and_print")}
              >
                Finish + Print
              </Button>
            </div>

            <div className="space-y-1.5 border-t border-border pt-2">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={mutationsBlocked || busy}
                onClick={() => void saveDraft()}
              >
                Save draft
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={busy || loading || (mutationsBlocked && closeAction === "save_and_close")}
                onClick={() => void saveAndClose()}
              >
                Back / F10 save & close
              </Button>
            </div>

            <div className="space-y-1.5 border-t border-border pt-2">
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-start"
                disabled={!selectedLineId || mutationsBlocked || busy}
                onClick={() => {
                  if (selectedLineId) {
                    const line = lines.find((item) => item.lineId === selectedLineId);
                    if (line) {
                      loadLineIntoEntry(line);
                    }
                  }
                }}
              >
                Edit line
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-start"
                disabled={!selectedLineId || mutationsBlocked || busy}
                onClick={() => removeSelectedLine()}
              >
                Delete line
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-start text-state-error hover:bg-state-error-bg hover:text-state-error"
                disabled={mutationsBlocked || busy}
                onClick={() => setDiscardConfirm(true)}
              >
                Discard draft
              </Button>
            </div>
          </aside>

          <ScrollPanel
            framed={false}
            className="rounded-lg border border-border bg-bg-surface p-2.5 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
          >
            <section className="space-y-2" aria-label="Buyer purchase history">
              <div className="flex items-center justify-between gap-1">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  Purchase history
                </h3>
                <div
                  className="inline-flex items-center rounded-sm border border-border bg-state-neutral-bg/70 p-0.5 text-[10px]"
                  role="group"
                  aria-label="Purchase history date scope"
                >
                  <button
                    type="button"
                    className={cn(
                      "rounded-xs px-1.5 py-0.5 font-medium transition-colors",
                      historyScope === "date"
                        ? "bg-bg-surface text-text-primary shadow-xs"
                        : "text-muted-foreground hover:text-text-primary",
                    )}
                    onClick={() => setHistoryScope("date")}
                  >
                    Date
                  </button>
                  <button
                    type="button"
                    className={cn(
                      "rounded-xs px-1.5 py-0.5 font-medium transition-colors",
                      historyScope === "all"
                        ? "bg-bg-surface text-text-primary shadow-xs"
                        : "text-muted-foreground hover:text-text-primary",
                    )}
                    onClick={() => setHistoryScope("all")}
                  >
                    All
                  </button>
                </div>
              </div>
              {history.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {historyScope === "date" && activeDateFilter
                    ? `No buyer bills on ${activeDateFilter}.`
                    : "No prior buyer bills."}
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {history.map((bill) => (
                    <li key={bill.id}>
                      <button
                        type="button"
                        className="w-full rounded-md border border-border bg-bg-base/60 px-2 py-1.5 text-left tabular-nums transition-colors hover:border-accent-primary/40 hover:bg-bg-selected/70 disabled:pointer-events-none disabled:opacity-50"
                        disabled={busy || loading}
                        onClick={() => void openFinalizedBillById(bill.id)}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono font-semibold text-text-primary">
                            {bill.billNumber}
                          </span>
                          <span className="font-semibold text-text-primary">
                            {formatDashboardMoney(bill.totalAmountMinor)}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-1 text-[11px] text-muted-foreground">
                          <span>{bill.businessDate}</span>
                          <span>
                            {bill.paymentStatus === "fully_paid"
                              ? "Paid"
                              : bill.paymentStatus === "partially_paid"
                                ? "Partial"
                                : bill.paymentStatus === "unpaid"
                                  ? "Unpaid"
                                  : bill.paymentStatus}
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </ScrollPanel>
        </div>
      </div>

      {discardConfirm ? (
        <Alert variant="destructive">
          <AlertTitle>Discard entire draft?</AlertTitle>
          <AlertDescription>
            This removes the unposted draft from active results. No financial return is created.
          </AlertDescription>
          <div className="mt-2 flex gap-2">
            <Button type="button" variant="destructive" onClick={() => void discardDraft()}>
              Confirm discard
            </Button>
            <Button type="button" variant="outline" onClick={() => setDiscardConfirm(false)}>
              Cancel
            </Button>
          </div>
        </Alert>
      ) : null}
    </div>
  );
}
