import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { dirname } from "node:path";
import { backup } from "node:sqlite";
import { finished } from "node:stream/promises";

import type { LocalDatabase } from "../connection.js";
import { openExistingDatabase } from "../connection.js";
import { readSnapshotBoundaries } from "../repositories/backup.js";

export type SnapshotResult = {
  snapshotPath: string;
  startedAt: string;
  completedAt: string;
  pagesTransferred: number;
  sha256: string;
  byteLength: number;
  boundaries: ReturnType<typeof readSnapshotBoundaries>;
};

async function sha256File(path: string): Promise<{ sha256: string; byteLength: number }> {
  const hash = createHash("sha256");
  const stream = createReadStream(path);
  let byteLength = 0;
  stream.on("data", (chunk: string | Buffer) => {
    const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
    byteLength += buf.byteLength;
    hash.update(buf);
  });
  await finished(stream);
  return { sha256: hash.digest("hex"), byteLength };
}

/**
 * Create a consistent SQLite snapshot via node:sqlite `backup()`.
 * Does not copy live WAL/SHM with ordinary filesystem copy.
 */
export async function createConsistentSqliteSnapshot(input: {
  live: LocalDatabase;
  snapshotPath: string;
  now: () => string;
  rate?: number;
  onProgress?: (info: { totalPages: number; remainingPages: number }) => void;
}): Promise<SnapshotResult> {
  const startedAt = input.now();
  await mkdir(dirname(input.snapshotPath), { recursive: true });
  await rm(input.snapshotPath, { force: true });

  const pagesTransferred = await backup(input.live.db, input.snapshotPath, {
    rate: input.rate ?? 100,
    progress: input.onProgress,
  });

  const completedAt = input.now();
  const { sha256, byteLength } = await sha256File(input.snapshotPath);

  // Open snapshot separately for boundary inspection — never modify live DB here.
  const snapshot = openExistingDatabase(input.snapshotPath);
  try {
    const integrity = snapshot.db.prepare("PRAGMA integrity_check;").get() as
      | { integrity_check: string }
      | undefined;
    if (!integrity || integrity.integrity_check !== "ok") {
      throw new Error(
        `Snapshot integrity_check failed: ${integrity?.integrity_check ?? "unknown"}`,
      );
    }
    const fk = snapshot.db.prepare("PRAGMA foreign_key_check;").all() as unknown[];
    if (fk.length > 0) {
      throw new Error(`Snapshot foreign_key_check reported ${fk.length} issue(s).`);
    }
    const boundaries = readSnapshotBoundaries(snapshot);
    return {
      snapshotPath: input.snapshotPath,
      startedAt,
      completedAt,
      pagesTransferred,
      sha256,
      byteLength,
      boundaries,
    };
  } finally {
    snapshot.close();
  }
}
