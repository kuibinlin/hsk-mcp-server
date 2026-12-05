// Every query in src/db.ts, run against the real schema and seed.

import { describe, expect, it } from "vitest";
import { FORM_COUNT, HEADWORD_COUNT } from "../../src/datasetInfo.js";
import {
  countForms,
  countHeadwords,
  formsByHeadwordId,
  formsByHeadwordIds,
  formsByLevel,
  formsByPinyinPlain,
  type HeadwordRow,
  headwordBySimplified,
  headwordIdsByPinyinConcat,
  headwordIdsByTraditional,
  headwordsByIds,
  headwordsByLevel,
  headwordsByLevelInSyllabusOrder,
  headwordsByLevelPaged,
  headwordsByRadical,
  headwordsBySimplifiedList,
  polyphoneHeadwords,
  searchGloss,
  searchPinyin,
  suggestWords,
} from "../../src/db.js";
import { openTestDatabase } from "../helpers/d1.js";

const db = openTestDatabase();

async function count(sql: string): Promise<number> {
  const row = await db.prepare(sql).first<{ n: number }>();
  return row?.n ?? -1;
}

async function mustFind(simplified: string): Promise<HeadwordRow> {
  const headword = await headwordBySimplified(db, simplified);
  if (!headword) throw new Error(`${simplified} is missing from the test database`);
  return headword;
}

/** True when ranks ascend and every unranked (null) word comes last. */
function isOrderedByFrequency(rows: HeadwordRow[]): boolean {
  const ranks = rows.map((r) => r.frequency_rank ?? Number.POSITIVE_INFINITY);
  return ranks.every((rank, i) => i === 0 || (ranks[i - 1] ?? 0) <= rank);
}

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe("seeded database", () => {
  it("holds every headword and form of the dataset", async () => {
    expect(await countHeadwords(db)).toBe(HEADWORD_COUNT);
    expect(await countForms(db)).toBe(FORM_COUNT);
  });

  it.each(["gloss_fts", "pinyin_fts", "hanzi_fts"])("has one %s row per form", async (table) => {
    expect(await count(`SELECT count(*) AS n FROM ${table}`)).toBe(FORM_COUNT);
  });

  it("stores searchable pinyin as letters a-z only", async () => {
    const odd = await count(
      "SELECT count(*) AS n FROM forms WHERE pinyin_plain GLOB '*[^a-z ]*' OR pinyin_concat GLOB '*[^a-z]*'",
    );
    expect(odd).toBe(0);
  });

  it("has no form without a headword", async () => {
    const orphans = await count(
      "SELECT count(*) AS n FROM forms f LEFT JOIN headwords h ON h.id = f.headword_id WHERE h.id IS NULL",
    );
    expect(orphans).toBe(0);
  });

  it("has no headword without a form", async () => {
    const empty = await count(
      "SELECT count(*) AS n FROM headwords h WHERE NOT EXISTS (SELECT 1 FROM forms f WHERE f.headword_id = h.id)",
    );
    expect(empty).toBe(0);
  });
});

describe("headwordBySimplified", () => {
  it("finds a word by its simplified characters", async () => {
    expect(await headwordBySimplified(db, "好")).toMatchObject({
      simplified: "好",
      radical: "女",
      frequency_zipf: 6.24,
      frequency_rank: 53,
      levels: "[1,5]",
      level: 1,
    });
  });

  it("returns null for a word that is not in the dataset", async () => {
    expect(await headwordBySimplified(db, "zzz")).toBeNull();
  });

  it("does not match traditional characters", async () => {
    expect(await headwordBySimplified(db, "國")).toBeNull();
  });
});

describe("headwordsByIds", () => {
  it("returns the rows for the given ids", async () => {
    const [hao, de] = [await mustFind("好"), await mustFind("的")];
    const rows = await headwordsByIds(db, [hao.id, de.id]);

    expect(rows.map((r) => r.simplified).sort()).toEqual(["好", "的"].sort());
  });

  it("returns nothing for no ids", async () => {
    expect(await headwordsByIds(db, [])).toEqual([]);
  });

  it("splits a long id list across several queries", async () => {
    // 250 ids is more than D1 accepts as bound parameters in one query.
    const rows = await headwordsByIds(db, range(1, 250));

    expect(new Set(rows.map((r) => r.id)).size).toBe(250);
  });
});

