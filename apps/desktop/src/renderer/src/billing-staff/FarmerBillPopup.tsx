import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleX,
  FileText,
  Info,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import type {
  EligibleObligationsResponse,
  FarmerBillListItemDto,
  FarmerBillPreviewResponse,
  FarmerBillRecordDto,
  FarmerSaleLineRowDto,
  IssueFarmerBillResponse,
  ListFarmerBillsResponse,
  ListFarmerSalesResponse,
  PaymentRecordDto,
  UnappliedPaymentItemDto,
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
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  LoadingState,
  ScrollPanel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@polivo/ui";

import type { FarmerRecord } from "../../../preload/index";
import { formatWeightHundredths, newClientId } from "../billing/billing-format";
import { classifyFinalizeFailure, shouldResolveFinalizeOutcome } from "../billing/finalize-failure";
import { ReferenceCombobox, type ReferenceOption } from "../billing/ReferenceCombobox";
import { PrintActions } from "../printing/PrintActions";
import { isTemporaryParty, stepIsoDate } from "./buyer-bill-draft";
import { BillToBillAllocation } from "./BillToBillAllocation";
import { FarmerDraftLineEdit, type DraftLineFocusTarget } from "./FarmerDraftLineEdit";
import { MISSING_PAY_CAPABILITY_MESSAGE, type SettlementMode } from "./bill-to-bill-settlement";
import {
  applyFarmerAdvanceToBill,
  buildFarmerBillConfirmSummary,
  buildVegetableSummary,
  checkFarmerBillIssuePreconditions,
  issuedBillRemainingPayableMinor,
  issuedBillSettledMinor,
  netPriceAfterCommissionPerKgMinor,
  postCurrentFarmerBillCashPayout,
  postFarmerCashAdvance,
  remainingPayableForFarmerBill,
  resolveAmountPaidToday,
  selectUnbilledLineIds,
  selectedRowsFromIds,
  settlementLabelFromPaymentStatus,
  summarizeSelectedLines,
  toggleSelectedLineId,
  type FarmerBillConfirmSummary,
  type FarmerBillViewMode,
} from "./farmer-bill-issue";
import { formatDashboardMoney } from "./format";
import { MISSING_CORRECT_CAPABILITY_MESSAGE } from "./history-documents";
import { isEditableKeyboardTarget } from "./billing-workspace-keyboard";
import { PartyIdentitySelector } from "./PartyIdentitySelector";
import type { PopupContext } from "./popup-controller";
import { POPUP_COLUMN, POPUP_COLUMNS, POPUP_VIEW } from "./popup-layout";
import { ReturnsPopup } from "./ReturnsPopup";
import {
  focusEnabledControl,
  isBillAmountJumpKey,
  isBillSurfaceActive,
  isBillingOverlayOpen,
  resolveBillStartFocus,
  shouldKeepExistingBillFocus,
  shouldSkipDelayedBillStartFocus,
} from "./billing-workspace-keyboard";

function SourceSelectAllCheckbox({
  rows,
  selectedIds,
  disabled,
  onSelectAll,
  onClear,
}: {
  rows: readonly FarmerSaleLineRowDto[];
  selectedIds: ReadonlySet<string>;
  disabled: boolean;
  onSelectAll: () => void;
  onClear: () => void;
}) {
  const unbilledCount = rows.filter((row) => row.inclusionStatus === "unbilled").length;
  const selectedUnbilledCount = rows.filter(
    (row) => row.inclusionStatus === "unbilled" && selectedIds.has(row.saleLineId),
  ).length;
  const allSelected = unbilledCount > 0 && selectedUnbilledCount === unbilledCount;
  const someSelected = selectedUnbilledCount > 0 && !allSelected;
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  return (
    <input
      ref={inputRef}
      type="checkbox"
      aria-label="Select all source lines"
      checked={allSelected}
      disabled={disabled || unbilledCount === 0}
      onClick={(event) => event.stopPropagation()}
      onChange={() => {
        if (allSelected) {
          onClear();
        } else {
          onSelectAll();
        }
      }}
    />
  );
}

export type FarmerBillPopupProps = {
  context: PopupContext;
  hostAvailable: boolean;
  signedIn: boolean;
  canRead: boolean;
  canEditDraft: boolean;
  canIssue: boolean;
  canPrint: boolean;
  canPay: boolean;
  canCheque: boolean;
  canCorrect: boolean;
  canManageParties: boolean;
  staffKey: string | null;
  onUnsavedChange: (unsaved: boolean) => void;
  onRegisterSaveClose: (handler: (() => Promise<boolean>) | null) => void;
  onDraftMutated: () => void;
  onRequestClose: () => void;
  /** Keep the Open bills tab label in sync with party / bill identity. */
  onBillTabMetaChange?: (
    patch: Partial<{
      partyId: string | null;
      partyShortCode: string | null;
      draftReference: string | null;
      draftId: string | null;
      billId: string | null;
    }>,
  ) => void;
  /** Workspace Ctrl+←/→ into middle: focus Farmer short code in preparation. */
  onRegisterEntryFocus?: (handler: (() => void) | null) => void;
  /** After Shift with a selected farmer: hand focus to the right Farmer Unpaid list. */
  onShiftToSideList?: () => void;
  /** Esc while Edit line is open returns to preparation instead of closing the tab. */
  onRegisterEscapeEntry?: (handler: (() => boolean) | null) => void;
};

type DateFilterMode = "date" | "all";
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

function identityClient() {
  const bridge = window.polivoFarmers;
  if (!bridge?.suggest || !bridge.resolve || !bridge.create || !bridge.createTemporary) {
    return null;
  }
  // Return the stable preload bridge. A fresh bound adapter each render
  // retriggers PartyIdentitySelector's layer effect → infinite setLayer loop.
  return bridge;
}

function formatNetPrice(line: {
  netWeightHundredths: number;
  farmerReceivesMinor: number;
}): string {
  const net = netPriceAfterCommissionPerKgMinor(line);
  return net === null ? "—" : formatDashboardMoney(net);
}

function FarmerPostedLinesTable({ bill }: { bill: FarmerBillRecordDto }) {
  return (
    <section aria-label="Issued farmer bill lines" className="flex min-h-40 flex-1 flex-col">
      <TableContainer fill>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-[11px] font-semibold uppercase tracking-[0.05em]">
                Buyer bill
              </TableHead>
              <TableHead className="text-[11px] font-semibold uppercase tracking-[0.05em]">
                Vegetable
              </TableHead>
              <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                Net kg
              </TableHead>
              <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                Price
              </TableHead>
              <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                Net price
              </TableHead>
              <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                Gross
              </TableHead>
              <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                Bags
              </TableHead>
              <TableHead className="text-[11px] font-semibold uppercase tracking-[0.05em]">
                Sale date
              </TableHead>
              <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                Comm
              </TableHead>
              <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                Net
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...bill.lines].reverse().map((line) => (
              <TableRow key={line.saleLineId}>
                <TableCell>
                  <span className="inline-flex items-center rounded-sm bg-state-neutral-bg px-1.5 py-0.5 font-mono text-xs font-medium text-text-primary">
                    {line.traderBillNumber ?? "—"}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="rounded-sm bg-state-neutral-bg px-1.5 py-0.5 font-mono text-xs font-medium text-text-primary">
                      {line.vegetableCode}
                    </span>
                    <span className="font-medium text-text-primary">
                      {line.vegetableDisplayName}
                    </span>
                  </span>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatWeightHundredths(line.netWeightHundredths)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatDashboardMoney(line.unitPricePerKgMinor)}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatNetPrice(line)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatDashboardMoney(line.saleAmountMinor)}
                </TableCell>
                <TableCell className="text-right tabular-nums">{line.packageCount}</TableCell>
                <TableCell className="tabular-nums text-muted-foreground">
                  {line.businessDate}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatDashboardMoney(line.commissionAmountMinor)}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums text-text-primary">
                  {formatDashboardMoney(line.farmerReceivesMinor)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </section>
  );
}

function paymentStatusBadgeClass(status: string): string {
  if (status === "fully_paid") {
    return "bg-state-success-bg text-state-success";
  }
  if (status === "partially_paid") {
    return "bg-state-info-bg text-state-info";
  }
  return "bg-state-warning-bg text-state-warning";
}

function shortPaymentStatusLabel(status: string): string {
  if (status === "fully_paid") {
    return "Paid";
  }
  if (status === "partially_paid") {
    return "Partial";
  }
  if (status === "unpaid") {
    return "Unpaid";
  }
  return status;
}

