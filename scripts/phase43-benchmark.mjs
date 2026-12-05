#!/usr/bin/env node
/**
 * Phase 43 benchmark runner.
 * Captures environment metadata and invokes the Vitest performance project.
 * Never targets production cloud by default.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus, freemem, platform, release, totalmem } from "node:os";
import { join } from "node:path";

const args = new Set(process.argv.slice(2));
const smoke = args.has("--smoke") || process.env.POLIVO_PHASE43_SMOKE === "1";
const full = args.has("--full") || (!smoke && !args.has("--smoke"));

if (process.env.POLIVO_ALLOW_PRODUCTION_LOAD === "1") {
  console.error("Refusing to run: POLIVO_ALLOW_PRODUCTION_LOAD=1 is set.");
  process.exit(2);
}

const artifactRoot = join(process.cwd(), "artifacts", "performance");
mkdirSync(artifactRoot, { recursive: true });

const meta = {
  startedAt: new Date().toISOString(),
  mode: smoke ? "smoke" : full ? "full" : "default",
  nodeVersion: process.version,
  platform: `${platform()} ${release()}`,
  cpuModel: cpus()[0]?.model ?? null,
  cpuCount: cpus().length,
  totalMemoryBytes: totalmem(),
  freeMemoryBytes: freemem(),
  cwd: process.cwd(),
  note: "Sanitized metadata only — no credentials or production DB paths.",
};

const metaPath = join(artifactRoot, `run-meta-${Date.now()}.json`);
writeFileSync(metaPath, JSON.stringify(meta, null, 2));
console.log(`Phase 43 metadata: ${metaPath}`);
console.log(`Mode: ${meta.mode} (POLIVO_PHASE43_SMOKE=${smoke ? "1" : "0"})`);

const env = {
  ...process.env,
  POLIVO_PHASE43_SMOKE: smoke ? "1" : "0",
};

const result = spawnSync(
  process.platform === "win32" ? "pnpm.cmd" : "pnpm",
  ["exec", "vitest", "run", "--project", "performance"],
  { stdio: "inherit", env, shell: process.platform === "win32" },
);

process.exit(result.status === null ? 1 : result.status);
