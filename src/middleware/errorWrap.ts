// Last-resort error handler for the /mcp route.
// Catches anything the MCP handler throws and returns a generic JSON-RPC
// -32603 response, so the client never sees a stack trace or a raw 500.
//
// Errors thrown inside a tool do not reach this point: the MCP SDK catches
// them first and returns them to the client as a tool error, message included.

export function withErrorWrap(handler: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    try {
      return await handler(req);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("Unhandled error:", message);

      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          error: { code: -32603, message: "Dataset temporarily unavailable" },
          id: null,
        }),
        { status: 500, headers: { "content-type": "application/json" } },
      );
    }
  };
}
