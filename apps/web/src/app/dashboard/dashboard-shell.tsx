"use client";

import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import {
  AppHeader,
  AppShell,
  BrandMark,
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  type SidebarNavItem,
} from "@polivo/ui";
import { LayoutDashboard, Settings } from "lucide-react";

import type { MembershipSummary } from "@/lib/auth/membership-summary";

export type DashboardShellProps = {
  membershipState: "none" | "active" | "unavailable";
  memberships: MembershipSummary[];
  unavailableMessage?: string;
  isPlatformAdmin?: boolean;
};

export function DashboardShell({
  membershipState,
  memberships,
  unavailableMessage,
  isPlatformAdmin = false,
}: DashboardShellProps) {
  const navigation: SidebarNavItem[] = [
    {
      id: "dashboard",
      label: "Dashboard",
      href: "/dashboard",
      available: true,
      active: true,
      icon: <LayoutDashboard className="h-5 w-5" aria-hidden="true" />,
    },
    {
      id: "platform",
      label: "Platform admin",
      href: "/platform",
      available: isPlatformAdmin,
      icon: <Settings className="h-5 w-5" aria-hidden="true" />,
    },
  ].filter((item) => item.available !== false);

  return (
    <AppShell
      brand={<BrandMark />}
      navigation={navigation}
      header={
        <AppHeader
          title="Web dashboard"
          actions={
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">Signed in</span>
              <UserButton
                appearance={{
                  elements: {
                    avatarBox: "h-8 w-8",
                  },
                }}
              />
            </div>
          }
        />
      }
    >
      <PageHeader
        title="Dashboard"
        description="Choose a stall to open, or create a stall account. Desktop setup is separate."
        actions={
          <Button asChild>
            <Link href="/onboarding">Create stall</Link>
          </Button>
        }
      />

      {membershipState === "unavailable" ? (
        <ErrorState
          title="Memberships unavailable"
          description={
            unavailableMessage ??
            "Stall memberships could not be loaded. Try again shortly, or sign in again if the problem continues."
          }
        />
      ) : null}

      {membershipState === "none" ? (
        <EmptyState
          title="No stall connected"
          description="Your account is signed in, but it is not connected to a stall yet. If a stall owner invited you, open the invitation link they shared while signed in with the invited email — pending invites do not appear on this dashboard. Or create a stall account to continue. Desktop setup is not included in this step."
          action={
            <Button asChild>
              <Link href="/onboarding">Create a stall account</Link>
            </Button>
          }
        />
      ) : null}

      {membershipState === "active" ? (
        <div className="space-y-4">
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
            Select a stall to open. When you belong to more than one stall, Polivo does not pick one
            automatically. Switching stalls uses a separate route and re-checks membership.
          </p>
          <ul className="grid gap-3">
            {memberships.map((membership) => (
              <li
                key={membership.membershipId}
                className="flex flex-col gap-4 rounded-lg border border-border bg-bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <p className="text-base font-semibold text-foreground">
                    {membership.displayName}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Role: {membership.accessRole.replaceAll("_", " ")} · {membership.timezone}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {membership.accessRole === "owner" ? (
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/tenants/${encodeURIComponent(membership.tenantId)}/setup`}>
                        Continue setup
                      </Link>
                    </Button>
                  ) : (
                    <p className="max-w-xs text-sm text-muted-foreground">
                      Staff sign-in is on Desktop after the owner activates your local login
                    </p>
                  )}
                  <Button asChild size="sm">
                    <Link href={`/tenants/${encodeURIComponent(membership.tenantId)}`}>
                      Open stall
                    </Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </AppShell>
  );
}
