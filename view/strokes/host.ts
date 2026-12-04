// The connection to the chat host (Claude, ChatGPT, ...), through the MCP
// Apps bridge. This is the only file that talks to the host.
//
// The host sends the tool's result, its theme and how the view is displayed.
// The rest of the view receives those through the handlers below.

import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
  type McpUiHostContext,
} from "@modelcontextprotocol/ext-apps";
import { name, version } from "../../package.json";
import { isStrokeOrderPayload, type StrokeOrderPayload } from "../../src/strokeOrderContract.js";

export interface HostHandlers {
  /** The tool returned characters to show. */
  onCharacters(payload: StrokeOrderPayload): void;
  /** The tool failed, or returned something this view does not understand. `message` may be empty. */
  onProblem(message: string): void;
  /** Colours may have changed. */
  onThemeChange(): void;
  /** The view moved between inline and full screen, or full screen became available. */
  onDisplayChange(display: Display): void;
  /** The host is about to remove the view. */
  onClose(): void;
}

export interface Display {
  fullscreen: boolean;
  /** Whether the host can show the view full screen at all. */
  canFullscreen: boolean;
  /** True on phones and tablets, where drawing inside the scrolling chat is unreliable. */
  mobile: boolean;
}

export interface Host {
  /** Ask the host to show the view full screen, or inline again. Must be called from a button press. */
  setFullscreen(fullscreen: boolean): Promise<void>;
}

export async function connectToHost(handlers: HostHandlers): Promise<Host> {
  const app = new App(
    { name: `${name}-stroke-order`, version },
    { availableDisplayModes: ["inline", "fullscreen"] },
  );

  // Everything the host has told us so far. Updates carry only what changed.
  let context: McpUiHostContext = {};
  const applyContext = (changes: McpUiHostContext) => {
    context = { ...context, ...changes };
    if (changes.theme || changes.styles) {
      applyTheme(changes);
      handlers.onThemeChange();
    }
    applySafeArea(changes);
    handlers.onDisplayChange(displayOf(context));
  };

  // Handlers go in before connecting, so nothing the host sends is missed.
  app.ontoolresult = (result) => {
    if (!result.isError && isStrokeOrderPayload(result.structuredContent)) {
      handlers.onCharacters(result.structuredContent);
      return;
    }
    const text = result.content?.find((block) => block.type === "text");
    handlers.onProblem(text?.type === "text" ? text.text : "");
  };
  // The call was stopped before it returned anything to show.
  app.ontoolcancelled = () => handlers.onProblem("");
  app.onhostcontextchanged = applyContext;
  app.onteardown = () => {
    handlers.onClose();
    return {};
  };

  await app.connect();
  applyContext(app.getHostContext() ?? {});

  return {
    async setFullscreen(fullscreen) {
      const result = await app.requestDisplayMode({ mode: fullscreen ? "fullscreen" : "inline" });
      applyContext({ displayMode: result.mode });
    },
  };
}

function displayOf(context: McpUiHostContext): Display {
  return {
    fullscreen: context.displayMode === "fullscreen",
    canFullscreen: context.availableDisplayModes?.includes("fullscreen") ?? false,
    mobile: context.platform === "mobile",
  };
}

/**
 * Take over the host's light or dark theme and its colours, which
 * styles/tokens.css reads as CSS variables. Without a host theme the page
 * follows the system setting.
 */
function applyTheme(context: McpUiHostContext): void {
  if (context.theme) applyDocumentTheme(context.theme);
  if (context.styles?.variables) applyHostStyleVariables(context.styles.variables);
}

/** Keep clear of notches and system bars; styles/layout.css adds these to the page padding. */
function applySafeArea({ safeAreaInsets }: McpUiHostContext): void {
  if (!safeAreaInsets) return;
  for (const side of ["top", "right", "bottom", "left"] as const) {
    document.documentElement.style.setProperty(`--safe-area-${side}`, `${safeAreaInsets[side]}px`);
  }
}
