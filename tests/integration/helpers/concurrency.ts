/**
 * Deterministic concurrency barriers — no sleep-based races (Phase 42 §12).
 */

export type Latch = {
  wait: Promise<void>;
  release: () => void;
};

export function createLatch(): Latch {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { wait, release };
}

/**
 * Run two sync/async work items that both block on `ready` before continuing.
 * Callers release `ready` after both have entered the critical section wait.
 */
export async function runConcurrentPair<T, U>(
  left: () => Promise<T> | T,
  right: () => Promise<U> | U,
): Promise<[Awaited<T>, Awaited<U>]> {
  return Promise.all([Promise.resolve().then(left), Promise.resolve().then(right)]) as Promise<
    [Awaited<T>, Awaited<U>]
  >;
}

/** Barrier that opens only after `count` arrivals. */
export function createBarrier(count: number): {
  arrive: () => Promise<void>;
} {
  let remaining = count;
  const waiters: Array<() => void> = [];
  return {
    arrive() {
      remaining -= 1;
      if (remaining <= 0) {
        for (const w of waiters) {
          w();
        }
        waiters.length = 0;
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        waiters.push(resolve);
      });
    },
  };
}
