// Serves the MCP server over Streamable HTTP on /mcp.
// What the server contains is defined in server.ts.

import { createMcpHandler } from "agents/mcp";
import { buildServer } from "./server.js";
import type { Env } from "./types.js";

export function handleMcp(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  // Fresh server + handler per request — reuse triggers "already connected" error.
  const handler = createMcpHandler(buildServer(env), { route: "/mcp" });
  return handler(request, env, ctx);
}
