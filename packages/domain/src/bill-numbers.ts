import { DomainError } from "./money.js";

export type BillType = "farmer" | "trader";
export type PaymentReferenceType = "receipt" | "payout";

const FARMER_PREFIX = "F-";
const TRADER_PREFIX = "T-";
const RECEIPT_PREFIX = "R-";
const PAYOUT_PREFIX = "P-";
const DRAFT_PREFIX = "D-";
const DRAFT_PAD_WIDTH = 5;
const DRAFT_SEQUENCE_MIN = 1;
const DRAFT_REFERENCE_PATTERN = /^D-(\d{5,})$/;

export function formatBillNumber(type: BillType, sequence: number): string {
  if (!Number.isSafeInteger(sequence) || sequence < 0) {
    throw new DomainError("INVALID_SEQUENCE", "Bill sequence must be a non-negative safe integer");
  }
  const prefix = type === "farmer" ? FARMER_PREFIX : TRADER_PREFIX;
  return `${prefix}${sequence}`;
}

export function isFarmerBillNumber(value: string): boolean {
  return /^F-\d+$/.test(value);
}

export function isTraderBillNumber(value: string): boolean {
  return /^T-\d+$/.test(value);
}

export function parseBillNumber(value: string): { type: BillType; sequence: number } {
  const farmer = /^F-(\d+)$/.exec(value);
  if (farmer) {
    return { type: "farmer", sequence: Number(farmer[1]) };
  }
  const trader = /^T-(\d+)$/.exec(value);
  if (trader) {
    return { type: "trader", sequence: Number(trader[1]) };
  }
  throw new DomainError("INVALID_BILL_NUMBER", "Bill number must match F-{digits} or T-{digits}");
}

export function formatPaymentReference(type: PaymentReferenceType, sequence: number): string {
  if (!Number.isSafeInteger(sequence) || sequence < 0) {
    throw new DomainError(
      "INVALID_SEQUENCE",
      "Payment sequence must be a non-negative safe integer",
    );
  }
  const prefix = type === "receipt" ? RECEIPT_PREFIX : PAYOUT_PREFIX;
  return `${prefix}${sequence}`;
}

export function isReceiptReference(value: string): boolean {
  return /^R-\d+$/.test(value);
}

export function isPayoutReference(value: string): boolean {
  return /^P-\d+$/.test(value);
}

export function parsePaymentReference(value: string): {
  type: PaymentReferenceType;
  sequence: number;
} {
  const receipt = /^R-(\d+)$/.exec(value);
  if (receipt) {
    return { type: "receipt", sequence: Number(receipt[1]) };
  }
  const payout = /^P-(\d+)$/.exec(value);
  if (payout) {
    return { type: "payout", sequence: Number(payout[1]) };
  }
  throw new DomainError(
    "INVALID_PAYMENT_REFERENCE",
    "Payment reference must match R-{digits} or P-{digits}",
  );
}

/**
 * Buyer draft reference (ADR 0029): `D-` + zero-padded 5 digits (`D-00001`).
 * Display metadata only. Never a trader bill number; never consumes a T- sequence.
 * Sequences above 99999 keep their full width (`D-100000`).
 */
export function formatDraftReference(sequence: number): string {
  if (!Number.isSafeInteger(sequence) || sequence < DRAFT_SEQUENCE_MIN) {
    throw new DomainError("INVALID_SEQUENCE", "Draft sequence must be a positive safe integer");
  }
  return `${DRAFT_PREFIX}${String(sequence).padStart(DRAFT_PAD_WIDTH, "0")}`;
}

export function isDraftReference(value: string): boolean {
  return DRAFT_REFERENCE_PATTERN.test(value);
}

export function parseDraftReference(value: string): { sequence: number } {
  const match = DRAFT_REFERENCE_PATTERN.exec(value);
  if (match) {
    return { sequence: Number(match[1]) };
  }
  throw new DomainError(
    "INVALID_DRAFT_REFERENCE",
    "Draft reference must match D-{at least five digits}",
  );
}
