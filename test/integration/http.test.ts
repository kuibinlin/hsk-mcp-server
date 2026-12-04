// The whole Worker over HTTP: routing, CORS and the MCP endpoint, with the
// real handler and the seeded database. Requests go straight to the Worker's
// fetch function, so no server or network is involved.
//
// The server must keep working for clients on the 2025 revisions of MCP as
// well as the current one, and for clients that run in a browser.

import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { describe, expect, it } from "vitest";
import worker from "../../src/index.js";
import { STROKE_ORDER_VIEW_URI } from "../../src/resources/strokeOrderView.js";
import { MCP_PROTOCOL_VERSION } from "../../src/serverInfo.js";
import { TOOL_COUNT } from "../../src/tools/index.js";
import { openTestDatabase } from "../helpers/d1.js";
import { testEnv } from "../helpers/mcpClient.js";

const ORIGIN = "https://hsk.example.com";
const MCP_URL = `${ORIGIN}/mcp`;
const LAST_2025_REVISION = "2025-11-25";

const env = testEnv(openTestDatabase());
const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;

function send(url: string, init?: RequestInit): Promise<Response> {
  return worker.fetch(new Request(url, init), env, ctx);
}

// ── Raw JSON-RPC, as a client without an SDK would send it ────────────

type RpcReply = {
  status: number;
  result?: Record<string, unknown>;
  error?: { code: number; message: string };
};

/** A reply is either plain JSON or a one-message event stream. */
async function readReply(response: Response): Promise<RpcReply> {
  const text = await response.text();
  const json = text.startsWith("event:") ? (text.match(/^data: (.*)$/m)?.[1] ?? "{}") : text;
  return { status: response.status, ...JSON.parse(json || "{}") };
}

/** A request the way the 2025 revisions send it: no extra headers. */
async function post2025(
  method: string,
  params?: unknown,
  headers: Record<string, string> = {},
): Promise<RpcReply> {
  const response = await send(MCP_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...headers,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  return readReply(response);
}

/** A request the way 2026-07-28 sends it: version and method in headers and _meta. */
function post2026(method: string, params: Record<string, unknown> = {}): Promise<RpcReply> {
  const name = (params.name ?? params.uri) as string | undefined;
  return post2025(
    method,
    {
      ...params,
      _meta: {
        "io.modelcontextprotocol/protocolVersion": MCP_PROTOCOL_VERSION,
        "io.modelcontextprotocol/clientInfo": { name: "raw-test-client", version: "0.0.0" },
        "io.modelcontextprotocol/clientCapabilities": {},
      },
    },
    {
      "mcp-protocol-version": MCP_PROTOCOL_VERSION,
      "mcp-method": method,
      ...(name ? { "mcp-name": name } : {}),
    },
  );
}

function firstText(reply: RpcReply): string {
  const content = reply.result?.content as { text: string }[] | undefined;
  return content?.[0]?.text ?? "";
}

// ── The SDK client, connected to the Worker ───────────────────────────

type Negotiation = "legacy" | "auto" | { pin: string };

async function connect(mode: Negotiation): Promise<Client> {
  const client = new Client(
    { name: "test-client", version: "0.0.0" },
    { versionNegotiation: { mode } },
  );
  const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
    fetch: (url, init) => send(String(url), init),
  });
  await client.connect(transport);
  return client;
}

async function lookup(client: Client, word: string): Promise<string[]> {
  const result = await client.callTool({ name: "hsk_lookup", arguments: { word } });
  const content = result.content as { text: string }[];
  const body = JSON.parse(content[0]?.text ?? "{}") as { results: { simplified: string }[] };
  return body.results.map((w) => w.simplified);
}

describe("clients on the 2025 revisions", () => {
  it("answers a tool call sent with no handshake and no MCP headers", async () => {
    const reply = await post2025("tools/call", { name: "hsk_lookup", arguments: { word: "好" } });

    expect(reply.status).toBe(200);
    expect(JSON.parse(firstText(reply)).results[0].simplified).toBe("好");
  });

  it("lists every tool without the 2026 cache fields", async () => {
    const reply = await post2025("tools/list");

    expect(reply.result?.tools).toHaveLength(TOOL_COUNT);
    expect(reply.result).not.toHaveProperty("ttlMs");
  });

  it("completes the initialize handshake with an SDK client", async () => {
    const client = await connect("legacy");

    expect(client.getNegotiatedProtocolVersion()).toBe(LAST_2025_REVISION);
    expect(client.getServerVersion()?.name).toBe("hsk-mcp");
    expect((await client.listTools()).tools).toHaveLength(TOOL_COUNT);
    expect(await lookup(client, "好")).toEqual(["好"]);
  });
});

