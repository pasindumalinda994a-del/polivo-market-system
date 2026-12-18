"use client";

import type { FreshnessPresentation } from "@/lib/reports/freshness";
import { useTenantJson } from "./use-tenant-request";

export function FreshnessBanner({ tenantId }: { tenantId: string }) {
  const state = useTenantJson<FreshnessPresentation>(tenantId, "/freshness");
  if (state.status === "loading" || state.status === "idle") {
    return (
      <div className="mb-4 rounded-lg border border-border bg-bg-surface px-4 py-3">
        <p className="text-sm font-medium text-foreground">Checking cloud freshness</p>
        <p className="text-sm text-muted-foreground">Loading synchronization metadata…</p>
      </div>
    );
  }
  if (state.status === "denied" || state.status === "error") {
    return null;
  }
  return (
    <div className="mb-4 rounded-lg border border-border bg-bg-surface px-4 py-3">
      <p className="text-sm font-medium text-foreground">{state.data.title}</p>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{state.data.description}</p>
    </div>
  );
}
