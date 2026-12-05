import { copyFile, mkdir, readFile, rename, rm, writeFile, access, constants } from "node:fs/promises";
import { dirname, join } from "node:path";

import {
  BACKUP_FORMAT_VERSION,
  type BackupInternalManifest,
} from "@polivo/contracts";
import {
  createConsistentSqliteSnapshot,
  type LocalDatabase,
} from "@polivo/db-local";

import { sealBackupPackage, type RecoveryKeyMaterial } from "./crypto.js";
import { backupArtifactFileName, resolveAuthorizedBackupPath } from "./paths.js";

export type PublishedLocalBackup = {
  backupId: string;
  localPath: string;
  ciphertextSha256: string;
  ciphertextByteLength: number;
  externalHeaderJson: string;
  manifest: BackupInternalManifest;
  snapshotStartedAt: string;
  snapshotCompletedAt: string;
};

export async function createAndPublishLocalBackup(input: {
  live: LocalDatabase;
  backupId: string;
  tenantId: string;
  stallId: string;
  destinationRoot: string;
  stagingRoot: string;
  recovery: RecoveryKeyMaterial;
  applicationVersion: string | null;
  now: () => string;
  onProgress?: (message: string) => void;
}): Promise<PublishedLocalBackup> {
  const folder = join(input.stagingRoot, input.backupId);
  await mkdir(folder, { recursive: true });

  try {
    const snapshotPath = join(folder, "stall.sqlite");
    input.onProgress?.("Creating consistent SQLite snapshot.");
    const snapshot = await createConsistentSqliteSnapshot({
      live: input.live,
      snapshotPath,
      now: input.now,
    });

    if (snapshot.boundaries.stallId && snapshot.boundaries.stallId !== input.stallId) {
      throw new Error("Snapshot stall identity mismatch.");
    }
    if (snapshot.boundaries.tenantId && snapshot.boundaries.tenantId !== input.tenantId) {
      throw new Error("Snapshot tenant identity mismatch.");
    }

    const snapshotBytes = await readFile(snapshot.snapshotPath);
    const manifest: BackupInternalManifest = {
      formatVersion: BACKUP_FORMAT_VERSION,
      backupId: input.backupId,
      tenantId: input.tenantId,
      stallId: input.stallId,
      sourceHostDeviceId: snapshot.boundaries.hostDeviceId,
      installationId: snapshot.boundaries.installationId,
      sourceStreamId: snapshot.boundaries.sourceStreamId,
      streamGeneration: snapshot.boundaries.streamGeneration,
      applicationVersion: input.applicationVersion,
      databaseSchemaVersion: snapshot.boundaries.schemaVersion,
      snapshotStartedAt: snapshot.startedAt,
      snapshotCompletedAt: snapshot.completedAt,
      outboxMaxSequence: snapshot.boundaries.outboxMaxSequence,
      syncCommittedCursor: snapshot.boundaries.syncCommittedCursor,
      configAccessRevision: snapshot.boundaries.configAccessRevision,
      includedFiles: [
        {
          path: "stall.sqlite",
          sha256: snapshot.sha256,
          byteLength: snapshot.byteLength,
          role: "sqlite_snapshot",
        },
      ],
      excludedNotes: [
        "temporary files",
        "caches",
        "crash dumps",
        "application binaries",
        "provider service-role credentials",
        "raw private keys",
        "reusable enrollment grants",
      ],
      recoveryKeyId: input.recovery.recoveryKeyId,
      recoveryKeyVersion: input.recovery.recoveryKeyVersion,
    };

    input.onProgress?.("Encrypting backup artifact.");
    const sealed = sealBackupPackage({
      manifest,
      snapshotBytes,
      recovery: input.recovery,
    });

    const artifactName = backupArtifactFileName(input.backupId);
    const stagingArtifact = join(folder, artifactName);
    await writeFile(stagingArtifact, sealed.artifactBytes);

    // Remove plaintext snapshot promptly.
    await rm(snapshotPath, { force: true });

    const finalPath = resolveAuthorizedBackupPath({
      rootPath: input.destinationRoot,
      relativeName: artifactName,
      liveDatabasePath: input.live.path,
    });
    await mkdir(dirname(finalPath), { recursive: true });

    const tempFinal = `${finalPath}.partial`;
    await rm(tempFinal, { force: true });
    await copyFile(stagingArtifact, tempFinal);
    await access(tempFinal, constants.R_OK);
    await rename(tempFinal, finalPath);

    return {
      backupId: input.backupId,
      localPath: finalPath,
      ciphertextSha256: sealed.ciphertextSha256,
      ciphertextByteLength: sealed.ciphertextByteLength,
      externalHeaderJson: JSON.stringify(sealed.externalHeader),
      manifest,
      snapshotStartedAt: snapshot.startedAt,
      snapshotCompletedAt: snapshot.completedAt,
    };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

export async function copyArtifactToOffHost(input: {
  localArtifactPath: string;
  offHostRoot: string;
  backupId: string;
  liveDatabasePath: string;
}): Promise<string> {
  const name = backupArtifactFileName(input.backupId);
  const dest = resolveAuthorizedBackupPath({
    rootPath: input.offHostRoot,
    relativeName: name,
    liveDatabasePath: input.liveDatabasePath,
  });
  await mkdir(dirname(dest), { recursive: true });
  const temp = `${dest}.partial`;
  await rm(temp, { force: true });
  await copyFile(input.localArtifactPath, temp);
  await access(temp, constants.R_OK);
  await rename(temp, dest);
  return dest;
}
