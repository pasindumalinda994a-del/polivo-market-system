import { tryGetStallBinding, type LocalDatabase } from "@polivo/db-local";

import type { ConfigWorkerHandle } from "../config-sync/worker.js";
import type { SyncWorkerHandle } from "../sync/worker.js";
import { runAlertEvaluationPass } from "./evaluator.js";
import { sharedMonitoringMetrics } from "./metrics.js";

/** Development evaluation interval. Production interval remains PENDING configuration. */
export const MONITORING_EVALUATION_INTERVAL_MS = 30_000;
const SHUTDOWN_FLUSH_MS = 2_000;

export type MonitoringWorkerHandle = {
  start: () => void;
  stop: () => Promise<void>;
  evaluateNow: () => void;
};

export function createMonitoringWorker(options: {
  database: LocalDatabase;
  syncWorker: SyncWorkerHandle | null;
  configWorker: ConfigWorkerHandle | null;
  credentialRoot: string;
  recoveryRootEnv?: string;
  now: () => string;
  createId: () => string;
  intervalMs?: number;
}): MonitoringWorkerHandle {
  let timer: ReturnType<typeof setInterval> | null = null;
  let running = false;
  let evaluating = false;

  const evaluateNow = (): void => {
    if (evaluating) {
      sharedMonitoringMetrics.increment("monitoring.evaluation_skipped_overlap");
      return;
    }
    evaluating = true;
    try {
      const binding = tryGetStallBinding(options.database);
      if (!binding) {
        return;
      }
      const result = runAlertEvaluationPass({
        database: options.database,
        stallId: binding.stallId,
        syncWorker: options.syncWorker,
        configWorker: options.configWorker,
        credentialRoot: options.credentialRoot,
        recoveryRootEnv: options.recoveryRootEnv,
        now: options.now(),
        createId: options.createId,
      });
      sharedMonitoringMetrics.increment("monitoring.evaluation_runs");
      sharedMonitoringMetrics.setGauge(
        "monitoring.active_conditions",
        result.openedOrUpdated,
      );
    } catch {
      sharedMonitoringMetrics.recordErrorCategory("evaluation_failed");
      // Monitoring failures must not cascade into recursive alert storms.
    } finally {
      evaluating = false;
    }
  };

  return {
    start(): void {
      if (running) {
        return;
      }
      running = true;
      evaluateNow();
      timer = setInterval(
        () => evaluateNow(),
        options.intervalMs ?? MONITORING_EVALUATION_INTERVAL_MS,
      );
      if (typeof timer.unref === "function") {
        timer.unref();
      }
    },
    async stop(): Promise<void> {
      running = false;
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      await new Promise<void>((resolve) => {
        setTimeout(resolve, Math.min(SHUTDOWN_FLUSH_MS, 50));
      });
    },
    evaluateNow,
  };
}
