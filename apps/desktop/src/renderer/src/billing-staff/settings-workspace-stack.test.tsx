import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { destinationMode } from "./popup-controller";
import { SETTINGS_WORKSPACE_PANELS, SettingsWorkspaceStack } from "./settings-workspace-stack";

afterEach(() => {
  cleanup();
});

const ownerLikeCaps = [
  "documents.print",
  "commission.manage",
  "sync.view",
  "settings.manage",
  "backups.view",
  "monitoring.view",
];

describe("SettingsWorkspaceStack", () => {
  it("lists the five panels F4 and legacy Settings must share", () => {
    expect(SETTINGS_WORKSPACE_PANELS).toEqual([
      "commission",
      "sync",
      "backup",
      "monitoring",
      "printing",
    ]);
  });

  it("opens print_settings for owner-like caps and mounts the shared stack landmark", () => {
    expect(destinationMode("print_settings", ownerLikeCaps)).toBe("existing");
    render(
      <SettingsWorkspaceStack
        hostAvailable={false}
        signedIn={false}
        staffKey={null}
        canManageCommission
        canSyncView
        canSyncReconcile={false}
        canSyncRetry={false}
        canSyncRecover={false}
        canSyncExport={false}
        canBackupView
        canBackupCreate={false}
        canBackupVerify={false}
        canBackupPrune={false}
        canBackupManagePolicy={false}
        canBackupRestore={false}
        canRecoveryPrepare={false}
        canRecoveryCutover={false}
        canRecoveryCancel={false}
        canMonitoringView
        canMonitoringAcknowledge={false}
        canSupportExport={false}
      />,
    );
    expect(screen.getByRole("region", { name: "Settings stack" })).toBeInTheDocument();
  });

  it("shows one panel at a time in the F4 tabs layout while keeping the others mounted", async () => {
    const user = userEvent.setup();
    render(
      <SettingsWorkspaceStack
        layout="tabs"
        hostAvailable={false}
        signedIn={false}
        staffKey={null}
        canManageCommission
        canSyncView
        canSyncReconcile={false}
        canSyncRetry={false}
        canSyncRecover={false}
        canSyncExport={false}
        canBackupView
        canBackupCreate={false}
        canBackupVerify={false}
        canBackupPrune={false}
        canBackupManagePolicy={false}
        canBackupRestore={false}
        canRecoveryPrepare={false}
        canRecoveryCutover={false}
        canRecoveryCancel={false}
        canMonitoringView
        canMonitoringAcknowledge={false}
        canSupportExport={false}
      />,
    );
    const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
    expect(tabs).toEqual(["Commission", "Sync", "Backup", "Monitoring", "Printing"]);
    expect(screen.getByRole("tab", { name: "Commission" })).toHaveAttribute("data-state", "active");
    const panels = document.querySelectorAll('[role="tabpanel"]');
    expect(panels).toHaveLength(5);

    await user.click(screen.getByRole("tab", { name: "Printing" }));
    expect(screen.getByRole("tab", { name: "Printing" })).toHaveAttribute("data-state", "active");
    expect(document.querySelectorAll('[role="tabpanel"]')).toHaveLength(5);
    expect(document.querySelectorAll('[role="tabpanel"][data-state="active"]')).toHaveLength(1);
  });
});
