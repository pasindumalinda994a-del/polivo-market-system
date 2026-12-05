import type { BillHistoryListItemDto, PaymentListItemDto } from "@polivo/contracts";

/** Document types Layout H can display from existing services. */
export type HistoryDocumentType =
  | "buyer_bill"
  | "farmer_bill"
  | "receipt"
  | "payout"
  | "reversal"
  | "all";

export type HistoryDocumentKind = "bill" | "payment";

export type HistoryListRow = {
  kind: HistoryDocumentKind;
  documentType: Exclude<HistoryDocumentType, "all">;
  id: string;
  number: string;
  partyId: string;
  partyCode: string;
  partyDisplayName: string;
  status: string;
  businessDate: string;
  amountMinor: number;
  billType?: "trader" | "farmer";
  saleId?: string | null;
  correctionStatus?: BillHistoryListItemDto["correctionStatus"];
  paymentStatus?: string | null;
  paymentDirection?: PaymentListItemDto["direction"];
  paymentStatusRaw?: PaymentListItemDto["status"];
  reversesPaymentId?: string | null;
};

export const MISSING_CORRECT_CAPABILITY_MESSAGE =
  "Missing bills.correct_finalized. Decision 01 must approve Billing Staff correction grants before this role can correct finalized bills.";

export const MISSING_CANCEL_CAPABILITY_MESSAGE =
  "Missing bills.cancel_finalized. Decision 01 must approve Billing Staff cancellation grants before this role can cancel finalized bills.";

export const MISSING_REVERSE_CAPABILITY_MESSAGE =
  "Missing payments.reverse. Decision 01 must approve Billing Staff reversal grants before this role can reverse payments.";

export const PHYSICAL_RETURN_BLOCKED_MESSAGE =
  "Select an active finalized buyer or farmer bill to open Layout R returns. Confirm Return stays blocked until Decisions 01/04/06/07.";

export const STALL_LOSS_BLOCKED_MESSAGE =
  "Stall-loss accounting for unrecoverable incorrect farmer payouts is not an approved contract. The original payout is preserved; this adjustment stays BLOCKED.";

export type HistoryActionCaps = {
  canCorrect: boolean;
  canCancel: boolean;
  canReverse: boolean;
  canReprint: boolean;
};

export type HistoryActionAvailability = {
  correct: { enabled: boolean; reason: string | null };
  cancel: { enabled: boolean; reason: string | null };
  reversePayment: { enabled: boolean; reason: string | null };
  reprint: { enabled: boolean; reason: string | null };
  physicalReturn: { enabled: boolean; reason: string };
};

export function billItemToHistoryRow(item: BillHistoryListItemDto): HistoryListRow {
  return {
    kind: "bill",
    documentType: item.billType === "trader" ? "buyer_bill" : "farmer_bill",
    id: item.billId,
    number: item.billNumber,
    partyId: item.partyId,
    partyCode: item.partyCode,
    partyDisplayName: item.partyDisplayName,
    status: item.correctionStatus === "active" ? item.documentStatus : item.correctionStatus,
    businessDate: item.businessDate,
    amountMinor: item.originalAmountMinor,
    billType: item.billType,
    saleId: item.saleId,
    correctionStatus: item.correctionStatus,
    paymentStatus: item.paymentStatus,
  };
}

export function paymentItemToHistoryRow(item: PaymentListItemDto): HistoryListRow {
  const isReversal = item.status === "reversed" || item.referenceNumber.startsWith("X-");
  const documentType: HistoryListRow["documentType"] = isReversal
    ? "reversal"
    : item.direction === "receive"
      ? "receipt"
      : "payout";
  return {
    kind: "payment",
    documentType,
    id: item.paymentId,
    number: item.referenceNumber,
    partyId: item.partyId,
    partyCode: item.partyCode,
    partyDisplayName: item.partyDisplayName,
    status: item.status,
    businessDate: item.businessDate,
    amountMinor: item.amountMinor,
    paymentDirection: item.direction,
    paymentStatusRaw: item.status,
  };
}

export function matchesDocumentTypeFilter(
  row: HistoryListRow,
  filter: HistoryDocumentType,
): boolean {
  if (filter === "all") {
    return true;
  }
  return row.documentType === filter;
}

