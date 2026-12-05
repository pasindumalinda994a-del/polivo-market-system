import { isAbsolute, normalize, resolve, sep } from "node:path";

/**
 * Resolve a backup destination path under an authorized root.
 * Rejects traversal, relative escapes, and writing into the live DB directory.
 */
export function resolveAuthorizedBackupPath(input: {
  rootPath: string;
  relativeName: string;
  liveDatabasePath: string;
}): string {
  if (!isAbsolute(input.rootPath)) {
    throw new Error("Backup destination root must be an absolute path.");
  }
  if (input.relativeName.includes("\0") || input.relativeName.includes("..")) {
    throw new Error("Unsafe backup filename.");
  }
  if (input.relativeName.includes("/") || input.relativeName.includes("\\")) {
    throw new Error("Backup filename must not include path separators.");
  }

  const root = resolve(normalize(input.rootPath));
  const candidate = resolve(root, input.relativeName);
  const rootWithSep = root.endsWith(sep) ? root : `${root}${sep}`;
  if (candidate !== root && !candidate.startsWith(rootWithSep)) {
    throw new Error("Backup path escapes authorized destination root.");
  }

  const liveDir = resolve(normalize(input.liveDatabasePath));
  const liveParent = resolve(liveDir, "..");
  if (candidate === liveDir || candidate.startsWith(`${liveParent}${sep}`)) {
    // Allow sibling directories under PolivoData, but never overwrite the live DB file itself
    // or write into a path equal to the live database file.
    if (candidate === liveDir) {
      throw new Error("Refusing to write a backup over the live database path.");
    }
  }
  if (candidate === liveDir) {
    throw new Error("Refusing to write a backup over the live database path.");
  }

  return candidate;
}

export function backupArtifactFileName(backupId: string): string {
  const safe = backupId.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `polivo-backup-${safe}.bak`;
}
