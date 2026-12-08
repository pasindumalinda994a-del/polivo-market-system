import {
  catalogCalculationPreviewRequestSchema,
  catalogCalculationPreviewResponseSchema,
  changeVegetablePackageRuleStatusRequestSchema,
  idempotencyKeySchema,
  listVegetablePackageRulesResponseSchema,
  opaqueIdSchema,
  saveVegetablePackageRuleRequestSchema,
} from "@polivo/contracts";
import {
  getPackageTypeById,
  getVegetableById,
  getVegetablePackageRule,
  listPackageTypeVegetableRules,
  listVegetablePackageRules,
} from "@polivo/db-local";
import { calculatePackageRulePreview, DomainError } from "@polivo/domain";
import type { FastifyInstance } from "fastify";

import {
  runChangeVegetablePackageRuleStatusCommand,
  runSaveVegetablePackageRuleCommand,
  toVegetablePackageRuleDto,
} from "../commands/catalog-rule-commands.js";
import { loadActiveDomainCommissionPolicy } from "../commands/sale-commands.js";
import { CATALOG_MANAGE_CAPABILITY } from "../commands/vegetable-commands.js";
import { requireCommandDeps, type ServiceDependencies } from "../composition.js";
import { resolveBoundStall } from "../context/execution-context.js";
import {
  AppError,
  conflictError,
  notFoundError,
  serviceUnavailableError,
  validationError,
} from "../errors/app-error.js";
import { readRequestAuthMaterial } from "./auth-headers.js";
import { resolveRequestId } from "./request-id.js";
import { parseWithSchema } from "./validation.js";

const COMMISSION_MANAGE_CAPABILITY = "commission.manage";

function requireDatabase(deps: ServiceDependencies) {
  if (!deps.database) {
    throw serviceUnavailableError("Local database is not available.");
  }
  return deps.database;
}

function authorizeCatalogAccess(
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
    requiredCapability: CATALOG_MANAGE_CAPABILITY,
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
  if (!auth.capabilities.has(CATALOG_MANAGE_CAPABILITY)) {
    throw new AppError({
      code: "FORBIDDEN",
      message: `Missing capability: ${CATALOG_MANAGE_CAPABILITY}`,
    });
  }
  return auth;
}

function parseIdempotencyKey(request: { headers: Record<string, unknown> }): string {
  const header = request.headers["idempotency-key"];
  const raw = Array.isArray(header) ? header[0] : header;
  return parseWithSchema(idempotencyKeySchema, raw, "idempotency-key header");
}

function mapDomainError(error: unknown): never {
  if (error instanceof DomainError) {
    throw validationError(error.message, [
      { path: error.code, code: error.code, message: error.message },
    ]);
  }
  throw error;
}

/**
 * Vegetable-specific packaging rules and the read-only calculation preview.
 * Mutations require catalog.manage. The preview does not post financial records.
 */
