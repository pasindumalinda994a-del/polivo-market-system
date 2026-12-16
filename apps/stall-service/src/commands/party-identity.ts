import {
  ensurePartyAccountOpenedZero,
  findUnsettledTemporaryBuyerActivity,
  findUnsettledTemporaryFarmerActivity,
  type LedgerPartyKind,
  type TxHandle,
} from "@polivo/db-local";
import { DomainError, parsePartyShortCode, type ParsedPartyShortCode } from "@polivo/domain";

import { conflictError, validationError } from "../errors/app-error.js";

export function parsePartyCodeOrThrow(shortCode: string): ParsedPartyShortCode {
  try {
    return parsePartyShortCode(shortCode);
  } catch (error) {
    if (error instanceof DomainError) {
      throw validationError(error.message, [
        { path: "shortCode", code: error.code, message: error.message },
      ]);
    }
    throw error;
  }
}

export function rejectTemporaryForFinancialWrite(
  party: { registrationClassification: "permanent" | "temporary" },
  label: string,
): void {
  if (party.registrationClassification !== "temporary") {
    return;
  }
  throw validationError(`${label} is temporary and cannot be used on a financial document yet.`, [
    {
      path: "partyId",
      code: "TEMPORARY_PARTY",
      message: `${label} is temporary and cannot be used on a financial document yet.`,
    },
  ]);
}

/**
 * Ensures a party has an opened_zero ledger account when still `not_opened`
 * so daily billing, farmer-bill issuance, corrections, and payments succeed
 * without requiring a manual opening-balance setup. Idempotent once opened.
 */
export function ensurePartyAccountReadyForPosting(
  tx: TxHandle,
  input: {
    createId: () => string;
    stallId: string;
    partyKind: LedgerPartyKind;
    partyId: string;
    staffId: string | null;
    now: string;
  },
): void {
  ensurePartyAccountOpenedZero(tx, {
    id: input.createId(),
    stallId: input.stallId,
    partyKind: input.partyKind,
    partyId: input.partyId,
    cutoffDate: input.now.slice(0, 10),
    completedAt: input.now,
    completedByStaffId: input.staffId,
    now: input.now,
  });
}

export const ensureTemporaryPartyAccountReady = ensurePartyAccountReadyForPosting;

/**
 * Same-day duplicate drafts use this message from findOpenSaleDraftId so the
 * desktop can reopen that day's bill. Open drafts on other dates are not a lock.
 */
export const OPEN_WORKING_BILL_CONFLICT_MESSAGE =
  "This buyer already has an open bill for this working date.";

/**
 * Holds a temporary buyer code until an unsettled finalized bill is fully
 * received. An open draft does not block a new working date; one draft per
 * buyer per date is enforced separately by findOpenSaleDraftId.
 */
export function assertTemporaryBuyerReusableForNewDraft(
  tx: TxHandle,
  input: {
    stallId: string;
    buyer: {
      id: string;
      shortCode: string;
      registrationClassification: "permanent" | "temporary";
    };
    excludeSaleId?: string;
  },
): void {
  if (input.buyer.registrationClassification !== "temporary") {
    return;
  }
  const unsettled = findUnsettledTemporaryBuyerActivity(tx, {
    stallId: input.stallId,
    traderId: input.buyer.id,
    excludeSaleId: input.excludeSaleId,
  });
  if (unsettled === null || unsettled.kind === "open_draft") {
    return;
  }
  throw conflictError(
    `Temporary buyer ${input.buyer.shortCode} has an unsettled bill (${unsettled.reference}). Receive full payment to clear it before reusing this code for another bill.`,
  );
}

/**
 * Holds a temporary farmer code until its issued farmer bill is fully paid
 * ("Paid to farmers") before allowing reuse on another bill.
 */
export function assertTemporaryFarmerReusableForDraftLine(
  tx: TxHandle,
  input: {
    stallId: string;
    farmer: {
      id: string;
      shortCode: string;
      registrationClassification: "permanent" | "temporary";
    };
  },
): void {
  if (input.farmer.registrationClassification !== "temporary") {
    return;
  }
  const unsettled = findUnsettledTemporaryFarmerActivity(tx, {
    stallId: input.stallId,
    farmerId: input.farmer.id,
  });
  if (unsettled === null) {
    return;
  }
  throw conflictError(
    `Temporary farmer ${input.farmer.shortCode} has an unsettled farmer bill (${unsettled.reference}). Complete payout to clear it before reusing this code for another bill.`,
  );
}
