import { DomainError } from "./money.js";

/** Matches the Phase 17 displayed short-code alphabet. Case stays as entered. */
export const PARTY_SHORT_CODE_MAX_LENGTH = 32;

const DISPLAYED_SHORT_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/;
const TEMPORARY_BASE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

export type PartyRegistrationClassification = "permanent" | "temporary";

export type ParsedPartyShortCode = {
  classification: PartyRegistrationClassification;
  displayedShortCode: string;
  normalizedCode: string;
};

function trailingDotCount(value: string): number {
  let count = 0;
  for (let index = value.length - 1; index >= 0 && value[index] === "."; index -= 1) {
    count += 1;
  }
  return count;
}

/**
 * Reservation key: uppercase, with one trailing dot removed.
 * Migration 023 stores the same key in `normalized_code`.
 * Displayed text is not rewritten.
 */
export function parsePartyShortCode(input: string): ParsedPartyShortCode {
  const displayedShortCode = input.trim();
  if (
    displayedShortCode.length < 1 ||
    displayedShortCode.length > PARTY_SHORT_CODE_MAX_LENGTH ||
    !DISPLAYED_SHORT_CODE_PATTERN.test(displayedShortCode)
  ) {
    throw new DomainError(
      "INVALID_SHORT_CODE",
      "Short code must start with a letter or digit and may include . _ -",
    );
  }

  const dots = trailingDotCount(displayedShortCode);
  if (dots > 1) {
    throw new DomainError("INVALID_SHORT_CODE", "A short code cannot end with more than one dot.");
  }
  if (dots === 1) {
    const base = displayedShortCode.slice(0, -1);
    if (!TEMPORARY_BASE_PATTERN.test(base)) {
      throw new DomainError(
        "INVALID_SHORT_CODE",
        "A temporary short code ends in one dot and has no other dots.",
      );
    }
    return {
      classification: "temporary",
      displayedShortCode,
      normalizedCode: base.toUpperCase(),
    };
  }

  return {
    classification: "permanent",
    displayedShortCode,
    normalizedCode: displayedShortCode.toUpperCase(),
  };
}
