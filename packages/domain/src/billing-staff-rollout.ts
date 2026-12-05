/**
 * Phase 43A rollout boundary for the future Billing Staff workspace.
 *
 * The helper defaults to off. Phase 43B is the first phase allowed to read it
 * before mounting any new dashboard or popup. Enabling it must not grant
 * capabilities, change Cashier shortcuts, or create a financial write.
 *
 * There is no renderer environment switch. Production callers omit the
 * argument and stay on the existing workspace. Tests, and the desktop main
 * process when POLIVO_BILLING_STAFF_WORKSPACE=1, may pass true. That override
 * does not grant capabilities or write financial records.
 */
export function isBillingStaffWorkspaceEnabled(override?: boolean): boolean {
  return override === true;
}
