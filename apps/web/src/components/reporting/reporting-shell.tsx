"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { AppHeader, AppShell, BrandMark, EmptyState, ErrorState, PageHeader } from "@polivo/ui";

import type { MembershipSummary } from "@/lib/auth/membership-summary";
import { buildStallWorkspaceNav, stallNavActiveIdFromPath } from "@/lib/tenant/stall-nav";

export type ReportingShellProps =
  | { state: "allowed"; membership: MembershipSummary; children: React.ReactNode }
  | { state: "denied" }
  | { state: "unavailable"; message: string };

export function ReportingShell(props: ReportingShellProps) {
  const pathname = usePathname();

  const navigation =
    props.state === "allowed"
      ? buildStallWorkspaceNav({
          membership: props.membership,
          activeId: stallNavActiveIdFromPath(pathname, props.membership.tenantId),
        })
      : [
          {
            id: "dashboard",
            label: "All stalls",
            href: "/dashboard",
            available: true,
            active: false,
          },
        ];

  return (
    <AppShell
      brand={<BrandMark />}
      navigation={navigation}
      header={
        <AppHeader
          title={props.state === "allowed" ? props.membership.displayName : "Stall reporting"}
          actions={
            <div className="flex items-center gap-3">
              <Link
                className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
                href="/dashboard"
              >
                Stall list
              </Link>
              <UserButton />
            </div>
          }
        />
      }
    >
      {props.state === "unavailable" ? (
        <>
          <PageHeader title="Stall unavailable" />
          <ErrorState title="Unable to verify access" description={props.message} />
        </>
      ) : null}

      {props.state === "denied" ? (
        <>
          <PageHeader title="Access denied" />
          <EmptyState
            title="Access denied"
            description="You do not have financial reporting access for this stall."
          />
        </>
      ) : null}

      {props.state === "allowed" ? (
        <>
          <PageHeader
            title={props.membership.displayName}
            description={`Reporting view · ${props.membership.timezone}`}
          />
          {props.children}
        </>
      ) : null}
    </AppShell>
  );
}
