import { describe, expect, it } from "vitest";

import { DomainError } from "./money.js";
import { parsePartyShortCode } from "./party-short-code.js";

describe("parsePartyShortCode", () => {
  it("keeps displayed case and reserves an uppercase permanent key", () => {
    expect(parsePartyShortCode(" ka ")).toEqual({
      classification: "permanent",
      displayedShortCode: "ka",
      normalizedCode: "KA",
    });
    expect(parsePartyShortCode("ab_12.3-x").classification).toBe("permanent");
    expect(parsePartyShortCode("ab_12.3-x").normalizedCode).toBe("AB_12.3-X");
  });

  it("treats one trailing dot as the same reservation as the base code", () => {
    expect(parsePartyShortCode("KA.")).toEqual({
      classification: "temporary",
      displayedShortCode: "KA.",
      normalizedCode: "KA",
    });
    expect(parsePartyShortCode("ka.").normalizedCode).toBe("KA");
    expect(parsePartyShortCode("ka.").classification).toBe("temporary");
  });

  it("rejects empty, dot-only, repeated trailing dots, and a dotted base", () => {
    for (const value of ["", "   ", ".", "..", "KA..", "A.B.", " KA.. "]) {
      expect(() => parsePartyShortCode(value)).toThrow(DomainError);
    }
  });
});
