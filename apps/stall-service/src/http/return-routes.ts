import {
  deferredRefundCommitBlockedResponseSchema,
  deferredRefundCommitRequestSchema,
  deferredRefundPreviewRequestSchema,
  deferredRefundPreviewResponseSchema,
  disposalCommitBlockedResponseSchema,
  disposalCommitRequestSchema,
  disposalPreviewRequestSchema,
  disposalPreviewResponseSchema,
  listReturnCreditsQuerySchema,
  listReturnCreditsResponseSchema,
  listReturnHistoryQuerySchema,
  listReturnHistoryResponseSchema,
  listReturnLotsQuerySchema,
  listReturnLotsResponseSchema,
  opaqueIdSchema,
  resaleFinalizeBlockedResponseSchema,
  resaleFinalizeRequestSchema,
  resalePreviewRequestSchema,
  resalePreviewResponseSchema,
  returnCommitBlockedResponseSchema,
  returnCommitRequestSchema,
  returnPreviewRequestSchema,
  returnPreviewResponseSchema,
  returnSourceDetailSchema,
  returnableQuantityResponseSchema,
  searchReturnSourcesQuerySchema,
  searchReturnSourcesResponseSchema,
} from "@polivo/contracts";
import {
  NotFoundError,
  getReturnLotById,
  listReturnCredits,
  listReturnHistory,
  listReturnLots,
  searchReturnSources,
} from "@polivo/db-local";
import type { FastifyInstance } from "fastify";

import {
  BILLS_CREATE_CAPABILITY,
  BILLS_EDIT_DRAFT_CAPABILITY,
  BILLS_FINALIZE_CAPABILITY,
  commitReturnBlocked,
  previewReturn,
  readReturnSourceDetail,
  readReturnableQuantity,
} from "../commands/return-commands.js";
import {
  commitDeferredRefundBlocked,
  commitDisposalBlocked,
  finalizeResaleBlocked,
  previewDeferredRefund,
  previewDisposal,
  previewResale,
  toReturnCreditItem,
  toReturnLotDetail,
} from "../commands/return-lifecycle-commands.js";
import type { ServiceDependencies } from "../composition.js";
import { resolveBoundStall } from "../context/execution-context.js";
import { AppError, notFoundError, serviceUnavailableError } from "../errors/app-error.js";
import { readRequestAuthMaterial } from "./auth-headers.js";
import { resolveRequestId } from "./request-id.js";
import { parseWithSchema } from "./validation.js";

function requireDatabase(deps: ServiceDependencies) {
  if (!deps.database) {
    throw serviceUnavailableError("Local database is not available.");
  }
  return deps.database;
}

function authorizeReturnRead(
  deps: ServiceDependencies,
  args: {
    requestId: string;
    deviceProof: import("../auth/device-proof.js").DeviceProof;
    sessionSecret: string;
    method: string;
    path: string;
  },
) {
  const auth = deps.authorization.authorize({
    requiredCapability: BILLS_CREATE_CAPABILITY,
    requestId: args.requestId,
    deviceProof: args.deviceProof,
    sessionSecret: args.sessionSecret,
    method: args.method,
    path: args.path,
    touchActivity: false,
  });
  if (auth instanceof AppError) {
    throw auth;
  }
  const allowed =
    auth.capabilities.has(BILLS_CREATE_CAPABILITY) ||
    auth.capabilities.has(BILLS_EDIT_DRAFT_CAPABILITY) ||
    auth.capabilities.has(BILLS_FINALIZE_CAPABILITY);
  if (!allowed) {
    throw new AppError({
      code: "FORBIDDEN",
      message: "Missing return read capability.",
    });
  }
  return auth;
}

function encodeOffsetCursor(offset: number): string {
  return Buffer.from(JSON.stringify({ o: offset }), "utf8").toString("base64url");
}

function decodeOffsetCursor(cursor: string | undefined): number {
  if (cursor === undefined) {
    return 0;
  }
  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as {
      o?: unknown;
    };
    if (typeof parsed.o === "number" && Number.isInteger(parsed.o) && parsed.o >= 0) {
      return parsed.o;
    }
  } catch {
    // fall through
  }
  throw new AppError({ code: "VALIDATION_ERROR", message: "Invalid pagination cursor." });
}

