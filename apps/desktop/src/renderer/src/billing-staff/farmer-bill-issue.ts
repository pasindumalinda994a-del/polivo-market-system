import type {
  FarmerBillPreviewResponse,
  FarmerBillRecordDto,
  FarmerSaleLineRowDto,
  PaymentStatus,
} from "@polivo/contracts";

import { isTemporaryParty } from "./buyer-bill-draft";

/** Layout F modes for Phase 43G preparation, review, and issued view. */
export type FarmerBillViewMode =
  "preparation" | "confirm" | "pending" | "issued" | "outcome_unknown";

export type FarmerBillIssuePreconditionInput = {
  canIssue: boolean;
  hostAvailable: boolean;
  signedIn: boolean;
  farmer: {
    isActive?: boolean;
    registrationClassification?: "permanent" | "temporary";
  } | null;
  selectedLineIds: readonly string[];
  busy: boolean;
};

export type FarmerBillIssuePreconditionResult = { ok: true } | { ok: false; message: string };

export const TEMPORARY_FARMER_ISSUE_BLOCKED_MESSAGE =
  "Temporary farmers cannot receive farmer bills yet. Use a registered farmer, or wait for temporary financial linkage.";

export const INACTIVE_FARMER_ISSUE_BLOCKED_MESSAGE =
  "Inactive farmers cannot receive new farmer bills. Reactivate the farmer first.";

export const EMPTY_SELECTION_ISSUE_MESSAGE =
  "Select at least one eligible unbilled source line before issuing.";

/**
 * Local UI gate before calling preview/issue.
 * Stall-service remains authoritative for eligibility, fingerprint, and inclusion.
 */
export function checkFarmerBillIssuePreconditions(
  input: FarmerBillIssuePreconditionInput,
): FarmerBillIssuePreconditionResult {
  if (!input.hostAvailable) {
    return { ok: false, message: "Stall service unreachable. Farmer bill issuance is disabled." };
  }
  if (!input.signedIn) {
    return { ok: false, message: "Sign in is required before issuing a farmer bill." };
  }
  if (!input.canIssue) {
    return { ok: false, message: "Missing bills.finalize capability." };
  }
  if (input.busy) {
    return { ok: false, message: "Another farmer bill operation is still in progress." };
  }
  if (!input.farmer) {
    return { ok: false, message: "Select a farmer before issuing." };
  }
  if (isTemporaryParty(input.farmer)) {
    return { ok: false, message: TEMPORARY_FARMER_ISSUE_BLOCKED_MESSAGE };
  }
  if (input.farmer.isActive === false) {
    return { ok: false, message: INACTIVE_FARMER_ISSUE_BLOCKED_MESSAGE };
  }
  if (input.selectedLineIds.length === 0) {
    return { ok: false, message: EMPTY_SELECTION_ISSUE_MESSAGE };
  }
  return { ok: true };
}

export type FarmerBillConfirmSummary = {
  farmerShortCode: string;
  farmerDisplayName: string;
  businessDate: string;
  lineCount: number;
  totalNetWeightHundredths: number;
  totalPackageCount: number;
  totalSaleAmountMinor: number;
  totalCommissionMinor: number;
  totalFarmerReceivesMinor: number;
  traderBillNumbers: string[];
  selectionFingerprint: string;
  remainingPayableMinor: number;
  appliedAdvancesMinor: 0;
  otherSettlementsMinor: 0;
};

export function buildFarmerBillConfirmSummary(
  preview: FarmerBillPreviewResponse,
): FarmerBillConfirmSummary {
  const traderBillNumbers = [
    ...new Set(
      preview.lines
        .map(
          (line) =>
            line.traderBillNumber ??
            (line.draftReference ? `${line.draftReference} (Draft)` : null),
        )
        .filter((value): value is string => value !== null && value.length > 0),
    ),
  ];
  return {
    farmerShortCode: preview.farmerShortCode,
    farmerDisplayName: preview.farmerDisplayName,
    businessDate: preview.businessDate,
    lineCount: preview.lineCount,
    totalNetWeightHundredths: preview.totalNetWeightHundredths,
    totalPackageCount: preview.totalPackageCount,
    totalSaleAmountMinor: preview.totalSaleAmountMinor,
    totalCommissionMinor: preview.totalCommissionMinor,
    totalFarmerReceivesMinor: preview.totalFarmerReceivesMinor,
    traderBillNumbers,
    selectionFingerprint: preview.selectionFingerprint,
    remainingPayableMinor: preview.totalFarmerReceivesMinor,
    appliedAdvancesMinor: 0,
    otherSettlementsMinor: 0,
  };
}