describe("formsByHeadwordId", () => {
  it("returns a word's syllabus entries in syllabus order", async () => {
    const forms = await formsByHeadwordId(db, (await mustFind("好")).id);

    expect(forms.map((f) => f.pinyin)).toEqual(["hǎo", "hào"]);
    expect(forms.map((f) => f.id)).toEqual([71, 2472]);
    expect(forms.map((f) => f.level_label)).toEqual(["1(2)(4)", "5"]);
  });

  it("returns nothing for an unknown headword", async () => {
    expect(await formsByHeadwordId(db, 999_999)).toEqual([]);
  });
});

describe("formsByHeadwordIds", () => {
  it("returns the forms of every given headword", async () => {
    const ids = range(1, 250);
    const forms = await formsByHeadwordIds(db, ids);

    expect(new Set(forms.map((f) => f.headword_id))).toEqual(new Set(ids));
  });

  it("returns nothing for no ids", async () => {
    expect(await formsByHeadwordIds(db, [])).toEqual([]);
  });
});

describe("headwordIdsByTraditional", () => {
  it("finds the headword behind a traditional form", async () => {
    expect(await headwordIdsByTraditional(db, "國")).toEqual([(await mustFind("国")).id]);
  });

  it("returns nothing for an unknown form", async () => {
    expect(await headwordIdsByTraditional(db, "zzz")).toEqual([]);
  });
});