describe(`clients on ${MCP_PROTOCOL_VERSION}`, () => {
  it("offers the revision the server advertises", async () => {
    const reply = await post2026("server/discover");

    expect(reply.status).toBe(200);
    expect(reply.result?.supportedVersions).toContain(MCP_PROTOCOL_VERSION);
  });

  it("is chosen by a client that negotiates automatically", async () => {
    const client = await connect("auto");

    expect(client.getNegotiatedProtocolVersion()).toBe(MCP_PROTOCOL_VERSION);
    expect((await client.listTools()).tools).toHaveLength(TOOL_COUNT);
    expect(await lookup(client, "好")).toEqual(["好"]);
  });

  it("serves a client that accepts nothing older", async () => {
    const client = await connect({ pin: MCP_PROTOCOL_VERSION });

    expect(client.getNegotiatedProtocolVersion()).toBe(MCP_PROTOCOL_VERSION);
    expect(await lookup(client, "好")).toEqual(["好"]);
  });

  it("serves resources and prompts", async () => {
    const client = await connect({ pin: MCP_PROTOCOL_VERSION });

    const meta = await client.readResource({ uri: "hsk://meta" });
    const prompts = await client.listPrompts();

    expect(meta.contents).toHaveLength(1);
    expect(prompts.prompts.map((p) => p.name)).toContain("hsk-study-session");
  });

  it("marks list results with the required cache fields", async () => {
    const reply = await post2026("tools/list");

    expect(reply.result?.tools).toHaveLength(TOOL_COUNT);
    expect(reply.result).toMatchObject({ ttlMs: expect.any(Number), cacheScope: "private" });
  });

  it("answers a tool call sent without an SDK", async () => {
    const reply = await post2026("tools/call", { name: "hsk_lookup", arguments: { word: "好" } });

    expect(JSON.parse(firstText(reply)).results[0].simplified).toBe("好");
  });

  it("rejects a request whose method header disagrees with its body", async () => {
    const reply = await post2025(
      "tools/list",
      { _meta: { "io.modelcontextprotocol/protocolVersion": MCP_PROTOCOL_VERSION } },
      { "mcp-protocol-version": MCP_PROTOCOL_VERSION, "mcp-method": "prompts/list" },
    );

    expect(reply.status).toBe(400);
  });
});

describe("the stroke-order view", () => {
  // A host that shows the view makes these three requests, in this order.
  it.each([
    ["the 2025 revisions", post2025],
    [MCP_PROTOCOL_VERSION, post2026],
  ])("is linked, filled and served to a client on %s", async (_revision, post) => {
    const list = await post("tools/list");
    const tools = list.result?.tools as {
      name: string;
      _meta?: { ui?: { resourceUri?: string } };
    }[];
    const tool = tools.find((t) => t.name === "hsk_how_to_write");
    expect(tool?._meta?.ui?.resourceUri).toBe(STROKE_ORDER_VIEW_URI);

    const call = await post("tools/call", {
      name: "hsk_how_to_write",
      arguments: { text: "你好" },
    });
    expect(call.result?.structuredContent).toEqual({ characters: ["你", "好"], omitted: 0 });
    expect(firstText(call)).toContain("你好");

    const read = await post("resources/read", { uri: STROKE_ORDER_VIEW_URI });
    const [view] = read.result?.contents as {
      mimeType: string;
      text: string;
      _meta?: { ui?: { csp?: { connectDomains?: string[] } } };
    }[];
    expect(view?.mimeType).toBe("text/html;profile=mcp-app");
    expect(view?.text).toMatch(/^<!doctype html>/i);
    // The view loads its stroke data from the address the request came to.
    expect(view?._meta?.ui?.csp?.connectDomains).toEqual([ORIGIN]);
    expect(view?.text).toContain(`content="${ORIGIN}"`);
  });
});

describe("errors", () => {
  it("reports an unknown tool as invalid params", async () => {
    const reply = await post2025("tools/call", { name: "hsk_nope", arguments: {} });

    expect(reply.error?.code).toBe(-32602);
  });

  it("reports an unknown resource as invalid params", async () => {
    const reply = await post2025("resources/read", { uri: "hsk://nope" });

    expect(reply.error?.code).toBe(-32602);
  });

  it("returns a tool's own failure as a result the model can read", async () => {
    const reply = await post2025("tools/call", {
      name: "hsk_build_study_set",
      arguments: { level: 1, cursor: "garbage" },
    });

    expect(reply.result?.isError).toBe(true);
    expect(firstText(reply)).toBe("malformed cursor");
  });
});

describe("browser clients", () => {
  it.each([
    "https://claude.ai",
    "https://example.com",
    "http://localhost:6274",
  ])("accepts a request from a page on %s", async (origin) => {
    const reply = await post2025("tools/list", undefined, { origin });

    expect(reply.status).toBe(200);
    expect(reply.result?.tools).toHaveLength(TOOL_COUNT);
  });

  it("adds exactly one set of CORS headers to an MCP response", async () => {
    const response = await send(MCP_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });

    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("lets a preflight through for the headers each revision sends", async () => {
    const response = await send(MCP_URL, { method: "OPTIONS" });
    const allowed = response.headers.get("Access-Control-Allow-Headers") ?? "";

    expect(response.status).toBe(204);
    for (const header of ["content-type", "mcp-protocol-version", "mcp-method", "mcp-name"]) {
      expect(allowed).toContain(header);
    }
  });
});

describe("the endpoint", () => {
  it("has no event stream to open, so GET is not allowed", async () => {
    const response = await send(MCP_URL, { headers: { accept: "text/event-stream" } });

    expect(response.status).toBe(405);
  });

  it("is served on /mcp only", async () => {
    const response = await send(`${MCP_URL}/extra`, { method: "POST" });

    expect(response.status).toBe(404);
  });

  it("is described by /.well-known/mcp.json", async () => {
    const response = await send(`${ORIGIN}/.well-known/mcp.json`);

    expect(await response.json()).toMatchObject({
      url: MCP_URL,
      protocolVersion: MCP_PROTOCOL_VERSION,
      transport: "streamable-http",
    });
  });

  it("refuses requests over the rate limit", async () => {
    const limited = { ...env, RL: { limit: async () => ({ success: false }) } };
    const response = await worker.fetch(new Request(MCP_URL, { method: "POST" }), limited, ctx);

    expect(response.status).toBe(429);
  });
});
