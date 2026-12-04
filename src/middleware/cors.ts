// CORS headers for every response, so MCP clients that run in a browser can
// call the server from any website.

// Request headers a browser client may send. A header missing from this list
// makes the browser block the request before it is sent.
const ALLOW_HEADERS = [
  "content-type",
  "accept",
  "authorization",
  "mcp-protocol-version",
  // Required on every request by the 2026-07-28 revision.
  "mcp-method",
  "mcp-name",
  // Sent by some clients on the 2025 revisions.
  "mcp-session-id",
].join(", ");

const BASE_CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": ALLOW_HEADERS,
  "Access-Control-Expose-Headers": "mcp-session-id, mcp-protocol-version",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
};

export function corsPreflight(): Response {
  return new Response(null, { status: 204, headers: BASE_CORS });
}

export function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(BASE_CORS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
