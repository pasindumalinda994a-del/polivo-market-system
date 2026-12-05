import {
  backupCreateResponseSchema,
  backupPolicyPutRequestSchema,
  backupPruneResponseSchema,
  backupVerifyResponseSchema,
  backupWorkspaceStatusSchema,
  type BackupCreateResponse,
  type BackupPolicy,
  type BackupPolicyPutRequest,
  type BackupPruneResponse,
  type BackupVerifyResponse,
  type BackupWorkspaceStatus,
} from "@polivo/contracts";

import {
  authenticatedHostRequest,
  getConnectionRequestGeneration,
  isStaffSignedIn,
  mapHostApiError,
} from "./connection.js";

export type BackupApiError = {
  ok: false;
  code: string;
  message: string;
};

export type BackupApiSuccess<T> = {
  ok: true;
  data: T;
  stale?: boolean;
};

export type BackupApiResult<T> = BackupApiSuccess<T> | BackupApiError;

const UNAUTHENTICATED: BackupApiError = {
  ok: false,
  code: "UNAUTHENTICATED",
  message: "Staff session required.",
};

function parseError(status: number, bodyText: string, fallback: string): BackupApiError {
  let code = "INTERNAL_ERROR";
  let bodyMessage: string | null = null;
  try {
    const parsed = JSON.parse(bodyText) as { code?: string; message?: string };
    if (typeof parsed.code === "string") {
      code = parsed.code;
    }
    if (typeof parsed.message === "string" && parsed.message.trim().length > 0) {
      bodyMessage = parsed.message.trim();
    }
  } catch {
    // ignore
  }
  return {
    ok: false,
    code,
    // Prefer the stall-service message (e.g. policy required) over a generic mapped fallback.
    message: bodyMessage ?? mapHostApiError(status, bodyText, fallback),
  };
}

async function hostCall<T>(args: {
  method: "GET" | "POST" | "PUT";
  path: string;
  body?: unknown;
  fallback: string;
  parse: (value: unknown) => T;
}): Promise<BackupApiResult<T>> {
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

export async function getBackupWorkspace(): Promise<BackupApiResult<BackupWorkspaceStatus>> {
  return hostCall({
    method: "GET",
    path: "/backup/workspace",
    fallback: "Failed to load backup workspace.",
    parse: (value) => backupWorkspaceStatusSchema.parse(value),
  });
}

export async function createBackup(input: {
  requestId: string;
  includeCloudUpload: boolean;
}): Promise<BackupApiResult<BackupCreateResponse>> {
  return hostCall({
    method: "POST",
    path: "/backup/create",
    body: input,
    fallback: "Failed to start backup.",
    parse: (value) => backupCreateResponseSchema.parse(value),
  });
}

export async function retryBackupUpload(input: {
  requestId: string;
  backupId: string;
}): Promise<BackupApiResult<{ jobId: string; message: string }>> {
  return hostCall({
    method: "POST",
    path: "/backup/retry-upload",
    body: input,
    fallback: "Failed to retry cloud upload.",
    parse: (value) => value as { jobId: string; message: string },
  });
}

export async function verifyBackup(input: {
  requestId: string;
  backupId: string;
  targetLevel: string;
}): Promise<BackupApiResult<BackupVerifyResponse>> {
  return hostCall({
    method: "POST",
    path: "/backup/verify",
    body: input,
    fallback: "Failed to verify backup.",
    parse: (value) => backupVerifyResponseSchema.parse(value),
  });
}

export async function pruneBackups(input: {
  requestId: string;
  dryRun: boolean;
  maxDeletes: number;
}): Promise<BackupApiResult<BackupPruneResponse>> {
  return hostCall({
    method: "POST",
    path: "/backup/prune",
    body: input,
    fallback: "Failed to prune backups.",
    parse: (value) => backupPruneResponseSchema.parse(value),
  });
}

export async function pinBackup(input: {
  requestId: string;
  backupId: string;
  pinned: boolean;
}): Promise<BackupApiResult<{ ok: true; pinned: boolean }>> {
  return hostCall({
    method: "POST",
    path: "/backup/pin",
    body: input,
    fallback: "Failed to update pin.",
    parse: (value) => value as { ok: true; pinned: boolean },
  });
}

export async function putBackupPolicy(
  input: BackupPolicyPutRequest | { requestId: string; policy: BackupPolicy },
): Promise<BackupApiResult<{ ok: true }>> {
  const parsed = backupPolicyPutRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Invalid backup policy.",
    };
  }
  return hostCall({
    method: "PUT",
    path: "/backup/policy",
    body: parsed.data,
    fallback: "Failed to save backup policy.",
    parse: (value) => value as { ok: true },
  });
}
