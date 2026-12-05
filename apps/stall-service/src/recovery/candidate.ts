import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import {
  applyPendingMigrations,
  getMigrationStatus,
  loadBundledMigrations,
  openExistingDatabase,
  readSnapshotBoundaries,
  type LocalDatabase,
} from "@polivo/db-local";

import { openBackupPackage } from "../backup/crypto.js";
import type { StoredRecoveryKey } from "../backup/recovery-key.js";
import { candidateStagingDir, type RecoveryJournalRecord } from "./journal.js";

export type CandidatePrepareResult = {
  candidateDir: string;
  candidateDbPath: string;
  preMigrationCandidatePath: string;
  schemaVersionBefore: string;
  schemaVersionAfter: string;
  boundaries: ReturnType<typeof readSnapshotBoundaries>;
  integrityOk: boolean;
  foreignKeysOk: boolean;
  stallMatch: boolean;
  validationMessages: string[];
};

function sha256File(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

/**
 * Extract and open a candidate database in an isolated staging directory.
 * Never writes into the production database directory.
 */
export async function prepareCandidateFromArtifact(input: {
  recoveryRoot: string;
  journal: RecoveryJournalRecord;
  artifactPath: string;
  recovery: StoredRecoveryKey;
  expectedTenantId: string;
  expectedStallId: string;
  liveDatabasePath: string;
}): Promise<CandidatePrepareResult> {
  const candidateDir = candidateStagingDir(input.recoveryRoot, input.journal.recoveryJobId);
  if (existsSync(candidateDir)) {
    rmSync(candidateDir, { recursive: true, force: true });
  }
  mkdirSync(candidateDir, { recursive: true });

  const artifactBytes = readFileSync(input.artifactPath);
  let opened;
  try {
    opened = openBackupPackage({
      artifactBytes,
      recovery: input.recovery,
      expectedTenantId: input.expectedTenantId,
      expectedStallId: input.expectedStallId,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/stall|tenant/i.test(message)) {
      throw new Error(`Wrong-stall or wrong-tenant backup rejected: ${message}`);
    }
    if (/auth|decrypt|tag|key/i.test(message)) {
      throw new Error(`Corrupt or unauthenticated artifact / wrong recovery key: ${message}`);
    }
    throw error;
  }

  if (opened.manifest.tenantId !== input.expectedTenantId || opened.manifest.stallId !== input.expectedStallId) {
    throw new Error("Wrong-stall backup rejected.");
  }

  const candidateDbPath = join(candidateDir, "candidate.sqlite");
  writeFileSync(candidateDbPath, opened.snapshotBytes);

  const preMigrationPath = join(candidateDir, "candidate.pre-migration.sqlite");
  copyFileSync(candidateDbPath, preMigrationPath);

  const messages: string[] = [];
  let database: LocalDatabase | undefined;
  try {
    database = openExistingDatabase(candidateDbPath);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Unsupported newer schema surfaces as checksum/unknown migration errors from verify.
    if (/checksum|unknown migration|newer|unsupported/i.test(message)) {
      throw new Error(`Unsupported or incompatible schema: ${message}`);
    }
    throw error;
  }

  try {
    const integrity = database.db.prepare("PRAGMA integrity_check;").get() as
      | { integrity_check: string }
      | undefined;
    const integrityOk = integrity?.integrity_check === "ok";
    if (!integrityOk) {
      messages.push(`Integrity check failed: ${integrity?.integrity_check ?? "unknown"}`);
    }

    const fk = database.db.prepare("PRAGMA foreign_key_check;").all() as unknown[];
    const foreignKeysOk = fk.length === 0;
    if (!foreignKeysOk) {
      messages.push(`Foreign key check failed (${fk.length} violations).`);
    }

    const boundaries = readSnapshotBoundaries(database);
    const stallMatch =
      boundaries.tenantId === input.expectedTenantId &&
      boundaries.stallId === input.expectedStallId;
    if (!stallMatch) {
      messages.push("Candidate stall identity does not match the destination stall.");
    }

    const schemaVersionBefore = boundaries.schemaVersion;
    const bundled = loadBundledMigrations();
    const status = getMigrationStatus(database.db, bundled);
    const newestSupported = bundled[bundled.length - 1]?.id;
    const candidateLatest = status.applied[status.applied.length - 1]?.id;
    if (
      candidateLatest !== undefined &&
      newestSupported !== undefined &&
      candidateLatest > newestSupported
    ) {
      throw new Error(
        `Unsupported newer schema ${candidateLatest}; running software supports through ${newestSupported}.`,
      );
    }

    if (status.pending.length > 0) {
      try {
        applyPendingMigrations(database.db, bundled);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        // Quarantine failed candidate; keep original artifact untouched.
        const quarantineDir = join(input.recoveryRoot, "quarantine", input.journal.recoveryJobId);
        mkdirSync(quarantineDir, { recursive: true });
        try {
          copyFileSync(preMigrationPath, join(quarantineDir, "candidate.pre-migration.sqlite"));
        } catch {
          // ignore
        }
        throw new Error(`Candidate migration failed: ${message}`);
      }
    }

    const afterBoundaries = readSnapshotBoundaries(database);
    const schemaVersionAfter = afterBoundaries.schemaVersion;

    // Re-check integrity after migration
    const integrityAfter = database.db.prepare("PRAGMA integrity_check;").get() as
      | { integrity_check: string }
      | undefined;
    if (integrityAfter?.integrity_check !== "ok") {
      messages.push("Post-migration integrity check failed.");
    }

    return {
      candidateDir,
      candidateDbPath,
      preMigrationCandidatePath: preMigrationPath,
      schemaVersionBefore,
      schemaVersionAfter,
      boundaries: afterBoundaries,
      integrityOk: integrityOk && integrityAfter?.integrity_check === "ok",
      foreignKeysOk,
      stallMatch,
      validationMessages: messages,
    };
  } finally {
    database?.close();
  }
}

/**
 * Crash-safe same-volume promotion: preserve live DB (+ WAL/SHM), install candidate,
 * never attach stale WAL files to the restored candidate.
 */
export function promoteCandidateDatabase(input: {
  liveDatabasePath: string;
  candidateDbPath: string;
  preservedDir: string;
  recoveryJobId: string;
}): { preservedLiveDbPath: string } {
  mkdirSync(input.preservedDir, { recursive: true });
  const stamp = input.recoveryJobId.replace(/[^a-zA-Z0-9._-]/g, "_");
  const preservedLiveDbPath = join(input.preservedDir, `${stamp}.sqlite`);

  const live = input.liveDatabasePath;
  const wal = `${live}-wal`;
  const shm = `${live}-shm`;

  if (!existsSync(live)) {
    throw new Error("Live database path does not exist for preservation.");
  }

  // Preserve live set first.
  copyFileSync(live, preservedLiveDbPath);
  if (existsSync(wal)) {
    copyFileSync(wal, `${preservedLiveDbPath}-wal`);
  }
  if (existsSync(shm)) {
    copyFileSync(shm, `${preservedLiveDbPath}-shm`);
  }

  // Remove live WAL/SHM so the promoted candidate cannot attach them.
  if (existsSync(wal)) {
    rmSync(wal, { force: true });
  }
  if (existsSync(shm)) {
    rmSync(shm, { force: true });
  }

  // Promote via temp + rename on same volume.
  const tempLive = `${live}.promoting`;
  copyFileSync(input.candidateDbPath, tempLive);
  // Ensure no WAL/SHM accompany the candidate install.
  if (existsSync(`${tempLive}-wal`)) {
    rmSync(`${tempLive}-wal`, { force: true });
  }
  if (existsSync(`${tempLive}-shm`)) {
    rmSync(`${tempLive}-shm`, { force: true });
  }
  renameSync(tempLive, live);

  return { preservedLiveDbPath };
}

export function planFingerprint(input: {
  recoveryJobId: string;
  backupId: string;
  backupChecksumSha256: string;
  assessment: unknown;
}): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        recoveryJobId: input.recoveryJobId,
        backupId: input.backupId,
        backupChecksumSha256: input.backupChecksumSha256,
        assessment: input.assessment,
      }),
    )
    .digest("hex");
}

export function artifactChecksumSha256(artifactPath: string): string {
  return sha256File(artifactPath);
}
