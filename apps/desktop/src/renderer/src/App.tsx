import { useEffect, useRef, useState, useTransition } from "react";
import { AppShell, BrandMark, StatusIndicator } from "@polivo/ui";

import { BillingStaffWorkspace } from "./billing-staff/BillingStaffWorkspace";
import { BillingStaffCatalogPopup } from "./billing-staff/BillingStaffCatalogPopup";
import { BuyerBillPopup } from "./billing-staff/BuyerBillPopup";
import { FarmerBillPopup } from "./billing-staff/FarmerBillPopup";
import { HistoryDocumentsPopup } from "./billing-staff/HistoryDocumentsPopup";
import { PartyDetailsPopup } from "./billing-staff/PartyDetailsPopup";
import { ReportsStatementsPopup } from "./billing-staff/ReportsStatementsPopup";
import { ReturnsPopup } from "./billing-staff/ReturnsPopup";
import { SettingsWorkspaceStack } from "./billing-staff/settings-workspace-stack";
import { CashierWorkspace } from "./cashier/CashierWorkspace";
import { statusLabel } from "./connection-status-label";
import { NoRoleScreen } from "./shell/NoRoleScreen";
import {
  resolveDesktopScreen,
  switchWorkspaceTarget,
  type DesktopWorkspace,
} from "./shell/resolve-desktop-screen";
import { SetupScreen } from "./shell/SetupScreen";
import { SignInScreen } from "./shell/SignInScreen";
import {
  readOwnerWorkspacePreference,
  writeOwnerWorkspacePreference,
} from "./shell/workspace-preference";
import { StaffAdminPanel } from "./StaffAdminPanel";

type EnrollmentStatus = {
  installationId: string;
  hasCredential: boolean;
  pairingState: "idle" | "redeemed" | "waiting_host_confirm" | "paired" | "failed";
  stallDisplayName: string | null;
  hostDeviceId: string | null;
  deviceId: string | null;
  label: string | null;
  hasHostTrustPins: boolean;
};

type ConnectionStatus = {
  state:
    | "unconfigured"
    | "unreachable"
    | "identity_failed"
    | "verified"
    | "signed_in"
    | "session_refresh_required"
    | "signed_out";
  pairedHostDeviceId: string | null;
  verifiedStallDisplayName: string | null;
  configuredHostLabel: string | null;
  lastSuccessfulCheckAt: string | null;
  lastErrorMessage: string | null;
  staffDisplayName: string | null;
  staffCode: string | null;
  isLocalOwner: boolean;
  accessRole: "owner" | "billing_staff" | "cashier" | null;
  capabilities: string[];
};

const WORKSPACE_LABELS: Record<DesktopWorkspace, string> = {
  billing: "Billing workspace",
  cashier: "Cashier workspace",
};

function statusTone(
  connection: ConnectionStatus | null,
  enrollment: EnrollmentStatus | null,
): "available" | "pending" | "unavailable" {
  if (connection?.state === "signed_in" || connection?.state === "verified") {
    return "available";
  }
  if (
    connection?.state === "unreachable" ||
    connection?.state === "identity_failed" ||
    connection?.state === "session_refresh_required"
  ) {
    return "pending";
  }
  if (enrollment?.pairingState === "waiting_host_confirm") {
    return "pending";
  }
  return "unavailable";
}

