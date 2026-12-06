export type StatusLabelConnection = {
  state: string;
  staffDisplayName?: string | null;
  verifiedStallDisplayName?: string | null;
  lastErrorMessage?: string | null;
} | null;

export type StatusLabelEnrollment = {
  pairingState?: string | null;
  stallDisplayName?: string | null;
} | null;

/**
 * Compact connection strip label. Avoids "Stall · Stall" when staff name equals stall name.
 */
export function statusLabel(
  connection: StatusLabelConnection,
  enrollment: StatusLabelEnrollment,
): string {
  if (connection?.state === "signed_in" && connection.staffDisplayName) {
    const staff = connection.staffDisplayName.trim();
    const stall = (connection.verifiedStallDisplayName ?? "stall").trim();
    if (staff.length > 0 && staff === stall) {
      return staff;
    }
    return `${connection.staffDisplayName} · ${connection.verifiedStallDisplayName ?? "stall"}`;
  }
  if (connection?.state === "verified" && connection.verifiedStallDisplayName) {
    return `Connected · ${connection.verifiedStallDisplayName}`;
  }
  if (connection?.state === "unreachable") {
    return "Stall host unavailable";
  }
  if (connection?.state === "identity_failed") {
    return "Host identity could not be verified";
  }
  if (connection?.state === "session_refresh_required") {
    return connection.lastErrorMessage ?? "Sign-in required";
  }
  if (enrollment?.pairingState === "paired") {
    return `Paired to ${enrollment.stallDisplayName ?? "stall"}`;
  }
  if (enrollment?.pairingState === "waiting_host_confirm") {
    return "Waiting for host confirmation";
  }
  return "Service connection not configured";
}
