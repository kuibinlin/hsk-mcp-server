import { describe, expect, it } from "vitest";
import {
  isStrokeOrderPayload,
  MAX_STROKE_CHARACTERS,
  STROKE_DATA_PATH,
  strokeDataPath,
  toStrokeOrderPayload,
} from "../../src/strokeOrderContract.js";

describe("toStrokeOrderPayload", () => {
  it("keeps Chinese characters in the order given", () => {
    expect(toStrokeOrderPayload("你好")).toEqual({ characters: ["你", "好"], omitted: 0 });
  });

  it("drops punctuation, spaces, digits and other scripts", () => {
    const payload = toStrokeOrderPayload("How do I write 你好, 世界! 123 ｎｉ こんにちは 。");

    expect(payload.characters).toEqual(["你", "好", "世", "界"]);
  });

  it("keeps repeated characters, so a word like 谢谢 is shown as written", () => {
    expect(toStrokeOrderPayload("谢谢").characters).toEqual(["谢", "谢"]);
  });

  it("accepts traditional characters", () => {
    expect(toStrokeOrderPayload("學習").characters).toEqual(["學", "習"]);
  });

  it("treats a character outside the basic plane as one character", () => {
    expect(toStrokeOrderPayload("𠀀好").characters).toEqual(["𠀀", "好"]);
  });

  it("returns no characters for text without any", () => {
    expect(toStrokeOrderPayload("hello")).toEqual({ characters: [], omitted: 0 });
    expect(toStrokeOrderPayload("")).toEqual({ characters: [], omitted: 0 });
  });

  it("stops at the limit and counts what it left out", () => {
    const payload = toStrokeOrderPayload("好".repeat(MAX_STROKE_CHARACTERS + 5));

    expect(payload.characters).toHaveLength(MAX_STROKE_CHARACTERS);
    expect(payload.omitted).toBe(5);
  });

  it("leaves nothing out at exactly the limit", () => {
    expect(toStrokeOrderPayload("好".repeat(MAX_STROKE_CHARACTERS)).omitted).toBe(0);
  });
});

describe("isStrokeOrderPayload", () => {
  it("accepts what toStrokeOrderPayload builds", () => {
    expect(isStrokeOrderPayload(toStrokeOrderPayload("你好"))).toBe(true);
    expect(isStrokeOrderPayload({ characters: [], omitted: 0 })).toBe(true);
  });

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["text", "你好"],
    ["a list", ["你"]],
    ["no characters field", { omitted: 0 }],
    ["no omitted field", { characters: ["你"] }],
    ["characters that are not text", { characters: [1, 2], omitted: 0 }],
    ["characters as one string", { characters: "你好", omitted: 0 }],
    ["omitted as text", { characters: ["你"], omitted: "0" }],
  ])("rejects %s", (_name, value) => {
    expect(isStrokeOrderPayload(value)).toBe(false);
  });
});

describe("strokeDataPath", () => {
  it("names a character's file by its code point in hexadecimal", () => {
    expect(strokeDataPath("你")).toBe(`${STROKE_DATA_PATH}/4f60.json`);
    expect(strokeDataPath("一")).toBe(`${STROKE_DATA_PATH}/4e00.json`);
  });

  it("handles characters outside the basic plane", () => {
    expect(strokeDataPath("𠀀")).toBe(`${STROKE_DATA_PATH}/20000.json`);
  });

  it("uses only characters that need no escaping in a URL", () => {
    expect(strokeDataPath("龘")).toMatch(/^\/[a-z-]+\/[0-9a-f]+\.json$/);
  });
});
