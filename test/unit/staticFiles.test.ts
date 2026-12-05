// The stroke-order view depends on three files agreeing: the path in the
// contract, the folder Wrangler serves, and the headers for that folder.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { REPO_ROOT } from "../../scripts/lib/dataset.js";
import { FORM_COUNT, formatCount, HEADWORD_COUNT } from "../../src/datasetInfo.js";
import { STROKE_DATA_PATH, strokeDataPath } from "../../src/strokeOrderContract.js";
import { TOOL_COUNT } from "../../src/tools/index.js";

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

  // The landing page is plain HTML with no build step, so it repeats facts
  // that are defined elsewhere. These keep the copies from going stale.
  // Elements marked data-fact="name" hold them.
  describe("landing page", () => {
    const page = read("public/index.html");
    const fact = (name: string) =>
      page.match(new RegExp(`data-fact="${name}"[^>]*>([^<]+)<`))?.[1]?.trim();

    it("gives the endpoint the registry listing gives, everywhere it names it", () => {
      const endpoint: string = JSON.parse(read("server.json")).remotes[0].url;
      const origin = new URL(endpoint).origin;
      const home = `${origin}/`;

      expect(fact("endpoint")).toBe(endpoint);
      for (const [address] of page.matchAll(new RegExp(`${origin}[^\\s"<]*`, "g"))) {
        expect([endpoint, home]).toContain(address);
      }
    });

    it("quotes the current dataset size and tool count", () => {
      expect(fact("entries")).toBe(formatCount(FORM_COUNT));
      expect(fact("words")).toBe(formatCount(HEADWORD_COUNT));
      expect(fact("tools")).toBe(String(TOOL_COUNT));
    });

    it("counts every tool once in its groups of examples", () => {
      const groups = [...page.matchAll(/data-tools="(\d+)"/g)];
      const total = groups.reduce((sum, group) => sum + Number(group[1]), 0);

      expect(total).toBe(TOOL_COUNT);
    });

    it("links only to files that exist", () => {
      const files = [...page.matchAll(/(?:href|src)="(\/landing\/[^"]+)"/g)].map(
        ([, path]) => path,
      );
      const imports = [...read("public/landing/main.js").matchAll(/from "\.\/([^"]+)"/g)];

      expect(files.length).toBeGreaterThan(0);
      for (const file of files) expect(() => read(`public${file}`)).not.toThrow();
      for (const [, name] of imports) expect(() => read(`public/landing/${name}`)).not.toThrow();
    });

    it("asks for stroke data where the server keeps it", () => {
      const script = read("public/landing/strokes.js");

      // The script builds the same path as strokeDataPath(), without importing it.
      expect(strokeDataPath("你")).toBe(`${STROKE_DATA_PATH}/4f60.json`);
      expect(script).toContain(`const STROKE_DATA_PATH = "${STROKE_DATA_PATH}";`);
      expect(script).toContain("codePointAt(0).toString(16)");
    });
  });
});
