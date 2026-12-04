// Adds the licence notices of the libraries built into a view to its HTML.
//
// The build puts code from npm packages (Hanzi Writer, the MCP Apps SDK and
// what they use) inside the view's one file and strips their comments. Their
// licences ask that the copyright notice stays with every copy, so this
// plugin writes the notices into the page as an HTML comment.
//
// The list is taken from what the build really included, so it stays right
// when a dependency is added, removed or upgraded.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Plugin } from "vite";

interface BundledPackage {
  name: string;
  version: string;
  /** The licence's short name, such as `MIT`, from the package's own description. */
  licence: string;
  /** The licence file's text, when the package ships one. */
  text: string | null;
}

const LICENCE_FILE = /^licen[cs]e(\.|$)/i;

/** The npm package a bundled file belongs to, or null for this project's own files. */
function packageOf(file: string): BundledPackage | null {
  if (!file.includes("node_modules")) return null;

  // A package's root is the nearest folder above the file whose package.json
  // has a name. Some packages keep nameless ones in subfolders.
  for (let folder = dirname(file); folder !== dirname(folder); folder = dirname(folder)) {
    const manifestPath = join(folder, "package.json");
    if (!existsSync(manifestPath)) continue;

    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    if (!manifest.name) continue;

    const licenceFile = readdirSync(folder).find((name) => LICENCE_FILE.test(name));
    return {
      name: manifest.name,
      version: manifest.version,
      licence: manifest.license ?? "licence not stated",
      text: licenceFile ? readFileSync(join(folder, licenceFile), "utf8").trim() : null,
    };
  }
  return null;
}

/** The notices as one HTML comment. */
function renderNotices(packages: readonly BundledPackage[]): string {
  const sections = packages.map(({ name, version, licence, text }) =>
    [`${name} ${version} (${licence})`, text].filter(Boolean).join("\n\n"),
  );
  const body = ["This page includes the open-source software listed below.", ...sections].join(
    `\n\n${"-".repeat(60)}\n\n`,
  );

  // Nothing in a notice may end the comment early.
  return `<!--\n${body.replaceAll("-->", "-- >")}\n-->`;
}

export function thirdPartyNotices(): Plugin {
  return {
    name: "third-party-notices",
    // After Vite has written the page, and before the scripts are inlined
    // into it, while the build still knows which files each script holds.
    enforce: "post",
    generateBundle(_options, bundle) {
      const outputs = Object.values(bundle);

      const packages = new Map<string, BundledPackage>();
      for (const output of outputs) {
        if (output.type !== "chunk") continue;
        for (const file of output.moduleIds) {
          const found = packageOf(file);
          if (found) packages.set(found.name, found);
        }
      }
      if (packages.size === 0) return;

      const notices = renderNotices(
        [...packages.values()].sort((a, b) => a.name.localeCompare(b.name)),
      );
      for (const output of outputs) {
        if (output.type !== "asset" || !output.fileName.endsWith(".html")) continue;
        output.source = String(output.source).replace("</body>", `${notices}\n  </body>`);
      }
    },
  };
}
