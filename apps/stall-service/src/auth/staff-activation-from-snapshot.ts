import {
  accessConfigPayloadSchema,
  type AccessMembershipSnapshot,
} from "@polivo/contracts";
import {
  getConfigDomainState,
  getStallBinding,
  listLocalStaffByCloudMembershipId,
  tryGetHostEnrollment,
  tryGetLocalOwner,
  tryGetReceivedSnapshot,
  tryGetStallBinding,
  type LocalDatabase,
} from "@polivo/db-local";

import { notFoundError, validationError, type AppError } from "../errors/app-error.js";

export type ActivationCandidate = {
  membershipId: string;
  accessRole: "owner" | "billing_staff" | "cashier";
  status: "active" | "inactive" | "suspended";
  capabilities: string[];
  capabilitiesRevision: number;
  localStaffCode: string | null;
};

export function readAppliedAccessMemberships(
  database: LocalDatabase,
): { revision: number | null; memberships: AccessMembershipSnapshot[] } {
  let state;
  try {
    state = getConfigDomainState(database, "access");
  } catch {
    return { revision: null, memberships: [] };
  }
  if (state.effectiveRevision == null) {
    return { revision: null, memberships: [] };
  }
  const snapshot = tryGetReceivedSnapshot(database, "access", state.effectiveRevision);
  if (snapshot === null || snapshot.appliedAt === null) {
    return { revision: state.effectiveRevision, memberships: [] };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(snapshot.payloadJson);
  } catch {
    return { revision: state.effectiveRevision, memberships: [] };
  }
  const payload = accessConfigPayloadSchema.safeParse(parsed);
  if (!payload.success) {
    return { revision: state.effectiveRevision, memberships: [] };
  }
  return { revision: state.effectiveRevision, memberships: payload.data.memberships };
}

export type LocalAccessRole = "owner" | "billing_staff" | "cashier";

/**
 * Resolve the signed-in staff role from the applied access snapshot.
 * A missing snapshot does not guess from capabilities. The local owner flag
 * still identifies the owner so that role cannot fall through as billing staff.
 */
export function resolveStaffAccessRole(
  database: LocalDatabase,
  staff: { cloudMembershipId: string | null; isLocalOwner: boolean },
): LocalAccessRole | null {
  if (staff.cloudMembershipId !== null) {
    const { memberships } = readAppliedAccessMemberships(database);
    const match = memberships.find((membership) => membership.membershipId === staff.cloudMembershipId);
    if (match !== undefined) {
      return match.accessRole;
    }
  }
  if (staff.isLocalOwner) {
    return "owner";
  }
  return null;
}

export function listStaffActivationCandidates(database: LocalDatabase): {
  items: ActivationCandidate[];
  accessRevision: number | null;
} {
  const binding = getStallBinding(database);
  const { revision, memberships } = readAppliedAccessMemberships(database);
  const items: ActivationCandidate[] = [];
  for (const membership of memberships) {
    if (membership.accessRole === "owner") {
      continue;
    }
    const mapped = listLocalStaffByCloudMembershipId(
      database,
      binding.tenantId,
      membership.membershipId,
    );
    const activeMapped = mapped.find((staff) => staff.status === "active") ?? mapped[0] ?? null;
    items.push({
      membershipId: membership.membershipId,
      accessRole: membership.accessRole,
      status: membership.status,
      capabilities: [...membership.capabilities],
      capabilitiesRevision: membership.capabilitiesRevision,
      localStaffCode: activeMapped?.staffCode ?? null,
    });
  }
  return { items, accessRevision: revision };
}

export function resolveActivationCapabilities(
  database: LocalDatabase,
  input: {
    cloudMembershipId: string;
    capabilities?: readonly string[];
    sourceRevision?: number;
  },
): { capabilities: readonly string[]; sourceRevision: number } | AppError {
  const { memberships } = readAppliedAccessMemberships(database);
  const fromSnapshot = memberships.find(
    (membership) => membership.membershipId === input.cloudMembershipId.trim(),
  );

  if (fromSnapshot) {
    if (fromSnapshot.accessRole === "owner") {
      return validationError("Cloud owners are activated with the local owner setup grant.", [
        {
          path: "cloudMembershipId",
          code: "invalid",
          message: "Use the local owner setup grant for owners.",
        },
      ]);
    }
    if (fromSnapshot.status !== "active") {
      return validationError("This membership is not active in the applied access configuration.", [
        {
          path: "cloudMembershipId",
          code: "invalid",
          message: "Membership must be active.",
        },
      ]);
    }
    return {
      capabilities: fromSnapshot.capabilities,
      sourceRevision: fromSnapshot.capabilitiesRevision,
    };
  }

  if (input.capabilities && input.sourceRevision !== undefined) {
    return {
      capabilities: input.capabilities,
      sourceRevision: input.sourceRevision,
    };
  }

  return notFoundError(
    "Membership capabilities are not in the applied access snapshot. Refresh configuration on the host, or paste capabilities from the Members page.",
  );
}

export function readLocalSetupStatus(database: LocalDatabase): {
  hostActivated: boolean;
  localOwnerPresent: boolean;
  localOwnerStaffCode: string | null;
  stallDisplayName: string | null;
} {
  const host = tryGetHostEnrollment(database);
  const hostActivated = host?.activationState === "activated";
  const binding = tryGetStallBinding(database);
  if (!binding) {
    return {
      hostActivated,
      localOwnerPresent: false,
      localOwnerStaffCode: null,
      stallDisplayName: null,
    };
  }
  const owner = tryGetLocalOwner(database, binding.tenantId);
  return {
    hostActivated,
    localOwnerPresent: owner !== null,
    localOwnerStaffCode: owner?.staffCode ?? null,
    stallDisplayName: binding.stallId,
  };
}
