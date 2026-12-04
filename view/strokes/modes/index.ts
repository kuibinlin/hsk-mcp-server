import type { Mode, ModeContext } from "./mode.js";
import { PracticeMode } from "./practice.js";
import { WatchMode } from "./watch.js";

/**
 * Every mode, in the order of their tabs. The first one starts when the
 * characters arrive. To add a mode: create its file and add it here.
 */
export function createModes(context: ModeContext): Mode[] {
  return [new WatchMode(context), new PracticeMode(context)];
}
