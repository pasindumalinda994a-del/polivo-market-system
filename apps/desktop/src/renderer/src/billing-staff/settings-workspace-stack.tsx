import { Fragment, type ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@polivo/ui";

import { BackupWorkspacePanel } from "../BackupWorkspacePanel";
import { CommissionSettingsPanel } from "../CommissionSettingsPanel";
import { MonitoringWorkspacePanel } from "../MonitoringWorkspacePanel";
import { PrintingSettingsPanel } from "../printing/PrintingSettingsPanel";
import { SyncWorkspacePanel } from "../SyncWorkspacePanel";

/** Ordered panels shared by legacy Settings and Billing Staff F4. */
export const SETTINGS_WORKSPACE_PANELS = [
  "commission",
  "sync",
  "backup",
  "monitoring",
  "printing",
] as const;

export type SettingsWorkspaceStackProps = {
  hostAvailable: boolean;
  signedIn: boolean;
  staffKey: string | null;
  canManageCommission: boolean;
  canSyncView: boolean;
  canSyncReconcile: boolean;
  canSyncRetry: boolean;
  canSyncRecover: boolean;
  canSyncExport: boolean;
  canBackupView: boolean;
  canBackupCreate: boolean;
  canBackupVerify: boolean;
  canBackupPrune: boolean;
  canBackupManagePolicy: boolean;
  canBackupRestore: boolean;
  canRecoveryPrepare: boolean;
  canRecoveryCutover: boolean;
  canRecoveryCancel: boolean;
  canMonitoringView: boolean;
  canMonitoringAcknowledge: boolean;
  canSupportExport: boolean;
  /** `tabs` for the fixed-height F4 popup; the legacy Settings page keeps the stacked layout. */
  layout?: "stack" | "tabs";
};

const PANEL_LABELS: Record<(typeof SETTINGS_WORKSPACE_PANELS)[number], string> = {
  commission: "Commission",
  sync: "Sync",
  backup: "Backup",
  monitoring: "Monitoring",
  printing: "Printing",
};

/**
 * Full settings stack for owner/billing-staff F4 and the legacy Settings page.
 * Panel gates stay on existing capabilities — no new grants.
 */
export function SettingsWorkspaceStack(props: SettingsWorkspaceStackProps) {
  const panels: Record<(typeof SETTINGS_WORKSPACE_PANELS)[number], ReactNode> = {
    commission: (
      <CommissionSettingsPanel
        key={props.staffKey ?? "signed-out"}
        hostAvailable={props.hostAvailable}
        signedIn={props.signedIn}
        canManage={props.canManageCommission}
        staffKey={props.staffKey}
      />
    ),
    sync: (
      <SyncWorkspacePanel
        hostAvailable={props.hostAvailable}
        signedIn={props.signedIn}
        canView={props.canSyncView}
        canReconcile={props.canSyncReconcile}
        canRetry={props.canSyncRetry}
        canRecover={props.canSyncRecover}
        canExport={props.canSyncExport}
        staffKey={props.staffKey}
      />
    ),
    backup: (
      <BackupWorkspacePanel
        hostAvailable={props.hostAvailable}
        signedIn={props.signedIn}
        canView={props.canBackupView}
        canCreate={props.canBackupCreate}
        canVerify={props.canBackupVerify}
        canPrune={props.canBackupPrune}
        canManagePolicy={props.canBackupManagePolicy}
        canRestore={props.canBackupRestore}
        canRecoveryPrepare={props.canRecoveryPrepare}
        canRecoveryCutover={props.canRecoveryCutover}
        canRecoveryCancel={props.canRecoveryCancel}
        staffKey={props.staffKey}
      />
    ),
    monitoring: (
      <MonitoringWorkspacePanel
        hostAvailable={props.hostAvailable}
        signedIn={props.signedIn}
        canView={props.canMonitoringView}
        canAcknowledge={props.canMonitoringAcknowledge}
        canExport={props.canSupportExport}
        staffKey={props.staffKey}
      />
    ),
    printing: (
      <PrintingSettingsPanel hostAvailable={props.hostAvailable} signedIn={props.signedIn} />
    ),
  };

  if (props.layout === "tabs") {
    return (
      <Tabs
        defaultValue={SETTINGS_WORKSPACE_PANELS[0]}
        className="flex min-h-0 flex-1 flex-col gap-3"
        role="region"
        aria-label="Settings stack"
      >
        <TabsList className="self-start">
          {SETTINGS_WORKSPACE_PANELS.map((panel) => (
            <TabsTrigger key={panel} value={panel}>
              {PANEL_LABELS[panel]}
            </TabsTrigger>
          ))}
        </TabsList>
        {SETTINGS_WORKSPACE_PANELS.map((panel) => (
          <TabsContent
            key={panel}
            value={panel}
            forceMount
            className="mt-0 min-h-0 flex-1 overflow-y-auto pr-1 data-[state=inactive]:hidden"
          >
            {panels[panel]}
          </TabsContent>
        ))}
      </Tabs>
    );
  }

  return (
    <div
      className="space-y-6 divide-y divide-border [&>*+*]:pt-6"
      role="region"
      aria-label="Settings stack"
    >
      {SETTINGS_WORKSPACE_PANELS.map((panel) => (
        <Fragment key={panel}>{panels[panel]}</Fragment>
      ))}
    </div>
  );
}