describe("headwordIdsByPinyinConcat", () => {
  it("finds every word with exactly that toneless pinyin", async () => {
    const ids = await headwordIdsByPinyinConcat(db, "hao");
    const words = (await headwordsByIds(db, ids)).map((h) => h.simplified);

    expect(words.sort()).toEqual(["号", "好", "耗"].sort());
  });

  it("returns each headword once, even when several of its forms match", async () => {
    const ids = await headwordIdsByPinyinConcat(db, "hao");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("returns nothing for pinyin no word has", async () => {
    expect(await headwordIdsByPinyinConcat(db, "zzz")).toEqual([]);
  });

  it("finds a word with ü when the query writes it as v", async () => {
    // 略 is "lüè" in the dataset.
    expect(await headwordIdsByPinyinConcat(db, "lve")).toEqual([(await mustFind("略")).id]);
  });

  it("uses an index instead of scanning every form", async () => {
    const { results } = await db
      .prepare("EXPLAIN QUERY PLAN SELECT headword_id FROM forms WHERE pinyin_concat = ?")
      .bind("hao")
      .all<{ detail: string }>();

    expect(results.map((step) => step.detail).join("\n")).toContain("idx_forms_pinyin_concat");
  });
});

describe("headwordsByRadical", () => {
  it("returns only words with that radical, most frequent first", async () => {
    const rows = await headwordsByRadical(db, "口", 20, 0);

    expect(rows).toHaveLength(20);
    expect(rows.every((r) => r.radical === "口")).toBe(true);
    expect(isOrderedByFrequency(rows)).toBe(true);
  });

  it("continues where the previous page stopped", async () => {
    const firstTwoPages = await headwordsByRadical(db, "口", 40, 0);
    const secondPage = await headwordsByRadical(db, "口", 20, 20);

    expect(secondPage.map((r) => r.id)).toEqual(firstTwoPages.slice(20).map((r) => r.id));
  });

  it("returns nothing for an unknown radical", async () => {
    expect(await headwordsByRadical(db, "x", 20, 0)).toEqual([]);
  });
});

describe("headwordsByLevel", () => {
  it("returns every word of an HSK 3.0 level", async () => {
    const rows = await headwordsByLevel(db, 1);

    expect(rows).toHaveLength(300);
    expect(rows.every((r) => r.level === 1)).toBe(true);
  });

  it("returns a word at every level it is listed at", async () => {
    // 好 is hǎo (good) at level 1 and hào (to like) at level 5.
    const level1 = await headwordsByLevel(db, 1);
    const level5 = await headwordsByLevel(db, 5);
    const level3 = await headwordsByLevel(db, 3);

    expect(level1.map((r) => r.simplified)).toContain("好");
    expect(level5.map((r) => r.simplified)).toContain("好");
    expect(level3.map((r) => r.simplified)).not.toContain("好");
  });

  it("finds the words of a level through an index", async () => {
    const { results } = await db
      .prepare(
        "EXPLAIN QUERY PLAN SELECT * FROM headwords WHERE id IN (SELECT headword_id FROM forms WHERE level = ?)",
      )
      .bind(1)
      .all<{ detail: string }>();

    expect(results.map((step) => step.detail).join("\n")).toContain("idx_forms_level");
  });

  it("returns only words tagged with the level", async () => {
    const rows = await headwordsByLevel(db, 5);

    expect(rows).toHaveLength(1595);
    expect(rows.every((r) => (JSON.parse(r.levels) as number[]).includes(5))).toBe(true);
  });

  it("orders by frequency rank, with unranked words last", async () => {
    const rows = await headwordsByLevel(db, 1);

    expect(rows.some((r) => r.frequency_rank === null)).toBe(true);
    expect(isOrderedByFrequency(rows)).toBe(true);
  });

  it("orders unranked words by id, so their order never changes between pages", async () => {
    // HSK 3.0 level 7 has 17 words with no frequency rank.
    const unranked = (await headwordsByLevel(db, 7)).filter((r) => r.frequency_rank === null);
    const ids = unranked.map((r) => r.id);

    expect(unranked.length).toBeGreaterThan(1);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
  });

  it("returns nothing for a level that does not exist", async () => {
    expect(await headwordsByLevel(db, 8)).toEqual([]);
  });
});

describe("formsByLevel", () => {
  it("returns every syllabus entry of the level, in syllabus order", async () => {
    const forms = await formsByLevel(db, 2);

    // Level 2 is entries 301 to 500 of the syllabus.
    expect(forms.map((f) => f.id)).toEqual(range(301, 500));
    expect(forms.every((f) => f.level === 2)).toBe(true);
  });

  it("leaves out the entries a word has at other levels", async () => {
    // 好 is hǎo at level 1 and hào at level 5.
    const hao = await mustFind("好");
    const atLevel5 = (await formsByLevel(db, 5)).filter((f) => f.headword_id === hao.id);

    expect(atLevel5.map((f) => f.pinyin)).toEqual(["hào"]);
  });

  it("covers exactly the words at that level", async () => {
    const headwordIds = new Set((await headwordsByLevel(db, 1)).map((h) => h.id));
    const forms = await formsByLevel(db, 1);

    expect(new Set(forms.map((f) => f.headword_id))).toEqual(headwordIds);
  });
});

describe("headwordsByLevelPaged", () => {
  it("returns the same rows as the matching slice of the full level", async () => {
    const all = await headwordsByLevel(db, 2);
    const page = await headwordsByLevelPaged(db, 2, 20, 40);

    expect(page.map((r) => r.id)).toEqual(all.slice(40, 60).map((r) => r.id));
  });

  it("returns a short page at the end of the level", async () => {
    expect(await headwordsByLevelPaged(db, 1, 20, 290)).toHaveLength(10);
  });
});

describe("headwordsByLevelInSyllabusOrder", () => {
  it("returns the words in the order the syllabus lists them", async () => {
    const rows = await headwordsByLevelInSyllabusOrder(db, 1, 5, 0);

    expect(rows.map((r) => r.simplified)).toEqual(["爱", "八", "爸爸", "吧", "白天"]);
  });

  it("places a word by its entry at that level", async () => {
    // 好 is also entry 71 at level 1; at level 5 it stands where its level-5 entry is.
    const rows = await headwordsByLevelInSyllabusOrder(db, 5, 2000, 0);
    const entries = await formsByLevel(db, 5);

    expect(rows.slice(0, 3).map((r) => r.simplified)).toEqual(["哎", "哎呀", "唉"]);
    expect(rows.map((r) => r.id)).toEqual([...new Set(entries.map((f) => f.headword_id))]);
  });

  it("returns the same words as the frequency order, each once", async () => {
    const byFrequency = await headwordsByLevel(db, 2);
    const bySyllabus = await headwordsByLevelInSyllabusOrder(db, 2, 500, 0);

    // 198 words: two of level 2's 200 entries are a second entry of a word.
    expect(bySyllabus).toHaveLength(198);
    expect(new Set(bySyllabus.map((r) => r.id))).toEqual(new Set(byFrequency.map((r) => r.id)));
  });

  it("continues where the previous page stopped", async () => {
    const firstTwoPages = await headwordsByLevelInSyllabusOrder(db, 2, 40, 0);
    const secondPage = await headwordsByLevelInSyllabusOrder(db, 2, 20, 20);

    expect(secondPage.map((r) => r.id)).toEqual(firstTwoPages.slice(20).map((r) => r.id));
  });
});

describe("suggestWords", () => {
  it("leaves out the excluded words", async () => {
    const rows = await suggestWords(db, 1, ["的", "了"], 20, 0);
    const words = rows.map((r) => r.simplified);

    expect(words).not.toContain("的");
    expect(words).not.toContain("了");
    expect(rows.every((r) => r.level === 1)).toBe(true);
  });

  it("matches the plain level query when nothing is excluded", async () => {
    const suggested = await suggestWords(db, 1, [], 20, 0);
    const level = await headwordsByLevelPaged(db, 1, 20, 0);

    expect(suggested).toEqual(level);
  });

  it("ignores excluded words that are not at the level", async () => {
    const withUnknown = await suggestWords(db, 1, ["zzz"], 20, 0);
    const level = await headwordsByLevelPaged(db, 1, 20, 0);

    expect(withUnknown).toEqual(level);
  });

  it("accepts more excluded words than D1 allows bound parameters", async () => {
    // D1 allows 100 parameters per query; a learner can know far more words.
    const level = await headwordsByLevel(db, 1);
    const known = level.slice(0, 300).map((r) => r.simplified);

    const suggested = await suggestWords(db, 1, known, 20, 0);

    expect(suggested).toEqual(level.slice(300, 320));
  });

  it("treats a word containing quotes or commas as plain text", async () => {
    const level = await headwordsByLevelPaged(db, 1, 20, 0);

    expect(await suggestWords(db, 1, [`a"b`, "c,d", "e'f"], 20, 0)).toEqual(level);
  });
});

describe("formsByPinyinPlain", () => {
  it("matches the text as a whole syllable anywhere in the pinyin", async () => {
    const forms = await formsByPinyinPlain(db, "ma", 200, 0);

    expect(forms.length).toBeGreaterThan(0);
    expect(forms.every((f) => f.pinyin_plain.split(" ").includes("ma"))).toBe(true);
  });

  it("does not match longer syllables that merely start with the text", async () => {
    const forms = await formsByPinyinPlain(db, "ma", 200, 0);

    expect(forms.some((f) => f.pinyin_plain === "man")).toBe(false);
  });

  it("returns nothing for an empty query", async () => {
    expect(await formsByPinyinPlain(db, "", 20, 0)).toEqual([]);
  });
});

describe("headwordsBySimplifiedList", () => {
  it("returns the words that exist and skips the rest", async () => {
    const rows = await headwordsBySimplifiedList(db, ["好", "zzz", "的"]);

    expect(rows.map((r) => r.simplified).sort()).toEqual(["好", "的"].sort());
  });

  it("returns nothing for an empty list", async () => {
    expect(await headwordsBySimplifiedList(db, [])).toEqual([]);
  });
});

describe("polyphoneHeadwords", () => {
  it("returns only words whose forms have more than one pinyin", async () => {
    const rows = await polyphoneHeadwords(db, 20, 0);
    const forms = await formsByHeadwordIds(
      db,
      rows.map((r) => r.id),
    );

    for (const row of rows) {
      const pinyin = new Set(forms.filter((f) => f.headword_id === row.id).map((f) => f.pinyin));
      expect(pinyin.size, row.simplified).toBeGreaterThan(1);
    }
  });

  it("orders by frequency and pages without overlap", async () => {
    const first = await polyphoneHeadwords(db, 20, 0);
    const second = await polyphoneHeadwords(db, 20, 20);

    expect(isOrderedByFrequency([...first, ...second])).toBe(true);
    expect(first.some((a) => second.some((b) => a.id === b.id))).toBe(false);
  });
});

describe("searchGloss", () => {
  it("returns forms whose English meanings contain the word", async () => {
    const forms = await searchGloss(db, "recommend", 20, 0);

    expect(forms.length).toBeGreaterThan(0);
    expect(forms.every((f) => /recommend/i.test(f.gloss_en))).toBe(true);
  });

  it("matches whole words only", async () => {
    const forms = await searchGloss(db, "aunt", 50, 0);

    expect(forms.length).toBeGreaterThan(0);
    expect(forms.every((f) => /\baunt\b/i.test(f.gloss_en))).toBe(true);
  });

  it("requires every word of a multi-word query", async () => {
    const forms = await searchGloss(db, "to eat", 50, 0);

    expect(forms.every((f) => /\bto\b/i.test(f.gloss_en) && /\beat\b/i.test(f.gloss_en))).toBe(
      true,
    );
  });

  it("returns nothing when no meaning matches", async () => {
    expect(await searchGloss(db, "zzzqq", 20, 0)).toEqual([]);
  });

  // Unquoted, these characters are FTS5 query syntax and make MATCH fail.
  it.each([
    ["don't", /don't/i],
    ["one's", /one's/i],
    ["well-known", /well[- ]known/i],
    ["eat, drink", /eat[\s\S]*drink|drink[\s\S]*eat/i],
    ["what?", /\bwhat\b/i],
    ["(person)", /\bperson\b/i],
    ['"aunt"', /\baunt\b/i],
  ])("searches for %j as plain words", async (query, expected) => {
    const forms = await searchGloss(db, query, 50, 0);

    expect(forms.length).toBeGreaterThan(0);
    expect(forms.every((f) => expected.test(f.gloss_en))).toBe(true);
  });

  it("matches the parts of a hyphenated word only when they are next to each other", async () => {
    const hyphenated = await searchGloss(db, "well-known", 50, 0);
    const separate = await searchGloss(db, "well known", 50, 0);

    expect(hyphenated.length).toBeLessThanOrEqual(separate.length);
    expect(hyphenated.every((f) => /well.known/i.test(f.gloss_en))).toBe(true);
  });

  it.each([
    "eat OR zzzqq",
    "eat NOT drink",
    "gloss_en:eat",
    "NEAR(eat drink)",
    "eat AND",
  ])("reads the FTS5 operators in %j as ordinary words", async (query) => {
    // None of these is run as an operator: `eat OR zzzqq` would otherwise
    // match everything containing "eat".
    const forms = await searchGloss(db, query, 50, 0);
    const plainEat = await searchGloss(db, "eat", 50, 0);

    expect(forms.length).toBeLessThan(plainEat.length);
  });

  it.each([
    "",
    "   ",
    "?!",
    "--",
    '""',
  ])("returns nothing for %j, which has no words", async (query) => {
    expect(await searchGloss(db, query, 20, 0)).toEqual([]);
  });

  it("does not treat * as a wildcard", async () => {
    expect(await searchGloss(db, "eat*", 50, 0)).toEqual(await searchGloss(db, "eat", 50, 0));
  });

  it("returns equally ranked matches in the same order on every page", async () => {
    const all = await searchGloss(db, "person", 200, 0);
    const paged = [
      ...(await searchGloss(db, "person", 20, 0)),
      ...(await searchGloss(db, "person", 20, 20)),
      ...(await searchGloss(db, "person", 20, 40)),
    ];

    expect(paged.map((f) => f.id)).toEqual(all.slice(0, 60).map((f) => f.id));
  });
});

describe("searchPinyin", () => {
  it("returns forms whose toneless pinyin contains the text", async () => {
    const forms = await searchPinyin(db, "shi", 50, 0);

    expect(forms).toHaveLength(50);
    expect(forms.every((f) => f.pinyin_concat.includes("shi"))).toBe(true);
  });

  it("returns nothing when no pinyin matches", async () => {
    expect(await searchPinyin(db, "zzzzz", 20, 0)).toEqual([]);
  });

  it("finds words with ü when the query writes it as v", async () => {
    const forms = await searchPinyin(db, "lve", 50, 0);

    expect(forms.map((f) => f.pinyin)).toContain("lüè");
  });

  it.each(["", "a", "sh"])("returns nothing for %j, which is too short to index", async (text) => {
    expect(await searchPinyin(db, text, 20, 0)).toEqual([]);
  });

  it.each([
    "shi,",
    "shi*",
    '"shi',
    "shi OR",
  ])("reads %j as text, not as query syntax", async (text) => {
    // No stored pinyin contains punctuation, so these simply find nothing.
    expect(await searchPinyin(db, text, 20, 0)).toEqual([]);
  });
});