export function FarmerBillPopup({
  context,
  hostAvailable,
  signedIn,
  canRead,
  canEditDraft,
  canIssue,
  canPrint,
  canPay,
  canCheque,
  canCorrect,
  canManageParties,
  staffKey,
  onUnsavedChange,
  onRegisterSaveClose,
  onDraftMutated,
  onRequestClose,
  onBillTabMetaChange,
  onRegisterEntryFocus,
  onShiftToSideList,
  onRegisterEscapeEntry,
}: FarmerBillPopupProps) {
  const baseId = useId();
  const billRootRef = useRef<HTMLDivElement | null>(null);
  const startFocusSettledRef = useRef(false);
  const farmerInputRef = useRef<HTMLInputElement | null>(null);
  const amountPaidRef = useRef<HTMLInputElement | null>(null);
  const amountApplyRef = useRef<HTMLInputElement | null>(null);
  const issueBillButtonRef = useRef<HTMLButtonElement | null>(null);
  const payNowButtonRef = useRef<HTMLButtonElement | null>(null);
  const applyButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onBillTabMetaChangeRef = useRef(onBillTabMetaChange);
  onBillTabMetaChangeRef.current = onBillTabMetaChange;
  const issuingRef = useRef(false);
  const issueKeyRef = useRef<string | null>(null);
  const focusRowRef = useRef(0);
  const billsRequestGen = useRef(0);
  const historyRequestGen = useRef(0);
  const bareShiftPendingRef = useRef(false);

  const [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [loading, setLoading] = useState(
    Boolean(context.billId || context.paymentId || context.partyId),
  );
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<FarmerBillViewMode>(
    context.paymentId ? "advance" : context.billId ? "issued" : "preparation",
  );
  const [farmer, setFarmer] = useState<FarmerRecord | null>(null);
  const [rows, setRows] = useState<FarmerSaleLineRowDto[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<FarmerBillPreviewResponse | null>(null);
  const [confirmSummary, setConfirmSummary] = useState<FarmerBillConfirmSummary | null>(null);
  const [issuedBill, setIssuedBill] = useState<FarmerBillRecordDto | null>(null);
  const [settlementMode, setSettlementMode] = useState<SettlementMode | null>(null);
  const [returnsOpen, setReturnsOpen] = useState(false);
  const [obligationRemainingMinor, setObligationRemainingMinor] = useState<number | null>(null);
  const [availableAdvanceMinor, setAvailableAdvanceMinor] = useState(0);
  const [verifiedWithFarmer, setVerifiedWithFarmer] = useState(false);
  const [editingSource, setEditingSource] = useState<FarmerSaleLineRowDto | null>(null);
  const [editingFocus, setEditingFocus] = useState<DraftLineFocusTarget>("gross");
  const [focusIndex, setFocusIndex] = useState(0);
  const [dirty, setDirty] = useState(false);

  const [billsFinderOpen, setBillsFinderOpen] = useState(false);
  const [billsFinderQuery, setBillsFinderQuery] = useState("");
  const [dateIssuedBills, setDateIssuedBills] = useState<FarmerBillListItemDto[]>([]);
  const [dateIssuedBillsLoading, setDateIssuedBillsLoading] = useState(false);
  const [farmerHistory, setFarmerHistory] = useState<FarmerBillListItemDto[]>([]);
  const [historyScope, setHistoryScope] = useState<"date" | "all">("date");
  const [amountPaidText, setAmountPaidText] = useState("");
  const [advancePayment, setAdvancePayment] = useState<PaymentRecordDto | null>(null);
  const [unappliedAdvances, setUnappliedAdvances] = useState<UnappliedPaymentItemDto[]>([]);
  const [selectedAdvancePaymentId, setSelectedAdvancePaymentId] = useState<string | null>(null);
  const [unpaidBills, setUnpaidBills] = useState<FarmerBillListItemDto[]>([]);
  const [selectedUnpaidBillId, setSelectedUnpaidBillId] = useState<string | null>(null);
  const [amountApplyText, setAmountApplyText] = useState("");
  const [billRemainingById, setBillRemainingById] = useState<Record<string, number>>({});

  const workingDate = context.workingDate;
  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>(
    workingDate ? "date" : "all",
  );
  const [selectedDate, setSelectedDate] = useState(workingDate ?? "");

  const sourceDateFilter = dateFilterMode === "all" ? null : selectedDate || null;
  const isFilteringOtherDate =
    dateFilterMode === "date" &&
    Boolean(selectedDate && workingDate && selectedDate !== workingDate);
  const canStepNextDate =
    dateFilterMode === "date" &&
    Boolean(selectedDate && (!workingDate || selectedDate < workingDate));

  const selectedRows = useMemo(() => selectedRowsFromIds(rows, selectedIds), [rows, selectedIds]);
  const selectedSummary = useMemo(() => summarizeSelectedLines(selectedRows), [selectedRows]);
  const vegetableSummary = useMemo(
    () =>
      buildVegetableSummary(
        viewMode === "issued" && issuedBill
          ? issuedBill.lines
          : preview
            ? preview.lines
            : selectedRows,
      ),
    [viewMode, issuedBill, preview, selectedRows],
  );
  const filteredFinderBills = useMemo(() => {
    const q = billsFinderQuery.trim().toLowerCase();
    if (!q) {
      return dateIssuedBills;
    }
    return dateIssuedBills.filter(
      (bill) =>
        bill.billNumber.toLowerCase().includes(q) ||
        bill.farmerDisplayName.toLowerCase().includes(q) ||
        bill.businessDate.toLowerCase().includes(q),
    );
  }, [dateIssuedBills, billsFinderQuery]);

  const preparationAllowed =
    viewMode === "preparation" && hostAvailable && signedIn && canRead && !busy;
  const mutationsBlocked = !preparationAllowed || viewMode !== "preparation";

  // Keep Open bills tab title aligned with the selected farmer / issued bill.
  // Do not publish a null farmer before load: that patch clears the partyId
  // that opened an unissued row and cancels the farmer fetch.
  useEffect(() => {
    if (!farmer && !issuedBill) {
      return;
    }
    const code =
      farmer && farmer.shortCode.trim() ? farmer.shortCode : (issuedBill?.farmerShortCode ?? null);
    onBillTabMetaChangeRef.current?.({
      partyId: farmer?.id ?? issuedBill?.farmerId ?? null,
      partyShortCode: code,
      billId: issuedBill?.id ?? context.billId ?? null,
    });
  }, [
    farmer?.id,
    farmer?.shortCode,
    issuedBill?.id,
    issuedBill?.farmerId,
    issuedBill?.farmerShortCode,
    context.billId,
  ]);

  function farmerIssuedRemainingMinor(): number | null {
    if (!issuedBill) {
      return null;
    }
    return obligationRemainingMinor !== null
      ? obligationRemainingMinor
      : issuedBillRemainingPayableMinor(issuedBill);
  }

  function currentFarmerAmountInput(): HTMLInputElement | null {
    if (viewMode === "advance") {
      return (
        amountApplyRef.current ??
        billRootRef.current?.querySelector<HTMLInputElement>('input[id$="-apply-advance"]') ??
        null
      );
    }
    return (
      amountPaidRef.current ??
      billRootRef.current?.querySelector<HTMLInputElement>('input[id$="-paid-today"]') ??
      null
    );
  }

  function applyFarmerStartFocus(options: { force: boolean }): boolean {
    const root = billRootRef.current;
    if (root && !isBillSurfaceActive(root)) {
      return false;
    }
    if (!options.force && shouldSkipDelayedBillStartFocus(root, document.activeElement)) {
      return shouldKeepExistingBillFocus(root, document.activeElement);
    }
    if (context.partyId && farmer === null && viewMode === "preparation") {
      root?.focus();
      return false;
    }
    const remaining = viewMode === "issued" ? farmerIssuedRemainingMinor() : null;
    const target = resolveBillStartFocus({
      kind: "farmer_bill",
      view:
        viewMode === "preparation" || viewMode === "issued" || viewMode === "advance"
          ? viewMode
          : "other",
      hasFarmer: farmer !== null,
      remainingMinor: remaining,
      fullyPaid: issuedBill?.paymentStatus === "fully_paid",
    });
    if (target === "farmer") {
      if (focusEnabledControl(farmerInputRef.current)) {
        return true;
      }
      root?.focus();
      return false;
    }
    if (target === "amount") {
      if (!canPay) {
        root?.focus();
        return true;
      }
      const amount = currentFarmerAmountInput();
      if (focusEnabledControl(amount)) {
        amount?.select();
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
    return target === "none" && remaining !== null;
  }

  function focusFarmerAmountPrimaryAction(): void {
    if (viewMode === "advance") {
      const unapplied = advancePayment?.unappliedAmountMinor ?? 0;
      const selectedBill = unpaidBills.find((bill) => bill.id === selectedUnpaidBillId) ?? null;
      const billDue = selectedBill ? (billRemainingById[selectedBill.id] ?? null) : null;
      const applyDue =
        billDue !== null ? Math.min(unapplied, billDue) : unapplied > 0 ? unapplied : 0;
      const resolved = resolveAmountPaidToday(amountApplyText, applyDue);
      if (!resolved.ok || resolved.paidNowMinor <= 0) {
        amountApplyRef.current?.focus();
        return;
      }
      if (!focusEnabledControl(applyButtonRef.current)) {
        amountApplyRef.current?.focus();
      }
      return;
    }
    const due =
      viewMode === "issued"
        ? (farmerIssuedRemainingMinor() ?? 0)
        : selectedSummary.totalFarmerReceivesMinor;
    const resolved = resolveAmountPaidToday(canPay ? amountPaidText : "", due);
    if (!resolved.ok) {
      amountPaidRef.current?.focus();
      return;
    }
    if (viewMode === "issued") {
      if (!focusEnabledControl(payNowButtonRef.current)) {
        amountPaidRef.current?.focus();
      }
      return;
    }
    if (!focusEnabledControl(issueBillButtonRef.current)) {
      amountPaidRef.current?.focus();
    }
  }

  useEffect(() => {
    if (!onRegisterEntryFocus) {
      return;
    }
    onRegisterEntryFocus(() => {
      startFocusSettledRef.current = applyFarmerStartFocus({ force: true });
    });
    return () => onRegisterEntryFocus(null);
    // Keep handler synced with the active farmer bill view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    viewMode,
    farmer?.id,
    issuedBill?.id,
    issuedBill?.paymentStatus,
    loading,
    onRegisterEntryFocus,
  ]);

  useEffect(() => {
    startFocusSettledRef.current = false;
  }, [loading, viewMode, context.billId, context.paymentId, issuedBill?.id]);

  useEffect(() => {
    if (loading || startFocusSettledRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (startFocusSettledRef.current) {
        return;
      }
      startFocusSettledRef.current = applyFarmerStartFocus({ force: false });
    }, 0);
    return () => window.clearTimeout(timer);
    // Apply once the opened view is ready. Later party changes use existing line-entry focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    loading,
    viewMode,
    busy,
    reviewing,
    canPay,
    farmer?.id,
    context.billId,
    context.paymentId,
    context.partyId,
    issuedBill?.id,
    issuedBill?.paymentStatus,
    obligationRemainingMinor,
  ]);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (!isBillAmountJumpKey(event)) {
        return;
      }
      if (!isBillSurfaceActive(billRootRef.current) || isBillingOverlayOpen()) {
        return;
      }
      const amount =
        viewMode === "advance"
          ? (amountApplyRef.current ??
            billRootRef.current?.querySelector<HTMLInputElement>('input[id$="-apply-advance"]') ??
            null)
          : (amountPaidRef.current ??
            billRootRef.current?.querySelector<HTMLInputElement>('input[id$="-paid-today"]') ??
            null);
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
  }, [viewMode, loading, canPay]);

  const refreshFarmerSettlementReads = useCallback(async (bill: FarmerBillRecordDto) => {
    if (window.polivoPayments) {
      const obligationsResult = await window.polivoPayments.listObligations({
        partyKind: "farmer",
        partyId: bill.farmerId,
        direction: "pay",
      });
      if (obligationsResult.ok) {
        const data = obligationsResult.data as EligibleObligationsResponse;
        const matching = data.obligations.filter(
          (item) =>
            item.obligationKind === "farmer_sale_line" &&
            (item.farmerBillId === bill.id || item.documentId === bill.id),
        );
        setObligationRemainingMinor(
          matching.length > 0 ? remainingPayableForFarmerBill(data.obligations, bill.id) : null,
        );
      }
    }
    if (window.polivoAccounts?.listUnappliedPayments) {
      const advanceResult = await window.polivoAccounts.listUnappliedPayments({
        partyKind: "farmer",
        partyId: bill.farmerId,
      });
      if (advanceResult.ok) {
        const data = advanceResult.data as UnappliedPaymentsResponse;
        const items = data.items.filter((item) => item.unappliedAmountMinor > 0);
        setUnappliedAdvances(items);
        setAvailableAdvanceMinor(data.totalUnappliedMinor);
        setSelectedAdvancePaymentId((current) => current ?? items[0]?.paymentId ?? null);
      }
    }
  }, []);

  async function openIssuedBillById(billId: string) {
    if (!window.polivoFarmerBilling) {
      return;
    }
    setBusy(true);
    setError(null);
    const result = await window.polivoFarmerBilling.getBill(billId);
    setBusy(false);
    if (!result || !result.ok) {
      setError(result?.message ?? "Could not load farmer bill.");
      return;
    }
    const bill = result.data as FarmerBillRecordDto;
    setIssuedBill(bill);
    setViewMode("issued");
    setBillsFinderOpen(false);
    setVerifiedWithFarmer(false);
    if (window.polivoFarmers) {
      const farmerResult = await window.polivoFarmers.get(bill.farmerId);
      if (farmerResult.ok) {
        setFarmer(farmerResult.data);
      }
    }
    void refreshFarmerSettlementReads(bill);
  }

  async function reloadIssuedBillAfterSettlement(payment: PaymentRecordDto) {
    if (!issuedBill || !window.polivoFarmerBilling) {
      onDraftMutated();
      return;
    }
    const result = await window.polivoFarmerBilling.getBill(issuedBill.id);
    if (result.ok) {
      const bill = result.data as FarmerBillRecordDto;
      setIssuedBill(bill);
      await refreshFarmerSettlementReads(bill);
      setInfo(
        `Payment ${payment.referenceNumber} recorded. Bill ${bill.billNumber} is now ${settlementLabelFromPaymentStatus(bill.paymentStatus)}.`,
      );
    }
    setSettlementMode(null);
    onDraftMutated();
  }

  async function payIssuedBillNow(): Promise<void> {
    if (!issuedBill || !canPay || busy || !window.polivoPayments) {
      return;
    }
    const due =
      obligationRemainingMinor !== null
        ? obligationRemainingMinor
        : issuedBillRemainingPayableMinor(issuedBill);
    if (due === null || due <= 0) {
      return;
    }
    const amount = resolveAmountPaidToday(amountPaidText, due);
    if (!amount.ok || amount.paidNowMinor <= 0) {
      return;
    }
    setBusy(true);
    setError(null);
    const payout = await postCurrentFarmerBillCashPayout({
      partyId: issuedBill.farmerId,
      billId: issuedBill.id,
      amountMinor: amount.paidNowMinor,
      businessDate: issuedBill.businessDate,
      idempotencyKey: newClientId("payout"),
    });
    if (!payout.ok) {
      setBusy(false);
      setError(payout.message);
      return;
    }
    let bill = issuedBill;
    if (window.polivoFarmerBilling) {
      const refreshed = await window.polivoFarmerBilling.getBill(issuedBill.id);
      if (refreshed.ok) {
        bill = refreshed.data as FarmerBillRecordDto;
        setIssuedBill(bill);
        await refreshFarmerSettlementReads(bill);
      }
    }
    setAmountPaidText("");
    setBusy(false);
    setInfo(
      bill.paymentStatus === "fully_paid"
        ? `Payment recorded. ${bill.billNumber} is on Paid.`
        : `Payment recorded. ${bill.billNumber} stays on Unpaid.`,
    );
    onDraftMutated();
  }

  async function loadAdvanceTargets(farmerId: string) {
    if (window.polivoFarmerBilling) {
      const listed = await window.polivoFarmerBilling.listBills({
        farmerId,
        limit: 50,
      });
      if (listed.ok) {
        const data = listed.data as ListFarmerBillsResponse;
        const unpaid = data.items.filter(
          (bill) => bill.paymentStatus === "unpaid" || bill.paymentStatus === "partially_paid",
        );
        setUnpaidBills(unpaid);
        setSelectedUnpaidBillId((current) =>
          current && unpaid.some((bill) => bill.id === current) ? current : (unpaid[0]?.id ?? null),
        );
      }
    }
    if (window.polivoPayments) {
      const obligationsResult = await window.polivoPayments.listObligations({
        partyKind: "farmer",
        partyId: farmerId,
        direction: "pay",
      });
      if (obligationsResult.ok) {
        const data = obligationsResult.data as EligibleObligationsResponse;
        const remaining: Record<string, number> = {};
        for (const item of data.obligations) {
          const billId = item.farmerBillId ?? item.documentId;
          if (!billId || item.obligationKind !== "farmer_sale_line") {
            continue;
          }
          remaining[billId] = (remaining[billId] ?? 0) + item.remainingMinor;
        }
        setBillRemainingById(remaining);
      }
    }
  }

  async function applyAdvanceAmount(input: {
    paymentId: string;
    partyId: string;
    billId: string;
    dueMinor: number;
  }): Promise<void> {
    if (!canPay || busy) {
      return;
    }
    const amount = resolveAmountPaidToday(amountApplyText, input.dueMinor);
    if (!amount.ok || amount.paidNowMinor <= 0) {
      return;
    }
    setBusy(true);
    setError(null);
    const applied = await applyFarmerAdvanceToBill({
      paymentId: input.paymentId,
      partyId: input.partyId,
      billId: input.billId,
      amountMinor: amount.paidNowMinor,
      idempotencyKey: newClientId("alloc"),
    });
    if (!applied.ok) {
      setBusy(false);
      setError(applied.message);
      return;
    }
    let leftoverMinor: number | null = null;
    if (window.polivoPayments?.get) {
      const paymentResult = await window.polivoPayments.get(input.paymentId);
      if (paymentResult.ok) {
        const payment = paymentResult.data as PaymentRecordDto;
        leftoverMinor = payment.unappliedAmountMinor;
        if (context.paymentId) {
          setAdvancePayment(payment);
        }
      }
    }
    if (window.polivoFarmerBilling) {
      const refreshed = await window.polivoFarmerBilling.getBill(input.billId);
      if (refreshed.ok) {
        const bill = refreshed.data as FarmerBillRecordDto;
        if (context.paymentId || issuedBill?.id === bill.id) {
          setIssuedBill(bill);
          await refreshFarmerSettlementReads(bill);
        }
        if (bill.paymentStatus === "fully_paid") {
          setInfo(`Advance applied. ${bill.billNumber} is on Paid.`);
        } else if (leftoverMinor !== null && leftoverMinor > 0) {
          setInfo(`Advance applied. ${bill.billNumber} stays available from Advance.`);
        } else if (leftoverMinor === 0) {
          setInfo(`Advance applied. ${bill.billNumber} is back on Unpaid.`);
        } else {
          setInfo(`Advance applied. ${bill.billNumber} stays available from Advance.`);
        }
      }
    }
    if (context.paymentId) {
      await loadAdvanceTargets(input.partyId);
    }
    setAmountApplyText("");
    setBusy(false);
    onDraftMutated();
  }

  useEffect(() => {
    if (editingSource || settlementMode !== null) {
      return;
    }
    onUnsavedChange(dirty && viewMode === "preparation" && selectedIds.size > 0);
  }, [dirty, editingSource, onUnsavedChange, selectedIds.size, settlementMode, viewMode]);

  useEffect(() => {
    onRegisterSaveClose(null);
    return () => onRegisterSaveClose(null);
  }, [onRegisterSaveClose]);

  useEffect(() => {
    if (!onRegisterEscapeEntry) {
      return;
    }
    if (!editingSource) {
      onRegisterEscapeEntry(null);
      return () => onRegisterEscapeEntry(null);
    }
    onRegisterEscapeEntry(() => {
      setEditingSource(null);
      return true;
    });
    return () => onRegisterEscapeEntry(null);
  }, [editingSource, onRegisterEscapeEntry]);

  useEffect(() => {
    focusRowRef.current = focusIndex;
  }, [focusIndex]);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      if (!hostAvailable || !signedIn || !canRead || !window.polivoFarmerBilling) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);

      if (context.paymentId) {
        setViewMode("advance");
        if (!window.polivoPayments?.get) {
          setError("Payments bridge is unavailable.");
          setLoading(false);
          return;
        }
        const paymentResult = await window.polivoPayments.get(context.paymentId);
        if (cancelled) {
          return;
        }
        if (!paymentResult.ok) {
          setError(paymentResult.message);
          setLoading(false);
          return;
        }
        const payment = paymentResult.data as PaymentRecordDto;
        setAdvancePayment(payment);
        if (window.polivoFarmers) {
          const farmerResult = await window.polivoFarmers.get(payment.partyId);
          if (!cancelled && farmerResult.ok) {
            setFarmer(farmerResult.data);
          }
        }
        await loadAdvanceTargets(payment.partyId);
        if (!cancelled) {
          setLoading(false);
        }
        return;
      }

      if (context.billId) {
        const result = await window.polivoFarmerBilling.getBill(context.billId);
        if (cancelled) {
          return;
        }
        if (!result.ok) {
          setViewMode("issued");
          setIssuedBill(null);
          setError(result.message);
          setLoading(false);
          return;
        }
        const bill = result.data as FarmerBillRecordDto;
        setIssuedBill(bill);
        setViewMode("issued");
        if (window.polivoFarmers) {
          const farmerResult = await window.polivoFarmers.get(bill.farmerId);
          if (!cancelled && farmerResult.ok) {
            setFarmer(farmerResult.data);
          }
        }
        setLoading(false);
        void refreshFarmerSettlementReads(bill);
        return;
      }

      if (context.partyId && window.polivoFarmers) {
        const farmerResult = await window.polivoFarmers.get(context.partyId);
        if (cancelled) {
          return;
        }
        if (!farmerResult.ok) {
          setError(farmerResult.message);
          setLoading(false);
          return;
        }
        setFarmer(farmerResult.data);
      }
      setLoading(false);
    }
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [
    canRead,
    context.billId,
    context.partyId,
    context.paymentId,
    hostAvailable,
    refreshFarmerSettlementReads,
    signedIn,
    staffKey,
  ]);

  useEffect(() => {
    if (viewMode !== "advance" || !selectedUnpaidBillId || !window.polivoFarmerBilling) {
      return;
    }
    let cancelled = false;
    void window.polivoFarmerBilling.getBill(selectedUnpaidBillId).then(async (result) => {
      if (cancelled || !result.ok) {
        return;
      }
      const bill = result.data as FarmerBillRecordDto;
      setIssuedBill(bill);
      await refreshFarmerSettlementReads(bill);
    });
    return () => {
      cancelled = true;
    };
  }, [viewMode, selectedUnpaidBillId, refreshFarmerSettlementReads]);

  useEffect(() => {
    if (!farmer || !signedIn || !hostAvailable || !canRead || viewMode !== "preparation") {
      return;
    }
    void loadSales(farmer.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload on farmer/date/session while preparing
  }, [farmer?.id, sourceDateFilter, signedIn, hostAvailable, staffKey, canRead, viewMode]);

  useEffect(() => {
    if (
      !hostAvailable ||
      !signedIn ||
      !canRead ||
      viewMode !== "preparation" ||
      !window.polivoFarmerBilling?.listBills
    ) {
      return;
    }
    const gen = ++billsRequestGen.current;
    setDateIssuedBillsLoading(true);
    void window.polivoFarmerBilling
      .listBills({
        limit: 50,
        ...(sourceDateFilter
          ? { businessDateFrom: sourceDateFilter, businessDateTo: sourceDateFilter }
          : {}),
      })
      .then((result) => {
        if (gen !== billsRequestGen.current) {
          return;
        }
        setDateIssuedBillsLoading(false);
        if (!result || !result.ok) {
          setDateIssuedBills([]);
          return;
        }
        const data = result.data as ListFarmerBillsResponse;
        setDateIssuedBills(data.items ?? []);
      })
      .catch(() => {
        if (gen !== billsRequestGen.current) {
          return;
        }
        setDateIssuedBillsLoading(false);
        setDateIssuedBills([]);
      });
  }, [hostAvailable, signedIn, canRead, viewMode, sourceDateFilter, staffKey, billsFinderOpen]);

  useEffect(() => {
    if (
      !farmer ||
      !hostAvailable ||
      !signedIn ||
      !canRead ||
      viewMode !== "preparation" ||
      !window.polivoFarmerBilling?.listBills
    ) {
      setFarmerHistory([]);
      return;
    }
    const gen = ++historyRequestGen.current;
    const dateScope = historyScope === "date" ? sourceDateFilter : null;
    void window.polivoFarmerBilling
      .listBills({
        farmerId: farmer.id,
        limit: 10,
        ...(dateScope ? { businessDateFrom: dateScope, businessDateTo: dateScope } : {}),
      })
      .then((result) => {
        if (gen !== historyRequestGen.current) {
          return;
        }
        if (!result || !result.ok) {
          setFarmerHistory([]);
          return;
        }
        const data = result.data as ListFarmerBillsResponse;
        setFarmerHistory(data.items ?? []);
      })
      .catch(() => {
        if (gen !== historyRequestGen.current) {
          return;
        }
        setFarmerHistory([]);
      });
  }, [
    farmer,
    hostAvailable,
    signedIn,
    canRead,
    viewMode,
    historyScope,
    sourceDateFilter,
    staffKey,
  ]);

  useEffect(() => {
    let cancelled = false;
    async function recover() {
      if (!window.polivoFarmerBilling || !canIssue) {
        return;
      }
      const recovery = await window.polivoFarmerBilling.getIssueRecovery();
      if (cancelled || !recovery.ok || recovery.data === null) {
        return;
      }
      setViewMode("outcome_unknown");
      setInfo("Recovering an in-flight farmer bill issuance…");
      issueKeyRef.current = recovery.data.idempotencyKey;
      const lookup = await window.polivoFarmerBilling.lookupIssuance(recovery.data.idempotencyKey);
      if (cancelled) {
        return;
      }
      if (!lookup.ok) {
        setError(
          `${lookup.message} Reuse the same operation or clear recovery after confirming the bill was not issued.`,
        );
        setViewMode("outcome_unknown");
        return;
      }
      const issued = lookup.data as IssueFarmerBillResponse;
      setIssuedBill(issued.bill);
      setViewMode("issued");
      setInfo(`Recovered issued farmer bill ${issued.billNumber}.`);
      await window.polivoFarmerBilling.clearIssueRecovery();
      issueKeyRef.current = null;
      onDraftMutated();
      if (farmer?.id === recovery.data.farmerId) {
        await loadSales(farmer.id);
      }
    }
    void recover();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staffKey, canIssue]);

  useEffect(() => {
    if (
      viewMode !== "preparation" ||
      busy ||
      loading ||
      billsFinderOpen ||
      returnsOpen ||
      settlementMode !== null ||
      editingSource !== null
    ) {
      bareShiftPendingRef.current = false;
      return;
    }
    const focusInsideBill = () =>
      billRootRef.current !== null &&
      document.activeElement instanceof Node &&
      billRootRef.current.contains(document.activeElement);

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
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
    const onKeyUp = (event: globalThis.KeyboardEvent) => {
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
      // Empty farmer: no-op in workspace mode (section move is Ctrl+←/→).
      if (farmer === null) {
        return;
      }
      shiftFarmer();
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    viewMode,
    busy,
    loading,
    billsFinderOpen,
    returnsOpen,
    settlementMode,
    editingSource,
    farmer,
    mutationsBlocked,
    onShiftToSideList,
  ]);

  async function loadSales(farmerId: string) {
    if (!window.polivoFarmerBilling || !canRead) {
      return;
    }
    setBusy(true);
    setError(null);
    const result = await window.polivoFarmerBilling.listSales({
      farmerId,
      limit: 50,
      inclusionStatus: "unbilled",
      businessDateFrom: sourceDateFilter ?? undefined,
      businessDateTo: sourceDateFilter ?? undefined,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    if (result.stale) {
      return;
    }
    const data = result.data as ListFarmerSalesResponse;
    setRows(data.items);
    setSelectedIds(selectUnbilledLineIds(data.items));
    setPreview(null);
    setConfirmSummary(null);
    setFocusIndex(0);
  }

  function commitFarmer(next: FarmerRecord) {
    setFarmer(next);
    setRows([]);
    setSelectedIds(new Set());
    setPreview(null);
    setConfirmSummary(null);
    setVerifiedWithFarmer(false);
    setDirty(true);
    setError(null);
    setInfo(null);
    if (!next.isActive) {
      setInfo(
        "This farmer is inactive. Eligible lines may be visible, but issuance stays blocked.",
      );
    }
  }

  async function searchFarmers(query: string) {
    if (!window.polivoFarmers) {
      return { ok: false as const, code: "UNAVAILABLE", message: "Farmers bridge unavailable." };
    }
    const result = await window.polivoFarmers.list({
      q: query || undefined,
      active: "all",
      classification: "all",
      limit: 20,
    });
    if (!result.ok) {
      return { ok: false as const, code: result.code, message: result.message };
    }
    return {
      ok: true as const,
      items: result.data.items.map((item) => ({
        id: item.id,
        shortCode: item.shortCode,
        displayName: item.displayName,
        active: item.isActive,
      })),
      stale: result.stale,
    };
  }

  function clearSelection() {
    setSelectedIds(new Set());
    setPreview(null);
    setConfirmSummary(null);
    setVerifiedWithFarmer(false);
    setDirty(true);
  }

  function shiftFarmer(): void {
    if (mutationsBlocked || busy) {
      return;
    }
    if (farmer === null) {
      return;
    }
    setFarmer(null);
    setRows([]);
    clearSelection();
    setInfo(null);
    setError(null);
    onShiftToSideList?.();
  }

  function toggleRow(saleLineId: string) {
    if (mutationsBlocked) {
      return;
    }
    setSelectedIds((previous) => toggleSelectedLineId(previous, saleLineId));
    setPreview(null);
    setConfirmSummary(null);
    setVerifiedWithFarmer(false);
    setDirty(true);
  }

  function selectAllUnbilled() {
    if (mutationsBlocked) {
      return;
    }
    setSelectedIds(selectUnbilledLineIds(rows));
    setPreview(null);
    setConfirmSummary(null);
    setVerifiedWithFarmer(false);
    setDirty(true);
  }

  function stepSourceDate(deltaDays: number) {
    const base = selectedDate || workingDate || "";
    if (!base) {
      return;
    }
    setDateFilterMode("date");
    setSelectedDate(stepIsoDate(base, deltaDays));
    setVerifiedWithFarmer(false);
    setDirty(true);
  }

  function resetSourceDateToToday() {
    if (!workingDate) {
      return;
    }
    setDateFilterMode("date");
    setSelectedDate(workingDate);
    setVerifiedWithFarmer(false);
    setDirty(true);
  }

  function showAllSourceDates() {
    setDateFilterMode("all");
    setVerifiedWithFarmer(false);
    setDirty(true);
  }

  async function beginReview() {
    const gate = checkFarmerBillIssuePreconditions({
      canIssue,
      hostAvailable,
      signedIn,
      farmer,
      selectedLineIds: [...selectedIds],
      busy,
    });
    if (!gate.ok) {
      setError(gate.message);
      return;
    }
    if (!farmer || !window.polivoFarmerBilling) {
      return;
    }
    setBusy(true);
    setReviewing(true);
    setError(null);
    const result = await window.polivoFarmerBilling.preview({
      farmerId: farmer.id,
      sourceLineIds: [...selectedIds],
      businessDate: workingDate ?? undefined,
    });
    setBusy(false);
    setReviewing(false);
    if (!result.ok) {
      setError(result.message);
      setPreview(null);
      setConfirmSummary(null);
      return;
    }
    const nextPreview = result.data as FarmerBillPreviewResponse;
    const summary = buildFarmerBillConfirmSummary(nextPreview);
    setPreview(nextPreview);
    setConfirmSummary(summary);
    const amount = resolveAmountPaidToday(
      canPay ? amountPaidText : "",
      summary.totalFarmerReceivesMinor,
    );
    if (!amount.ok) {
      setError(amount.message);
      return;
    }
    if (!nextPreview.selectionFingerprint) {
      setError("Authoritative preview is not ready to issue.");
      return;
    }
    await confirmIssue(nextPreview, amount.paidNowMinor);
  }

  async function confirmIssue(
    previewOverride?: FarmerBillPreviewResponse,
    paidNowOverride?: number,
  ) {
    const activePreview = previewOverride ?? preview;
    if (
      !farmer ||
      !activePreview ||
      !window.polivoFarmerBilling ||
      !canIssue ||
      issuingRef.current
    ) {
      return;
    }
    const amount = resolveAmountPaidToday(
      canPay ? amountPaidText : "",
      activePreview.totalFarmerReceivesMinor,
    );
    if (paidNowOverride === undefined && !amount.ok) {
      setError(amount.message);
      setViewMode("preparation");
      return;
    }
    const paidNowMinor = paidNowOverride ?? (amount.ok ? amount.paidNowMinor : 0);
    const gate = checkFarmerBillIssuePreconditions({
      canIssue,
      hostAvailable,
      signedIn,
      farmer,
      selectedLineIds: activePreview.lines.map((line) => line.saleLineId),
      busy: false,
    });
    if (!gate.ok) {
      setError(gate.message);
      setViewMode("preparation");
      return;
    }

    issuingRef.current = true;
    setBusy(true);
    setViewMode("pending");
    setError(null);
    const key = issueKeyRef.current ?? newClientId("fbill");
    issueKeyRef.current = key;
    const payload = {
      farmerId: farmer.id,
      sourceLineIds: activePreview.lines.map((line) => line.saleLineId),
      expectedSelectionFingerprint: activePreview.selectionFingerprint,
      businessDate: activePreview.businessDate,
    };
    await window.polivoFarmerBilling.setIssueRecovery({
      farmerId: payload.farmerId,
      sourceLineIds: payload.sourceLineIds,
      expectedSelectionFingerprint: payload.expectedSelectionFingerprint,
      businessDate: payload.businessDate,
      idempotencyKey: key,
      startedAt: new Date().toISOString(),
    });
    const result = await window.polivoFarmerBilling.issue(payload, key);
    issuingRef.current = false;
    setBusy(false);
    if (!result.ok) {
      const kind = classifyFinalizeFailure({
        conflict: result.conflict,
        code: result.code,
        message: result.message,
      });
      if (shouldResolveFinalizeOutcome(kind)) {
        setViewMode("outcome_unknown");
        setError(
          `${result.message} If the outcome is unknown, recovery will reuse the same operation identity.`,
        );
        return;
      }
      if (result.conflict) {
        setError(`${result.message} Refresh eligible sales and review again.`);
        setPreview(null);
        setConfirmSummary(null);
        setViewMode("preparation");
        await loadSales(farmer.id);
        await window.polivoFarmerBilling.clearIssueRecovery();
        issueKeyRef.current = null;
        return;
      }
      setError(result.message);
      setViewMode("confirm");
      return;
    }
    const issued = result.data as IssueFarmerBillResponse;
    await window.polivoFarmerBilling.clearIssueRecovery();
    issueKeyRef.current = null;
    let bill = issued.bill;
    const paysBillInFull =
      paidNowMinor > 0 && paidNowMinor === activePreview.totalFarmerReceivesMinor;
    if (paidNowMinor > 0) {
      const payout = paysBillInFull
        ? await postCurrentFarmerBillCashPayout({
            partyId: farmer.id,
            billId: bill.id,
            amountMinor: paidNowMinor,
            businessDate: activePreview.businessDate,
            idempotencyKey: newClientId("payout"),
          })
        : await postFarmerCashAdvance({
            partyId: farmer.id,
            amountMinor: paidNowMinor,
            businessDate: activePreview.businessDate,
            idempotencyKey: newClientId("advance"),
          });
      if (!payout.ok) {
        setIssuedBill(bill);
        setViewMode("issued");
        setSelectedIds(new Set());
        setPreview(null);
        setConfirmSummary(null);
        setDirty(false);
        setAmountPaidText("");
        setError(`${payout.message} The bill is issued. Use Pay farmer on this bill.`);
        onDraftMutated();
        void refreshFarmerSettlementReads(bill);
        return;
      }
      if (paysBillInFull) {
        const refreshed = await window.polivoFarmerBilling.getBill(bill.id);
        if (refreshed.ok) {
          bill = refreshed.data as FarmerBillRecordDto;
        }
      }
    }
    setIssuedBill(bill);
    setViewMode("issued");
    setInfo(
      paidNowMinor <= 0
        ? `Issued farmer bill ${issued.billNumber}. No payment was posted.`
        : paysBillInFull
          ? bill.paymentStatus === "fully_paid"
            ? `Issued farmer bill ${issued.billNumber}. It is on Paid.`
            : `Issued farmer bill ${issued.billNumber}. It stays on Unpaid.`
          : `Issued farmer bill ${issued.billNumber}. The payment is on Advance.`,
    );
    setSelectedIds(new Set());
    setPreview(null);
    setConfirmSummary(null);
    setDirty(false);
    setVerifiedWithFarmer(false);
    setAmountPaidText("");
    onDraftMutated();
    void refreshFarmerSettlementReads(bill);
  }

  async function resolveUnknownOutcome() {
    if (!window.polivoFarmerBilling || !issueKeyRef.current) {
      return;
    }
    setBusy(true);
    const lookup = await window.polivoFarmerBilling.lookupIssuance(issueKeyRef.current);
    setBusy(false);
    if (!lookup.ok) {
      setError(lookup.message);
      return;
    }
    const issued = lookup.data as IssueFarmerBillResponse;
    await window.polivoFarmerBilling.clearIssueRecovery();
    issueKeyRef.current = null;
    setIssuedBill(issued.bill);
    setViewMode("issued");
    setInfo(`Resolved issued farmer bill ${issued.billNumber}.`);
    setDirty(false);
    onDraftMutated();
    void refreshFarmerSettlementReads(issued.bill);
  }

  function onTableKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (viewMode !== "preparation" || rows.length === 0) {
      return;
    }
    if (isEditableKeyboardTarget(event.target)) {
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setFocusIndex((index) => Math.min(rows.length - 1, index + 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setFocusIndex((index) => Math.max(0, index - 1));
      return;
    }
    if (event.key === " " || event.key === "Spacebar") {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "BUTTON")) {
        return;
      }
      event.preventDefault();
      const row = rows[focusRowRef.current];
      if (row) {
        toggleRow(row.saleLineId);
      }
    }
  }

  if (!signedIn || !hostAvailable) {
    return (
      <div className="space-y-3">
        <Alert>
          <AlertTitle>Host session required</AlertTitle>
          <AlertDescription>Connect and sign in before using farmer billing.</AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!canRead) {
    return (
      <div className="space-y-3">
        <Alert variant="destructive">
          <AlertTitle>Not authorized</AlertTitle>
          <AlertDescription>
            Missing bills.create, bills.edit_draft, or bills.finalize.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (loading) {
    return (
      <LoadingState
        label={context.paymentId ? "Loading farmer advance…" : "Loading farmer bill…"}
      />
    );
  }

  if (viewMode === "advance") {
    const unapplied = advancePayment?.unappliedAmountMinor ?? 0;
    const selectedBill = unpaidBills.find((bill) => bill.id === selectedUnpaidBillId) ?? null;
    const billDue = selectedBill ? (billRemainingById[selectedBill.id] ?? null) : null;
    const applyDue =
      billDue !== null ? Math.min(unapplied, billDue) : unapplied > 0 ? unapplied : 0;
    const applyAmount = resolveAmountPaidToday(amountApplyText, applyDue);
    const applyDisabled =
      !canPay ||
      busy ||
      unapplied <= 0 ||
      selectedBill === null ||
      billDue === null ||
      billDue <= 0 ||
      !applyAmount.ok ||
      applyAmount.paidNowMinor <= 0;

    const advanceBill =
      issuedBill && selectedBill && issuedBill.id === selectedBill.id ? issuedBill : null;
    const remainingPayable = billDue;
    const settledMinor =
      advanceBill && remainingPayable !== null
        ? advanceBill.totalFarmerReceivesMinor - remainingPayable
        : advanceBill
          ? issuedBillSettledMinor(advanceBill)
          : null;

    return (
      <div
        ref={billRootRef}
        tabIndex={-1}
        data-billing-bill-root="true"
        className={POPUP_VIEW}
        aria-label="Farmer advance"
      >
        {error || info ? (
          <div className="space-y-1">
            {error ? <BillNotice tone="error">{error}</BillNotice> : null}
            {info ? <BillNotice tone="info">{info}</BillNotice> : null}
          </div>
        ) : null}
        <header className="grid grid-cols-2 gap-3 rounded-lg border border-border border-t-2 [border-top-color:var(--brand-leaf)] bg-bg-surface px-3.5 py-2.5 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)] md:grid-cols-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
              Bill No
            </p>
            <p className="font-mono text-sm font-semibold text-text-primary">
              {selectedBill?.billNumber ?? "—"}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {advancePayment?.referenceNumber ?? context.paymentId}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
              Date
            </p>
            <p className="type-value tabular-nums">
              {advanceBill?.businessDate ?? advancePayment?.businessDate ?? context.workingDate}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
              Farmer
            </p>
            <p className="type-value truncate">
              <span className="font-mono text-xs font-semibold">
                {farmer?.shortCode ?? advanceBill?.farmerShortCode ?? "—"}
              </span>
              {farmer &&
              farmer.displayName.trim().toLowerCase() !== farmer.shortCode.trim().toLowerCase()
                ? ` — ${farmer.displayName}`
                : null}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
              Status
            </p>
            <p className="type-value font-semibold">
              {advanceBill
                ? settlementLabelFromPaymentStatus(advanceBill.paymentStatus)
                : selectedBill
                  ? settlementLabelFromPaymentStatus(selectedBill.paymentStatus)
                  : "—"}
            </p>
          </div>
        </header>
        {unpaidBills.length > 1 ? (
          <div className="flex flex-wrap gap-3 rounded-lg border border-border bg-bg-surface px-3.5 py-2">
            {unpaidBills.map((bill) => (
              <label key={bill.id} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={`${baseId}-advance-bill`}
                  checked={selectedUnpaidBillId === bill.id}
                  onChange={() => setSelectedUnpaidBillId(bill.id)}
                />
                <span className="font-mono">{bill.billNumber}</span>
                <span className="text-muted-foreground">
                  {formatDashboardMoney(billRemainingById[bill.id] ?? 0)}
                </span>
              </label>
            ))}
          </div>
        ) : null}
        {advanceBill ? (
          <FarmerPostedLinesTable bill={advanceBill} />
        ) : (
          <p className="text-sm text-muted-foreground">
            {unpaidBills.length === 0
              ? "This farmer has no unpaid bill to apply."
              : "Loading farmer bill…"}
          </p>
        )}
        <section
          className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-bg-surface px-3.5 py-2.5 text-sm shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
          aria-label="Posted totals"
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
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
                Available advance
              </p>
              <p className="type-figure">{formatDashboardMoney(unapplied)}</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Remaining payable
              </p>
              <p className="text-lg font-bold tabular-nums text-text-primary">
                {remainingPayable === null ? "—" : formatDashboardMoney(remainingPayable)}
              </p>
            </div>
            <div className="border-l border-border pl-6 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Bill total
              </p>
              <p className="text-xl font-bold tabular-nums text-text-primary">
                {advanceBill ? formatDashboardMoney(advanceBill.totalFarmerReceivesMinor) : "—"}
              </p>
            </div>
          </div>
        </section>
        {unpaidBills.length > 0 ? (
          <div className="space-y-1">
            <Label htmlFor={`${baseId}-apply-advance`}>Amount to apply</Label>
            <Input
              ref={amountApplyRef}
              id={`${baseId}-apply-advance`}
              fieldSize="entry"
              className="text-right tabular-nums"
              inputMode="decimal"
              autoComplete="off"
              value={amountApplyText}
              disabled={!canPay || busy || unapplied <= 0}
              title="F2"
              onChange={(event) => {
                setAmountApplyText(event.target.value);
                setError(null);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.repeat) {
                  return;
                }
                event.preventDefault();
                focusFarmerAmountPrimaryAction();
              }}
            />
            {!applyAmount.ok ? (
              <p className="text-xs text-destructive">{applyAmount.message}</p>
            ) : null}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
          <Button
            ref={applyButtonRef}
            type="button"
            disabled={applyDisabled}
            onClick={() => {
              if (!advancePayment || !selectedBill || billDue === null) {
                return;
              }
              void applyAdvanceAmount({
                paymentId: advancePayment.paymentId,
                partyId: advancePayment.partyId,
                billId: selectedBill.id,
                dueMinor: applyDue,
              });
            }}
          >
            Apply
          </Button>
          <Button ref={closeButtonRef} type="button" variant="outline" onClick={onRequestClose}>
            Close
          </Button>
        </div>
      </div>
    );
  }

  if (viewMode === "issued" && !issuedBill) {
    return (
      <div className={POPUP_VIEW} aria-label="Issued farmer bill">
        <Alert variant="destructive">
          <AlertTitle>Could not load farmer bill</AlertTitle>
          <AlertDescription>{error ?? "The issued farmer bill could not be loaded."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  if (viewMode === "confirm" && confirmSummary && preview) {
    return (
      <div className="space-y-4" aria-label="Farmer bill issue confirmation">
        <header className="space-y-0.5">
          <h2 className="type-section">Review farmer bill</h2>
          <p className="text-sm text-muted-foreground">
            Confirm Issue allocates an official F number. Any amount paid today is posted on this
            bill.
          </p>
        </header>
        {error ? <BillNotice tone="error">{error}</BillNotice> : null}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_18rem]">
          <section className="grid grid-cols-2 gap-3 rounded-lg border border-border border-t-2 [border-top-color:var(--brand-leaf)] bg-bg-surface p-3.5 text-sm shadow-[0_1px_2px_rgb(16_47_70_/_0.05)] sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Farmer
              </p>
              <p className="type-value truncate">
                <span className="font-mono text-xs font-semibold">
                  {confirmSummary.farmerShortCode}
                </span>
                {confirmSummary.farmerDisplayName.trim().toLowerCase() !==
                confirmSummary.farmerShortCode.trim().toLowerCase()
                  ? ` — ${confirmSummary.farmerDisplayName}`
                  : null}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Issue date
              </p>
              <p className="type-value tabular-nums">{confirmSummary.businessDate}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Bill number
              </p>
              <p className="font-mono text-xs font-semibold text-muted-foreground">
                Not Issued (assigned on confirm)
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
                Total weight
              </p>
              <p className="type-figure">
                {formatWeightHundredths(confirmSummary.totalNetWeightHundredths)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Packages
              </p>
              <p className="type-value tabular-nums">{confirmSummary.totalPackageCount}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Gross value
              </p>
              <p className="type-figure">
                {formatDashboardMoney(confirmSummary.totalSaleAmountMinor)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Commission (-)
              </p>
              <p className="type-figure">
                {formatDashboardMoney(confirmSummary.totalCommissionMinor)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Original buyer bills
              </p>
              {confirmSummary.traderBillNumbers.length > 0 ? (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {confirmSummary.traderBillNumbers.map((billNo) => (
                    <span
                      key={billNo}
                      className="inline-flex items-center rounded-sm border border-border bg-state-neutral-bg px-1.5 py-0.5 font-mono text-xs font-medium text-text-primary"
                    >
                      {billNo}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="type-value text-muted-foreground">—</p>
              )}
            </div>
          </section>

          <section className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-bg-surface p-3.5 text-sm shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]">
            <div className="flex items-baseline justify-between border-b border-border pb-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Farmer entitlement
              </p>
              <p className="text-xl font-bold tabular-nums text-text-primary">
                {formatDashboardMoney(confirmSummary.totalFarmerReceivesMinor)}
              </p>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Applied advances</span>
                <span className="font-medium tabular-nums text-text-primary">
                  {formatDashboardMoney(confirmSummary.appliedAdvancesMinor)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Other settlements</span>
                <span className="font-medium tabular-nums text-text-primary">
                  {formatDashboardMoney(confirmSummary.otherSettlementsMinor)}
                </span>
              </div>
            </div>
            <div className="flex items-baseline justify-between border-t border-border pt-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Remaining payable
              </p>
              <p className="text-base font-semibold tabular-nums text-text-primary">
                {formatDashboardMoney(confirmSummary.remainingPayableMinor)}
              </p>
            </div>
          </section>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setViewMode("preparation");
              setConfirmSummary(null);
            }}
          >
            Back to Preparation
          </Button>
          <Button type="button" disabled={busy || !canIssue} onClick={() => void confirmIssue()}>
            Confirm Issue
          </Button>
        </div>
      </div>
    );
  }

  if (viewMode === "pending") {
    return (
      <div className="space-y-3">
        <LoadingState label="Issuing farmer bill…" />
        <p className="text-sm text-muted-foreground">
          Do not start a second issue. Wait for the operation to settle.
        </p>
      </div>
    );
  }

  if (viewMode === "outcome_unknown") {
    return (
      <div className="space-y-3">
        <Alert variant="destructive">
          <AlertTitle>Issuance outcome unknown</AlertTitle>
          <AlertDescription>
            {error ??
              "The previous issue may still be committing. Resolve before selecting new sources."}
          </AlertDescription>
        </Alert>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={busy} onClick={() => void resolveUnknownOutcome()}>
            Resolve issuance
          </Button>
          <Button type="button" variant="outline" onClick={onRequestClose}>
            Close
          </Button>
        </div>
      </div>
    );
  }

  if (viewMode === "issued" && issuedBill && settlementMode) {
    return (
      <div className={POPUP_VIEW}>
        <BillToBillAllocation
          mode={settlementMode}
          partyKind="farmer"
          partyId={issuedBill.farmerId}
          partyShortCode={issuedBill.farmerShortCode}
          partyDisplayName={issuedBill.farmerDisplayName}
          isTemporaryParty={farmer ? isTemporaryParty(farmer) : false}
          focusBillId={issuedBill.id}
          paymentStatus={issuedBill.paymentStatus}
          hostAvailable={hostAvailable}
          signedIn={signedIn}
          canReceive={false}
          canPay={canPay}
          canCheque={canCheque}
          canPrint={canPrint}
          staffKey={staffKey}
          onSettled={(payment) => void reloadIssuedBillAfterSettlement(payment)}
          onRequestClose={() => setSettlementMode(null)}
          onUnsavedChange={onUnsavedChange}
        />
      </div>
    );
  }

  if (viewMode === "issued" && issuedBill && returnsOpen) {
    return (
      <div className={POPUP_VIEW}>
        <ReturnsPopup
          entry={{
            returnMode: "farmer",
            billId: issuedBill.id,
            billNumber: issuedBill.billNumber,
            partyId: issuedBill.farmerId,
          }}
          hostAvailable={hostAvailable}
          signedIn={signedIn}
          staffKey={staffKey}
          onRequestClose={() => setReturnsOpen(false)}
        />
      </div>
    );
  }

  if (viewMode === "issued" && issuedBill) {
    const remainingFromStatus = issuedBillRemainingPayableMinor(issuedBill);
    const settledFromStatus = issuedBillSettledMinor(issuedBill);
    const remaining =
      obligationRemainingMinor !== null ? obligationRemainingMinor : remainingFromStatus;
    const settled =
      remaining !== null ? issuedBill.totalFarmerReceivesMinor - remaining : settledFromStatus;
    const settlementDisabledReason = !canPay
      ? "Missing payments.pay_farmer (Decision 01 unresolved)."
      : issuedBill.paymentStatus === "fully_paid"
        ? "Bill is fully paid."
        : null;
    const postedAmount =
      remaining !== null && remaining > 0
        ? resolveAmountPaidToday(canPay ? amountPaidText : "", remaining)
        : null;
    const applyDue =
      remaining !== null && remaining > 0
        ? Math.min(availableAdvanceMinor, remaining)
        : 0;
    const applyAmount = resolveAmountPaidToday(canPay ? amountApplyText : "", applyDue);
    const payNowDisabled =
      settlementDisabledReason !== null ||
      postedAmount === null ||
      !postedAmount.ok ||
      postedAmount.paidNowMinor <= 0 ||
      busy;
    const totalBags = vegetableSummary.reduce((sum, row) => sum + row.totalPackageCount, 0);

    if (issuedBill.paymentStatus === "fully_paid") {
      return (
        <div
          ref={billRootRef}
          tabIndex={-1}
          data-billing-bill-root="true"
          className={POPUP_VIEW}
          aria-label="Issued farmer bill"
        >
          <header className="grid grid-cols-2 gap-3 rounded-lg border border-border border-t-2 [border-top-color:var(--brand-leaf)] bg-bg-surface px-3.5 py-2.5 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)] md:grid-cols-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Bill No
              </p>
              <p className="font-mono text-sm font-semibold text-text-primary">
                {issuedBill.billNumber}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Date
              </p>
              <p className="type-value tabular-nums">{issuedBill.businessDate}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Farmer
              </p>
              <p className="type-value truncate">
                <span className="font-mono text-xs font-semibold">{issuedBill.farmerShortCode}</span>
                {issuedBill.farmerDisplayName.trim().toLowerCase() !==
                issuedBill.farmerShortCode.trim().toLowerCase()
                  ? ` — ${issuedBill.farmerDisplayName}`
                  : null}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                Status
              </p>
              <p className="type-value font-semibold">
                {settlementLabelFromPaymentStatus(issuedBill.paymentStatus)}
              </p>
            </div>
          </header>
          {error ? <BillNotice tone="error">{error}</BillNotice> : null}
          {info ? <BillNotice tone="info">{info}</BillNotice> : null}
          <FarmerPostedLinesTable bill={issuedBill} />
          <section
            className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-bg-surface px-3.5 py-2.5 text-sm shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
            aria-label="Posted totals"
          >
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Settled
                </p>
                <p className="type-figure">
                  {settled === null ? "—" : formatDashboardMoney(settled)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Available advance
                </p>
                <p className="type-figure">{formatDashboardMoney(availableAdvanceMinor)}</p>
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="text-right">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Remaining payable
                </p>
                <p className="text-lg font-bold tabular-nums text-text-primary">
                  {remaining === null ? "—" : formatDashboardMoney(remaining)}
                </p>
              </div>
              <div className="border-l border-border pl-6 text-right">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Bill total
                </p>
                <p className="text-xl font-bold tabular-nums text-text-primary">
                  {formatDashboardMoney(issuedBill.totalFarmerReceivesMinor)}
                </p>
              </div>
            </div>
          </section>
          {canPrint ? <PrintActions documentKind="farmer_bill" documentId={issuedBill.id} /> : null}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled title={settlementDisabledReason ?? undefined}>
                Pay now
              </Button>
              <Button type="button" disabled title={settlementDisabledReason ?? undefined}>
                Pay farmer
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled
                title={settlementDisabledReason ?? undefined}
              >
                Apply advance
              </Button>
              <Button type="button" variant="outline" disabled>
                Cheque handover
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!canCorrect}
                title={canCorrect ? undefined : MISSING_CORRECT_CAPABILITY_MESSAGE}
                onClick={() =>
                  setError(
                    canCorrect
                      ? "Farmer-line correction uses the buyer sale path. Open History (F8), select the linked T bill, then Correct."
                      : MISSING_CORRECT_CAPABILITY_MESSAGE,
                  )
                }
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

    return (
      <div
        ref={billRootRef}
        tabIndex={-1}
        data-billing-bill-root="true"
        className={POPUP_VIEW}
        aria-label="Issued farmer bill"
      >
        <header className="grid grid-cols-2 gap-3 rounded-lg border border-border border-t-2 [border-top-color:var(--brand-leaf)] bg-bg-surface px-3.5 py-2.5 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)] md:grid-cols-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
              Bill No
            </p>
            <p className="font-mono text-sm font-semibold text-text-primary">
              {issuedBill.billNumber}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
              Issue date
            </p>
            <p className="type-value tabular-nums">
              {issuedBill.businessDate}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                ({issuedBill.coveredBusinessDateFrom} → {issuedBill.coveredBusinessDateTo})
              </span>
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
              Farmer
            </p>
            <p className="type-value truncate">
              <span className="font-mono text-xs font-semibold">{issuedBill.farmerShortCode}</span>
              {issuedBill.farmerDisplayName.trim().toLowerCase() !==
              issuedBill.farmerShortCode.trim().toLowerCase()
                ? ` — ${issuedBill.farmerDisplayName}`
                : null}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
              Status
            </p>
            <span
              className={cn(
                "mt-0.5 inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-semibold",
                paymentStatusBadgeClass(issuedBill.paymentStatus),
              )}
            >
              {settlementLabelFromPaymentStatus(issuedBill.paymentStatus)}
            </span>
          </div>
        </header>

        {error ? <BillNotice tone="error">{error}</BillNotice> : null}
        {info ? (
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
        ) : null}

        <div className={`${POPUP_COLUMNS} grid-cols-[minmax(0,1fr)_14.5rem]`}>
          <div className={`${POPUP_COLUMN} gap-2`}>
            <FarmerPostedLinesTable bill={issuedBill} />

            <section
              className="grid grid-cols-[minmax(0,1fr)_auto] items-stretch overflow-hidden rounded-lg border border-border bg-bg-surface text-sm shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
              aria-label="Farmer financial summary"
            >
              <div className="grid grid-cols-4 divide-x divide-border">
                <div className="flex flex-col justify-center px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                    Gross value
                  </p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-text-primary">
                    {formatDashboardMoney(issuedBill.totalSaleAmountMinor)}
                  </p>
                </div>
                <div className="flex flex-col justify-center px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                    Commission (-)
                  </p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-text-primary">
                    {formatDashboardMoney(issuedBill.totalCommissionMinor)}
                  </p>
                </div>
                <div className="flex flex-col justify-center px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                    Available advance
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 text-sm font-semibold tabular-nums",
                      availableAdvanceMinor > 0 ? "text-text-primary" : "text-muted-foreground",
                    )}
                  >
                    {formatDashboardMoney(availableAdvanceMinor)}
                  </p>
                </div>
                <div className="flex flex-col justify-center px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                    Settled
                  </p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-text-primary">
                    {settled === null ? "—" : formatDashboardMoney(settled)}
                  </p>
                </div>
              </div>
              <div className="flex min-w-[13.5rem] flex-col justify-center border-l border-border bg-[color-mix(in_srgb,var(--brand-leaf)_8%,var(--bg-surface))] px-4 py-2 text-right">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  Remaining payable
                </p>
                <p className="mt-0.5 text-2xl font-bold leading-tight tabular-nums text-text-primary">
                  {remaining === null ? "—" : formatDashboardMoney(remaining)}
                </p>
              </div>
            </section>
          </div>

          <div className={`${POPUP_COLUMN} gap-2`}>
            <aside
              className="space-y-2 rounded-lg border border-border bg-bg-surface p-2.5 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
              aria-label="Issued farmer bill actions"
            >
              {remaining !== null && remaining > 0 ? (
                <AmountPaidControl
                  id={`${baseId}-paid-today`}
                  inputRef={amountPaidRef}
                  value={amountPaidText}
                  disabled={!canPay || busy}
                  dueMinor={remaining}
                  blockedMessage={canPay ? null : MISSING_PAY_CAPABILITY_MESSAGE}
                  onChange={(value) => {
                    setAmountPaidText(value);
                    setError(null);
                  }}
                  onEnter={focusFarmerAmountPrimaryAction}
                />
              ) : null}
              <div className="space-y-1.5">
                {remaining !== null && remaining > 0 ? (
                  <Button
                    ref={payNowButtonRef}
                    type="button"
                    className="w-full"
                    disabled={payNowDisabled}
                    title={settlementDisabledReason ?? undefined}
                    onClick={() => void payIssuedBillNow()}
                  >
                    Pay now
                  </Button>
                ) : null}
                <Button
                  type="button"
                  className="w-full"
                  disabled={settlementDisabledReason !== null}
                  title={settlementDisabledReason ?? undefined}
                  onClick={() => setSettlementMode("farmer_payout")}
                >
                  Pay farmer
                </Button>
                {availableAdvanceMinor > 0 && remaining !== null && remaining > 0 ? (
                  <div className="space-y-1">
                    {unappliedAdvances.length > 1 ? (
                      <select
                        className="h-8 w-full rounded-sm border border-input bg-bg-surface px-2 text-xs"
                        aria-label="Advance payment"
                        value={selectedAdvancePaymentId ?? ""}
                        onChange={(event) => setSelectedAdvancePaymentId(event.target.value)}
                      >
                        {unappliedAdvances.map((item) => (
                          <option key={item.paymentId} value={item.paymentId}>
                            {item.referenceNumber ?? item.paymentId} ·{" "}
                            {formatDashboardMoney(item.unappliedAmountMinor)}
                          </option>
                        ))}
                      </select>
                    ) : null}
                    <Label htmlFor={`${baseId}-apply-advance`}>Amount to apply</Label>
                    <Input
                      id={`${baseId}-apply-advance`}
                      value={amountApplyText}
                      disabled={!canPay || busy}
                      onChange={(event) => {
                        setAmountApplyText(event.target.value);
                        setError(null);
                      }}
                    />
                  </div>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={
                    !canPay ||
                    availableAdvanceMinor <= 0 ||
                    !selectedAdvancePaymentId ||
                    remaining === null ||
                    remaining <= 0 ||
                    busy ||
                    !applyAmount.ok ||
                    applyAmount.paidNowMinor <= 0
                  }
                  onClick={() => {
                    if (!selectedAdvancePaymentId || remaining === null) {
                      return;
                    }
                    void applyAdvanceAmount({
                      paymentId: selectedAdvancePaymentId,
                      partyId: issuedBill.farmerId,
                      billId: issuedBill.id,
                      dueMinor: applyDue,
                    });
                  }}
                >
                  Apply advance
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={!canPay || !canCheque}
                  onClick={() => setSettlementMode("farmer_cheque")}
                >
                  Cheque handover
                </Button>
                {settlementDisabledReason ? (
                  <p className="text-[11px] leading-4 text-muted-foreground">
                    {settlementDisabledReason}
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-1.5 border-t border-border pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="h-8"
                  disabled={!canCorrect}
                  title={
                    canCorrect
                      ? "Open History (F8), select the linked buyer bill, then Correct for line-level farmer assignment."
                      : MISSING_CORRECT_CAPABILITY_MESSAGE
                  }
                  onClick={() =>
                    setError(
                      canCorrect
                        ? "Farmer-line correction uses the buyer sale path. Open History (F8), select the linked T bill, then Correct."
                        : MISSING_CORRECT_CAPABILITY_MESSAGE,
                    )
                  }
                >
                  Correction
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="h-8"
                  onClick={() => setReturnsOpen(true)}
                >
                  Return
                </Button>
              </div>

              <div className="border-t border-border pt-2">
                <Button type="button" variant="outline" className="w-full" onClick={onRequestClose}>
                  Back
                </Button>
              </div>
            </aside>

            <section
              className="space-y-2 rounded-lg border border-border bg-bg-surface p-2.5 text-xs shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
              aria-label="Farmer verification and printing"
            >
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Verification & print
              </h3>
              <label className="flex cursor-pointer items-start gap-2 text-xs leading-4 text-text-primary">
                <input
                  type="checkbox"
                  className="mt-0.5 shrink-0"
                  checked={verifiedWithFarmer}
                  onChange={(event) => setVerifiedWithFarmer(event.target.checked)}
                />
                <span>Vegetables and quantities verified with the farmer</span>
              </label>
              {canPrint && verifiedWithFarmer ? (
                <PrintActions documentKind="farmer_bill" documentId={issuedBill.id} />
              ) : (
                <p className="text-[11px] leading-4 text-muted-foreground">
                  {canPrint
                    ? "Confirm farmer verification before the first print."
                    : "Print capability is required to print this bill."}
                </p>
              )}
            </section>

            <ScrollPanel
              framed={false}
              className="rounded-lg border border-border bg-bg-surface p-2.5 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
            >
              <section className="space-y-2" aria-label="Vegetable summary">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    Vegetable summary
                  </h3>
                  <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                    {totalBags} {totalBags === 1 ? "bag" : "bags"}
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs">
                  {vegetableSummary.map((row) => (
                    <li
                      key={row.vegetableCode}
                      className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-bg-base/50 px-2 py-1"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="shrink-0 rounded-sm bg-state-neutral-bg px-1 py-0.5 font-mono text-[10px] font-semibold text-text-primary">
                          {row.vegetableCode}
                        </span>
                        <span className="truncate font-medium text-text-primary">
                          {row.vegetableDisplayName}
                        </span>
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {formatWeightHundredths(row.totalNetWeightHundredths)} ·{" "}
                        {row.totalPackageCount}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </ScrollPanel>
          </div>
        </div>
      </div>
    );
  }

  const totalVegBags = vegetableSummary.reduce((sum, row) => sum + row.totalPackageCount, 0);

  return (
    <div
      ref={billRootRef}
      tabIndex={-1}
      data-billing-bill-root="true"
      className={`${POPUP_VIEW} relative`}
      onKeyDown={onTableKeyDown}
      aria-label="Farmer bill preparation"
    >
      {error || info ? (
        <div className="pointer-events-none absolute bottom-14 left-2 right-[14.25rem] z-40 flex flex-col gap-1.5">
          {error ? (
            <div className="pointer-events-auto shadow-md">
              <BillNotice tone="error">{error}</BillNotice>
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
        open={editingSource !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditingSource(null);
          }
        }}
      >
        {editingSource && farmer ? (
          <DialogContent
            className="w-[46rem] max-w-[92vw]"
            onEscapeKeyDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setEditingSource(null);
            }}
          >
            <FarmerDraftLineEdit
              source={editingSource}
              farmerShortCode={farmer.shortCode}
              farmerDisplayName={farmer.displayName}
              canEditDraft={canEditDraft}
              canManageParties={canManageParties}
              focusTarget={editingFocus}
              hostAvailable={hostAvailable}
              onUnsavedChange={onUnsavedChange}
              onRequestClose={() => setEditingSource(null)}
              onSaved={() => {
                setEditingSource(null);
                setInfo("Draft line saved.");
                onDraftMutated();
                void loadSales(farmer.id);
              }}
            />
          </DialogContent>
        ) : null}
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
            <DialogTitle>Find farmer bills</DialogTitle>
            <DialogDescription>Filter issued farmer bills by date and farmer.</DialogDescription>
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
                  disabled={busy || loading || !(selectedDate || workingDate)}
                  onClick={() => stepSourceDate(-1)}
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
                  value={dateFilterMode === "all" ? "" : selectedDate}
                  disabled={busy || loading}
                  onChange={(event) => {
                    const nextDate = event.target.value;
                    if (nextDate) {
                      setDateFilterMode("date");
                      setSelectedDate(nextDate);
                    } else if (workingDate) {
                      resetSourceDateToToday();
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="h-6 w-6 p-0"
                  aria-label="Next day in finder"
                  disabled={busy || loading || !canStepNextDate}
                  onClick={() => stepSourceDate(1)}
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="h-8 w-[3.25rem] shrink-0 justify-center px-1.5"
                  disabled={
                    busy ||
                    loading ||
                    !workingDate ||
                    (dateFilterMode === "date" && !isFilteringOtherDate)
                  }
                  onClick={resetSourceDateToToday}
                >
                  Today
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className={cn(
                    "h-8 w-[2.5rem] shrink-0 justify-center px-1.5",
                    dateFilterMode === "all" &&
                      "border-state-info/50 bg-state-info-bg/40 font-semibold text-state-info",
                  )}
                  disabled={busy || loading}
                  onClick={showAllSourceDates}
                >
                  All
                </Button>
              </div>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="text"
                aria-label="Filter farmer bills by farmer or number"
                placeholder="Filter by farmer name or bill number…"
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

            <div className="h-72 overflow-y-auto rounded-md border border-border bg-bg-base/40">
              {dateIssuedBillsLoading ? (
                <div className="flex h-full items-center justify-center px-3 text-center text-xs text-muted-foreground">
                  Loading farmer bills…
                </div>
              ) : filteredFinderBills.length === 0 ? (
                <div className="flex h-full items-center justify-center px-3 text-center text-xs text-muted-foreground">
                  {billsFinderQuery.trim().length > 0
                    ? "No matching farmer bills."
                    : sourceDateFilter
                      ? `No farmer bills on ${sourceDateFilter}.`
                      : "No issued farmer bills."}
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {filteredFinderBills.map((bill) => (
                    <li key={bill.id}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs tabular-nums transition-colors hover:bg-bg-selected"
                        disabled={busy || loading}
                        onClick={() => void openIssuedBillById(bill.id)}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0 rounded-sm border border-border bg-bg-surface px-1.5 py-0.5 font-mono text-[11px] font-semibold text-text-primary">
                            {bill.billNumber}
                          </span>
                          <span className="truncate font-medium text-text-primary">
                            {bill.farmerDisplayName}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-[11px] text-muted-foreground">
                            {shortPaymentStatusLabel(bill.paymentStatus)}
                          </span>
                          <span className="font-semibold text-text-primary">
                            {formatDashboardMoney(bill.totalFarmerReceivesMinor)}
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

      <div className={`${POPUP_COLUMNS} grid-cols-[minmax(0,1fr)_13.5rem]`}>
        <div className={`${POPUP_COLUMN} gap-2`}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 rounded-lg border border-border border-t-2 [border-top-color:var(--brand-leaf)] bg-bg-surface px-3 py-1.5 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]">
            <section className="min-w-0" aria-label="Farmer selection">
              <div className="w-[18.5rem] max-w-full">
                {farmer ? (
                  <div className="min-w-0 space-y-1">
                    <Label>Farmer short code</Label>
                    <div className="flex h-8 min-w-0 items-center justify-between gap-2 rounded-sm border border-input bg-bg-surface pl-2 pr-1 text-sm">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="shrink-0 rounded-sm bg-bg-selected px-1.5 py-0.5 font-mono text-xs font-semibold text-text-primary">
                          {farmer.shortCode}
                        </span>
                        {farmer.displayName.trim().toLowerCase() !==
                        farmer.shortCode.trim().toLowerCase() ? (
                          <span className="truncate font-medium text-text-primary">
                            {farmer.displayName}
                          </span>
                        ) : null}
                        {isTemporaryParty(farmer) ? (
                          <span className="shrink-0 rounded-sm bg-state-warning-bg px-1 py-0.5 text-[10px] font-medium text-state-warning">
                            Temp
                          </span>
                        ) : null}
                        {!farmer.isActive ? (
                          <span className="shrink-0 rounded-sm bg-state-error-bg px-1 py-0.5 text-[10px] font-medium text-state-error">
                            Inactive
                          </span>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          className="inline-flex h-6 shrink-0 items-center rounded-sm px-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-state-neutral-bg hover:text-text-primary disabled:pointer-events-none disabled:opacity-40"
                          disabled={mutationsBlocked}
                          onClick={() => {
                            setFarmer(null);
                            setRows([]);
                            clearSelection();
                          }}
                        >
                          Change
                        </button>
                        <span className="h-3.5 w-px bg-border" aria-hidden="true" />
                        <button
                          type="button"
                          className="inline-flex h-6 items-center rounded-sm border border-border bg-state-neutral-bg px-2 text-[11px] font-semibold text-text-primary transition-colors hover:bg-bg-selected disabled:pointer-events-none disabled:opacity-40"
                          disabled={mutationsBlocked || busy}
                          onClick={() => shiftFarmer()}
                        >
                          Shift
                        </button>
                      </div>
                    </div>
                  </div>
                ) : canManageParties ? (
                  <PartyIdentitySelector
                    compact
                    kind="farmer"
                    client={identityClient()}
                    inputRef={farmerInputRef}
                    disabled={mutationsBlocked}
                    registrationMode="popup"
                    onCommit={commitFarmer}
                  />
                ) : (
                  <ReferenceCombobox
                    id={`${baseId}-farmer`}
                    label="Farmer"
                    value={null}
                    hideSelectedHint
                    disabled={mutationsBlocked}
                    onChange={(option: ReferenceOption | null) => {
                      if (!option || !window.polivoFarmers) {
                        return;
                      }
                      void window.polivoFarmers.get(option.id).then((result) => {
                        if (result.ok) {
                          commitFarmer(result.data);
                        } else {
                          setError(result.message);
                        }
                      });
                    }}
                    search={searchFarmers}
                  />
                )}
              </div>
            </section>

            <header
              className="flex shrink-0 items-center gap-1.5 border-l border-border pl-3"
              aria-label="Farmer bill details"
            >
              <span
                className="inline-flex h-8 w-[6.25rem] shrink-0 items-center justify-center truncate rounded-sm border border-border bg-state-neutral-bg px-2 font-mono text-xs font-semibold text-muted-foreground"
                title="Farmer Bill No: Not Issued — assigned on Confirm Issue"
              >
                Not Issued
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <Label htmlFor={`${baseId}-source-date`} className="sr-only">
                  Source date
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
                    disabled={mutationsBlocked || !(selectedDate || workingDate)}
                    onClick={() => stepSourceDate(-1)}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Input
                    id={`${baseId}-source-date`}
                    type="date"
                    aria-label="Source date"
                    className={cn(
                      "h-6 w-[7.75rem] border-0 bg-transparent px-1 text-xs tabular-nums shadow-none focus-visible:ring-0",
                      isFilteringOtherDate && "font-semibold text-state-info",
                    )}
                    value={dateFilterMode === "all" ? "" : selectedDate}
                    disabled={mutationsBlocked}
                    onChange={(event) => {
                      const nextDate = event.target.value;
                      if (nextDate) {
                        setDateFilterMode("date");
                        setSelectedDate(nextDate);
                        setVerifiedWithFarmer(false);
                        setDirty(true);
                      } else if (workingDate) {
                        resetSourceDateToToday();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="h-6 w-6 p-0"
                    aria-label="Next day"
                    disabled={mutationsBlocked || !canStepNextDate}
                    onClick={() => stepSourceDate(1)}
                  >
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="h-8 w-[3.25rem] shrink-0 justify-center px-1.5"
                  disabled={
                    mutationsBlocked ||
                    !workingDate ||
                    (dateFilterMode === "date" && !isFilteringOtherDate)
                  }
                  onClick={resetSourceDateToToday}
                >
                  Today
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className={cn(
                    "h-8 w-[2.5rem] shrink-0 justify-center px-1.5",
                    dateFilterMode === "all" &&
                      "border-state-info/50 bg-state-info-bg/40 font-semibold text-state-info",
                  )}
                  disabled={mutationsBlocked}
                  onClick={showAllSourceDates}
                >
                  All
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="h-8 w-[4.75rem] shrink-0 justify-center gap-1 px-1.5"
                  aria-label="Find farmer bills"
                  disabled={busy || loading}
                  onClick={() => {
                    setBillsFinderQuery(farmer?.displayName ?? "");
                    setBillsFinderOpen(true);
                  }}
                >
                  <FileText
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>Bills</span>
                  <span className="rounded-sm bg-state-neutral-bg px-1 font-mono text-[10px] font-semibold tabular-nums text-text-primary">
                    {dateIssuedBills.length}
                  </span>
                </Button>
              </div>
            </header>
          </div>

          <section
            aria-label="Eligible farmer source lines"
            className="flex min-h-40 flex-1 flex-col"
            tabIndex={0}
            role="grid"
          >
            <TableContainer fill>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10 text-[11px] font-semibold uppercase tracking-[0.05em]">
                      <SourceSelectAllCheckbox
                        rows={rows}
                        selectedIds={selectedIds}
                        disabled={mutationsBlocked}
                        onSelectAll={selectAllUnbilled}
                        onClear={clearSelection}
                      />
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Buyer
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Vegetable
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Net kg
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Price
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Net price
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Gross
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Bags
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Source bill
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Sale date
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Comm
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.05em]">
                      Net
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row, index) => {
                    const checked = selectedIds.has(row.saleLineId);
                    const focused = index === focusIndex;
                    const sourceBillLabel =
                      row.traderBillNumber ??
                      (row.draftReference
                        ? `${row.draftReference} (Draft)`
                        : row.sourceStatus === "draft"
                          ? "Draft"
                          : "—");
                    const isDraftSource = row.sourceStatus === "draft" && !row.traderBillNumber;
                    const highlight = () => {
                      if (mutationsBlocked) {
                        return;
                      }
                      setFocusIndex(index);
                    };
                    const openAt = (target: DraftLineFocusTarget) => {
                      if (mutationsBlocked) {
                        return;
                      }
                      setFocusIndex(index);
                      setEditingFocus(target);
                      setEditingSource(row);
                    };
                    const clickable = mutationsBlocked ? undefined : "cursor-pointer";
                    return (
                      <TableRow
                        key={row.saleLineId}
                        data-focused={focused ? "true" : undefined}
                        className={
                          focused
                            ? "bg-bg-selected shadow-[inset_3px_0_0_var(--accent-primary)]"
                            : undefined
                        }
                      >
                        <TableCell
                          onClick={(event) => {
                            event.stopPropagation();
                          }}
                          onDoubleClick={(event) => {
                            event.stopPropagation();
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={mutationsBlocked || row.inclusionStatus !== "unbilled"}
                            onChange={() => toggleRow(row.saleLineId)}
                            onClick={(event) => event.stopPropagation()}
                            onDoubleClick={(event) => event.stopPropagation()}
                            aria-label={`Select source ${row.saleLineId}`}
                          />
                        </TableCell>
                        <TableCell
                          className={cn("font-medium text-text-primary", clickable)}
                          onClick={highlight}
                          onDoubleClick={() => openAt(canManageParties ? "buyer" : "gross")}
                        >
                          {row.traderDisplayName}
                        </TableCell>
                        <TableCell
                          className={clickable}
                          onClick={highlight}
                          onDoubleClick={() => openAt("vegetable")}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <span className="rounded-sm bg-state-neutral-bg px-1.5 py-0.5 font-mono text-xs font-medium text-text-primary">
                              {row.vegetableCode}
                            </span>
                            <span className="font-medium text-text-primary">
                              {row.vegetableDisplayName}
                            </span>
                          </span>
                        </TableCell>
                        <TableCell
                          className={cn("text-right tabular-nums", clickable)}
                          onClick={highlight}
                          onDoubleClick={() => openAt("gross")}
                        >
                          {formatWeightHundredths(row.netWeightHundredths)}
                        </TableCell>
                        <TableCell
                          className={cn("text-right tabular-nums", clickable)}
                          onClick={highlight}
                          onDoubleClick={() => openAt("price")}
                        >
                          {formatDashboardMoney(row.unitPricePerKgMinor)}
                        </TableCell>
                        <TableCell
                          className={cn("text-right tabular-nums", clickable)}
                          onClick={highlight}
                          onDoubleClick={() => openAt("price")}
                        >
                          {formatNetPrice(row)}
                        </TableCell>
                        <TableCell
                          className={cn("text-right tabular-nums", clickable)}
                          onClick={highlight}
                          onDoubleClick={() => openAt("gross")}
                        >
                          {formatDashboardMoney(row.saleAmountMinor)}
                        </TableCell>
                        <TableCell
                          className={cn("text-right tabular-nums", clickable)}
                          onClick={highlight}
                          onDoubleClick={() => openAt("quantity")}
                        >
                          {row.packageCount}
                        </TableCell>
                        <TableCell
                          className={clickable}
                          onClick={highlight}
                          onDoubleClick={() => openAt("gross")}
                        >
                          <span
                            className={cn(
                              "inline-flex items-center rounded-sm px-1.5 py-0.5 font-mono text-xs font-medium",
                              isDraftSource
                                ? "bg-state-warning-bg text-state-warning"
                                : "bg-state-neutral-bg text-text-primary",
                            )}
                          >
                            {sourceBillLabel}
                          </span>
                        </TableCell>
                        <TableCell
                          className={cn("tabular-nums text-muted-foreground", clickable)}
                          onClick={highlight}
                          onDoubleClick={() => openAt("gross")}
                        >
                          {row.businessDate}
                        </TableCell>
                        <TableCell
                          className={cn("text-right tabular-nums", clickable)}
                          onClick={highlight}
                          onDoubleClick={() => openAt("gross")}
                        >
                          {formatDashboardMoney(row.commissionAmountMinor)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-semibold tabular-nums text-text-primary",
                            clickable,
                          )}
                          onClick={highlight}
                          onDoubleClick={() => openAt("gross")}
                        >
                          {formatDashboardMoney(row.farmerReceivesMinor)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              {rows.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                  {farmer
                    ? "No eligible unbilled source lines for this filter."
                    : "Select a farmer to load eligible source lines."}
                </p>
              ) : null}
            </TableContainer>
          </section>

          <section
            className="grid grid-cols-[minmax(0,1fr)_auto] items-stretch overflow-hidden rounded-lg border border-border bg-bg-surface text-sm shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
            aria-label="Farmer financial summary"
          >
            <div className="grid grid-cols-4 divide-x divide-border">
              <div className="flex flex-col justify-center px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Selected · Bags
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-text-primary">
                  {selectedSummary.lineCount} {selectedSummary.lineCount === 1 ? "line" : "lines"} ·{" "}
                  {selectedSummary.totalPackageCount}{" "}
                  {selectedSummary.totalPackageCount === 1 ? "bag" : "bags"}
                </p>
              </div>
              <div className="flex flex-col justify-center px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Total weight
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-text-primary">
                  {formatWeightHundredths(selectedSummary.totalNetWeightHundredths)}
                </p>
              </div>
              <div className="flex flex-col justify-center px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Gross value
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-text-primary">
                  {formatDashboardMoney(selectedSummary.totalSaleAmountMinor)}
                </p>
              </div>
              <div className="flex flex-col justify-center px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                  Commission (-)
                </p>
                <p
                  className={cn(
                    "mt-0.5 text-sm font-semibold tabular-nums",
                    selectedSummary.totalCommissionMinor > 0
                      ? "text-text-primary"
                      : "text-muted-foreground",
                  )}
                >
                  {formatDashboardMoney(selectedSummary.totalCommissionMinor)}
                </p>
              </div>
            </div>
            <div className="flex min-w-[13.5rem] flex-col justify-center border-l border-border bg-[color-mix(in_srgb,var(--brand-leaf)_8%,var(--bg-surface))] px-4 py-2 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Farmer entitlement
              </p>
              <p className="mt-0.5 text-2xl font-bold leading-tight tabular-nums text-text-primary">
                {formatDashboardMoney(selectedSummary.totalFarmerReceivesMinor)}
              </p>
            </div>
          </section>
        </div>

        <div className={`${POPUP_COLUMN} gap-2`}>
          <aside
            className="space-y-2 rounded-lg border border-border bg-bg-surface p-2.5 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
            aria-label="Farmer bill actions"
          >
            <AmountPaidControl
              id={`${baseId}-paid-today`}
              inputRef={amountPaidRef}
              value={amountPaidText}
              disabled={!canPay || busy || reviewing}
              dueMinor={selectedSummary.totalFarmerReceivesMinor}
              blockedMessage={canPay ? null : MISSING_PAY_CAPABILITY_MESSAGE}
              onChange={(value) => {
                setAmountPaidText(value);
                setError(null);
              }}
              onEnter={focusFarmerAmountPrimaryAction}
            />
            <div className="space-y-1.5">
              <Button
                ref={issueBillButtonRef}
                type="button"
                className="w-full"
                disabled={
                  mutationsBlocked ||
                  !canIssue ||
                  selectedIds.size === 0 ||
                  (canPay &&
                    !resolveAmountPaidToday(
                      amountPaidText,
                      selectedSummary.totalFarmerReceivesMinor,
                    ).ok)
                }
                onClick={() => void beginReview()}
              >
                {reviewing ? "Reviewing…" : "Issue Bill"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                disabled
                title="Issue the bill before printing"
              >
                Print
              </Button>
            </div>

            <div className="space-y-1.5 border-t border-border pt-2">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={mutationsBlocked || rows.length === 0}
                onClick={() => {
                  const row = rows[Math.min(focusIndex, Math.max(rows.length - 1, 0))];
                  if (row) {
                    setEditingFocus("gross");
                    setEditingSource(row);
                  }
                }}
              >
                Edit line
              </Button>
            </div>

            <div className="border-t border-border pt-2">
              <Button type="button" variant="outline" className="w-full" onClick={onRequestClose}>
                Back
              </Button>
            </div>
          </aside>

          <ScrollPanel
            framed={false}
            className="space-y-3 rounded-lg border border-border bg-bg-surface p-2.5 shadow-[0_1px_2px_rgb(16_47_70_/_0.05)]"
          >
            <section className="space-y-2" aria-label="Vegetable summary">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  Vegetable summary
                </h3>
                <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                  {totalVegBags} {totalVegBags === 1 ? "bag" : "bags"}
                </span>
              </div>
              {vegetableSummary.length === 0 ? (
                <p className="text-xs text-muted-foreground">No selected lines.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {vegetableSummary.map((row) => (
                    <li
                      key={row.vegetableCode}
                      className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-bg-base/50 px-2 py-1"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="shrink-0 rounded-sm bg-state-neutral-bg px-1 py-0.5 font-mono text-[10px] font-semibold text-text-primary">
                          {row.vegetableCode}
                        </span>
                        <span className="truncate font-medium text-text-primary">
                          {row.vegetableDisplayName}
                        </span>
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {formatWeightHundredths(row.totalNetWeightHundredths)} ·{" "}
                        {row.totalPackageCount}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {farmer ? (
              <section
                className="space-y-2 border-t border-border pt-2.5"
                aria-label="Farmer bill history"
              >
                <div className="flex items-center justify-between gap-1">
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    Issued history
                  </h3>
                  <div
                    className="inline-flex items-center rounded-sm border border-border bg-state-neutral-bg/70 p-0.5 text-[10px]"
                    role="group"
                    aria-label="Farmer bill history date scope"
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
                {farmerHistory.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {historyScope === "date" && sourceDateFilter
                      ? `No farmer bills on ${sourceDateFilter}.`
                      : "No prior farmer bills."}
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-xs">
                    {farmerHistory.map((bill) => (
                      <li key={bill.id}>
                        <button
                          type="button"
                          className="w-full rounded-md border border-border bg-bg-base/60 px-2 py-1.5 text-left tabular-nums transition-colors hover:border-accent-primary/40 hover:bg-bg-selected/70 disabled:pointer-events-none disabled:opacity-50"
                          disabled={busy || loading}
                          onClick={() => void openIssuedBillById(bill.id)}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono font-semibold text-text-primary">
                              {bill.billNumber}
                            </span>
                            <span className="font-semibold text-text-primary">
                              {formatDashboardMoney(bill.totalFarmerReceivesMinor)}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-1 text-[11px] text-muted-foreground">
                            <span>{bill.businessDate}</span>
                            <span>{shortPaymentStatusLabel(bill.paymentStatus)}</span>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : null}
          </ScrollPanel>
        </div>
      </div>
    </div>
  );
}

function AmountPaidControl({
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
  const resolved = resolveAmountPaidToday(disabled ? "" : value, dueMinor);
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>Amount paid today</Label>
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
