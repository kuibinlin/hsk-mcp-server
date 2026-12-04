// Where stroke data comes from. Nothing else in the view knows.
//
// The data is the hanzi-writer-data set, one JSON file per character. The
// MCP server serves the files itself, and names its address in a meta tag
// when it sends the view. In the preview (`pnpm dev:view`) there is no such
// tag, and the files come from the preview's own site.

import type { CharacterJson } from "hanzi-writer";
import { STROKE_DATA_ORIGIN_META, strokeDataPath } from "../../src/strokeOrderContract.js";

/** The site that serves the stroke data. */
function dataOrigin(): string {
  const tag = document.querySelector<HTMLMetaElement>(`meta[name="${STROKE_DATA_ORIGIN_META}"]`);
  return tag?.content || location.origin;
}

export type StrokeData = CharacterJson;

export type StrokeDataResult =
  | { status: "ok"; data: StrokeData }
  /** The data set has no entry for this character. */
  | { status: "missing" }
  /** The download failed; trying again later may work. */
  | { status: "unavailable" };

const cache = new Map<string, Promise<StrokeDataResult>>();

/** Stroke data for one character. Each character is downloaded once. */
export function loadStrokeData(character: string): Promise<StrokeDataResult> {
  const cached = cache.get(character);
  if (cached) return cached;

  const pending = download(character);
  cache.set(character, pending);
  // A failed download is not remembered, so a later try can succeed.
  void pending.then((result) => {
    if (result.status === "unavailable") cache.delete(character);
  });
  return pending;
}

/** Start downloading several characters, so each is ready when its turn comes. */
export function preloadStrokeData(characters: readonly string[]): void {
  for (const character of characters) void loadStrokeData(character);
}

async function download(character: string): Promise<StrokeDataResult> {
  const url = dataOrigin() + strokeDataPath(character);
  try {
    const response = await fetch(url);
    if (response.status === 404) return { status: "missing" };
    if (!response.ok) return { status: "unavailable" };
    return { status: "ok", data: (await response.json()) as StrokeData };
  } catch {
    return { status: "unavailable" };
  }
}
