/**
 * Preflight guards for Phase 42 destructive test execution.
 * Rejects operator/production database paths and unapproved cloud markers.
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
 * Throws when the path looks like an operator or production database.
 */
export function assertDisposableTestDatabasePath(dbPath: string): void {
  const normalized = resolve(dbPath).toLowerCase();
  const tempMarkers = ["\\temp\\", "/temp/", "\\tmp\\", "/tmp/", "polivo-", "phase42-"];
  const looksTemporary = tempMarkers.some((m) => normalized.includes(m.toLowerCase()));
  if (!looksTemporary) {
    throw new Error(
      `Refusing Phase 42 test against non-temporary database path: ${dbPath}. Use createTempDbPath / createPhase42RunRoot.`,
    );
  }
  for (const fragment of FORBIDDEN_PATH_FRAGMENTS) {
    const frag = fragment.toLowerCase();
    if (normalized.includes(frag) || normalized.includes(frag.replaceAll("/", "\\"))) {
      throw new Error(`Refusing Phase 42 test against protected path fragment: ${fragment}`);
    }
  }
}

/**
 * Reject cloud integration when an explicit production project marker is set.
 */
export function assertDisposableCloudTestEnvironment(): void {
  if (process.env.POLIVO_ALLOW_PRODUCTION_CLOUD_TESTS === "1") {
    throw new Error(
      "POLIVO_ALLOW_PRODUCTION_CLOUD_TESTS must not be set for Phase 42 automated suites.",
    );
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (/prod/i.test(url) && process.env.POLIVO_CLOUD_TEST_FORCE_EMBEDDED !== "1") {
    throw new Error(
      "Refusing cloud tests against a URL that looks like production without POLIVO_CLOUD_TEST_FORCE_EMBEDDED=1.",
    );
  }
}
