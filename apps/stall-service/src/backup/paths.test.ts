import { describe, expect, it } from "vitest";

import { backupArtifactFileName, resolveAuthorizedBackupPath } from "./paths.js";

describe("backup paths", () => {
  it("rejects traversal and live DB overwrite", () => {
    expect(() =>
      resolveAuthorizedBackupPath({
        rootPath: "C:\\PolivoData\\backups",
        relativeName: "..\\stall.sqlite",
        liveDatabasePath: "C:\\PolivoData\\stall.sqlite",
      }),
    ).toThrow(/Unsafe|separators/i);

    expect(() =>
      resolveAuthorizedBackupPath({
        rootPath: "C:\\PolivoData\\backups",
        relativeName: "stall.sqlite",
        liveDatabasePath: "C:\\PolivoData\\backups\\stall.sqlite",
      }),
    ).toThrow(/live database/i);
  });

  it("builds collision-resistant filenames without customer names", () => {
    expect(backupArtifactFileName("abc-123")).toBe("polivo-backup-abc-123.bak");
  });
});
