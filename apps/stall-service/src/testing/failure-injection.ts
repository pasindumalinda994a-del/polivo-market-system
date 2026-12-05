/**
 * TEST-ONLY failure injection for Phase 42.
 * Wired only through buildTestApp / CommandDeps — never production server composition.
 */

import { AsyncLocalStorage } from "node:async_hooks";

export const FAILURE_INJECTION_POINTS = [
  "before_transaction_start",
  "after_business_writes",
  "before_ledger",
  "before_audit",
  "before_outbox",
  "before_commit",
  "after_commit",
  "after_commit_before_response",
] as const;

export type FailureInjectionPoint = (typeof FAILURE_INJECTION_POINTS)[number];

export class InjectedFailureError extends Error {
  readonly point: FailureInjectionPoint;

  constructor(point: FailureInjectionPoint, message?: string) {
    super(message ?? `Injected failure at ${point}`);
    this.name = "InjectedFailureError";
    this.point = point;
  }
}

export type FailureInjector = {
  /** Throw once when the named point is reached (then clear that point). */
  arm(point: FailureInjectionPoint): void;
  /** Throw every time the point is reached until cleared. */
  armSticky(point: FailureInjectionPoint): void;
  clear(): void;
  maybeThrow(point: FailureInjectionPoint): void;
  /** True when any point is armed (tests can detect injection mode). */
  isArmed(): boolean;
};

export function createFailureInjector(): FailureInjector {
  const once = new Set<FailureInjectionPoint>();
  const sticky = new Set<FailureInjectionPoint>();

  return {
    arm(point) {
      once.add(point);
    },
    armSticky(point) {
      sticky.add(point);
    },
    clear() {
      once.clear();
      sticky.clear();
    },
    maybeThrow(point) {
      if (sticky.has(point) || once.has(point)) {
        once.delete(point);
        throw new InjectedFailureError(point);
      }
    },
    isArmed() {
      return once.size > 0 || sticky.size > 0;
    },
  };
}

const store = new AsyncLocalStorage<FailureInjector>();

export function runWithFailureInjector<T>(injector: FailureInjector | undefined, fn: () => T): T {
  if (injector === undefined) {
    return fn();
  }
  return store.run(injector, fn) as T;
}

export function maybeInjectFailure(point: FailureInjectionPoint): void {
  store.getStore()?.maybeThrow(point);
}

export function getActiveFailureInjector(): FailureInjector | undefined {
  return store.getStore();
}
