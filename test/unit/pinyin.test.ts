import { describe, expect, it } from "vitest";
import { normalize, stripTones, toPlain } from "../../src/pinyin.js";

describe("stripTones", () => {
  it("returns empty for empty input", () => {
    expect(stripTones("")).toBe("");
  });

  it("preserves plain ASCII unchanged (lowercased)", () => {
    expect(stripTones("ni hao")).toBe("ni hao");
  });

  it("strips tone marks on lowercase vowels", () => {
    expect(stripTones("nǐ hǎo")).toBe("ni hao");
  });

  it("lowercases capitalised tone-marked syllables", () => {
    expect(stripTones("Ā lā bó yǔ")).toBe("a la bo yu");
  });

  it("maps ü to v", () => {
    expect(stripTones("lǜ")).toBe("lv");
  });

  it("maps uppercase Ü tone variants to v", () => {
    expect(stripTones("Ǖ Ǘ Ǚ Ǜ Ü")).toBe("v v v v v");
  });

  it("preserves whitespace between syllables", () => {
    expect(stripTones("wǒ ài nǐ")).toBe("wo ai ni");
  });

  it("collapses every tone variant of a single vowel", () => {
    expect(stripTones("ā á ǎ à")).toBe("a a a a");
  });

  it("is idempotent on already-stripped input", () => {
    const once = stripTones("Ā lā bó yǔ");
    expect(stripTones(once)).toBe(once);
  });

  it("leaves apostrophes and hyphens intact", () => {
    expect(stripTones("xī'ān")).toBe("xi'an");
  });
});

describe("toPlain", () => {
  it("removes tone marks and capitals, and keeps the spaces", () => {
    expect(toPlain("Ā lā bó yǔ")).toBe("a la bo yu");
  });

  it("returns empty for empty input", () => {
    expect(toPlain("")).toBe("");
  });

  it("writes one space between syllables, and none around them", () => {
    expect(toPlain("  ni\thao \n")).toBe("ni hao");
  });

  it("removes tone numbers", () => {
    expect(toPlain("ni3 hao3")).toBe("ni hao");
  });

  it.each(["lüè", "lu:è", "LU:E4", "lve"])("writes ü as v when it is typed as %s", (input) => {
    expect(toPlain(input)).toBe("lve");
  });

  it("removes the dataset's neutral-tone markers", () => {
    expect(toPlain("yīhuǐr5")).toBe("yihuir");
    expect(toPlain("guī ˙nu:")).toBe("gui nv");
  });

  it("keeps the n of a syllable that has no vowel", () => {
    // 嗯 is ǹg: the tone mark sits on the n.
    expect(toPlain("ǹg")).toBe("ng");
    expect(toPlain("Ńg ňg")).toBe("ng ng");
  });

  it("removes punctuation", () => {
    expect(toPlain("xī'ān, nǐ hǎo!")).toBe("xian ni hao");
  });

  it("leaves plain pinyin unchanged", () => {
    expect(toPlain("ni hao")).toBe("ni hao");
  });
});

describe("normalize", () => {
  it("strips numeric tone digits", () => {
    expect(normalize("ni3hao3")).toBe("nihao");
  });

  it("normalises mixed case tone-marked input", () => {
    expect(normalize("Nǐ Hǎo")).toBe("nihao");
  });

  it("rewrites the ASCII u: digraph to v", () => {
    expect(normalize("lu:")).toBe("lv");
  });

  it("removes ASCII apostrophes used as syllable separators", () => {
    expect(normalize("xi'an")).toBe("xian");
  });

  it("removes typographic apostrophes too", () => {
    expect(normalize("xi\u2019an")).toBe("xian");
  });

  it("trims surrounding whitespace", () => {
    expect(normalize("  ni hao  ")).toBe("nihao");
  });

  it("returns empty for empty input", () => {
    expect(normalize("")).toBe("");
  });

  it("leaves already-normalised plain pinyin unchanged", () => {
    expect(normalize("nihao")).toBe("nihao");
  });

  it("handles spaced numeric pinyin", () => {
    expect(normalize("ni3 hao3")).toBe("nihao");
  });

  it("strips the neutral-tone digit 5", () => {
    expect(normalize("ma5")).toBe("ma");
  });

  it("normalises a tone-marked ü word", () => {
    expect(normalize("lǜsè")).toBe("lvse");
  });

  it("normalises a longer mixed-case sentence", () => {
    expect(normalize("Wǒ ài Zhōng guó")).toBe("woaizhongguo");
  });

  it("preserves a v that the user already typed", () => {
    expect(normalize("lvse")).toBe("lvse");
  });

  it("collapses hyphenated syllable boundaries", () => {
    expect(normalize("ni-hao")).toBe("nihao");
  });
});

describe("normalize: anything that is not a pinyin letter", () => {
  it.each([
    "ni,hao",
    "ni.hao",
    "ni hao?",
    "(ni) hao",
    '"nihao"',
    "ni*hao",
  ])("removes the punctuation in %j", (input) => {
    expect(normalize(input)).toBe("nihao");
  });

  it("removes the dataset's neutral-tone markers", () => {
    expect(normalize("guī ˙nu:")).toBe("guinv");
    expect(normalize("bù yīhuǐr5")).toBe("buyihuir");
  });

  it("gives an empty key for text with no pinyin in it", () => {
    expect(normalize("好")).toBe("");
    expect(normalize("?!")).toBe("");
  });
});

// The seed stores normalize(pinyin) for every form, and a pinyin lookup puts
// the query through the same function. A word can be found by pinyin as long
// as every way of typing it gives the key that was stored for it.
describe("normalize: one key per word, however it is typed", () => {
  it.each([
    ["nǐ hǎo", ["ni hao", "ni3 hao3", "Nǐ Hǎo", "nihao", "ni-hao"]],
    ["lu:è", ["lüè", "lüe4", "lve", "lu:e4", "LVE"]],
    ["nǚ", ["nü", "nv", "nu:", "nv3"]],
    ["yīhuǐr5", ["yīhuǐr", "yi1hui3r", "yihuir"]],
    ["xī'ān", ["xi'an", "xi an", "xian"]],
  ])("the dataset's %s matches every usual spelling", (stored, typed) => {
    for (const query of typed) {
      expect(normalize(query), query).toBe(normalize(stored));
    }
  });
});
