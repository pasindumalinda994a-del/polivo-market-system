import {
  recoveryHostReplaceRequestSchema,
  recoveryHostReplaceResponseSchema,
} from "@polivo/contracts";

import { serviceUnavailableError, validationError } from "@/lib/auth/errors";
import {
  assertOwnerAccess,
  assertTenantAccessAllowed,
  resolveTenantAccess,
} from "@/lib/auth/memberships";
import { requireApiUser } from "@/lib/auth/require-user";
import { createPrivilegedSupabaseClient } from "@/lib/auth/supabase-privileged";

/**
 * Owner-authorized host replacement. Uses cloud ownership — not credentials
 * restored from the backup. Atomic fence + activate via host_replace_authority.
 */
export async function replaceHostAuthority(input: { body: unknown }) {
  const user = await requireApiUser();
  const parsed = recoveryHostReplaceRequestSchema.safeParse(input.body);
  if (!parsed.success) {
    throw validationError("Invalid host replace request.");
  }
  const data = parsed.data;

  if (!data.oldHostIsolationAttested) {
    return recoveryHostReplaceResponseSchema.parse({
      success: false,
      newAuthorityRevision: null,
      previousHostFenced: false,
      streamGeneration: null,
      errorCode: "ISOLATION_ATTESTATION_REQUIRED",
      errorMessage:
        "Old-host isolation must be attested. Cloud revocation cannot instantly disable an isolated host.",
    });
  }

  assertOwnerAccess(
    assertTenantAccessAllowed(await resolveTenantAccess(user.subject, data.tenantId)),
  );

  const supabase = createPrivilegedSupabaseClient();
  const { data: rows, error } = await supabase.rpc("host_replace_authority", {
    p_tenant_id: data.tenantId,
    p_stall_id: data.stallId,
    p_recovery_job_id: data.recoveryJobId,
    p_previous_host_device_id: data.previousHostDeviceId,
    p_expected_authority_revision: data.expectedAuthorityRevision,
    p_new_host_device_id: data.newHostDeviceId,
    p_new_installation_id: data.newInstallationId,
    p_new_public_key: data.newPublicKeySpkiBase64,
    p_old_host_isolation_attested: data.oldHostIsolationAttested,
  });

  if (error) {
    throw serviceUnavailableError(`Host replace failed: ${error.message}`);
  }
  const row = Array.isArray(rows) ? rows[0] : rows;
  if (!row) {
    throw serviceUnavailableError("Host replace returned no result.");
  }

  return recoveryHostReplaceResponseSchema.parse({
    success: Boolean(row.success),
    newAuthorityRevision:
      row.new_authority_revision === null ? null : Number(row.new_authority_revision),
    previousHostFenced: Boolean(row.previous_host_fenced),
    streamGeneration: row.stream_generation === null ? null : Number(row.stream_generation),
    errorCode: row.error_code ?? null,
    errorMessage: row.error_message ?? null,
  });
}
