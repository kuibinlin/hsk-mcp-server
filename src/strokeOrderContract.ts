// What the server and the stroke-order view agree on.
//
// Both sides import this file: the Worker (the hsk_stroke_order tool and the
// view resource) and the view that runs in the chat (view/strokes/). Keep it
// free of Worker-only and browser-only APIs.

/**
 * Where the server keeps stroke data, one JSON file per character, under its
 * own address. The files are static assets (public/stroke-data/), written by
 * `pnpm build:stroke-data`.
 */
export const STROKE_DATA_PATH = "/stroke-data";

/**
 * The name of the meta tag that tells the view which site to load stroke
 * data from. The server adds the tag, with its own address, when it serves
 * the view (src/resources/strokeOrderView.ts).
 */
export const STROKE_DATA_ORIGIN_META = "stroke-data-origin";

/**
 * The path of one character's stroke data. Files are named by code point in
 * hexadecimal, so the paths are plain ASCII: 你 is /stroke-data/4f60.json.
 */
export function strokeDataPath(character: string): string {
  const codePoint = character.codePointAt(0) ?? 0;
  return `${STROKE_DATA_PATH}/${codePoint.toString(16)}.json`;
}

/** The most characters one call shows. */
export const MAX_STROKE_CHARACTERS = 30;

/** What hsk_stroke_order sends to its view, as the result's structured content. */
export interface StrokeOrderPayload {
  /** The characters to show, in the order given. Repeats are kept. */
  characters: string[];
  /** How many more were asked for and left out because of the limit. */
  omitted: number;
}

/**
 * Pick the Chinese characters out of `text`, in order, up to the limit.
 * Punctuation, spaces and other scripts are dropped.
 */
export function toStrokeOrderPayload(text: string): StrokeOrderPayload {
  const found = text.match(/\p{Unified_Ideograph}/gu) ?? [];
  return {
    characters: found.slice(0, MAX_STROKE_CHARACTERS),
    omitted: Math.max(0, found.length - MAX_STROKE_CHARACTERS),
  };
}

/** True when `value` has the shape of a StrokeOrderPayload. */
export function isStrokeOrderPayload(value: unknown): value is StrokeOrderPayload {
  if (typeof value !== "object" || value === null) return false;
  const { characters, omitted } = value as Partial<StrokeOrderPayload>;
  return (
    Array.isArray(characters) &&
    characters.every((character) => typeof character === "string") &&
    typeof omitted === "number"
  );
}
