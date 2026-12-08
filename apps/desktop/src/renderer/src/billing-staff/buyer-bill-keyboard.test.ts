import { describe, expect, it } from "vitest";

import { EnterSubmitGuard, isPlusRecallKey, nextLineField } from "./buyer-bill-keyboard";

describe("buyer-bill-keyboard", () => {
  it("advances fields then submits from quantity", () => {
    expect(nextLineField("farmer")).toBe("vegetable");
    expect(nextLineField("price")).toBe("quantity");
    expect(nextLineField("quantity")).toBe("submit");
  });

  it("ignores held Enter and overlapping submits", () => {
    const guard = new EnterSubmitGuard(350);
    expect(guard.begin({ repeat: false, now: 1_000 })).toBe(true);
    expect(guard.begin({ repeat: false, now: 1_100 })).toBe(false);
    expect(guard.begin({ repeat: true, now: 2_000 })).toBe(false);
    guard.end();
    expect(guard.begin({ repeat: false, now: 1_400 })).toBe(true);
  });

  it("treats + and = as recall keys", () => {
    expect(isPlusRecallKey("+")).toBe(true);
    expect(isPlusRecallKey("=")).toBe(true);
    expect(isPlusRecallKey("Enter")).toBe(false);
  });
});
