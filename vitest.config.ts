import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      "packages/contracts/vitest.config.ts",
      "packages/domain/vitest.config.ts",
      "packages/db-local/vitest.config.ts",
      "packages/db-cloud/vitest.config.ts",
      "apps/web/vitest.config.mts",
      "apps/desktop/vitest.config.ts",
      "apps/stall-service/vitest.config.ts",
      "tests/integration/vitest.config.ts",
      "tests/financial-oracle/vitest.config.ts",
      "tests/performance/vitest.config.ts",
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov", "text-summary"],
      reportsDirectory: "coverage",
      include: [
        "packages/contracts/src/**/*.ts",
        "packages/domain/src/**/*.ts",
        "packages/db-local/src/**/*.ts",
        "packages/db-cloud/src/**/*.ts",
        "apps/stall-service/src/app.ts",
        "apps/stall-service/src/config.ts",
      ],
      exclude: [
        "**/*.test.ts",
        "**/dist/**",
        "**/node_modules/**",
        "**/*.config.*",
        "packages/contracts/src/index.ts",
        "packages/domain/src/index.ts",
        "packages/db-local/src/index.ts",
        "packages/db-local/src/cli.ts",
        "packages/db-cloud/src/index.ts",
        "packages/db-cloud/src/types.ts",
        "packages/db-cloud/src/test/**",
        "apps/stall-service/src/server.ts",
      ],
      // Report files even when a project records paths relative to a package root.
      allowExternal: true,
    },
  },
});
