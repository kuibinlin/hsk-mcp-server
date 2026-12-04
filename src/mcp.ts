// Serves the MCP server over Streamable HTTP.
// What the server contains is defined in server.ts.

import { createMcpHandler } from "agents/mcp/server";
import { buildServer } from "./server.js";
import { MCP_PATH } from "./serverInfo.js";
import type { Env } from "./types.js";

export function handleMcp(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const { origin } = new URL(request.url);

  // The handler is stateless: it calls the factory to build a server for
  // every request, and keeps nothing between requests.
  const handler = createMcpHandler(() => buildServer(env, origin), {
    route: MCP_PATH,

    // index.ts adds the CORS headers, the same ones for every route.
    corsOptions: false,

    // By default the handler refuses browser requests from other websites.
    // That protects servers that hold logins or private data. This one is
    // public and read-only, with nothing a website could gain by calling it
    // from a visitor's browser, so web-based MCP clients are allowed.
    allowedOriginHostnames: "*",
  });
  return handler(request, env, ctx);
}
