export type LocalBillingAvailability =
  | "available"
  | "connecting"
  | "host_unavailable"
  | "recovery_restricted"
  | "authorization_required";

export type CloudSyncPresentation = "up_to_date" | "pending" | "offline" | "retry_required" | "unknown";

const LOCAL_LABELS: Record<LocalBillingAvailability, string> = {
  available: "Available",
  connecting: "Connecting",
  host_unavailable: "Host unavailable",
  recovery_restricted: "Recovery restricted",
  authorization_required: "Authorization required",
};

const CLOUD_LABELS: Record<CloudSyncPresentation, string> = {
  up_to_date: "Up to date",
  pending: "Pending synchronization",
  offline: "Offline",
  retry_required: "Retry required",
  unknown: "Unknown",
};

export function localBillingLabel(status: LocalBillingAvailability): string {
  return LOCAL_LABELS[status];
}

export function cloudSyncLabel(status: CloudSyncPresentation): string {
  return CLOUD_LABELS[status];
}

/**
 * Map connection state and GET /ready. Internet loss is not a local-billing failure.
 */
export function mapLocalBillingAvailability(input: {
  connectionState: string | null;
  readiness: { status: "ready" | "not_ready"; reasonCode: string } | null;
  readinessFailed: boolean;
}): { status: LocalBillingAvailability; detail: string } {
  if (
    input.connectionState === "unreachable" ||
    input.readinessFailed ||
    input.readiness?.reasonCode === "DATABASE_UNAVAILABLE"
  ) {
    return { status: "host_unavailable", detail: "The stall host cannot be reached." };
  }
  if (input.readiness?.reasonCode === "RECOVERY_MAINTENANCE") {
    return {
      status: "recovery_restricted",
      detail: "Recovery maintenance is restricting billing.",
    };
  }
  if (input.connectionState !== "signed_in") {
    return { status: "authorization_required", detail: "Sign in to use local billing." };
  }
  if (input.readiness === null) {
    return { status: "connecting", detail: "Checking local billing readiness." };
  }
  if (input.readiness.status === "ready" && input.readiness.reasonCode === "READY") {
    return { status: "available", detail: "Local billing is available." };
  }
  return { status: "host_unavailable", detail: input.readiness.reasonCode };
}

export function mapCloudSyncStatus(input: {
  canViewSync: boolean;
  hostUnavailable: boolean;
  sync: { state: string; pendingEventCount: number; sourceReady: boolean } | null;
}): { status: CloudSyncPresentation; detail: string } {
  if (!input.canViewSync) {
    return {
      status: "unknown",
      detail: "Cloud synchronization status requires sync.view, which this role does not have.",
    };
  }
  if (input.hostUnavailable || input.sync === null) {
    return {
      status: "unknown",
      detail: "Cloud synchronization status could not be read.",
    };
  }
  if (input.sync.sourceReady === false) {
    return { status: "offline", detail: "Cloud synchronization source is not ready." };
  }
  if (input.sync.state === "up_to_date" && input.sync.pendingEventCount === 0) {
    return { status: "up_to_date", detail: "Cloud synchronization is up to date." };
  }
  if (input.sync.state === "uploading" || input.sync.pendingEventCount > 0) {
    return { status: "pending", detail: "Cloud synchronization is pending." };
  }
  if (
    input.sync.state === "waiting_retry" ||
    input.sync.state === "blocked" ||
    input.sync.state === "paused" ||
    input.sync.state === "configuration_required"
  ) {
    return { status: "retry_required", detail: "Cloud synchronization needs attention." };
  }
  return { status: "unknown", detail: "Cloud synchronization status is unknown." };
}
