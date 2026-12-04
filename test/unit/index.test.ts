// Routing in src/index.ts, with the MCP handler replaced by a stub.
// test/integration/http.test.ts sends requests through the real handler.

import { beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../../src/index.js";
import { handleMcp } from "../../src/mcp.js";
import { MCP_PROTOCOL_VERSION } from "../../src/serverInfo.js";
import { TOOL_COUNT } from "../../src/tools/index.js";
import type { Env } from "../../src/types.js";

vi.mock("../../src/mcp.js", () => ({ handleMcp: vi.fn() }));

const ORIGIN = "https://hsk.example.com";
const CTX = {} as ExecutionContext;

function makeEnv(options: { rateLimited?: boolean } = {}) {
  const limit = vi.fn(async () => ({ success: !options.rateLimited }));
  return { env: { RL: { limit } } as unknown as Env, limit };
}

function send(path: string, init: RequestInit = {}, env = makeEnv().env): Promise<Response> {
  return worker.fetch(new Request(`${ORIGIN}${path}`, init), env, CTX);
}

beforeEach(() => {
  vi.mocked(handleMcp).mockReset();
  vi.mocked(handleMcp).mockResolvedValue(new Response("mcp-response", { status: 200 }));
});

describe("CORS", () => {
  it("answers any OPTIONS request as a preflight", async () => {
    const response = await send("/mcp", { method: "OPTIONS" });

    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(handleMcp).not.toHaveBeenCalled();
  });

  it.each([
    "/healthz",
    "/.well-known/mcp.json",
    "/mcp",
    "/nope",
  ])("adds CORS headers to %s", async (path) => {
    const response = await send(path);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
});

describe("GET /healthz", () => {
  it("reports ok", async () => {
    const response = await send("/healthz");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it("is not rate limited", async () => {
    const { env, limit } = makeEnv({ rateLimited: true });

    expect((await send("/healthz", {}, env)).status).toBe(200);
    expect(limit).not.toHaveBeenCalled();
  });
});

describe("GET /.well-known/mcp.json", () => {
  it("describes the server and points at /mcp on the same origin", async () => {
    const response = await send("/.well-known/mcp.json");
    const body = (await response.json()) as Record<string, string>;

    expect(response.status).toBe(200);
    expect(body.name).toBe("hsk-mcp");
    expect(body.url).toBe(`${ORIGIN}/mcp`);
    expect(body.transport).toBe("streamable-http");
    expect(body.protocolVersion).toBe(MCP_PROTOCOL_VERSION);
  });

  it("states the real number of tools", async () => {
    const body = (await (await send("/.well-known/mcp.json")).json()) as Record<string, string>;
    expect(body.description).toContain(`${TOOL_COUNT} tutor-oriented tools`);
  });
});

describe("/mcp", () => {
  it("hands the request to the MCP handler", async () => {
    const response = await send("/mcp", { method: "POST" });

    expect(handleMcp).toHaveBeenCalledOnce();
    expect(await response.text()).toBe("mcp-response");
  });

  it("returns 429 without calling the handler when rate limited", async () => {
    const { env } = makeEnv({ rateLimited: true });

    const response = await send("/mcp", { method: "POST" }, env);

    expect(response.status).toBe(429);
    expect(handleMcp).not.toHaveBeenCalled();
  });

  it("returns a JSON-RPC error when the handler throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(handleMcp).mockRejectedValue(new Error("boom"));

    const response = await send("/mcp", { method: "POST" });

    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ error: { code: -32603 } });
  });
});

describe("unknown paths", () => {
  it.each([
    "/",
    "/nope",
    "/mcpx",
    "/mcp/anything",
    "/.well-known/mcp/server-card.json",
  ])("returns 404 for %s", async (path) => {
    const response = await send(path);

    expect(response.status).toBe(404);
    expect(handleMcp).not.toHaveBeenCalled();
  });
});
