import type { MonitoringAlertDeliveryState } from "@polivo/contracts";

export type AlertDeliveryResult = {
  state: MonitoringAlertDeliveryState;
  message: string;
};

/**
 * External alert delivery is intentionally disabled until a provider is configured.
 * Never simulate successful delivery.
 */
export function deliverExternalAlert(_input: {
  incidentId: string;
  severity: string;
  summary: string;
}): AlertDeliveryResult {
  return {
    state: "not_configured",
    message: "External delivery not configured.",
  };
}

export function isExternalAlertDeliveryConfigured(): false {
  return false;
}

export function isExternalTelemetryConfigured(): false {
  return false;
}
