import {
  deferredRefundCommitBlockedResponseSchema,
  deferredRefundPreviewResponseSchema,
  disposalCommitBlockedResponseSchema,
  disposalPreviewResponseSchema,
  listReturnCreditsResponseSchema,
  listReturnHistoryResponseSchema,
  listReturnLotsResponseSchema,
  resaleFinalizeBlockedResponseSchema,
  resalePreviewResponseSchema,
  returnCommitBlockedResponseSchema,
  returnLotDetailSchema,
  returnPreviewResponseSchema,
  returnSourceDetailSchema,
  returnableQuantityResponseSchema,
  searchReturnSourcesResponseSchema,
  type DeferredRefundCommitBlockedResponse,
  type DeferredRefundCommitRequest,
  type DeferredRefundPreviewRequest,
  type DeferredRefundPreviewResponse,
  type DisposalCommitBlockedResponse,
  type DisposalCommitRequest,
  type DisposalPreviewRequest,
  type DisposalPreviewResponse,
  type ListReturnCreditsQuery,
  type ListReturnCreditsResponse,
  type ListReturnHistoryQuery,
  type ListReturnHistoryResponse,
  type ListReturnLotsQuery,
  type ListReturnLotsResponse,
  type ResaleFinalizeBlockedResponse,
  type ResaleFinalizeRequest,
  type ResalePreviewRequest,
  type ResalePreviewResponse,
  type ReturnCommitBlockedResponse,
  type ReturnCommitRequest,
  type ReturnLotDetailDto,
  type ReturnPreviewRequest,
  type ReturnPreviewResponse,
  type ReturnSourceDetailDto,
  type ReturnableQuantityResponse,
  type SearchReturnSourcesQuery,
  type SearchReturnSourcesResponse,
} from "@polivo/contracts";

import {
  authenticatedHostRequest,
  getConnectionRequestGeneration,
  isStaffSignedIn,
  mapHostApiError,
} from "./connection.js";

export type ReturnsApiError = {
  ok: false;
  code: string;
  message: string;
  conflict?: boolean;
  commitBlockers?: string[];
};

export type ReturnsApiSuccess<T> = {
  ok: true;
  data: T;
  stale?: boolean;
};

export type ReturnsApiResult<T> = ReturnsApiSuccess<T> | ReturnsApiError;

function parseError(status: number, bodyText: string, fallback: string): ReturnsApiError {
  let code = "INTERNAL_ERROR";
  let message = fallback;
  let commitBlockers: string[] | undefined;
  try {
    const parsed = JSON.parse(bodyText) as {
      code?: string;
      message?: string;
      commitBlockers?: string[];
    };
    if (typeof parsed.code === "string") {
      code = parsed.code;
    }
    if (typeof parsed.message === "string" && parsed.message.trim().length > 0) {
      message = parsed.message;
    }
    if (Array.isArray(parsed.commitBlockers)) {
      commitBlockers = parsed.commitBlockers.filter((item): item is string => typeof item === "string");
    }
  } catch {
    // ignore
  }
  return {
    ok: false,
    code,
    message: status >= 400 ? mapHostApiError(status, bodyText, message) : message,
    conflict: status === 409 || code === "CONFLICT",
    commitBlockers,
  };
}

export async function searchReturnSources(
  query: SearchReturnSourcesQuery,
): Promise<ReturnsApiResult<SearchReturnSourcesResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  const generation = getConnectionRequestGeneration();
  try {
    const response = await authenticatedHostRequest({
      method: "GET",
      path: "/returns/sources",
      query: {
        query: query.query,
        billNumber: query.billNumber,
        partyQuery: query.partyQuery,
        businessDateFrom: query.businessDateFrom,
        businessDateTo: query.businessDateTo,
        returnMode: query.returnMode,
        limit: query.limit !== undefined ? String(query.limit) : undefined,
        cursor: query.cursor,
      },
    });
    if (response.requestGeneration !== generation) {
      return { ok: true, data: { items: [], nextCursor: null, totalCount: 0 }, stale: true };
    }
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to search return sources.");
    }
    return {
      ok: true,
      data: searchReturnSourcesResponseSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to search return sources.",
    };
  }
}

