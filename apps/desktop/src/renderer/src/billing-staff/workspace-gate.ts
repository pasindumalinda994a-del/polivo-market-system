export type BillingStaffAccessRole = "owner" | "billing_staff" | "cashier";

/**
 * Mounts the dashboard workspace while the rollout flag is on for a signed-in
 * owner or billing staff member. Cashiers stay on the current shell.
 */
export function shouldMountBillingStaffWorkspace(input: {
  signedIn: boolean;
  workspaceEnabled: boolean;
  accessRole: BillingStaffAccessRole | null;
}): boolean {
  return (
    input.signedIn &&
    input.workspaceEnabled &&
    (input.accessRole === "billing_staff" || input.accessRole === "owner")
  );
}
