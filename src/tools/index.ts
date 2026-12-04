import type { McpServer } from "@modelcontextprotocol/server";
import { register as buildStudySet } from "./buildStudySet.js";
import { register as classifierFor } from "./classifierFor.js";
import { register as compareWords } from "./compareWords.js";
import { register as convertCharacters } from "./convertCharacters.js";
import { register as convertScript } from "./convertScript.js";
import { register as frequencyRank } from "./frequencyRank.js";
import { register as homophoneDrill } from "./homophoneDrill.js";
import { register as hskDiff } from "./hskDiff.js";
import { register as lookupWord } from "./lookupWord.js";
import { register as polyphones } from "./polyphones.js";
import { register as searchMeaning } from "./searchMeaning.js";
import type { RegisterTool, ToolContext } from "./shared/context.js";
import { register as strokeOrder } from "./strokeOrder.js";
import { register as suggestNextWords } from "./suggestNextWords.js";
import { register as wordsByRadical } from "./wordsByRadical.js";

/**
 * Every tool the server exposes, in the order clients list them.
 * To add a tool: create its file, export `register`, and add it here.
 */
const TOOLS: RegisterTool[] = [
  // Lookup
  lookupWord,
  frequencyRank,
  convertScript,
  classifierFor,
  convertCharacters,

  // Search and filter (paginated)
  searchMeaning,
  wordsByRadical,
  polyphones,
  homophoneDrill,

  // Study (paginated)
  buildStudySet,
  suggestNextWords,

  // Comparison
  compareWords,
  hskDiff,

  // Writing (opens an interactive view)
  strokeOrder,
];

/** Number of tools, for text that mentions it. Each `register` adds exactly one. */
export const TOOL_COUNT = TOOLS.length;

export function registerTools(server: McpServer, ctx: ToolContext): void {
  for (const register of TOOLS) register(server, ctx);
}
