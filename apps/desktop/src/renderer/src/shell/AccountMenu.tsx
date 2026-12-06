import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@polivo/ui";
import { ChevronDown, CircleUser } from "lucide-react";

export type AccountMenuProps = {
  stallName: string;
  staffDisplayName: string;
  /** Human label: Owner / Billing Staff / Cashier. */
  roleLabel: string;
  disabled?: boolean;
  onSwitchStaff: () => void;
  onSignOut: () => void;
  /** Owner only. Opens the staff administration popup. */
  onOpenStaffAdmin?: () => void;
  /** Owner only. Label of the other workspace, e.g. "Cashier workspace". */
  switchWorkspaceLabel?: string | null;
  onSwitchWorkspace?: () => void;
  /** Optional id override for the trigger (defaults to the billing staff id used by tests). */
  triggerId?: string;
};

/**
 * Profile account menu shared by every desktop workspace (ADR 0028).
 * Trigger shows the avatar, stall name over role, and a chevron; the open menu shows staff and
 * role. Owner-only entries appear only when handlers are provided.
 */
export function AccountMenu({
  stallName,
  staffDisplayName,
  roleLabel,
  disabled = false,
  onSwitchStaff,
  onSignOut,
  onOpenStaffAdmin,
  switchWorkspaceLabel = null,
  onSwitchWorkspace,
  triggerId = "billing-staff-account-menu",
}: AccountMenuProps) {
  const showSwitchWorkspace = Boolean(onSwitchWorkspace && switchWorkspaceLabel);
  const showStaffAdmin = Boolean(onOpenStaffAdmin);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          className="h-auto gap-2 py-1 pl-1.5 pr-2 [&_svg]:size-6"
          aria-label="Account menu"
          id={triggerId}
        >
          <CircleUser aria-hidden="true" className="shrink-0 text-muted-foreground" />
          <span className="flex min-w-0 flex-col items-start text-left leading-tight">
            <span className="max-w-[12rem] truncate text-xs font-semibold text-foreground">
              {stallName}
            </span>
            <span className="text-[11px] font-normal text-muted-foreground">{roleLabel}</span>
          </span>
          <ChevronDown aria-hidden="true" className="size-4! shrink-0 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">{staffDisplayName}</p>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{roleLabel}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {showSwitchWorkspace ? (
          <DropdownMenuItem disabled={disabled} onSelect={() => onSwitchWorkspace?.()}>
            Switch to {switchWorkspaceLabel}
          </DropdownMenuItem>
        ) : null}
        {showStaffAdmin ? (
          <DropdownMenuItem disabled={disabled} onSelect={() => onOpenStaffAdmin?.()}>
            Staff
          </DropdownMenuItem>
        ) : null}
        {showSwitchWorkspace || showStaffAdmin ? <DropdownMenuSeparator /> : null}
        <DropdownMenuItem disabled={disabled} onSelect={() => onSwitchStaff()}>
          Switch staff
        </DropdownMenuItem>
        <DropdownMenuItem disabled={disabled} onSelect={() => onSignOut()}>
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function roleLabelFor(role: "owner" | "billing_staff" | "cashier"): string {
  if (role === "owner") return "Owner";
  if (role === "cashier") return "Cashier";
  return "Billing Staff";
}
