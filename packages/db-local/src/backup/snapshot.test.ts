import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { initializeNewDatabase, type LocalDatabase } from "../connection.js";
import { createConsistentSqliteSnapshot } from "./snapshot.js";

const tracked: LocalDatabase[] = [];
const dirs: string[] = [];

afterEach(() => {
  for (const db of tracked.splice(0)) {
    try {
      db.close();
    } catch {
      // ignore
    }
  }
  for (const dir of dirs.splice(0)) {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
});

describe("createConsistentSqliteSnapshot", () => {
  it("creates an integrity-checked snapshot via sqlite.backup", async () => {
    const dir = mkdtempSync(join(tmpdir(), "polivo-backup-snap-"));
    dirs.push(dir);
    const live = initializeNewDatabase(join(dir, "live.sqlite"));
    tracked.push(live);

    live.db
      .prepare(
        `INSERT INTO audit_events (
           id, stall_id, tenant_id, actor_ref, device_ref, action,
           target_type, target_id, occurred_at, correlation_ref, reason, change_details_json
         ) VALUES (?, NULL, NULL, NULL, NULL, 'test.backup', NULL, NULL, ?, NULL, NULL, NULL)`,
      )
      .run("audit-1", "2026-11-24T12:00:00.000Z");

    const snapshotPath = join(dir, "snap.sqlite");
    const result = await createConsistentSqliteSnapshot({
      live,
      snapshotPath,
      now: () => "2026-11-24T12:00:00.000Z",
    });

    expect(result.pagesTransferred).toBeGreaterThan(0);
    expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(result.boundaries.schemaVersion).toMatch(/^020_/);

    const count = live.db
      .prepare(`SELECT COUNT(*) AS c FROM audit_events WHERE id = 'audit-1'`)
      .get() as { c: number };
    expect(count.c).toBe(1);
  });
});
