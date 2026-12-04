// A stand-in chat host for working on the stroke-order view.
//
// `pnpm dev:view` opens this page. It puts view/strokes/ in a frame, speaks
// the same MCP Apps protocol to it that Claude and ChatGPT do, and sends it
// what the hsk_stroke_order tool would return. Nothing here is deployed.

import {
  AppBridge,
  type McpUiDisplayMode,
  type McpUiHostContext,
  type McpUiStyles,
  PostMessageTransport,
} from "@modelcontextprotocol/ext-apps/app-bridge";
import { toStrokeOrderPayload } from "../../src/strokeOrderContract.js";

const VIEW_URL = "/strokes/index.html";

const chat = document.getElementById("chat") as HTMLElement;
const form = document.getElementById("send") as HTMLFormElement;
const text = document.getElementById("text") as HTMLInputElement;
const theme = document.getElementById("theme") as HTMLSelectElement;
const palette = document.getElementById("palette") as HTMLSelectElement;
const width = document.getElementById("width") as HTMLSelectElement;
const mobile = document.getElementById("mobile") as HTMLInputElement;

let bridge: AppBridge | null = null;

/**
 * A made-up warm palette, in the variable names hosts use, to check that the
 * view takes on a host's colours. The card colours in preview.css match it.
 */
const WARM_PALETTE: Partial<McpUiStyles> = {
  "--color-text-primary": "light-dark(#2b2620, #f4efe6)",
  "--color-text-secondary": "light-dark(#7a7164, #b3a999)",
  "--color-background-primary": "light-dark(#fbf8f1, #2b2925)",
  "--color-border-primary": "light-dark(#e3dccd, #4d4840)",
  "--color-text-info": "light-dark(#b4572a, #f0a070)",
  "--color-text-success": "light-dark(#3f7d3a, #8fcf86)",
  "--color-text-danger": "light-dark(#b93a2c, #ff8f7d)",
};

/** What the tool returns for `input`, the way src/tools/strokeOrder.ts builds it. */
function toolResult(input: string) {
  const payload = toStrokeOrderPayload(input);
  if (payload.characters.length === 0) {
    const message = "No Chinese characters found in the text.";
    return { content: [{ type: "text" as const, text: message }], isError: true };
  }
  return {
    content: [{ type: "text" as const, text: `Stroke order for ${payload.characters.join("")}.` }],
    structuredContent: { ...payload },
  };
}

function hostContext(displayMode: McpUiDisplayMode = "inline"): McpUiHostContext {
  return {
    theme: theme.value === "dark" ? "dark" : "light",
    platform: mobile.checked ? "mobile" : "web",
    displayMode,
    availableDisplayModes: ["inline", "fullscreen"],
    containerDimensions: { maxHeight: 6000 },
    // A real host sends every variable; the sample sends the ones the view reads.
    ...(palette.value === "warm" ? { styles: { variables: WARM_PALETTE as McpUiStyles } } : {}),
  };
}

/** Load a fresh copy of the view and send it the result for the text in the box. */
async function open(): Promise<void> {
  await bridge?.close();

  const frame = document.createElement("iframe");
  chat.replaceChildren(frame);
  const view = frame.contentWindow;
  if (!view) return;

  const host = new AppBridge(
    null,
    { name: "preview-host", version: "0.0.0" },
    {},
    { hostContext: hostContext() },
  );
  bridge = host;

  host.oninitialized = () => {
    void host.sendToolResult(toolResult(text.value));
  };
  host.onsizechange = ({ height }) => {
    // Full screen has a fixed height; only an inline view sets its own.
    if (height !== undefined && frame.dataset.display !== "fullscreen") {
      frame.style.height = `${height}px`;
    }
  };
  host.onrequestdisplaymode = async ({ mode }) => {
    const granted: McpUiDisplayMode = mode === "fullscreen" ? "fullscreen" : "inline";
    frame.dataset.display = granted;
    if (granted === "fullscreen") frame.style.height = "";
    return { mode: granted };
  };

  // Listen before the view loads, so its first message is not missed.
  await host.connect(new PostMessageTransport(view, view));
  frame.src = VIEW_URL;
}

function applyChrome(): void {
  document.body.dataset.theme = theme.value;
  document.body.dataset.palette = palette.value;
  chat.style.width = `${width.value}px`;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  void open();
});
theme.addEventListener("change", () => {
  applyChrome();
  void bridge?.sendHostContextChange({ theme: hostContext().theme });
});
width.addEventListener("change", applyChrome);
// A view keeps the colours it was given, so a new palette needs a fresh view.
palette.addEventListener("change", () => {
  applyChrome();
  void open();
});
mobile.addEventListener("change", () => void open());

applyChrome();
void open();
