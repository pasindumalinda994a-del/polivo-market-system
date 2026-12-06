import { useEffect, useId, useState } from "react";
import type {
  BillHistoryChainDetailDto,
  BillHistoryListItemDto,
  ListBillHistoryResponse,
  ListPaymentsResponse,
  PaymentListItemDto,
  PaymentRecordDto,
} from "@polivo/contracts";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  EmptyState,
  ErrorState,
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

import { AccountStatementPanel } from "../AccountStatementPanel";
import { PrintActions } from "../printing/PrintActions";
import { CorrectionReversalPopup } from "./CorrectionReversalPopup";
import type { CorrectionMode, CorrectionTarget } from "./correction-reversal";
import {
  billItemToHistoryRow,
  documentTypeLabel,
  filterHistoryRows,
  formatHistoryMoney,
  paymentItemToHistoryRow,
  printDocumentKindForRow,
  resolveHistoryActions,
  type HistoryDocumentType,
  type HistoryListRow,
} from "./history-documents";
import type { PopupContext } from "./popup-controller";
import { POPUP_COLUMN, POPUP_COLUMNS, POPUP_VIEW } from "./popup-layout";
import { ReturnsPopup } from "./ReturnsPopup";
import { historyReturnTarget } from "./returns";

export type HistoryDocumentsPopupProps = {
  context: PopupContext;
  hostAvailable: boolean;
  signedIn: boolean;
  canRead: boolean;
  canCorrect: boolean;
  canCancel: boolean;
  canReverse: boolean;
  canReprint: boolean;
  canViewAccounts: boolean;
  staffKey: string | null;
  onMutated: () => void;
  onRequestClose: () => void;
  onOpenReports?: (input: {
    reportType?: string | null;
    partyId?: string | null;
    statementPartyKind?: "farmer" | "trader" | null;
    invokingControlId: string;
  }) => void;
};

type HistoryView =
  | { kind: "browse" }
  | {
      kind: "correction";
      mode: CorrectionMode;
      target: CorrectionTarget;
    }
  | {
      kind: "statement";
      partyKind: "trader" | "farmer";
      partyId: string;
      partyLabel: string;
    }
  | { kind: "returns" };

