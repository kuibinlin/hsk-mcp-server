// Facts about the server that more than one file needs, defined once.
// The version comes from package.json, so a release only has to change it there.

import { version } from "../package.json";

export const SERVER_NAME = "hsk-mcp";
export const SERVER_VERSION = version;

/** The path the MCP endpoint is served on. */
export const MCP_PATH = "/mcp";

/**
 * The newest MCP protocol revision this server speaks. Clients on the older
 * 2025 revisions are served as well.
 *
 * The SDK decides what is actually spoken; this constant is what the server
 * advertises in /.well-known/mcp.json. An integration test compares the two,
 * so it cannot go stale after an SDK upgrade.
 */
export const MCP_PROTOCOL_VERSION = "2026-07-28";
