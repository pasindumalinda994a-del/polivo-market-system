import { useEffect, useId, useState } from "react";
import type {
  DeferredRefundPreviewResponse,
  DisposalPreviewResponse,
  ExcessSettlementChoiceDto,
  ResalePreviewResponse,
  ReturnCreditItemDto,
  ReturnHistoryItemDto,
  ReturnLotDetailDto,
  ReturnPreviewResponse,
  ReturnSourceLineDto,
  SearchReturnSourcesResponse,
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
import { POPUP_COLUMN, POPUP_COLUMNS, POPUP_VIEW } from "./popup-layout";
import {
  DEFERRED_REFUND_COMMIT_BLOCKED_UI_MESSAGE,
  DISPOSAL_COMMIT_BLOCKED_UI_MESSAGE,
  RESALE_FINALIZE_BLOCKED_UI_MESSAGE,
  RETURN_COMMIT_BLOCKED_UI_MESSAGE,
  RETURN_RESALE_DEFERRED_MESSAGE,
  canSelectSourceLine,
  confirmDeferredRefundGate,
  confirmDisposalGate,
  confirmResaleFinalizeGate,
  confirmReturnGate,
  costBasisLabel,
  creditLabel,
  defaultReturnsEntry,
  excessChoiceLabel,
  formatReturnKg,
  formatReturnMoney,
  lotLabel,
  parseMoneyRupeeInput,
  parseReturnKgInput,
  returnModeFromLayout,
  returnsLayoutModeLabel,
  sourceLineLabel,
  type ReturnsEntryContext,
  type ReturnsLayoutMode,
} from "./returns";

export type ResaleBuyerBillRequest = {
  returnLotId: string;
  vegetableId: string;
  buyerId: string;
  resaleQuantityHundredths: number;
  resaleUnitPricePerKgMinor: number;
};

export type ReturnsPopupProps = {
  entry?: Partial<ReturnsEntryContext>;
  hostAvailable: boolean;
  signedIn: boolean;
  staffKey: string | null;
  onRequestClose: () => void;
  onRequestResaleBuyerBill?: (request: ResaleBuyerBillRequest) => void;
  onOpenReports?: (input: { reportType?: string | null; invokingControlId: string }) => void;
};

export function ReturnsPopup({
  entry,
  hostAvailable,
  signedIn,
  staffKey,
  onRequestClose,
  onRequestResaleBuyerBill,
  onOpenReports,
}: ReturnsPopupProps) {
  const formId = useId();
  const initial = defaultReturnsEntry(entry);
  const [layoutMode, setLayoutMode] = useState<ReturnsLayoutMode>(
    initial.returnMode === "farmer" ? "farmer_return" : "buyer_return",
  );
  const returnMode = returnModeFromLayout(layoutMode);
  const [search, setSearch] = useState(initial.billNumber ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [sources, setSources] = useState<ReturnSourceLineDto[]>([]);
  const [selected, setSelected] = useState<ReturnSourceLineDto | null>(null);
  const [returnKg, setReturnKg] = useState("");
  const [reason, setReason] = useState("");
  const [lossReason, setLossReason] = useState("");
  const [physicalReceived, setPhysicalReceived] = useState(true);
  const [excessChoice, setExcessChoice] = useState<ExcessSettlementChoiceDto | null>(null);
  const [preview, setPreview] = useState<ReturnPreviewResponse | null>(null);
  const [history, setHistory] = useState<ReturnHistoryItemDto[]>([]);
  const [credits, setCredits] = useState<ReturnCreditItemDto[]>([]);
  const [selectedCredit, setSelectedCredit] = useState<ReturnCreditItemDto | null>(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundPreview, setRefundPreview] = useState<DeferredRefundPreviewResponse | null>(null);
  const [lots, setLots] = useState<ReturnLotDetailDto[]>([]);
  const [selectedLot, setSelectedLot] = useState<ReturnLotDetailDto | null>(null);
  const [resaleBuyerId, setResaleBuyerId] = useState("");
  const [resaleKg, setResaleKg] = useState("");
  const [resalePrice, setResalePrice] = useState("");
  const [resalePreview, setResalePreview] = useState<ResalePreviewResponse | null>(null);
  const [disposalKg, setDisposalKg] = useState("");
  const [disposalReason, setDisposalReason] = useState("");
  const [disposalPreview, setDisposalPreview] = useState<DisposalPreviewResponse | null>(null);

  useEffect(() => {
    void refreshForMode(layoutMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- entry snapshot on mount / mode
  }, [staffKey, layoutMode]);

  async function refreshForMode(mode: ReturnsLayoutMode) {
    if (mode === "buyer_return" || mode === "farmer_return" || mode === "history") {
      await runSearch(initial.billNumber ?? undefined, mode);
      return;
    }
    if (mode === "deferred_refund") {
      await loadCredits();
      return;
    }
    await loadLots();
  }

  async function runSearch(forcedQuery?: string, mode: ReturnsLayoutMode = layoutMode) {
    if (!window.polivoReturns) {
      setError("Returns bridge is unavailable.");
      return;
    }
    if (!hostAvailable || !signedIn) {
      setError("Host connection and staff session are required.");
      return;
    }
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const needle = (forcedQuery ?? search).trim();
      const modeForSearch = returnModeFromLayout(mode);
      const result = await window.polivoReturns.searchSources({
        query: needle.length > 0 ? needle : undefined,
        billNumber: needle.length > 0 ? needle : undefined,
        returnMode: modeForSearch,
        limit: 50,
      });
      if (!result.ok) {
        setError(result.message);
        setSources([]);
        return;
      }
      const data = result.data as SearchReturnSourcesResponse;
      setSources(data.items);
      const preferred =
        (initial.saleLineId
          ? data.items.find((item) => item.saleLineId === initial.saleLineId)
          : undefined) ??
        data.items.find(canSelectSourceLine) ??
        null;
      setSelected(preferred);
      if (preferred) {
        await loadHistory(preferred.saleLineId);
      }
      if (data.items.length === 0) {
        setInfo("No finalized sale lines matched the search.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function loadCredits() {
    if (!window.polivoReturns) {
      setError("Returns bridge is unavailable.");
      return;
    }
    if (!hostAvailable || !signedIn) {
      setError("Host connection and staff session are required.");
      return;
    }
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const needle = search.trim();
      const result = await window.polivoReturns.listCredits({
        query: needle.length > 0 ? needle : undefined,
        availableOnly: true,
        limit: 50,
      });
      if (!result.ok) {
        setError(result.message);
        setCredits([]);
        return;
      }
      const data = result.data as { items: ReturnCreditItemDto[] };
      setCredits(data.items);
      setSelectedCredit(data.items[0] ?? null);
      if (data.items.length === 0) {
        setInfo(
          "No available return credits yet. Credits appear after Decision 07 unlocks retain-credit posting on returns.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function loadLots() {
    if (!window.polivoReturns) {
      setError("Returns bridge is unavailable.");
      return;
    }
    if (!hostAvailable || !signedIn) {
      setError("Host connection and staff session are required.");
      return;
    }
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const needle = search.trim();
      const result = await window.polivoReturns.listLots({
        query: needle.length > 0 ? needle : undefined,
        availableOnly: layoutMode !== "returned_lots",
        limit: 50,
      });
      if (!result.ok) {
        setError(result.message);
        setLots([]);
        return;
      }
      const data = result.data as { items: ReturnLotDetailDto[] };
      setLots(data.items);
      setSelectedLot(data.items[0] ?? null);
      if (data.items.length === 0) {
        setInfo(
          "No returned lots yet. Lots appear after Decision 06 unlocks physical return stock intake.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function loadHistory(saleLineId: string) {
    if (!window.polivoReturns) {
      return;
    }
    const result = await window.polivoReturns.listHistory({
      sourceSaleLineId: saleLineId,
      limit: 20,
    });
    if (result.ok) {
      const data = result.data as { items: ReturnHistoryItemDto[] };
      setHistory(data.items);
    }
  }

  async function selectLine(line: ReturnSourceLineDto) {
    setSelected(line);
    setPreview(null);
    setInfo(null);
    setError(null);
    await loadHistory(line.saleLineId);
  }

  async function runPreview() {
    if (!window.polivoReturns || !selected) {
      setError("Select a source sale line first.");
      return;
    }
    const hundredths = parseReturnKgInput(returnKg);
    if (hundredths === null) {
      setError("Enter a positive return quantity with at most two decimal places.");
      return;
    }
    if (reason.trim().length === 0) {
      setError("A return reason is required.");
      return;
    }
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const detailResult = await window.polivoReturns.getSource(selected.saleLineId);
      if (!detailResult.ok) {
        setError(detailResult.message);
        return;
      }
      const detail = detailResult.data as {
        sourceRevision: number;
        eligibilityCode: string;
        eligibilityMessage: string;
      };
      if (detail.eligibilityCode !== "allowed") {
        setError(detail.eligibilityMessage);
        return;
      }
      const result = await window.polivoReturns.preview({
        sourceSaleLineId: selected.saleLineId,
        returnMode,
        returnedWeightHundredths: hundredths,
        quantityBasis: "billing_weight",
        reason: reason.trim(),
        excessSettlementChoice: excessChoice,
        physicalGoodsReceived: physicalReceived,
        lossReason: lossReason.trim().length > 0 ? lossReason.trim() : null,
        expectedSourceRevision: detail.sourceRevision,
      });
      if (!result.ok) {
        setError(result.message);
        setPreview(null);
        return;
      }
      const data = result.data as ReturnPreviewResponse;
      setPreview(data);
      setInfo(data.commitBlockedMessage);
      if (data.impact.excessSettlementRequired && !data.excessSettlementChoice) {
        setError("Select Refund Now or Keep as Buyer Credit for the excess amount.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function attemptConfirm() {
    const gate = confirmReturnGate({ preview, hostAvailable, signedIn });
    setError(gate.reason);
    if (!preview || !window.polivoReturns || !selected) {
      return;
    }
    setBusy(true);
    try {
      const result = await window.polivoReturns.commit({
        sourceSaleLineId: selected.saleLineId,
        returnMode,
        returnedWeightHundredths: preview.impact.returnedWeightHundredths,
        quantityBasis: "billing_weight",
        reason: reason.trim(),
        excessSettlementChoice: preview.excessSettlementChoice,
        physicalGoodsReceived: preview.physicalGoodsReceived,
        lossReason: preview.lossReason,
        expectedSourceRevision: preview.source.sourceRevision,
        previewFingerprint: preview.previewFingerprint,
        operationId: newClientId("return"),
      });
      if (!result.ok) {
        setError(
          result.commitBlockers && result.commitBlockers.length > 0
            ? `${result.message} (${result.commitBlockers.join(", ")})`
            : result.message,
        );
        return;
      }
      setError(RETURN_COMMIT_BLOCKED_UI_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  async function runRefundPreview() {
    if (!window.polivoReturns || !selectedCredit) {
      setError("Select an available return credit first.");
      return;
    }
    const amount = parseMoneyRupeeInput(refundAmount);
    if (amount === null) {
      setError("Enter a positive refund amount with at most two decimal places.");
      return;
    }
    if (reason.trim().length === 0) {
      setError("A refund reason is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await window.polivoReturns.previewRefund({
        creditId: selectedCredit.creditId,
        refundAmountMinor: amount,
        refundMethod: "cash",
        reason: reason.trim(),
        expectedCreditAvailableMinor: selectedCredit.availableCreditMinor,
      });
      if (!result.ok) {
        setError(result.message);
        setRefundPreview(null);
        return;
      }
      const data = result.data as DeferredRefundPreviewResponse;
      setRefundPreview(data);
      setInfo(data.commitBlockedMessage);
    } finally {
      setBusy(false);
    }
  }

  async function attemptRefundConfirm() {
    const gate = confirmDeferredRefundGate({ preview: refundPreview, hostAvailable, signedIn });
    setError(gate.reason);
    if (!refundPreview || !window.polivoReturns) {
      return;
    }
    setBusy(true);
    try {
      const result = await window.polivoReturns.commitRefund({
        creditId: refundPreview.credit.creditId,
        refundAmountMinor: refundPreview.impact.refundAmountMinor,
        refundMethod: "cash",
        reason: reason.trim(),
        expectedCreditAvailableMinor: refundPreview.credit.availableCreditMinor,
        previewFingerprint: refundPreview.previewFingerprint,
        operationId: newClientId("refund"),
      });
      if (!result.ok) {
        setError(
          result.commitBlockers && result.commitBlockers.length > 0
            ? `${result.message} (${result.commitBlockers.join(", ")})`
            : result.message,
        );
        return;
      }
      setError(DEFERRED_REFUND_COMMIT_BLOCKED_UI_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  async function runResalePreview() {
    if (!window.polivoReturns || !selectedLot) {
      setError("Select a returned lot first.");
      return;
    }
    if (resaleBuyerId.trim().length === 0) {
      setError("Enter the new buyer id for the resale bill.");
      return;
    }
    const hundredths = parseReturnKgInput(resaleKg);
    if (hundredths === null) {
      setError("Enter a positive resale quantity with at most two decimal places.");
      return;
    }
    const price = parseMoneyRupeeInput(resalePrice);
    if (price === null) {
      setError("Enter a positive resale price per kg.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await window.polivoReturns.previewResale({
        sourceReturnLotId: selectedLot.returnLotId,
        buyerId: resaleBuyerId.trim(),
        vegetableId: selectedLot.vegetableId,
        resaleQuantityHundredths: hundredths,
        resaleUnitPricePerKgMinor: price,
        expectedAvailableHundredths: selectedLot.availableWeightHundredths,
      });
      if (!result.ok) {
        setError(result.message);
        setResalePreview(null);
        return;
      }
      const data = result.data as ResalePreviewResponse;
      setResalePreview(data);
      setInfo(data.finalizeBlockedMessage);
    } finally {
      setBusy(false);
    }
  }

  async function attemptResaleFinalize() {
    const gate = confirmResaleFinalizeGate({ preview: resalePreview, hostAvailable, signedIn });
    setError(gate.reason);
    if (!resalePreview || !window.polivoReturns) {
      return;
    }
    setBusy(true);
    try {
      const result = await window.polivoReturns.finalizeResale({
        sourceReturnLotId: resalePreview.lot.returnLotId,
        buyerId: resaleBuyerId.trim(),
        vegetableId: resalePreview.lot.vegetableId,
        resaleQuantityHundredths: resalePreview.impact.resaleQuantityHundredths,
        resaleUnitPricePerKgMinor: parseMoneyRupeeInput(resalePrice) ?? 0,
        expectedAvailableHundredths: resalePreview.lot.availableWeightHundredths,
        previewFingerprint: resalePreview.previewFingerprint,
        operationId: newClientId("resale"),
      });
      if (!result.ok) {
        setError(
          result.commitBlockers && result.commitBlockers.length > 0
            ? `${result.message} (${result.commitBlockers.join(", ")})`
            : result.message,
        );
        return;
      }
      setError(RESALE_FINALIZE_BLOCKED_UI_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  async function runDisposalPreview() {
    if (!window.polivoReturns || !selectedLot) {
      setError("Select a returned lot first.");
      return;
    }
    const hundredths = parseReturnKgInput(disposalKg);
    if (hundredths === null) {
      setError("Enter a positive disposal quantity with at most two decimal places.");
      return;
    }
    if (disposalReason.trim().length === 0) {
      setError("A disposal reason is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await window.polivoReturns.previewDisposal({
        returnLotId: selectedLot.returnLotId,
        disposalQuantityHundredths: hundredths,
        reason: disposalReason.trim(),
        expectedAvailableHundredths: selectedLot.availableWeightHundredths,
      });
      if (!result.ok) {
        setError(result.message);
        setDisposalPreview(null);
        return;
      }
      const data = result.data as DisposalPreviewResponse;
      setDisposalPreview(data);
      setInfo(data.commitBlockedMessage);
    } finally {
      setBusy(false);
    }
  }

  async function attemptDisposalConfirm() {
    const gate = confirmDisposalGate({ preview: disposalPreview, hostAvailable, signedIn });
    setError(gate.reason);
    if (!disposalPreview || !window.polivoReturns) {
      return;
    }
    setBusy(true);
    try {
      const result = await window.polivoReturns.commitDisposal({
        returnLotId: disposalPreview.lot.returnLotId,
        disposalQuantityHundredths: disposalPreview.impact.disposalQuantityHundredths,
        reason: disposalReason.trim(),
        expectedAvailableHundredths: disposalPreview.lot.availableWeightHundredths,
        previewFingerprint: disposalPreview.previewFingerprint,
        operationId: newClientId("disposal"),
      });
      if (!result.ok) {
        setError(
          result.commitBlockers && result.commitBlockers.length > 0
            ? `${result.message} (${result.commitBlockers.join(", ")})`
            : result.message,
        );
        return;
      }
      setError(DISPOSAL_COMMIT_BLOCKED_UI_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  const showReturnModes =
    layoutMode === "buyer_return" || layoutMode === "farmer_return" || layoutMode === "history";

  return (
    <div className={POPUP_VIEW}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="type-section">Returns &amp; Resale</h2>
          <p className="text-sm text-muted-foreground">
            Source-linked returns, deferred refunds, returned lots, resale, and disposal. Commits
            stay gated until Decisions 01/04/06/07.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              onOpenReports?.({
                invokingControlId: "returns-open-report",
                reportType: "return_register",
              })
            }
          >
            Return register
          </Button>
          <Button type="button" variant="outline" onClick={onRequestClose}>
            Close
          </Button>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Returns</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {info ? (
        <Alert>
          <AlertTitle>Notice</AlertTitle>
          <AlertDescription>{info}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)_14rem_auto] items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor={`${formId}-search`}>Search</Label>
          <Input
            id={`${formId}-search`}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Bill / Buyer / Farmer / Return Lot"
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void refreshForMode(layoutMode);
              }
            }}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${formId}-mode`}>Mode</Label>
          <select
            id={`${formId}-mode`}
            className="h-8 w-full rounded-sm border border-input bg-bg-surface px-2 text-sm"
            value={layoutMode}
            onChange={(event) => {
              const next = event.target.value as ReturnsLayoutMode;
              setLayoutMode(next);
              setPreview(null);
              setRefundPreview(null);
              setResalePreview(null);
              setDisposalPreview(null);
              setError(null);
              setInfo(null);
            }}
          >
            {(
              [
                "buyer_return",
                "farmer_return",
                "deferred_refund",
                "returned_lots",
                "resale",
                "disposal",
                "history",
              ] as const
            ).map((mode) => (
              <option key={mode} value={mode}>
                {returnsLayoutModeLabel(mode)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <Button type="button" onClick={() => void refreshForMode(layoutMode)} disabled={busy}>
            Search
          </Button>
          <Button type="button" variant="outline" onClick={onRequestClose}>
            Back
          </Button>
        </div>
      </div>

      {busy ? <LoadingState label="Loading…" /> : null}

      {showReturnModes ? (
        <>
          <div
            className={`${POPUP_COLUMNS} ${layoutMode === "history" ? "grid-cols-1" : "grid-cols-2"}`}
          >
            <div className={POPUP_COLUMN}>
              <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-bg-surface">
                <table className="min-w-full text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-state-neutral-bg">
                    <tr>
                      <th className="px-3 py-2 text-xs font-semibold text-muted-foreground">
                        Source Line
                      </th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground">
                        Sold
                      </th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground">
                        Returned
                      </th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground">
                        Available
                      </th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground">
                        Price
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sources.map((line) => {
                      const selectedRow = selected?.saleLineId === line.saleLineId;
                      return (
                        <tr
                          key={line.saleLineId}
                          className={selectedRow ? "bg-bg-selected" : "hover:bg-bg-selected/60"}
                          onClick={() => void selectLine(line)}
                        >
                          <td className="px-3 py-1.5">
                            <button
                              type="button"
                              className="text-left font-semibold underline-offset-2 hover:text-accent-primary hover:underline"
                            >
                              {sourceLineLabel(line)}
                            </button>
                            <div className="text-xs text-muted-foreground">
                              {line.eligibilityMessage}
                            </div>
                          </td>
                          <td className="px-3 py-1.5 text-right tabular-nums">
                            {formatReturnKg(line.soldWeightHundredths)}
                          </td>
                          <td className="px-3 py-1.5 text-right tabular-nums">
                            {formatReturnKg(line.previouslyReturnedHundredths)}
                          </td>
                          <td className="px-3 py-1.5 text-right tabular-nums">
                            {formatReturnKg(line.remainingReturnableHundredths)}
                          </td>
                          <td className="px-3 py-1.5 text-right tabular-nums">
                            {formatReturnMoney(line.originalUnitPricePerKgMinor)}/kg
                          </td>
                        </tr>
                      );
                    })}
                    {sources.length === 0 ? (
                      <tr>
                        <td className="px-3 py-4 text-muted-foreground" colSpan={5}>
                          No sources loaded.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              {history.length > 0 ? (
                <section className="space-y-2 rounded-lg border border-border p-3">
                  <h3 className="type-card-title">Return history for source</h3>
                  <ul className="max-h-28 space-y-1 overflow-y-auto text-sm">
                    {history.map((item) => (
                      <li key={item.returnId}>
                        {item.businessDate}: {formatReturnKg(item.returnedWeightHundredths)} —{" "}
                        {formatReturnMoney(item.grossReturnValueMinor)} ({item.reason})
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
            {layoutMode !== "history" ? (
              <ScrollPanel framed={false} className="pr-1">
                {selected ? (
                  <div className="space-y-3">
                    <section className="space-y-3 rounded-lg border border-border p-3">
                      <h3 className="type-card-title">Return entry</h3>
                      <p className="text-sm text-muted-foreground">
                        Vegetable: {selected.vegetableDisplayName ?? selected.vegetableCode ?? "—"}
                      </p>
                      <div className="space-y-1">
                        <Label htmlFor={`${formId}-qty`}>Return kg</Label>
                        <Input
                          id={`${formId}-qty`}
                          fieldSize="entry"
                          value={returnKg}
                          onChange={(event) => {
                            setReturnKg(event.target.value);
                            setPreview(null);
                          }}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`${formId}-reason`}>Return reason</Label>
                        <Textarea
                          id={`${formId}-reason`}
                          value={reason}
                          onChange={(event) => {
                            setReason(event.target.value);
                            setPreview(null);
                          }}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`${formId}-loss`}>Stall loss reason (if applicable)</Label>
                        <Textarea
                          id={`${formId}-loss`}
                          value={lossReason}
                          onChange={(event) => {
                            setLossReason(event.target.value);
                            setPreview(null);
                          }}
                        />
                      </div>
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={physicalReceived}
                          onChange={(event) => {
                            setPhysicalReceived(event.target.checked);
                            setPreview(null);
                          }}
                        />
                        Physical goods received
                      </label>
                      <fieldset className="space-y-2">
                        <legend className="text-sm font-medium">Excess treatment</legend>
                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="radio"
                            name={`${formId}-excess`}
                            checked={excessChoice === "refund_now"}
                            onChange={() => {
                              setExcessChoice("refund_now");
                              setPreview(null);
                            }}
                          />
                          Refund Now
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="radio"
                            name={`${formId}-excess`}
                            checked={excessChoice === "retain_credit"}
                            onChange={() => {
                              setExcessChoice("retain_credit");
                              setPreview(null);
                            }}
                          />
                          Keep as Buyer Credit
                        </label>
                      </fieldset>
                    </section>

                    <section className="space-y-3 rounded-lg border border-border p-3">
                      <h3 className="type-card-title">Impact preview</h3>
                      {preview ? (
                        <>
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div>
                              <div className="type-card-title">Buyer impact</div>
                              <p>
                                Return value:{" "}
                                {formatReturnMoney(preview.impact.grossReturnValueMinor)}
                              </p>
                              <p>
                                Debt reduction:{" "}
                                {formatReturnMoney(preview.impact.debtReductionMinor)}
                              </p>
                              <p>
                                Remaining outstanding:{" "}
                                {formatReturnMoney(preview.impact.remainingOutstandingMinor)}
                              </p>
                              <p>
                                <span className="type-label">Excess:</span>{" "}
                                <span className="type-figure">
                                  {formatReturnMoney(preview.impact.excessMinor)}
                                </span>
                              </p>
                              <p>
                                <span className="type-label">Packaging rent refunded:</span>{" "}
                                <span className="type-figure">{formatReturnMoney(0)}</span>
                              </p>
                              <p>
                                Excess choice: {excessChoiceLabel(preview.excessSettlementChoice)}
                              </p>
                            </div>
                            <div>
                              <div className="type-card-title">Farmer impact</div>
                              <p>
                                Commission reduction:{" "}
                                {formatReturnMoney(preview.impact.commissionReductionMinor)}
                              </p>
                              <p>
                                Entitlement portion:{" "}
                                {formatReturnMoney(preview.impact.farmerEntitlementPortionMinor)}
                              </p>
                              <p className="text-muted-foreground">
                                Existing payouts stay preserved. Stall-loss posting stays blocked.
                              </p>
                            </div>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {RETURN_RESALE_DEFERRED_MESSAGE}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Commit blockers: {preview.commitBlockers.join(", ")}
                          </p>
                        </>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          Run Preview Impact for authoritative buyer/farmer figures.
                        </p>
                      )}
                    </section>
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                    Select a source line to enter a return.
                  </p>
                )}
              </ScrollPanel>
            ) : null}
          </div>

          {layoutMode !== "history" ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={onRequestClose}>
                Back
              </Button>
              <Button type="button" onClick={() => void runPreview()} disabled={busy || !selected}>
                Preview Impact
              </Button>
              <Button
                type="button"
                disabled
                title={confirmReturnGate({ preview, hostAvailable, signedIn }).reason}
                onClick={() => void attemptConfirm()}
              >
                Confirm Return
              </Button>
            </div>
          ) : null}
        </>
      ) : null}

      {layoutMode === "deferred_refund" ? (
        <>
          <div className={`${POPUP_COLUMNS} grid-cols-2`}>
            <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-bg-surface">
              <table className="min-w-full text-left text-sm">
                <thead className="sticky top-0 z-10 bg-state-neutral-bg">
                  <tr>
                    <th className="px-3 py-2 text-xs font-semibold text-muted-foreground">Buyer</th>
                    <th className="px-3 py-2 text-xs font-semibold text-muted-foreground">
                      Original Bill
                    </th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground">
                      Credit
                    </th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground">
                      Used
                    </th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground">
                      Available
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {credits.map((credit) => {
                    const selectedRow = selectedCredit?.creditId === credit.creditId;
                    return (
                      <tr
                        key={credit.creditId}
                        className={selectedRow ? "bg-bg-selected" : "hover:bg-bg-selected/60"}
                        onClick={() => {
                          setSelectedCredit(credit);
                          setRefundPreview(null);
                        }}
                      >
                        <td className="px-3 py-1.5">{creditLabel(credit)}</td>
                        <td className="px-3 py-1.5">{credit.traderBillNumber ?? "—"}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatReturnMoney(credit.originalCreditMinor)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatReturnMoney(credit.appliedMinor + credit.refundedMinor)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatReturnMoney(credit.availableCreditMinor)}
                        </td>
                      </tr>
                    );
                  })}
                  {credits.length === 0 ? (
                    <tr>
                      <td className="px-3 py-4 text-muted-foreground" colSpan={5}>
                        No available return credits.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <ScrollPanel framed={false} className="pr-1">
              {selectedCredit ? (
                <section className="grid gap-3 rounded-lg border border-border p-3">
                  <div className="space-y-3">
                    <h3 className="type-card-title">Deferred refund (cash)</h3>
                    <div className="space-y-1">
                      <Label htmlFor={`${formId}-refund-amt`}>Refund amount (Rs.)</Label>
                      <Input
                        id={`${formId}-refund-amt`}
                        fieldSize="entry"
                        value={refundAmount}
                        onChange={(event) => {
                          setRefundAmount(event.target.value);
                          setRefundPreview(null);
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`${formId}-refund-reason`}>Reason</Label>
                      <Textarea
                        id={`${formId}-refund-reason`}
                        value={reason}
                        onChange={(event) => {
                          setReason(event.target.value);
                          setRefundPreview(null);
                        }}
                      />
                    </div>
                  </div>
                  <div className="space-y-2 text-sm">
                    <h3 className="type-card-title">Refund preview</h3>
                    {refundPreview ? (
                      <>
                        <p>
                          <span className="type-label">Refund:</span>{" "}
                          <span className="type-figure">
                            {formatReturnMoney(refundPreview.impact.refundAmountMinor)}
                          </span>
                        </p>
                        <p>
                          Remaining credit:{" "}
                          {formatReturnMoney(refundPreview.impact.remainingCreditMinor)}
                        </p>
                        <p>Method: cash</p>
                        <p className="text-xs text-muted-foreground">
                          Blockers: {refundPreview.commitBlockers.join(", ")}
                        </p>
                      </>
                    ) : (
                      <p className="text-muted-foreground">
                        Run Preview Refund for authoritative remaining credit.
                      </p>
                    )}
                  </div>
                </section>
              ) : (
                <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                  Select a return credit to prepare a refund.
                </p>
              )}
            </ScrollPanel>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => void runRefundPreview()}
              disabled={busy || !selectedCredit}
            >
              Preview Refund
            </Button>
            <Button
              type="button"
              disabled
              title={
                confirmDeferredRefundGate({ preview: refundPreview, hostAvailable, signedIn })
                  .reason
              }
              onClick={() => void attemptRefundConfirm()}
            >
              Confirm Refund
            </Button>
          </div>
        </>
      ) : null}

      {layoutMode === "returned_lots" || layoutMode === "resale" || layoutMode === "disposal" ? (
        <>
          <div className={`${POPUP_COLUMNS} grid-cols-2`}>
            <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-bg-surface">
              <table className="min-w-full text-left text-sm">
                <thead className="sticky top-0 z-10 bg-state-neutral-bg">
                  <tr>
                    <th className="px-3 py-2 text-xs font-semibold text-muted-foreground">Lot</th>
                    <th className="px-3 py-2 text-xs font-semibold text-muted-foreground">
                      Vegetable
                    </th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground">
                      Received
                    </th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground">
                      Sold
                    </th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground">
                      Disposed
                    </th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground">
                      Remaining
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lots.map((lot) => {
                    const selectedRow = selectedLot?.returnLotId === lot.returnLotId;
                    return (
                      <tr
                        key={lot.returnLotId}
                        className={selectedRow ? "bg-bg-selected" : "hover:bg-bg-selected/60"}
                        onClick={() => {
                          setSelectedLot(lot);
                          setResalePreview(null);
                          setDisposalPreview(null);
                        }}
                      >
                        <td className="px-3 py-1.5">{lotLabel(lot)}</td>
                        <td className="px-3 py-1.5">
                          {lot.vegetableDisplayName ?? lot.vegetableCode ?? "—"}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatReturnKg(lot.receivedWeightHundredths)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatReturnKg(lot.resoldWeightHundredths)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatReturnKg(lot.disposedWeightHundredths)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatReturnKg(lot.availableWeightHundredths)}
                        </td>
                      </tr>
                    );
                  })}
                  {lots.length === 0 ? (
                    <tr>
                      <td className="px-3 py-4 text-muted-foreground" colSpan={6}>
                        No returned lots.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <ScrollPanel framed={false} className="space-y-3 pr-1">
              {selectedLot ? (
                <section className="rounded-lg border border-border p-3 text-sm">
                  <h3 className="type-card-title">Selected lot</h3>
                  <p>Original sale line: {selectedLot.sourceSaleLineId}</p>
                  <p>Cost basis: {costBasisLabel(selectedLot.costBasisStatus)}</p>
                  <p>Profit / Loss: Not Yet Determined</p>
                  <p>Status: {selectedLot.presentationStatus}</p>
                </section>
              ) : null}

              {layoutMode === "resale" && selectedLot ? (
                <section className="grid gap-3 rounded-lg border border-border p-3">
                  <div className="space-y-3">
                    <h3 className="type-card-title">Resale Buyer Bill (Layout B mode)</h3>
                    <p className="text-xs text-muted-foreground">
                      Sale type: returned_stock_resale. Farmer entitlement is always zero.
                    </p>
                    <div className="space-y-1">
                      <Label htmlFor={`${formId}-buyer`}>New buyer id</Label>
                      <Input
                        id={`${formId}-buyer`}
                        value={resaleBuyerId}
                        onChange={(event) => {
                          setResaleBuyerId(event.target.value);
                          setResalePreview(null);
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`${formId}-resale-kg`}>Resale kg</Label>
                      <Input
                        id={`${formId}-resale-kg`}
                        fieldSize="entry"
                        value={resaleKg}
                        onChange={(event) => {
                          setResaleKg(event.target.value);
                          setResalePreview(null);
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`${formId}-resale-price`}>Price per kg (Rs.)</Label>
                      <Input
                        id={`${formId}-resale-price`}
                        fieldSize="entry"
                        value={resalePrice}
                        onChange={(event) => {
                          setResalePrice(event.target.value);
                          setResalePreview(null);
                        }}
                      />
                    </div>
                  </div>
                  <div className="space-y-2 text-sm">
                    <h3 className="type-card-title">Resale preview</h3>
                    {resalePreview ? (
                      <>
                        <p>
                          <span className="type-label">Proceeds:</span>{" "}
                          <span className="type-figure">
                            {formatReturnMoney(resalePreview.impact.resaleProceedsMinor)}
                          </span>
                        </p>
                        <p>
                          Remaining lot:{" "}
                          {formatReturnKg(resalePreview.impact.remainingLotAfterHundredths)}
                        </p>
                        <p>
                          <span className="type-label">Farmer entitlement:</span>{" "}
                          <span className="type-figure">{formatReturnMoney(0)}</span>
                        </p>
                        <p>P/L: Not Yet Determined</p>
                        <p className="text-xs text-muted-foreground">
                          Blockers: {resalePreview.commitBlockers.join(", ")}
                        </p>
                      </>
                    ) : (
                      <p className="text-muted-foreground">Run Preview Resale before Finish.</p>
                    )}
                  </div>
                </section>
              ) : null}

              {layoutMode === "disposal" && selectedLot ? (
                <section className="grid gap-3 rounded-lg border border-border p-3">
                  <div className="space-y-3">
                    <h3 className="type-card-title">Disposal</h3>
                    <div className="space-y-1">
                      <Label htmlFor={`${formId}-disposal-kg`}>Disposal kg</Label>
                      <Input
                        id={`${formId}-disposal-kg`}
                        fieldSize="entry"
                        value={disposalKg}
                        onChange={(event) => {
                          setDisposalKg(event.target.value);
                          setDisposalPreview(null);
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`${formId}-disposal-reason`}>Disposal reason</Label>
                      <Textarea
                        id={`${formId}-disposal-reason`}
                        value={disposalReason}
                        onChange={(event) => {
                          setDisposalReason(event.target.value);
                          setDisposalPreview(null);
                        }}
                      />
                    </div>
                  </div>
                  <div className="space-y-2 text-sm">
                    <h3 className="type-card-title">Disposal preview</h3>
                    {disposalPreview ? (
                      <>
                        <p>
                          Dispose:{" "}
                          {formatReturnKg(disposalPreview.impact.disposalQuantityHundredths)}
                        </p>
                        <p>
                          Remaining:{" "}
                          {formatReturnKg(disposalPreview.impact.remainingLotAfterHundredths)}
                        </p>
                        <p>Cost / loss posting: blocked until Decision 06</p>
                        <p className="text-xs text-muted-foreground">
                          Blockers: {disposalPreview.commitBlockers.join(", ")}
                        </p>
                      </>
                    ) : (
                      <p className="text-muted-foreground">Run Preview Disposal before Confirm.</p>
                    )}
                  </div>
                </section>
              ) : null}
              {!selectedLot ? (
                <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                  Select a returned lot to see its details.
                </p>
              ) : null}
            </ScrollPanel>
          </div>

          {layoutMode === "resale" ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => void runResalePreview()}
                disabled={busy || !selectedLot}
              >
                Preview Resale
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={
                  !selectedLot || resaleBuyerId.trim().length === 0 || !onRequestResaleBuyerBill
                }
                onClick={() => {
                  if (!selectedLot || !onRequestResaleBuyerBill) {
                    return;
                  }
                  const qty = parseReturnKgInput(resaleKg);
                  const price = parseMoneyRupeeInput(resalePrice);
                  if (qty === null || price === null) {
                    setError("Enter resale quantity and price before opening Layout B.");
                    return;
                  }
                  onRequestResaleBuyerBill({
                    returnLotId: selectedLot.returnLotId,
                    vegetableId: selectedLot.vegetableId,
                    buyerId: resaleBuyerId.trim(),
                    resaleQuantityHundredths: qty,
                    resaleUnitPricePerKgMinor: price,
                  });
                }}
              >
                Open Layout B
              </Button>
              <Button
                type="button"
                disabled
                title={
                  confirmResaleFinalizeGate({ preview: resalePreview, hostAvailable, signedIn })
                    .reason
                }
                onClick={() => void attemptResaleFinalize()}
              >
                Finish Resale
              </Button>
            </div>
          ) : null}

          {layoutMode === "disposal" ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => void runDisposalPreview()}
                disabled={busy || !selectedLot}
              >
                Preview Disposal
              </Button>
              <Button
                type="button"
                disabled
                title={
                  confirmDisposalGate({ preview: disposalPreview, hostAvailable, signedIn }).reason
                }
                onClick={() => void attemptDisposalConfirm()}
              >
                Confirm Disposal
              </Button>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
