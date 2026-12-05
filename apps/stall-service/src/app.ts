import {
  buildHealthResponse,
  hostAcceptTerminalRequestSchema,
  hostAcceptTerminalResponseSchema,
  type HealthResponse,
} from "@polivo/contracts";
import type { LocalDatabase } from "@polivo/db-local";
import Fastify from "fastify";

import {
  createServiceDependencies,
  REQUEST_BODY_LIMIT_BYTES,
  type BuildDependenciesOptions,
  type ServiceDependencies,
} from "./composition.js";
import type { SetupGrantRedeemer } from "./auth/setup-grant-redeem.js";
import { acceptTerminalPairing } from "./enrollment/accept-terminal.js";
import { buildAcceptTrustFields } from "./enrollment/host-trust.js";
import { registerConnectionRoutes } from "./http/connection-routes.js";
import { registerErrorHandler } from "./http/error-handler.js";
import { registerBuyerRoutes } from "./http/buyer-routes.js";
import { registerFarmerRoutes } from "./http/farmer-routes.js";
import { registerPackageTypeRoutes } from "./http/package-type-routes.js";
import { registerCatalogRuleRoutes } from "./http/catalog-rule-routes.js";
import { registerVegetableRoutes } from "./http/vegetable-routes.js";
import { registerCommissionPolicyRoutes } from "./http/commission-policy-routes.js";
import { registerAccountRoutes } from "./http/account-routes.js";
import { registerBillingStaffDashboardRoutes } from "./http/billing-staff-dashboard-routes.js";
import { registerSalesBillingRoutes } from "./http/sales-billing-routes.js";
import { registerFarmerBillingRoutes } from "./http/farmer-billing-routes.js";
import { registerBillCorrectionRoutes } from "./http/bill-correction-routes.js";
import { registerPaymentRoutes } from "./http/payment-routes.js";
import { registerReturnRoutes } from "./http/return-routes.js";
import { registerPrintRoutes } from "./http/print-routes.js";
import { registerReportRoutes } from "./http/report-routes.js";
import { registerExpenseRoutes } from "./http/expense-routes.js";
import { registerConfigRoutes } from "./http/config-routes.js";
import { registerSyncRoutes } from "./http/sync-routes.js";
import { registerBackupRoutes } from "./http/backup-routes.js";
import { registerRecoveryRoutes } from "./http/recovery-routes.js";
import { registerMonitoringRoutes } from "./http/monitoring-routes.js";
import type { ConfigWorkerHandle } from "./config-sync/worker.js";
import { assertLoopbackOnly } from "./http/loopback-guard.js";
import { registerLocalStaffRoutes } from "./http/local-staff-routes.js";
import type { TlsMaterial } from "./security/tls-material.js";
import type { SyncWorkerHandle } from "./sync/worker.js";
import type { BackupWorkerHandle } from "./backup/worker.js";
import type { MonitoringWorkerHandle } from "./monitoring/worker.js";

export type BuildAppOptions = BuildDependenciesOptions & {
  /**
   * Optional local database handle injected by the process entrypoint.
   * Application construction remains testable without opening a production database.
   */
  database?: LocalDatabase;
  /** Override full dependency set (used by test composition). */
  dependencies?: ServiceDependencies;
  /** Disable Fastify logger in tests when desired. */
  logger?: boolean;
  /** Injectable setup-grant redeemer (tests / alternate cloud). */
  setupGrantRedeemer?: SetupGrantRedeemer;
  enrollmentBaseUrl?: string;
  /**
   * When provided, Fastify listens with HTTPS using this material.
   * Tests that use inject() may omit this.
   */
  https?: TlsMaterial | false;
  /** Phase 32 outbox sync worker handle for status/retry routes. */
  syncWorker?: SyncWorkerHandle | null;
  /** Phase 33 configuration pull worker handle for status/refresh routes. */
  configWorker?: ConfigWorkerHandle | null;
  /** Phase 34 cloud reconciliation client (host-authenticated reads). */
  reconciliationCloudClient?:
    import("./sync/reconciliation/cloud-client.js").ReconciliationCloudClient | null;
  /** Phase 38 backup worker. */
  backupWorker?: BackupWorkerHandle | null;
  /** Phase 40 monitoring alert evaluator. */
  monitoringWorker?: MonitoringWorkerHandle | null;
  /** Absolute path to the live SQLite database (required for recovery cutover). */
  databasePath?: string;
  /** Phase 39 recovery assess cloud numbering/progress boundary. */
  fetchCloudBoundary?: () => Promise<
    import("./recovery/cloud-boundary.js").RecoveryCloudBoundary | null
  >;
};

export type StallApp = ReturnType<typeof buildApp>;

