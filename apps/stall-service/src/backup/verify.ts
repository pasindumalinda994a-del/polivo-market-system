import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFileSync } from "node:fs";

import type { BackupVerificationLevel } from "@polivo/contracts";
import { openExistingDatabase } from "@polivo/db-local";

import { openBackupPackage } from "./crypto.js";
import type { StoredRecoveryKey } from "./recovery-key.js";

export type VerifyResult = {
  success: boolean;
  level: BackupVerificationLevel;
  message: string;
  durationMs: number;
  diagnostic: Record<string, unknown> | null;
};

/**
 * Isolated recoverability verification — does not restore over production,
 * start the application service, run sync workers, or contact production APIs.
 */
export async function verifyLocalBackupArtifact(input: {
  artifactPath: string;
  recovery: StoredRecoveryKey;
  tenantId: string;
  stallId: string;
  targetLevel: BackupVerificationLevel;
  nowMs: () => number;
}): Promise<VerifyResult> {
  const started = input.nowMs();
  const tempRoot = await mkdtemp(join(tmpdir(), "polivo-backup-verify-"));

  try {
    if (
      input.targetLevel === "cloud_object_verified" ||
      input.targetLevel === "downloaded_decrypted"
    ) {
      // Local path verification of an already-downloaded artifact.
    }

    const artifactBytes = readFileSync(input.artifactPath);
    const opened = openBackupPackage({
      artifactBytes,
      recovery: input.recovery,
      expectedTenantId: input.tenantId,
      expectedStallId: input.stallId,
    });

    if (
      input.targetLevel === "local_artifact_checked" ||
      input.targetLevel === "cloud_object_verified"
    ) {
      return {
        success: true,
        level: input.targetLevel,
        message:
          input.targetLevel === "local_artifact_checked"
            ? "Local backup created."
            : "Cloud object verified.",
        durationMs: input.nowMs() - started,
        diagnostic: {
          backupId: opened.externalHeader.backupId,
          ciphertextSha256: opened.externalHeader.ciphertextSha256,
        },
      };
    }

    // downloaded_decrypted and database_integrity_verified
    const snapshotPath = join(tempRoot, "stall.sqlite");
    await writeFile(snapshotPath, opened.snapshotBytes);

    if (input.targetLevel === "downloaded_decrypted") {
      return {
        success: true,
        level: "downloaded_decrypted",
        message: "Downloaded and decrypted successfully.",
        durationMs: input.nowMs() - started,
        diagnostic: { backupId: opened.manifest.backupId },
      };
    }

    const snapshot = openExistingDatabase(snapshotPath);
    try {
      const integrity = snapshot.db.prepare("PRAGMA integrity_check;").get() as
        | { integrity_check: string }
        | undefined;
      if (!integrity || integrity.integrity_check !== "ok") {
        return {
          success: false,
          level: "database_integrity_verified",
          message: "Recovery verification failed.",
          durationMs: input.nowMs() - started,
          diagnostic: { integrity: integrity?.integrity_check ?? "unknown" },
        };
      }
      return {
        success: true,
        level: "database_integrity_verified",
        message: "Database integrity verified.",
        durationMs: input.nowMs() - started,
        diagnostic: {
          backupId: opened.manifest.backupId,
          schemaVersion: opened.manifest.databaseSchemaVersion,
          outboxMaxSequence: opened.manifest.outboxMaxSequence,
        },
      };
    } finally {
      snapshot.close();
    }
  } catch (error) {
    return {
      success: false,
      level: input.targetLevel,
      message: "Recovery verification failed.",
      durationMs: input.nowMs() - started,
      diagnostic: {
        errorCode: "BACKUP_VERIFY_FAILED",
        error: error instanceof Error ? error.message : String(error),
      },
    };
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}
