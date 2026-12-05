export type BillingStaffUiState =
  | "loading"
  | "empty"
  | "no_match"
  | "ready"
  | "validation_error"
  | "forbidden"
  | "maintenance"
  | "host_unavailable"
  | "offline"
  | "stale"
  | "conflict"
  | "unknown_outcome"
  | "print_failed"
  | "success"
  | "unimplemented"
  | "error";

export function billingStaffUiCopy(state: BillingStaffUiState): { title: string; description: string } {
  switch (state) {
    case "loading":
      return { title: "Loading", description: "Waiting for the stall service." };
    case "empty":
      return { title: "Nothing to show", description: "No records are available for this card." };
    case "no_match":
      return { title: "No matching bills found", description: "Clear the search to see the card again." };
    case "ready":
      return { title: "Ready", description: "Showing the latest authorized records." };
    case "validation_error":
      return { title: "Check this field", description: "The entered value was not accepted." };
    case "forbidden":
      return {
        title: "Not available for this role",
        description: "This action needs a capability the signed-in staff member does not have.",
      };
    case "maintenance":
      return {
        title: "Maintenance",
        description: "The service is restricting billing. Ask the stall owner about recovery.",
      };
    case "host_unavailable":
      return {
        title: "Host unavailable",
        description: "The stall host cannot be reached. Local amounts already on screen are not current.",
      };
    case "offline":
      return {
        title: "Cloud offline",
        description: "Internet synchronization is offline. Local billing can continue when the host is available.",
      };
    case "stale":
      return {
        title: "Stale data",
        description: "These amounts are no longer confirmed. Refresh before relying on them.",
      };
    case "conflict":
      return {
        title: "Conflict",
        description: "The record changed. Refresh the dashboard before trying again.",
      };
    case "unknown_outcome":
      return {
        title: "Unknown outcome",
        description: "The last operation result is unknown. Do not submit it again until it is confirmed.",
      };
    case "print_failed":
      return {
        title: "Print failed",
        description: "Printing failed. The bill's financial status is unchanged.",
      };
    case "success":
      return { title: "Saved", description: "The stall service confirmed the operation." };
    case "unimplemented":
      return {
        title: "Not in this phase",
        description: "This destination has no submission form yet. No financial record will be created.",
      };
    case "error":
      return {
        title: "Could not load records",
        description: "The service request failed. This is not an empty list.",
      };
  }
}
