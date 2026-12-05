import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const oracleDir = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(oracleDir, "../..");

export default defineConfig({
  test: {
    name: "financial-oracle",
    environment: "node",
    root: repositoryRoot,
    include: ["tests/financial-oracle/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/dist/**"],
    passWithNoTests: false,
  },
});
