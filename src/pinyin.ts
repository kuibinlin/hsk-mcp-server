// Pinyin in the forms the server compares and stores.
//
//   as written   "Lu:è duó"   what users type, in any style
//   plain        "lve duo"    toPlain(): letters and spaces only
//   key          "lveduo"     normalize(): letters only, used for matching
//
// The seed script and the tools both call these functions, so the stored
// form of a word and the form a query is turned into are always the same.

const TONE_MAP: Record<string, string> = {
  ā: "a",
  á: "a",
  ǎ: "a",
  à: "a",
  ē: "e",
  é: "e",
  ě: "e",
  è: "e",
  ī: "i",
  í: "i",
  ǐ: "i",
  ì: "i",
  ō: "o",
  ó: "o",
  ǒ: "o",
  ò: "o",
  ū: "u",
  ú: "u",
  ǔ: "u",
  ù: "u",
  ǖ: "v",
  ǘ: "v",
  ǚ: "v",
  ǜ: "v",
  ü: "v",
  // n carries the tone in syllables without a vowel, such as ǹg (嗯).
  ń: "n",
  ň: "n",
  ǹ: "n",
  Ā: "a",
  Á: "a",
  Ǎ: "a",
  À: "a",
  Ē: "e",
  É: "e",
  Ě: "e",
  È: "e",
  Ī: "i",
  Í: "i",
  Ǐ: "i",
  Ì: "i",
  Ō: "o",
  Ó: "o",
  Ǒ: "o",
  Ò: "o",
  Ū: "u",
  Ú: "u",
  Ǔ: "u",
  Ù: "u",
  Ǖ: "v",
  Ǘ: "v",
  Ǚ: "v",
  Ǜ: "v",
  Ü: "v",
  Ń: "n",
  Ň: "n",
  Ǹ: "n",
};

/** Replace tone-marked letters with plain ones (ü becomes v) and lower-case the rest. */
export function stripTones(input: string): string {
  let out = "";
  for (const ch of input) {
    const mapped = TONE_MAP[ch];
    out += mapped ?? ch.toLowerCase();
  }
  return out;
}

/**
 * Plain pinyin: lower-case letters a-z with single spaces between syllables.
 *
 * Tone marks, tone numbers and punctuation are removed, and ü is written v
 * however it was typed (ü, u: or v). Examples:
 *   "Nǐ hǎo" -> "ni hao"    "lu:è" -> "lve"    "yīhuǐr5" -> "yihuir"
 */
export function toPlain(input: string): string {
  return stripTones(input)
    .replace(/u:/g, "v")
    .replace(/[^a-z\s]/g, "")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * The key used to match pinyin: plain pinyin with the spaces removed.
 * "Nǐ hǎo", "ni3 hao3", "ni-hao" and "nihao" all give "nihao".
 * Text with no pinyin letters in it (such as Chinese characters) gives "".
 */
export function normalize(input: string): string {
  return toPlain(input).replace(/\s/g, "");
}
