import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildStrokeData, charactersIn } from "../../../scripts/lib/strokeData.js";

describe("charactersIn", () => {
  it("keeps the files named after one character", () => {
    const names = ["你.json", "好.json", "package.json", "README.md", "index.js", "ARPHICPL.TXT"];

    expect(charactersIn(names)).toEqual(["你", "好"]);
  });

  it("counts a character outside the basic plane as one", () => {
    expect(charactersIn(["𠀀.json"])).toEqual(["𠀀"]);
  });
});

describe("buildStrokeData", () => {
  let packageDir: string;
  let publicDir: string;

  /** A stand-in for the hanzi-writer-data package, with two characters. */
  async function writePackage(version: string): Promise<void> {
    await mkdir(packageDir, { recursive: true });
    const files = {
      "package.json": JSON.stringify({ name: "hanzi-writer-data", version }),
      "ARPHICPL.TXT": "licence text",
      "README.md": "readme",
      "你.json": `{"strokes":["${version}"]}`,
      "好.json": '{"strokes":[]}',
    };
    for (const [name, text] of Object.entries(files)) {
      await writeFile(join(packageDir, name), text, "utf8");
    }
  }

  const served = (name: string) => readFile(join(publicDir, "stroke-data", name), "utf8");

  beforeEach(async () => {
    const root = await mkdtemp(join(tmpdir(), "stroke-data-"));
    packageDir = join(root, "package");
    publicDir = join(root, "public");
    await writePackage("1.0.0");
  });

  afterEach(async () => {
    await rm(join(packageDir, ".."), { recursive: true, force: true });
  });

  it("copies each character under its code point, with the licence", async () => {
    const result = await buildStrokeData(packageDir, publicDir);

    expect(result).toMatchObject({ status: "built", characters: 2 });
    expect((await readdir(join(publicDir, "stroke-data"))).sort()).toEqual([
      "4f60.json",
      "597d.json",
      "ARPHICPL.TXT",
      "source.json",
    ]);
    expect(await served("4f60.json")).toBe('{"strokes":["1.0.0"]}');
    expect(await served("ARPHICPL.TXT")).toBe("licence text");
  });

  it("records which data set the folder holds", async () => {
    await buildStrokeData(packageDir, publicDir);

    expect(JSON.parse(await served("source.json"))).toEqual({
      package: "hanzi-writer-data",
      version: "1.0.0",
      characters: 2,
    });
  });

  it("writes nothing when the folder already holds this version", async () => {
    await buildStrokeData(packageDir, publicDir);
    await writeFile(join(publicDir, "stroke-data", "4f60.json"), "edited", "utf8");

    const result = await buildStrokeData(packageDir, publicDir);

    expect(result.status).toBe("current");
    expect(await served("4f60.json")).toBe("edited");
  });

  it("replaces the folder when the package version changes", async () => {
    await buildStrokeData(packageDir, publicDir);
    await writeFile(join(publicDir, "stroke-data", "stale.json"), "{}", "utf8");
    await writePackage("2.0.0");

    const result = await buildStrokeData(packageDir, publicDir);

    expect(result.status).toBe("built");
    expect(await served("4f60.json")).toBe('{"strokes":["2.0.0"]}');
    expect(await readdir(join(publicDir, "stroke-data"))).not.toContain("stale.json");
  });
});