export async function getReturnSource(
  saleLineId: string,
): Promise<ReturnsApiResult<ReturnSourceDetailDto>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "GET",
      path: `/returns/sources/${encodeURIComponent(saleLineId)}`,
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to load return source.");
    }
    return {
      ok: true,
      data: returnSourceDetailSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to load return source.",
    };
  }
}

export async function getReturnableQuantity(
  saleLineId: string,
): Promise<ReturnsApiResult<ReturnableQuantityResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "GET",
      path: `/returns/sources/${encodeURIComponent(saleLineId)}/returnable`,
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to load returnable quantity.");
    }
    return {
      ok: true,
      data: returnableQuantityResponseSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to load returnable quantity.",
    };
  }
}

export async function listReturnHistory(
  query: ListReturnHistoryQuery,
): Promise<ReturnsApiResult<ListReturnHistoryResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "GET",
      path: "/returns/history",
      query: {
        sourceSaleLineId: query.sourceSaleLineId,
        saleId: query.saleId,
        traderBillId: query.traderBillId,
        limit: query.limit !== undefined ? String(query.limit) : undefined,
        cursor: query.cursor,
      },
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to list return history.");
    }
    return {
      ok: true,
      data: listReturnHistoryResponseSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to list return history.",
    };
  }
}

export async function getReturnLot(
  returnLotId: string,
): Promise<ReturnsApiResult<ReturnLotDetailDto>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "GET",
      path: `/returns/lots/${encodeURIComponent(returnLotId)}`,
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to load return lot.");
    }
    return {
      ok: true,
      data: returnLotDetailSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to load return lot.",
    };
  }
}

export async function previewReturn(
  body: ReturnPreviewRequest,
): Promise<ReturnsApiResult<ReturnPreviewResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "POST",
      path: "/returns/preview",
      body,
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to preview return.");
    }
    return {
      ok: true,
      data: returnPreviewResponseSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to preview return.",
    };
  }
}

export async function commitReturn(
  body: ReturnCommitRequest,
): Promise<ReturnsApiResult<ReturnCommitBlockedResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "POST",
      path: "/returns",
      body,
    });
    // Commit is intentionally gated: service returns 409 with blocked payload.
    if (response.status === 409) {
      try {
        const blocked = returnCommitBlockedResponseSchema.parse(JSON.parse(response.bodyText));
        return {
          ok: false,
          code: "CONFLICT",
          message: blocked.message,
          conflict: true,
          commitBlockers: blocked.commitBlockers,
        };
      } catch {
        return parseError(response.status, response.bodyText, "Return commit is blocked.");
      }
    }
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to commit return.");
    }
    return {
      ok: false,
      code: "CONFLICT",
      message: "Return commit remains blocked until Decisions 01, 04, 06, and 07 are resolved.",
      conflict: true,
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to commit return.",
    };
  }
}

export async function listReturnLots(
  query: ListReturnLotsQuery,
): Promise<ReturnsApiResult<ListReturnLotsResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "GET",
      path: "/returns/lots",
      query: {
        query: query.query,
        vegetableId: query.vegetableId,
        availableOnly:
          query.availableOnly === undefined ? undefined : query.availableOnly ? "true" : "false",
        limit: query.limit !== undefined ? String(query.limit) : undefined,
        cursor: query.cursor,
      },
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to list return lots.");
    }
    return {
      ok: true,
      data: listReturnLotsResponseSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to list return lots.",
    };
  }
}

export async function listReturnCredits(
  query: ListReturnCreditsQuery,
): Promise<ReturnsApiResult<ListReturnCreditsResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "GET",
      path: "/returns/credits",
      query: {
        query: query.query,
        traderId: query.traderId,
        availableOnly:
          query.availableOnly === undefined ? undefined : query.availableOnly ? "true" : "false",
        limit: query.limit !== undefined ? String(query.limit) : undefined,
        cursor: query.cursor,
      },
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to list return credits.");
    }
    return {
      ok: true,
      data: listReturnCreditsResponseSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to list return credits.",
    };
  }
}

