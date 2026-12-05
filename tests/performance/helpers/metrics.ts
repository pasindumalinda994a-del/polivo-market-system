export type LatencySample = {
  name: string;
  durationMs: number;
  ok: boolean;
  timedOut?: boolean;
  rejected?: boolean;
  at: number;
};

export type WorkCounters = {
  offered: number;
  started: number;
  completed: number;
  rejected: number;
  timedOut: number;
  outstanding: number;
  errors: number;
};

export type PercentileSummary = {
  count: number;
  p50: number | null;
  p95: number | null;
  p99: number | null;
  min: number | null;
  max: number | null;
  mean: number | null;
  errorRate: number;
  timeoutRate: number;
};

export type MetricsSnapshot = {
  counters: WorkCounters;
  byName: Record<string, PercentileSummary>;
  all: PercentileSummary;
  peakOutstanding: number;
  peakRssBytes: number;
  schedulerLagMsMax: number;
  wallDurationMs: number;
};

function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) {
    return null;
  }
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx] ?? null;
}

export function summarizeDurations(
  samples: LatencySample[],
  filterName?: string,
): PercentileSummary {
  const filtered = filterName === undefined ? samples : samples.filter((s) => s.name === filterName);
  const durations = filtered.map((s) => s.durationMs).sort((a, b) => a - b);
  const errors = filtered.filter((s) => !s.ok).length;
  const timeouts = filtered.filter((s) => s.timedOut === true).length;
  const sum = durations.reduce((acc, v) => acc + v, 0);
  return {
    count: filtered.length,
    p50: percentile(durations, 50),
    p95: percentile(durations, 95),
    p99: percentile(durations, 99),
    min: durations[0] ?? null,
    max: durations.length > 0 ? (durations[durations.length - 1] ?? null) : null,
    mean: durations.length > 0 ? sum / durations.length : null,
    errorRate: filtered.length === 0 ? 0 : errors / filtered.length,
    timeoutRate: filtered.length === 0 ? 0 : timeouts / filtered.length,
  };
}

export class MetricsRecorder {
  readonly samples: LatencySample[] = [];
  readonly counters: WorkCounters = {
    offered: 0,
    started: 0,
    completed: 0,
    rejected: 0,
    timedOut: 0,
    outstanding: 0,
    errors: 0,
  };
  peakOutstanding = 0;
  peakRssBytes = process.memoryUsage().rss;
  schedulerLagMsMax = 0;
  private readonly wallStartedAt = Date.now();

  offer(n = 1): void {
    this.counters.offered += n;
  }

  start(): void {
    this.counters.started += 1;
    this.counters.outstanding += 1;
    if (this.counters.outstanding > this.peakOutstanding) {
      this.peakOutstanding = this.counters.outstanding;
    }
    this.sampleResources();
  }

  finish(sample: Omit<LatencySample, "at">): void {
    this.counters.outstanding = Math.max(0, this.counters.outstanding - 1);
    if (sample.timedOut) {
      this.counters.timedOut += 1;
      this.counters.errors += 1;
    } else if (sample.rejected) {
      this.counters.rejected += 1;
      this.counters.errors += 1;
    } else if (!sample.ok) {
      this.counters.errors += 1;
    } else {
      this.counters.completed += 1;
    }
    this.samples.push({ ...sample, at: Date.now() });
    this.sampleResources();
  }

  noteSchedulerLag(lagMs: number): void {
    if (lagMs > this.schedulerLagMsMax) {
      this.schedulerLagMsMax = lagMs;
    }
  }

  sampleResources(): void {
    const rss = process.memoryUsage().rss;
    if (rss > this.peakRssBytes) {
      this.peakRssBytes = rss;
    }
  }

  async time<T>(
    name: string,
    fn: () => Promise<T>,
    options?: { timeoutMs?: number; classify?: (result: T) => { ok: boolean; rejected?: boolean } },
  ): Promise<T> {
    this.offer();
    this.start();
    const started = performance.now();
    const timeoutMs = options?.timeoutMs;
    try {
      const result =
        timeoutMs === undefined
          ? await fn()
          : await Promise.race([
              fn(),
              new Promise<never>((_, reject) => {
                setTimeout(() => reject(Object.assign(new Error("timeout"), { timedOut: true })), timeoutMs);
              }),
            ]);
      const durationMs = performance.now() - started;
      const classified = options?.classify?.(result) ?? { ok: true };
      this.finish({
        name,
        durationMs,
        ok: classified.ok,
        rejected: classified.rejected,
      });
      return result;
    } catch (error) {
      const durationMs = performance.now() - started;
      const timedOut = Boolean((error as { timedOut?: boolean })?.timedOut);
      this.finish({
        name,
        durationMs,
        ok: false,
        timedOut,
        rejected: !timedOut,
      });
      throw error;
    }
  }

  snapshot(): MetricsSnapshot {
    const names = [...new Set(this.samples.map((s) => s.name))];
    const byName: Record<string, PercentileSummary> = {};
    for (const name of names) {
      byName[name] = summarizeDurations(this.samples, name);
    }
    return {
      counters: { ...this.counters },
      byName,
      all: summarizeDurations(this.samples),
      peakOutstanding: this.peakOutstanding,
      peakRssBytes: this.peakRssBytes,
      schedulerLagMsMax: this.schedulerLagMsMax,
      wallDurationMs: Date.now() - this.wallStartedAt,
    };
  }
}
