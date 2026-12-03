import { describe, expect, it } from "vitest";
import {
  CursorError,
  decodeCursor,
  encodeCursor,
  fingerprint,
  resolveOffset,
} from "../../src/cursor.js";

const SECRET = "test-secret-key";

const mustEncode = (offset: number, fp: string) => encodeCursor(offset, fp, SECRET);

describe("fingerprint", () => {
  it("sorts keys and joins as key=value pairs", () => {
    expect(fingerprint({ b: 2, a: "x" })).toBe("a=x&b=2");
  });

  it("is deterministic regardless of insertion order", () => {
    const a = fingerprint({ radical: "女", level: 1 });
    const b = fingerprint({ level: 1, radical: "女" });
    expect(a).toBe(b);
  });

  it("handles single param", () => {
    expect(fingerprint({ q: "hello" })).toBe("q=hello");
  });
});

describe("encodeCursor / decodeCursor round-trip", () => {
  it("round-trips offset and fingerprint", async () => {
    const fp = fingerprint({ query: "eat", level: 3 });
    const token = await mustEncode(20, fp);
    expect(await decodeCursor(token, fp, SECRET)).toBe(20);
  });

  it("works with non-ASCII fingerprint values", async () => {
    const fp = fingerprint({ radical: "女" });
    const token = await mustEncode(40, fp);
    expect(await decodeCursor(token, fp, SECRET)).toBe(40);
  });

  it("works far into a long list", async () => {
    const fp = fingerprint({ level: 7 });
    const token = await mustEncode(5600, fp);
    expect(await decodeCursor(token, fp, SECRET)).toBe(5600);
  });

  it("stays the same length however long the fingerprint is", async () => {
    const short = await mustEncode(20, fingerprint({ known: "好" }));
    const long = await mustEncode(20, fingerprint({ known: "好,".repeat(5000) }));
    expect(long).toHaveLength(short.length);
  });
});

describe("encodeCursor offsets", () => {
  const fp = fingerprint({ q: "test" });

  // A cursor points at a later page, so these offsets can only come from a
  // mistake in the calling code.
  it.each([0, -1, 1.5, Number.NaN])("refuses to encode offset %s", async (offset) => {
    await expect(encodeCursor(offset, fp, SECRET)).rejects.toThrow(RangeError);
  });
});

describe("decodeCursor validation", () => {
  it("rejects tampered payload", async () => {
    const fp = fingerprint({ q: "test" });
    const token = await mustEncode(20, fp);
    const dot = token.indexOf(".");
    const tampered = `X${token.slice(1, dot)}${token.slice(dot)}`;
    await expect(decodeCursor(tampered, fp, SECRET)).rejects.toThrow(CursorError);
  });

  it("rejects wrong secret", async () => {
    const fp = fingerprint({ q: "test" });
    const token = await mustEncode(20, fp);
    await expect(decodeCursor(token, fp, "wrong-secret")).rejects.toThrow(CursorError);
  });

  it("rejects mismatched fingerprint", async () => {
    const fp1 = fingerprint({ radical: "女" });
    const fp2 = fingerprint({ radical: "水" });
    const token = await mustEncode(20, fp1);
    await expect(decodeCursor(token, fp2, SECRET)).rejects.toThrow("does not match");
  });

  it("rejects malformed token (no dot)", async () => {
    const fp = fingerprint({ q: "test" });
    await expect(decodeCursor("nodothere", fp, SECRET)).rejects.toThrow("malformed");
  });

  it("rejects empty string", async () => {
    const fp = fingerprint({ q: "test" });
    await expect(decodeCursor("", fp, SECRET)).rejects.toThrow("malformed");
  });

  it("rejects a token that is not valid base64", async () => {
    const fp = fingerprint({ q: "test" });
    const decoding = decodeCursor("not base64!.sig", fp, SECRET);

    await expect(decoding).rejects.toThrow(CursorError);
    await expect(decoding).rejects.toThrow("malformed");
  });
});

describe("resolveOffset", () => {
  it("returns 0 when token is undefined", async () => {
    const fp = fingerprint({ q: "test" });
    expect(await resolveOffset(undefined, fp, SECRET)).toBe(0);
  });

  it("returns offset for a valid token", async () => {
    const fp = fingerprint({ q: "test" });
    const token = await mustEncode(40, fp);
    expect(await resolveOffset(token, fp, SECRET)).toBe(40);
  });

  it("returns an error object for a token with a bad signature", async () => {
    const fp = fingerprint({ q: "test" });
    const result = await resolveOffset("bad.token", fp, SECRET);
    expect(result).toEqual({ error: "invalid cursor signature" });
  });

  it("returns an error object for a mismatched fingerprint", async () => {
    const fp1 = fingerprint({ q: "a" });
    const fp2 = fingerprint({ q: "b" });
    const token = await mustEncode(20, fp1);
    const result = await resolveOffset(token, fp2, SECRET);
    expect(result).toEqual({ error: "cursor does not match current query" });
  });

  it("returns an error object for a token that is not valid base64", async () => {
    const fp = fingerprint({ q: "test" });
    expect(await resolveOffset("not base64!.sig", fp, SECRET)).toEqual({
      error: "malformed cursor",
    });
  });

  it("returns an error object for a token without a signature", async () => {
    const fp = fingerprint({ q: "test" });
    expect(await resolveOffset("nodothere", fp, SECRET)).toEqual({ error: "malformed cursor" });
  });
});
