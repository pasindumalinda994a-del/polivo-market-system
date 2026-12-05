import { describe, expect, it } from "vitest";

import { assertProductionSecurityConfig, loadConfig } from "./config.js";
import {
  createDefaultHostSecureStorage,
  SecureStorageError,
} from "./security/secure-storage.js";

describe("production security configuration", () => {
  const baseEnv = {
    POLIVO_LOCAL_DB_PATH: "C:\\PolivoData\\security-test\\stall.sqlite",
  };

  it("defaults deployment environment to development", () => {
    const config = loadConfig(baseEnv);
    expect(config.deploymentEnvironment).toBe("development");
    expect(config.syncAllowInsecureHttp).toBe(false);
    expect(config.backupAllowDevPolicyFixture).toBe(false);
  });

  it("allows development insecure flags", () => {
    const config = loadConfig({
      ...baseEnv,
      POLIVO_DEPLOYMENT_ENVIRONMENT: "development",
      POLIVO_SYNC_ALLOW_INSECURE_HTTP: "1",
      POLIVO_BACKUP_ALLOW_DEV_POLICY_FIXTURE: "true",
      POLIVO_SECURE_STORAGE: "simulated",
      POLIVO_SYNC_INGEST_URL: "http://127.0.0.1:3000/api/sync/ingest",
    });
    expect(config.syncAllowInsecureHttp).toBe(true);
    expect(config.backupAllowDevPolicyFixture).toBe(true);
  });

  it("rejects insecure HTTP in production", () => {
    expect(() =>
      loadConfig({
        ...baseEnv,
        POLIVO_DEPLOYMENT_ENVIRONMENT: "production",
        POLIVO_SYNC_ALLOW_INSECURE_HTTP: "1",
      }),
    ).toThrow(/POLIVO_SYNC_ALLOW_INSECURE_HTTP is forbidden/);
  });

  it("rejects backup policy fixture in staging", () => {
    expect(() =>
      loadConfig({
        ...baseEnv,
        POLIVO_DEPLOYMENT_ENVIRONMENT: "staging",
        POLIVO_BACKUP_ALLOW_DEV_POLICY_FIXTURE: "1",
      }),
    ).toThrow(/POLIVO_BACKUP_ALLOW_DEV_POLICY_FIXTURE is forbidden/);
  });

  it("rejects simulated secure storage in production", () => {
    expect(() =>
      loadConfig({
        ...baseEnv,
        POLIVO_DEPLOYMENT_ENVIRONMENT: "production",
        POLIVO_SECURE_STORAGE: "simulated",
      }),
    ).toThrow(/POLIVO_SECURE_STORAGE=simulated is forbidden/);
  });

  it("assertProductionSecurityConfig is a no-op in development", () => {
    expect(() =>
      assertProductionSecurityConfig({
        deploymentEnvironment: "development",
        syncAllowInsecureHttp: true,
        backupAllowDevPolicyFixture: true,
        secureStorageMode: "simulated",
      }),
    ).not.toThrow();
  });

  it("refuses simulated storage when requireWindowsDpapi is set", () => {
    const previous = process.env.POLIVO_SECURE_STORAGE;
    process.env.POLIVO_SECURE_STORAGE = "simulated";
    try {
      expect(() =>
        createDefaultHostSecureStorage("C:\\PolivoData\\security-test\\creds", {
          requireWindowsDpapi: true,
        }),
      ).toThrow(SecureStorageError);
    } finally {
      if (previous === undefined) {
        delete process.env.POLIVO_SECURE_STORAGE;
      } else {
        process.env.POLIVO_SECURE_STORAGE = previous;
      }
    }
  });
});
