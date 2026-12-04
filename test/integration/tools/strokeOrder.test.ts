// The stroke-order tool and the view it opens, called through a real MCP client.

import type { Client } from "@modelcontextprotocol/client";
import { beforeAll, describe, expect, it } from "vitest";
import { STROKE_ORDER_VIEW_URI } from "../../../src/resources/strokeOrderView.js";
import {
  isStrokeOrderPayload,
  MAX_STROKE_CHARACTERS,
  STROKE_DATA_PATH,
} from "../../../src/strokeOrderContract.js";
import { openTestDatabase } from "../../helpers/d1.js";
import { connectTestClient, TEST_ORIGIN } from "../../helpers/mcpClient.js";

/** The MIME type that marks a resource as an MCP Apps view. */
const VIEW_MIME_TYPE = "text/html;profile=mcp-app";

let client: Client;

beforeAll(async () => {
  client = await connectTestClient(openTestDatabase());
});

async function strokeOrder(text: unknown) {
  const result = await client.callTool({ name: "hsk_how_to_write", arguments: { text } });
  const content = result.content as { type: string; text: string }[];
  return {
    isError: result.isError === true,
    text: content[0]?.text ?? "",
    payload: result.structuredContent,
  };
}

async function describeTool() {
  const { tools } = await client.listTools();
  const tool = tools.find((t) => t.name === "hsk_how_to_write");
  if (!tool) throw new Error("hsk_how_to_write is not listed");
  return tool;
}

async function readView() {
  const { contents } = await client.readResource({ uri: STROKE_ORDER_VIEW_URI });
  return contents[0] as { uri: string; mimeType?: string; text: string; _meta?: unknown };
}

describe("hsk_how_to_write", () => {
  it("sends the characters to the view as structured content", async () => {
    const { isError, payload } = await strokeOrder("你好");

    expect(isError).toBe(false);
    expect(payload).toEqual({ characters: ["你", "好"], omitted: 0 });
    expect(isStrokeOrderPayload(payload)).toBe(true);
  });

  it("tells the model what is shown, in text", async () => {
    const { text } = await strokeOrder("你好");

    expect(text).toContain("Stroke order for 你好 (2 characters)");
    expect(text).toContain("interactive view");
  });

  it("counts a single character in the singular", async () => {
    expect((await strokeOrder("好")).text).toContain("好 (1 character)");
  });

  it("picks the characters out of a sentence", async () => {
    const { payload } = await strokeOrder("How do I write 学习 and 中文?");

    expect(payload).toMatchObject({ characters: ["学", "习", "中", "文"] });
  });

  it("works for characters that are not in the HSK lists", async () => {
    const { isError, payload } = await strokeOrder("龘");

    expect(isError).toBe(false);
    expect(payload).toMatchObject({ characters: ["龘"] });
  });

  it("shows at most the limit and says how many were left out", async () => {
    const { text, payload } = await strokeOrder("好".repeat(MAX_STROKE_CHARACTERS + 3));

    expect(payload).toMatchObject({ omitted: 3 });
    expect((payload as { characters: string[] }).characters).toHaveLength(MAX_STROKE_CHARACTERS);
    expect(text).toContain(`first ${MAX_STROKE_CHARACTERS} characters`);
    expect(text).toContain("3 more were left out");
  });

  it("returns an error when the text has no Chinese characters", async () => {
    const { isError, text, payload } = await strokeOrder("hello");

    expect(isError).toBe(true);
    expect(text).toContain("No Chinese characters");
    expect(payload).toBeUndefined();
  });

  it.each([
    ["missing text", undefined],
    ["empty text", ""],
    ["text that is too long", "好".repeat(501)],
    ["a number", 42],
  ])("rejects %s", async (_name, text) => {
    const result = await strokeOrder(text);

    expect(result.isError).toBe(true);
    expect(result.text).toContain("text");
  });

  it('says when to use it, in words that do not depend on "stroke"', async () => {
    const tool = await describeTool();

    expect(tool.title).toBe("How to write Chinese characters");
    expect(tool.description).toContain("how to write a Chinese character or word");
    expect(tool.description).toContain("stroke order");
    expect(tool.description).toContain('does not need to say "stroke"');
  });

  it("says what it is not for", async () => {
    const { description } = await describeTool();

    expect(description).toContain("Not for composing or translating text");
  });

  it("points to the view under both the current and the older metadata key", async () => {
    const tool = await describeTool();

    expect(tool._meta).toMatchObject({
      ui: { resourceUri: STROKE_ORDER_VIEW_URI },
      "ui/resourceUri": STROKE_ORDER_VIEW_URI,
    });
  });

  it("declares the shape of its structured content", async () => {
    const tool = await describeTool();

    expect(tool.outputSchema).toMatchObject({
      type: "object",
      properties: { characters: { type: "array" }, omitted: { type: "integer" } },
    });
  });

  it("is the only tool that opens a view", async () => {
    const { tools } = await client.listTools();
    const withView = tools.filter((t) => t._meta && "ui" in t._meta);

    expect(withView.map((t) => t.name)).toEqual(["hsk_how_to_write"]);
  });
});