export default function App() {
  const [pending, startTransition] = useTransition();
  const [enrollment, setEnrollment] = useState<EnrollmentStatus | null>(null);
  const [connection, setConnection] = useState<ConnectionStatus | null>(null);
  const [enrollmentSecret, setEnrollmentSecret] = useState("");
  const [hostAddress, setHostAddress] = useState("127.0.0.1");
  const [hostPort, setHostPort] = useState("3040");
  const [staffCode, setStaffCode] = useState("");
  const [staffSecret, setStaffSecret] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [staffEpoch, setStaffEpoch] = useState(0);
  /** Operator asked to revisit host setup while already verified. */
  const [setupRequested, setSetupRequested] = useState(false);
  const [ownerWorkspace, setOwnerWorkspace] = useState<DesktopWorkspace | null>(() =>
    readOwnerWorkspacePreference(),
  );
  const staffCodeRef = useRef<HTMLInputElement>(null);
  const staffSecretRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void window.polivoEnrollment
      ?.getStatus()
      .then(setEnrollment)
      .catch(() => setEnrollment(null));
    void window.polivoConnection
      ?.getStatus()
      .then((status) => {
        setConnection(status);
        if (status.configuredHostLabel) {
          const [address, port] = status.configuredHostLabel.split(":");
          if (address) {
            setHostAddress(address);
          }
          if (port) {
            setHostPort(port);
          }
        }
      })
      .catch(() => setConnection(null));
  }, []);

  // Phase 33: access apply updates the local snapshot without ending the session.
  // Re-read /local-auth/session so Catalog and other gates drop removed caps mid-session.
  useEffect(() => {
    if (connection?.state !== "signed_in" || !window.polivoConnection?.getSession) {
      return;
    }

    let cancelled = false;
    const refreshCapabilities = () => {
      void window.polivoConnection
        ?.getSession()
        .then((status) => {
          if (!cancelled) {
            setConnection(status);
          }
        })
        .catch(() => {
          // Keep last known connection state; next interval or host call will retry.
        });
    };

    refreshCapabilities();
    const intervalId = window.setInterval(refreshCapabilities, 10_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        refreshCapabilities();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [connection?.state]);

  function enroll() {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      try {
        if (!window.polivoEnrollment) {
          setError("Enrollment bridge is unavailable.");
          return;
        }
        const localHostBase = `https://${hostAddress.trim() || "127.0.0.1"}:${Number(hostPort) || 3040}`;
        const next = await window.polivoEnrollment.enrollTerminal({
          enrollmentSecret: enrollmentSecret.trim(),
          enrollmentBaseUrl: "http://localhost:3000",
          deploymentEnvironment: "development",
          hostServiceBaseUrl: localHostBase,
        });
        setEnrollment(next);
        setEnrollmentSecret("");
        setInfo(
          next.hasHostTrustPins
            ? `Terminal paired to ${next.stallDisplayName ?? "stall"} with host trust pins. Verify the host address next.`
            : "Terminal paired, but trust pins are missing. Re-pair after upgrading the stall service.",
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Terminal enrollment failed.");
      }
    });
  }

  function configureHost() {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      try {
        if (!window.polivoConnection) {
          setError("Connection bridge is unavailable.");
          return;
        }
        const port = Number(hostPort);
        const result = await window.polivoConnection.configureOrTestHost({
          hostAddress: hostAddress.trim(),
          port: Number.isFinite(port) ? port : 3040,
        });
        const status = await window.polivoConnection.getStatus();
        setConnection(status);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        setInfo(`Verified stall: ${result.verifiedStallDisplayName}`);
        setSetupRequested(false);
        queueMicrotask(() => staffCodeRef.current?.focus());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Host verification failed.");
      }
    });
  }

  function submitSignIn() {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      try {
        if (!window.polivoConnection) {
          setError("Connection bridge is unavailable.");
          return;
        }
        const status = await window.polivoConnection.signIn({
          staffCode: staffCode.trim(),
          secret: staffSecret,
        });
        setStaffSecret("");
        setConnection(status);
        if (status.state !== "signed_in") {
          setError(status.lastErrorMessage ?? "Sign-in failed. Check your staff code and secret.");
          queueMicrotask(() => staffSecretRef.current?.focus());
          return;
        }
        setStaffEpoch((value) => value + 1);
        setInfo(null);
      } catch (err) {
        setStaffSecret("");
        setError(err instanceof Error ? err.message : "Sign-in failed.");
        queueMicrotask(() => staffSecretRef.current?.focus());
      }
    });
  }

  function retryHost() {
    setError(null);
    startTransition(async () => {
      if (!window.polivoConnection) {
        return;
      }
      const status = await window.polivoConnection.retry();
      setConnection(status);
      if (status.lastErrorMessage) {
        setError(status.lastErrorMessage);
      }
    });
  }

  function signOut() {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      if (!window.polivoConnection) {
        return;
      }
      const result = await window.polivoConnection.signOut();
      setConnection(result.status);
      setStaffCode("");
      setStaffSecret("");
      setStaffEpoch((value) => value + 1);
      setInfo(
        result.serverRevocationAcknowledged
          ? "Signed out on this terminal and on the stall host."
          : "Signed out locally. Host revocation will complete when the host is reachable.",
      );
      queueMicrotask(() => staffCodeRef.current?.focus());
    });
  }

  function switchStaff() {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      if (!window.polivoConnection) {
        return;
      }
      const status = await window.polivoConnection.switchStaff();
      setConnection(status);
      setStaffCode("");
      setStaffSecret("");
      setStaffEpoch((value) => value + 1);
      queueMicrotask(() => staffCodeRef.current?.focus());
    });
  }

  function switchOwnerWorkspace(target: DesktopWorkspace) {
    writeOwnerWorkspacePreference(target);
    setOwnerWorkspace(target);
  }

  const paired = enrollment?.pairingState === "paired";
  const verified =
    connection?.state === "verified" ||
    connection?.state === "signed_in" ||
    connection?.state === "session_refresh_required" ||
    connection?.state === "signed_out";
  const signedIn = connection?.state === "signed_in";
  const hostDown = connection?.state === "unreachable";
  const identityFailed = connection?.state === "identity_failed";
  const hostAvailable = signedIn && !hostDown && !identityFailed;
  const accessRole = connection?.accessRole ?? null;
  const isLocalOwner = Boolean(connection?.isLocalOwner);
  const canManageParties = Boolean(connection?.capabilities.includes("parties.register_edit"));
  const canManageCatalog = Boolean(connection?.capabilities.includes("catalog.manage"));
  const canManageCommission = Boolean(connection?.capabilities.includes("commission.manage"));
  const canManageSettings = Boolean(connection?.capabilities.includes("settings.manage"));
  const canSyncView = Boolean(connection?.capabilities.includes("sync.view") || canManageSettings);
  const canSyncReconcile = Boolean(connection?.capabilities.includes("sync.reconcile"));
  const canSyncRetry = Boolean(connection?.capabilities.includes("sync.retry"));
  const canSyncRecover = Boolean(connection?.capabilities.includes("sync.recover"));
  const canSyncExport = Boolean(connection?.capabilities.includes("sync.export_diagnostics"));
  const canBackupView = Boolean(connection?.capabilities.includes("backups.view"));
  const canBackupCreate = Boolean(connection?.capabilities.includes("backups.create"));
  const canBackupVerify = Boolean(connection?.capabilities.includes("backups.verify"));
  const canBackupPrune = Boolean(connection?.capabilities.includes("backups.prune"));
  const canBackupManagePolicy = Boolean(connection?.capabilities.includes("backups.manage_policy"));
  const canBackupRestore = Boolean(connection?.capabilities.includes("backups.restore"));
  const canRecoveryPrepare = Boolean(connection?.capabilities.includes("recovery.prepare"));
  const canRecoveryCutover = Boolean(connection?.capabilities.includes("recovery.cutover"));
  const canRecoveryCancel = Boolean(connection?.capabilities.includes("recovery.cancel"));
  const canMonitoringView = Boolean(connection?.capabilities.includes("monitoring.view"));
  const canMonitoringAcknowledge = Boolean(
    connection?.capabilities.includes("monitoring.acknowledge"),
  );
  const canSupportExport = Boolean(connection?.capabilities.includes("support.export_diagnostics"));
  const canViewAccounts = Boolean(connection?.capabilities.includes("accounts.view"));
  const canCreateBill = Boolean(connection?.capabilities.includes("bills.create"));
  const canEditDraft = Boolean(connection?.capabilities.includes("bills.edit_draft"));
  const canFinalizeBill = Boolean(connection?.capabilities.includes("bills.finalize"));
  const canCorrectFinalized = Boolean(connection?.capabilities.includes("bills.correct_finalized"));
  const canCancelFinalized = Boolean(connection?.capabilities.includes("bills.cancel_finalized"));
  const canPrintDocuments = Boolean(connection?.capabilities.includes("documents.print"));
  const canReprintDocuments = Boolean(connection?.capabilities.includes("documents.reprint"));
  const canReceivePayment = Boolean(connection?.capabilities.includes("payments.receive_trader"));
  const canPayFarmer = Boolean(connection?.capabilities.includes("payments.pay_farmer"));
  const canRecordCheque = Boolean(connection?.capabilities.includes("payments.record_cheque"));
  const canReversePayment = Boolean(connection?.capabilities.includes("payments.reverse"));
  const canViewReports = Boolean(connection?.capabilities.includes("reports.view_financial"));
  const canExportData = Boolean(connection?.capabilities.includes("data.export"));

  const staffSessionKey = signedIn ? `${connection?.staffCode ?? "staff"}:${staffEpoch}` : null;
  const stallName = connection?.verifiedStallDisplayName ?? "Stall";
  const staffDisplayName = connection?.staffDisplayName ?? "Signed-in staff";

  const resolvedScreen = resolveDesktopScreen({
    paired,
    verified,
    signedIn,
    accessRole,
    ownerWorkspacePreference: ownerWorkspace,
  });
  const screen = setupRequested && !signedIn ? "setup" : resolvedScreen;
  // The top connection strip only reports pairing / host-reachability progress before
  // sign-in. Workspaces carry Local/Cloud status and the stall name in their own header.
  const showConnectionStrip = screen === "setup" || screen === "sign_in";
  const switchTarget =
    screen === "billing" || screen === "cashier" ? switchWorkspaceTarget(accessRole, screen) : null;
  const switchWorkspaceLabel = switchTarget ? WORKSPACE_LABELS[switchTarget] : null;
  const onSwitchWorkspace = switchTarget ? () => switchOwnerWorkspace(switchTarget) : undefined;

  function renderSettingsStack(layout: "stack" | "tabs" = "stack") {
    return (
      <SettingsWorkspaceStack
        layout={layout}
        hostAvailable={hostAvailable}
        signedIn={signedIn}
        staffKey={staffSessionKey}
        canManageCommission={canManageCommission}
        canSyncView={canSyncView}
        canSyncReconcile={canSyncReconcile}
        canSyncRetry={canSyncRetry}
        canSyncRecover={canSyncRecover}
        canSyncExport={canSyncExport}
        canBackupView={canBackupView}
        canBackupCreate={canBackupCreate}
        canBackupVerify={canBackupVerify}
        canBackupPrune={canBackupPrune}
        canBackupManagePolicy={canBackupManagePolicy}
        canBackupRestore={canBackupRestore}
        canRecoveryPrepare={canRecoveryPrepare}
        canRecoveryCutover={canRecoveryCutover}
        canRecoveryCancel={canRecoveryCancel}
        canMonitoringView={canMonitoringView}
        canMonitoringAcknowledge={canMonitoringAcknowledge}
        canSupportExport={canSupportExport}
      />
    );
  }

  function renderScreen() {
    if (screen === "setup") {
      return (
        <SetupScreen
          enrollment={enrollment}
          paired={paired}
          verified={verified}
          hostDown={hostDown}
          identityFailed={identityFailed}
          pending={pending}
          error={error}
          info={info}
          enrollmentSecret={enrollmentSecret}
          onEnrollmentSecretChange={setEnrollmentSecret}
          hostAddress={hostAddress}
          onHostAddressChange={setHostAddress}
          hostPort={hostPort}
          onHostPortChange={setHostPort}
          onEnroll={enroll}
          onConfigureHost={configureHost}
          onRetryHost={retryHost}
          onContinueToSignIn={
            setupRequested
              ? () => {
                  setSetupRequested(false);
                  queueMicrotask(() => staffCodeRef.current?.focus());
                }
              : undefined
          }
        />
      );
    }
    if (screen === "sign_in") {
      return (
        <SignInScreen
          verifiedStallDisplayName={connection?.verifiedStallDisplayName ?? null}
          configuredHostLabel={connection?.configuredHostLabel ?? null}
          hostDown={hostDown}
          pending={pending}
          error={error}
          info={info}
          staffCode={staffCode}
          onStaffCodeChange={setStaffCode}
          staffSecret={staffSecret}
          onStaffSecretChange={setStaffSecret}
          staffCodeRef={staffCodeRef}
          staffSecretRef={staffSecretRef}
          onSubmit={submitSignIn}
          onRetryHost={retryHost}
          onChangeHost={() => {
            setError(null);
            setInfo(null);
            setSetupRequested(true);
          }}
        />
      );
    }
    if (screen === "no_role") {
      return (
        <NoRoleScreen
          stallName={stallName}
          staffDisplayName={staffDisplayName}
          pending={pending}
          onSwitchStaff={switchStaff}
          onSignOut={signOut}
        />
      );
    }
    if (screen === "cashier") {
      return (
        <CashierWorkspace
          key={staffSessionKey ?? "signed-out"}
          stallName={stallName}
          staffDisplayName={staffDisplayName}
          accessRole={accessRole === "owner" ? "owner" : "cashier"}
          connectionState={connection?.state ?? "unconfigured"}
          canViewSync={canSyncView}
          staffActionsDisabled={pending}
          onSwitchStaff={switchStaff}
          onSignOut={signOut}
          switchWorkspaceLabel={switchWorkspaceLabel}
          onSwitchWorkspace={onSwitchWorkspace}
        />
      );
    }
    return (
      <BillingStaffWorkspace
        stallName={stallName}
        staffDisplayName={staffDisplayName}
        accessRole={accessRole === "owner" ? "owner" : "billing_staff"}
        capabilities={connection?.capabilities ?? []}
        connectionState={connection?.state ?? "unconfigured"}
        canViewSync={canSyncView}
        staffActionsDisabled={pending}
        onSwitchStaff={switchStaff}
        onSignOut={signOut}
        isLocalOwner={isLocalOwner}
        switchWorkspaceLabel={switchWorkspaceLabel}
        onSwitchWorkspace={onSwitchWorkspace}
        renderExistingPanel={(popupType, context, helpers) => {
          if (popupType === "buyer_bill") {
            return (
              <BuyerBillPopup
                key={`${staffSessionKey ?? "signed-out"}-${context.invokingControlId}-${context.billId ?? context.draftId ?? "new"}`}
                context={context}
                hostAvailable={hostAvailable}
                signedIn={signedIn}
                canCreate={canCreateBill}
                canEditDraft={canEditDraft}
                canFinalize={canFinalizeBill}
                canPrint={canPrintDocuments}
                canReceive={canReceivePayment}
                canCorrect={canCorrectFinalized}
                canCancel={canCancelFinalized}
                canManageParties={canManageParties}
                staffKey={staffSessionKey}
                packageRulesEpoch={helpers.packageRulesEpoch}
                onUnsavedChange={helpers.onUnsavedChange}
                onRegisterSaveClose={helpers.onRegisterSaveClose}
                onRegisterEscapeEntry={helpers.onRegisterEscapeEntry}
                onRegisterEntryFocus={helpers.onRegisterEntryFocus}
                onDraftMutated={helpers.onDraftMutated}
                onRequestClose={helpers.onRequestClose}
                onShiftToSideList={() => helpers.onShiftToSideList("buyer")}
                onBillTabMetaChange={helpers.onBillTabMetaChange}
              />
            );
          }
          if (popupType === "farmer_bill") {
            return (
              <FarmerBillPopup
                key={`${staffSessionKey ?? "signed-out"}-${context.invokingControlId}-${context.billId ?? context.paymentId ?? context.partyId ?? context.saleLineId ?? "new"}`}
                context={context}
                hostAvailable={hostAvailable}
                signedIn={signedIn}
                canRead={canCreateBill || canEditDraft || canFinalizeBill}
                canEditDraft={canEditDraft}
                canIssue={canFinalizeBill}
                canPrint={canPrintDocuments}
                canPay={canPayFarmer}
                canCheque={canRecordCheque}
                canCorrect={canCorrectFinalized}
                canManageParties={canManageParties}
                staffKey={staffSessionKey}
                onUnsavedChange={helpers.onUnsavedChange}
                onRegisterSaveClose={helpers.onRegisterSaveClose}
                onRegisterEntryFocus={helpers.onRegisterEntryFocus}
                onDraftMutated={helpers.onDraftMutated}
                onRequestClose={helpers.onRequestClose}
                onShiftToSideList={() => helpers.onShiftToSideList("farmer")}
                onBillTabMetaChange={helpers.onBillTabMetaChange}
                onRegisterEscapeEntry={helpers.onRegisterEscapeEntry}
              />
            );
          }
          if (popupType === "history") {
            return (
              <HistoryDocumentsPopup
                key={staffSessionKey ?? "signed-out"}
                context={context}
                hostAvailable={hostAvailable}
                signedIn={signedIn}
                canRead={
                  canCreateBill ||
                  canEditDraft ||
                  canFinalizeBill ||
                  canCorrectFinalized ||
                  canCancelFinalized
                }
                canCorrect={canCorrectFinalized}
                canCancel={canCancelFinalized}
                canReverse={canReversePayment}
                canReprint={canReprintDocuments}
                canViewAccounts={canViewAccounts}
                staffKey={staffSessionKey}
                onMutated={helpers.onDraftMutated}
                onRequestClose={helpers.onRequestClose}
                onOpenReports={helpers.onOpenReports}
              />
            );
          }
          if (popupType === "farmers") {
            return (
              <PartyDetailsPopup
                kind="farmer"
                hostAvailable={hostAvailable}
                signedIn={signedIn}
                canManage={canManageParties}
                canViewAccounts={canViewAccounts}
                staffKey={staffSessionKey}
                onOpenReports={helpers.onOpenReports}
              />
            );
          }
          if (popupType === "buyers") {
            return (
              <PartyDetailsPopup
                kind="buyer"
                hostAvailable={hostAvailable}
                signedIn={signedIn}
                canManage={canManageParties}
                canViewAccounts={canViewAccounts}
                staffKey={staffSessionKey}
                onOpenReports={helpers.onOpenReports}
              />
            );
          }
          if (popupType === "catalog") {
            return (
              <BillingStaffCatalogPopup
                hostAvailable={hostAvailable}
                signedIn={signedIn}
                canManage={canManageCatalog}
                staffKey={staffSessionKey}
                onRulesChanged={helpers.onPackageRulesChanged}
              />
            );
          }
          if (popupType === "print_settings") {
            return renderSettingsStack("tabs");
          }
          if (popupType === "staff_admin") {
            return isLocalOwner ? <StaffAdminPanel key={staffSessionKey ?? "signed-out"} /> : null;
          }
          if (popupType === "returns") {
            return (
              <ReturnsPopup
                key={staffSessionKey ?? "signed-out"}
                entry={{
                  saleLineId: context.saleLineId,
                  saleId: context.saleId,
                  billId: context.billId,
                  partyId: context.partyId,
                }}
                hostAvailable={hostAvailable}
                signedIn={signedIn}
                staffKey={staffSessionKey}
                onRequestClose={helpers.onRequestClose}
                onRequestResaleBuyerBill={helpers.onOpenResaleBuyerBill}
                onOpenReports={helpers.onOpenReports}
              />
            );
          }
          if (popupType === "reports") {
            return (
              <ReportsStatementsPopup
                canViewReports={canViewReports}
                canExport={canExportData}
                canViewAccounts={canViewAccounts}
                hostAvailable={hostAvailable}
                signedIn={signedIn}
                staffKey={staffSessionKey}
                reportType={context.reportType ?? null}
                partyId={context.partyId}
                statementPartyKind={context.statementPartyKind ?? null}
                onRequestClose={helpers.onRequestClose}
              />
            );
          }
          return null;
        }}
      />
    );
  }

  return (
    <AppShell
      compactNav
      hideSidebar
      brand={<BrandMark compact markOnly />}
      navigation={[]}
      statusArea={
        showConnectionStrip ? (
          <StatusIndicator
            tone={statusTone(connection, enrollment)}
            label={statusLabel(connection, enrollment)}
            className="w-full justify-start"
          />
        ) : undefined
      }
    >
      {renderScreen()}
    </AppShell>
  );
}
