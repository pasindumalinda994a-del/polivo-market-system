import {
  expenseCommitBlockedResponseSchema,
  expenseOperationResolutionSchema,
  expensePreviewResponseSchema,
  type ExpenseCommitBlockedResponse,
  type ExpenseOperationResolution,
  type ExpensePreviewResponse,
} from "@polivo/contracts";

import {
  authenticatedHostRequest,
  getConnectionRequestGeneration,
  isStaffSignedIn,
  mapHostApiError,
} from "./connection.js";

export type ExpensesApiError = {
  ok: false;
  code: string;
  message: string;
  conflict?: boolean;
  commitBlockers?: string[];
};

export type ExpensesApiResult<T> = { ok: true; data: T; stale?: boolean } | ExpensesApiError;

const UNAUTHENTICATED: ExpensesApiError = {
  ok: false,
  code: "UNAUTHENTICATED",
  message: "Staff session required.",
};

function parseError(status: number, bodyText: string, fallback: string): ExpensesApiError {
  let code = "INTERNAL_ERROR";
  let commitBlockers: string[] | undefined;
  try {
    const parsed = JSON.parse(bodyText) as { code?: string; commitBlockers?: string[] };
    if (typeof parsed.code === "string") code = parsed.code;
    if (Array.isArray(parsed.commitBlockers)) commitBlockers = parsed.commitBlockers;
  } catch {
    // ignore
  }
  return {
    ok: false,
    code,
    message: mapHostApiError(status, bodyText, fallback),
    conflict: status === 409 || code === "CONFLICT",
    commitBlockers,
  };
}

async function hostCall<T>(args: {
  method: "GET" | "POST";
  path: string;
  body?: unknown;
  fallback: string;
  parse: (value: unknown) => T;
  acceptConflict?: (value: unknown) => T;
}): Promise<ExpensesApiResult<T>> {
  if (!isStaffSignedIn()) return UNAUTHENTICATED;
  const generation = getConnectionRequestGeneration();
  try {
    const response = await authenticatedHostRequest({
      method: args.method,
      path: args.path,
      body: args.body,
    });
    if (response.status === 409 && args.acceptConflict) {
      const data = args.acceptConflict(JSON.parse(response.bodyText));
      return {
        ok: false,
        code: "CONFLICT",
        message: (data as { message?: string }).message ?? args.fallback,
        conflict: true,
        commitBlockers: (data as { commitBlockers?: string[] }).commitBlockers,
      };
    }
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, args.fallback);
    }
    const data = args.parse(JSON.parse(response.bodyText));
    return { ok: true, data, stale: getConnectionRequestGeneration() !== generation };
  } catch (error) {
    return {
      ok: false,
      code: "NETWORK_ERROR",
      message: error instanceof Error ? error.message : args.fallback,
    };
  }
}

export function previewExpense(input: unknown): Promise<ExpensesApiResult<ExpensePreviewResponse>> {
  return hostCall({
    method: "POST",
    path: "/expenses/preview",
    body: input,
    fallback: "Expense preview failed.",
    parse: (value) => expensePreviewResponseSchema.parse(value),
  });
}

export function commitExpense(
  input: unknown,
): Promise<ExpensesApiResult<ExpenseCommitBlockedResponse>> {
  return hostCall({
    method: "POST",
    path: "/expenses",
    body: input,
    fallback: "Expense posting is blocked.",
    parse: (value) => expenseCommitBlockedResponseSchema.parse(value),
    acceptConflict: (value) => expenseCommitBlockedResponseSchema.parse(value),
  });
}

export function resolveExpenseOperation(
  operationId: string,
): Promise<ExpensesApiResult<ExpenseOperationResolution>> {
  return hostCall({
    method: "GET",
    path: `/expenses/operations/${encodeURIComponent(operationId)}`,
    fallback: "Expense operation could not be resolved.",
    parse: (value) => expenseOperationResolutionSchema.parse(value),
  });
}
