// Start-up for the stroke-order view: finds the parts of the page, connects
// to the chat host, and hands the characters it sends to the modes.

import type { StrokeOrderPayload } from "../../src/strokeOrderContract.js";
import { button, byId, setIconFace } from "./dom.js";
import { Feedback } from "./feedback.js";
import { connectToHost, type Display, type Host } from "./host.js";
import { createModes } from "./modes/index.js";
import type { Mode, StartReason } from "./modes/mode.js";
import { ProgressStrip } from "./progressStrip.js";
import { fadeScrollEdges } from "./scrollFade.js";
import { Sequence } from "./sequence.js";
import { Stage } from "./stage.js";
import { strings } from "./strings.js";
import { preloadStrokeData } from "./strokeData.js";

const page = {
  notice: byId("notice"),
  app: byId("app"),
  tabs: byId("modes"),
  position: byId("position"),
  fullscreen: byId<HTMLButtonElement>("fullscreen"),
  frame: byId("stage"),
  drawing: byId<SVGSVGElement>("drawing"),
  placeholder: byId("placeholder"),
  feedback: byId("feedback"),
  controls: byId("controls"),
  strip: byId("strip"),
  note: byId("note"),
};

const stage = new Stage(page.frame, page.drawing);
const feedback = new Feedback(page.feedback, page.frame);

let host: Host | null = null;
let display: Display = { fullscreen: false, canFullscreen: false, mobile: false };
let activeMode: Mode | null = null;

/** Replace the view with a line of text. */
function showNotice(text: string): void {
  activeMode?.stop();
  activeMode = null;
  page.app.hidden = true;
  page.notice.hidden = false;
  page.notice.textContent = text;
}

/** Set the view up for a new list of characters and start the first mode. */
function showCharacters({ characters, omitted }: StrokeOrderPayload): void {
  if (characters.length === 0) {
    showNotice(strings.noCharacters);
    return;
  }
  activeMode?.stop();
  preloadStrokeData(characters);

  const sequence = new Sequence(characters);
  const modes = createModes({ sequence, stage, feedback });

  const describeCurrent = () => {
    page.position.textContent = strings.position(sequence.index + 1, sequence.length);
    page.placeholder.textContent = sequence.current;
    page.drawing.setAttribute("aria-label", strings.drawingLabel(sequence.current));
  };
  sequence.onChange(describeCurrent);
  describeCurrent();
  page.position.hidden = sequence.length < 2;

  new ProgressStrip(page.strip, sequence, (index) => {
    sequence.goTo(index);
    activeMode?.start("user");
  });

  const tabs = modes.map((mode) =>
    button({ label: mode.label }, () => activate(mode, "user"), "tab"),
  );
  page.tabs.replaceChildren(...tabs);

  function activate(mode: Mode, reason: StartReason): void {
    activeMode?.stop();
    activeMode = mode;
    tabs.forEach((tab, index) => {
      tab.setAttribute("aria-pressed", String(modes[index] === mode));
    });
    page.controls.replaceChildren(...mode.controls);
    page.app.dataset.mode = mode.id;
    if (reason === "user" && mode.needsFullscreenOnMobile && display.mobile) {
      setFullscreen(true);
    }
    mode.start(reason);
  }

  page.note.textContent = omitted > 0 ? strings.omitted(characters.length, omitted) : "";
  page.note.hidden = omitted === 0;
  page.notice.hidden = true;
  page.app.hidden = false;

  const [firstMode] = modes;
  if (firstMode) activate(firstMode, "arrival");
}

/** Ask the host for full screen or back. Hosts may refuse; the view then stays as it is. */
function setFullscreen(fullscreen: boolean): void {
  if (!host || !display.canFullscreen || display.fullscreen === fullscreen) return;
  host.setFullscreen(fullscreen).catch(() => {});
}

function showDisplay(next: Display): void {
  display = next;
  document.documentElement.dataset.display = next.fullscreen ? "fullscreen" : "inline";
  page.fullscreen.hidden = !next.canFullscreen;
  setIconFace(
    page.fullscreen,
    next.fullscreen
      ? { label: strings.exitFullscreen, icon: "collapse" }
      : { label: strings.enterFullscreen, icon: "expand" },
  );
}

page.tabs.setAttribute("aria-label", strings.modes);
page.strip.setAttribute("aria-label", strings.characters);
fadeScrollEdges(page.strip);
page.fullscreen.addEventListener("click", () => setFullscreen(!display.fullscreen));
showNotice(strings.loading);

connectToHost({
  onCharacters: showCharacters,
  onProblem: (message) => showNotice(message || strings.unexpectedResult),
  onThemeChange: () => stage.refreshColors(),
  onDisplayChange: showDisplay,
  onClose: () => activeMode?.stop(),
})
  .then((connected) => {
    host = connected;
  })
  .catch(() => showNotice(strings.unexpectedResult));
