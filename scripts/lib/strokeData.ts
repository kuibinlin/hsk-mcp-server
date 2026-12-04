// Used by build-stroke-data.ts. Copies the stroke data of every character
// from the hanzi-writer-data package into the folder the Worker serves as
// static files, under the names the stroke-order view asks for.

import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { STROKE_DATA_PATH, strokeDataPath } from "../../src/strokeOrderContract.js";

/** The licence the stroke data is under. It is served next to the data. */
const LICENCE_FILE = "ARPHICPL.TXT";

/** Says which data set the folder holds. Written last, so it also marks a finished build. */
const SOURCE_FILE = "source.json";

export interface StrokeDataBuild {
  /** `current` when the folder already held this version and nothing was written. */
  status: "built" | "current";
  /** How many characters the data set has. */
  characters: number;
  /** The folder the files are in. */
  folder: string;
}

/**
 * The characters a package folder has data for. The package keeps one file
 * per character, named after it (你.json), among a few other files.
 */
export function charactersIn(fileNames: readonly string[]): string[] {
  return fileNames
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.slice(0, -".json".length))
    .filter((stem) => Array.from(stem).length === 1);
}

/**
 * Fill `<publicDir>/stroke-data/` from the package at `packageDir`. Does
 * nothing if the folder already holds that version of the package.
 */
export async function buildStrokeData(
  packageDir: string,
  publicDir: string,
): Promise<StrokeDataBuild> {
  const folder = join(publicDir, STROKE_DATA_PATH);
  const sourceFile = join(folder, SOURCE_FILE);

  const { name, version } = JSON.parse(await readFile(join(packageDir, "package.json"), "utf8"));
  const characters = charactersIn(await readdir(packageDir));
  const source = `${JSON.stringify({ package: name, version, characters: characters.length })}\n`;

  const existing = await readFile(sourceFile, "utf8").catch(() => null);
  if (existing === source) return { status: "current", characters: characters.length, folder };

  await rm(folder, { recursive: true, force: true });
  await mkdir(folder, { recursive: true });
  await Promise.all(
    characters.map((character) =>
      copyFile(join(packageDir, `${character}.json`), join(publicDir, strokeDataPath(character))),
    ),
  );
  await copyFile(join(packageDir, LICENCE_FILE), join(folder, LICENCE_FILE));
  await writeFile(sourceFile, source, "utf8");

  return { status: "built", characters: characters.length, folder };
}
