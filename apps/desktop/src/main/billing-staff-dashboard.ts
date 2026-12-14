import {
  billingStaffDashboardQuerySchema,
  billingStaffDashboardResponseSchema,
  type BillingStaffDashboardQuery,
  type BillingStaffDashboardResponse,
} from "@polivo/contracts";

import {
  authenticatedHostRequest,
  getConnectionRequestGeneration,
  isStaffSignedIn,
  mapHostApiError,
  readHostReadiness,
  type HostReadinessResult,
} from "./connection.js";

export type BillingStaffApiResult<T> =
  { ok: true; data: T; stale?: boolean } | { ok: false; code: string; message: string };

function queryRecord(input: BillingStaffDashboardQuery): Record<string, string | undefined> {
  const entries: Record<string, string | undefined> = {
    limit: String(input.limit),
  };
  const fields = [
    "businessDate",
    "buyerReceivedSearch",
    "buyerReceivedCursor",
    "buyerRemainingSearch",
    "buyerRemainingCursor",
    "buyerOpenSearch",
    "buyerOpenCursor",
    "farmerPaidSearch",
    "farmerPaidCursor",
    "farmerRemainingSearch",
    "farmerRemainingCursor",
    "farmerOpenSearch",
    "farmerOpenCursor",
    "recentCursor",
  ] as const;
  for (const field of fields) {
    const value = input[field];
    if (typeof value === "string" && value.length > 0) {
      entries[field] = value;
    }
  }
  return entries;
}

export async function getBillingStaffDashboard(
  input: unknown,
): Promise<BillingStaffApiResult<BillingStaffDashboardResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  const parsed = billingStaffDashboardQuerySchema.safeParse(input ?? {});
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Dashboard query is invalid." };
  }
  const generation = getConnectionRequestGeneration();
  try {
    const response = await authenticatedHostRequest({
      method: "GET",
      path: "/billing-staff/dashboard",
      query: queryRecord(parsed.data),
    });
    if (response.requestGeneration !== generation) {
      return { ok: false, code: "STALE", message: "Dashboard response was superseded." };
    }
    if (response.status < 200 || response.status >= 300) {
      return {
        ok: false,
        code: response.status === 403 ? "FORBIDDEN" : "SERVICE_UNAVAILABLE",
        message: mapHostApiError(
          response.status,
          response.bodyText,
          "Unable to load the dashboard.",
        ),
      };
    }
    return {
      ok: true,
      data: billingStaffDashboardResponseSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Stall host unavailable",
    };
  }
}

export async function getBillingStaffReadiness(): Promise<HostReadinessResult> {
  return readHostReadiness();
}
