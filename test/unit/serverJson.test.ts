// server.json is this server's listing in the MCP Registry. It repeats facts
// that live elsewhere in the repository; these tests fail when they drift.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { REPO_ROOT } from "../../scripts/lib/dataset.js";
import { MCP_PATH, SERVER_VERSION } from "../../src/serverInfo.js";

const read = (path: string) => readFileSync(join(REPO_ROOT, path), "utf8");

const listing = JSON.parse(read("server.json"));
const packageJson = JSON.parse(read("package.json"));

describe("server.json", () => {
  it("has a name the registry accepts, under the GitHub account that owns the repository", () => {
    const [, owner, repository] = packageJson.homepage.match(/github\.com\/([^/]+)\/([^/]+)$/);

    expect(listing.name).toMatch(/^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/);
    expect(listing.name).toBe(`io.github.${owner}/${repository}`);
    expect(listing.repository).toEqual({ url: packageJson.homepage, source: "github" });
  });

  it("keeps the description within the registry's 100 characters", () => {
    expect(listing.description.length).toBeGreaterThan(0);
    expect(listing.description.length).toBeLessThanOrEqual(100);
    expect(listing.title.length).toBeLessThanOrEqual(100);
  });

  it("carries the server's version", () => {
    expect(listing.version).toBe(SERVER_VERSION);
  });

  it("points to the MCP endpoint on the production domain", () => {
    const [, domain] =
      read("wrangler.toml").match(/pattern = "([^"]+)"\ncustom_domain = true/) ?? [];

    expect(domain).toBeTruthy();
    expect(listing.remotes).toEqual([
      { type: "streamable-http", url: `https://${domain}${MCP_PATH}` },
    ]);
  });
});
