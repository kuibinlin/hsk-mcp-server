// HMAC-signed pagination cursors.
//
// A cursor is an opaque token holding the offset of the next page and a
// digest of the query it belongs to. The signature means a client can only
// use offsets the server handed out, and only with the query that issued
// them. The server issues a cursor only when more rows exist, so there is
// no separate limit on how far a list can be paged.

export const PAGE_SIZE = 20;

const te = new TextEncoder();
const td = new TextDecoder();

// ── Public API ───────────────────────────────────────────────────────

/** Deterministic fingerprint from query parameters (sorted key=value pairs). */
export function fingerprint(params: Record<string, string | number>): string {
  return Object.keys(params)
    .sort()
    .map((k) => `${k}=${String(params[k])}`)
    .join("&");
}

/** Encode a cursor for the page that starts at `nextOffset`. */
export async function encodeCursor(
  nextOffset: number,
  fp: string,
  secret: string,
): Promise<string> {
  if (!isValidOffset(nextOffset)) throw new RangeError(`invalid cursor offset: ${nextOffset}`);
  // The digest keeps the token short however long the fingerprint is.
  const payload = JSON.stringify({ o: nextOffset, q: await digest(fp) });
  const sig = await hmacSign(payload, secret);
  return `${strToB64(payload)}.${bufToB64(sig)}`;
}

/** Decode a cursor token. Returns the offset. Throws CursorError on any problem. */
export async function decodeCursor(token: string, fp: string, secret: string): Promise<number> {
  const dot = token.indexOf(".");
  if (dot < 1) throw new CursorError("malformed cursor");

  // Not every string is valid base64, so decoding can throw.
  let payload: string;
  try {
    payload = b64ToStr(token.slice(0, dot));
  } catch {
    throw new CursorError("malformed cursor");
  }

  const expectedSig = bufToB64(await hmacSign(payload, secret));
  if (token.slice(dot + 1) !== expectedSig) throw new CursorError("invalid cursor signature");

  // The signature matched, so the payload is one this server wrote.
  const { o, q } = JSON.parse(payload) as { o: number; q: string };
  if (q !== (await digest(fp))) throw new CursorError("cursor does not match current query");
  if (!isValidOffset(o)) throw new CursorError("cursor offset out of range");

  return o;
}

export class CursorError extends Error {
  override name = "CursorError";
}

/**
 * Resolve a cursor token to an offset.
 * Returns 0 when no token is provided (first page).
 * Returns `{ error: string }` on invalid cursors so callers can
 * return an MCP error without a try/catch block.
 */
export async function resolveOffset(
  token: string | undefined,
  fp: string,
  secret: string,
): Promise<number | { error: string }> {
  if (!token) return 0;
  try {
    return await decodeCursor(token, fp, secret);
  } catch (e) {
    if (e instanceof CursorError) return { error: e.message };
    throw e;
  }
}

// ── Internals ────────────────────────────────────────────────────────

/** A cursor always points past the first page, so its offset is a positive whole number. */
function isValidOffset(offset: unknown): offset is number {
  return typeof offset === "number" && Number.isInteger(offset) && offset > 0;
}

/** SHA-256 of the text, as base64. */
async function digest(text: string): Promise<string> {
  return bufToB64(await crypto.subtle.digest("SHA-256", te.encode(text)));
}

async function hmacSign(payload: string, secret: string): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    "raw",
    te.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return crypto.subtle.sign("HMAC", key, te.encode(payload));
}

function strToB64(s: string): string {
  const bytes = te.encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function b64ToStr(b64: string): string {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  return td.decode(bytes);
}

function bufToB64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}
