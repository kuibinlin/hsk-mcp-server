import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        // Pure logic: no database, no network. Runs in milliseconds.
        test: {
          name: "unit",
          include: ["test/unit/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        // Tools, queries and resources against a real SQLite copy of the
        // database, built once per run by the global setup.
        test: {
          name: "integration",
          include: ["test/integration/**/*.test.ts"],
          environment: "node",
          globalSetup: ["test/setup/buildTestDatabase.ts"],
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts", "scripts/lib/**/*.ts"],
      exclude: [
        // Needs the Cloudflare Workers runtime to load; covered by `wrangler dev`.
        "src/mcp.ts",
        // Types only.
        "src/types.ts",
        "src/tools/shared/context.ts",
      ],
      reporter: ["text-summary", "html"],
      // `pnpm test:coverage` fails below these. They sit a little under the
      // measured values (100 / 99 / 99 / 88), so a new file without tests
      // is noticed. Raise them as coverage grows; do not lower them.
      thresholds: {
        functions: 95,
        lines: 95,
        statements: 95,
        branches: 85,
      },
    },
  },
});
