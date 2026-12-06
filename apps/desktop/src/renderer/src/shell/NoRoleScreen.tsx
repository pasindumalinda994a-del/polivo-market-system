import { Button, EmptyState } from "@polivo/ui";

export type NoRoleScreenProps = {
  stallName: string;
  staffDisplayName: string;
  pending: boolean;
  onSwitchStaff: () => void;
  onSignOut: () => void;
};

/**
 * Signed in, but the stall-service session resolved no access role (membership not in the
 * applied access snapshot). No workspace mounts; staff can switch or sign out (ADR 0028).
 */
export function NoRoleScreen({
  stallName,
  staffDisplayName,
  pending,
  onSwitchStaff,
  onSignOut,
}: NoRoleScreenProps) {
  return (
    <div
      className="mx-auto flex h-full w-full max-w-md flex-col items-center justify-center gap-4"
      aria-label="No role assigned"
    >
      <EmptyState
        title="No stall role is assigned to this staff member"
        description={`${staffDisplayName} is signed in to ${stallName}, but no Owner, Billing Staff, or Cashier role was resolved. Ask the owner to activate this membership, then sign in again.`}
      />
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" variant="secondary" disabled={pending} onClick={onSwitchStaff}>
          Switch staff
        </Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={onSignOut}>
          Sign out
        </Button>
      </div>
    </div>
  );
}
