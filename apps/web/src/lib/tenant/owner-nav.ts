import type { MembershipSummary } from "@/lib/auth/membership-summary";
import { buildStallWorkspaceNav, type StallNavActiveId } from "@/lib/tenant/stall-nav";
import type { SidebarNavItem } from "@polivo/ui";

type OwnerNavOptions = {
  tenantId: string;
  membership?: MembershipSummary;
  activeId?: StallNavActiveId | "dashboard";
};

/** Shared owner administration navigation for stall web pages. */
export function buildOwnerSidebarNav(options: OwnerNavOptions): SidebarNavItem[] {
  if (!options.membership) {
    return [];
  }
  const activeId =
    options.activeId && options.activeId !== "dashboard" ? options.activeId : "setup";
  return buildStallWorkspaceNav({
    membership: options.membership,
    activeId,
  });
}
