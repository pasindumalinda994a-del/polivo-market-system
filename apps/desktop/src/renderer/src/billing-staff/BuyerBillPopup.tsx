import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { CircleAlert, CircleX, Info, Pencil, Trash2, type LucideIcon } from "lucide-react";
import { calculateCommission, type CommissionPolicy } from "@polivo/domain";
import type {
  EligibleObligationsResponse,
  FinalizeSaleResponse,
  PaymentRecordDto,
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
  filterPackagesByActiveRules,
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
import {
  focusEnabledControl,
  isBillAmountJumpKey,
  isBillSurfaceActive,
  isBillingOverlayOpen,
  resolveBillStartFocus,
  shouldKeepExistingBillFocus,
  shouldSkipDelayedBillStartFocus,
} from "./billing-workspace-keyboard";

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
  /** Workspace Ctrl+←/→ into middle: focus Farmer (working bill) or Buyer short code. */
  onRegisterEntryFocus?: (handler: (() => void) | null) => void;
  onDraftMutated: () => void;
  onRequestClose: () => void;
  /** Keep the Open bills tab label in sync with party / draft identity. */
  onBillTabMetaChange?: (
    patch: Partial<{
      partyId: string | null;
      partyShortCode: string | null;
      draftReference: string | null;
      draftId: string | null;
      billId: string | null;
    }>,
  ) => void;
  /** After Shift with a selected buyer: hand focus to the left Buyer Drafts list. */
  onShiftToSideList?: () => void;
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
  onRegisterEntryFocus,
  onDraftMutated,
  onRequestClose,
  onBillTabMetaChange,
  onShiftToSideList,
}: BuyerBillPopupProps) {
  const baseId = useId();
  const onBillTabMetaChangeRef = useRef(onBillTabMetaChange);
  onBillTabMetaChangeRef.current = onBillTabMetaChange;
  const billRootRef = useRef<HTMLDivElement | null>(null);
  const startFocusSettledRef = useRef(false);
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
  const [adrPreview, setAdrPreview] = useState<SalePreviewResponse | null>(null);
  const [history, setHistory] = useState<TraderBillListItem[]>([]);
  const [historyScope, setHistoryScope] = useState<"date" | "all">("date");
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
  const amountReceivedRef = useRef<HTMLInputElement | null>(null);
  const finishButtonRef = useRef<HTMLButtonElement | null>(null);
  const takePaymentButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const dropEntryButtonRef = useRef<HTMLButtonElement | null>(null);
  const confirmDeleteButtonRef = useRef<HTMLButtonElement | null>(null);
  const requestGen = useRef(0);
  const bareShiftPendingRef = useRef(false);
  const packageRulesRequestGen = useRef(0);
  const packagesWithRulesRequestGen = useRef(0);
  const autoMapPackageRequestGen = useRef(0);

  const draftMutationsAllowed = viewMode === "draft";
  const mutationsBlocked = !hostAvailable || !signedIn || !draftMutationsAllowed;
  /** Listing and history stay on Today / working date (no in-bill date picker). */
  const workingDateScope = context.workingDate || "";
  const billDateDisplay = businessDate || workingDateScope;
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
    if (settlementMode !== null) {
      return;
    }
    onUnsavedChange(viewMode === "draft" && (dirty || entryDirty));
  }, [dirty, entryDirty, onUnsavedChange, settlementMode, viewMode]);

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

  // Keep Open bills tab title aligned with the selected buyer / draft.
  useEffect(() => {
    const code =
      buyer && buyer.shortCode.trim() && buyer.shortCode !== "?"
        ? buyer.shortCode
        : (postedBill?.traderShortCode ?? null);
    onBillTabMetaChangeRef.current?.({
      partyId: buyer?.id ?? postedBill?.traderId ?? null,
      partyShortCode: code,
      draftId: saleId,
      draftReference: draftReferenceValue,
      billId: postedBill?.id ?? context.billId ?? null,
    });
  }, [
    buyer?.id,
    buyer?.shortCode,
    saleId,
    draftReferenceValue,
    postedBill?.id,
    postedBill?.traderId,
    postedBill?.traderShortCode,
    context.billId,
  ]);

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

  async function takePostedPayment(): Promise<void> {
    if (!postedBill || !canReceive || busy || !window.polivoPayments) {
      return;
    }
    const due =
      obligationRemainingMinor !== null
        ? obligationRemainingMinor
        : postedBillOutstandingMinor(postedBill);
    if (due === null || due <= 0) {
      return;
    }
    const amount = resolveAmountReceivedToday(amountReceivedText, due);
    if (!amount.ok || amount.receivedNowMinor <= 0) {
      return;
    }
    setBusy(true);
    setError(null);
    const receipt = await postCurrentBillCashReceipt({
      partyId: postedBill.traderId,
      billId: postedBill.id,
      amountMinor: amount.receivedNowMinor,
      businessDate: postedBill.businessDate,
      idempotencyKey: newClientId("receipt"),
    });
    if (!receipt.ok) {
      setBusy(false);
      setError(receipt.message);
      return;
    }
    let bill = postedBill;
    if (window.polivoSalesBilling) {
      const refreshed = await window.polivoSalesBilling.getTraderBill(postedBill.id);
      if (refreshed.ok) {
        bill = refreshed.data as TraderBillRecordDto;
        setPostedBill(bill);
        await refreshBuyerSettlementReads(bill);
      }
    }
    setAmountReceivedText("");
    setBusy(false);
    setInfo(
      bill.paymentStatus === "fully_paid"
        ? `Payment recorded. ${bill.billNumber} is on Complete.`
        : `Payment recorded. ${bill.billNumber} stays on Credit.`,
    );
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
      await loadHistory(buyerResult.data.id, workingDateScope || draft.businessDate);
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
    if (draft.lines.length > 0) {
      await refreshAdrPreview(draft.id);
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
    void loadHistory(buyer.id, historyScope === "date" ? workingDateScope || undefined : undefined);
  }, [buyer, viewMode, workingDateScope, historyScope, loadHistory]);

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
        const lookup = await lookupWorkingDraft(buyer.id, createDate ?? null);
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
  ): Promise<{
    draft: SaleDraftRecordDto;
    lines: BuyerBillAcceptedLine[];
    reopened: boolean;
  } | null> {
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

  function buyerPostedOutstandingMinor(): number | null {
    if (!postedBill) {
      return null;
    }
    return obligationRemainingMinor !== null
      ? obligationRemainingMinor
      : postedBillOutstandingMinor(postedBill);
  }

  function applyBuyerStartFocus(options: { force: boolean }): boolean {
    const root = billRootRef.current;
    if (root && !isBillSurfaceActive(root)) {
      return false;
    }
    if (!options.force && shouldSkipDelayedBillStartFocus(root, document.activeElement)) {
      return shouldKeepExistingBillFocus(root, document.activeElement);
    }
    if ((context.draftId || context.billId) && buyer === null && viewMode === "draft") {
      root?.focus();
      return false;
    }
    const target = resolveBillStartFocus({
      kind: "buyer_bill",
      view: viewMode === "draft" || viewMode === "posted" ? viewMode : "other",
      hasBuyer: buyer !== null,
      outstandingMinor: viewMode === "posted" ? buyerPostedOutstandingMinor() : null,
      fullyPaid: postedBill?.paymentStatus === "fully_paid",
    });
    if (target === "buyer") {
      setFocusTarget("buyer");
      if (focusEnabledControl(buyerInputRef.current)) {
        return true;
      }
      root?.focus();
      return false;
    }
    if (target === "farmer") {
      setFocusTarget("farmer");
      if (focusEnabledControl(farmerInputRef.current)) {
        return true;
      }
      root?.focus();
      return false;
    }
    if (target === "amount") {
      if (!canReceive) {
        root?.focus();
        return true;
      }
      if (focusEnabledControl(amountReceivedRef.current)) {
        amountReceivedRef.current?.select();
        return true;
      }
      root?.focus();
      return false;
    }
    if (target === "close") {
      if (focusEnabledControl(closeButtonRef.current)) {
        return true;
      }
      root?.focus();
      return false;
    }
    root?.focus();
    return target === "none";
  }

  function focusBuyerAmountPrimaryAction(): void {
    const due =
      viewMode === "posted"
        ? (buyerPostedOutstandingMinor() ?? 0)
        : adrPreview?.readyToFinalize && typeof adrPreview.totalTraderPaysMinor === "number"
          ? adrPreview.totalTraderPaysMinor
          : summarizeBuyerBillLines(lines).netBuyerTotalMinor;
    const resolved = resolveAmountReceivedToday(canReceive ? amountReceivedText : "", due);
    if (!resolved.ok) {
      amountReceivedRef.current?.focus();
      return;
    }
    if (viewMode === "posted") {
      if (!focusEnabledControl(takePaymentButtonRef.current)) {
        amountReceivedRef.current?.focus();
      }
      return;
    }
    if (!focusEnabledControl(finishButtonRef.current)) {
      amountReceivedRef.current?.focus();
    }
  }

  useEffect(() => {
    if (!onRegisterEntryFocus) {
      return;
    }
    onRegisterEntryFocus(() => {
      startFocusSettledRef.current = applyBuyerStartFocus({ force: true });
    });
    return () => onRegisterEntryFocus(null);
    // Keep handler synced with the active bill view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, buyer?.id, postedBill?.id, postedBill?.paymentStatus, loading, onRegisterEntryFocus]);

  useEffect(() => {
    startFocusSettledRef.current = false;
  }, [loading, viewMode, context.draftId, context.billId, postedBill?.id]);

  useEffect(() => {
    if (loading || startFocusSettledRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (startFocusSettledRef.current) {
        return;
      }
      startFocusSettledRef.current = applyBuyerStartFocus({ force: false });
    }, 0);
    return () => window.clearTimeout(timer);
    // Apply once the opened view is ready. Later party changes use existing line-entry focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    loading,
    viewMode,
    busy,
    canReceive,
    buyer?.id,
    context.draftId,
    context.billId,
    postedBill?.id,
    postedBill?.paymentStatus,
    obligationRemainingMinor,
  ]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isBillAmountJumpKey(event)) {
        return;
      }
      if (!isBillSurfaceActive(billRootRef.current) || isBillingOverlayOpen()) {
        return;
      }
      const amount = amountReceivedRef.current;
      if (!amount || amount.disabled) {
        return;
      }
      event.preventDefault();
      if (focusEnabledControl(amount)) {
        amount.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode, loading, canReceive]);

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
    setFinalizeIntent(intent);
    printAfterFinalizeRef.current = intent === "finish_and_print";
    const amountReceived = resolveAmountReceivedToday(
      canReceive ? amountReceivedText : "",
      summary.finalTotalMinor,
    );
    if (!amountReceived.ok) {
      setError(amountReceived.message);
      return;
    }
    await confirmFinalize(summary);
  }

  async function confirmFinalize(summaryOverride?: FinalizeConfirmSummary): Promise<void> {
    if (!enterGuard.current.begin({ repeat: false })) {
      return;
    }
    try {
      const summary = summaryOverride ?? confirmSummary;
      if (!effectiveCanFinalize || !window.polivoSalesBilling || !saleId || !summary) {
        return;
      }
      if (!summary.readyToFinalize || !summary.calculationFingerprint) {
        setError("Review is not ready. Return to the draft and refresh the calculation.");
        setViewMode("draft");
        return;
      }
      const amountReceived = resolveAmountReceivedToday(
        canReceive ? amountReceivedText : "",
        summary.finalTotalMinor,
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
        expectedRevision: summary.draftRevision,
        expectedCalculationFingerprint: summary.calculationFingerprint,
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
            businessDate: summary.workingDate,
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
  ): Promise<WorkingDraftLookup> {
    if (!date || !window.polivoSalesBilling?.listDrafts || !window.polivoSalesBilling.getDraft) {
      return { status: "none" };
    }
    const listed = await window.polivoSalesBilling.listDrafts({
      traderId,
      businessDate: date,
      limit: 20,
    });
    if (!listed.ok) {
      setError(listed.message);
      return { status: "unavailable" };
    }
    const data = listed.data as { items?: OpenWorkingDraftCandidate[] };
    const picked = pickOpenWorkingDraft(data.items ?? [], date);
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

  function resetToBuyerSelect(options: { focusBuyerInput?: boolean } = {}): void {
    const focusBuyerInput = options.focusBuyerInput !== false;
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
    if (focusBuyerInput) {
      setFocusTarget("buyer");
    }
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
    // When handing off to the side list, do not refocus Buyer short code —
    // that INPUT would block workspace ↑/↓ via isEditableTarget.
    resetToBuyerSelect({ focusBuyerInput: !onShiftToSideList });
    if (hadLines) {
      setInfo("Working bill saved. Select the next buyer.");
    }
    onShiftToSideList?.();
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
    setPostedBill(loaded.data as TraderBillRecordDto);
    setViewMode("posted");
    setError(null);
  }

  useEffect(() => {
    if (
      viewMode !== "draft" ||
      busy ||
      loading ||
      dropEntryConfirm ||
      deleteConfirmLine !== null ||
      discardConfirm ||
      correctionOpen ||
      returnsOpen
    ) {
      bareShiftPendingRef.current = false;
      return;
    }
    const focusInsideBill = () =>
      billRootRef.current !== null &&
      document.activeElement instanceof Node &&
      billRootRef.current.contains(document.activeElement);

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Shift" &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !event.repeat &&
        focusInsideBill()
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
      if (!focusInsideBill()) {
        return;
      }
      if (document.querySelector('[aria-label="Party not found"]') !== null) {
        return;
      }
      if (buyer !== null) {
        void shiftBuyer();
      } else if (onShiftToSideList) {
        // Workspace mode: empty-party Shift is a no-op (section move is Ctrl+←/→).
        return;
      } else {
        setFocusTarget("buyer");
        buyerInputRef.current?.focus();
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
    onShiftToSideList,
  ]);

  useEffect(() => {
    if (
      viewMode !== "draft" ||
      mutationsBlocked ||
      busy ||
      loading ||
      dropEntryConfirm ||
      deleteConfirmLine !== null ||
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
    discardConfirm,
    correctionOpen,
    returnsOpen,
    selectedLineId,
    lines,
  ]);

  async function commitBuyer(party: PartyRecord): Promise<void> {
    const lookupDate = workingDateScope || context.workingDate;
    if (lookupDate && window.polivoSalesBilling) {
      setBusy(true);
      const lookup = await lookupWorkingDraft(party.id, lookupDate);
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
    void loadHistory(party.id, workingDateScope || undefined);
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
  const draftDueMinor =
    adrPreview?.readyToFinalize && typeof adrPreview.totalTraderPaysMinor === "number"
      ? adrPreview.totalTraderPaysMinor
      : summary.netBuyerTotalMinor;
  const draftAmount = resolveAmountReceivedToday(
    canReceive ? amountReceivedText : "",
    draftDueMinor,
  );
  const finishAmountBlocked = canReceive && !draftAmount.ok;
  const billNumberLabel =
    viewMode === "posted" && postedBill
      ? postedBill.billNumber
      : saleId || draftReferenceValue
        ? resolveDraftReferenceLabel({
            saleId,
            draftReference: draftReferenceValue,
          })
        : "New";
  const finishEnabled =
    effectiveCanFinalize &&
    hostAvailable &&
    signedIn &&
    !busy &&
    viewMode === "draft" &&
    saleId !== null &&
    lines.length > 0 &&
    !entryDirty &&
    !finishAmountBlocked;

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
    const postedAmount =
      outstandingMinor !== null && outstandingMinor > 0
        ? resolveAmountReceivedToday(canReceive ? amountReceivedText : "", outstandingMinor)
        : null;
    const takePaymentDisabled =
      settlementDisabledReason !== null ||
      postedAmount === null ||
      !postedAmount.ok ||
      postedAmount.receivedNowMinor <= 0 ||
      busy;
    return (
      <div
        ref={billRootRef}
        tabIndex={-1}
        data-billing-bill-root="true"
        className={POPUP_VIEW}
        aria-label="Posted buyer bill"
      >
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
        {canPrint ? (
          <PrintActions
            documentKind="buyer_bill"
            documentId={postedBill.id}
            showDiagnostics={false}
          />
        ) : null}
        {outstandingMinor !== null && outstandingMinor > 0 ? (
          <AmountReceivedControl
            id={`${baseId}-received-today`}
            inputRef={amountReceivedRef}
            value={amountReceivedText}
            disabled={!canReceive || busy}
            dueMinor={outstandingMinor}
            blockedMessage={canReceive ? null : MISSING_RECEIVE_CAPABILITY_MESSAGE}
            onChange={(value) => {
              setAmountReceivedText(value);
              setError(null);
            }}
            onEnter={focusBuyerAmountPrimaryAction}
          />
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
          <div className="flex flex-wrap gap-2">
            <Button
              ref={takePaymentButtonRef}
              type="button"
              disabled={takePaymentDisabled}
              title={settlementDisabledReason ?? undefined}
              onClick={() => void takePostedPayment()}
            >
              Take payment
            </Button>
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
          <Button ref={closeButtonRef} type="button" variant="outline" onClick={onRequestClose}>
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
                ) : null}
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
    <div
      ref={billRootRef}
      tabIndex={-1}
      data-billing-bill-root="true"
      className={`${POPUP_VIEW} relative`}
      aria-label="Buyer bill draft"
    >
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

      <div className={`${POPUP_COLUMNS} grid-cols-[minmax(0,1fr)_12.5rem]`}>
        <div className={`${POPUP_COLUMN} gap-2`}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 rounded-lg border border-border border-t-2 [border-top-color:var(--bg-navigation)] bg-bg-surface px-3 py-1.5 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]">
            <section className="min-w-0" aria-label="Buyer selection">
              {buyer ? (
                <div className="w-[18.5rem] space-y-1">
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
                    <button
                      type="button"
                      className="inline-flex h-6 shrink-0 items-center rounded-sm px-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-state-neutral-bg hover:text-text-primary disabled:pointer-events-none disabled:opacity-40"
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
                  </div>
                </div>
              ) : canManageParties ? (
                <div className="w-[18.5rem]">
                  <PartyIdentitySelector
                    compact
                    kind="buyer"
                    client={identityClient("buyer")}
                    inputRef={buyerInputRef}
                    disabled={mutationsBlocked || !canCreate || busy}
                    registrationMode="popup"
                    onCommit={commitBuyer}
                    onCancelRegistration={() => {
                      setFocusTarget("farmer");
                      // Imperative focus: setFocusTarget is a no-op when already "farmer".
                      // Defer past Radix dialog focus restore on close.
                      window.setTimeout(() => {
                        farmerInputRef.current?.focus();
                      }, 0);
                    }}
                  />
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Party registration capability is required to select a buyer.
                </p>
              )}
            </section>
            <header
              className="flex shrink-0 flex-col items-end justify-center gap-0.5 border-l border-border pl-3"
              aria-label="Bill identity"
            >
              <span
                className="font-mono text-sm font-semibold leading-none text-text-primary"
                data-testid="buyer-bill-number"
              >
                {billNumberLabel}
              </span>
              <time
                dateTime={billDateDisplay || undefined}
                className="font-mono text-[11px] tabular-nums leading-none text-muted-foreground"
              >
                {billDateDisplay || "—"}
              </time>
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
            <AmountReceivedControl
              id={`${baseId}-received-today`}
              inputRef={amountReceivedRef}
              value={amountReceivedText}
              disabled={!canReceive || busy}
              dueMinor={draftDueMinor}
              blockedMessage={canReceive ? null : MISSING_RECEIVE_CAPABILITY_MESSAGE}
              onChange={(value) => {
                setAmountReceivedText(value);
                setError(null);
              }}
              onEnter={focusBuyerAmountPrimaryAction}
            />
            <div className="space-y-1.5">
              <Button
                ref={finishButtonRef}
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
                  {historyScope === "date" && workingDateScope
                    ? `No buyer bills on ${workingDateScope}.`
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

function AmountReceivedControl({
  id,
  inputRef,
  value,
  disabled,
  dueMinor,
  blockedMessage,
  onChange,
  onEnter,
}: {
  id: string;
  inputRef: { current: HTMLInputElement | null };
  value: string;
  disabled: boolean;
  dueMinor: number;
  blockedMessage: string | null;
  onChange: (value: string) => void;
  onEnter: () => void;
}) {
  const resolved = resolveAmountReceivedToday(disabled ? "" : value, dueMinor);
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>Amount received today</Label>
      <Input
        ref={inputRef}
        id={id}
        fieldSize="entry"
        className="text-right tabular-nums"
        inputMode="decimal"
        autoComplete="off"
        disabled={disabled}
        value={value}
        placeholder="0"
        title="F2"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.repeat) {
            return;
          }
          event.preventDefault();
          onEnter();
        }}
      />
      {blockedMessage ? (
        <p className="text-xs text-muted-foreground">{blockedMessage}</p>
      ) : !resolved.ok ? (
        <p className="text-xs text-destructive">{resolved.message}</p>
      ) : null}
    </div>
  );
}