/**
 * Production application construction.
 * Registers health, Phase 14 terminal accept, Phase 15 local staff auth,
 * Phase 16 connection identity, and Phase 17 farmer management.
 */
export function buildApp(options: BuildAppOptions = {}) {
  const deps =
    options.dependencies ??
    createServiceDependencies({
      database: options.database,
      authorization: options.authorization,
      offlinePolicy: options.offlinePolicy,
      secureStorage: options.secureStorage,
      now: options.now,
      createId: options.createId,
      credentialRoot: options.credentialRoot,
      tlsMaterial: options.tlsMaterial,
      syncWorker: options.syncWorker,
      configWorker: options.configWorker,
    });

  const syncWorker = options.syncWorker ?? deps.syncWorker ?? null;
  const configWorker = options.configWorker ?? deps.configWorker ?? null;
  const backupWorker = options.backupWorker ?? deps.backupWorker ?? null;
  const monitoringWorker = options.monitoringWorker ?? deps.monitoringWorker ?? null;

  const httpsOption =
    options.https === false
      ? undefined
      : options.https
        ? { key: options.https.keyPem, cert: options.https.certPem }
        : undefined;

  const app = Fastify({
    logger: options.logger ?? true,
    bodyLimit: REQUEST_BODY_LIMIT_BYTES,
    ...(httpsOption ? { https: httpsOption } : {}),
  });

  registerErrorHandler(app);

  app.get("/health", async (): Promise<HealthResponse> => {
    return buildHealthResponse();
  });

  registerConnectionRoutes(app, deps);

  /**
   * Narrow loopback pairing accept for phase 14/16.
   * Captures transport trust pins for the terminal. Rejects non-loopback clients.
   */
  app.post("/enrollment/terminals/accept", async (request, reply) => {
    assertLoopbackOnly(request, reply);
    const database = deps.database;
    if (!database) {
      return reply.code(503).send({
        code: "SERVICE_UNAVAILABLE",
        message: "Local database is not available.",
      });
    }

    const parsed = hostAcceptTerminalRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        code: "VALIDATION_ERROR",
        message: "Invalid terminal pairing request.",
      });
    }

    try {
      const result = acceptTerminalPairing(database, parsed.data, deps.now());
      const trust = buildAcceptTrustFields({
        database,
        secureStorage: deps.secureStorage,
        tlsMaterial: deps.tlsMaterial,
        credentialRoot: deps.credentialRoot,
        nowIso: deps.now(),
      });
      const response = hostAcceptTerminalResponseSchema.parse({
        ...result,
        ...trust,
      });
      return response;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Terminal pairing failed.";
      return reply.code(409).send({
        code: "CONFLICT",
        message,
      });
    }
  });

  registerLocalStaffRoutes(app, deps, {
    setupGrantRedeemer: options.setupGrantRedeemer,
    enrollmentBaseUrl: options.enrollmentBaseUrl,
  });

  registerFarmerRoutes(app, deps);
  registerBuyerRoutes(app, deps);
  registerVegetableRoutes(app, deps);
  registerPackageTypeRoutes(app, deps);
  registerCatalogRuleRoutes(app, deps);
  registerCommissionPolicyRoutes(app, deps);
  registerAccountRoutes(app, deps);
  registerSalesBillingRoutes(app, deps);
  registerBillingStaffDashboardRoutes(app, deps);
  registerFarmerBillingRoutes(app, deps);
  registerBillCorrectionRoutes(app, deps);
  registerPaymentRoutes(app, deps);
  registerReturnRoutes(app, deps);
  registerPrintRoutes(app, deps);
  registerReportRoutes(app, deps);
  registerExpenseRoutes(app, deps);
  registerSyncRoutes(app, deps, syncWorker, {
    configWorker,
    cloudClient: options.reconciliationCloudClient ?? null,
  });
  registerConfigRoutes(app, deps, configWorker);
  registerBackupRoutes(app, deps, backupWorker);
  if (options.databasePath) {
    registerRecoveryRoutes(app, deps, {
      databasePath: options.databasePath,
      fetchCloudBoundary: options.fetchCloudBoundary,
    });
  }
  registerMonitoringRoutes(app, deps, { syncWorker, configWorker });

  return Object.assign(app, {
    getLocalDatabase: (): LocalDatabase | undefined => deps.database,
    getDependencies: (): ServiceDependencies => deps,
    getSyncWorker: (): SyncWorkerHandle | null => syncWorker,
    getConfigWorker: (): ConfigWorkerHandle | null => configWorker,
    getBackupWorker: (): BackupWorkerHandle | null => backupWorker,
    getMonitoringWorker: (): MonitoringWorkerHandle | null => monitoringWorker,
  });
}
