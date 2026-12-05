import {
  localStaffActivateRequestSchema,
  localStaffActivateResponseSchema,
  localStaffActivationCandidatesResponseSchema,
  localStaffSessionResponseSchema,
  localStaffSignInRequestSchema,
  localStaffSignInResponseSchema,
  localStaffSignOutRequestSchema,
  localStaffSignOutResponseSchema,
  localStaffSetupOwnerRequestSchema,
  localStaffSetupOwnerResponseSchema,
  localStaffSetupStatusResponseSchema,
} from "@polivo/contracts";
import {
  getStallBinding,
  listLocalStaffByCloudMembershipId,
  tryGetLocalStaffById,
} from "@polivo/db-local";
import type { FastifyInstance } from "fastify";

import { AppError, forbiddenError } from "../errors/app-error.js";
import type { ServiceDependencies } from "../composition.js";
import {
  createHttpSetupGrantRedeemer,
  type SetupGrantRedeemer,
} from "../auth/setup-grant-redeem.js";
import {
  listStaffActivationCandidates,
  readLocalSetupStatus,
  resolveActivationCapabilities,
} from "../auth/staff-activation-from-snapshot.js";
import { activateLocalStaff, setupFirstLocalOwner } from "../auth/staff-admin.js";
import { lookupCurrentSession, signInLocalStaff, signOutLocalStaff } from "../auth/staff-login.js";
import { readDeviceProofFromHeaders, readRequestAuthMaterial, readSessionSecretFromHeaders } from "./auth-headers.js";
import { assertLoopbackOnly } from "./loopback-guard.js";
import { resolveRequestId } from "./request-id.js";
import { parseWithSchema } from "./validation.js";

export type RegisterLocalStaffRoutesOptions = {
  setupGrantRedeemer?: SetupGrantRedeemer;
  enrollmentBaseUrl?: string;
};

function authorizeLocalOwner(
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
    requiredCapability: "settings.manage",
    requestId: args.requestId,
    deviceProof: args.deviceProof,
    sessionSecret: args.sessionSecret,
    method: args.method,
    path: args.path,
    touchActivity: true,
  });
  if (auth instanceof AppError) {
    throw auth;
  }
  const database = deps.database;
  if (!database) {
    throw new AppError({
      code: "SERVICE_UNAVAILABLE",
      message: "Local database is not available.",
    });
  }
  const staff = tryGetLocalStaffById(database, auth.actorRef);
  if (staff === null || !staff.isLocalOwner || staff.status !== "active") {
    throw forbiddenError("Only the local owner may manage staff.");
  }
  return { auth, staff };
}