describe("the stroke-order view", () => {
  it("is listed as an MCP Apps view at a versioned address", async () => {
    const { resources } = await client.listResources();
    const listed = resources.find((r) => r.uri === STROKE_ORDER_VIEW_URI);

    expect(STROKE_ORDER_VIEW_URI).toMatch(/^ui:\/\/hsk\/stroke-order\/v\d+\.html$/);
    expect(listed?.mimeType).toBe(VIEW_MIME_TYPE);
    expect(listed?.description).toBeTruthy();
  });

  it("is served as one HTML document", async () => {
    const view = await readView();

    expect(view.uri).toBe(STROKE_ORDER_VIEW_URI);
    expect(view.mimeType).toBe(VIEW_MIME_TYPE);
    expect(view.text).toMatch(/^<!doctype html>/i);
    expect(view.text).toContain('id="stage"');
  });

  it("carries its scripts and styles inside the document", async () => {
    const { text } = await readView();

    expect(text).toContain("<style");
    expect(text).not.toMatch(/<script[^>]+\ssrc=/i);
    expect(text).not.toMatch(/<link[^>]+rel="stylesheet"/i);
  });

  it("may reach the server it came from and nothing else", async () => {
    const view = await readView();

    expect(view._meta).toEqual({
      ui: { csp: { connectDomains: [TEST_ORIGIN] }, prefersBorder: true },
    });
  });

  it("is told the server's address, to load its stroke data from", async () => {
    const { text } = await readView();

    expect(text).toContain(`<meta name="stroke-data-origin" content="${TEST_ORIGIN}" />`);
    expect(text.match(/<meta name="stroke-data-origin"/g)).toHaveLength(1);
    expect(text).toContain(STROKE_DATA_PATH);
  });

  it("carries the licence notices of the libraries built into it", async () => {
    const { text } = await readView();
    const notices = text.slice(text.lastIndexOf("<!--"));

    expect(notices).toContain("This page includes the open-source software listed below.");
    expect(notices).toMatch(/^hanzi-writer \d+\.\d+\.\d+ \(MIT\)$/m);
    expect(notices).toContain("Copyright (c) 2014 David Chanin");
    expect(notices).toMatch(/^@modelcontextprotocol\/ext-apps \d+\.\d+\.\d+ \(MIT\)$/m);
    expect(notices).toMatch(/^zod \d+\.\d+\.\d+ \(MIT\)$/m);
    // The comment is closed, and the page still ends as a page.
    expect(notices).toMatch(/-->\s*<\/body>\s*<\/html>\s*$/);
  });

  it("does not set a sandbox domain, which each host wants in its own form", async () => {
    const view = await readView();

    expect(JSON.stringify(view._meta)).not.toContain('domain"');
  });
});
