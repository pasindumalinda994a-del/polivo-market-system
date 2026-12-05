const MAX_COUNTER_KEYS = 64;
const MAX_SAMPLE_BUFFER = 128;

export type MonitoringMetricsSnapshot = {
  counters: Record<string, number>;
  gauges: Record<string, number>;
  droppedItems: number;
};

/**
 * Bounded in-process metrics. Labels are fixed names only — never party/bill/request IDs.
 */
export class BoundedMonitoringMetrics {
  private readonly counters = new Map<string, number>();
  private readonly gauges = new Map<string, number>();
  private droppedItems = 0;
  private readonly recentErrors: string[] = [];

  increment(name: string, by = 1): void {
    if (!this.ensureKey(this.counters, name)) {
      this.droppedItems += 1;
      return;
    }
    this.counters.set(name, (this.counters.get(name) ?? 0) + by);
  }

  setGauge(name: string, value: number): void {
    if (!Number.isFinite(value) || value < 0) {
      return;
    }
    if (!this.ensureKey(this.gauges, name)) {
      this.droppedItems += 1;
      return;
    }
    this.gauges.set(name, value);
  }

  recordErrorCategory(category: string): void {
    this.increment(`error.${category}`);
    this.recentErrors.push(category);
    while (this.recentErrors.length > MAX_SAMPLE_BUFFER) {
      this.recentErrors.shift();
    }
  }

  snapshot(): MonitoringMetricsSnapshot {
    return {
      counters: Object.fromEntries(this.counters.entries()),
      gauges: Object.fromEntries(this.gauges.entries()),
      droppedItems: this.droppedItems,
    };
  }

  private ensureKey(map: Map<string, number>, name: string): boolean {
    if (map.has(name)) {
      return true;
    }
    if (map.size >= MAX_COUNTER_KEYS) {
      return false;
    }
    if (!/^[a-z][a-z0-9_.]{0,63}$/.test(name)) {
      return false;
    }
    map.set(name, 0);
    return true;
  }
}

export const sharedMonitoringMetrics = new BoundedMonitoringMetrics();
