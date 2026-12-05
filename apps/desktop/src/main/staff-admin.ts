import {
  localStaffActivateResponseSchema,
  localStaffActivationCandidatesResponseSchema,
} from "@polivo/contracts";

import {
  authenticatedHostRequest,
  getConnectionRequestGeneration,
  isStaffSignedIn,
  mapHostApiError,
} from "./connection.js";

export type StaffActivationCandidate = {
  membershipId: string;
  accessRole: "owner" | "billing_staff" | "cashier";
  status: "active" | "inactive" | "suspended";
  capabilities: string[];
  capabilitiesRevision: number;
  localStaffCode: string | null;
};

export type ListActivationCandidatesResult =
  | {
      ok: true;
      items: StaffActivationCandidate[];
      accessRevision: number | null;
    }
  | { ok: false; code: string; message: string };

export type ActivateStaffResult =
  | {
      ok: true;
      staffId: string;
      staffCode: string;
      alreadyActive: boolean;
    }
  | { ok: false; code: string; message: string };

export async function listStaffActivationCandidates(): Promise<ListActivationCandidatesResult> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Sign in as the local owner first." };
  }
  const generation = getConnectionRequestGeneration();
  try {
    const response = await authenticatedHostRequest({
      method: "GET",
      path: "/local-auth/staff-activation-candidates",
    });
    if (response.requestGeneration !== generation) {
      return { ok: false, code: "CANCELLED", message: "Request was superseded." };
    }
    if (response.status < 200 || response.status >= 300) {
      return {
        ok: false,
        code: "HOST_ERROR",
        message: mapHostApiError(
          response.status,
          response.bodyText,
          "Unable to load staff activation candidates.",
        ),
      };
    }
    const payload = localStaffActivationCandidatesResponseSchema.parse(
      JSON.parse(response.bodyText),
    );
    return { ok: true, items: payload.items, accessRevision: payload.accessRevision };
  } catch (error) {
    return {
      ok: false,
      code: "HOST_ERROR",
      message: error instanceof Error ? error.message : "Unable to load staff activation candidates.",
    };
  }
}

export async function activateStaffFromDesktop(input: {
  staffCode: string;
  secret: string;
  cloudMembershipId: string;
  displayName?: string;
  capabilities?: string[];
  sourceRevision?: number;
}): Promise<ActivateStaffResult> {
  if (!isStaffSignedIn()) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Sign in as the local owner first." };
  }
  const generation = getConnectionRequestGeneration();
  try {
    const response = await authenticatedHostRequest({
      method: "POST",
      path: "/local-auth/activate-staff",
      body: {
        staffCode: input.staffCode.trim(),
        secret: input.secret,
        cloudMembershipId: input.cloudMembershipId.trim(),
        displayName: input.displayName?.trim() || undefined,
        capabilities: input.capabilities,
        sourceRevision: input.sourceRevision,
      },
    });
    if (response.requestGeneration !== generation) {
      return { ok: false, code: "CANCELLED", message: "Request was superseded." };
    }
    if (response.status < 200 || response.status >= 300) {
      return {
        ok: false,
        code: "HOST_ERROR",
        message: mapHostApiError(
          response.status,
          response.bodyText,
          "Unable to activate local staff.",
        ),
      };
    }
    const payload = localStaffActivateResponseSchema.parse(JSON.parse(response.bodyText));
    return {
      ok: true,
      staffId: payload.staffId,
      staffCode: payload.staffCode,
      alreadyActive: payload.alreadyActive,
    };
  } catch (error) {
    return {
      ok: false,
      code: "HOST_ERROR",
      message: error instanceof Error ? error.message : "Unable to activate local staff.",
    };
  }
}
