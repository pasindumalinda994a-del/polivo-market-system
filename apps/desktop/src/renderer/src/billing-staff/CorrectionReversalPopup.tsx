import { useEffect, useId, useRef, useState } from "react";
import type {
  BillHistoryChainDetailDto,
  PaymentRecordDto,
  PaymentReversalCommitResponse,
  PaymentReversalPreviewResponse,
  SaleCorrectionCommitResponse,
  SaleCorrectionPreviewResponse,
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
  Textarea,
} from "@polivo/ui";

import { newClientId } from "../billing/billing-format";
import { commitWithRecovery, loadPayment, paymentFromCommitData } from "../payments/payment-commit";
import { formatRs } from "../payments/payment-format";
import {
  appendPayerVerificationToReason,
  buildSaleReplacementPayload,
  checkCorrectionConfirmGate,
  correctionModeLabel,
  isBuyerPartyChange,
  previewBlockingMessage,
  requiresActualPayerVerification,
  saleActionForMode,
  stallLossUnavailableMessage,
  type CorrectionMode,
  type CorrectionTarget,
} from "./correction-reversal";
import { formatHistoryMoney } from "./history-documents";
import { POPUP_COLUMNS, POPUP_VIEW } from "./popup-layout";

export type CorrectionReversalPopupProps = {
  mode: CorrectionMode;
  target: CorrectionTarget;
  hostAvailable: boolean;
  signedIn: boolean;
  canCorrect: boolean;
  canCancel: boolean;
  canReverse: boolean;
  staffKey: string | null;
  onCompleted: () => void;
  onRequestClose: () => void;
};

