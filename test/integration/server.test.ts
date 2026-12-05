// What the server announces to a client: identity, instructions, tool list
// and prompts.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Client } from "@modelcontextprotocol/client";
import { beforeAll, describe, expect, it } from "vitest";
import { REPO_ROOT } from "../../scripts/lib/dataset.js";
import { FORM_COUNT, formatCount, HEADWORD_COUNT } from "../../src/datasetInfo.js";
import { SERVER_VERSION } from "../../src/serverInfo.js";
import { TOOL_COUNT } from "../../src/tools/index.js";
import { openTestDatabase } from "../helpers/d1.js";
import { connectTestClient } from "../helpers/mcpClient.js";

const PAGINATED_TOOLS = [
  "hsk_search_meaning",
  "hsk_words_by_radical",
  "hsk_polyphones",
  "hsk_homophones",
  "hsk_build_study_set",
  "hsk_suggest_next",
];

let client: Client;

beforeAll(async () => {
  client = await connectTestClient(openTestDatabase());
});

describe("server identity", () => {
  it("reports its name and the package version", () => {
    expect(client.getServerVersion()).toMatchObject({ name: "hsk-mcp", version: SERVER_VERSION });
    expect(SERVER_VERSION).toMatch(/^\d+\.\d+\.\d+/);
  });
});

describe("unknown names", () => {
  it("rejects a call to a tool that does not exist", async () => {
    await expect(client.callTool({ name: "hsk_nope", arguments: {} })).rejects.toMatchObject({
      code: -32602,
    });
  });
});

describe("instructions", () => {
  it("state the real tool count and dataset size", () => {
    const instructions = client.getInstructions() ?? "";

    expect(instructions).toContain(`${TOOL_COUNT} read-only tools`);
    expect(instructions).toContain(`${formatCount(FORM_COUNT)} entries`);
    expect(instructions).toContain(`${formatCount(HEADWORD_COUNT)} different words`);
  });

  it("mention every tool by name", async () => {
    const instructions = client.getInstructions() ?? "";
    const { tools } = await client.listTools();

    for (const tool of tools) {
      expect(instructions, `${tool.name} is missing from the routing guide`).toContain(tool.name);
    }
  });
});

describe("tool list", () => {
  it("exposes every registered tool, in a stable order", async () => {
    const { tools } = await client.listTools();

    expect(tools).toHaveLength(TOOL_COUNT);
    expect(tools.map((t) => t.name)).toEqual([
      "hsk_lookup",
      "hsk_frequency",
      "hsk_convert_script",
      "hsk_classifier",
      "hsk_convert_characters",
      "hsk_search_meaning",
      "hsk_words_by_radical",
      "hsk_polyphones",
      "hsk_homophones",
      "hsk_build_study_set",
      "hsk_suggest_next",
      "hsk_compare",
      "hsk_how_to_write",
    ]);
  });

  it("gives every tool a title, a description and read-only annotations", async () => {
    const { tools } = await client.listTools();

    for (const tool of tools) {
      expect(tool.title, tool.name).toBeTruthy();
      expect(tool.description?.length, tool.name).toBeGreaterThan(40);
      expect(tool.annotations, tool.name).toMatchObject({
        readOnlyHint: true,
        destructiveHint: false,
      });
    }
  });

  it("uses only characters every client accepts in tool names", async () => {
    const { tools } = await client.listTools();

    for (const tool of tools) expect(tool.name).toMatch(/^hsk_[a-z_]+$/);
  });

  it("describes every input parameter", async () => {
    const { tools } = await client.listTools();

    for (const tool of tools) {
      const properties = (tool.inputSchema.properties ?? {}) as Record<
        string,
        { description?: string }
      >;
      for (const [name, schema] of Object.entries(properties)) {
        expect(schema.description, `${tool.name}.${name}`).toBeTruthy();
      }
    }
  });

  it("gives exactly the paginated tools an optional cursor", async () => {
    const { tools } = await client.listTools();
    const withCursor = tools.filter((t) => "cursor" in (t.inputSchema.properties ?? {}));

    expect(withCursor.map((t) => t.name).sort()).toEqual([...PAGINATED_TOOLS].sort());
    for (const tool of withCursor) expect(tool.inputSchema.required ?? []).not.toContain("cursor");
  });
});

describe("prompts", () => {
  it("lists both prompts", async () => {
    const { prompts } = await client.listPrompts();

    expect(prompts.map((p) => p.name).sort()).toEqual(["hsk-study-session", "hsk-word-deep-dive"]);
  });

  it("fills the level into the study session prompt", async () => {
    const prompt = await client.getPrompt({ name: "hsk-study-session", arguments: { level: "3" } });
    const text = (prompt.messages[0]?.content as { text: string }).text;

    expect(text).toContain("HSK level 3");
    expect(text).toContain("hsk_build_study_set");
  });

  it("fills the word into the deep dive prompt", async () => {
    const prompt = await client.getPrompt({
      name: "hsk-word-deep-dive",
      arguments: { word: "翻译" },
    });
    const text = (prompt.messages[0]?.content as { text: string }).text;

    expect(text).toContain('"翻译"');
    for (const tool of ["hsk_lookup", "hsk_convert_script", "hsk_classifier", "hsk_homophones"]) {
      expect(text).toContain(tool);
    }
  });

  it("names only tools that exist", async () => {
    const toolNames = new Set((await client.listTools()).tools.map((t) => t.name));
    const { prompts } = await client.listPrompts();

    for (const { name } of prompts) {
      const prompt = await client.getPrompt({ name, arguments: { level: "1", word: "好" } });
      const text = (prompt.messages[0]?.content as { text: string }).text;
      for (const mentioned of text.match(/hsk_[a-z_]+/g) ?? []) {
        expect(toolNames, `${name} mentions ${mentioned}`).toContain(mentioned);
      }
    }
  });
});

describe("landing page", () => {
  it("shows every tool once, in the order the server lists them", async () => {
    const page = readFileSync(join(REPO_ROOT, "public/index.html"), "utf8");
    const shown = [...page.matchAll(/data-tool="([^"]+)"/g)].map(([, name]) => name);
    const { tools } = await client.listTools();

    expect(shown).toEqual(tools.map((tool) => tool.name));
  });
});
