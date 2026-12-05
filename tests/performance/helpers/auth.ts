import { createTestAuthorizationAdapter } from "../../../apps/stall-service/src/testing/test-auth.ts";
import type { AuthorizationAdapter } from "../../../apps/stall-service/src/auth/authorization.ts";

export const AUTH_HEADERS = {
  "x-polivo-device-id": "test-device",
  "x-polivo-device-signed-at": "2026-11-27T08:00:00.000Z",
  "x-polivo-device-signature": "test-signature",
  "x-polivo-session": "test-session-secret",
} as const;

export function mutationHeaders(idempotencyKey: string): Record<string, string> {
  return { ...AUTH_HEADERS, "idempotency-key": idempotencyKey };
}

/** Full local capabilities for performance benches (reports/sync/backup included). */
export function createPhase43AuthorizationAdapter(): AuthorizationAdapter {
  return createTestAuthorizationAdapter({
    principal: {
      actorRef: "phase43-actor",
      deviceRef: "test-device",
      capabilities: new Set([
        "test.fixture",
        "parties.register_edit",
        "catalog.manage",
        "commission.manage",
        "accounts.view",
        "accounts.opening_prepare",
        "accounts.opening_post",
        "accounts.opening_correct",
        "bills.create",
        "bills.edit_draft",
        "bills.finalize",
        "bills.correct_finalized",
        "bills.cancel_finalized",
        "payments.receive_trader",
        "payments.pay_farmer",
        "payments.record_cheque",
        "payments.reverse",
        "reports.view_financial",
        "data.export",
        "sync.view",
        "sync.retry",
        "sync.reconcile",
        "sync.recover",
        "sync.export_diagnostics",
        "backups.view",
        "backups.create",
        "backups.manage_policy",
        "backups.manage_destinations",
        "backups.verify",
        "backups.prune",
        "monitoring.view",
        "monitoring.acknowledge",
        "support.export_diagnostics",
      ]),
    },
  });
}
