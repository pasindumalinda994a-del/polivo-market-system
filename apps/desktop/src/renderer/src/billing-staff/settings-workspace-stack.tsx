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
};

/**
 * Full settings stack for owner/billing-staff F4 and the legacy Settings page.
 * Panel gates stay on existing capabilities — no new grants.
 */
export function SettingsWorkspaceStack(props: SettingsWorkspaceStackProps) {
  return (
    <div className="space-y-6" role="region" aria-label="Settings stack">
      <CommissionSettingsPanel
        key={props.staffKey ?? "signed-out"}
        hostAvailable={props.hostAvailable}
        signedIn={props.signedIn}
        canManage={props.canManageCommission}
        staffKey={props.staffKey}
      />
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
      <MonitoringWorkspacePanel
        hostAvailable={props.hostAvailable}
        signedIn={props.signedIn}
        canView={props.canMonitoringView}
        canAcknowledge={props.canMonitoringAcknowledge}
        canExport={props.canSupportExport}
        staffKey={props.staffKey}
      />
      <PrintingSettingsPanel hostAvailable={props.hostAvailable} signedIn={props.signedIn} />
    </div>
  );
}