export function CorrectionReversalPopup({
  mode,
  target,
  hostAvailable,
  signedIn,
  canCorrect,
  canCancel,
  canReverse,
  staffKey,
  onCompleted,
  onRequestClose,
}: CorrectionReversalPopupProps) {
  const formId = useId();
  const commitGuardRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState<BillHistoryChainDetailDto | null>(null);
  const [payment, setPayment] = useState<PaymentRecordDto | null>(null);
  const [editedTraderId, setEditedTraderId] = useState("");
  const [lineFarmers, setLineFarmers] = useState<Record<string, string>>({});
  const [linePrices, setLinePrices] = useState<Record<string, string>>({});
  const [actualPayerVerified, setActualPayerVerified] = useState(false);
  const [salePreview, setSalePreview] = useState<SaleCorrectionPreviewResponse | null>(null);
  const [paymentPreview, setPaymentPreview] = useState<PaymentReversalPreviewResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setError(null);
      setSalePreview(null);
      setPaymentPreview(null);
      setActualPayerVerified(false);
      if (!signedIn || !hostAvailable) {
        return;
      }
      setBusy(true);
      if (target.kind === "sale" && window.polivoBillCorrections) {
        const result = await window.polivoBillCorrections.getDetail({
          billType: "trader",
          billId: target.billId,
        });
        if (cancelled) {
          return;
        }
        setBusy(false);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        const next = result.data as BillHistoryChainDetailDto;
        setDetail(next);
        setEditedTraderId(next.traderId ?? "");
        const farmers: Record<string, string> = {};
        const prices: Record<string, string> = {};
        for (const line of next.saleLines ?? []) {
          farmers[line.lineId] = line.farmerId;
          prices[line.lineId] = String(line.unitPricePerKgMinor);
        }
        setLineFarmers(farmers);
        setLinePrices(prices);
        return;
      }
      if (target.kind === "payment" && window.polivoPayments) {
        const result = await window.polivoPayments.get(target.paymentId);
        if (cancelled) {
          return;
        }
        setBusy(false);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        setPayment(result.data as PaymentRecordDto);
        return;
      }
      setBusy(false);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [hostAvailable, signedIn, staffKey, target]);

  const buyerPartyChange =
    mode === "buyer_correction" && isBuyerPartyChange(detail?.traderId, editedTraderId);
  const needsPayerVerification = requiresActualPayerVerification(
    detail?.paymentStatus ?? null,
    buyerPartyChange,
  );

  async function runSalePreview() {
    if (!window.polivoBillCorrections || !detail?.saleId || detail.sourceRevision === null) {
      return;
    }
    const action = saleActionForMode(mode);
    if (!action) {
      return;
    }
    const trimmed = reason.trim();
    if (trimmed.length === 0) {
      setError("A reason is required before preview.");
      return;
    }
    const replacement =
      action === "correct"
        ? buildSaleReplacementPayload(detail, {
            traderId: editedTraderId,
            lineFarmers,
            linePrices,
          })
        : undefined;
    if (action === "correct" && replacement === null) {
      setError("Sale lines are unavailable for correction.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await window.polivoBillCorrections.preview({
      saleId: detail.saleId,
      expectedRevision: detail.sourceRevision,
      action,
      reason: trimmed,
      ...(replacement ? { replacement } : {}),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      setSalePreview(null);
      return;
    }
    setSalePreview(result.data as SaleCorrectionPreviewResponse);
  }

  async function runSaleCommit() {
    if (!window.polivoBillCorrections || !detail?.saleId || !salePreview) {
      return;
    }
    if (commitGuardRef.current) {
      return;
    }
    const action = saleActionForMode(mode);
    if (!action) {
      return;
    }
    const gate = checkCorrectionConfirmGate({
      mode,
      canCorrect,
      canCancel,
      canReverse,
      reason,
      previewAllowed: salePreview.eligibility.allowed,
      previewFingerprint: salePreview.previewFingerprint,
      expectedFingerprint: salePreview.previewFingerprint,
      paymentStatus: detail.paymentStatus,
      buyerPartyChange,
      actualPayerVerified,
      blockingMessage: previewBlockingMessage(salePreview),
    });
    if (!gate.ok) {
      setError(gate.message);
      return;
    }
    const replacement =
      action === "correct"
        ? buildSaleReplacementPayload(detail, {
            traderId: editedTraderId,
            lineFarmers,
            linePrices,
          })
        : undefined;
    if (action === "correct" && replacement === null) {
      setError("Sale lines are unavailable for correction commit.");
      return;
    }
    const commitReason = appendPayerVerificationToReason(
      reason,
      actualPayerVerified,
      needsPayerVerification,
    );
    commitGuardRef.current = true;
    setBusy(true);
    setError(null);
    const key = crypto.randomUUID();
    await window.polivoBillCorrections.setRecovery({
      idempotencyKey: key,
      saleId: detail.saleId,
      action,
      savedAt: new Date().toISOString(),
    });
    const result = await window.polivoBillCorrections.commit(
      {
        saleId: detail.saleId,
        expectedRevision: salePreview.sourceRevision,
        action,
        reason: commitReason,
        previewFingerprint: salePreview.previewFingerprint,
        ...(replacement ? { replacement } : {}),
      },
      key,
    );
    setBusy(false);
    commitGuardRef.current = false;
    if (!result.ok) {
      if (result.code === "SERVICE_UNAVAILABLE" || result.code === "CONFLICT") {
        const lookup = await window.polivoBillCorrections.lookup(key);
        if (lookup.ok) {
          await window.polivoBillCorrections.clearRecovery();
          setInfo(
            `${action} recovered for sale ${(lookup.data as SaleCorrectionCommitResponse).sourceSaleId}.`,
          );
          onCompleted();
          return;
        }
      }
      setError(result.message);
      return;
    }
    await window.polivoBillCorrections.clearRecovery();
    const committed = result.data as SaleCorrectionCommitResponse;
    setInfo(
      `${committed.action} recorded. Reversal posting ${committed.reversalPostingId}${
        committed.replacementTraderBillNumber
          ? ` · Replacement ${committed.replacementTraderBillNumber}`
          : ""
      }.`,
    );
    setSalePreview(null);
    onCompleted();
  }

  async function runPaymentPreview() {
    if (!window.polivoPayments || target.kind !== "payment") {
      return;
    }
    const trimmed = reason.trim();
    if (trimmed.length === 0) {
      setError("A reason is required before previewing a reversal.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await window.polivoPayments.previewReversal({
      paymentId: target.paymentId,
      reason: trimmed,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      setPaymentPreview(null);
      return;
    }
    setPaymentPreview(result.data as PaymentReversalPreviewResponse);
  }

  async function runPaymentCommit() {
    if (!paymentPreview || paymentPreview.blockingErrors.length > 0 || target.kind !== "payment") {
      return;
    }
    if (commitGuardRef.current) {
      return;
    }
    const gate = checkCorrectionConfirmGate({
      mode: "payment_reversal",
      canCorrect,
      canCancel,
      canReverse,
      reason,
      previewAllowed: paymentPreview.blockingErrors.length === 0,
      previewFingerprint: paymentPreview.previewFingerprint,
      expectedFingerprint: paymentPreview.previewFingerprint,
      paymentStatus: null,
      buyerPartyChange: false,
      actualPayerVerified: false,
      blockingMessage:
        paymentPreview.blockingErrors.length > 0 ? paymentPreview.blockingErrors.join(" ") : null,
    });
    if (!gate.ok) {
      setError(gate.message);
      return;
    }
    commitGuardRef.current = true;
    setBusy(true);
    setError(null);
    const payload = {
      paymentId: target.paymentId,
      reason: paymentPreview.reason,
      previewFingerprint: paymentPreview.previewFingerprint,
    };
    const outcome = await commitWithRecovery({
      kind: "reverse",
      idempotencyKey: newClientId("prev"),
      startedAt: new Date().toISOString(),
      partyKind: target.partyKind,
      partyId: target.partyId,
      direction: target.direction,
      paymentId: target.paymentId,
      previewFingerprint: paymentPreview.previewFingerprint,
      payload,
    });
    commitGuardRef.current = false;
    setBusy(false);
    if (outcome.status === "ok") {
      const reversal = paymentFromCommitData(
        "reverse",
        outcome.data as PaymentReversalCommitResponse,
      );
      setInfo(`Reversed payment. Reversal reference ${reversal.referenceNumber}.`);
      onCompleted();
      return;
    }
    if (outcome.status === "recovered") {
      const loaded = await loadPayment(outcome.operation.paymentId);
      if (typeof loaded === "string") {
        setError(`Reversal was recorded but could not be reloaded: ${loaded}`);
        return;
      }
      setInfo(`Recovered reversal ${loaded.referenceNumber}.`);
      onCompleted();
      return;
    }
    setError(
      outcome.status === "unknown"
        ? `${outcome.message} Keep recovery and retry lookup before posting again.`
        : outcome.message,
    );
  }

  if (!signedIn || !hostAvailable) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Unavailable</AlertTitle>
        <AlertDescription>
          {!signedIn
            ? "Sign in is required for correction and reversal."
            : "Stall service unreachable."}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className={POPUP_VIEW} aria-label="Correction and reversal">
      <header>
        <h3 className="type-section">{correctionModeLabel(mode)}</h3>
        <p className="text-sm text-muted-foreground">
          Original financial values stay read-only. Confirm only after an authoritative service
          preview. Physical returns and stall-loss inventing stay unavailable.
        </p>
      </header>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Blocked or failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {info ? (
        <Alert>
          <AlertTitle>Recorded</AlertTitle>
          <AlertDescription>{info}</AlertDescription>
        </Alert>
      ) : null}
      {busy && !detail && !payment ? <LoadingState label="Loading document" /> : null}

      <div className={`${POPUP_COLUMNS} grid-cols-2`}>
        <ScrollPanel framed={false} className="space-y-3 pr-1">
          {mode !== "payment_reversal" && detail ? (
            <section
              className="space-y-3 rounded-lg border border-border p-3"
              aria-label="Original bill"
            >
              <p className="text-sm font-medium tabular-nums">
                Original {detail.billNumber} · {formatHistoryMoney(detail.originalAmountMinor)} ·{" "}
                {detail.party.shortCode} · Correction {detail.correctionStatus}
                {detail.paymentStatus ? ` · Payment ${detail.paymentStatus}` : ""}
              </p>
              <div
                className="space-y-1 text-sm text-muted-foreground tabular-nums"
                aria-label="Audit activity"
              >
                {detail.activity.map((item) => (
                  <p key={`${item.kind}:${item.at}:${item.referenceId ?? ""}`}>
                    {item.at.slice(0, 19)} — {item.label}
                  </p>
                ))}
              </div>

              {mode === "buyer_correction" || mode === "farmer_correction" ? (
                <div className="space-y-2">
                  {mode === "buyer_correction" ? (
                    <div className="space-y-1">
                      <Label htmlFor={`${formId}-trader`}>Proposed buyer id (whole bill)</Label>
                      <Input
                        id={`${formId}-trader`}
                        value={editedTraderId}
                        onChange={(event) => {
                          setSalePreview(null);
                          setEditedTraderId(event.target.value);
                        }}
                      />
                    </div>
                  ) : null}
                  {(detail.saleLines ?? []).map((line) => (
                    <div key={line.lineId} className="grid gap-2 md:grid-cols-2">
                      {mode === "farmer_correction" ? (
                        <div className="space-y-1">
                          <Label htmlFor={`${formId}-farmer-${line.lineId}`}>
                            Line {line.lineId.slice(0, 8)} farmer id
                          </Label>
                          <Input
                            id={`${formId}-farmer-${line.lineId}`}
                            value={lineFarmers[line.lineId] ?? line.farmerId}
                            onChange={(event) => {
                              setSalePreview(null);
                              setLineFarmers((current) => ({
                                ...current,
                                [line.lineId]: event.target.value,
                              }));
                            }}
                          />
                        </div>
                      ) : null}
                      <div className="space-y-1">
                        <Label htmlFor={`${formId}-price-${line.lineId}`}>
                          Line {line.lineId.slice(0, 8)} price (paisa/kg)
                        </Label>
                        <Input
                          id={`${formId}-price-${line.lineId}`}
                          value={linePrices[line.lineId] ?? String(line.unitPricePerKgMinor)}
                          onChange={(event) => {
                            setSalePreview(null);
                            setLinePrices((current) => ({
                              ...current,
                              [line.lineId]: event.target.value,
                            }));
                          }}
                        />
                      </div>
                    </div>
                  ))}
                  <Alert>
                    <AlertTitle>Stall-loss path</AlertTitle>
                    <AlertDescription>{stallLossUnavailableMessage()}</AlertDescription>
                  </Alert>
                </div>
              ) : null}

              {needsPayerVerification ? (
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={actualPayerVerified}
                    onChange={(event) => setActualPayerVerified(event.target.checked)}
                  />
                  <span>Actual payer has been verified.</span>
                </label>
              ) : null}
            </section>
          ) : null}

          {mode === "payment_reversal" && payment ? (
            <section className="space-y-2 rounded-lg border border-border p-3" aria-label="Payment">
              <p className="text-sm">
                {payment.referenceNumber} · {formatRs(payment.amountMinor)} · {payment.status}
              </p>
              <p className="text-sm text-muted-foreground">
                Allocated {formatRs(payment.allocatedTotalMinor)} · Unapplied{" "}
                {formatRs(payment.unappliedAmountMinor)}
              </p>
            </section>
          ) : null}
        </ScrollPanel>

        <ScrollPanel framed={false} className="space-y-3 pr-1">
          <div className="space-y-1">
            <Label htmlFor={`${formId}-reason`}>Reason</Label>
            <Textarea
              id={`${formId}-reason`}
              value={reason}
              rows={3}
              onChange={(event) => {
                setSalePreview(null);
                setPaymentPreview(null);
                setReason(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                }
              }}
            />
          </div>

          {salePreview ? (
            <section
              className="space-y-1 rounded-lg border border-border bg-state-neutral-bg/60 p-3 text-sm"
              aria-label="Sale impact preview"
            >
              <p>
                Eligibility: {salePreview.eligibility.code} — {salePreview.eligibility.message}
              </p>
              <p>Reversal effects: {salePreview.reversalEffects.length} ledger line(s)</p>
              {salePreview.proposedTotals ? (
                <p>
                  <span className="type-label">Proposed buyer total</span>{" "}
                  <span className="type-figure">
                    {formatHistoryMoney(salePreview.proposedTotals.totalTraderPaysMinor)}
                  </span>
                </p>
              ) : null}
            </section>
          ) : null}

          {paymentPreview ? (
            <section
              className="space-y-1 rounded-lg border border-border bg-state-neutral-bg/60 p-3 text-sm"
              aria-label="Payment reversal preview"
            >
              <p>Fingerprint {paymentPreview.previewFingerprint.slice(0, 12)}…</p>
              {paymentPreview.blockingErrors.length > 0 ? (
                <Alert variant="destructive">
                  <AlertTitle>Reversal blocked</AlertTitle>
                  <AlertDescription>{paymentPreview.blockingErrors.join(" ")}</AlertDescription>
                </Alert>
              ) : (
                <p>Service preview allows reversal of the selected payment.</p>
              )}
            </section>
          ) : null}
        </ScrollPanel>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={onRequestClose}>
          Close
        </Button>
        {mode === "payment_reversal" ? (
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={busy || !canReverse}
              onClick={() => void runPaymentPreview()}
            >
              Preview reversal
            </Button>
            <Button
              type="button"
              disabled={busy || !paymentPreview || paymentPreview.blockingErrors.length > 0}
              onClick={() => void runPaymentCommit()}
            >
              Confirm reversal
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={
                busy ||
                (saleActionForMode(mode) === "correct" ? !canCorrect : !canCancel) ||
                !detail
              }
              onClick={() => void runSalePreview()}
            >
              Preview impact
            </Button>
            <Button
              type="button"
              disabled={busy || !salePreview || !salePreview.eligibility.allowed}
              onClick={() => void runSaleCommit()}
            >
              Confirm
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
