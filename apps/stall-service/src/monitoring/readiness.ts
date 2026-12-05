import { readinessResponseSchema, type ReadinessResponse } from "@polivo/contracts";
import type { LocalDatabase } from "@polivo/db-local";

import {
  isMaintenanceActive,
  resolveRecoveryRoot,
} from "../recovery/journal.js";
import { isBillingBlocked } from "../recovery/mutation-gate.js";

/**
 * Inexpensive readiness: database handle present, recovery not blocking workload.
 * Does not run integrity scans or external provider calls.
 * Cloud outage alone does not make the service not-ready.
 */
export function buildReadinessResponse(input: {
  database: LocalDatabase | undefined;
  credentialRoot: string;
  recoveryRootEnv?: string;
  now: string;
}): ReadinessResponse {
  if (!input.database) {
    return readinessResponseSchema.parse({
      service: "polivo-stall-service",
      status: "not_ready",
      reasonCode: "DATABASE_UNAVAILABLE",
      observedAt: input.now,
    });
  }

  try {
    input.database.db.prepare("SELECT 1").get();
  } catch {
    return readinessResponseSchema.parse({
      service: "polivo-stall-service",
      status: "not_ready",
      reasonCode: "DATABASE_UNAVAILABLE",
      observedAt: input.now,
    });
  }

  const recoveryRoot = resolveRecoveryRoot(input.recoveryRootEnv, input.credentialRoot);
  if (isMaintenanceActive(recoveryRoot) || isBillingBlocked(recoveryRoot)) {
    return readinessResponseSchema.parse({
      service: "polivo-stall-service",
      status: "not_ready",
      reasonCode: "RECOVERY_MAINTENANCE",
      observedAt: input.now,
    });
  }

  return readinessResponseSchema.parse({
    service: "polivo-stall-service",
    status: "ready",
    reasonCode: "READY",
    observedAt: input.now,
  });
}
