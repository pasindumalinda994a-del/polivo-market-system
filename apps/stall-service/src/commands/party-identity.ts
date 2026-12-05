import { DomainError, parsePartyShortCode, type ParsedPartyShortCode } from "@polivo/domain";

import { validationError } from "../errors/app-error.js";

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
