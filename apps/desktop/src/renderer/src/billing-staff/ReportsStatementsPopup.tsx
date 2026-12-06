import { useEffect, useRef, useState } from "react";
import { reportResponseSchema, type ReportResponse } from "@polivo/contracts";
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
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@polivo/ui";

import { AccountStatementPanel } from "../AccountStatementPanel";
import { POPUP_VIEW } from "./popup-layout";
import {
  expenseConfirmAllowed,
  filtersMatch,
  layoutReportStatus,
  reportGroupLabel,
  type ReportFilterDraft,
} from "./reports-statements";

type CatalogItem = {
  reportType: string;
  title: string;
  description: string;
  dateModel: string;
  supportedFilters: string[];
  available: boolean;
  unavailableReason: string | null;
};

type Props = {
  canViewReports: boolean;
  canExport: boolean;
  canViewAccounts: boolean;
  hostAvailable: boolean;
  signedIn: boolean;
  staffKey: string | null;
  reportType: string | null;
  partyId: string | null;
  statementPartyKind: "farmer" | "trader" | null;
  onRequestClose: () => void;
};

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function blankFilters(reportType: string): ReportFilterDraft {
  const today = todayUtc();
  return {
    reportType,
    fromBusinessDate: today,
    toBusinessDate: today,
    asOfBusinessDate: today,
    farmerId: "",
    buyerId: "",
    vegetableId: "",
    sort: "business_date_desc",
  };
}

function metricText(metrics: Record<string, number | null>): string {
  return Object.entries(metrics)
    .filter(([, value]) => value !== null)
    .map(([key, value]) => `${key}: ${value}`)
    .join(", ");
}

type ReportsTab = "report" | "statement" | "expense";

