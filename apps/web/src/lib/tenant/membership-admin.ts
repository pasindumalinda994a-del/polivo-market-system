import type { UpdateMembershipRequest } from "@polivo/contracts";
import { normalizeCapabilitySet } from "@polivo/domain";

import { validationError } from "@/lib/auth/errors";
import { createRequestUserSupabaseClient } from "@/lib/auth/supabase-user";

import { mapTenantRpcError } from "./rpc-errors";

export type TenantMemberSummary = {
  membershipId: string;
  externalSubject: string;
  status: "active" | "inactive" | "suspended";
  accessRole: "owner" | "billing_staff" | "cashier";
  capabilities: string[];
  capabilitiesRevision: number;
  updatedAt: string;
  /** Best-effort person label (Clerk subject truncated when email is unknown). */
  personLabel: string;
};

export async function listTenantMembers(tenantId: string): Promise<TenantMemberSummary[]> {
  const client = createRequestUserSupabaseClient();
  const { data, error } = await client
    .from("tenant_memberships")
    .select("id, external_subject, status, access_role, capabilities, capabilities_revision, updated_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: true });

  if (error) {
    throw mapTenantRpcError(error);
  }

  return (data ?? []).map((row) => {
    const externalSubject = row.external_subject as string;
    const shortSubject =
      externalSubject.length > 18
        ? `${externalSubject.slice(0, 10)}…${externalSubject.slice(-6)}`
        : externalSubject;
    return {
      membershipId: row.id as string,
      externalSubject,
      status: row.status as TenantMemberSummary["status"],
      accessRole: row.access_role as TenantMemberSummary["accessRole"],
      capabilities: Array.isArray(row.capabilities) ? (row.capabilities as string[]) : [],
      capabilitiesRevision: Number(row.capabilities_revision ?? 1),
      updatedAt: row.updated_at as string,
      personLabel: shortSubject,
    };
  });
}

export async function updateTenantMembership(
  tenantId: string,
  membershipId: string,
  input: UpdateMembershipRequest,
): Promise<void> {
  let capabilities: string[] | null = null;
  if (input.capabilities !== undefined) {
    const normalized = normalizeCapabilitySet(input.capabilities);
    if (!normalized) {
      throw validationError("One or more permissions are not recognized.");
    }
    capabilities = normalized;
  }

  const client = createRequestUserSupabaseClient();
  const { error } = await client.rpc("update_membership_access", {
    p_tenant_id: tenantId,
    p_membership_id: membershipId,
    p_status: input.status ?? null,
    p_access_role: input.accessRole ?? null,
    p_capabilities: capabilities,
  });

  if (error) {
    throw mapTenantRpcError(error);
  }
}
