import { EmptyState, ErrorState, LoadingState } from "@polivo/ui";

import { billingStaffUiCopy, type BillingStaffUiState } from "./ui-states";

export function BillingStaffStateView({
  state,
  detail,
  onRetry,
}: {
  state: BillingStaffUiState;
  detail?: string | null;
  onRetry?: () => void;
}) {
  const copy = billingStaffUiCopy(state);
  const description =
    detail !== undefined && detail !== null && detail.trim().length > 0
      ? `${copy.description} ${detail.trim()}`
      : copy.description;
  if (state === "loading") {
    return <LoadingState label={copy.title} />;
  }
  if (
    state === "error" ||
    state === "host_unavailable" ||
    state === "conflict" ||
    state === "stale" ||
    state === "unknown_outcome" ||
    state === "print_failed"
  ) {
    return (
      <ErrorState
        title={copy.title}
        description={description}
        onRetry={
          state === "error" || state === "host_unavailable" || state === "stale"
            ? onRetry
            : undefined
        }
      />
    );
  }
  return <EmptyState title={copy.title} description={description} />;
}
