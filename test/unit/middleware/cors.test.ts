import { describe, expect, it } from "vitest";
import { corsPreflight, withCors } from "../../../src/middleware/cors.js";

describe("corsPreflight", () => {
  it("answers with 204 and no body", async () => {
    const response = corsPreflight();
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
  });

  it("allows any origin and the methods MCP uses", () => {
    const { headers } = corsPreflight();
    expect(headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(headers.get("Access-Control-Allow-Methods")).toBe("GET, POST, OPTIONS");
  });

  it("allows the MCP request headers", () => {
    const allowed = corsPreflight().headers.get("Access-Control-Allow-Headers") ?? "";
    for (const header of [
      "content-type",
      "accept",
      "mcp-protocol-version",
      "mcp-method",
      "mcp-name",
      "mcp-session-id",
    ]) {
      expect(allowed).toContain(header);
    }
  });
});

describe("withCors", () => {
  it("adds the CORS headers", () => {
    const response = withCors(new Response("ok"));
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(response.headers.get("Access-Control-Expose-Headers")).toContain("mcp-session-id");
  });

  it("keeps the status, body and existing headers", async () => {
    const original = new Response('{"a":1}', {
      status: 429,
      headers: { "content-type": "application/json", "retry-after": "60" },
    });

    const response = withCors(original);

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ a: 1 });
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(response.headers.get("retry-after")).toBe("60");
  });

  it("overrides a CORS header the response already had", () => {
    const original = new Response("ok", {
      headers: { "Access-Control-Allow-Origin": "https://example.com" },
    });
    expect(withCors(original).headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
});
