import { existsSync } from "node:fs";

import {
  applyPendingMigrations,
  initializeNewDatabase,
  openExistingDatabase,
} from "@polivo/db-local";

import {
  activateHost,
  type ActivateHostOptions,
  type ActivateHostResult,
} from "./activate-host.js";

export type BootstrapHostOptions = {
  databasePath: string;
  enrollmentSecret?: string;
  enrollmentBaseUrl: string;
  deploymentEnvironment: "development" | "staging" | "production";
  secureStorageDirectory?: string;
  fetchImpl?: typeof fetch;
};

export type BootstrapHostResult = ActivateHostResult & {
  databasePath: string;
  initialized: boolean;
  migrated: boolean;
};

export async function bootstrapHost(
  options: BootstrapHostOptions,
): Promise<BootstrapHostResult> {
  const { databasePath } = options;
  let initialized = false;

  if (!existsSync(databasePath)) {
    const created = initializeNewDatabase(databasePath);
    created.close();
    initialized = true;
  }

  const local = openExistingDatabase(databasePath);
  let migrated = false;
  try {
    const newlyApplied = applyPendingMigrations(local.db);
    migrated = newlyApplied.length > 0;
  } finally {
    local.close();
  }

  const activateOptions: ActivateHostOptions = {
    databasePath,
    enrollmentBaseUrl: options.enrollmentBaseUrl,
    deploymentEnvironment: options.deploymentEnvironment,
    enrollmentSecret: options.enrollmentSecret,
    secureStorageDirectory: options.secureStorageDirectory,
    fetchImpl: options.fetchImpl,
  };

  const activation = await activateHost(activateOptions);

  return {
    ...activation,
    databasePath,
    initialized,
    migrated,
  };
}
