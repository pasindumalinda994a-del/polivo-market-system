import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { initializeNewDatabase } from "../connection.js";
import { loadBundledMigrations } from "../migrations/registry.js";
import { applyPendingMigrations } from "../migrations/runner.js";
import {
  countExpenseOperations,
  listCommittedExpenses,
  listReturnRegisterReport,
} from "./phase43l-reports.js";

describe("phase 43L report reads", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const dir of dirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("includes migration 027 and reads only committed expense rows", () => {
    expect(loadBundledMigrations().some((migration) => migration.id === "027")).toBe(true);
    const dir = mkdtempSync(join(tmpdir(), "polivo-43l-"));
    dirs.push(dir);
    const local = initializeNewDatabase(join(dir, "local.sqlite"));
    applyPendingMigrations(local.db);

    const query = {
      stallId: "stall-1",
      fromBusinessDate: "2026-12-01",
      toBusinessDate: "2026-12-04",
      limit: 20,
      offset: 0,
    };
    expect(countExpenseOperations(local, "stall-1")).toBe(0);
    expect(listReturnRegisterReport(local, query).totalCount).toBe(0);
    expect(listCommittedExpenses(local, query).totalCount).toBe(0);

    local.db
      .prepare(
        `INSERT INTO expense_operations (
           id, stall_id, client_operation_id, working_date, description, amount_minor,
           payment_method, status, actor_staff_id, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, 'committed', ?, ?)`,
      )
      .run(
        "exp-1",
        "stall-1",
        "expense-op-1",
        "2026-12-04",
        "Market cleaning expense",
        50_000,
        "cash",
        "staff-1",
        "2026-12-04T10:00:00.000Z",
      );

    const listed = listCommittedExpenses(local, query);
    expect(listed.totalCount).toBe(1);
    expect(listed.items[0]?.amountMinor).toBe(50_000);
    expect(countExpenseOperations(local, "other-stall")).toBe(0);
    local.close();
  });
});