export function HistoryDocumentsPopup({
  context,
  hostAvailable,
  signedIn,
  canRead,
  canCorrect,
  canCancel,
  canReverse,
  canReprint,
  canViewAccounts,
  staffKey,
  onMutated,
  onRequestClose,
  onOpenReports,
}: HistoryDocumentsPopupProps) {
  const formId = useId();
  const [view, setView] = useState<HistoryView>({ kind: "browse" });
  const [search, setSearch] = useState("");
  const [documentType, setDocumentType] = useState<HistoryDocumentType>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<HistoryListRow[]>([]);
  const [selected, setSelected] = useState<HistoryListRow | null>(null);
  const [detail, setDetail] = useState<BillHistoryChainDetailDto | null>(null);
  const [paymentDetail, setPaymentDetail] = useState<PaymentRecordDto | null>(null);
  const [reprintReason, setReprintReason] = useState("Requesting another copy");

  useEffect(() => {
    if (context.billId) {
      // Prefer focusing a bill when opened from a dashboard card.
      setSearch(context.billId);
    } else if (context.partyId) {
      setSearch(context.partyId);
    }
  }, [context.billId, context.partyId]);

  async function refreshList() {
    if (!window.polivoBillCorrections || !hostAvailable || !canRead || !signedIn) {
      return;
    }
    setLoading(true);
    setError(null);
    const billType =
      documentType === "buyer_bill"
        ? "trader"
        : documentType === "farmer_bill"
          ? "farmer"
          : undefined;
    const historyResult = await window.polivoBillCorrections.listHistory({
      billType,
      partyQuery: search.trim() || undefined,
      billNumber: search.trim().match(/^[TF]-/i) ? search.trim() : undefined,
      businessDateFrom: fromDate || undefined,
      businessDateTo: toDate || undefined,
      limit: 50,
    });
    let billRows: HistoryListRow[] = [];
    if (historyResult.ok && !historyResult.stale) {
      const data = historyResult.data as ListBillHistoryResponse;
      billRows = data.items.map((item: BillHistoryListItemDto) => billItemToHistoryRow(item));
    } else if (!historyResult.ok) {
      setError(historyResult.message);
      setLoading(false);
      return;
    }

    let paymentRows: HistoryListRow[] = [];
    if (
      window.polivoPayments &&
      (documentType === "all" ||
        documentType === "receipt" ||
        documentType === "payout" ||
        documentType === "reversal")
    ) {
      const paymentsResult = await window.polivoPayments.list({
        businessDateFrom: fromDate || undefined,
        businessDateTo: toDate || undefined,
        limit: 50,
      });
      if (paymentsResult.ok && !paymentsResult.stale) {
        const data = paymentsResult.data as ListPaymentsResponse;
        paymentRows = data.items.map((item: PaymentListItemDto) => paymentItemToHistoryRow(item));
      }
    }

    const merged = filterHistoryRows([...billRows, ...paymentRows], {
      documentType,
      search,
      fromDate: fromDate || null,
      toDate: toDate || null,
    }).sort((a, b) =>
      a.businessDate < b.businessDate ? 1 : a.businessDate > b.businessDate ? -1 : 0,
    );
    setRows(merged);
    setLoading(false);
  }

  useEffect(() => {
    void refreshList();
    // Initial load / session change only; Search button refreshes intentionally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, hostAvailable, canRead, staffKey]);

  async function openRow(row: HistoryListRow) {
    setSelected(row);
    setDetail(null);
    setPaymentDetail(null);
    setError(null);
    if (row.kind === "bill" && window.polivoBillCorrections && row.billType) {
      const result = await window.polivoBillCorrections.getDetail({
        billType: row.billType,
        billId: row.id,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setDetail(result.data as BillHistoryChainDetailDto);
      return;
    }
    if (row.kind === "payment" && window.polivoPayments) {
      const result = await window.polivoPayments.get(row.id);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setPaymentDetail(result.data as PaymentRecordDto);
    }
  }

  const actions = resolveHistoryActions(selected, {
    canCorrect,
    canCancel,
    canReverse,
    canReprint,
  });

  function openCorrection(mode: CorrectionMode) {
    if (!selected) {
      return;
    }
    if (mode === "payment_reversal" && selected.kind === "payment" && selected.paymentDirection) {
      setView({
        kind: "correction",
        mode,
        target: {
          kind: "payment",
          paymentId: selected.id,
          referenceNumber: selected.number,
          partyKind: selected.paymentDirection === "receive" ? "trader" : "farmer",
          partyId: selected.partyId,
          direction: selected.paymentDirection,
        },
      });
      return;
    }
    if (selected.kind === "bill" && selected.saleId && selected.billType === "trader") {
      setView({
        kind: "correction",
        mode,
        target: {
          kind: "sale",
          saleId: selected.saleId,
          billId: selected.id,
          billNumber: selected.number,
          sourceRevision: detail?.sourceRevision ?? 1,
          paymentStatus: selected.paymentStatus ?? null,
        },
      });
    }
  }

  function openStatement() {
    if (!selected || !canViewAccounts) {
      return;
    }
    setView({
      kind: "statement",
      partyKind:
        selected.billType === "farmer" || selected.paymentDirection === "pay" ? "farmer" : "trader",
      partyId: selected.partyId,
      partyLabel: `${selected.partyCode} · ${selected.partyDisplayName}`,
    });
  }

  if (!signedIn) {
    return (
      <EmptyState
        title="Sign in to review history"
        description="History and documents require an authorized staff session."
      />
    );
  }
  if (!hostAvailable) {
    return (
      <EmptyState
        title="Stall host unavailable"
        description="Reconnect to the stall service to load financial documents."
      />
    );
  }
  if (!canRead) {
    return (
      <EmptyState
        title="Permission required"
        description="Your session lacks bill history read capabilities."
      />
    );
  }

  if (view.kind === "correction") {
    return (
      <CorrectionReversalPopup
        mode={view.mode}
        target={view.target}
        hostAvailable={hostAvailable}
        signedIn={signedIn}
        canCorrect={canCorrect}
        canCancel={canCancel}
        canReverse={canReverse}
        staffKey={staffKey}
        onCompleted={() => {
          onMutated();
          setView({ kind: "browse" });
          void refreshList();
        }}
        onRequestClose={() => setView({ kind: "browse" })}
      />
    );
  }

  if (view.kind === "returns") {
    const returnTarget = historyReturnTarget(selected);
    return (
      <ReturnsPopup
        entry={returnTarget.entry ?? undefined}
        hostAvailable={hostAvailable}
        signedIn={signedIn}
        staffKey={staffKey}
        onRequestClose={() => setView({ kind: "browse" })}
      />
    );
  }

  if (view.kind === "statement") {
    return (
      <AccountStatementPanel
        fill
        partyKind={view.partyKind}
        partyId={view.partyId}
        partyLabel={view.partyLabel}
        hostAvailable={hostAvailable}
        signedIn={signedIn}
        canView={canViewAccounts}
        staffKey={staffKey}
        onClose={() => setView({ kind: "browse" })}
      />
    );
  }

  return (
    <div className={POPUP_VIEW} aria-label="History and documents">
      <header>
        <h3 className="type-section">History &amp; Documents</h3>
        <p className="text-sm text-muted-foreground">
          Search issued bills, receipts, payouts, and reversals. Corrections use Layout C; physical
          returns open Layout R with Confirm blocked until Decisions 01/04/06/07.
        </p>
      </header>

      <section className="grid grid-cols-6 items-end gap-3" aria-label="History filters">
        <div className="col-span-2 space-y-1">
          <Label htmlFor={`${formId}-search`}>Search</Label>
          <Input
            id={`${formId}-search`}
            value={search}
            placeholder="Bill number / short code / name"
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${formId}-from`}>From date</Label>
          <Input
            id={`${formId}-from`}
            type="date"
            value={fromDate}
            onChange={(event) => setFromDate(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${formId}-to`}>To date</Label>
          <Input
            id={`${formId}-to`}
            type="date"
            value={toDate}
            onChange={(event) => setToDate(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${formId}-type`}>Type</Label>
          <Select
            value={documentType}
            onValueChange={(value) => setDocumentType(value as HistoryDocumentType)}
          >
            <SelectTrigger id={`${formId}-type`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Documents</SelectItem>
              <SelectItem value="buyer_bill">Buyer Bill</SelectItem>
              <SelectItem value="farmer_bill">Farmer Bill</SelectItem>
              <SelectItem value="receipt">Receipt</SelectItem>
              <SelectItem value="payout">Payment</SelectItem>
              <SelectItem value="reversal">Reversal</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Button type="button" onClick={() => void refreshList()} disabled={loading}>
            Search
          </Button>
        </div>
      </section>

      {error ? <ErrorState title="History error" description={error} /> : null}
      {loading ? <LoadingState label="Loading documents" /> : null}

      <div className={`${POPUP_COLUMNS} grid-cols-2`}>
        <section className={POPUP_COLUMN} aria-label="Document list">
          {rows.length === 0 && !loading ? (
            <EmptyState
              title="No documents matched"
              description="Adjust filters or finalize a bill, then search again."
            />
          ) : (
            <TableContainer fill>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Number</TableHead>
                    <TableHead>Party</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={`${row.kind}:${row.id}`}>
                      <TableCell>
                        <button
                          type="button"
                          className="text-left font-semibold tabular-nums underline-offset-2 hover:text-accent-primary hover:underline"
                          onClick={() => void openRow(row)}
                        >
                          {row.number}
                        </button>
                      </TableCell>
                      <TableCell>
                        {row.partyCode} · {row.partyDisplayName}
                      </TableCell>
                      <TableCell>{documentTypeLabel(row.documentType)}</TableCell>
                      <TableCell className="text-muted-foreground">{row.status}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </section>

        <ScrollPanel
          framed={false}
          className="space-y-3 pr-1"
          aria-label="Document preview"
          role="region"
        >
          {!selected ? (
            <EmptyState
              title="Select a document"
              description="Open a row to preview original values, linked activity, and actions."
            />
          ) : (
            <>
              <Alert>
                <AlertTitle>
                  {documentTypeLabel(selected.documentType)} {selected.number}
                </AlertTitle>
                <AlertDescription>
                  {selected.partyCode} · {formatHistoryMoney(selected.amountMinor)} ·{" "}
                  {selected.businessDate} · {selected.status}
                </AlertDescription>
              </Alert>

              {detail ? (
                <div className="space-y-2 rounded-lg border border-border p-3 text-sm tabular-nums">
                  <p>
                    Original amount {formatHistoryMoney(detail.originalAmountMinor)} · Document{" "}
                    {detail.documentStatus} · Correction {detail.correctionStatus}
                    {detail.paymentStatus ? ` · Payment ${detail.paymentStatus}` : ""}
                  </p>
                  <div>
                    <h4 className="type-card-title">Linked activity / audit</h4>
                    <ul className="space-y-1 text-muted-foreground">
                      {detail.activity.map((item) => (
                        <li key={`${item.kind}:${item.at}:${item.referenceId ?? ""}`}>
                          {item.at.slice(0, 19)} — {item.label}
                          {item.referenceId ? ` (${item.referenceId.slice(0, 8)})` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                  {detail.replacementTraderBillId ? (
                    <p>Replacement bill id {detail.replacementTraderBillId}</p>
                  ) : null}
                </div>
              ) : null}

              {paymentDetail ? (
                <div className="space-y-1 rounded-lg border border-border p-3 text-sm tabular-nums">
                  <p>
                    Amount {formatHistoryMoney(paymentDetail.amountMinor)} · Allocated{" "}
                    {formatHistoryMoney(paymentDetail.allocatedTotalMinor)} · Unapplied{" "}
                    {formatHistoryMoney(paymentDetail.unappliedAmountMinor)}
                  </p>
                  {paymentDetail.reversesPaymentId ? (
                    <p>Reverses payment {paymentDetail.reversesPaymentId}</p>
                  ) : null}
                  {paymentDetail.allocations.length > 0 ? (
                    <div>
                      <h4 className="type-card-title">Allocations</h4>
                      <ul>
                        {paymentDetail.allocations.map((allocation) => (
                          <li key={allocation.allocationId}>
                            {allocation.obligationKind} {allocation.targetId.slice(0, 8)} ·{" "}
                            {formatHistoryMoney(allocation.appliedAmountMinor)} ·{" "}
                            {allocation.status}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="space-y-1">
                <Label htmlFor={`${formId}-reprint-reason`}>Reprint reason</Label>
                <Input
                  id={`${formId}-reprint-reason`}
                  value={reprintReason}
                  onChange={(event) => setReprintReason(event.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Print status is independent of financial settlement.
                </p>
              </div>

              {canReprint ? (
                <PrintActions
                  documentKind={printDocumentKindForRow(selected)}
                  documentId={selected.id}
                />
              ) : (
                <p className="text-sm text-muted-foreground">{actions.reprint.reason}</p>
              )}

              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={onRequestClose}>
                  Close
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    onOpenReports?.({
                      invokingControlId: "history-open-reports",
                      reportType: "corrections_reversals",
                      partyId: context.partyId,
                    })
                  }
                >
                  Open report
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!actions.physicalReturn.enabled}
                  title={actions.physicalReturn.enabled ? undefined : actions.physicalReturn.reason}
                  onClick={() => setView({ kind: "returns" })}
                >
                  Return
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!actions.correct.enabled}
                  title={actions.correct.reason ?? undefined}
                  onClick={() =>
                    openCorrection(
                      selected.documentType === "buyer_bill"
                        ? "buyer_correction"
                        : "farmer_correction",
                    )
                  }
                >
                  Correct
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!actions.cancel.enabled}
                  title={actions.cancel.reason ?? undefined}
                  onClick={() => openCorrection("bill_cancellation")}
                >
                  Cancel Bill
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!actions.reversePayment.enabled}
                  title={actions.reversePayment.reason ?? undefined}
                  onClick={() => openCorrection("payment_reversal")}
                >
                  Reverse Payment
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!canViewAccounts || !selected}
                  onClick={openStatement}
                >
                  Statement
                </Button>
              </div>
            </>
          )}
        </ScrollPanel>
      </div>
    </div>
  );
}
