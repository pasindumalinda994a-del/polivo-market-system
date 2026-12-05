import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { initializeNewDatabase, type LocalDatabase } from "@polivo/db-local";

import { assertDisposableTestDatabasePath } from "./preflight.ts";
import { createTempDbPath, initBoundDatabase, trackLocal } from "./temp-db.ts";

export type Phase42RunContext = {
  runId: string;
  rootDir: string;
  createDbPath: (name: string) => string;
};

/** Unique run root for temp DBs and artifacts; cleanup via temp-db helpers. */
export function createPhase42Run(prefix = "phase42-"): Phase42RunContext {
  const runId = randomUUID();
  const rootDir = mkdtempSync(join(tmpdir(), `${prefix}${runId.slice(0, 8)}-`));
  return {
    runId,
    rootDir,
    createDbPath(name: string) {
      const path = join(rootDir, name);
      assertDisposableTestDatabasePath(path);
      return path;
    },
  };
}

export function initBoundDatabaseForRun(
  run: Phase42RunContext,
  name: string,
  stallId: string,
  tenantId: string,
): LocalDatabase {
  const path = run.createDbPath(name);
  assertDisposableTestDatabasePath(path);
  const local = trackLocal(initializeNewDatabase(path));
  local.db
    .prepare(
      `INSERT INTO stall_binding (id, stall_id, tenant_id, bound_at)
       VALUES (1, ?, ?, ?)`,
    )
    .run(stallId, tenantId, "2026-11-27T00:00:00.000Z");
  return local;
}

/** Convenience for single-stall tests still using the shared temp helper. */
export function initGuardedTempDatabase(prefix: string, name: string): LocalDatabase {
  const path = createTempDbPath(prefix, name);
  assertDisposableTestDatabasePath(path);
  return initBoundDatabase(path);
}
