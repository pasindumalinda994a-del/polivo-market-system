import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type {
  EligibleObligationsResponse,
  FarmerBillPreviewResponse,
  FarmerBillRecordDto,
  FarmerSaleLineRowDto,
  IssueFarmerBillResponse,
  ListFarmerSalesResponse,
  PaymentRecordDto,
  UnappliedPaymentsResponse,
} from "@polivo/contracts";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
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
import { formatMoneyMinor, formatWeightHundredths, newClientId } from "../billing/billing-format";
import { classifyFinalizeFailure, shouldResolveFinalizeOutcome } from "../billing/finalize-failure";
import { ReferenceCombobox, type ReferenceOption } from "../billing/ReferenceCombobox";
import { PrintActions } from "../printing/PrintActions";
import { isTemporaryParty } from "./buyer-bill-draft";
import { BillToBillAllocation } from "./BillToBillAllocation";
import { findObligationForBill, type SettlementMode } from "./bill-to-bill-settlement";
import {
  buildFarmerBillConfirmSummary,
  buildVegetableSummary,
  checkFarmerBillIssuePreconditions,
  issuedBillRemainingPayableMinor,
  issuedBillSettledMinor,
  netPriceAfterCommissionPerKgMinor,
  selectUnbilledLineIds,
  selectedRowsFromIds,
  settlementLabelFromPaymentStatus,
  summarizeSelectedLines,
  toggleSelectedLineId,
  type FarmerBillConfirmSummary,
  type FarmerBillViewMode,
  TEMPORARY_FARMER_ISSUE_BLOCKED_MESSAGE,
} from "./farmer-bill-issue";
import { MISSING_CORRECT_CAPABILITY_MESSAGE } from "./history-documents";
import { PartyIdentitySelector } from "./PartyIdentitySelector";
import type { PopupContext } from "./popup-controller";
import { POPUP_COLUMN, POPUP_COLUMNS, POPUP_VIEW } from "./popup-layout";
import { ReturnsPopup } from "./ReturnsPopup";

export type FarmerBillPopupProps = {
  context: PopupContext;
  hostAvailable: boolean;
  signedIn: boolean;
  canRead: boolean;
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
};

type DateFilterMode = "working_date" | "all" | "custom";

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
  return net === null ? "—" : formatMoneyMinor(net);
}

