import { useEffect, useRef, useState, useTransition } from "react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  AppHeader,
  AppShell,
  BrandMark,
  Button,
  Input,
  Label,
  PageHeader,
  StatusIndicator,
  type SidebarNavItem,
} from "@polivo/ui";
import {
  Banknote,
  BarChart3,
  ClipboardList,
  FileText,
  History,
  Settings,
  Sprout,
  Users,
} from "lucide-react";

import { BillingPanel } from "./billing/BillingPanel";
import { BillingStaffWorkspace } from "./billing-staff/BillingStaffWorkspace";
import { shouldMountBillingStaffWorkspace } from "./billing-staff/workspace-gate";
import { BillHistoryPanel } from "./bill-history/BillHistoryPanel";
import { BuyersPanel } from "./BuyersPanel";
import { BillingStaffCatalogPopup } from "./billing-staff/BillingStaffCatalogPopup";
import { BuyerBillPopup } from "./billing-staff/BuyerBillPopup";
import { FarmerBillPopup } from "./billing-staff/FarmerBillPopup";
import { HistoryDocumentsPopup } from "./billing-staff/HistoryDocumentsPopup";
import { PartyDetailsPopup } from "./billing-staff/PartyDetailsPopup";
import { PrintSettingsPopup } from "./billing-staff/PrintSettingsPopup";
import { ReturnsPopup } from "./billing-staff/ReturnsPopup";
import { CatalogPanel } from "./CatalogPanel";
import { CommissionSettingsPanel } from "./CommissionSettingsPanel";
import { HostSetupPanel } from "./HostSetupPanel";
import { StaffAdminPanel } from "./StaffAdminPanel";
import { SyncWorkspacePanel } from "./SyncWorkspacePanel";
import { FarmerBillingPanel } from "./farmer-billing/FarmerBillingPanel";
import { FarmersPanel } from "./FarmersPanel";
import { PaymentsPanel, type PaymentsInitialContext } from "./payments/PaymentsPanel";
import { BackupWorkspacePanel } from "./BackupWorkspacePanel";
import { MonitoringWorkspacePanel } from "./MonitoringWorkspacePanel";
import { PrintingSettingsPanel } from "./printing/PrintingSettingsPanel";
import { ReportsStatementsPopup } from "./billing-staff/ReportsStatementsPopup";
import { ReportsPanel } from "./ReportsPanel";

type DesktopView =
  | "billing"
  | "farmer-bills"
  | "bill-history"
  | "payments"
  | "reports"
  | "farmers"
  | "buyers"
  | "catalog"
  | "settings";

const DESKTOP_VIEWS = [
  "billing",
  "farmer-bills",
  "bill-history",
  "payments",
  "reports",
  "farmers",
  "buyers",
  "catalog",
  "settings",
] as const satisfies readonly DesktopView[];

function isDesktopView(id: string): id is DesktopView {
  return (DESKTOP_VIEWS as readonly string[]).includes(id);
}

function buildNavigation(activeView: DesktopView): SidebarNavItem[] {
  return [
    {
      id: "billing",
      label: "Billing",
      href: "#billing",
      available: true,
      active: activeView === "billing",
      icon: <ClipboardList className="h-5 w-5" aria-hidden="true" />,
    },
    {
      id: "farmer-bills",
      label: "Farmer bills",
      href: "#farmer-bills",
      available: true,
      active: activeView === "farmer-bills",
      icon: <FileText className="h-5 w-5" aria-hidden="true" />,
    },
    {
      id: "bill-history",
      label: "Bill history",
      href: "#bill-history",
      available: true,
      active: activeView === "bill-history",
      icon: <History className="h-5 w-5" aria-hidden="true" />,
    },
    {
      id: "payments",
      label: "Payments",
      href: "#payments",
      available: true,
      active: activeView === "payments",
      icon: <Banknote className="h-5 w-5" aria-hidden="true" />,
    },
    {
      id: "reports",
      label: "Reports",
      href: "#reports",
      available: true,
      active: activeView === "reports",
      icon: <BarChart3 className="h-5 w-5" aria-hidden="true" />,
    },
    {
      id: "farmers",
      label: "Farmers",
      href: "#farmers",
      available: true,
      active: activeView === "farmers",
      icon: <Users className="h-5 w-5" aria-hidden="true" />,
    },
    {
      id: "buyers",
      label: "Buyers",
      href: "#buyers",
      available: true,
      active: activeView === "buyers",
      icon: <Users className="h-5 w-5" aria-hidden="true" />,
    },
    {
      id: "catalog",
      label: "Catalog",
      href: "#catalog",
      available: true,
      active: activeView === "catalog",
      icon: <Sprout className="h-5 w-5" aria-hidden="true" />,
    },
    {
      id: "settings",
      label: "Settings",
      href: "#settings",
      available: true,
      active: activeView === "settings",
      icon: <Settings className="h-5 w-5" aria-hidden="true" />,
    },
  ];
}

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
  billingStaffWorkspaceEnabled: boolean;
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