export function registerCatalogRuleRoutes(app: FastifyInstance, deps: ServiceDependencies): void {
  app.get("/vegetables/:vegetableId/package-rules", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const vegetableId = parseWithSchema(
      opaqueIdSchema,
      (request.params as { vegetableId: string }).vegetableId,
      "vegetable id",
    );
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeCatalogAccess(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "GET",
      path: `/vegetables/${vegetableId}/package-rules`,
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    if (getVegetableById(database, binding.stallId, vegetableId) === null) {
      throw notFoundError("Vegetable not found for this stall.");
    }
    const items = listVegetablePackageRules(database, binding.stallId, vegetableId).map(
      toVegetablePackageRuleDto,
    );
    const body = listVegetablePackageRulesResponseSchema.parse({ items });
    return reply.status(200).header("x-request-id", requestId).send(body);
  });

  app.get("/package-types/:packageTypeId/vegetable-rules", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const packageTypeId = parseWithSchema(
      opaqueIdSchema,
      (request.params as { packageTypeId: string }).packageTypeId,
      "package type id",
    );
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeCatalogAccess(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "GET",
      path: `/package-types/${packageTypeId}/vegetable-rules`,
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }
    if (getPackageTypeById(database, binding.stallId, packageTypeId) === null) {
      throw notFoundError("Package type not found for this stall.");
    }
    const items = listPackageTypeVegetableRules(database, binding.stallId, packageTypeId).map(
      toVegetablePackageRuleDto,
    );
    const body = listVegetablePackageRulesResponseSchema.parse({ items });
    return reply.status(200).header("x-request-id", requestId).send(body);
  });

  app.put("/vegetables/:vegetableId/package-rules/:packageTypeId", async (request, reply) => {
    requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const vegetableId = parseWithSchema(
      opaqueIdSchema,
      (request.params as { vegetableId: string }).vegetableId,
      "vegetable id",
    );
    const packageTypeId = parseWithSchema(
      opaqueIdSchema,
      (request.params as { packageTypeId: string }).packageTypeId,
      "package type id",
    );
    const body = parseWithSchema(saveVegetablePackageRuleRequestSchema, request.body, "body");
    const idempotencyKey = parseIdempotencyKey(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    const path = `/vegetables/${vegetableId}/package-rules/${packageTypeId}`;
    const result = runSaveVegetablePackageRuleCommand(
      requireCommandDeps(deps),
      { vegetableId, packageTypeId, ...body },
      {
        requestId,
        idempotencyKey,
        deviceProof: authMaterial.deviceProof,
        sessionSecret: authMaterial.sessionSecret,
        method: "PUT",
        path,
      },
    );
    return reply.status(200).header("x-request-id", requestId).send(result);
  });

  app.patch(
    "/vegetables/:vegetableId/package-rules/:packageTypeId/status",
    async (request, reply) => {
      requireDatabase(deps);
      const requestId = resolveRequestId(request);
      const vegetableId = parseWithSchema(
        opaqueIdSchema,
        (request.params as { vegetableId: string }).vegetableId,
        "vegetable id",
      );
      const packageTypeId = parseWithSchema(
        opaqueIdSchema,
        (request.params as { packageTypeId: string }).packageTypeId,
        "package type id",
      );
      const body = parseWithSchema(
        changeVegetablePackageRuleStatusRequestSchema,
        request.body,
        "body",
      );
      const idempotencyKey = parseIdempotencyKey(request);
      const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
      if (authMaterial instanceof AppError) {
        throw authMaterial;
      }
      const path = `/vegetables/${vegetableId}/package-rules/${packageTypeId}/status`;
      const result = runChangeVegetablePackageRuleStatusCommand(
        requireCommandDeps(deps),
        { vegetableId, packageTypeId, ...body },
        {
          requestId,
          idempotencyKey,
          deviceProof: authMaterial.deviceProof,
          sessionSecret: authMaterial.sessionSecret,
          method: "PATCH",
          path,
        },
      );
      return reply.status(200).header("x-request-id", requestId).send(result);
    },
  );

  app.post("/catalog/calculation-preview", async (request, reply) => {
    const database = requireDatabase(deps);
    const requestId = resolveRequestId(request);
    const body = parseWithSchema(catalogCalculationPreviewRequestSchema, request.body, "body");
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    const auth = authorizeCatalogAccess(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "POST",
      path: "/catalog/calculation-preview",
    });
    const binding = resolveBoundStall(database);
    if (binding instanceof AppError) {
      throw binding;
    }

    const vegetable = getVegetableById(database, binding.stallId, body.vegetableId);
    if (vegetable === null) {
      throw notFoundError("Vegetable not found for this stall.");
    }
    if (!vegetable.isActive) {
      throw validationError("Inactive vegetables cannot be used for a new calculation preview.", [
        { path: "vegetableId", code: "INACTIVE_RECORD", message: "Vegetable is inactive." },
      ]);
    }
    const packageType = getPackageTypeById(database, binding.stallId, body.packageTypeId);
    if (packageType === null) {
      throw notFoundError("Package type not found for this stall.");
    }
    if (!packageType.isActive) {
      throw validationError(
        "Inactive package types cannot be used for a new calculation preview.",
        [{ path: "packageTypeId", code: "INACTIVE_RECORD", message: "Package type is inactive." }],
      );
    }
    const rule = getVegetablePackageRule(
      database,
      binding.stallId,
      body.vegetableId,
      body.packageTypeId,
    );
    if (rule === null) {
      throw validationError("No packaging rule is configured for this vegetable and package.", [
        {
          path: "packageTypeId",
          code: "MISSING_PACKAGE_RULE",
          message: "Missing packaging rule. Zero deduction and zero rent were not assumed.",
        },
      ]);
    }
    if (!rule.isActive) {
      throw validationError("The packaging rule is inactive.", [
        { path: "packageTypeId", code: "INACTIVE_RULE", message: "Packaging rule is inactive." },
      ]);
    }
    if (rule.revision !== body.expectedRuleRevision) {
      throw conflictError("Packaging rule changed. Refresh the preview before continuing.");
    }

    const includeCommission = auth.capabilities.has(COMMISSION_MANAGE_CAPABILITY);
    const policy = includeCommission
      ? loadActiveDomainCommissionPolicy(database, binding.stallId)
      : null;

    let calculated;
    try {
      calculated = calculatePackageRulePreview({
        grossWeightHundredths: body.grossWeightHundredths,
        packageQuantity: body.packageQuantity,
        deductionPerPackageHundredths: rule.deductionWeightHundredths,
        rentPerPackageMinor: rule.rentPerPackageMinor,
        pricePerKgMinor: body.pricePerKgMinor,
        commissionPolicy: policy,
      });
    } catch (error) {
      mapDomainError(error);
    }

    const response = catalogCalculationPreviewResponseSchema.parse({
      grossWeightHundredths: calculated.grossWeightHundredths,
      packageQuantity: calculated.packageQuantity,
      deductionPerPackageHundredths: calculated.deductionPerPackageHundredths,
      totalWeightDeductionHundredths: calculated.totalWeightDeductionHundredths,
      netBillingWeightHundredths: calculated.netBillingWeightHundredths,
      pricePerKgMinor: calculated.pricePerKgMinor,
      vegetableValueMinor: calculated.vegetableValueMinor,
      rentPerPackageMinor: calculated.rentPerPackageMinor,
      totalPackagingRentMinor: calculated.totalPackagingRentMinor,
      buyerLineTotalMinor: calculated.buyerLineTotalMinor,
      unroundedBuyerTotalMinor: calculated.rounding.unroundedTotalMinor,
      nearestRupeeTotalMinor: calculated.rounding.nearestRupeeTotalMinor,
      roundingDifferenceMinor: calculated.rounding.roundingDifferenceMinor,
      roundingAuthoritative: false,
      roundingRuleId: calculated.rounding.roundingRuleId,
      postingEnabled: false,
      zeroNetWeight: calculated.zeroNetWeight,
      zeroNetPostable: false,
      ruleId: rule.id,
      ruleRevision: rule.revision,
      commissionAvailability: !includeCommission
        ? "not_authorized"
        : policy === null
          ? "no_active_policy"
          : "included",
      commission:
        calculated.commission === null || calculated.farmerEntitlementMinor === null
          ? null
          : {
              policyId: calculated.commission.policyId,
              versionId: calculated.commission.versionId,
              bandId: calculated.commission.bandId,
              appliedRatePerKgMinor: calculated.commission.appliedRatePerKgMinor,
              commissionMinor: calculated.commission.commissionMinor,
              farmerEntitlementMinor: calculated.farmerEntitlementMinor,
            },
    });
    return reply.status(200).header("x-request-id", requestId).send(response);
  });
}