export function registerLocalStaffRoutes(
  app: FastifyInstance,
  deps: ServiceDependencies,
  options: RegisterLocalStaffRoutesOptions = {},
): void {
  const redeemer =
    options.setupGrantRedeemer ??
    createHttpSetupGrantRedeemer({
      baseUrl:
        options.enrollmentBaseUrl ??
        process.env.POLIVO_ENROLLMENT_BASE_URL ??
        "http://localhost:3000",
    });

  app.post("/local-auth/sign-in", async (request, reply) => {
    const database = deps.database;
    if (!database) {
      throw new AppError({
        code: "SERVICE_UNAVAILABLE",
        message: "Local database is not available.",
      });
    }
    const requestId = resolveRequestId(request);
    const body = parseWithSchema(localStaffSignInRequestSchema, request.body, "body");
    const result = signInLocalStaff(
      {
        database,
        secureStorage: deps.secureStorage,
        offlinePolicy: deps.offlinePolicy,
        now: deps.now,
        createId: deps.createId,
      },
      {
        staffCode: body.staffCode,
        secret: body.secret,
        deviceProof: body.deviceProof,
        method: "POST",
        path: "/local-auth/sign-in",
        requestId,
      },
    );
    if (result instanceof AppError) {
      throw result;
    }
    const response = localStaffSignInResponseSchema.parse(result);
    return reply.status(200).header("x-request-id", requestId).send(response);
  });

  app.get("/local-auth/session", async (request, reply) => {
    const database = deps.database;
    if (!database) {
      throw new AppError({
        code: "SERVICE_UNAVAILABLE",
        message: "Local database is not available.",
      });
    }
    const requestId = resolveRequestId(request);
    const deviceProof = readDeviceProofFromHeaders(request);
    if (deviceProof instanceof AppError) {
      throw deviceProof;
    }
    const sessionSecret = readSessionSecretFromHeaders(request);
    if (typeof sessionSecret !== "string") {
      throw sessionSecret;
    }
    const result = lookupCurrentSession(
      {
        database,
        secureStorage: deps.secureStorage,
        offlinePolicy: deps.offlinePolicy,
        now: deps.now,
        createId: deps.createId,
      },
      {
        deviceProof,
        sessionSecret,
        method: "GET",
        path: "/local-auth/session",
      },
    );
    if (result instanceof AppError) {
      throw result;
    }
    const response = localStaffSessionResponseSchema.parse(result);
    return reply.status(200).header("x-request-id", requestId).send(response);
  });

  app.post("/local-auth/sign-out", async (request, reply) => {
    const database = deps.database;
    if (!database) {
      throw new AppError({
        code: "SERVICE_UNAVAILABLE",
        message: "Local database is not available.",
      });
    }
    const requestId = resolveRequestId(request);
    const body = parseWithSchema(localStaffSignOutRequestSchema, request.body, "body");
    const sessionSecret = readSessionSecretFromHeaders(request);
    if (typeof sessionSecret !== "string") {
      throw sessionSecret;
    }
    const result = signOutLocalStaff(
      {
        database,
        secureStorage: deps.secureStorage,
        offlinePolicy: deps.offlinePolicy,
        now: deps.now,
        createId: deps.createId,
      },
      {
        deviceProof: body.deviceProof,
        sessionSecret,
        method: "POST",
        path: "/local-auth/sign-out",
        requestId,
      },
    );
    if (result instanceof AppError) {
      throw result;
    }
    const response = localStaffSignOutResponseSchema.parse(result);
    return reply.status(200).header("x-request-id", requestId).send(response);
  });

  app.get("/local-auth/setup-status", async (request, reply) => {
    assertLoopbackOnly(request, reply);
    const database = deps.database;
    if (!database) {
      throw new AppError({
        code: "SERVICE_UNAVAILABLE",
        message: "Local database is not available.",
      });
    }
    const requestId = resolveRequestId(request);
    const response = localStaffSetupStatusResponseSchema.parse(readLocalSetupStatus(database));
    return reply.status(200).header("x-request-id", requestId).send(response);
  });

  app.post("/local-auth/setup-owner", async (request, reply) => {
    assertLoopbackOnly(request, reply);
    const database = deps.database;
    if (!database) {
      throw new AppError({
        code: "SERVICE_UNAVAILABLE",
        message: "Local database is not available.",
      });
    }
    const requestId = resolveRequestId(request);
    const body = parseWithSchema(localStaffSetupOwnerRequestSchema, request.body, "body");
    const binding = getStallBinding(database);
    const proof = await redeemer.redeem({
      setupGrantSecret: body.setupGrantSecret,
      tenantId: binding.tenantId,
    });
    if (proof instanceof AppError) {
      throw proof;
    }
    const result = setupFirstLocalOwner(
      { database, now: deps.now, createId: deps.createId },
      {
        staffCode: body.staffCode,
        secret: body.secret,
        displayName: body.displayName,
        proof,
        requestId,
      },
    );
    if (result instanceof AppError) {
      throw result;
    }
    const response = localStaffSetupOwnerResponseSchema.parse(result);
    return reply.status(200).header("x-request-id", requestId).send(response);
  });

  app.get("/local-auth/staff-activation-candidates", async (request, reply) => {
    const database = deps.database;
    if (!database) {
      throw new AppError({
        code: "SERVICE_UNAVAILABLE",
        message: "Local database is not available.",
      });
    }
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    authorizeLocalOwner(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "GET",
      path: "/local-auth/staff-activation-candidates",
    });
    const candidates = listStaffActivationCandidates(database);
    const response = localStaffActivationCandidatesResponseSchema.parse(candidates);
    return reply.status(200).header("x-request-id", requestId).send(response);
  });

  app.post("/local-auth/activate-staff", async (request, reply) => {
    const database = deps.database;
    if (!database) {
      throw new AppError({
        code: "SERVICE_UNAVAILABLE",
        message: "Local database is not available.",
      });
    }
    const requestId = resolveRequestId(request);
    const authMaterial = readRequestAuthMaterial(request, { requireSession: true });
    if (authMaterial instanceof AppError) {
      throw authMaterial;
    }
    const { staff: owner } = authorizeLocalOwner(deps, {
      requestId,
      deviceProof: authMaterial.deviceProof,
      sessionSecret: authMaterial.sessionSecret!,
      method: "POST",
      path: "/local-auth/activate-staff",
    });
    const body = parseWithSchema(localStaffActivateRequestSchema, request.body, "body");
    const binding = getStallBinding(database);
    const existing = listLocalStaffByCloudMembershipId(
      database,
      binding.tenantId,
      body.cloudMembershipId,
    );
    const activeExisting = existing.find((row) => row.status === "active");
    if (activeExisting) {
      const response = localStaffActivateResponseSchema.parse({
        staffId: activeExisting.id,
        staffCode: activeExisting.staffCode,
        alreadyActive: true,
      });
      return reply.status(200).header("x-request-id", requestId).send(response);
    }

    const resolved = resolveActivationCapabilities(database, {
      cloudMembershipId: body.cloudMembershipId,
      capabilities: body.capabilities,
      sourceRevision: body.sourceRevision,
    });
    if (resolved instanceof AppError) {
      throw resolved;
    }

    const result = activateLocalStaff(
      { database, now: deps.now, createId: deps.createId },
      {
        actorStaffId: owner.id,
        staffCode: body.staffCode,
        secret: body.secret,
        displayName: body.displayName?.trim() || body.staffCode,
        cloudMembershipId: body.cloudMembershipId,
        capabilities: resolved.capabilities,
        sourceRevision: resolved.sourceRevision,
        requestId,
      },
    );
    if (result instanceof AppError) {
      throw result;
    }
    const response = localStaffActivateResponseSchema.parse({
      staffId: result.staffId,
      staffCode: body.staffCode.trim(),
      alreadyActive: false,
    });
    return reply.status(200).header("x-request-id", requestId).send(response);
  });
}
