// The interactive view that hsk_stroke_order opens in the chat.
//
// It is one HTML file, built from view/strokes/ into dist/view/ by
// `pnpm build:view` and bundled into the Worker as text. A host that supports
// MCP Apps reads it from here and shows it next to the tool's result.

import { RESOURCE_MIME_TYPE, registerAppResource } from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/server";
import viewHtml from "../../dist/view/strokes/index.html";
import { STROKE_DATA_ORIGIN } from "../strokeOrderContract.js";

/**
 * The address of the view. hsk_stroke_order points to it.
 *
 * Hosts may keep a copy of a view under its address (ChatGPT does, for up to
 * an hour). Raise the version when the view changes in a way an old copy
 * could not cope with, such as a new shape of StrokeOrderPayload, so hosts
 * fetch the new one. Changes to looks alone do not need it.
 */
export const STROKE_ORDER_VIEW_URI = "ui://hsk/stroke-order/v1.html";

const DESCRIPTION =
  "Interactive stroke-order view for hsk_stroke_order: animation, pause, replay and writing practice.";

/** How the host should frame and sandbox the view. */
const VIEW_SETTINGS = {
  // The view may only reach the site that serves the stroke data.
  csp: { connectDomains: [STROKE_DATA_ORIGIN] },
  // The host draws the card around the view, so it matches other views.
  // Stated because hosts differ when it is left out.
  prefersBorder: true,
};

export function registerStrokeOrderView(server: McpServer): void {
  registerAppResource(
    server,
    "stroke-order-view",
    STROKE_ORDER_VIEW_URI,
    { description: DESCRIPTION, _meta: { ui: VIEW_SETTINGS } },
    async () => ({
      contents: [
        {
          uri: STROKE_ORDER_VIEW_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: viewHtml,
          _meta: { ui: VIEW_SETTINGS },
        },
      ],
    }),
  );
}
