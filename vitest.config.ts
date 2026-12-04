import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vitest/config";

/**
 * Makes `import html from "./file.html"` give the file's text, as Wrangler
 * does when it bundles the Worker. The server imports its view this way.
 */
const htmlAsText: Plugin = {
  name: "html-as-text",
  enforce: "pre",
  load(id) {
    if (!id.endsWith(".html")) return null;
    return `export default ${JSON.stringify(readFileSync(id, "utf8"))};`;
  },
};

export default defineConfig({
  test: {
    // Builds the stroke-order view, which the server imports. Set here and
    // not on a project, so it runs once however many projects run.
    globalSetup: ["test/setup/buildView.ts"],
    projects: [
      {
        plugins: [htmlAsText],
        // Pure logic: no database, no network. Runs in milliseconds.
        test: {
          name: "unit",
          include: ["test/unit/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        plugins: [htmlAsText],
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
