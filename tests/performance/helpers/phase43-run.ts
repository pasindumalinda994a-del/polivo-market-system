import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { cpus, freemem, platform, release, totalmem, tmpdir } from "node:os";
import { join } from "node:path";

import { initializeNewDatabase, type LocalDatabase } from "@polivo/db-local";

import {
  cleanupTempDatabases,
  trackLocal,
} from "../../integration/helpers/temp-db.ts";
import { assertDisposableTestDatabasePath } from "./env-guards.ts";

export type Phase43RunMetadata = {
  runId: string;
  startedAt: string;
  commit: string | null;
  nodeVersion: string;
  platform: string;
  osRelease: string;
  cpuModel: string | null;
  cpuCount: number;
  totalMemoryBytes: number;
  freeMemoryBytes: number;
  buildMode: "test";
  schemaHint: string;
  datasetId: string;
  workloadId: string;
  hostClass: "env-local-dev" | "env-ci-smoke" | "env-windows-hw" | "env-staging-cloud";
};

export type Phase43RunContext = {
  runId: string;
  rootDir: string;
  artifactDir: string;
  metadata: Phase43RunMetadata;
  createDbPath: (name: string) => string;
  writeJsonArtifact: (name: string, value: unknown) => string;
};

function tryGitCommit(): string | null {
  try {
    return execSync("git rev-parse HEAD", { encoding: "utf8" }).trim();
  } catch {
    return null;
  }
}

export function createPhase43Run(options: {
  datasetId: string;
  workloadId: string;
  hostClass?: Phase43RunMetadata["hostClass"];
  prefix?: string;
}): Phase43RunContext {
  const runId = randomUUID();
  const prefix = options.prefix ?? "phase43-";
  const rootDir = mkdtempSync(join(tmpdir(), `${prefix}${runId.slice(0, 8)}-`));
  const artifactDir = join(rootDir, "artifacts");
  mkdirSync(artifactDir, { recursive: true });

  const metadata: Phase43RunMetadata = {
    runId,
    startedAt: new Date().toISOString(),
    commit: tryGitCommit(),
    nodeVersion: process.version,
    platform: `${platform()} ${release()}`,
    osRelease: release(),
    cpuModel: cpus()[0]?.model ?? null,
    cpuCount: cpus().length,
    totalMemoryBytes: totalmem(),
    freeMemoryBytes: freemem(),
    buildMode: "test",
    schemaHint: "db-local migrations through 022 (head at run time)",
    datasetId: options.datasetId,
    workloadId: options.workloadId,
    hostClass: options.hostClass ?? "env-local-dev",
  };

  writeFileSync(join(artifactDir, "run-metadata.json"), JSON.stringify(metadata, null, 2));

  return {
    runId,
    rootDir,
    artifactDir,
    metadata,
    createDbPath(name: string) {
      const path = join(rootDir, name);
      assertDisposableTestDatabasePath(path);
      return path;
    },
    writeJsonArtifact(name: string, value: unknown) {
      const path = join(artifactDir, name);
      writeFileSync(path, JSON.stringify(value, null, 2));
      return path;
    },
  };
}

export function initBoundDatabaseForRun(
  run: Phase43RunContext,
  name: string,
  stallId = "stall-1",
  tenantId = "tenant-1",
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

export { cleanupTempDatabases };