export type VegetableSummaryRow = {
  vegetableCode: string;
  vegetableDisplayName: string;
  totalNetWeightHundredths: number;
  totalPackageCount: number;
};

/** Aggregate selected (or preview) lines into vegetable totals for Layout F. */
export function buildVegetableSummary(
  lines: readonly {
    vegetableCode: string;
    vegetableDisplayName: string;
    netWeightHundredths: number;
    packageCount: number;
  }[],
): VegetableSummaryRow[] {
  const byCode = new Map<string, VegetableSummaryRow>();
  for (const line of lines) {
    const existing = byCode.get(line.vegetableCode);
    if (existing) {
      existing.totalNetWeightHundredths += line.netWeightHundredths;
      existing.totalPackageCount += line.packageCount;
      continue;
    }
    byCode.set(line.vegetableCode, {
      vegetableCode: line.vegetableCode,
      vegetableDisplayName: line.vegetableDisplayName,
      totalNetWeightHundredths: line.netWeightHundredths,
      totalPackageCount: line.packageCount,
    });
  }
  return [...byCode.values()].sort((a, b) => a.vegetableCode.localeCompare(b.vegetableCode));
}

/**
 * Net price after commission per kg from stored line snapshots.
 * Returns null when weight is zero so UI does not invent a rate.
 */
export function netPriceAfterCommissionPerKgMinor(line: {
  netWeightHundredths: number;
  farmerReceivesMinor: number;
}): number | null {
  if (line.netWeightHundredths <= 0) {
    return null;
  }
  return Math.floor((line.farmerReceivesMinor * 100) / line.netWeightHundredths);
}

export function settlementLabelFromPaymentStatus(status: PaymentStatus): string {
  switch (status) {
    case "unpaid":
      return "UNPAID";
    case "partially_paid":
      return "PARTIALLY PAID";
    case "fully_paid":
      return "FULLY PAID";
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

/**
 * Phase 24 farmer bills expose paymentStatus without settled amounts on the DTO.
 * Until 43H settlement reads are wired into Layout F:
 * - unpaid ⇒ full remaining payable
 * - fully_paid ⇒ zero remaining
 * - partially_paid ⇒ unknown (do not invent an amount)
 */
export function issuedBillRemainingPayableMinor(bill: FarmerBillRecordDto): number | null {
  if (bill.paymentStatus === "unpaid") {
    return bill.totalFarmerReceivesMinor;
  }
  if (bill.paymentStatus === "fully_paid") {
    return 0;
  }
  return null;
}

export function issuedBillSettledMinor(bill: FarmerBillRecordDto): number | null {
  const remaining = issuedBillRemainingPayableMinor(bill);
  if (remaining === null) {
    return null;
  }
  return bill.totalFarmerReceivesMinor - remaining;
}

/** Toggle a sale-line id in the selection set without mutating the source. */
export function toggleSelectedLineId(
  selected: ReadonlySet<string>,
  saleLineId: string,
): Set<string> {
  const next = new Set(selected);
  if (next.has(saleLineId)) {
    next.delete(saleLineId);
  } else {
    next.add(saleLineId);
  }
  return next;
}

/** Select every unbilled line currently visible in the table. */
export function selectUnbilledLineIds(rows: readonly FarmerSaleLineRowDto[]): Set<string> {
  return new Set(
    rows.filter((row) => row.inclusionStatus === "unbilled").map((row) => row.saleLineId),
  );
}

export function selectedRowsFromIds(
  rows: readonly FarmerSaleLineRowDto[],
  selectedIds: ReadonlySet<string>,
): FarmerSaleLineRowDto[] {
  return rows.filter((row) => selectedIds.has(row.saleLineId));
}

export function summarizeSelectedLines(rows: readonly FarmerSaleLineRowDto[]): {
  lineCount: number;
  totalNetWeightHundredths: number;
  totalPackageCount: number;
  totalSaleAmountMinor: number;
  totalCommissionMinor: number;
  totalFarmerReceivesMinor: number;
} {
  return rows.reduce(
    (acc, row) => {
      acc.lineCount += 1;
      acc.totalNetWeightHundredths += row.netWeightHundredths;
      acc.totalPackageCount += row.packageCount;
      acc.totalSaleAmountMinor += row.saleAmountMinor;
      acc.totalCommissionMinor += row.commissionAmountMinor;
      acc.totalFarmerReceivesMinor += row.farmerReceivesMinor;
      return acc;
    },
    {
      lineCount: 0,
      totalNetWeightHundredths: 0,
      totalPackageCount: 0,
      totalSaleAmountMinor: 0,
      totalCommissionMinor: 0,
      totalFarmerReceivesMinor: 0,
    },
  );
}
