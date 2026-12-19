import { useEffect, useId, useRef, useState } from "react";
import type {
  AllocateExistingPaymentPreviewResponse,
  EligibleObligationItemDto,
  EligibleObligationsResponse,
  PaymentPreviewResponse,
  PaymentRecordDto,
  UnappliedPaymentItemDto,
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
} from "@polivo/ui";

import type { PaymentCommitRecovery } from "../../../preload/index";
import { newClientId, todayCalendarDateUtc } from "../billing/billing-format";
import { ObligationAllocationTable } from "../payments/ObligationAllocationTable";
import {
  commitWithRecovery,
  loadPayment,
  paymentFromCommitData,
  type CommitOutcome,
} from "../payments/payment-commit";
import {
  allocationsFromPreview,
  formatMinorForInput,
  formatRs,
  isCalendarDate,
  obligationKey,
  type AllocationEntry,
} from "../payments/payment-format";
import { PrintActions } from "../printing/PrintActions";
import {
  buildAllocationPlan,
  buildCurrentBillOnlyAmounts,
  checkSettlementPreconditions,
  isApplyExistingFundsMode,
  isCashMovementMode,
  parseEnteredAmountMinor,
  resolvePostedAmountMinor,
  settlementConfirmHeadline,
  settlementDirectionLabel,
  totalAvailableUnappliedMinor,
  type ExcessMoneyTreatment,
  type SettlementMode,
  type SettlementViewStage,
} from "./bill-to-bill-settlement";
import { POPUP_COLUMN, POPUP_COLUMNS, POPUP_VIEW } from "./popup-layout";

export type BillToBillAllocationProps = {
  mode: SettlementMode;
  partyKind: "trader" | "farmer";
  partyId: string;
  partyShortCode: string;
  partyDisplayName: string;
  isTemporaryParty: boolean;
  /** Prefer preselecting this bill when opening settlement. */
  focusBillId: string | null;
  paymentStatus: string | null;
  hostAvailable: boolean;
  signedIn: boolean;
  canReceive: boolean;
  canPay: boolean;
  canCheque: boolean;
  canPrint: boolean;
  staffKey: string | null;
  onSettled: (payment: PaymentRecordDto) => void;
  onRequestClose: () => void;
  onUnsavedChange: (unsaved: boolean) => void;
};

type Method = "cash" | "bank_transfer" | "cheque";

function parseApi<T>(result: {
  ok: boolean;
  data?: unknown;
  message?: string;
}): { ok: true; data: T } | { ok: false; message: string } {
  if (!result.ok) {
    return { ok: false, message: result.message ?? "Request failed." };
  }
  return { ok: true, data: result.data as T };
}

