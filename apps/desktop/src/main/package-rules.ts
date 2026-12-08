import {
  catalogCalculationPreviewRequestSchema,
  catalogCalculationPreviewResponseSchema,
  listVegetablePackageRulesResponseSchema,
  saveVegetablePackageRuleRequestSchema,
  vegetablePackageRuleRecordSchema,
  type CatalogCalculationPreviewRequest,
  type CatalogCalculationPreviewResponse,
  type ListVegetablePackageRulesResponse,
  type SaveVegetablePackageRuleRequest,
  type VegetablePackageRuleDto,
} from "@polivo/contracts";

import { randomUUID } from "node:crypto";

import { authenticatedHostRequest, isStaffSignedIn, mapHostApiError } from "./connection.js";

export type PackageRuleApiError = {
  ok: false;
  code: string;
  message: string;
  conflict?: boolean;
};

export type PackageRuleApiSuccess<T> = {
  ok: true;
  data: T;
};

export type PackageRuleApiResult<T> = PackageRuleApiSuccess<T> | PackageRuleApiError;

function parseError(status: number, bodyText: string, fallback: string): PackageRuleApiError {
  let code = "INTERNAL_ERROR";
  try {
    const parsed = JSON.parse(bodyText) as { code?: string; message?: string };
    if (typeof parsed.code === "string") {
      code = parsed.code;
    }
  } catch {
    // ignore malformed error bodies
  }
  return {
    ok: false,
    code,
    message: mapHostApiError(status, bodyText, fallback),
    conflict: status === 409 || code === "CONFLICT",
  };
}

function unavailable(error: unknown): PackageRuleApiError {
  return {
    ok: false,
    code: "SERVICE_UNAVAILABLE",
    message: error instanceof Error ? error.message : "Stall host unavailable",
  };
}

export async function listVegetablePackageRules(
  vegetableId: string,
): Promise<PackageRuleApiResult<ListVegetablePackageRulesResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "GET",
      path: `/vegetables/${vegetableId}/package-rules`,
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to load packaging rules.");
    }
    return {
      ok: true,
      data: listVegetablePackageRulesResponseSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return unavailable(error);
  }
}

export async function listPackageTypeVegetableRules(
  packageTypeId: string,
): Promise<PackageRuleApiResult<ListVegetablePackageRulesResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "GET",
      path: `/package-types/${packageTypeId}/vegetable-rules`,
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to load packaging rules.");
    }
    return {
      ok: true,
      data: listVegetablePackageRulesResponseSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return unavailable(error);
  }
}

export async function saveVegetablePackageRule(
  vegetableId: string,
  packageTypeId: string,
  input: SaveVegetablePackageRuleRequest,
  idempotencyKey?: string,
): Promise<PackageRuleApiResult<VegetablePackageRuleDto>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "PUT",
      path: `/vegetables/${vegetableId}/package-rules/${packageTypeId}`,
      body: saveVegetablePackageRuleRequestSchema.parse(input),
      idempotencyKey: idempotencyKey ?? randomUUID(),
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to save packaging rule.");
    }
    return {
      ok: true,
      data: vegetablePackageRuleRecordSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return unavailable(error);
  }
}

export async function changeVegetablePackageRuleStatus(
  vegetableId: string,
  packageTypeId: string,
  input: { expectedRevision: number; status: "active" | "inactive" },
  idempotencyKey?: string,
): Promise<PackageRuleApiResult<VegetablePackageRuleDto>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "PATCH",
      path: `/vegetables/${vegetableId}/package-rules/${packageTypeId}/status`,
      body: input,
      idempotencyKey: idempotencyKey ?? randomUUID(),
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to update packaging rule.");
    }
    return {
      ok: true,
      data: vegetablePackageRuleRecordSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return unavailable(error);
  }
}

export async function previewCatalogCalculation(
  input: CatalogCalculationPreviewRequest,
): Promise<PackageRuleApiResult<CatalogCalculationPreviewResponse>> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Staff session required." };
  }
  try {
    const response = await authenticatedHostRequest({
      method: "POST",
      path: "/catalog/calculation-preview",
      body: catalogCalculationPreviewRequestSchema.parse(input),
    });
    if (response.status < 200 || response.status >= 300) {
      return parseError(response.status, response.bodyText, "Unable to preview the calculation.");
    }
    return {
      ok: true,
      data: catalogCalculationPreviewResponseSchema.parse(JSON.parse(response.bodyText)),
    };
  } catch (error) {
    return unavailable(error);
  }
}
