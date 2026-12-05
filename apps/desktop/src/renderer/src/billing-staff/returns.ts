import type {
  DeferredRefundPreviewResponse,
  DisposalPreviewResponse,
  ExcessSettlementChoiceDto,
  ResalePreviewResponse,
  ReturnCreditItemDto,
  ReturnLotDetailDto,
  ReturnModeDto,
  ReturnPreviewResponse,
  ReturnSourceLineDto,
} from "@polivo/contracts";

export const RETURN_COMMIT_BLOCKED_UI_MESSAGE =
  "Confirm Return stays blocked until Decisions 01, 04, 06, and 07 are resolved. Preview Impact remains available.";

export const DEFERRED_REFUND_COMMIT_BLOCKED_UI_MESSAGE =
  "Confirm Refund stays blocked until Decisions 01 and 07 are resolved. Credit lookup and Preview remain available.";

export const RESALE_FINALIZE_BLOCKED_UI_MESSAGE =
  "Resale Finish stays blocked until Decisions 01 and 06 are resolved. Lot lookup and Preview remain available.";

export const DISPOSAL_COMMIT_BLOCKED_UI_MESSAGE =
  "Confirm Disposal stays blocked until Decisions 01 and 06 are resolved. Lot lookup and Preview remain available.";

/** @deprecated Phase 43K modes are live; kept for older copy paths. */
export const RETURN_RESALE_DEFERRED_MESSAGE =
  "Use Returned Lots / Resale / Disposal modes for Phase 43K workflows. Financial commits stay gated.";

export type ReturnsLayoutMode =
  | "buyer_return"
  | "farmer_return"
  | "deferred_refund"
  | "returned_lots"
  | "resale"
  | "disposal"
  | "history";

export function returnsLayoutModeLabel(mode: ReturnsLayoutMode): string {
  switch (mode) {
    case "buyer_return":
      return "Buyer Return";
    case "farmer_return":
      return "Farmer Return";
    case "deferred_refund":
      return "Deferred Refund";
    case "returned_lots":
      return "Returned Lots";
    case "resale":
      return "Resale";
    case "disposal":
      return "Disposal";
    case "history":
      return "History";
  }
}

export function returnModeFromLayout(mode: ReturnsLayoutMode): ReturnModeDto {
  return mode === "farmer_return" ? "farmer" : "buyer";
}

export type ReturnsEntryContext = {
  returnMode: ReturnModeDto;
  saleLineId: string | null;
  saleId: string | null;
  billId: string | null;
  billNumber: string | null;
  partyId: string | null;
};

export function defaultReturnsEntry(partial?: Partial<ReturnsEntryContext>): ReturnsEntryContext {
  return {
    returnMode: partial?.returnMode ?? "buyer",
    saleLineId: partial?.saleLineId ?? null,
    saleId: partial?.saleId ?? null,
    billId: partial?.billId ?? null,
    billNumber: partial?.billNumber ?? null,
    partyId: partial?.partyId ?? null,
  };
}

export function formatReturnKg(hundredths: number): string {
  return `${(hundredths / 100).toFixed(2)} kg`;
}

export function parseReturnKgInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }
  const [whole, fraction = ""] = trimmed.split(".");
  const hundredths = Number(whole) * 100 + Number(fraction.padEnd(2, "0") || "0");
  if (!Number.isSafeInteger(hundredths) || hundredths <= 0) {
    return null;
  }
  return hundredths;
}

export function formatReturnMoney(paisa: number): string {
  return `Rs. ${(paisa / 100).toFixed(2)}`;
}

export function sourceLineLabel(line: ReturnSourceLineDto): string {
  const bill = line.traderBillNumber ?? line.farmerBillNumber ?? line.saleId.slice(0, 8);
  const veg = line.vegetableDisplayName ?? line.vegetableCode ?? "Line";
  return `${bill} / ${veg}`;
}

export function canSelectSourceLine(line: ReturnSourceLineDto): boolean {
  return line.eligibilityCode === "allowed" && line.remainingReturnableHundredths > 0;
}

export function confirmReturnGate(input: {
  preview: ReturnPreviewResponse | null;
  hostAvailable: boolean;
  signedIn: boolean;
}): { allowed: false; reason: string } {
  if (!input.hostAvailable) {
    return { allowed: false, reason: "Host connection is required for return posting." };
  }
  if (!input.signedIn) {
    return { allowed: false, reason: "Staff session required." };
  }
  if (!input.preview) {
    return { allowed: false, reason: "Run Preview Impact before confirming." };
  }
  return { allowed: false, reason: RETURN_COMMIT_BLOCKED_UI_MESSAGE };
}