export function matchesSearchQuery(row: HistoryListRow, query: string): boolean {
  const trimmed = query.trim().toLowerCase();
  if (trimmed.length === 0) {
    return true;
  }
  return (
    row.number.toLowerCase().includes(trimmed) ||
    row.partyCode.toLowerCase().includes(trimmed) ||
    row.partyDisplayName.toLowerCase().includes(trimmed)
  );
}

export function matchesDateRange(
  row: HistoryListRow,
  fromDate: string | null,
  toDate: string | null,
): boolean {
  if (fromDate && row.businessDate < fromDate) {
    return false;
  }
  if (toDate && row.businessDate > toDate) {
    return false;
  }
  return true;
}

export function filterHistoryRows(
  rows: readonly HistoryListRow[],
  options: {
    documentType: HistoryDocumentType;
    search: string;
    fromDate: string | null;
    toDate: string | null;
  },
): HistoryListRow[] {
  return rows.filter(
    (row) =>
      matchesDocumentTypeFilter(row, options.documentType) &&
      matchesSearchQuery(row, options.search) &&
      matchesDateRange(row, options.fromDate, options.toDate),
  );
}

export function documentTypeLabel(type: HistoryListRow["documentType"]): string {
  switch (type) {
    case "buyer_bill":
      return "Buyer Bill";
    case "farmer_bill":
      return "Farmer Bill";
    case "receipt":
      return "Receipt";
    case "payout":
      return "Payment";
    case "reversal":
      return "Reversal";
  }
}

export function resolveHistoryActions(
  row: HistoryListRow | null,
  caps: HistoryActionCaps,
): HistoryActionAvailability {
  if (!row) {
    return {
      correct: { enabled: false, reason: "Select a buyer bill to correct." },
      cancel: { enabled: false, reason: "Select a buyer bill to cancel." },
      reversePayment: { enabled: false, reason: "Select a posted payment to reverse." },
      reprint: { enabled: false, reason: "Select a document to reprint." },
      physicalReturn: { enabled: false, reason: PHYSICAL_RETURN_BLOCKED_MESSAGE },
    };
  }

  const isActiveTraderBill =
    row.kind === "bill" &&
    row.billType === "trader" &&
    row.correctionStatus === "active" &&
    Boolean(row.saleId);

  const isActiveFarmerBill =
    row.kind === "bill" && row.billType === "farmer" && row.correctionStatus === "active";

  const isPostedPayment =
    row.kind === "payment" &&
    row.paymentStatusRaw === "posted" &&
    row.documentType !== "reversal";

  const physicalReturn =
    isActiveTraderBill || isActiveFarmerBill
      ? { enabled: true, reason: "" }
      : { enabled: false, reason: PHYSICAL_RETURN_BLOCKED_MESSAGE };

  return {
    correct: isActiveTraderBill
      ? caps.canCorrect
        ? { enabled: true, reason: null }
        : { enabled: false, reason: MISSING_CORRECT_CAPABILITY_MESSAGE }
      : {
          enabled: false,
          reason:
            row.kind === "bill" && row.billType === "farmer"
              ? "Farmer bill field correction uses the buyer sale correction path. Open the linked buyer bill, or use Correct when a trader sale is selected."
              : "Only active finalized buyer bills support correction here.",
        },
    cancel: isActiveTraderBill
      ? caps.canCancel
        ? { enabled: true, reason: null }
        : { enabled: false, reason: MISSING_CANCEL_CAPABILITY_MESSAGE }
      : {
          enabled: false,
          reason: "Only active finalized buyer bills support cancellation here.",
        },
    reversePayment: isPostedPayment
      ? caps.canReverse
        ? { enabled: true, reason: null }
        : { enabled: false, reason: MISSING_REVERSE_CAPABILITY_MESSAGE }
      : {
          enabled: false,
          reason: "Only posted receipts or payouts can be reversed.",
        },
    reprint: caps.canReprint
      ? { enabled: true, reason: null }
      : {
          enabled: false,
          reason: "Missing documents.reprint capability.",
        },
    physicalReturn,
  };
}

export function formatHistoryMoney(paisa: number): string {
  return `Rs. ${(paisa / 100).toFixed(2)}`;
}

export function printDocumentKindForRow(
  row: HistoryListRow,
): "buyer_bill" | "farmer_bill" | "payment_receipt" {
  if (row.kind === "bill") {
    return row.billType === "trader" ? "buyer_bill" : "farmer_bill";
  }
  return "payment_receipt";
}
