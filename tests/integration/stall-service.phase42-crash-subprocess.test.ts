/**
 * Phase 42: selected crash recovery via subprocess termination (not in-process catch).
 * Child begins a write transaction then exits without COMMIT; parent verifies rollback.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";

import { describe, expect, it } from "vitest";

import { assertDisposableTestDatabasePath } from "./helpers/preflight.ts";

describe("Phase 42 crash subprocess", () => {
  it("killing before commit leaves no partial write", () => {
    const root = mkdtempSync(join(tmpdir(), "phase42-crash-db-"));
    const dbPath = join(root, "crash.sqlite").replaceAll("\\", "/");
    assertDisposableTestDatabasePath(dbPath);

    const workerDir = mkdtempSync(join(tmpdir(), "phase42-crash-worker-"));
    const workerPath = join(workerDir, "crash-worker.mjs");
    writeFileSync(
      workerPath,
      `
import { DatabaseSync } from "node:sqlite";
const dbPath = ${JSON.stringify(dbPath)};
const db = new DatabaseSync(dbPath);
db.exec("CREATE TABLE crash_probe (id TEXT PRIMARY KEY NOT NULL);");
db.exec("BEGIN IMMEDIATE;");
db.prepare("INSERT INTO crash_probe (id) VALUES ('should-rollback')").run();
process.exit(99);
`,
    );

    const result = spawnSync(process.execPath, [workerPath], {
      encoding: "utf8",
      env: { ...process.env },
      cwd: workerDir,
    });
    if (result.status !== 99) {
      throw new Error(
        `crash worker exited ${String(result.status)} stderr=${result.stderr ?? ""} stdout=${result.stdout ?? ""} url=${pathToFileURL(workerPath).href}`,
      );
    }

    const db = new DatabaseSync(dbPath);
    try {
      const count = db.prepare(`SELECT COUNT(*) AS c FROM crash_probe`).get() as { c: number };
      expect(count.c).toBe(0);
    } finally {
      db.close();
    }
  });
});
