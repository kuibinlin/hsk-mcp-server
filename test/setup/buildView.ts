// Vitest global setup for every test project.
//
// The server imports the stroke-order view as built HTML
// (src/resources/strokeOrderView.ts), so the view is built once before the
// tests run. This is the same build `pnpm build:view` runs.

import { join } from "node:path";
import { build } from "vite";
import { REPO_ROOT } from "../../scripts/lib/dataset.js";

export default async function setup(): Promise<void> {
  await build({ configFile: join(REPO_ROOT, "view/vite.config.ts"), logLevel: "warn" });
}
