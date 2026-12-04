// What the server and the stroke-order view agree on.
//
// Both sides import this file: the Worker (the hsk_stroke_order tool and the
// view resource) and the view that runs in the chat (view/strokes/). Keep it
// free of Worker-only and browser-only APIs.

/**
 * The site the view downloads stroke data from. The view resource allows it
 * in its content security policy, and the view builds its URLs from it.
 */
export const STROKE_DATA_ORIGIN = "https://cdn.jsdelivr.net";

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