export function ReportsStatementsPopup({
  canViewReports,
  canExport,
  canViewAccounts,
  hostAvailable,
  signedIn,
  staffKey,
  reportType,
  partyId,
  statementPartyKind,
  onRequestClose,
}: Props) {
  const requestGen = useRef(0);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [draft, setDraft] = useState<ReportFilterDraft>(() =>
    blankFilters(reportType ?? "sales_summary"),
  );
  const [applied, setApplied] = useState<ReportFilterDraft | null>(null);
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRef, setSelectedRef] = useState<string | null>(null);
  const [expenseDate, setExpenseDate] = useState(todayUtc());
  const [expenseDescription, setExpenseDescription] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseMethod, setExpenseMethod] = useState<"cash" | "bank_transfer">("cash");
  const [expenseMessage, setExpenseMessage] = useState<string | null>(null);
  const statementAvailable = Boolean(canViewAccounts && partyId && statementPartyKind);
  const [tab, setTab] = useState<ReportsTab>(() =>
    !canViewReports && statementAvailable ? "statement" : "report",
  );

  useEffect(() => {
    if (!canViewReports || !hostAvailable || !signedIn) return;
    const generation = ++requestGen.current;
    void window.polivoReports?.catalog().then((result) => {
      if (generation !== requestGen.current || !result?.ok) return;
      const items = (result.data as { items?: CatalogItem[] }).items ?? [];
      setCatalog(items.filter((item) => item.available));
    });
  }, [canViewReports, hostAvailable, signedIn]);

  const selected = catalog.find((item) => item.reportType === draft.reportType) ?? null;
  const stale = applied !== null && !filtersMatch(applied, draft);
  const status = layoutReportStatus({
    failed,
    applied,
    draft,
    emptyReason: report?.emptyReason ?? null,
    limitations: report?.limitations ?? [],
  });
  const exportAllowed = canExport && report !== null && !stale && !failed;

  function patch(partial: Partial<ReportFilterDraft>) {
    setDraft((current) => ({ ...current, ...partial }));
  }

  async function applyReport() {
    if (!canViewReports) return;
    const generation = ++requestGen.current;
    setLoading(true);
    setFailed(false);
    setError(null);
    const filters: Record<string, string> = {};
    if (selected?.dateModel === "outstanding_as_of") {
      filters.asOfBusinessDate = draft.asOfBusinessDate;
    } else {
      filters.fromBusinessDate = draft.fromBusinessDate;
      filters.toBusinessDate = draft.toBusinessDate;
    }
    if (draft.farmerId) filters.farmerId = draft.farmerId;
    if (draft.buyerId) filters.buyerId = draft.buyerId;
    if (draft.vegetableId) filters.vegetableId = draft.vegetableId;
    if (draft.sort) filters.sort = draft.sort;
    const result = await window.polivoReports?.run({ reportType: draft.reportType, filters });
    if (generation !== requestGen.current) return;
    setLoading(false);
    if (!result || !result.ok) {
      setFailed(true);
      setReport(null);
      setError(result?.message ?? "Report query failed.");
      return;
    }
    const parsed = reportResponseSchema.safeParse(result.data);
    if (!parsed.success) {
      setFailed(true);
      setReport(null);
      setError("Report response did not match the contract.");
      return;
    }
    setApplied(draft);
    setReport(parsed.data);
    setSelectedRef(null);
  }

  function resetFilters() {
    setDraft(blankFilters(draft.reportType));
    setApplied(null);
    setReport(null);
    setFailed(false);
    setError(null);
    setSelectedRef(null);
  }

  async function exportReport(format: "csv" | "pdf") {
    if (!exportAllowed || !report) return;
    const created = await window.polivoReports?.createExport(
      {
        reportType: report.reportType,
        format,
        filters: report.normalizedFilters,
        snapshotToken: report.snapshot.snapshotToken,
      },
      `report-export-${report.snapshot.snapshotToken}-${format}`,
    );
    if (!created?.ok) {
      setError(created?.message ?? "Export failed.");
      return;
    }
    const job = created.data as { job?: { exportJobId?: string } };
    const exportJobId = job.job?.exportJobId;
    if (!exportJobId) {
      setError("Export job was not returned.");
      return;
    }
    const saved = await window.polivoReports?.saveExport({ exportJobId });
    if (!saved?.ok) setError(saved?.message ?? "Export save failed.");
  }

  async function previewExpense() {
    const amount = Number(expenseAmount);
    const amountMinor = Number.isFinite(amount) ? Math.round(amount * 100) : 0;
    const result = await window.polivoExpenses?.preview({
      workingDate: expenseDate,
      description: expenseDescription,
      amountMinor,
      paymentMethod: expenseMethod,
    });
    if (!result) {
      setExpenseMessage("Expense preview is unavailable.");
      return;
    }
    if (!result.ok) {
      setExpenseMessage(result.message);
      return;
    }
    const preview = result.data as {
      message?: string;
      accountingStatus?: string;
      amountMinor?: number;
    };
    setExpenseMessage(
      `${preview.message ?? "Blocked"} Amount Rs.${((preview.amountMinor ?? 0) / 100).toFixed(2)}. Status: ${preview.accountingStatus ?? "blocked"}. Cash and bank balances were not changed.`,
    );
  }

  const supports = new Set(selected?.supportedFilters ?? []);

  return (
    <Tabs value={tab} onValueChange={(value) => setTab(value as ReportsTab)} className={POPUP_VIEW}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="type-section">Reports and statements</h2>
          <p className="text-sm text-muted-foreground">
            Local stall service. The dashboard stays open behind this popup.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <TabsList>
            <TabsTrigger value="report">Report</TabsTrigger>
            {statementAvailable ? <TabsTrigger value="statement">Statement</TabsTrigger> : null}
            <TabsTrigger value="expense">Daily expense</TabsTrigger>
          </TabsList>
          <Button type="button" variant="outline" onClick={onRequestClose}>
            Close
          </Button>
        </div>
      </div>

      <TabsContent
        value="report"
        forceMount
        className={`${POPUP_VIEW} mt-0 data-[state=inactive]:hidden`}
      >
        {!canViewReports ? (
          <EmptyState
            title="No authorized reports"
            description="This session can open statements when account viewing is allowed. Financial report totals stay hidden without reports.view_financial."
          />
        ) : (
          <>
            <div className="grid grid-cols-4 gap-3">
              <div className="col-span-2">
                <Label htmlFor="layout-q-report">Report</Label>
                <Select
                  value={draft.reportType}
                  onValueChange={(value) => patch({ reportType: value })}
                >
                  <SelectTrigger id="layout-q-report">
                    <SelectValue placeholder="Select a report" />
                  </SelectTrigger>
                  <SelectContent>
                    {catalog.map((item) => (
                      <SelectItem key={item.reportType} value={item.reportType}>
                        {reportGroupLabel(item.reportType)} — {item.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {selected?.dateModel === "outstanding_as_of" ? (
                <div>
                  <Label htmlFor="layout-q-asof">As of</Label>
                  <Input
                    id="layout-q-asof"
                    type="date"
                    value={draft.asOfBusinessDate}
                    onChange={(event) => patch({ asOfBusinessDate: event.target.value })}
                  />
                </div>
              ) : (
                <>
                  <div>
                    <Label htmlFor="layout-q-from">From</Label>
                    <Input
                      id="layout-q-from"
                      type="date"
                      value={draft.fromBusinessDate}
                      onChange={(event) => patch({ fromBusinessDate: event.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="layout-q-to">To</Label>
                    <Input
                      id="layout-q-to"
                      type="date"
                      value={draft.toBusinessDate}
                      onChange={(event) => patch({ toBusinessDate: event.target.value })}
                    />
                  </div>
                </>
              )}
              {supports.has("buyerId") ? (
                <div>
                  <Label htmlFor="layout-q-buyer">Buyer</Label>
                  <Input
                    id="layout-q-buyer"
                    value={draft.buyerId}
                    onChange={(event) => patch({ buyerId: event.target.value })}
                  />
                </div>
              ) : null}
              {supports.has("farmerId") ? (
                <div>
                  <Label htmlFor="layout-q-farmer">Farmer</Label>
                  <Input
                    id="layout-q-farmer"
                    value={draft.farmerId}
                    onChange={(event) => patch({ farmerId: event.target.value })}
                  />
                </div>
              ) : null}
              {supports.has("vegetableId") ? (
                <div>
                  <Label htmlFor="layout-q-vegetable">Vegetable</Label>
                  <Input
                    id="layout-q-vegetable"
                    value={draft.vegetableId}
                    onChange={(event) => patch({ vegetableId: event.target.value })}
                  />
                </div>
              ) : null}
            </div>
            <p className="type-meta">
              Source: Local stall service. Cutoff:{" "}
              {report?.snapshot.recordingCutoffAt ?? "Not applied"}. Result: {status}.
            </p>
            {selected?.description ? (
              <p className="text-sm text-muted-foreground">{selected.description}</p>
            ) : null}
            {report?.limitations.map((line) => (
              <p key={line} className="text-sm text-muted-foreground">
                {line}
              </p>
            ))}
            {loading ? <LoadingState label="Loading report" /> : null}
            {failed && error ? (
              <ErrorState title="Report query failed" description={error} />
            ) : null}
            {report && !failed && report.rows.length === 0 ? (
              <EmptyState
                title={
                  report.emptyReason === "no_activity"
                    ? "No matching committed records"
                    : "Report unavailable"
                }
                description={report.limitations[0] ?? "No rows were returned."}
              />
            ) : null}
            {report && report.rows.length > 0 ? (
              <TableContainer fill>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Values</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.rows.map((row) => (
                      <TableRow key={row.rowId}>
                        <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                          {row.businessDate ?? ""}
                        </TableCell>
                        <TableCell className="font-medium">{row.label}</TableCell>
                        <TableCell>
                          {row.sourceRef ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              onClick={() => setSelectedRef(row.sourceRef)}
                            >
                              {row.sourceRef}
                            </Button>
                          ) : null}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {metricText(row.metrics)}
                          {row.notes ? ` ${row.notes}` : ""}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : null}
            {selectedRef ? <p className="text-sm">Selected source: {selectedRef}</p> : null}
            {report ? (
              <p className="rounded-lg border border-border bg-state-neutral-bg/60 px-3 py-2 text-sm font-medium tabular-nums">
                Summary: {metricText(report.summary) || "No numeric summary"}. Rows:{" "}
                {report.rowCountEstimate ?? report.rows.length}.
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={resetFilters}>
                Reset
              </Button>
              <Button type="button" onClick={() => void applyReport()} disabled={loading}>
                Apply
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!exportAllowed}
                onClick={() => void exportReport("pdf")}
              >
                Print
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!exportAllowed}
                onClick={() => void exportReport("csv")}
              >
                Export
              </Button>
            </div>
          </>
        )}
      </TabsContent>

      {canViewAccounts && partyId && statementPartyKind ? (
        <TabsContent
          value="statement"
          forceMount
          className={`${POPUP_VIEW} mt-0 data-[state=inactive]:hidden`}
        >
          <AccountStatementPanel
            fill
            partyKind={statementPartyKind}
            partyId={partyId}
            partyLabel={statementPartyKind === "farmer" ? "Farmer" : "Buyer"}
            hostAvailable={hostAvailable}
            signedIn={signedIn}
            canView={canViewAccounts}
            staffKey={staffKey}
            onClose={onRequestClose}
          />
        </TabsContent>
      ) : null}

      <TabsContent
        value="expense"
        forceMount
        className={`${POPUP_VIEW} mt-0 data-[state=inactive]:hidden`}
      >
        <section className="rounded-lg border border-border p-4">
          <h3 className="type-card-title">Daily expense entry</h3>
          <p className="text-sm text-muted-foreground">
            Confirm and Save stays disabled. Report viewing does not grant expense posting.
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div>
              <Label htmlFor="expense-date">Date</Label>
              <Input
                id="expense-date"
                type="date"
                value={expenseDate}
                onChange={(event) => setExpenseDate(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="expense-description">Description</Label>
              <Input
                id="expense-description"
                value={expenseDescription}
                onChange={(event) => setExpenseDescription(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="expense-amount">Amount (Rs.)</Label>
              <Input
                id="expense-amount"
                value={expenseAmount}
                onChange={(event) => setExpenseAmount(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="expense-method">Payment method</Label>
              <Select
                value={expenseMethod}
                onValueChange={(value) => setExpenseMethod(value as "cash" | "bank_transfer")}
              >
                <SelectTrigger id="expense-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="bank_transfer">Bank transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {expenseMessage ? (
            <Alert className="mt-3">
              <AlertTitle>Accounting status: Blocked</AlertTitle>
              <AlertDescription>{expenseMessage}</AlertDescription>
            </Alert>
          ) : null}
          <div className="mt-3 flex gap-2">
            <Button type="button" variant="outline" onClick={() => void previewExpense()}>
              Preview
            </Button>
            <Button
              type="button"
              disabled={expenseConfirmAllowed()}
              title="Expense posting is blocked until Decisions 01 and 07 are approved."
            >
              Confirm and Save
            </Button>
          </div>
        </section>
      </TabsContent>
    </Tabs>
  );
}
