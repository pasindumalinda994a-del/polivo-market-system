import { describe, expect, it } from "vitest";

import { MISSING_CORRECT_CAPABILITY_MESSAGE } from "./history-documents";
import {
  PAYER_VERIFICATION_REQUIRED_MESSAGE,
  REASON_REQUIRED_MESSAGE,
  appendPayerVerificationToReason,
  checkCorrectionConfirmGate,
  requiresActualPayerVerification,
  saleActionForMode,
  stallLossUnavailableMessage,
} from "./correction-reversal";

describe("correction-reversal helpers", () => {
  it("maps modes to sale actions", () => {
    expect(saleActionForMode("buyer_correction")).toBe("correct");
    expect(saleActionForMode("bill_cancellation")).toBe("reverse");
    expect(saleActionForMode("payment_reversal")).toBeNull();
  });

  it("requires payer verification for settled buyer party changes", () => {
    expect(requiresActualPayerVerification("partially_paid", true)).toBe(true);
    expect(requiresActualPayerVerification("unpaid", true)).toBe(false);
    expect(requiresActualPayerVerification("fully_paid", false)).toBe(false);
  });

  it("gates confirm on capability, reason, preview, and payer verification", () => {
    const base = {
      mode: "buyer_correction" as const,
      canCorrect: true,
      canCancel: false,
      canReverse: false,
      reason: "Wrong buyer",
      previewAllowed: true,
      previewFingerprint: "a".repeat(64),
      expectedFingerprint: "a".repeat(64),
      paymentStatus: "partially_paid" as string | null,
      buyerPartyChange: true,
      actualPayerVerified: true,
      blockingMessage: null as string | null,
    };
    expect(checkCorrectionConfirmGate(base)).toEqual({ ok: true });
    expect(checkCorrectionConfirmGate({ ...base, canCorrect: false })).toEqual({
      ok: false,
      message: MISSING_CORRECT_CAPABILITY_MESSAGE,
    });
    expect(checkCorrectionConfirmGate({ ...base, reason: "  " })).toEqual({
      ok: false,
      message: REASON_REQUIRED_MESSAGE,
    });
    expect(checkCorrectionConfirmGate({ ...base, actualPayerVerified: false })).toEqual({
      ok: false,
      message: PAYER_VERIFICATION_REQUIRED_MESSAGE,
    });
  });

  it("appends payer verification stamp to reason", () => {
    const stamped = appendPayerVerificationToReason("Wrong buyer", true, true);
    expect(stamped.startsWith("Wrong buyer")).toBe(true);
    expect(stamped).toContain("[Actual payer verified at");
  });

  it("keeps stall-loss blocked", () => {
    expect(stallLossUnavailableMessage()).toContain("BLOCKED");
  });
});
