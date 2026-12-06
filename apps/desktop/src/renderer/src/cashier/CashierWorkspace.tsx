import { useEffect, useState } from "react";
import { EmptyState } from "@polivo/ui";

import {
  mapCloudSyncStatus,
  mapLocalBillingAvailability,
} from "../billing-staff/status-presentation";
import { AccountMenu, roleLabelFor } from "../shell/AccountMenu";
import { HeaderStatusIcon } from "../shell/HeaderStatusIcon";
import { formatClockTime, useClock } from "../shell/use-clock";

const REFRESH_MS = 10_000;

type ReadinessResult =
  { ok: true; status: "ready" | "not_ready"; reasonCode: string } | { ok: false; message: string };

type SyncSnapshot = { state: string; pendingEventCount: number; sourceReady: boolean } | null;

async function defaultLoadReadiness(): Promise<ReadinessResult> {
  const result = await window.polivoBillingStaff?.getReadiness();
  if (result === undefined) {
    return { ok: false, message: "Readiness bridge is missing." };
  }
  return result;
}

export type CashierWorkspaceProps = {
  stallName: string;
  staffDisplayName: string;
  /** Owner may open this workspace while switching; cashier is the native role. */
  accessRole: "owner" | "cashier";
  connectionState: string;
  canViewSync: boolean;
  staffActionsDisabled?: boolean;
  onSwitchStaff: () => void;
  onSignOut: () => void;
  /** Owner only: label of the other workspace offered in the account menu. */
  switchWorkspaceLabel?: string | null;
  onSwitchWorkspace?: () => void;
  loadReadiness?: () => Promise<ReadinessResult>;
  loadSync?: () => Promise<SyncSnapshot>;
};

/**
 * Cashier workspace shell (ADR 0028). Cashier functionality arrives in a later phase;
 * this shell carries the shared header and account menu only and posts nothing.
 */
export function CashierWorkspace({
  stallName,
  staffDisplayName,
  accessRole,
  connectionState,
  canViewSync,
  staffActionsDisabled = false,
  onSwitchStaff,
  onSignOut,
  switchWorkspaceLabel = null,
  onSwitchWorkspace,
  loadReadiness = defaultLoadReadiness,
  loadSync,
}: CashierWorkspaceProps) {
  const roleLabel = roleLabelFor(accessRole);
  const clockTime = formatClockTime(useClock());
  const [readiness, setReadiness] = useState<ReadinessResult | null>(null);
  const [sync, setSync] = useState<SyncSnapshot>(null);

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      const [readinessResult, syncResult] = await Promise.all([
        loadReadiness(),
        canViewSync && loadSync ? loadSync() : Promise.resolve(null),
      ]);
      if (cancelled) {
        return;
      }
      setReadiness(readinessResult);
      setSync(syncResult);
    }
    void refresh();
    const interval = window.setInterval(() => {
      void refresh();
    }, REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
    // Loaders are stable props; canViewSync is the only input that changes the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canViewSync]);

  const local = mapLocalBillingAvailability({
    connectionState,
    readiness: readiness?.ok ? readiness : null,
    readinessFailed: readiness !== null && !readiness.ok,
  });
  const cloud = mapCloudSyncStatus({
    canViewSync,
    hostUnavailable: local.status === "host_unavailable",
    sync,
  });

  return (
    <section className="flex h-full min-h-0 flex-col gap-3" aria-label="Cashier workspace">
      <header className="shrink-0 rounded-md border border-border bg-bg-surface px-3 py-2">
        <div className="flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-sm font-semibold">Cashier workspace</p>
          <time className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
            {clockTime}
          </time>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            <HeaderStatusIcon kind="local" status={local.status} detail={local.detail} />
            <HeaderStatusIcon kind="cloud" status={cloud.status} detail={cloud.detail} />
            <AccountMenu
              stallName={stallName}
              staffDisplayName={staffDisplayName}
              roleLabel={roleLabel}
              disabled={staffActionsDisabled}
              onSwitchStaff={onSwitchStaff}
              onSignOut={onSignOut}
              switchWorkspaceLabel={switchWorkspaceLabel}
              onSwitchWorkspace={onSwitchWorkspace}
              triggerId="cashier-account-menu"
            />
          </div>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 items-center justify-center rounded-md border border-border">
        <EmptyState
          title="Cashier workspace is not available yet"
          description="Cashier functions are planned for a later phase. No financial action can be taken from this screen."
        />
      </div>
    </section>
  );
}