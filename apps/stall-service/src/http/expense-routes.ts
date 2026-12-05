import {
  expenseCommitBlockedResponseSchema,
  expenseCommitRequestSchema,
  expenseOperationResolutionSchema,
  expensePreviewRequestSchema,
  expensePreviewResponseSchema,
  opaqueIdSchema,
} from "@polivo/contracts";
import type { FastifyInstance, FastifyRequest } from "fastify";

import type { AuthorizedPrincipal } from "../auth/authorization.js";
import type { ServiceDependencies } from "../composition.js";
import { resolveBoundStall } from "../context/execution-context.js";
import { AppError, serviceUnavailableError } from "../errors/app-error.js";
import { readRequestAuthMaterial } from "./auth-headers.js";
import { resolveRequestId } from "./request-id.js";
import { parseWithSchema } from "./validation.js";
import {
  commitExpenseBlocked,
  previewExpense,
  resolveExpenseOperation,
} from "../commands/expense-commands.js";

function requireDatabase(deps: ServiceDependencies) {
  if (!deps.database) {
    throw serviceUnavailableError("Local database is not available.");
  }
  return deps.database;
}

function authorizeExpenseRead(deps: ServiceDependencies, request: FastifyRequest) {
  const requestId = resolveRequestId(request);
  const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
  if (authMaterial instanceof AppError) {
    throw authMaterial;
  }
  const path = request.url.split("?")[0] ?? request.url;
  const base = {
    requestId,
    deviceProof: authMaterial.deviceProof,
    sessionSecret: authMaterial.sessionSecret!,
    method: request.method,
    path,
    touchActivity: false,
  };
  const accounts = deps.authorization.authorize({ ...base, requiredCapability: "accounts.view" });
  if (!(accounts instanceof AppError)) {
    return accounts satisfies AuthorizedPrincipal;
  }
  const reports = deps.authorization.authorize({
    ...base,
    requiredCapability: "reports.view_financial",
  });
  if (reports instanceof AppError) {
    throw reports;
  }
  return reports;
}

export function registerExpenseRoutes(app: FastifyInstance, deps: ServiceDependencies): void {
  app.post("/expenses/preview", async (request, reply) => {
    authorizeExpenseRead(deps, request);
    const body = parseWithSchema(expensePreviewRequestSchema, request.body, "body");
    return reply.send(expensePreviewResponseSchema.parse(previewExpense(body)));
  });

  app.post("/expenses", async (request, reply) => {
    authorizeExpenseRead(deps, request);
    const body = parseWithSchema(expenseCommitRequestSchema, request.body, "body");
    const blocked = commitExpenseBlocked(body);
    return reply.status(409).send(expenseCommitBlockedResponseSchema.parse(blocked));
  });

  app.get("/expenses/operations/:operationId", async (request, reply) => {
    authorizeExpenseRead(deps, request);
    const database = requireDatabase(deps);
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    const params = parseWithSchema(
      opaqueIdSchema,
      (request.params as { operationId?: string }).operationId,
      "params",
    );
    return reply.send(
      expenseOperationResolutionSchema.parse(
        resolveExpenseOperation(database, binding.stallId, params),
      ),
    );
  });
}
