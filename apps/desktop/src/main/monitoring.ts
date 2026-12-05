import {
  monitoringAcknowledgeAlertResponseSchema,
  monitoringAlertListResponseSchema,
  monitoringOperationalStatusSchema,
  supportDiagnosticExportContentResponseSchema,
  supportDiagnosticExportResponseSchema,
  supportDiagnosticPreviewResponseSchema,
  type MonitoringAcknowledgeAlertResponse,
  type MonitoringAlertListResponse,
  type MonitoringOperationalStatus,
  type SupportDiagnosticCategory,
  type SupportDiagnosticExportResponse,
  type SupportDiagnosticPreviewResponse,
} from "@polivo/contracts";
import { dialog } from "electron";
import { writeFile } from "node:fs/promises";

import {
  authenticatedHostRequest,
  getConnectionRequestGeneration,
  isStaffSignedIn,
  mapHostApiError,
} from "./connection.js";

export type MonitoringApiError = {
  ok: false;
  code: string;
  message: string;
};

export type MonitoringApiSuccess<T> = {
  ok: true;
  data: T;
  stale?: boolean;
};

export type MonitoringApiResult<T> = MonitoringApiSuccess<T> | MonitoringApiError;

const UNAUTHENTICATED: MonitoringApiError = {
  ok: false,
  code: "UNAUTHENTICATED",
  message: "Staff session required.",
};

function parseError(status: number, bodyText: string, fallback: string): MonitoringApiError {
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
}): Promise<MonitoringApiResult<T>> {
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
    if (getConnectionRequestGeneration() !== generation) {
      return { ok: false, code: "STALE", message: "Connection changed during request." };
    }
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, args.fallback);
    }
    let json: unknown;
    try {
      json = JSON.parse(response.bodyText);
    } catch {
      return { ok: false, code: "INTERNAL_ERROR", message: args.fallback };
    }
    return { ok: true, data: args.parse(json) };
  } catch (error) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: error instanceof Error ? error.message : args.fallback,
    };
  }
}

export async function getMonitoringStatus(): Promise<
  MonitoringApiResult<MonitoringOperationalStatus>
> {
  return hostCall({
    method: "GET",
    path: "/monitoring/status",
    fallback: "Unable to load monitoring status.",
    parse: (value) => monitoringOperationalStatusSchema.parse(value),
  });
}

export async function listMonitoringAlerts(input?: {
  includeResolved?: boolean;
}): Promise<MonitoringApiResult<MonitoringAlertListResponse>> {
  const query = input?.includeResolved ? "?includeResolved=true" : "";
  return hostCall({
    method: "GET",
    path: `/monitoring/alerts${query}`,
    fallback: "Unable to load alerts.",
    parse: (value) => monitoringAlertListResponseSchema.parse(value),
  });
}

export async function acknowledgeMonitoringAlert(input: {
  incidentId: string;
}): Promise<MonitoringApiResult<MonitoringAcknowledgeAlertResponse>> {
  return hostCall({
    method: "POST",
    path: "/monitoring/alerts/acknowledge",
    body: input,
    fallback: "Unable to acknowledge alert.",
    parse: (value) => monitoringAcknowledgeAlertResponseSchema.parse(value),
  });
}

export async function previewSupportDiagnostics(input: {
  categories: SupportDiagnosticCategory[];
  fromObservedAt?: string;
  toObservedAt?: string;
}): Promise<MonitoringApiResult<SupportDiagnosticPreviewResponse>> {
  return hostCall({
    method: "POST",
    path: "/monitoring/diagnostics/preview",
    body: input,
    fallback: "Unable to preview support diagnostics.",
    parse: (value) => supportDiagnosticPreviewResponseSchema.parse(value),
  });
}

export async function exportSupportDiagnostics(input: {
  categories: SupportDiagnosticCategory[];
  fromObservedAt?: string;
  toObservedAt?: string;
}): Promise<MonitoringApiResult<SupportDiagnosticExportResponse & { savedPath?: string }>> {
  const created = await hostCall({
    method: "POST",
    path: "/monitoring/diagnostics/export",
    body: input,
    fallback: "Unable to create support diagnostic export.",
    parse: (value) => supportDiagnosticExportResponseSchema.parse(value),
  });
  if (!created.ok) {
    return created;
  }

  const artifact = await hostCall({
    method: "GET",
    path: `/monitoring/diagnostics/exports/${encodeURIComponent(created.data.exportId)}`,
    fallback: "Unable to download support diagnostic export.",
    parse: (value) => supportDiagnosticExportContentResponseSchema.parse(value),
  });
  if (!artifact.ok) {
    return artifact;
  }

  const save = await dialog.showSaveDialog({
    title: "Save support diagnostics",
    defaultPath: artifact.data.defaultFileName || created.data.defaultFileName,
    filters: [{ name: "JSON", extensions: ["json"] }],
  });
  if (save.canceled || !save.filePath) {
    return {
      ok: false,
      code: "CANCELLED",
      message: "Save cancelled.",
    };
  }
  await writeFile(save.filePath, artifact.data.contentJson, "utf8");
  return {
    ok: true,
    data: { ...created.data, savedPath: save.filePath },
  };
}
