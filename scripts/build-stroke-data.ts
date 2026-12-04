// Fills public/stroke-data/ with the stroke data the stroke-order view draws.
//
// Run with `pnpm build:stroke-data`. `pnpm build` runs it too, and Wrangler
// runs that before `pnpm dev` and `pnpm run deploy`. The output is git-ignored:
// it is a copy of the hanzi-writer-data package, about 9,500 small files,
// which the Worker serves as static assets (see [assets] in wrangler.toml).
//
// A second run is quick: nothing is copied while the folder holds the
// installed version of the package.
//
// How the files are chosen and named is in lib/strokeData.ts.

import { resolve } from "node:path";
import { REPO_ROOT } from "./lib/dataset.js";
import { buildStrokeData } from "./lib/strokeData.js";

const PACKAGE_DIR = resolve(REPO_ROOT, "node_modules/hanzi-writer-data");
const PUBLIC_DIR = resolve(REPO_ROOT, "public");

const { status, characters, folder } = await buildStrokeData(PACKAGE_DIR, PUBLIC_DIR);

console.log(
  status === "built"
    ? `Wrote stroke data for ${characters.toLocaleString()} characters to ${folder}`
    : `Stroke data is current (${characters.toLocaleString()} characters in ${folder})`,
);
