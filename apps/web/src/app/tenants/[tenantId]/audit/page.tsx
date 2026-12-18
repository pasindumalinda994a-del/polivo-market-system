import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { AppHeader, AppShell, BrandMark, PageHeader } from "@polivo/ui";

import { resolveTenantAccess } from "@/lib/auth/memberships";
import { requirePageUser } from "@/lib/auth/require-user";
import { listAdminAuditEvents } from "@/lib/platform/admin";
import { buildStallWorkspaceNav } from "@/lib/tenant/stall-nav";

import { TenantShell } from "../tenant-shell";

export const dynamic = "force-dynamic";

type AuditPageProps = {
  params: Promise<{ tenantId: string }>;
};

export default async function StallAuditPage({ params }: AuditPageProps) {
  const { tenantId: rawTenantId } = await params;
  const tenantId = decodeURIComponent(rawTenantId);
  const user = await requirePageUser(`/tenants/${encodeURIComponent(tenantId)}/audit`);
  const access = await resolveTenantAccess(user.subject, tenantId);

  if (access.status === "unavailable") {
    return <TenantShell state="unavailable" message={access.message} />;
  }

  if (access.status === "denied" || access.membership.accessRole !== "owner") {
    return <TenantShell state="denied" />;
  }

  const events = await listAdminAuditEvents({ tenantId, limit: 75 });
  const navigation = buildStallWorkspaceNav({
    membership: access.membership,
    activeId: "audit",
  });

  return (
    <AppShell
      brand={<BrandMark />}
      navigation={navigation}
      header={
        <AppHeader
          title="Stall administration"
          actions={
            <div className="flex items-center gap-3">
              <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                Scope: {access.membership.displayName}
              </span>
              <UserButton />
            </div>
          }
        />
      }
    >
      <PageHeader
        title="Administrative audit"
        description="Append-only history for membership, profile, device, and permission changes in this stall."
      />
      <div className="overflow-x-auto rounded-lg border border-border bg-bg-surface">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="px-2 py-2 font-semibold">When</th>
              <th className="px-2 py-2 font-semibold">Actor</th>
              <th className="px-2 py-2 font-semibold">Action</th>
              <th className="px-2 py-2 font-semibold">Target</th>
              <th className="px-2 py-2 font-semibold">Revision</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id} className="border-b border-border/60 align-top">
                <td className="px-2 py-3">{new Date(event.createdAt).toLocaleString()}</td>
                <td className="px-2 py-3">{event.actorSubject}</td>
                <td className="px-2 py-3">{event.action}</td>
                <td className="px-2 py-3">
                  {event.targetType ?? "—"}
                  {event.targetId ? ` / ${event.targetId}` : ""}
                </td>
                <td className="px-2 py-3">{event.configurationRevision ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm">
        <Link
          className="font-semibold text-primary underline-offset-4 hover:underline"
          href={`/tenants/${encodeURIComponent(tenantId)}/sync-diagnostics`}
        >
          Open sync diagnostics
        </Link>
      </p>
    </AppShell>
  );
}
