// The stroke-order view depends on three files agreeing: the path in the
// contract, the folder Wrangler serves, and the headers for that folder.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { REPO_ROOT } from "../../scripts/lib/dataset.js";
import { STROKE_DATA_PATH } from "../../src/strokeOrderContract.js";

const read = (path: string) => readFileSync(join(REPO_ROOT, path), "utf8");

describe("static files", () => {
  it("are served from public/, where the stroke data is written", () => {
    expect(read("wrangler.toml")).toMatch(/\[assets\]\ndirectory = "public"/);
  });

  it("let the view read stroke data from another site", () => {
    const rule = read("public/_headers").split(`${STROKE_DATA_PATH}/*\n`)[1] ?? "";

    expect(rule).toContain("Access-Control-Allow-Origin: *");
    expect(rule).toMatch(/Cache-Control: public, max-age=\d+/);
  });

  it("keep the copied stroke data out of git", () => {
    expect(read(".gitignore")).toContain(`public${STROKE_DATA_PATH}/`);
  });
});
