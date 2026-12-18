import type { ReactNode } from "react";

import type { SidebarNavItem } from "@polivo/ui";
import {
  Banknote,
  CircleDollarSign,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  MonitorSmartphone,
  RefreshCw,
  ScrollText,
  Settings2,
  Sprout,
  Store,
  Users,
  Wallet,
} from "lucide-react";

import { membershipHasCapability, type MembershipSummary } from "@/lib/auth/membership-summary";

export type StallNavActiveId =
  | "overview"
  | "sales"
  | "payments"
  | "outstanding"
  | "farmers"
  | "buyers"
  | "prices"
  | "sync"
  | "setup"
  | "profile"
  | "members"
  | "permissions"
  | "devices"
  | "audit";

function icon(node: ReactNode) {
  return node;
}

/** One role-aware stall workspace navigation for reports and administration. */
export function buildStallWorkspaceNav(options: {
  membership: MembershipSummary;
  activeId: StallNavActiveId;
}): SidebarNavItem[] {
  const { membership, activeId } = options;
  const tenantId = membership.tenantId;
  const base = `/tenants/${encodeURIComponent(tenantId)}`;
  const isOwner = membership.accessRole === "owner";
  const canViewReports = membershipHasCapability(membership, "reports.view_financial");
  const canSyncView = membershipHasCapability(membership, "sync.view");

  const items: SidebarNavItem[] = [
    {
      id: "dashboard",
      label: "All stalls",
      href: "/dashboard",
      available: true,
      active: false,
      icon: icon(<LayoutDashboard className="h-5 w-5" aria-hidden="true" />),
    },
  ];

  if (canViewReports) {
    items.push(
      {
        id: "overview",
        label: "Overview",
        href: base,
        available: true,
        active: activeId === "overview",
        group: "Reports",
        icon: icon(<LayoutDashboard className="h-5 w-5" aria-hidden="true" />),
      },
      {
        id: "sales",
        label: "Sales",
        href: `${base}/sales`,
        available: true,
        active: activeId === "sales",
        group: "Reports",
        icon: icon(<Store className="h-5 w-5" aria-hidden="true" />),
      },
      {
        id: "payments",
        label: "Payments",
        href: `${base}/payments`,
        available: true,
        active: activeId === "payments",
        group: "Reports",
        icon: icon(<Banknote className="h-5 w-5" aria-hidden="true" />),
      },
      {
        id: "outstanding",
        label: "Outstanding",
        href: `${base}/outstanding`,
        available: true,
        active: activeId === "outstanding",
        group: "Reports",
        icon: icon(<Wallet className="h-5 w-5" aria-hidden="true" />),
      },
      {
        id: "farmers",
        label: "Farmers",
        href: `${base}/farmers`,
        available: true,
        active: activeId === "farmers",
        group: "Reports",
        icon: icon(<Sprout className="h-5 w-5" aria-hidden="true" />),
      },
      {
        id: "buyers",
        label: "Buyers",
        href: `${base}/buyers`,
        available: true,
        active: activeId === "buyers",
        group: "Reports",
        icon: icon(<Users className="h-5 w-5" aria-hidden="true" />),
      },
      {
        id: "prices",
        label: "Prices",
        href: `${base}/prices`,
        available: true,
        active: activeId === "prices",
        group: "Reports",
        icon: icon(<CircleDollarSign className="h-5 w-5" aria-hidden="true" />),
      },
    );
  }

  if (canSyncView) {
    items.push({
      id: "sync",
      label: "Sync diagnostics",
      href: `${base}/sync-diagnostics`,
      available: true,
      active: activeId === "sync",
      group: "Reports",
      icon: icon(<RefreshCw className="h-5 w-5" aria-hidden="true" />),
    });
  }

  if (isOwner) {
    items.push(
      {
        id: "setup",
        label: "Setup",
        href: `${base}/setup`,
        available: true,
        active: activeId === "setup",
        group: "Administration",
        icon: icon(<ClipboardList className="h-5 w-5" aria-hidden="true" />),
      },
      {
        id: "profile",
        label: "Profile",
        href: `${base}/profile`,
        available: true,
        active: activeId === "profile",
        group: "Administration",
        icon: icon(<Settings2 className="h-5 w-5" aria-hidden="true" />),
      },
      {
        id: "members",
        label: "Members",
        href: `${base}/members`,
        available: true,
        active: activeId === "members",
        group: "Administration",
        icon: icon(<Users className="h-5 w-5" aria-hidden="true" />),
      },
      {
        id: "permissions",
        label: "Permissions",
        href: `${base}/permissions`,
        available: true,
        active: activeId === "permissions",
        group: "Administration",
        icon: icon(<KeyRound className="h-5 w-5" aria-hidden="true" />),
      },
      {
        id: "devices",
        label: "Devices",
        href: `${base}/devices`,
        available: true,
        active: activeId === "devices",
        group: "Administration",
        icon: icon(<MonitorSmartphone className="h-5 w-5" aria-hidden="true" />),
      },
      {
        id: "audit",
        label: "Audit",
        href: `${base}/audit`,
        available: true,
        active: activeId === "audit",
        group: "Administration",
        icon: icon(<ScrollText className="h-5 w-5" aria-hidden="true" />),
      },
    );
  }

  return items;
}

export function stallNavActiveIdFromPath(pathname: string, tenantId: string): StallNavActiveId {
  const base = `/tenants/${encodeURIComponent(tenantId)}`;
  if (pathname.startsWith(`${base}/sales`) || pathname.startsWith(`${base}/bills`)) return "sales";
  if (pathname.startsWith(`${base}/payments`)) return "payments";
  if (pathname.startsWith(`${base}/outstanding`) || pathname.startsWith(`${base}/statements`)) {
    return "outstanding";
  }
  if (pathname.startsWith(`${base}/farmers`)) return "farmers";
  if (pathname.startsWith(`${base}/buyers`)) return "buyers";
  if (pathname.startsWith(`${base}/prices`)) return "prices";
  if (pathname.startsWith(`${base}/sync-diagnostics`)) return "sync";
  if (pathname.startsWith(`${base}/setup`)) return "setup";
  if (pathname.startsWith(`${base}/profile`)) return "profile";
  if (pathname.startsWith(`${base}/members`)) return "members";
  if (pathname.startsWith(`${base}/permissions`)) return "permissions";
  if (pathname.startsWith(`${base}/devices`)) return "devices";
  if (pathname.startsWith(`${base}/audit`)) return "audit";
  return "overview";
}