export function confirmDeferredRefundGate(input: {
  preview: DeferredRefundPreviewResponse | null;
  hostAvailable: boolean;
  signedIn: boolean;
}): { allowed: false; reason: string } {
  if (!input.hostAvailable) {
    return { allowed: false, reason: "Host connection is required for refund posting." };
  }
  if (!input.signedIn) {
    return { allowed: false, reason: "Staff session required." };
  }
  if (!input.preview) {
    return { allowed: false, reason: "Run Preview Refund before confirming." };
  }
  return { allowed: false, reason: DEFERRED_REFUND_COMMIT_BLOCKED_UI_MESSAGE };
}

export function confirmResaleFinalizeGate(input: {
  preview: ResalePreviewResponse | null;
  hostAvailable: boolean;
  signedIn: boolean;
}): { allowed: false; reason: string } {
  if (!input.hostAvailable) {
    return { allowed: false, reason: "Host connection is required for resale finalization." };
  }
  if (!input.signedIn) {
    return { allowed: false, reason: "Staff session required." };
  }
  if (!input.preview) {
    return { allowed: false, reason: "Run Preview Resale before finishing." };
  }
  return { allowed: false, reason: RESALE_FINALIZE_BLOCKED_UI_MESSAGE };
}

export function confirmDisposalGate(input: {
  preview: DisposalPreviewResponse | null;
  hostAvailable: boolean;
  signedIn: boolean;
}): { allowed: false; reason: string } {
  if (!input.hostAvailable) {
    return { allowed: false, reason: "Host connection is required for disposal posting." };
  }
  if (!input.signedIn) {
    return { allowed: false, reason: "Staff session required." };
  }
  if (!input.preview) {
    return { allowed: false, reason: "Run Preview Disposal before confirming." };
  }
  return { allowed: false, reason: DISPOSAL_COMMIT_BLOCKED_UI_MESSAGE };
}

export function lotLabel(lot: ReturnLotDetailDto): string {
  const veg = lot.vegetableDisplayName ?? lot.vegetableCode ?? "Lot";
  const bill = lot.traderBillNumber ?? lot.sourceSaleLineId.slice(0, 8);
  return `${lot.returnLotId.slice(0, 8)} / ${veg} / ${bill}`;
}

export function creditLabel(credit: ReturnCreditItemDto): string {
  const buyer = credit.traderDisplayName ?? credit.traderCode ?? credit.traderId.slice(0, 8);
  const bill = credit.traderBillNumber ?? "—";
  return `${buyer} / ${bill}`;
}

export function costBasisLabel(status: ReturnLotDetailDto["costBasisStatus"]): string {
  if (status === "approved") {
    return "Approved";
  }
  if (status === "unresolved") {
    return "Unresolved";
  }
  return "Not Yet Determined";
}

export function parseMoneyRupeeInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }
  const [whole, fraction = ""] = trimmed.split(".");
  const paisa = Number(whole) * 100 + Number(fraction.padEnd(2, "0") || "0");
  if (!Number.isSafeInteger(paisa) || paisa <= 0) {
    return null;
  }
  return paisa;
}

export function excessChoiceLabel(choice: ExcessSettlementChoiceDto | null): string {
  if (choice === "refund_now") {
    return "Refund Now";
  }
  if (choice === "retain_credit") {
    return "Keep as Buyer Credit";
  }
  return "Not required";
}

export function historyReturnTarget(row: {
  kind: "bill" | "payment";
  billType?: "trader" | "farmer";
  saleId?: string | null;
  id: string;
  number: string;
  partyId: string;
  correctionStatus?: string | null;
} | null): { enabled: boolean; reason: string; entry: ReturnsEntryContext | null } {
  if (!row || row.kind !== "bill") {
    return {
      enabled: false,
      reason: "Select an active finalized buyer or farmer bill to open returns.",
      entry: null,
    };
  }
  if (row.correctionStatus && row.correctionStatus !== "active") {
    return {
      enabled: false,
      reason: "Only active finalized bills can open return search.",
      entry: null,
    };
  }
  if (row.billType === "trader" && !row.saleId) {
    return {
      enabled: false,
      reason: "Buyer bill is missing its sale reference.",
      entry: null,
    };
  }
  return {
    enabled: true,
    reason: "",
    entry: defaultReturnsEntry({
      returnMode: row.billType === "farmer" ? "farmer" : "buyer",
      saleId: row.saleId ?? null,
      billId: row.id,
      billNumber: row.number,
      partyId: row.partyId,
    }),
  };
}