export function registerReturnRoutes(app: FastifyInstance, deps: ServiceDependencies): void {
  app.get("/returns/sources", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "GET",
      path: "/returns/sources",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const query = parseWithSchema(searchReturnSourcesQuerySchema, request.query, "query");
    const offset = decodeOffsetCursor(query.cursor);
    const result = searchReturnSources(database, {
      stallId: binding.stallId,
      query: query.query,
      billNumber: query.billNumber,
      partyQuery: query.partyQuery,
      businessDateFrom: query.businessDateFrom,
      businessDateTo: query.businessDateTo,
      returnMode: query.returnMode,
      limit: query.limit,
      offset,
    });
    const nextOffset = offset + result.items.length;
    const body = searchReturnSourcesResponseSchema.parse({
      items: result.items.map((item) => ({
        saleLineId: item.saleLineId,
        saleId: item.saleId,
        traderBillId: item.traderBillId,
        traderBillNumber: item.traderBillNumber,
        farmerBillId: item.farmerBillId,
        farmerBillNumber: item.farmerBillNumber,
        traderId: item.traderId,
        traderCode: item.traderCode,
        traderDisplayName: item.traderDisplayName,
        farmerId: item.farmerId,
        farmerCode: item.farmerCode,
        farmerDisplayName: item.farmerDisplayName,
        vegetableId: item.vegetableId,
        vegetableCode: item.vegetableCode,
        vegetableDisplayName: item.vegetableDisplayName,
        businessDate: item.businessDate,
        correctionStatus: item.correctionStatus,
        soldWeightHundredths: item.soldWeightHundredths,
        previouslyReturnedHundredths: item.previouslyReturnedHundredths,
        remainingReturnableHundredths: item.remainingReturnableHundredths,
        originalUnitPricePerKgMinor: item.originalUnitPricePerKgMinor,
        originalCommissionRatePerKgMinor: item.originalCommissionRatePerKgMinor,
        sourceBillOutstandingMinor: item.sourceBillOutstandingMinor,
        eligibilityCode: item.eligibilityCode,
        eligibilityMessage: item.eligibilityMessage,
      })),
      nextCursor: nextOffset < result.totalCount ? encodeOffsetCursor(nextOffset) : null,
      totalCount: result.totalCount,
    });
    return reply.send(body);
  });

  app.get("/returns/sources/:saleLineId", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "GET",
      path: "/returns/sources/:saleLineId",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const params = request.params as { saleLineId?: string };
    const saleLineId = parseWithSchema(opaqueIdSchema, params.saleLineId, "saleLineId");
    const detail = readReturnSourceDetail(database, binding.stallId, saleLineId);
    return reply.send(returnSourceDetailSchema.parse(detail));
  });

  app.get("/returns/sources/:saleLineId/returnable", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "GET",
      path: "/returns/sources/:saleLineId/returnable",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const params = request.params as { saleLineId?: string };
    const saleLineId = parseWithSchema(opaqueIdSchema, params.saleLineId, "saleLineId");
    const body = readReturnableQuantity(database, binding.stallId, saleLineId);
    return reply.send(returnableQuantityResponseSchema.parse(body));
  });

  app.get("/returns/history", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "GET",
      path: "/returns/history",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const query = parseWithSchema(listReturnHistoryQuerySchema, request.query, "query");
    const offset = decodeOffsetCursor(query.cursor);
    const result = listReturnHistory(database, {
      stallId: binding.stallId,
      sourceSaleLineId: query.sourceSaleLineId,
      saleId: query.saleId,
      traderBillId: query.traderBillId,
      limit: query.limit,
      offset,
    });
    const nextOffset = offset + result.items.length;
    return reply.send(
      listReturnHistoryResponseSchema.parse({
        items: result.items,
        nextCursor: nextOffset < result.totalCount ? encodeOffsetCursor(nextOffset) : null,
        totalCount: result.totalCount,
      }),
    );
  });

  app.get("/returns/lots", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "GET",
      path: "/returns/lots",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const query = parseWithSchema(listReturnLotsQuerySchema, request.query, "query");
    const offset = decodeOffsetCursor(query.cursor);
    const result = listReturnLots(database, {
      stallId: binding.stallId,
      query: query.query,
      vegetableId: query.vegetableId,
      availableOnly: query.availableOnly,
      limit: query.limit,
      offset,
    });
    const nextOffset = offset + result.items.length;
    return reply.send(
      listReturnLotsResponseSchema.parse({
        items: result.items.map(toReturnLotDetail),
        nextCursor: nextOffset < result.totalCount ? encodeOffsetCursor(nextOffset) : null,
        totalCount: result.totalCount,
      }),
    );
  });

  app.get("/returns/lots/:returnLotId", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "GET",
      path: "/returns/lots/:returnLotId",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const params = request.params as { returnLotId?: string };
    const returnLotId = parseWithSchema(opaqueIdSchema, params.returnLotId, "returnLotId");
    try {
      const lot = getReturnLotById(database, binding.stallId, returnLotId);
      return reply.send(toReturnLotDetail(lot));
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw notFoundError(error.message);
      }
      throw error;
    }
  });

  app.get("/returns/credits", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "GET",
      path: "/returns/credits",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const query = parseWithSchema(listReturnCreditsQuerySchema, request.query, "query");
    const offset = decodeOffsetCursor(query.cursor);
    const result = listReturnCredits(database, {
      stallId: binding.stallId,
      query: query.query,
      traderId: query.traderId,
      availableOnly: query.availableOnly,
      limit: query.limit,
      offset,
    });
    const nextOffset = offset + result.items.length;
    return reply.send(
      listReturnCreditsResponseSchema.parse({
        items: result.items.map(toReturnCreditItem),
        nextCursor: nextOffset < result.totalCount ? encodeOffsetCursor(nextOffset) : null,
        totalCount: result.totalCount,
      }),
    );
  });

  app.post("/returns/refunds/preview", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "POST",
      path: "/returns/refunds/preview",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const body = parseWithSchema(deferredRefundPreviewRequestSchema, request.body, "body");
    const preview = previewDeferredRefund(database, binding.stallId, body);
    return reply.send(deferredRefundPreviewResponseSchema.parse(preview));
  });

  app.post("/returns/refunds", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "POST",
      path: "/returns/refunds",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const body = parseWithSchema(deferredRefundCommitRequestSchema, request.body, "body");
    const blocked = commitDeferredRefundBlocked(database, binding.stallId, body);
    return reply.status(409).send(deferredRefundCommitBlockedResponseSchema.parse(blocked));
  });

  app.post("/returns/resale/preview", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "POST",
      path: "/returns/resale/preview",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const body = parseWithSchema(resalePreviewRequestSchema, request.body, "body");
    const preview = previewResale(database, binding.stallId, body);
    return reply.send(resalePreviewResponseSchema.parse(preview));
  });

  app.post("/returns/resale/finalize", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "POST",
      path: "/returns/resale/finalize",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const body = parseWithSchema(resaleFinalizeRequestSchema, request.body, "body");
    const blocked = finalizeResaleBlocked(database, binding.stallId, body);
    return reply.status(409).send(resaleFinalizeBlockedResponseSchema.parse(blocked));
  });

  app.post("/returns/disposals/preview", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "POST",
      path: "/returns/disposals/preview",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const body = parseWithSchema(disposalPreviewRequestSchema, request.body, "body");
    const preview = previewDisposal(database, binding.stallId, body);
    return reply.send(disposalPreviewResponseSchema.parse(preview));
  });

  app.post("/returns/disposals", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "POST",
      path: "/returns/disposals",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const body = parseWithSchema(disposalCommitRequestSchema, request.body, "body");
    const blocked = commitDisposalBlocked(database, binding.stallId, body);
    return reply.status(409).send(disposalCommitBlockedResponseSchema.parse(blocked));
  });

  app.post("/returns/preview", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "POST",
      path: "/returns/preview",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const body = parseWithSchema(returnPreviewRequestSchema, request.body, "body");
    const preview = previewReturn(database, binding.stallId, body);
    return reply.send(returnPreviewResponseSchema.parse(preview));
  });

  app.post("/returns", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeReturnRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "POST",
      path: "/returns",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const body = parseWithSchema(returnCommitRequestSchema, request.body, "body");
    const blocked = commitReturnBlocked(database, binding.stallId, body);
    // HTTP 409 — commit is intentionally unavailable until Decisions resolve.
    return reply.status(409).send(returnCommitBlockedResponseSchema.parse(blocked));
  });
}