export function FarmerBillPopup({
  context,
  hostAvailable,
  signedIn,
  canRead,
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
}: FarmerBillPopupProps) {
  const baseId = useId();
  const issuingRef = useRef(false);
  const issueKeyRef = useRef<string | null>(null);
  const focusRowRef = useRef(0);

  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(Boolean(context.billId || context.partyId));
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<FarmerBillViewMode>(
    context.billId ? "issued" : "preparation",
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
  const [reviewSourceOpen, setReviewSourceOpen] = useState(false);
  const [focusIndex, setFocusIndex] = useState(0);
  const [dirty, setDirty] = useState(false);

  const workingDate = context.workingDate;
  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>(
    workingDate ? "working_date" : "all",
  );
  const [customSourceDate, setCustomSourceDate] = useState(workingDate ?? "");

  const sourceDateFilter =
    dateFilterMode === "all"
      ? null
      : dateFilterMode === "working_date"
        ? workingDate
        : customSourceDate || null;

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

  const preparationAllowed =
    viewMode === "preparation" && hostAvailable && signedIn && canRead && !busy;
  const mutationsBlocked = !preparationAllowed || viewMode !== "preparation";

  async function refreshFarmerSettlementReads(bill: FarmerBillRecordDto) {
    if (window.polivoPayments) {
      const obligationsResult = await window.polivoPayments.listObligations({
        partyKind: "farmer",
        partyId: bill.farmerId,
        direction: "pay",
      });
      if (obligationsResult.ok) {
        const data = obligationsResult.data as EligibleObligationsResponse;
        const match = findObligationForBill(data.obligations, bill.id);
        // Farmer obligations are often sale-line scoped; sum remaining for this farmer bill.
        const byFarmerBill = data.obligations.filter(
          (item) => item.farmerBillId === bill.id || item.documentId === bill.id,
        );
        const remaining =
          byFarmerBill.length > 0
            ? byFarmerBill.reduce((sum, item) => sum + item.remainingMinor, 0)
            : (match?.remainingMinor ?? null);
        setObligationRemainingMinor(remaining);
      }
    }
    if (window.polivoAccounts?.listUnappliedPayments) {
      const advanceResult = await window.polivoAccounts.listUnappliedPayments({
        partyKind: "farmer",
        partyId: bill.farmerId,
      });
      if (advanceResult.ok) {
        const data = advanceResult.data as UnappliedPaymentsResponse;
        setAvailableAdvanceMinor(data.totalUnappliedMinor);
      }
    }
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

  useEffect(() => {
    onUnsavedChange(dirty && viewMode === "preparation" && selectedIds.size > 0);
  }, [dirty, onUnsavedChange, selectedIds.size, viewMode]);

  useEffect(() => {
    onRegisterSaveClose(null);
    return () => onRegisterSaveClose(null);
  }, [onRegisterSaveClose]);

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

      if (context.billId) {
        const result = await window.polivoFarmerBilling.getBill(context.billId);
        if (cancelled) {
          return;
        }
        if (!result.ok) {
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
  }, [canRead, context.billId, context.partyId, hostAvailable, signedIn, staffKey]);

  useEffect(() => {
    if (!farmer || !signedIn || !hostAvailable || !canRead || viewMode === "issued") {
      return;
    }
    void loadSales(farmer.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload on farmer/date/session
  }, [farmer?.id, sourceDateFilter, signedIn, hostAvailable, staffKey, canRead, viewMode]);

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
    if (isTemporaryParty(next)) {
      setInfo(TEMPORARY_FARMER_ISSUE_BLOCKED_MESSAGE);
    } else if (!next.isActive) {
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
    setError(null);
    const result = await window.polivoFarmerBilling.preview({
      farmerId: farmer.id,
      sourceLineIds: [...selectedIds],
      businessDate: workingDate ?? undefined,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      setPreview(null);
      setConfirmSummary(null);
      return;
    }
    const nextPreview = result.data as FarmerBillPreviewResponse;
    setPreview(nextPreview);
    setConfirmSummary(buildFarmerBillConfirmSummary(nextPreview));
    setViewMode("confirm");
    setInfo(null);
  }

  async function confirmIssue() {
    if (!farmer || !preview || !window.polivoFarmerBilling || !canIssue || issuingRef.current) {
      return;
    }
    const gate = checkFarmerBillIssuePreconditions({
      canIssue,
      hostAvailable,
      signedIn,
      farmer,
      selectedLineIds: preview.lines.map((line) => line.saleLineId),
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
      sourceLineIds: preview.lines.map((line) => line.saleLineId),
      expectedSelectionFingerprint: preview.selectionFingerprint,
      businessDate: preview.businessDate,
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
    setIssuedBill(issued.bill);
    setViewMode("issued");
    setInfo(`Issued farmer bill ${issued.billNumber}.`);
    setSelectedIds(new Set());
    setPreview(null);
    setConfirmSummary(null);
    setDirty(false);
    setVerifiedWithFarmer(false);
    onDraftMutated();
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
  }

  function onTableKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (viewMode !== "preparation" || rows.length === 0) {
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
    return <LoadingState label="Loading farmer bill…" />;
  }

  if (viewMode === "confirm" && confirmSummary && preview) {
    return (
      <div className="space-y-4">
        <header className="space-y-1">
          <h2 className="type-section">Review farmer bill</h2>
          <p className="text-sm text-muted-foreground">
            Confirm Issue allocates an official F number. No payment is posted.
          </p>
        </header>
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Issue blocked</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-x-4 gap-y-2 rounded-lg border border-border bg-state-neutral-bg/60 p-3 text-sm md:grid-cols-2">
          <div>
            Farmer: <strong>{confirmSummary.farmerShortCode}</strong> —{" "}
            {confirmSummary.farmerDisplayName}
          </div>
          <div>
            <span className="type-label">Issue date:</span>{" "}
            <span className="type-figure">{confirmSummary.businessDate}</span>
          </div>
          <div>
            <span className="type-label">Lines:</span>{" "}
            <span className="type-figure">{confirmSummary.lineCount}</span>
          </div>
          <div>
            <span className="type-label">Weight:</span>{" "}
            <span className="type-figure">
              {formatWeightHundredths(confirmSummary.totalNetWeightHundredths)}
            </span>
          </div>
          <div>
            <span className="type-label">Packages:</span>{" "}
            <span className="type-figure">{confirmSummary.totalPackageCount}</span>
          </div>
          <div>
            <span className="type-label">Gross:</span>{" "}
            <span className="type-figure">
              {formatMoneyMinor(confirmSummary.totalSaleAmountMinor)}
            </span>
          </div>
          <div>
            <span className="type-label">Commission:</span>{" "}
            <span className="type-figure">
              {formatMoneyMinor(confirmSummary.totalCommissionMinor)}
            </span>
          </div>
          <div>
            <span className="type-label">Farmer entitlement:</span>{" "}
            <span className="type-figure">
              {formatMoneyMinor(confirmSummary.totalFarmerReceivesMinor)}
            </span>
          </div>
          <div>
            <span className="type-label">Applied advances:</span>{" "}
            <span className="type-figure">
              {formatMoneyMinor(confirmSummary.appliedAdvancesMinor)}
            </span>
          </div>
          <div>
            <span className="type-label">Other settlements:</span>{" "}
            <span className="type-figure">
              {formatMoneyMinor(confirmSummary.otherSettlementsMinor)}
            </span>
          </div>
          <div>
            <span className="type-label">Remaining payable:</span>{" "}
            <span className="type-figure">
              {formatMoneyMinor(confirmSummary.remainingPayableMinor)}
            </span>
          </div>
          <div className="md:col-span-2">
            Original buyer bills:{" "}
            {confirmSummary.traderBillNumbers.length > 0
              ? confirmSummary.traderBillNumbers.join(", ")
              : "—"}
          </div>
          <div className="md:col-span-2 text-muted-foreground">
            Farmer Bill No: Not Issued — Locked until Confirm Issue
          </div>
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
        : farmer && isTemporaryParty(farmer)
          ? TEMPORARY_FARMER_ISSUE_BLOCKED_MESSAGE
          : null;
    return (
      <div className={POPUP_VIEW}>
        <header className="grid grid-cols-4 gap-x-4 gap-y-1 rounded-lg border border-border bg-state-neutral-bg/60 px-3 py-2 text-sm">
          <div>
            Farmer: <strong>{issuedBill.farmerShortCode}</strong> — {issuedBill.farmerDisplayName}
          </div>
          <div>
            Farmer Bill No: <strong>{issuedBill.billNumber}</strong>
          </div>
          <div>
            <span className="type-label">Issue date:</span>{" "}
            <span className="type-figure">{issuedBill.businessDate}</span>
          </div>
          <div>
            Covered: {issuedBill.coveredBusinessDateFrom} → {issuedBill.coveredBusinessDateTo}
          </div>
          <div>Settlement: {settlementLabelFromPaymentStatus(issuedBill.paymentStatus)}</div>
          <div>
            <span className="type-label">Gross:</span>{" "}
            <span className="type-figure">{formatMoneyMinor(issuedBill.totalSaleAmountMinor)}</span>
          </div>
          <div>
            <span className="type-label">Commission:</span>{" "}
            <span className="type-figure">{formatMoneyMinor(issuedBill.totalCommissionMinor)}</span>
          </div>
          <div>
            <span className="type-label">Entitlement:</span>{" "}
            <span className="type-figure">
              {formatMoneyMinor(issuedBill.totalFarmerReceivesMinor)}
            </span>
          </div>
          <div>
            <span className="type-label">Available advance:</span>{" "}
            <span className="type-figure">{formatMoneyMinor(availableAdvanceMinor)}</span>
          </div>
          <div>
            <span className="type-label">Settled:</span>{" "}
            <span className="type-figure">
              {settled === null ? "—" : formatMoneyMinor(settled)}
            </span>
          </div>
          <div>
            <span className="type-label">Remaining payable:</span>{" "}
            <span className="type-figure">
              {remaining === null ? "—" : formatMoneyMinor(remaining)}
            </span>
          </div>
        </header>

        {info ? (
          <Alert>
            <AlertTitle>Status</AlertTitle>
            <AlertDescription>{info}</AlertDescription>
          </Alert>
        ) : null}
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <div className={`${POPUP_COLUMNS} grid-cols-[minmax(0,1fr)_18rem]`}>
          <div className={POPUP_COLUMN}>
            <TableContainer fill>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Buyer bill</TableHead>
                    <TableHead>Veg</TableHead>
                    <TableHead className="text-right">kg</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Net price</TableHead>
                    <TableHead className="text-right">Gross</TableHead>
                    <TableHead className="text-right">Bags</TableHead>
                    <TableHead>Sale date</TableHead>
                    <TableHead className="text-right">Commission</TableHead>
                    <TableHead className="text-right">Net</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {issuedBill.lines.map((line) => (
                    <TableRow key={line.saleLineId}>
                      <TableCell>{line.traderBillNumber ?? "—"}</TableCell>
                      <TableCell>
                        {line.vegetableCode} — {line.vegetableDisplayName}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatWeightHundredths(line.netWeightHundredths)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoneyMinor(line.unitPricePerKgMinor)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNetPrice(line)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoneyMinor(line.saleAmountMinor)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{line.packageCount}</TableCell>
                      <TableCell>{line.businessDate}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoneyMinor(line.commissionAmountMinor)}
                      </TableCell>
                      <TableCell className="type-figure text-right">
                        {formatMoneyMinor(line.farmerReceivesMinor)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            {settlementDisabledReason ? (
              <p className="text-sm text-muted-foreground">{settlementDisabledReason}</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={onRequestClose}>
                Back
              </Button>
              <Button
                type="button"
                disabled={settlementDisabledReason !== null}
                onClick={() => setSettlementMode("farmer_payout")}
              >
                Pay farmer
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!canPay || Boolean(farmer && isTemporaryParty(farmer))}
                onClick={() => setSettlementMode("farmer_advance")}
              >
                Record advance
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={
                  !canPay ||
                  availableAdvanceMinor <= 0 ||
                  issuedBill.paymentStatus === "fully_paid" ||
                  Boolean(farmer && isTemporaryParty(farmer))
                }
                onClick={() => setSettlementMode("farmer_advance_apply")}
              >
                Apply advance
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={
                  !canPay ||
                  !canCheque ||
                  issuedBill.paymentStatus === "fully_paid" ||
                  Boolean(farmer && isTemporaryParty(farmer))
                }
                onClick={() => setSettlementMode("farmer_cheque")}
              >
                Cheque handover
              </Button>
              <Button
                type="button"
                variant="outline"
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
              <Button type="button" variant="outline" onClick={() => setReturnsOpen(true)}>
                Return
              </Button>
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={verifiedWithFarmer}
                  onChange={(event) => setVerifiedWithFarmer(event.target.checked)}
                />
                Vegetables and quantities verified with the farmer
              </label>
              {canPrint && verifiedWithFarmer ? (
                <PrintActions documentKind="farmer_bill" documentId={issuedBill.id} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  {canPrint
                    ? "Confirm farmer verification before the first print."
                    : "Print capability is required to print this bill."}
                </p>
              )}
            </div>
          </div>
          <ScrollPanel framed={false} className="space-y-3">
            <section
              className="space-y-1.5 rounded-lg border border-border p-3 text-sm"
              aria-label="Vegetable summary"
            >
              <h3 className="type-card-title">Vegetable summary</h3>
              {vegetableSummary.map((row) => (
                <p key={row.vegetableCode}>
                  {row.vegetableDisplayName}: {formatWeightHundredths(row.totalNetWeightHundredths)}{" "}
                  · Bags {row.totalPackageCount}
                </p>
              ))}
            </section>
            <section
              className="space-y-1.5 rounded-lg border border-border p-3 text-sm"
              aria-label="Farmer financial summary"
            >
              <h3 className="type-card-title">Farmer financial summary</h3>
              <p>
                <span className="type-label">Gross vegetable value:</span>{" "}
                <span className="type-figure">
                  {formatMoneyMinor(issuedBill.totalSaleAmountMinor)}
                </span>
              </p>
              <p>
                <span className="type-label">Commission:</span>{" "}
                <span className="type-figure">
                  {formatMoneyMinor(issuedBill.totalCommissionMinor)}
                </span>
              </p>
              <p>
                <span className="type-label">Farmer entitlement:</span>{" "}
                <span className="type-figure">
                  {formatMoneyMinor(issuedBill.totalFarmerReceivesMinor)}
                </span>
              </p>
              <p>
                <span className="type-label">Available advance:</span>{" "}
                <span className="type-figure">{formatMoneyMinor(availableAdvanceMinor)}</span>
              </p>
              <p>
                <span className="type-label">Other settlements:</span>{" "}
                <span className="type-figure">
                  {settled === null ? "—" : formatMoneyMinor(settled)}
                </span>
              </p>
              <p className="border-t border-border pt-1.5">
                <span className="type-label">Remaining payable:</span>{" "}
                <span className="type-total">
                  {remaining === null ? "—" : formatMoneyMinor(remaining)}
                </span>
              </p>
            </section>
          </ScrollPanel>
        </div>
      </div>
    );
  }

  return (
    <div className={POPUP_VIEW} onKeyDown={onTableKeyDown}>
      <header className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor={`${baseId}-farmer`}>Farmer</Label>
          {farmer ? (
            <div className="rounded-md border border-accent-primary/30 bg-bg-selected px-3 py-2 text-sm">
              <strong>{farmer.shortCode}</strong> — {farmer.displayName}
              {isTemporaryParty(farmer) ? " (Temporary)" : null}
              {!farmer.isActive ? " (Inactive)" : null}
              <Button
                type="button"
                variant="ghost"
                className="ml-2"
                disabled={mutationsBlocked}
                onClick={() => {
                  setFarmer(null);
                  setRows([]);
                  clearSelection();
                }}
              >
                Change
              </Button>
            </div>
          ) : canManageParties ? (
            <PartyIdentitySelector
              kind="farmer"
              client={identityClient()}
              disabled={mutationsBlocked}
              onCommit={commitFarmer}
            />
          ) : (
            <ReferenceCombobox
              id={`${baseId}-farmer`}
              label="Farmer"
              value={null}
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
        <div className="space-y-2">
          <Label htmlFor={`${baseId}-source-date`}>Source date</Label>
          <select
            id={`${baseId}-source-date`}
            className="h-8 w-full rounded-sm border border-input bg-bg-surface px-2 text-sm"
            disabled={mutationsBlocked || !farmer}
            value={dateFilterMode}
            onChange={(event) => {
              setDateFilterMode(event.target.value as DateFilterMode);
              setVerifiedWithFarmer(false);
              setDirty(true);
            }}
          >
            <option value="working_date">
              Working date{workingDate ? ` (${workingDate})` : ""}
            </option>
            <option value="all">All dates</option>
            <option value="custom">Custom date</option>
          </select>
          {dateFilterMode === "custom" ? (
            <Input
              type="date"
              value={customSourceDate}
              disabled={mutationsBlocked}
              onChange={(event) => {
                setCustomSourceDate(event.target.value);
                setVerifiedWithFarmer(false);
                setDirty(true);
              }}
            />
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-x-3 text-sm">
          <p className="type-label">Farmer Bill No</p>
          <p className="type-label">Total weight</p>
          <p className="type-value">Not Issued — Locked</p>
          <p className="type-figure">
            {formatWeightHundredths(selectedSummary.totalNetWeightHundredths)}
          </p>
        </div>
      </header>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Farmer bill error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {info ? (
        <Alert>
          <AlertTitle>Status</AlertTitle>
          <AlertDescription>{info}</AlertDescription>
        </Alert>
      ) : null}

      <div className={`${POPUP_COLUMNS} grid-cols-[minmax(0,1fr)_18rem]`}>
        <div className={POPUP_COLUMN}>
          <div
            className="flex min-h-0 flex-1 flex-col overflow-auto rounded-lg border border-border bg-bg-surface"
            tabIndex={0}
            role="grid"
            aria-label="Eligible farmer source lines"
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Select</TableHead>
                  <TableHead>Buyer</TableHead>
                  <TableHead>Veg</TableHead>
                  <TableHead className="text-right">kg</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Net price</TableHead>
                  <TableHead className="text-right">Gross</TableHead>
                  <TableHead className="text-right">Bags</TableHead>
                  <TableHead>Original buyer bill</TableHead>
                  <TableHead>Sale date</TableHead>
                  <TableHead className="text-right">Commission</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11} className="text-sm text-muted-foreground">
                      {farmer
                        ? "No eligible unbilled source lines for this filter."
                        : "Select a farmer to load eligible source lines."}
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((row, index) => {
                    const checked = selectedIds.has(row.saleLineId);
                    const focused = index === focusIndex;
                    const sourceBillLabel =
                      row.traderBillNumber ??
                      (row.draftReference
                        ? `${row.draftReference} (Draft)`
                        : row.sourceStatus === "draft"
                          ? "Draft"
                          : "—");
                    return (
                      <TableRow
                        key={row.saleLineId}
                        data-focused={focused ? "true" : undefined}
                        className={focused ? "bg-bg-selected" : undefined}
                        onClick={() => setFocusIndex(index)}
                      >
                        <TableCell>
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={mutationsBlocked || row.inclusionStatus !== "unbilled"}
                            onChange={() => toggleRow(row.saleLineId)}
                            aria-label={`Select source ${row.saleLineId}`}
                          />
                        </TableCell>
                        <TableCell>{row.traderDisplayName}</TableCell>
                        <TableCell>
                          {row.vegetableCode} — {row.vegetableDisplayName}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatWeightHundredths(row.netWeightHundredths)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoneyMinor(row.unitPricePerKgMinor)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatNetPrice(row)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoneyMinor(row.saleAmountMinor)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.packageCount}
                        </TableCell>
                        <TableCell>{sourceBillLabel}</TableCell>
                        <TableCell>{row.businessDate}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoneyMinor(row.commissionAmountMinor)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={mutationsBlocked || rows.length === 0}
              onClick={selectAllUnbilled}
            >
              Select all unbilled
            </Button>
            <span className="self-center text-sm text-muted-foreground">
              Selected {selectedSummary.lineCount} ·{" "}
              {formatWeightHundredths(selectedSummary.totalNetWeightHundredths)} · Entitlement{" "}
              {formatMoneyMinor(selectedSummary.totalFarmerReceivesMinor)}
            </span>
          </div>

          {reviewSourceOpen ? (
            <Alert>
              <AlertTitle>Selected source references</AlertTitle>
              <AlertDescription>
                {selectedRows.length === 0
                  ? "No lines selected."
                  : selectedRows
                      .map((row) => {
                        const billLabel =
                          row.traderBillNumber ??
                          (row.draftReference
                            ? `${row.draftReference} (Draft)`
                            : row.sourceStatus === "draft"
                              ? "Draft"
                              : "—");
                        return `${billLabel} · ${row.vegetableCode} · ${row.businessDate} · ${formatMoneyMinor(row.farmerReceivesMinor)}`;
                      })
                      .join(" | ")}
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={onRequestClose}>
              Back
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={mutationsBlocked || selectedIds.size === 0}
              onClick={clearSelection}
            >
              Remove Selection
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={selectedIds.size === 0}
              onClick={() => setReviewSourceOpen((open) => !open)}
            >
              Review Source
            </Button>
            <Button
              type="button"
              disabled={mutationsBlocked || !canIssue || selectedIds.size === 0}
              onClick={() => void beginReview()}
            >
              Issue Bill
            </Button>
            <Button type="button" variant="outline" disabled title="Issue the bill before printing">
              Print
            </Button>
          </div>
        </div>
        <ScrollPanel framed={false}>
          <div className="space-y-3">
            <section
              className="space-y-1.5 rounded-lg border border-border p-3 text-sm"
              aria-label="Vegetable summary"
            >
              <h3 className="type-card-title">Vegetable summary</h3>
              {vegetableSummary.length === 0 ? (
                <p className="text-muted-foreground">No selected lines.</p>
              ) : (
                vegetableSummary.map((row) => (
                  <p key={row.vegetableCode}>
                    {row.vegetableDisplayName}:{" "}
                    {formatWeightHundredths(row.totalNetWeightHundredths)} · Bags{" "}
                    {row.totalPackageCount}
                  </p>
                ))
              )}
              <p>
                Total bags: {vegetableSummary.reduce((sum, row) => sum + row.totalPackageCount, 0)}
              </p>
            </section>
            <section
              className="space-y-1.5 rounded-lg border border-border p-3 text-sm"
              aria-label="Farmer financial summary"
            >
              <h3 className="type-card-title">Farmer financial summary</h3>
              <p>
                <span className="type-label">Gross vegetable value:</span>{" "}
                <span className="type-figure">
                  {formatMoneyMinor(selectedSummary.totalSaleAmountMinor)}
                </span>
              </p>
              <p>
                <span className="type-label">Commission:</span>{" "}
                <span className="type-figure">
                  {formatMoneyMinor(selectedSummary.totalCommissionMinor)}
                </span>
              </p>
              <p>
                <span className="type-label">Farmer entitlement:</span>{" "}
                <span className="type-figure">
                  {formatMoneyMinor(selectedSummary.totalFarmerReceivesMinor)}
                </span>
              </p>
              <p>
                <span className="type-label">Applied advances:</span>{" "}
                <span className="type-figure">{formatMoneyMinor(0)}</span>
              </p>
              <p>
                <span className="type-label">Other settlements:</span>{" "}
                <span className="type-figure">{formatMoneyMinor(0)}</span>
              </p>
              <p className="border-t border-border pt-1.5">
                <span className="type-label">Remaining payable:</span>{" "}
                <span className="type-total">
                  {formatMoneyMinor(selectedSummary.totalFarmerReceivesMinor)}
                </span>
              </p>
            </section>
          </div>

          <div className="space-y-2 rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground">
            <p>Today&apos;s Payment: Deferred until Phase 43H</p>
            <p>Payment Method: Deferred until Phase 43H</p>
            <p>Post-Payment Balance: Deferred until Phase 43H</p>
          </div>
        </ScrollPanel>
      </div>
    </div>
  );
}
