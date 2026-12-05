import { rm } from "node:fs/promises";

import type { BackupPolicy } from "@polivo/contracts";
import {
  deleteBackupArtifactRecord,
  listEligiblePruneCandidates,
  type LocalDatabase,
} from "@polivo/db-local";

export type PruneResult = {
  eligibleCount: number;
  deletedCount: number;
  preservedLastUsable: boolean;
  message: string;
};

/**
 * Conservative retention: never delete the last usable backup; never prune
 * without an approved configured retention policy.
 */
export async function pruneEligibleBackups(input: {
  database: LocalDatabase;
  stallId: string;
  policy: BackupPolicy;
  dryRun: boolean;
  maxDeletes: number;
  now: string;
}): Promise<PruneResult> {
  if (!input.policy.configured || !input.policy.retention) {
    return {
      eligibleCount: 0,
      deletedCount: 0,
      preservedLastUsable: true,
      message: "Backup policy configuration required.",
    };
  }

  const retention = input.policy.retention;
  const candidates = listEligiblePruneCandidates(input.database, input.stallId);
  if (candidates.length === 0) {
    return {
      eligibleCount: 0,
      deletedCount: 0,
      preservedLastUsable: true,
      message: "No eligible backups to prune.",
    };
  }

  const keepLast = retention.keepLastCount ?? 1;
  const keepDays = retention.keepDays;
  const cutoffMs =
    keepDays == null ? null : Date.parse(input.now) - keepDays * 24 * 60 * 60 * 1000;

  // Sort newest first for keep-last; candidates are oldest-first from repo.
  const newestFirst = [...candidates].reverse();
  const protectedIds = new Set(newestFirst.slice(0, Math.max(keepLast, 1)).map((c) => c.backupId));

  const deletable = candidates.filter((c) => {
    if (protectedIds.has(c.backupId)) {
      return false;
    }
    if (cutoffMs == null) {
      return keepLast != null && !protectedIds.has(c.backupId);
    }
    const created = Date.parse(c.createdAt);
    return Number.isFinite(created) && created < cutoffMs;
  });

  // Always preserve at least one usable backup overall.
  const usableRemaining = candidates.length - Math.min(deletable.length, input.maxDeletes);
  if (usableRemaining < 1) {
    return {
      eligibleCount: deletable.length,
      deletedCount: 0,
      preservedLastUsable: true,
      message: "Retention protected the final usable backup.",
    };
  }

  const toDelete = deletable.slice(0, input.maxDeletes);
  if (input.dryRun) {
    return {
      eligibleCount: deletable.length,
      deletedCount: 0,
      preservedLastUsable: true,
      message: `Dry run: ${deletable.length} eligible; would delete ${toDelete.length}.`,
    };
  }

  let deleted = 0;
  for (const artifact of toDelete) {
    if (artifact.localPath) {
      await rm(artifact.localPath, { force: true });
    }
    deleteBackupArtifactRecord(input.database, artifact.backupId);
    deleted += 1;
  }

  return {
    eligibleCount: deletable.length,
    deletedCount: deleted,
    preservedLastUsable: true,
    message: `Pruned ${deleted} eligible backup(s).`,
  };
}
