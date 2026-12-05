import { describe, expect, it } from "vitest";

import {
  assertNoFakeSecrets,
  redactSensitiveValue,
  sanitizeUrlLike,
} from "./redaction.js";

describe("monitoring redaction", () => {
  it("redacts nested secrets and signed URL query strings", () => {
    const redacted = redactSensitiveValue({
      password: "hunter2",
      nested: { sessionToken: "abc", ok: true },
      url: "https://storage.example/object?X-Amz-Signature=deadbeef&token=secret",
      auth: "Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig",
    }) as Record<string, unknown>;

    expect(redacted.password).toBe("[redacted]");
    expect((redacted.nested as Record<string, unknown>).sessionToken).toBe("[redacted]");
    expect(String(redacted.url)).toContain("[redacted]");
    expect(String(redacted.auth)).toContain("[redacted]");
  });

  it("sanitizes recognizable fake secrets from serialized output", () => {
    const sanitized = sanitizeUrlLike(
      "Authorization: Bearer sk_live_FAKESECRET and path C:\\Users\\secret\\db.sqlite",
    );
    expect(sanitized).not.toContain("sk_live_FAKESECRET");
    expect(sanitized).toContain("[path-redacted]");
    expect(() =>
      assertNoFakeSecrets(JSON.stringify({ ok: true }), ["PRIVATE_KEY_MATERIAL"]),
    ).not.toThrow();
    expect(() =>
      assertNoFakeSecrets('{"k":"PRIVATE_KEY_MATERIAL"}', ["PRIVATE_KEY_MATERIAL"]),
    ).toThrow(/PRIVATE_KEY_MATERIAL/);
  });
});
