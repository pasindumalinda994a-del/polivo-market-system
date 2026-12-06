import { describe, expect, it } from "vitest";

import {
  formatBillNumber,
  formatDraftReference,
  isDraftReference,
  isFarmerBillNumber,
  isTraderBillNumber,
  parseBillNumber,
  parseDraftReference,
} from "./bill-numbers.js";

describe("bill numbers", () => {
  it("formats confirmed example sequences", () => {
    expect(formatBillNumber("farmer", 111_111)).toBe("F-111111");
    expect(formatBillNumber("trader", 444_444)).toBe("T-444444");
  });

  it("parses and validates prefixes", () => {
    expect(isFarmerBillNumber("F-111112")).toBe(true);
    expect(isTraderBillNumber("T-444445")).toBe(true);
    expect(parseBillNumber("F-111111")).toEqual({ type: "farmer", sequence: 111_111 });
    expect(parseBillNumber("T-444444")).toEqual({ type: "trader", sequence: 444_444 });
  });

  it("formats draft references as D- plus five zero-padded digits (ADR 0029)", () => {
    expect(formatDraftReference(1)).toBe("D-00001");
    expect(formatDraftReference(42)).toBe("D-00042");
    expect(formatDraftReference(99_999)).toBe("D-99999");
    expect(formatDraftReference(100_000)).toBe("D-100000");
    expect(() => formatDraftReference(0)).toThrow();
    expect(() => formatDraftReference(1.5)).toThrow();
  });

  it("parses draft references and never confuses them with bill numbers", () => {
    expect(isDraftReference("D-00001")).toBe(true);
    expect(isDraftReference("D-1")).toBe(false);
    expect(isDraftReference("T-444444")).toBe(false);
    expect(isTraderBillNumber("D-00001")).toBe(false);
    expect(parseDraftReference("D-00012")).toEqual({ sequence: 12 });
    expect(() => parseDraftReference("T-444444")).toThrow();
  });
});