export async function previewDeferredRefund(
  body: DeferredRefundPreviewRequest,
): Promise<ReturnsApiResult<DeferredRefundPreviewResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "POST",
      path: "/returns/refunds/preview",
      body,
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to preview deferred refund.");
    }
    return {
      ok: true,
      data: deferredRefundPreviewResponseSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to preview deferred refund.",
    };
  }
}

export async function commitDeferredRefund(
  body: DeferredRefundCommitRequest,
): Promise<ReturnsApiResult<DeferredRefundCommitBlockedResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "POST",
      path: "/returns/refunds",
      body,
    });
    if (response.status === 409) {
      try {
        const blocked = deferredRefundCommitBlockedResponseSchema.parse(
          JSON.parse(response.bodyText),
        );
        return {
          ok: false,
          code: "CONFLICT",
          message: blocked.message,
          conflict: true,
          commitBlockers: blocked.commitBlockers,
        };
      } catch {
        return parseError(response.status, response.bodyText, "Deferred refund commit is blocked.");
      }
    }
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to commit deferred refund.");
    }
    return {
      ok: false,
      code: "CONFLICT",
      message: "Deferred refund commit remains blocked until Decisions 01 and 07 are resolved.",
      conflict: true,
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to commit deferred refund.",
    };
  }
}

export async function previewResale(
  body: ResalePreviewRequest,
): Promise<ReturnsApiResult<ResalePreviewResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "POST",
      path: "/returns/resale/preview",
      body,
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to preview resale.");
    }
    return {
      ok: true,
      data: resalePreviewResponseSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to preview resale.",
    };
  }
}

export async function finalizeResale(
  body: ResaleFinalizeRequest,
): Promise<ReturnsApiResult<ResaleFinalizeBlockedResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "POST",
      path: "/returns/resale/finalize",
      body,
    });
    if (response.status === 409) {
      try {
        const blocked = resaleFinalizeBlockedResponseSchema.parse(JSON.parse(response.bodyText));
        return {
          ok: false,
          code: "CONFLICT",
          message: blocked.message,
          conflict: true,
          commitBlockers: blocked.commitBlockers,
        };
      } catch {
        return parseError(response.status, response.bodyText, "Resale finalization is blocked.");
      }
    }
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to finalize resale.");
    }
    return {
      ok: false,
      code: "CONFLICT",
      message: "Resale finalization remains blocked until Decisions 01 and 06 are resolved.",
      conflict: true,
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to finalize resale.",
    };
  }
}

export async function previewDisposal(
  body: DisposalPreviewRequest,
): Promise<ReturnsApiResult<DisposalPreviewResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "POST",
      path: "/returns/disposals/preview",
      body,
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to preview disposal.");
    }
    return {
      ok: true,
      data: disposalPreviewResponseSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to preview disposal.",
    };
  }
}

export async function commitDisposal(
  body: DisposalCommitRequest,
): Promise<ReturnsApiResult<DisposalCommitBlockedResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "POST",
      path: "/returns/disposals",
      body,
    });
    if (response.status === 409) {
      try {
        const blocked = disposalCommitBlockedResponseSchema.parse(JSON.parse(response.bodyText));
        return {
          ok: false,
          code: "CONFLICT",
          message: blocked.message,
          conflict: true,
          commitBlockers: blocked.commitBlockers,
        };
      } catch {
        return parseError(response.status, response.bodyText, "Disposal commit is blocked.");
      }
    }
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to commit disposal.");
    }
    return {
      ok: false,
      code: "CONFLICT",
      message: "Disposal commit remains blocked until Decisions 01 and 06 are resolved.",
      conflict: true,
    };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : "Unable to commit disposal.",
    };
  }
}
