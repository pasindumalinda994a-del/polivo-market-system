import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { app } from "electron";

const DEFAULT_DB_PATH = "C:\\PolivoData\\stall.sqlite";
const DEFAULT_ENROLLMENT_BASE_URL = "http://localhost:3000";
const DEFAULT_DEPLOYMENT_ENVIRONMENT = "development" as const;

export type HostSetupStatus = {
  databasePath: string;
  databaseExists: boolean;
  lastActivation: {
    tenantId: string;
    stallId: string;
    deviceId: string;
    activationState: string;
    resumed: boolean;
    at: string;
  } | null;
  lastOwnerSetup: {
    staffId: string;
    staffCode: string;
    at: string;
  } | null;
  suggestedNextStep: "activate_host" | "create_owner" | "pair_terminal" | "sign_in";
};

type HostSetupStateFile = {
  databasePath: string;
  lastActivation?: HostSetupStatus["lastActivation"];
  lastOwnerSetup?: HostSetupStatus["lastOwnerSetup"];
};

function statePath(): string {
  const dir = join(app.getPath("userData"), "host-setup");
  mkdirSync(dir, { recursive: true });
  return join(dir, "state.json");
}

function loadState(): HostSetupStateFile {
  const path = statePath();
  if (!existsSync(path)) {
    return { databasePath: DEFAULT_DB_PATH };
  }
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as Partial<HostSetupStateFile>;
    if (typeof parsed.databasePath !== "string" || parsed.databasePath.trim().length === 0) {
      return { databasePath: DEFAULT_DB_PATH };
    }
    return {
      databasePath: parsed.databasePath.trim(),
      lastActivation: parsed.lastActivation ?? undefined,
      lastOwnerSetup: parsed.lastOwnerSetup ?? undefined,
    };
  } catch {
    return { databasePath: DEFAULT_DB_PATH };
  }
}

function saveState(state: HostSetupStateFile): void {
  writeFileSync(statePath(), JSON.stringify(state, null, 2), "utf8");
}

