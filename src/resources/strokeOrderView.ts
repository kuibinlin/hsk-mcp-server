// The interactive view that hsk_how_to_write opens in the chat.
//
// It is one HTML file, built from view/strokes/ into dist/view/ by
// `pnpm build:view` and bundled into the Worker as text. A host that supports
// MCP Apps reads it from here and shows it next to the tool's result.

import { RESOURCE_MIME_TYPE, registerAppResource } from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/server";
import viewHtml from "../../dist/view/strokes/index.html";
import { STROKE_DATA_ORIGIN_META } from "../strokeOrderContract.js";

/**
 * The address of the view. hsk_how_to_write points to it.
 *
 * Hosts may keep a copy of a view under its address (ChatGPT does, for up to
 * an hour). Raise the version when the view changes in a way an old copy
 * could not cope with, such as a new shape of StrokeOrderPayload or a new
 * place to load stroke data from, so hosts fetch the new one. Changes to
 * looks alone do not need it.
 */
export const STROKE_ORDER_VIEW_URI = "ui://hsk/stroke-order/v2.html";

const DESCRIPTION =
  "Interactive view for hsk_how_to_write: draws each character stroke by stroke, with pause, replay and writing practice.";

/** How the host should frame and sandbox the view. */
function viewSettings(origin: string) {
  return {
    // The view may only reach this server, which serves the stroke data.
    csp: { connectDomains: [origin] },
    // The host draws the card around the view, so it matches other views.
    // Stated because hosts differ when it is left out.
    prefersBorder: true,
  };
}

/**
 * The view's HTML, with a meta tag that names this server. The view runs on
 * the host's own site, so it cannot tell where its stroke data is otherwise.
 */
function viewDocument(origin: string): string {
  // An origin is a scheme, a host and a port, so it needs no escaping.
  const tag = `<meta name="${STROKE_DATA_ORIGIN_META}" content="${origin}" />`;
  return viewHtml.replace("<head>", `<head>\n    ${tag}`);
}

/**
 * @param origin This server's own address, such as `https://example.com`.
 */
export function registerStrokeOrderView(server: McpServer, origin: string): void {
  const settings = viewSettings(origin);

  registerAppResource(
    server,
    "stroke-order-view",
    STROKE_ORDER_VIEW_URI,
    { description: DESCRIPTION, _meta: { ui: settings } },
    async () => ({
      contents: [
        {
          uri: STROKE_ORDER_VIEW_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: viewDocument(origin),
          _meta: { ui: settings },
        },
      ],
    }),
  );
}
