// Builds the MCP server: instructions, tools, resources and prompts.
//
// This file has no Cloudflare-specific imports, so tests can build the same
// server the Worker serves. The HTTP side lives in mcp.ts.

import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { FORM_COUNT, formatCount, HEADWORD_COUNT } from "./datasetInfo.js";
import { registerLevelLists } from "./resources/levelLists.js";
import { registerMeta } from "./resources/meta.js";
import { registerStrokeOrderView } from "./resources/strokeOrderView.js";
import { SERVER_NAME, SERVER_VERSION } from "./serverInfo.js";
import { registerTools, TOOL_COUNT } from "./tools/index.js";
import type { ToolContext } from "./tools/shared/context.js";
import type { Env } from "./types.js";

const DEV_CURSOR_SECRET = "hsk-mcp-dev-cursor-key";

const SERVER_INSTRUCTIONS = [
  "You are connected to the HSK Chinese Vocabulary MCP server.",
  `It provides ${TOOL_COUNT} read-only tools covering the ${formatCount(FORM_COUNT)} entries of the official HSK 3.0 syllabus (${formatCount(HEADWORD_COUNT)} different words): levels 1-6, and level 7 for the 7-9 band.`,
  "",
  "Tool routing guide:",
  "- For word lookup by characters or pinyin: hsk_lookup",
  "- For how common a word is: hsk_frequency",
  "- For transcription systems (pinyin, Wade-Giles, Bopomofo, Romatzyh): hsk_convert_script",
  "- For simplified ↔ traditional conversion: hsk_convert_characters",
  "- For measure words: hsk_classifier",
  "- For English meaning search: hsk_search_meaning",
  "- For radical-based search: hsk_words_by_radical",
  "- For words with multiple readings: hsk_polyphones",
  "- For same-sound words: hsk_homophones",
  "- For level word lists, by frequency or in syllabus order: hsk_build_study_set",
  "- For personalized suggestions: hsk_suggest_next (pass known words to exclude them)",
  "- For side-by-side word comparison: hsk_compare",
  '- For how to write a character or word by hand, writing practice, and stroke order: hsk_how_to_write (opens an interactive view that draws each stroke; use it even when the user does not say "stroke")',
  "",
  "The word tools return structured JSON with pinyin, part of speech, meanings (English), frequency rank, and HSK levels.",
  "In results, `level` is a word's HSK 3.0 level (7 means the 7-9 band). `levels` lists every level it is taught at; for most words that is one.",
  "`forms` holds the word's syllabus entries: one per reading or part of speech, each with its own level, meanings and measure words.",
  "`frequency_zipf` is on the Zipf scale: a higher number means a more common word. `frequency_rank` 1 is the most common.",
  "Paginated tools return 20 results per page. Pass the next_cursor value to fetch more.",
  "Present results in a clear format — tables work well for study sets and comparisons.",
].join("\n");

/**
 * Build a server with every tool, resource and prompt registered.
 * A new one is built for each request (see mcp.ts).
 *
 * @param origin The address the server is reached at, such as
 *   `https://example.com`. The stroke-order view loads its stroke data from it.
 */
export function buildServer(env: Env, origin: string): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    {
      capabilities: { tools: {}, resources: {}, prompts: {} },
      instructions: SERVER_INSTRUCTIONS,
    },
  );

  const toolContext: ToolContext = {
    db: env.DB,
    cursorSecret: env.CURSOR_SECRET ?? DEV_CURSOR_SECRET,
    meta: { dataset_version: env.DATASET_VERSION },
  };

  registerTools(server, toolContext);
  registerMeta(server, env.DB, env);
  registerLevelLists(server, env.DB);
  registerStrokeOrderView(server, origin);
  registerPrompts(server);

  return server;
}

function registerPrompts(server: McpServer): void {
  server.registerPrompt(
    "hsk-study-session",
    {
      title: "HSK study session",
      description:
        "Start a guided HSK study session. Builds a study set for your level, " +
        "lets you exclude words you already know, and presents vocabulary as a structured table.",
      argsSchema: z.object({
        level: z.string().describe("HSK level (1-7). Example: '3'."),
      }),
    },
    ({ level }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              `I want to study HSK level ${level} vocabulary.`,
              "Use hsk_build_study_set to get the word list.",
              "Present results as a markdown table with columns: Word, Pinyin, Part of Speech, Meaning, Frequency Rank.",
              "After showing the first page, ask if I want to see more or if there are words I already know to exclude.",
            ].join("\n"),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    "hsk-word-deep-dive",
    {
      title: "Deep dive into a word",
      description:
        "Get comprehensive details about a Chinese word: all transcription systems, " +
        "frequency rank, part of speech, classifiers, and homophones.",
      argsSchema: z.object({
        word: z.string().describe("Chinese word to explore. Example: '翻译'."),
      }),
    },
    ({ word }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              `I want to deeply explore the word "${word}".`,
              "1. Use hsk_lookup to get full details (meanings, part of speech, HSK level, frequency).",
              "2. Use hsk_convert_script to show all transcription systems.",
              "3. Use hsk_classifier to check if it has a measure word.",
              "4. Use hsk_homophones to find words with the same pinyin.",
              "Present everything in a clear, organized format.",
            ].join("\n"),
          },
        },
      ],
    }),
  );
}
