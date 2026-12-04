// What every mode of the view has in common.
//
// A mode is one way of using the drawing area: watching, practising. Each is
// one file in this folder. To add a mode, write its file and add it to the
// list in index.ts; nothing else changes.

import type { Feedback } from "../feedback.js";
import type { Sequence } from "../sequence.js";
import type { Stage } from "../stage.js";

/** What a mode works with. All modes share the same sequence, stage and feedback line. */
export interface ModeContext {
  sequence: Sequence;
  stage: Stage;
  feedback: Feedback;
}

/**
 * Why a mode is being started:
 * - `arrival`: the characters have just arrived, and nobody pressed anything.
 * - `user`: the user chose the mode or a character.
 */
export type StartReason = "arrival" | "user";

export interface Mode {
  /** Short name used in the page, such as `watch`. */
  readonly id: string;
  /** The text on the mode's tab. */
  readonly label: string;
  /** The mode's own buttons, shown under the drawing while the mode is active. */
  readonly controls: readonly HTMLElement[];
  /**
   * True if the user draws with a finger in this mode. On phones the chat
   * scrolls under the finger, so the view asks for full screen first.
   */
  readonly needsFullscreenOnMobile: boolean;
  /** Begin, or begin again, at the sequence's current character. */
  start(reason: StartReason): void;
  /** Stop everything the mode started. */
  stop(): void;
}
