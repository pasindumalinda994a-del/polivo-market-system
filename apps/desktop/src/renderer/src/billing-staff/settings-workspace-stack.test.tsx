import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { destinationMode } from "./popup-controller";
import {
  SETTINGS_WORKSPACE_PANELS,
  SettingsWorkspaceStack,
} from "./settings-workspace-stack";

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
});
