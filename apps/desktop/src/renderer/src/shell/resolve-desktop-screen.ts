/**
 * Role-driven desktop screen routing (ADR 0028).
 *
 * The stall role selects the shell; capabilities keep gating individual
 * features inside it (ADR 0009). There is no rollout flag and no legacy shell.
 */

export type DesktopAccessRole = "owner" | "billing_staff" | "cashier";

export type DesktopWorkspace = "billing" | "cashier";

export type DesktopScreen = "setup" | "sign_in" | "no_role" | DesktopWorkspace;

export type ResolveDesktopScreenInput = {
  /** Terminal enrollment reached `paired`. */
  paired: boolean;
  /** Host identity verified (verified, signed_in, session_refresh_required, signed_out). */
  verified: boolean;
  /** Connection state is `signed_in`. */
  signedIn: boolean;
  accessRole: DesktopAccessRole | null;
  /** Owner's remembered workspace on this device. Ignored for other roles. */
  ownerWorkspacePreference: DesktopWorkspace | null;
};

/** Workspaces a role may open. Owner can switch; other roles have exactly one. */
export function availableWorkspacesForRole(role: DesktopAccessRole | null): DesktopWorkspace[] {
  if (role === "owner") {
    return ["billing", "cashier"];
  }
  if (role === "billing_staff") {
    return ["billing"];
  }
  if (role === "cashier") {
    return ["cashier"];
  }
  return [];
}

/** Workspace a signed-in role lands on. Owner defaults to billing unless a preference is saved. */
export function workspaceForRole(
  role: DesktopAccessRole | null,
  ownerWorkspacePreference: DesktopWorkspace | null,
): DesktopWorkspace | null {
  const available = availableWorkspacesForRole(role);
  if (available.length === 0) {
    return null;
  }
  if (role === "owner" && ownerWorkspacePreference !== null) {
    return available.includes(ownerWorkspacePreference) ? ownerWorkspacePreference : "billing";
  }
  return available[0] ?? null;
}

/** Owner-only target for the "Switch workspace" account action; null when switching is not allowed. */
export function switchWorkspaceTarget(
  role: DesktopAccessRole | null,
  current: DesktopWorkspace,
): DesktopWorkspace | null {
  const available = availableWorkspacesForRole(role);
  if (available.length < 2) {
    return null;
  }
  return available.find((workspace) => workspace !== current) ?? null;
}

export function resolveDesktopScreen(input: ResolveDesktopScreenInput): DesktopScreen {
  if (!input.paired || !input.verified) {
    return "setup";
  }
  if (!input.signedIn) {
    return "sign_in";
  }
  const workspace = workspaceForRole(input.accessRole, input.ownerWorkspacePreference);
  return workspace ?? "no_role";
}
