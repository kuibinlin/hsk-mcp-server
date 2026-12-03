// What a tool receives from the outside world.
//
// mcp.ts builds one ToolContext per request and hands it to every tool, so
// tools hold no global state. A new dependency is added here once, not as an
// extra parameter on every tool.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ResponseMeta } from "../../response.js";

export interface ToolContext {
  db: D1Database;
  /** Signs and verifies pagination cursors. */
  cursorSecret: string;
  /** Attached to every successful response as `_meta`. */
  meta: ResponseMeta;
}

/** The signature every tool file exports as `register`. */
export type RegisterTool = (server: McpServer, ctx: ToolContext) => void;
