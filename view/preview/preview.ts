// A stand-in chat host for working on the stroke-order view.
//
// `pnpm dev:view` opens this page. It puts view/strokes/ in a frame, speaks
// the same MCP Apps protocol to it that Claude and ChatGPT do, and sends it
// what the hsk_stroke_order tool would return. Nothing here is deployed.

import {
  AppBridge,
  type McpUiDisplayMode,
  type McpUiHostContext,
  PostMessageTransport,
} from "@modelcontextprotocol/ext-apps/app-bridge";
import { toStrokeOrderPayload } from "../../src/strokeOrderContract.js";

const VIEW_URL = "/strokes/index.html";

const chat = document.getElementById("chat") as HTMLElement;
const form = document.getElementById("send") as HTMLFormElement;
const text = document.getElementById("text") as HTMLInputElement;
const theme = document.getElementById("theme") as HTMLSelectElement;
const width = document.getElementById("width") as HTMLSelectElement;
const mobile = document.getElementById("mobile") as HTMLInputElement;

let bridge: AppBridge | null = null;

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
mobile.addEventListener("change", () => void open());

applyChrome();
void open();
