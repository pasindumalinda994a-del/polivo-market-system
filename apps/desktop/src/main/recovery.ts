import {
  recoveryAssessResponseSchema,
  recoveryJobActionResponseSchema,
  recoveryPrepareResponseSchema,
  recoveryStartResponseSchema,
  recoveryWorkspaceStatusSchema,
  type RecoveryAssessResponse,
  type RecoveryJobActionResponse,
  type RecoveryPrepareResponse,
  type RecoveryStartResponse,
  type RecoveryWorkspaceStatus,
} from "@polivo/contracts";

import {
  authenticatedHostRequest,
  getConnectionRequestGeneration,
  isStaffSignedIn,
  mapHostApiError,
} from "./connection.js";

export type RecoveryApiError = {
  ok: false;
  code: string;
  message: string;
};

export type RecoveryApiSuccess<T> = {
  ok: true;
  data: T;
  stale?: boolean;
};

export type RecoveryApiResult<T> = RecoveryApiSuccess<T> | RecoveryApiError;

const UNAUTHENTICATED: RecoveryApiError = {
  ok: false,
  code: "UNAUTHENTICATED",
  message: "Staff session required.",
};

function parseError(status: number, bodyText: string, fallback: string): RecoveryApiError {
  let code = "INTERNAL_ERROR";
  try {
    const parsed = JSON.parse(bodyText) as { code?: string; message?: string };
    if (typeof parsed.code === "string") {
      code = parsed.code;
    }
  } catch {
    // ignore
  }
  return {
    ok: false,
    code,
    message: mapHostApiError(status, bodyText, fallback),
  };
}

async function hostCall<T>(args: {
  method: "GET" | "POST";
  path: string;
  body?: unknown;
  fallback: string;
  parse: (value: unknown) => T;
}): Promise<RecoveryApiResult<T>> {
  if (!isStaffSignedIn()) {
    return UNAUTHENTICATED;
  }
  const generation = getConnectionRequestGeneration();
  try {
    const response = await authenticatedHostRequest({
      method: args.method,
      path: args.path,
      body: args.body,
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, args.fallback);
    }
    const data = args.parse(JSON.parse(response.bodyText));
    if (getConnectionRequestGeneration() !== generation) {
      return { ok: true, data, stale: true };
    }
    return { ok: true, data };
  } catch (error) {
    return {
      ok: false,
      code: "NETWORK_ERROR",
      message: error instanceof Error ? error.message : args.fallback,
    };
  }
}

export async function getRecoveryWorkspace(): Promise<RecoveryApiResult<RecoveryWorkspaceStatus>> {
  return hostCall({
    method: "GET",
    path: "/recovery/workspace",
    fallback: "Failed to load recovery workspace.",
    parse: (value) => recoveryWorkspaceStatusSchema.parse(value),
  });
}

export async function startRecovery(input: {
  protocolVersion: "1";
  scenario: string;
  backupId: string;
  artifactSource: "local" | "off_host" | "cloud";
  idempotencyKey: string;
}): Promise<RecoveryApiResult<RecoveryStartResponse>> {
  return hostCall({
    method: "POST",
    path: "/recovery/start",
    body: input,
    fallback: "Failed to start recovery.",
    parse: (value) => recoveryStartResponseSchema.parse(value),
  });
}

export async function prepareRecovery(input: {
  protocolVersion: "1";
  recoveryJobId: string;
}): Promise<RecoveryApiResult<RecoveryPrepareResponse>> {
  return hostCall({
    method: "POST",
    path: "/recovery/prepare",
    body: input,
    fallback: "Failed to prepare recovery candidate.",
    parse: (value) => recoveryPrepareResponseSchema.parse(value),
  });
}

export async function assessRecovery(input: {
  protocolVersion: "1";
  recoveryJobId: string;
}): Promise<RecoveryApiResult<RecoveryAssessResponse>> {
  return hostCall({
    method: "POST",
    path: "/recovery/assess",
    body: input,
    fallback: "Failed to assess recovery.",
    parse: (value) => recoveryAssessResponseSchema.parse(value),
  });
}

export async function confirmRecoveryPlan(input: {
  protocolVersion: "1";
  recoveryJobId: string;
  planFingerprint: string;
  oldHostIsolationAttested?: boolean;
}): Promise<RecoveryApiResult<RecoveryJobActionResponse>> {
  return hostCall({
    method: "POST",
    path: "/recovery/confirm-plan",
    body: input,
    fallback: "Failed to confirm recovery plan.",
    parse: (value) => recoveryJobActionResponseSchema.parse(value),
  });
}

export async function cutoverRecovery(input: {
  protocolVersion: "1";
  recoveryJobId: string;
  planFingerprint: string;
}): Promise<RecoveryApiResult<RecoveryJobActionResponse>> {
  return hostCall({
    method: "POST",
    path: "/recovery/cutover",
    body: input,
    fallback: "Failed to perform recovery cutover.",
    parse: (value) => recoveryJobActionResponseSchema.parse(value),
  });
}

export async function activateRecovery(input: {
  protocolVersion: "1";
  recoveryJobId: string;
}): Promise<RecoveryApiResult<RecoveryJobActionResponse>> {
  return hostCall({
    method: "POST",
    path: "/recovery/activate",
    body: input,
    fallback: "Failed to activate recovery.",
    parse: (value) => recoveryJobActionResponseSchema.parse(value),
  });
}

export async function cancelRecovery(input: {
  protocolVersion: "1";
  recoveryJobId: string;
  reason: string;
}): Promise<RecoveryApiResult<RecoveryJobActionResponse>> {
  return hostCall({
    method: "POST",
    path: "/recovery/cancel",
    body: input,
    fallback: "Failed to cancel recovery.",
    parse: (value) => recoveryJobActionResponseSchema.parse(value),
  });
}
