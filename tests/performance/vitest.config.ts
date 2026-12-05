import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const performanceDir = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(performanceDir, "../..");

export default defineConfig({
  resolve: {
    alias: {
      "@polivo/contracts": resolve(repositoryRoot, "packages/contracts/src/index.ts"),
      "@polivo/db-local": resolve(repositoryRoot, "packages/db-local/src/index.ts"),
      "@polivo/domain": resolve(repositoryRoot, "packages/domain/src/index.ts"),
    },
  },
  test: {
    name: "performance",
    environment: "node",
    include: ["tests/performance/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/dist/**"],
    passWithNoTests: false,
    root: repositoryRoot,
    testTimeout: 180_000,
    hookTimeout: 180_000,
  },
});
