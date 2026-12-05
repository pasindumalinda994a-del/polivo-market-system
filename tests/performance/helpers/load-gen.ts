import { PHASE43_RESOURCE_CEILINGS } from "./env-guards.ts";
import { MetricsRecorder } from "./metrics.ts";

export type ArrivalWorkloadOptions<T> = {
  /** Target arrivals per second (offered work). */
  arrivalsPerSecond: number;
  /** Total offered operations. */
  totalOffers: number;
  /** Max in-flight work before rejecting new starts (bounded queue). */
  maxOutstanding?: number;
  /** Soft wall-clock ceiling. */
  maxDurationMs?: number;
  metrics: MetricsRecorder;
  /** Execute one unit of work; must use fresh identities for distinct ops. */
  runOne: (index: number) => Promise<T>;
  onProgress?: (completed: number, offered: number) => void;
  shouldCancel?: () => boolean;
};

export type ArrivalWorkloadResult = {
  stoppedReason: "completed" | "cancelled" | "duration" | "resource_ceiling";
  metrics: MetricsRecorder;
};

/**
 * Arrival-driven workload: slower responses do not reduce offered traffic.
 * Excess outstanding work is recorded as rejected rather than silently dropping offer rate.
 */
export async function runArrivalWorkload<T>(
  options: ArrivalWorkloadOptions<T>,
): Promise<ArrivalWorkloadResult> {
  const intervalMs = 1000 / Math.max(0.001, options.arrivalsPerSecond);
  const maxOutstanding =
    options.maxOutstanding ?? PHASE43_RESOURCE_CEILINGS.maxOutstandingRequests;
  const maxDurationMs = options.maxDurationMs ?? PHASE43_RESOURCE_CEILINGS.maxRunDurationMs;
  const startedAt = Date.now();
  let offered = 0;
  let stoppedReason: ArrivalWorkloadResult["stoppedReason"] = "completed";
  const inflight: Promise<void>[] = [];

  const scheduleNext = (): Promise<void> =>
    new Promise((resolve) => {
      const tickStarted = Date.now();
      const expected = startedAt + offered * intervalMs;
      const delay = Math.max(0, expected - tickStarted);
      setTimeout(() => {
        options.metrics.noteSchedulerLag(Math.max(0, Date.now() - expected));
        resolve();
      }, delay);
    });

  while (offered < options.totalOffers) {
    if (options.shouldCancel?.()) {
      stoppedReason = "cancelled";
      break;
    }
    if (Date.now() - startedAt > maxDurationMs) {
      stoppedReason = "duration";
      break;
    }
    if (process.memoryUsage().rss > PHASE43_RESOURCE_CEILINGS.maxGeneratorRssBytes) {
      stoppedReason = "resource_ceiling";
      break;
    }

    await scheduleNext();
    const index = offered;
    offered += 1;
    options.metrics.offer();

    if (options.metrics.counters.outstanding >= maxOutstanding) {
      options.metrics.start();
      options.metrics.finish({
        name: "queue_reject",
        durationMs: 0,
        ok: false,
        rejected: true,
      });
      options.onProgress?.(options.metrics.counters.completed, offered);
      continue;
    }

    options.metrics.start();
    const opStarted = performance.now();
    const task = options
      .runOne(index)
      .then(() => {
        options.metrics.finish({
          name: "op",
          durationMs: performance.now() - opStarted,
          ok: true,
        });
      })
      .catch((error: unknown) => {
        const timedOut = Boolean((error as { timedOut?: boolean })?.timedOut);
        options.metrics.finish({
          name: "op",
          durationMs: performance.now() - opStarted,
          ok: false,
          timedOut,
          rejected: !timedOut,
        });
      })
      .finally(() => {
        options.onProgress?.(options.metrics.counters.completed, offered);
      });
    inflight.push(task);
  }

  await Promise.all(inflight);
  return { stoppedReason, metrics: options.metrics };
}

/** Concurrent barrier helpers for multi-terminal contention. */
export async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await fn(items[index] as T, index);
    }
  });
  await Promise.all(workers);
  return results;
}
