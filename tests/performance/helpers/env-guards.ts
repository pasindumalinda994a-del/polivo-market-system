/**
 * Preflight guards for Phase 43 benchmarks.
 * Refuse production databases and production cloud targets by default.
 */

import { homedir } from "node:os";
import { resolve, sep } from "node:path";

const FORBIDDEN_PATH_FRAGMENTS = [
  `${homedir()}${sep}.polivo${sep}`,
  "production",
  "prod-data",
  "customer-data",
] as const;

/**
 * Assert a SQLite path is under an OS temp / run-owned directory.
 */
export function assertDisposableTestDatabasePath(dbPath: string): void {
  const normalized = resolve(dbPath).toLowerCase();
  const tempMarkers = [
    "\\temp\\",
    "/temp/",
    "\\tmp\\",
    "/tmp/",
    "polivo-",
    "phase42-",
    "phase43-",
  ];
  const looksTemporary = tempMarkers.some((m) => normalized.includes(m.toLowerCase()));
  if (!looksTemporary) {
    throw new Error(
      `Refusing Phase 43 bench against non-temporary database path: ${dbPath}. Use createPhase43Run.`,
    );
  }
  for (const fragment of FORBIDDEN_PATH_FRAGMENTS) {
    const frag = fragment.toLowerCase();
    if (normalized.includes(frag) || normalized.includes(frag.replaceAll("/", "\\"))) {
      throw new Error(`Refusing Phase 43 bench against protected path fragment: ${fragment}`);
    }
  }
}

/**
 * Reject load generators aimed at production cloud by default.
 */
export function assertNonProductionLoadTarget(url: string | undefined): void {
  if (process.env.POLIVO_ALLOW_PRODUCTION_LOAD === "1") {
    throw new Error(
      "POLIVO_ALLOW_PRODUCTION_LOAD must not be set for default Phase 43 automated benches.",
    );
  }
  const target = url ?? process.env.POLIVO_SYNC_INGEST_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!target) {
    return;
  }
  if (/prod/i.test(target) || /polivo\.(com|lk)/i.test(target)) {
    throw new Error(
      `Refusing Phase 43 load against production-looking URL: ${target}. Use isolated fixtures.`,
    );
  }
}

/** Soft resource ceilings for soak/overload (engineering defaults). */
export const PHASE43_RESOURCE_CEILINGS = {
  maxOutstandingRequests: 2_000,
  maxGeneratorRssBytes: 1_024 * 1_024 * 1_024,
  maxRunDurationMs: 10 * 60 * 1_000,
  defaultRequestTimeoutMs: 30_000,
} as const;
