import { describe, expect, it } from "vitest";

import {
  monitoringComponentObservationSchema,
  monitoringOperationalStatusSchema,
  readinessResponseSchema,
} from "./observation.js";

describe("monitoring observation contracts", () => {
  it("accepts a valid component observation", () => {
    const parsed = monitoringComponentObservationSchema.parse({
      componentId: "sync_upload",
      source: "stall_service",
      status: "degraded",
      reasonCode: "SYNC_BACKLOG_AGING",
      observedAt: "2026-11-26T08:00:00.000Z",
      counters: [{ name: "pendingEventCount", value: 3 }],
      summary: "Upload backlog is aging without progress.",
      safeNextAction: "Open Sync workspace and review blocked groups.",
    });
    expect(parsed.status).toBe("degraded");
  });

  it("rejects healthy without a reason code", () => {
    expect(() =>
      monitoringComponentObservationSchema.parse({
        componentId: "database",
        source: "stall_service",
        status: "healthy",
        observedAt: "2026-11-26T08:00:00.000Z",
      }),
    ).toThrow();
  });

  it("accepts readiness and operational status shapes", () => {
    expect(
      readinessResponseSchema.parse({
        service: "polivo-stall-service",
        status: "ready",
        reasonCode: "READY",
        observedAt: "2026-11-26T08:00:00.000Z",
      }).status,
    ).toBe("ready");

    const ops = monitoringOperationalStatusSchema.parse({
      observedAt: "2026-11-26T08:00:00.000Z",
      applicationVersion: "dev",
      schemaMigrationId: "022",
      restriction: "none",
      restrictionSummary: null,
      localBillingAvailable: true,
      externalTelemetryConfigured: false,
      externalAlertDeliveryConfigured: false,
      externalDeliveryMessage: "External delivery not configured.",
      observations: [],
      activeAlertCount: 0,
      lastObservationAt: null,
    });
    expect(ops.externalAlertDeliveryConfigured).toBe(false);
  });
});
