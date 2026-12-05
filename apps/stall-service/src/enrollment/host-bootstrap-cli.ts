import { isAbsolute } from "node:path";

import { bootstrapHost } from "./host-bootstrap.js";

function readRequiredAbsoluteDbPath(): string {
  const raw = process.env.POLIVO_LOCAL_DB_PATH?.trim();
  if (raw === undefined || raw.length === 0) {
    throw new Error("POLIVO_LOCAL_DB_PATH is required and must be an absolute filesystem path.");
  }
  if (!isAbsolute(raw)) {
    throw new Error(`POLIVO_LOCAL_DB_PATH must be an absolute path. Received: "${raw}".`);
  }
  return raw;
}

function readEnrollmentSecret(argv: string[]): string | undefined {
  const fromEnv = process.env.POLIVO_ENROLLMENT_SECRET?.trim();
  if (fromEnv !== undefined && fromEnv.length > 0) {
    return fromEnv;
  }
  const secretArg = argv.find((arg) => arg.startsWith("--secret="));
  if (secretArg !== undefined) {
    const value = secretArg.slice("--secret=".length).trim();
    return value.length > 0 ? value : undefined;
  }
  return undefined;
}

async function main(): Promise<void> {
  const databasePath = readRequiredAbsoluteDbPath();
  const enrollmentBaseUrl =
    process.env.POLIVO_ENROLLMENT_BASE_URL?.trim() || "http://localhost:3000";
  const deploymentEnvironment = (process.env.POLIVO_DEPLOYMENT_ENVIRONMENT?.trim() ||
    "development") as "development" | "staging" | "production";

  if (!["development", "staging", "production"].includes(deploymentEnvironment)) {
    throw new Error("POLIVO_DEPLOYMENT_ENVIRONMENT must be development, staging, or production.");
  }

  const enrollmentSecret = readEnrollmentSecret(process.argv.slice(2));

  const result = await bootstrapHost({
    databasePath,
    enrollmentBaseUrl,
    deploymentEnvironment,
    enrollmentSecret,
  });

  console.log(JSON.stringify({ ok: true, ...result }, null, 2));
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(JSON.stringify({ ok: false, error: message }));
    process.exit(1);
  });
