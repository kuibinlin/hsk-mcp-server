import { describe, expect, it } from "vitest";
import { parseCsv } from "../../../scripts/lib/csv.js";

describe("parseCsv", () => {
  it("returns one object per row, keyed by the header", () => {
    expect(parseCsv("word,pinyin\n爱,ài\n八,bā\n")).toEqual([
      { word: "爱", pinyin: "ài" },
      { word: "八", pinyin: "bā" },
    ]);
  });

  it("keeps commas inside a quoted cell", () => {
    expect(parseCsv('word,meaning\n花,"to spend (money, time)"\n')).toEqual([
      { word: "花", meaning: "to spend (money, time)" },
    ]);
  });

  it("reads a doubled quote inside a quoted cell as one quote", () => {
    expect(parseCsv('meaning\n"the ""big"" one"\n')).toEqual([{ meaning: 'the "big" one' }]);
  });

  it("keeps a line break inside a quoted cell", () => {
    expect(parseCsv('meaning\n"one\ntwo"\n')).toEqual([{ meaning: "one\ntwo" }]);
  });

  it("ignores a byte order mark at the start", () => {
    expect(parseCsv("﻿word\n爱\n")).toEqual([{ word: "爱" }]);
  });

  it("reads a last line that has no line break", () => {
    expect(parseCsv("word,pinyin\n爱,ài")).toEqual([{ word: "爱", pinyin: "ài" }]);
  });

  it("keeps empty cells as empty text", () => {
    expect(parseCsv("a,b,c\n1,,\n")).toEqual([{ a: "1", b: "", c: "" }]);
  });

  it("gives empty text for cells missing at the end of a row", () => {
    expect(parseCsv("a,b\n1\n")).toEqual([{ a: "1", b: "" }]);
  });

  it("returns no rows for a file with only a header", () => {
    expect(parseCsv("a,b\n")).toEqual([]);
  });
});
