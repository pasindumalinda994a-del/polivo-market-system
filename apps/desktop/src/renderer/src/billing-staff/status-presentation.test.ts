import { describe, expect, it } from "vitest";

import { mapCloudSyncStatus, mapLocalBillingAvailability } from "./status-presentation";

describe("dashboard status presentation", () => {
  it("maps host readiness without treating cloud loss as local billing down", () => {
    expect(
      mapLocalBillingAvailability({
        connectionState: "signed_in",
        readiness: { status: "ready", reasonCode: "READY" },
        readinessFailed: false,
      }).status,
    ).toBe("available");
    expect(
      mapLocalBillingAvailability({
        connectionState: "signed_in",
        readiness: null,
        readinessFailed: false,
      }).status,
    ).toBe("connecting");
    expect(
      mapLocalBillingAvailability({
        connectionState: "unreachable",
        readiness: { status: "ready", reasonCode: "READY" },
        readinessFailed: false,
      }).status,
    ).toBe("host_unavailable");
    expect(
      mapLocalBillingAvailability({
        connectionState: "signed_in",
        readiness: { status: "not_ready", reasonCode: "RECOVERY_MAINTENANCE" },
        readinessFailed: false,
      }).status,
    ).toBe("recovery_restricted");
    expect(
      mapLocalBillingAvailability({
        connectionState: "signed_out",
        readiness: null,
        readinessFailed: false,
      }).status,
    ).toBe("authorization_required");
  });

  it("keeps cloud status unknown without sync.view", () => {
    const cloud = mapCloudSyncStatus({
      canViewSync: false,
      hostUnavailable: true,
      sync: null,
    });
    expect(cloud.status).toBe("unknown");
    expect(cloud.detail).toMatch(/sync\.view/);
  });
});
