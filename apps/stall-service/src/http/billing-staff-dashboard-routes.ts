import {
  billingStaffDashboardQuerySchema,
  billingStaffDashboardResponseSchema,
} from "@polivo/contracts";
import { loadBillingStaffDashboard, RowMappingError } from "@polivo/db-local";
import type { FastifyInstance } from "fastify";

import {
  BILLS_CREATE_CAPABILITY,
  BILLS_EDIT_DRAFT_CAPABILITY,
  BILLS_FINALIZE_CAPABILITY,
} from "../commands/sale-commands.js";
import type { ServiceDependencies } from "../composition.js";
import { resolveBoundStall } from "../context/execution-context.js";
import { AppError, serviceUnavailableError } from "../errors/app-error.js";
import { readRequestAuthMaterial } from "./auth-headers.js";
import { resolveRequestId } from "./request-id.js";
import { parseWithSchema } from "./validation.js";

function authorizeBillRead(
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
      message: "Missing billing capability.",
    });
  }
  return auth;
}

function parseOffset(cursor: string | undefined): number {
  if (cursor === undefined) {
    return 0;
  }
  if (!/^\d+$/.test(cursor)) {
    throw new AppError({
      code: "VALIDATION_ERROR",
      message: "Invalid pagination cursor.",
      issues: [
        {
          path: "cursor",
          code: "invalid_type",
          message: "Cursor must be a non-negative integer offset.",
        },
      ],
    });
  }
  return Number.parseInt(cursor, 10);
}

/**
 * Read-only Billing Staff dashboard projection.
 * Uses the existing bills.create read gate. It does not grant capabilities or post money.
 */
export function registerBillingStaffDashboardRoutes(
  app: FastifyInstance,
  deps: ServiceDependencies,
): void {
  app.get("/billing-staff/dashboard", async (request, reply) => {
    if (!deps.database) {
      throw serviceUnavailableError("Local database is not available.");
    }
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeBillRead(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "GET",
      path: "/billing-staff/dashboard",
    });
    const binding = resolveBoundStall(deps.database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const query = parseWithSchema(billingStaffDashboardQuerySchema, request.query, "query");
    const observedAt = deps.now();
    const businessDate =
      query.businessDate === "today" ? observedAt.slice(0, 10) : query.businessDate;
    let record;
    try {
      record = loadBillingStaffDashboard(deps.database, {
        stallId: binding.stallId,
        observedAt,
        businessDate,
        limit: query.limit,
        buyerReceived: {
          search: query.buyerReceivedSearch,
          offset: parseOffset(query.buyerReceivedCursor),
        },
        buyerRemaining: {
          search: query.buyerRemainingSearch,
          offset: parseOffset(query.buyerRemainingCursor),
        },
        buyerOpen: {
          search: query.buyerOpenSearch,
          offset: parseOffset(query.buyerOpenCursor),
        },
        farmerPaid: {
          search: query.farmerPaidSearch,
          offset: parseOffset(query.farmerPaidCursor),
        },
        farmerRemaining: {
          search: query.farmerRemainingSearch,
          offset: parseOffset(query.farmerRemainingCursor),
        },
        farmerOpen: {
          search: query.farmerOpenSearch,
          offset: parseOffset(query.farmerOpenCursor),
        },
        recentOffset: parseOffset(query.recentCursor),
      });
    } catch (error) {
      if (error instanceof RowMappingError) {
        throw new AppError({
          code: "INTERNAL_ERROR",
          message: error.message,
          exposeMessage: true,
          cause: error,
        });
      }
      throw error;
    }
    const parsed = billingStaffDashboardResponseSchema.safeParse(record);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const path =
        issue === undefined || issue.path.length === 0 ? "response" : issue.path.join(".");
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: `Dashboard projection did not match the contract at ${path}.`,
        exposeMessage: true,
      });
    }
    return reply.status(200).header("x-request-id", requestId).send(parsed.data);
  });
}