export function BillToBillAllocation({
  mode,
  partyKind,
  partyId,
  partyShortCode,
  partyDisplayName,
  isTemporaryParty,
  focusBillId,
  paymentStatus,
  hostAvailable,
  signedIn,
  canReceive,
  canPay,
  canCheque,
  canPrint,
  staffKey,
  onSettled,
  onRequestClose,
  onUnsavedChange,
}: BillToBillAllocationProps) {
  const baseId = useId();
  const postingRef = useRef(false);
  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const onUnsavedChangeRef = useRef(onUnsavedChange);
  onUnsavedChangeRef.current = onUnsavedChange;

  const [stage, setStage] = useState<SettlementViewStage>("entry");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [obligations, setObligations] = useState<EligibleObligationItemDto[]>([]);
  const [accountBalanceMinor, setAccountBalanceMinor] = useState(0);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [amountText, setAmountText] = useState("");
  const [method, setMethod] = useState<Method>(mode === "farmer_cheque" ? "cheque" : "cash");
  const [excessTreatment, setExcessTreatment] = useState<ExcessMoneyTreatment>("return_now");
  const [businessDate, setBusinessDate] = useState(todayCalendarDateUtc());
  const [bankReference, setBankReference] = useState("");
  const [bankDate, setBankDate] = useState(todayCalendarDateUtc());
  const [bankAccountLabel, setBankAccountLabel] = useState("");
  const [chequeNumber, setChequeNumber] = useState("");
  const [issuingBankLabel, setIssuingBankLabel] = useState("");
  const [chequeDate, setChequeDate] = useState(todayCalendarDateUtc());
  const [handoverDate, setHandoverDate] = useState(todayCalendarDateUtc());
  const [handoverConfirmed, setHandoverConfirmed] = useState(false);

  const [unapplied, setUnapplied] = useState<UnappliedPaymentItemDto[]>([]);
  const [selectedCreditPaymentId, setSelectedCreditPaymentId] = useState<string | null>(null);

  const [preview, setPreview] = useState<PaymentPreviewResponse | null>(null);
  const [allocatePreview, setAllocatePreview] =
    useState<AllocateExistingPaymentPreviewResponse | null>(null);
  const [resultPayment, setResultPayment] = useState<PaymentRecordDto | null>(null);

  const direction = partyKind === "trader" ? "receive" : "pay";
  const applyMode = isApplyExistingFundsMode(mode);
  const entryUnsaved =
    stage === "entry" && (amountText.trim() !== "" || Object.keys(amounts).length > 0);

  useEffect(() => {
    onUnsavedChangeRef.current(entryUnsaved);
  }, [entryUnsaved]);

  // Clear only on unmount. A cleanup tied to callback identity flips the tab
  // unsaved flag on every keystroke and white-screens the desktop.
  useEffect(() => {
    return () => onUnsavedChangeRef.current(false);
  }, []);

  useEffect(() => {
    void loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per open context
  }, [partyId, mode, staffKey]);

  useEffect(() => {
    if (stage === "entry") {
      amountInputRef.current?.focus();
    }
  }, [stage]);

  async function loadInitial() {
    setBusy(true);
    setError(null);
    const gate = checkSettlementPreconditions({
      hostAvailable,
      signedIn,
      partyKind,
      partyId,
      isTemporaryParty,
      canReceive,
      canPay,
      canCheque,
      mode,
      paymentStatus,
      busy: false,
    });
    if (!gate.ok) {
      setError(gate.message);
      setBusy(false);
      return;
    }
    if (!window.polivoPayments) {
      setError("Payments bridge is unavailable.");
      setBusy(false);
      return;
    }
    const obligationsResult = await window.polivoPayments.listObligations({
      partyKind,
      partyId,
      direction,
    });
    const parsed = parseApi<EligibleObligationsResponse>(obligationsResult);
    if (!parsed.ok) {
      setError(parsed.message);
      setBusy(false);
      return;
    }
    setObligations(parsed.data.obligations);
    setAccountBalanceMinor(parsed.data.accountBalanceMinor);

    if (applyMode || mode === "buyer_receipt" || mode === "farmer_payout") {
      if (window.polivoAccounts?.listUnappliedPayments) {
        const creditResult = await window.polivoAccounts.listUnappliedPayments({
          partyKind,
          partyId,
          includePaymentMetadata: true,
        });
        const creditParsed = parseApi<UnappliedPaymentsResponse>(creditResult);
        if (creditParsed.ok) {
          setUnapplied(creditParsed.data.items.filter((item) => item.unappliedAmountMinor > 0));
          if (applyMode && creditParsed.data.items[0]) {
            setSelectedCreditPaymentId(creditParsed.data.items[0].paymentId);
          }
        }
      }
    }

    // Current-bill-only default: preselect focus bill with empty amount until staff types.
    if (focusBillId && !applyMode && mode !== "farmer_advance") {
      setAmounts(buildCurrentBillOnlyAmounts(parsed.data.obligations, focusBillId, null));
    }
    setBusy(false);
  }

  function allocationEntries(): AllocationEntry[] {
    return buildAllocationPlan(obligations, amounts).entries;
  }

  function toggleObligation(item: EligibleObligationItemDto) {
    const key = obligationKey(item.obligationKind, item.targetId);
    setAmounts((prev) => {
      if (prev[key] !== undefined) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: formatMinorForInput(item.remainingMinor) };
    });
  }

  function onAmountChange(item: EligibleObligationItemDto, text: string) {
    const key = obligationKey(item.obligationKind, item.targetId);
    setAmounts((prev) => ({ ...prev, [key]: text }));
  }

  function validateEntry(): string | null {
    const gate = checkSettlementPreconditions({
      hostAvailable,
      signedIn,
      partyKind,
      partyId,
      isTemporaryParty,
      canReceive,
      canPay,
      canCheque,
      mode,
      paymentStatus,
      busy,
    });
    if (!gate.ok) {
      return gate.message;
    }
    if (!isCalendarDate(businessDate)) {
      return "Enter a valid business date.";
    }
    if (method === "bank_transfer") {
      if (bankReference.trim() === "" || !isCalendarDate(bankDate)) {
        return "Bank transfer reference and date are required.";
      }
    }
    if (mode === "farmer_cheque" || method === "cheque") {
      if (
        chequeNumber.trim() === "" ||
        issuingBankLabel.trim() === "" ||
        !isCalendarDate(chequeDate) ||
        !isCalendarDate(handoverDate)
      ) {
        return "Cheque number, bank, cheque date, and handover date are required.";
      }
      if (!handoverConfirmed) {
        return "Confirm physical handover before posting a cheque payout.";
      }
    }
    const plan = buildAllocationPlan(obligations, amounts);
    if (plan.hasErrors) {
      return "Fix allocation amounts before continuing.";
    }
    if (applyMode) {
      if (!selectedCreditPaymentId) {
        return "Select an available credit or advance payment.";
      }
      if (plan.allocatedTotalMinor <= 0) {
        return "Select at least one bill allocation.";
      }
      return null;
    }
    if (mode === "farmer_advance") {
      const entered = parseEnteredAmountMinor(amountText);
      if (entered === null) {
        return "Enter an advance amount greater than zero.";
      }
      if (plan.allocatedTotalMinor > 0) {
        return "Unallocated advance must not select bill allocations.";
      }
      return null;
    }
    const entered = parseEnteredAmountMinor(amountText);
    if (entered === null) {
      return "Enter a payment amount greater than zero.";
    }
    const resolved = resolvePostedAmountMinor({
      mode,
      enteredAmountMinor: entered,
      allocatedTotalMinor: plan.allocatedTotalMinor,
      excessTreatment,
    });
    return resolved.error;
  }

  async function runPreview() {
    setError(null);
    setInfo(null);
    const validationError = validateEntry();
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!window.polivoPayments) {
      setError("Payments bridge is unavailable.");
      return;
    }
    const plan = buildAllocationPlan(obligations, amounts);
    setBusy(true);

    if (applyMode && selectedCreditPaymentId) {
      const result = await window.polivoPayments.previewAllocate({
        paymentId: selectedCreditPaymentId,
        allocations: plan.inputs,
      });
      setBusy(false);
      const parsed = parseApi<AllocateExistingPaymentPreviewResponse>(result);
      if (!parsed.ok) {
        setError(parsed.message);
        return;
      }
      if (parsed.data.blockingErrors.length > 0) {
        setError(parsed.data.blockingErrors.join(" "));
        return;
      }
      setAllocatePreview(parsed.data);
      setPreview(null);
      setStage("confirm");
      return;
    }

    const entered = parseEnteredAmountMinor(amountText);
    if (entered === null) {
      setBusy(false);
      setError("Enter a payment amount greater than zero.");
      return;
    }
    const resolved = resolvePostedAmountMinor({
      mode,
      enteredAmountMinor: entered,
      allocatedTotalMinor: plan.allocatedTotalMinor,
      excessTreatment,
    });
    if (resolved.error) {
      setBusy(false);
      setError(resolved.error);
      return;
    }
    const effectiveMethod: Method = mode === "farmer_cheque" ? "cheque" : method;
    const request: Record<string, unknown> = {
      partyKind,
      partyId,
      direction,
      method: effectiveMethod,
      amountMinor: resolved.amountMinor,
      businessDate,
      allocations: mode === "farmer_advance" ? [] : plan.inputs,
      ...(effectiveMethod === "bank_transfer"
        ? {
            bankTransferReference: bankReference.trim(),
            bankTransferDate: bankDate,
            ...(bankAccountLabel.trim() !== ""
              ? { bankAccountLabel: bankAccountLabel.trim() }
              : {}),
          }
        : {}),
      ...(effectiveMethod === "cheque"
        ? {
            chequeNumber: chequeNumber.trim(),
            issuingBankLabel: issuingBankLabel.trim(),
            chequeDate,
            physicalHandoverDate: handoverDate,
          }
        : {}),
    };
    const result = await window.polivoPayments.preview(request);
    setBusy(false);
    const parsed = parseApi<PaymentPreviewResponse>(result);
    if (!parsed.ok) {
      setError(parsed.message);
      return;
    }
    if (parsed.data.blockingErrors.length > 0) {
      setError(parsed.data.blockingErrors.join(" "));
      return;
    }
    setPreview(parsed.data);
    setAllocatePreview(null);
    setStage("confirm");
  }

  async function settleOutcome(
    kind: PaymentCommitRecovery["kind"],
    outcome: CommitOutcome,
  ): Promise<PaymentRecordDto | null> {
    if (outcome.status === "ok") {
      return paymentFromCommitData(kind, outcome.data);
    }
    if (outcome.status === "recovered") {
      const loaded = await loadPayment(outcome.operation.paymentId);
      if (typeof loaded === "string") {
        setError(`Recorded but could not reload: ${loaded}`);
        return null;
      }
      return loaded;
    }
    setError(outcome.message);
    if (outcome.status === "unknown") {
      setStage("outcome_unknown");
    }
    return null;
  }

  async function confirmPost(andPrint: boolean) {
    if (postingRef.current) {
      return;
    }
    postingRef.current = true;
    setBusy(true);
    setError(null);
    setStage("pending");

    if (applyMode && allocatePreview && selectedCreditPaymentId) {
      const payload = {
        paymentId: selectedCreditPaymentId,
        allocations: allocationsFromPreview(allocatePreview.allocations),
        previewFingerprint: allocatePreview.previewFingerprint,
      };
      const outcome = await commitWithRecovery({
        kind: "allocate",
        idempotencyKey: newClientId("alloc"),
        startedAt: new Date().toISOString(),
        partyKind,
        partyId,
        direction,
        paymentId: selectedCreditPaymentId,
        previewFingerprint: allocatePreview.previewFingerprint,
        payload,
      });
      const payment = await settleOutcome("allocate", outcome);
      postingRef.current = false;
      setBusy(false);
      if (payment) {
        setResultPayment(payment);
        setStage("result");
        setInfo(
          `Applied ${formatRs(payment.allocatedTotalMinor)} without new cash movement (${payment.referenceNumber}).`,
        );
        onSettled(payment);
        return;
      }
      if (outcome.status === "failed") {
        setStage("entry");
        setAllocatePreview(null);
      }
      return;
    }

    if (!preview) {
      postingRef.current = false;
      setBusy(false);
      setStage("entry");
      setError("Preview is required before confirmation.");
      return;
    }

    const payload: Record<string, unknown> = {
      partyKind: preview.partyKind,
      partyId: preview.partyId,
      direction: preview.direction,
      method: preview.method,
      amountMinor: preview.amountMinor,
      businessDate: preview.businessDate,
      ...(preview.note !== null ? { note: preview.note } : {}),
      ...(preview.bankTransferReference !== null
        ? { bankTransferReference: preview.bankTransferReference }
        : {}),
      ...(preview.bankTransferDate !== null ? { bankTransferDate: preview.bankTransferDate } : {}),
      ...(preview.bankAccountLabel !== null ? { bankAccountLabel: preview.bankAccountLabel } : {}),
      ...(preview.chequeNumber !== null ? { chequeNumber: preview.chequeNumber } : {}),
      ...(preview.issuingBankLabel !== null ? { issuingBankLabel: preview.issuingBankLabel } : {}),
      ...(preview.chequeDate !== null ? { chequeDate: preview.chequeDate } : {}),
      ...(preview.physicalHandoverDate !== null
        ? { physicalHandoverDate: preview.physicalHandoverDate }
        : {}),
      ...(preview.method === "cheque" ? { physicalHandoverConfirmed: true } : {}),
      allocations: allocationsFromPreview(preview.allocations),
      previewFingerprint: preview.previewFingerprint,
    };

    const outcome = await commitWithRecovery({
      kind: "post",
      idempotencyKey: newClientId("pay"),
      startedAt: new Date().toISOString(),
      partyKind: preview.partyKind,
      partyId: preview.partyId,
      direction: preview.direction,
      paymentId: null,
      previewFingerprint: preview.previewFingerprint,
      payload,
    });
    const payment = await settleOutcome("post", outcome);
    postingRef.current = false;
    setBusy(false);
    if (payment) {
      setResultPayment(payment);
      setStage("result");
      setInfo(
        `${settlementDirectionLabel(mode)} ${payment.referenceNumber}: allocated ${formatRs(payment.allocatedTotalMinor)}, unapplied ${formatRs(payment.unappliedAmountMinor)}.`,
      );
      onSettled(payment);
      if (andPrint && canPrint) {
        // Print is separate from money; PrintActions below handles retry without re-post.
        setInfo((prev) => `${prev ?? ""} Print when ready — print retry will not re-post.`);
      }
      return;
    }
    if (outcome.status === "failed") {
      setPreview(null);
      setStage("entry");
    }
  }

  async function resolveUnknown() {
    setBusy(true);
    setError(null);
    if (!window.polivoPayments) {
      setBusy(false);
      setError("Payments bridge is unavailable.");
      return;
    }
    const stored = await window.polivoPayments.getRecovery();
    if (!stored.ok || !stored.data) {
      setBusy(false);
      setError(
        "No recoverable settlement operation was found. Check payment history before retrying.",
      );
      setStage("entry");
      return;
    }
    const outcome = await commitWithRecovery(stored.data as PaymentCommitRecovery);
    const payment = await settleOutcome((stored.data as PaymentCommitRecovery).kind, outcome);
    setBusy(false);
    if (payment) {
      setResultPayment(payment);
      setStage("result");
      onSettled(payment);
    }
  }

  const plan = buildAllocationPlan(obligations, amounts);
  const entryErrors: Record<string, string | null> = {};
  for (const entry of plan.entries) {
    entryErrors[obligationKey(entry.item.obligationKind, entry.item.targetId)] = entry.error;
  }
  const availableUnapplied = totalAvailableUnappliedMinor(unapplied);
  const enteredMinor = parseEnteredAmountMinor(amountText);
  const overpay =
    mode === "buyer_receipt" &&
    enteredMinor !== null &&
    plan.allocatedTotalMinor > 0 &&
    enteredMinor > plan.allocatedTotalMinor;

  if (busy && stage === "entry" && obligations.length === 0 && !error) {
    return <LoadingState label="Loading settlement obligations…" />;
  }

  if (stage === "outcome_unknown") {
    return (
      <div className="space-y-3" aria-label="Settlement outcome unknown">
        <Alert variant="destructive">
          <AlertTitle>Settlement outcome unknown</AlertTitle>
          <AlertDescription>
            {error ??
              "The previous settlement may still be committing. Resolve before posting again."}
          </AlertDescription>
        </Alert>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={busy} onClick={() => void resolveUnknown()}>
            Resolve settlement
          </Button>
          <Button type="button" variant="outline" onClick={onRequestClose}>
            Close
          </Button>
        </div>
      </div>
    );
  }

  if (stage === "pending") {
    return <LoadingState label="Posting settlement…" />;
  }

  if (stage === "result" && resultPayment) {
    return (
      <div className="space-y-4" aria-label="Settlement result">
        <Alert>
          <AlertTitle>Settlement recorded</AlertTitle>
          <AlertDescription>{info}</AlertDescription>
        </Alert>
        <div className="grid gap-x-4 gap-y-2 rounded-lg border border-border bg-state-neutral-bg/60 p-3 text-sm md:grid-cols-2">
          <div>Reference: {resultPayment.referenceNumber}</div>
          <div>
            <span className="type-label">Amount:</span>{" "}
            <span className="type-figure">{formatRs(resultPayment.amountMinor)}</span>
          </div>
          <div>
            <span className="type-label">Allocated:</span>{" "}
            <span className="type-figure">{formatRs(resultPayment.allocatedTotalMinor)}</span>
          </div>
          <div>
            <span className="type-label">Unapplied:</span>{" "}
            <span className="type-figure">{formatRs(resultPayment.unappliedAmountMinor)}</span>
          </div>
        </div>
        {canPrint ? (
          <PrintActions
            documentKind="payment_receipt"
            documentId={resultPayment.paymentId}
            showDiagnostics={false}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Print requires documents.print. Financial status is independent of print status.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={onRequestClose}>
            Close
          </Button>
        </div>
      </div>
    );
  }

  if (stage === "confirm") {
    const headline = settlementConfirmHeadline({
      mode,
      partyShortCode,
      amountMinor: preview?.amountMinor ?? allocatePreview?.allocatedTotalMinor ?? 0,
      allocatedTotalMinor:
        preview?.allocatedTotalMinor ?? allocatePreview?.allocatedTotalMinor ?? 0,
      creditAppliedMinor: allocatePreview?.allocatedTotalMinor ?? 0,
      advanceAppliedMinor: allocatePreview?.allocatedTotalMinor ?? 0,
      excessTreatment: mode === "buyer_receipt" ? excessTreatment : null,
    });
    const rows = preview?.allocations ?? allocatePreview?.allocations ?? [];
    return (
      <div className={POPUP_VIEW} aria-label="Settlement confirmation">
        <header>
          <h3 className="type-section">Confirm {settlementDirectionLabel(mode)}</h3>
          <p className="text-sm text-muted-foreground">
            {partyShortCode} — {partyDisplayName}
          </p>
        </header>
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Settlement notice</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <p className="text-sm">{headline}</p>
        <ScrollPanel>
          <ul className="divide-y divide-border text-sm [&>li]:px-3 [&>li]:py-1.5">
            {rows.map((row) => (
              <li key={`${row.obligationKind}:${row.targetId}`}>
                {row.label}: {formatRs(row.appliedAmountMinor)} → remaining{" "}
                {formatRs(row.remainingAfterMinor)}
              </li>
            ))}
          </ul>
        </ScrollPanel>
        {preview ? (
          <div className="grid gap-x-4 gap-y-2 rounded-lg border border-border bg-state-neutral-bg/60 p-3 text-sm md:grid-cols-2">
            <div>
              <span className="type-label">New money:</span>{" "}
              <span className="type-figure">{formatRs(preview.amountMinor)}</span>
            </div>
            <div>
              <span className="type-label">Unapplied after:</span>{" "}
              <span className="type-figure">{formatRs(preview.unappliedAmountMinor)}</span>
            </div>
            <div>
              <span className="type-label">Account before:</span>{" "}
              <span className="type-figure">{formatRs(preview.accountBalanceBeforeMinor)}</span>
            </div>
            <div>
              <span className="type-label">Account after:</span>{" "}
              <span className="type-figure">{formatRs(preview.accountBalanceAfterMinor)}</span>
            </div>
          </div>
        ) : null}
        {allocatePreview ? (
          <div className="grid gap-x-4 gap-y-2 rounded-lg border border-border bg-state-neutral-bg/60 p-3 text-sm md:grid-cols-2">
            <div>
              <span className="type-label">Available:</span>{" "}
              <span className="type-figure">{formatRs(allocatePreview.availableAmountMinor)}</span>
            </div>
            <div>
              <span className="type-label">Remaining unapplied:</span>{" "}
              <span className="type-figure">
                {formatRs(allocatePreview.remainingUnappliedMinor)}
              </span>
            </div>
            <div>Account balance unchanged (no new cash).</div>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setStage("entry");
              setPreview(null);
              setAllocatePreview(null);
            }}
          >
            Back
          </Button>
          <Button type="button" disabled={busy} onClick={() => void confirmPost(false)}>
            Confirm
          </Button>
          <Button type="button" disabled={busy || !canPrint} onClick={() => void confirmPost(true)}>
            Confirm + Print
          </Button>
        </div>
      </div>
    );
  }

  // Entry stage
  return (
    <div
      className={POPUP_VIEW}
      aria-label="Bill-to-bill allocation"
      onKeyDown={(event) => {
        if (event.key === "Enter" && !(event.target instanceof HTMLTextAreaElement)) {
          const target = event.target;
          if (target instanceof HTMLInputElement && target.type === "checkbox") {
            return;
          }
          // Enter moves to preview; never posts.
          if (!busy) {
            event.preventDefault();
            void runPreview();
          }
        }
      }}
    >
      <header>
        <h3 className="type-section">{settlementDirectionLabel(mode)}</h3>
        <p className="text-sm text-muted-foreground">
          {partyShortCode} — {partyDisplayName}. Explicit bill selection only; unchecked bills stay
          unchanged.
        </p>
        <p className="text-sm text-muted-foreground">
          Account: {formatRs(accountBalanceMinor)}
          {availableUnapplied > 0
            ? ` · Available ${partyKind === "trader" ? "credit" : "advance"}: ${formatRs(availableUnapplied)}`
            : null}
        </p>
      </header>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Settlement</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className={`${POPUP_COLUMNS} grid-cols-[minmax(0,26rem)_minmax(0,1fr)]`}>
        <ScrollPanel framed={false} className="space-y-3 pr-1">
          {applyMode ? (
            <div className="space-y-2">
              <Label htmlFor={`${baseId}-credit`}>
                Available {partyKind === "trader" ? "credit" : "advance"}
              </Label>
              <select
                id={`${baseId}-credit`}
                className="h-8 w-full rounded-sm border border-input bg-bg-surface px-2 text-sm"
                value={selectedCreditPaymentId ?? ""}
                onChange={(event) => setSelectedCreditPaymentId(event.target.value || null)}
              >
                <option value="">Select…</option>
                {unapplied.map((item) => (
                  <option key={item.paymentId} value={item.paymentId}>
                    {(item.referenceNumber ?? item.paymentId) +
                      ` · ${formatRs(item.unappliedAmountMinor)}`}
                  </option>
                ))}
              </select>
              {unapplied.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No unapplied {partyKind === "trader" ? "credit" : "advance"} available. Use
                  fixtures or a prior overpayment/advance; return-created credits belong to 43J–43K.
                </p>
              ) : null}
            </div>
          ) : null}

          {isCashMovementMode(mode) && mode !== "farmer_cheque" ? (
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label htmlFor={`${baseId}-amount`}>
                  {mode === "farmer_advance" ? "Advance amount (Rs.)" : "Amount (Rs.)"}
                </Label>
                <Input
                  ref={amountInputRef}
                  id={`${baseId}-amount`}
                  fieldSize="entry"
                  value={amountText}
                  onChange={(event) => setAmountText(event.target.value)}
                  inputMode="decimal"
                  autoComplete="off"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${baseId}-method`}>Method</Label>
                <select
                  id={`${baseId}-method`}
                  className="h-8 w-full rounded-sm border border-input bg-bg-surface px-2 text-sm"
                  value={method}
                  onChange={(event) => setMethod(event.target.value as Method)}
                >
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank transfer</option>
                  {partyKind === "farmer" ? <option value="cheque">Cheque</option> : null}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${baseId}-date`}>Business date</Label>
                <Input
                  id={`${baseId}-date`}
                  value={businessDate}
                  onChange={(event) => setBusinessDate(event.target.value)}
                />
              </div>
            </div>
          ) : null}

          {mode === "buyer_receipt" && overpay ? (
            <fieldset className="space-y-2 rounded-lg border border-border p-3">
              <legend className="px-1 text-sm font-medium">Excess money treatment</legend>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={`${baseId}-excess`}
                  checked={excessTreatment === "return_now"}
                  onChange={() => setExcessTreatment("return_now")}
                />
                Return excess now (post only allocated amount; physical change not ledgered)
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={`${baseId}-excess`}
                  checked={excessTreatment === "retain_credit"}
                  onChange={() => setExcessTreatment("retain_credit")}
                />
                Retain excess as buyer credit (unapplied remainder)
              </label>
            </fieldset>
          ) : null}

          {method === "bank_transfer" && isCashMovementMode(mode) ? (
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label htmlFor={`${baseId}-bank-ref`}>Bank reference</Label>
                <Input
                  id={`${baseId}-bank-ref`}
                  value={bankReference}
                  onChange={(event) => setBankReference(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${baseId}-bank-date`}>Transfer date</Label>
                <Input
                  id={`${baseId}-bank-date`}
                  value={bankDate}
                  onChange={(event) => setBankDate(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${baseId}-bank-label`}>Account label (optional)</Label>
                <Input
                  id={`${baseId}-bank-label`}
                  value={bankAccountLabel}
                  onChange={(event) => setBankAccountLabel(event.target.value)}
                />
              </div>
            </div>
          ) : null}

          {mode === "farmer_cheque" || (method === "cheque" && partyKind === "farmer") ? (
            <div className="space-y-3 rounded-lg border border-border p-3">
              <h4 className="type-card-title">Farmer cheque payment</h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor={`${baseId}-cheque-no`}>Cheque number</Label>
                  <Input
                    id={`${baseId}-cheque-no`}
                    value={chequeNumber}
                    onChange={(event) => setChequeNumber(event.target.value)}
                    placeholder="001234"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`${baseId}-cheque-bank`}>Bank</Label>
                  <Input
                    id={`${baseId}-cheque-bank`}
                    value={issuingBankLabel}
                    onChange={(event) => setIssuingBankLabel(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`${baseId}-cheque-amount`}>Amount (Rs.)</Label>
                  <Input
                    ref={amountInputRef}
                    id={`${baseId}-cheque-amount`}
                    fieldSize="entry"
                    value={amountText}
                    onChange={(event) => setAmountText(event.target.value)}
                    inputMode="decimal"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`${baseId}-cheque-date`}>Cheque date</Label>
                  <Input
                    id={`${baseId}-cheque-date`}
                    value={chequeDate}
                    onChange={(event) => setChequeDate(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`${baseId}-handover-date`}>Handover date</Label>
                  <Input
                    id={`${baseId}-handover-date`}
                    value={handoverDate}
                    onChange={(event) => setHandoverDate(event.target.value)}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={handoverConfirmed}
                  onChange={(event) => setHandoverConfirmed(event.target.checked)}
                />
                Cheque physically handed over to the farmer
              </label>
              <p className="text-xs text-muted-foreground">
                Unconfirmed cheques do not reduce liability. Leading zeros are preserved.
              </p>
            </div>
          ) : null}
        </ScrollPanel>

        <div className={POPUP_COLUMN}>
          {mode !== "farmer_advance" ? (
            <div className="flex min-h-0 flex-1 flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="type-card-title">Bill allocations</h4>
                <p className="text-xs text-muted-foreground">
                  Selected {formatRs(plan.allocatedTotalMinor)}
                </p>
              </div>
              <ObligationAllocationTable
                idPrefix={baseId}
                obligations={obligations}
                amounts={amounts}
                errors={entryErrors}
                disabled={busy}
                onToggle={toggleObligation}
                onAmountChange={onAmountChange}
                className="min-h-0 flex-1 rounded-lg border-border bg-bg-surface [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-10 [&_thead_tr]:bg-state-neutral-bg"
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Advance mode posts an unallocated farmer payout. Apply it to bills later with Apply
              advance.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={onRequestClose}>
          Back
        </Button>
        <Button type="button" disabled={busy} onClick={() => void runPreview()}>
          Review
        </Button>
      </div>
    </div>
  );
}