function statusLabel(
  connection: ConnectionStatus | null,
  enrollment: EnrollmentStatus | null,
): string {
  if (connection?.state === "signed_in" && connection.staffDisplayName) {
    return `${connection.staffDisplayName} · ${connection.verifiedStallDisplayName ?? "stall"}`;
  }
  if (connection?.state === "verified" && connection.verifiedStallDisplayName) {
    return `Connected · ${connection.verifiedStallDisplayName}`;
  }
  if (connection?.state === "unreachable") {
    return "Stall host unavailable";
  }
  if (connection?.state === "identity_failed") {
    return "Host identity could not be verified";
  }
  if (connection?.state === "session_refresh_required") {
    return connection.lastErrorMessage ?? "Sign-in required";
  }
  if (enrollment?.pairingState === "paired") {
    return `Paired to ${enrollment.stallDisplayName ?? "stall"}`;
  }
  if (enrollment?.pairingState === "waiting_host_confirm") {
    return "Waiting for host confirmation";
  }
  return "Service connection not configured";
}

export default function App() {
  const [pending, startTransition] = useTransition();
  const [activeView, setActiveView] = useState<DesktopView>("billing");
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
  const [paymentsContext, setPaymentsContext] = useState<PaymentsInitialContext | null>(null);
  const paymentsNonceRef = useRef(0);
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
      setActiveView("billing");
      setPaymentsContext(null);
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
      setActiveView("billing");
      setPaymentsContext(null);
      queueMicrotask(() => staffCodeRef.current?.focus());
    });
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
  const canPrepareOpening = Boolean(connection?.capabilities.includes("accounts.opening_prepare"));
  const canPostOpening = Boolean(connection?.capabilities.includes("accounts.opening_post"));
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

  function openPayments(context: Omit<PaymentsInitialContext, "nonce">) {
    paymentsNonceRef.current += 1;
    setPaymentsContext({ ...context, nonce: paymentsNonceRef.current });
    setActiveView("payments");
  }

  const staffSessionKey = signedIn ? `${connection?.staffCode ?? "staff"}:${staffEpoch}` : null;
  const navigation = buildNavigation(activeView);
  const mountBillingStaffWorkspace = shouldMountBillingStaffWorkspace({
    signedIn,
    workspaceEnabled: connection?.billingStaffWorkspaceEnabled === true,
    accessRole: connection?.accessRole ?? null,
  });

  function renderSettingsStack() {
    return (
      <div className="space-y-6">
        <CommissionSettingsPanel
          key={staffSessionKey ?? "signed-out"}
          hostAvailable={hostAvailable}
          signedIn={signedIn}
          canManage={canManageCommission}
          staffKey={staffSessionKey}
        />
        <SyncWorkspacePanel
          hostAvailable={hostAvailable}
          signedIn={signedIn}
          canView={canSyncView}
          canReconcile={canSyncReconcile}
          canRetry={canSyncRetry}
          canRecover={canSyncRecover}
          canExport={canSyncExport}
          staffKey={staffSessionKey}
        />
        <BackupWorkspacePanel
          hostAvailable={hostAvailable}
          signedIn={signedIn}
          canView={canBackupView}
          canCreate={canBackupCreate}
          canVerify={canBackupVerify}
          canPrune={canBackupPrune}
          canManagePolicy={canBackupManagePolicy}
          canRestore={canBackupRestore}
          canRecoveryPrepare={canRecoveryPrepare}
          canRecoveryCutover={canRecoveryCutover}
          canRecoveryCancel={canRecoveryCancel}
          staffKey={staffSessionKey}
        />
        <MonitoringWorkspacePanel
          hostAvailable={hostAvailable}
          signedIn={signedIn}
          canView={canMonitoringView}
          canAcknowledge={canMonitoringAcknowledge}
          canExport={canSupportExport}
          staffKey={staffSessionKey}
        />
        <PrintingSettingsPanel hostAvailable={hostAvailable} signedIn={signedIn} />
      </div>
    );
  }

  return (
    <AppShell
      compactNav
      hideSidebar={mountBillingStaffWorkspace}
      brand={<BrandMark compact markOnly />}
      navigation={mountBillingStaffWorkspace ? [] : navigation}
      onNavigate={(item) => {
        if (isDesktopView(item.id)) {
          setActiveView(item.id);
        }
      }}
      header={mountBillingStaffWorkspace ? undefined : <AppHeader title="Desktop workspace" />}
      statusArea={
        <StatusIndicator
          tone={statusTone(connection, enrollment)}
          label={statusLabel(connection, enrollment)}
          className={
            mountBillingStaffWorkspace
              ? "w-full justify-start"
              : "w-full justify-start bg-white/10 text-text-inverse"
          }
        />
      }
    >
      {mountBillingStaffWorkspace ? (
        <BillingStaffWorkspace
          stallName={connection?.verifiedStallDisplayName ?? "Stall"}
          accessRole={connection?.accessRole === "owner" ? "owner" : "billing_staff"}
          capabilities={connection?.capabilities ?? []}
          connectionState={connection?.state ?? "unconfigured"}
          canViewSync={canSyncView}
          renderExistingPanel={(popupType, context, helpers) => {
            if (popupType === "buyer_bill") {
              return (
                <BuyerBillPopup
                  key={`${staffSessionKey ?? "signed-out"}-${context.billId ?? context.draftId ?? "new"}`}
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
                  onDraftMutated={helpers.onDraftMutated}
                  onRequestClose={helpers.onRequestClose}
                />
              );
            }
            if (popupType === "farmer_bill") {
              return (
                <FarmerBillPopup
                  key={`${staffSessionKey ?? "signed-out"}-${context.billId ?? context.partyId ?? context.saleLineId ?? "new"}`}
                  context={context}
                  hostAvailable={hostAvailable}
                  signedIn={signedIn}
                  canRead={canCreateBill || canEditDraft || canFinalizeBill}
                  canIssue={canFinalizeBill}
                  canPrint={canPrintDocuments}
                  canPay={canPayFarmer}
                  canCheque={canRecordCheque}
                  canCorrect={canCorrectFinalized}
                  canManageParties={canManageParties}
                  staffKey={staffSessionKey}
                  onUnsavedChange={helpers.onUnsavedChange}
                  onRegisterSaveClose={helpers.onRegisterSaveClose}
                  onDraftMutated={helpers.onDraftMutated}
                  onRequestClose={helpers.onRequestClose}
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
              return (
                <PrintSettingsPopup
                  hostAvailable={hostAvailable}
                  signedIn={signedIn}
                  canConfigure={canPrintDocuments}
                  onSaved={helpers.onDraftMutated}
                  onRequestClose={helpers.onRequestClose}
                />
              );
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
      ) : (
        <>
          <PageHeader
            title="Desktop application shell"
            description="On the host PC, activate the stall database and create the local owner here. Then pair this terminal, verify the stall name, and sign in. Session secrets stay in the main process."
          />

          {error ? (
            <Alert variant="destructive" className="mb-4">
              <AlertTitle>Action failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          {info ? (
            <Alert className="mb-4">
              <AlertTitle>Status</AlertTitle>
              <AlertDescription>{info}</AlertDescription>
            </Alert>
          ) : null}

          {!paired ? <HostSetupPanel /> : null}

          {!paired ? (
            <section className="mb-6 space-y-3 rounded-md border border-border p-4">
              <h2 className="text-base font-semibold">Terminal enrollment</h2>
              <p className="text-sm text-muted-foreground">
                Paste the one-time secret from the owner Devices page. Pair on the stall host so
                trust pins can be captured over loopback HTTPS. Accept uses the host address/port
                below (default 127.0.0.1:3040).
              </p>
              {enrollment ? (
                <p className="text-sm">
                  Installation {enrollment.installationId.slice(0, 8)}… · state{" "}
                  {enrollment.pairingState}
                  {enrollment.stallDisplayName ? ` · ${enrollment.stallDisplayName}` : ""}
                </p>
              ) : null}
              <div className="space-y-1">
                <Label htmlFor="enrollment-secret">Enrollment secret</Label>
                <Input
                  id="enrollment-secret"
                  value={enrollmentSecret}
                  onChange={(event) => setEnrollmentSecret(event.target.value)}
                  autoComplete="off"
                  disabled={pending}
                />
              </div>
              <Button
                type="button"
                disabled={pending || enrollmentSecret.trim().length < 32}
                onClick={enroll}
              >
                Pair this terminal
              </Button>
            </section>
          ) : null}

          {paired ? (
            <section className="mb-6 space-y-3 rounded-md border border-border p-4">
              <h2 className="text-base font-semibold">1. Configure host</h2>
              <p className="text-sm text-muted-foreground">
                Paired stall:{" "}
                <span className="font-medium text-foreground">
                  {enrollment?.stallDisplayName ?? "unknown stall"}
                </span>
                {enrollment?.hostDeviceId ? ` (${enrollment.hostDeviceId})` : ""}. Confirm this name
                after Verify host. Enter the editable network address only — credentials are never
                stored here. Same-PC default is 127.0.0.1:3040.
              </p>
              {!enrollment?.hasHostTrustPins ? (
                <Alert variant="destructive">
                  <AlertTitle>Trust pins missing</AlertTitle>
                  <AlertDescription>
                    Re-pair this terminal on the stall host after upgrading the service. Do not send
                    staff credentials until host identity can be verified.
                  </AlertDescription>
                </Alert>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-[1fr_8rem_auto] sm:items-end">
                <div className="space-y-1">
                  <Label htmlFor="host-address">Host address</Label>
                  <Input
                    id="host-address"
                    value={hostAddress}
                    onChange={(event) => setHostAddress(event.target.value)}
                    autoComplete="off"
                    disabled={pending}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="host-port">Port</Label>
                  <Input
                    id="host-port"
                    value={hostPort}
                    onChange={(event) => setHostPort(event.target.value)}
                    inputMode="numeric"
                    autoComplete="off"
                    disabled={pending}
                  />
                </div>
                <Button
                  type="button"
                  disabled={
                    pending || !enrollment?.hasHostTrustPins || hostAddress.trim().length === 0
                  }
                  onClick={configureHost}
                >
                  Verify host
                </Button>
              </div>
              {(hostDown || identityFailed) && (
                <Button type="button" variant="secondary" disabled={pending} onClick={retryHost}>
                  Retry connection
                </Button>
              )}
            </section>
          ) : null}

          {signedIn && connection?.isLocalOwner ? <StaffAdminPanel /> : null}

          {paired && verified && !identityFailed ? (
            <section className="mb-6 space-y-3 rounded-md border border-border p-4">
              <h2 className="text-base font-semibold">2. Staff sign-in</h2>
              {connection?.verifiedStallDisplayName ? (
                <p className="text-sm">
                  Verified stall: <strong>{connection.verifiedStallDisplayName}</strong>
                </p>
              ) : null}
              {signedIn ? (
                <div className="space-y-3">
                  <p className="text-sm">
                    Signed in as {connection?.staffDisplayName}
                    {connection?.staffCode ? ` (${connection.staffCode})` : ""}
                    {connection?.isLocalOwner ? " · local owner" : ""}.
                    {connection?.verifiedStallDisplayName
                      ? ` Stall: ${connection.verifiedStallDisplayName}.`
                      : ""}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={pending}
                      onClick={switchStaff}
                    >
                      Switch staff
                    </Button>
                    <Button type="button" variant="secondary" disabled={pending} onClick={signOut}>
                      Sign out
                    </Button>
                  </div>
                </div>
              ) : (
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!pending) {
                      submitSignIn();
                    }
                  }}
                >
                  <div className="space-y-1">
                    <Label htmlFor="staff-code">Staff code</Label>
                    <Input
                      id="staff-code"
                      ref={staffCodeRef}
                      value={staffCode}
                      onChange={(event) => setStaffCode(event.target.value)}
                      autoComplete="username"
                      disabled={pending || hostDown}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="staff-secret">Secret</Label>
                    <Input
                      id="staff-secret"
                      ref={staffSecretRef}
                      type="password"
                      value={staffSecret}
                      onChange={(event) => setStaffSecret(event.target.value)}
                      autoComplete="current-password"
                      disabled={pending || hostDown}
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={
                      pending ||
                      hostDown ||
                      staffCode.trim().length === 0 ||
                      staffSecret.length === 0
                    }
                  >
                    Sign in
                  </Button>
                </form>
              )}
            </section>
          ) : null}

          {activeView === "farmer-bills" ? (
            <FarmerBillingPanel
              key={staffSessionKey ?? "signed-out"}
              hostAvailable={hostAvailable}
              signedIn={signedIn}
              canRead={canCreateBill || canEditDraft || canFinalizeBill}
              canIssue={canFinalizeBill}
              staffKey={staffSessionKey}
            />
          ) : activeView === "bill-history" ? (
            <BillHistoryPanel
              key={staffSessionKey ?? "signed-out"}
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
              staffKey={staffSessionKey}
              paymentKinds={[
                ...(canReceivePayment ? (["trader"] as const) : []),
                ...(canPayFarmer ? (["farmer"] as const) : []),
              ]}
              onRecordPayment={(context) =>
                openPayments({
                  partyKind: context.partyKind,
                  party: { ...context.party, active: true },
                  bill: context.bill,
                })
              }
            />
          ) : activeView === "reports" ? (
            <ReportsPanel canView={canViewReports} canExport={canExportData} />
          ) : activeView === "payments" ? (
            <PaymentsPanel
              key={staffSessionKey ?? "signed-out"}
              hostAvailable={hostAvailable}
              signedIn={signedIn}
              canReceive={canReceivePayment}
              canPay={canPayFarmer}
              canReverse={canReversePayment}
              staffKey={staffSessionKey}
              initialContext={paymentsContext}
              onInitialContextConsumed={() => setPaymentsContext(null)}
            />
          ) : activeView === "farmers" ? (
            <FarmersPanel
              hostAvailable={hostAvailable}
              signedIn={signedIn}
              canManage={canManageParties}
              canViewAccounts={canViewAccounts}
              canPrepareOpening={canPrepareOpening}
              canPostOpening={canPostOpening}
              staffKey={staffSessionKey}
              onRecordPayout={
                canPayFarmer
                  ? (farmer) => openPayments({ partyKind: "farmer", party: farmer })
                  : undefined
              }
            />
          ) : activeView === "buyers" ? (
            <BuyersPanel
              hostAvailable={hostAvailable}
              signedIn={signedIn}
              canManage={canManageParties}
              canViewAccounts={canViewAccounts}
              canPrepareOpening={canPrepareOpening}
              canPostOpening={canPostOpening}
              staffKey={staffSessionKey}
              onReceivePayment={
                canReceivePayment
                  ? (buyer) => openPayments({ partyKind: "trader", party: buyer })
                  : undefined
              }
            />
          ) : activeView === "catalog" ? (
            <CatalogPanel
              hostAvailable={hostAvailable}
              signedIn={signedIn}
              canManage={canManageCatalog}
              staffKey={staffSessionKey}
            />
          ) : activeView === "settings" ? (
            renderSettingsStack()
          ) : (
            <BillingPanel
              key={staffSessionKey ?? "signed-out"}
              hostAvailable={hostAvailable}
              signedIn={signedIn}
              canCreate={canCreateBill}
              canEditDraft={canEditDraft}
              canFinalize={canFinalizeBill}
              staffKey={staffSessionKey}
            />
          )}
        </>
      )}
    </AppShell>
  );
}