function findMonorepoRoot(): string {
  let current = app.getAppPath();
  for (let i = 0; i < 8; i += 1) {
    if (existsSync(join(current, "pnpm-workspace.yaml"))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }
  // electron-vite may run from apps/desktop; walk from cwd as fallback.
  current = process.cwd();
  for (let i = 0; i < 8; i += 1) {
    if (existsSync(join(current, "pnpm-workspace.yaml"))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }
  throw new Error(
    "Could not locate the Polivo monorepo root (pnpm-workspace.yaml). Run Desktop from the repository during development.",
  );
}

function runPnpmJson(args: string[], env: NodeJS.ProcessEnv): Promise<Record<string, unknown>> {
  const root = findMonorepoRoot();
  return new Promise((resolve, reject) => {
    const child = spawn("pnpm", args, {
      cwd: root,
      env: { ...process.env, ...env },
      shell: true,
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (error) => {
      reject(error);
    });
    child.on("close", (code) => {
      const text = stdout.trim() || stderr.trim();
      let payload: Record<string, unknown> | null = null;
      try {
        const jsonLine = text
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter((line) => line.startsWith("{"))
          .at(-1);
        if (jsonLine) {
          payload = JSON.parse(jsonLine) as Record<string, unknown>;
        }
      } catch {
        payload = null;
      }
      if (code !== 0) {
        const message =
          typeof payload?.error === "string"
            ? payload.error
            : stderr.trim() || stdout.trim() || `Command failed with exit code ${code}.`;
        reject(new Error(message));
        return;
      }
      if (!payload || payload.ok !== true) {
        reject(
          new Error(
            typeof payload?.error === "string"
              ? payload.error
              : "Host setup command did not return a success payload.",
          ),
        );
        return;
      }
      resolve(payload);
    });
  });
}

export function getDefaultHostDatabasePath(): string {
  return DEFAULT_DB_PATH;
}

export function getHostSetupStatus(): HostSetupStatus {
  const state = loadState();
  const databaseExists = existsSync(state.databasePath);
  let suggestedNextStep: HostSetupStatus["suggestedNextStep"] = "activate_host";
  if (state.lastActivation?.activationState === "activated") {
    suggestedNextStep = state.lastOwnerSetup ? "pair_terminal" : "create_owner";
  }
  if (state.lastOwnerSetup && state.lastActivation?.activationState === "activated") {
    suggestedNextStep = "pair_terminal";
  }
  return {
    databasePath: state.databasePath,
    databaseExists,
    lastActivation: state.lastActivation ?? null,
    lastOwnerSetup: state.lastOwnerSetup ?? null,
    suggestedNextStep,
  };
}

export function setHostDatabasePath(databasePath: string): HostSetupStatus {
  const trimmed = databasePath.trim();
  if (!trimmed || !/^[A-Za-z]:[\\/]/.test(trimmed) && !trimmed.startsWith("/")) {
    throw new Error("Database path must be an absolute filesystem path.");
  }
  const state = loadState();
  state.databasePath = trimmed;
  saveState(state);
  return getHostSetupStatus();
}

export async function activateHostFromDesktop(input: {
  enrollmentSecret: string;
  enrollmentBaseUrl?: string;
  deploymentEnvironment?: "development" | "staging" | "production";
}): Promise<HostSetupStatus> {
  const state = loadState();
  const secret = input.enrollmentSecret.trim();
  if (secret.length < 32) {
    throw new Error("Enrollment secret is missing or too short.");
  }
  mkdirSync(dirname(state.databasePath), { recursive: true });

  const payload = await runPnpmJson(
    ["--filter", "@polivo/stall-service", "host-bootstrap", `--secret=${secret}`],
    {
      POLIVO_LOCAL_DB_PATH: state.databasePath,
      POLIVO_ENROLLMENT_BASE_URL: input.enrollmentBaseUrl?.trim() || DEFAULT_ENROLLMENT_BASE_URL,
      POLIVO_DEPLOYMENT_ENVIRONMENT:
        input.deploymentEnvironment ?? DEFAULT_DEPLOYMENT_ENVIRONMENT,
      POLIVO_ENROLLMENT_SECRET: secret,
    },
  );

  state.lastActivation = {
    tenantId: String(payload.tenantId ?? ""),
    stallId: String(payload.stallId ?? ""),
    deviceId: String(payload.deviceId ?? ""),
    activationState: String(payload.activationState ?? "activated"),
    resumed: Boolean(payload.resumed),
    at: new Date().toISOString(),
  };
  saveState(state);
  return getHostSetupStatus();
}

export async function setupLocalOwnerFromDesktop(input: {
  staffCode: string;
  secret: string;
  setupGrantSecret: string;
  enrollmentBaseUrl?: string;
}): Promise<HostSetupStatus> {
  const state = loadState();
  if (!existsSync(state.databasePath)) {
    throw new Error("Activate the host database before creating the local owner.");
  }
  const staffCode = input.staffCode.trim();
  const setupGrantSecret = input.setupGrantSecret.trim();
  const secret = input.secret;
  if (staffCode.length < 2) {
    throw new Error("Staff code is too short.");
  }
  if (setupGrantSecret.length < 32) {
    throw new Error("Setup grant secret is missing or too short.");
  }
  if (secret.length < 4) {
    throw new Error("Local owner secret must be at least 4 characters.");
  }

  const payload = await runPnpmJson(
    ["--filter", "@polivo/stall-service", "staff-cli", "setup-owner", staffCode],
    {
      POLIVO_LOCAL_DB_PATH: state.databasePath,
      POLIVO_ENROLLMENT_BASE_URL: input.enrollmentBaseUrl?.trim() || DEFAULT_ENROLLMENT_BASE_URL,
      POLIVO_LOCAL_STAFF_SETUP_SECRET: setupGrantSecret,
      POLIVO_LOCAL_OWNER_SECRET: secret,
    },
  );

  state.lastOwnerSetup = {
    staffId: String(payload.staffId ?? ""),
    staffCode,
    at: new Date().toISOString(),
  };
  saveState(state);
  return getHostSetupStatus();
}
