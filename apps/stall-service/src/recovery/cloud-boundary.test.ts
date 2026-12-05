import { describe, expect, it, vi } from "vitest";

import { createRecoveryCloudBoundaryFetcher } from "./cloud-boundary.js";

describe("createRecoveryCloudBoundaryFetcher", () => {
  it("returns null maxima when numbering boundary cannot be read", async () => {
    const fetch = createRecoveryCloudBoundaryFetcher({
      cloudClient: {
        getProgress: vi.fn(),
        lookupReceipts: vi.fn(),
        getFactSummary: vi.fn(),
        getNumberingBoundary: vi.fn().mockResolvedValue({
          ok: false,
          code: "REMOTE_UNAVAILABLE",
          message: "down",
        }),
      },
      signer: null,
    });

    const boundary = await fetch();
    expect(boundary?.cloudMaxFarmerBill).toBeNull();
    expect(boundary?.cloudMaxTraderBill).toBeNull();
    expect(boundary?.cloudMaxPaymentRef).toBeNull();
  });

  it("returns zero maxima when cloud has no issued documents", async () => {
    const fetch = createRecoveryCloudBoundaryFetcher({
      cloudClient: {
        getProgress: vi.fn().mockResolvedValue({
          ok: false,
          code: "REMOTE_UNAVAILABLE",
          message: "skip",
        }),
        lookupReceipts: vi.fn(),
        getFactSummary: vi.fn(),
        getNumberingBoundary: vi.fn().mockResolvedValue({
          ok: true,
          boundary: {
            stallId: "stall-1",
            maxFarmerBillNumber: 0,
            maxTraderBillNumber: 0,
            maxPaymentReferenceNumber: 0,
            observedAt: "2026-11-26T00:00:00.000Z",
          },
        }),
      },
      signer: {
        loadIdentity: () => ({
          tenantId: "stall-1",
          deviceId: "dev-1",
          installationId: "inst-1",
          credentialVersion: 1,
        }),
        signMessage: () => "sig",
      },
    });

    const boundary = await fetch();
    expect(boundary?.cloudMaxFarmerBill).toBe(0);
    expect(boundary?.cloudMaxTraderBill).toBe(0);
    expect(boundary?.cloudMaxPaymentRef).toBe(0);
  });
});
