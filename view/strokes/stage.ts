// The drawing area: one character at a time, animated or practised.
//
// This is the only file that touches Hanzi Writer. The rest of the view asks
// the stage to show, animate or quiz a character and does not know how.

import HanziWriter from "hanzi-writer";
import { config } from "./config.js";
import { readColor } from "./cssColor.js";
import { loadStrokeData, type StrokeData } from "./strokeData.js";

/**
 * What became of a request to show a character:
 * - `ready`: it is on the stage.
 * - `missing`: the data set does not have it.
 * - `unavailable`: its data could not be downloaded.
 * - `replaced`: another character was requested before this one arrived.
 */
export type ShowOutcome = "ready" | "missing" | "unavailable" | "replaced";

export interface StrokeProgress {
  /** The stroke just drawn, counted from 1. */
  stroke: number;
  /** How many strokes the character has. */
  total: number;
  /** Wrong tries on this stroke so far. */
  misses: number;
}

export interface PracticeHandlers {
  onCorrect(progress: StrokeProgress): void;
  onMistake(progress: StrokeProgress): void;
  /** The last stroke was drawn. `mistakes` counts wrong tries over the whole character. */
  onComplete(mistakes: number): void;
}

/** Each colour Hanzi Writer draws with, and the CSS variable it comes from (styles/tokens.css). */
const COLORS = {
  strokeColor: { variable: "--stroke-color", fallback: "#1f1f1f" },
  outlineColor: { variable: "--stroke-outline-color", fallback: "#d9d9d9" },
  drawingColor: { variable: "--stroke-drawing-color", fallback: "#1f1f1f" },
  highlightColor: { variable: "--stroke-hint-color", fallback: "#2f6fed" },
  highlightCompleteColor: { variable: "--stroke-complete-color", fallback: "#1a7f37" },
} as const;

type ColorName = keyof typeof COLORS;

function currentColors(): Record<ColorName, string> {
  const colors = {} as Record<ColorName, string>;
  for (const name of Object.keys(COLORS) as ColorName[]) {
    colors[name] = readColor(COLORS[name].variable, COLORS[name].fallback);
  }
  return colors;
}

export class Stage {
  private readonly writer: HanziWriter;
  /** Stroke data of the character being shown, handed to Hanzi Writer when it asks. */
  private data: StrokeData | null = null;
  /** Counts requests to show a character, so a slow download cannot overwrite a newer one. */
  private requests = 0;
  /** The stroke the learner has to draw next, counted from 0. */
  private nextStroke = 0;

  /**
   * @param frame The element around the drawing. Its `data-state` tells the
   *   stylesheet what to show: `loading`, `ready` (the drawing) or `missing`
   *   (the character cannot be drawn).
   * @param drawing The SVG element Hanzi Writer draws into.
   */
  constructor(
    private readonly frame: HTMLElement,
    drawing: SVGSVGElement,
  ) {
    const { size, padding } = config.stage;
    // The drawing keeps its own coordinates and CSS scales it to the frame,
    // so the stage needs no code for resizing.
    drawing.setAttribute("viewBox", `0 0 ${size} ${size}`);

    this.writer = new HanziWriter(drawing as unknown as HTMLElement, {
      width: size,
      height: size,
      padding,
      // Start empty: `animate` draws the strokes, `reveal` shows them at once.
      showCharacter: false,
      charDataLoader: () => this.data ?? undefined,
      strokeAnimationSpeed: config.watch.strokeSpeed,
      delayBetweenStrokes: config.watch.delayBetweenStrokes,
      drawingWidth: config.practice.drawingWidth,
      ...currentColors(),
    });
    this.frame.dataset.state = "loading";
  }

  /**
   * Put a character on the stage with none of its strokes drawn yet. Whatever
   * the stage was doing stops first.
   */
  async show(character: string, options: { outline: boolean }): Promise<ShowOutcome> {
    const request = ++this.requests;
    this.halt();

    const result = await loadStrokeData(character);
    if (request !== this.requests) return "replaced";

    if (result.status !== "ok") {
      this.frame.dataset.state = "missing";
      return result.status;
    }

    this.data = result.data;
    await this.writer.setCharacter(character);
    if (request !== this.requests) return "replaced";

    const now = { duration: 0 };
    // `reveal` leaves Hanzi Writer set to show new characters whole; undo that.
    void this.writer.hideCharacter(now);
    void (options.outline ? this.writer.showOutline(now) : this.writer.hideOutline(now));
    this.frame.dataset.state = "ready";
    return "ready";
  }

  /** How many strokes the character on the stage has. */
  get strokeCount(): number {
    return this.data?.strokes.length ?? 0;
  }

  /** Draw the character stroke by stroke. Resolves to false if it was stopped before the end. */
  async animate(): Promise<boolean> {
    const result = await this.writer.animateCharacter();
    return result?.canceled === false;
  }

  /** Show the whole character at once, without animation. */
  reveal(): void {
    void this.writer.showCharacter({ duration: 0 });
  }

  pause(): void {
    void this.writer.pauseAnimation();
  }

  resume(): void {
    void this.writer.resumeAnimation();
  }

  /** Let the learner draw the character, and report each stroke. */
  practise(handlers: PracticeHandlers): void {
    const total = this.strokeCount;
    this.nextStroke = 0;

    void this.writer.quiz({
      leniency: config.practice.leniency,
      showHintAfterMisses: config.practice.missesBeforeHint,
      highlightOnComplete: true,
      onCorrectStroke: ({ strokeNum, mistakesOnStroke }) => {
        this.nextStroke = strokeNum + 1;
        handlers.onCorrect({ stroke: strokeNum + 1, total, misses: mistakesOnStroke });
      },
      onMistake: ({ strokeNum, mistakesOnStroke }) => {
        handlers.onMistake({ stroke: strokeNum + 1, total, misses: mistakesOnStroke });
      },
      onComplete: ({ totalMistakes }) => handlers.onComplete(totalMistakes),
    });
  }

  /** Flash the stroke the learner has to draw next. */
  hint(): void {
    void this.writer.highlightStroke(this.nextStroke);
  }

  /** Stop any animation or practice and wipe the strokes drawn so far. */
  halt(): void {
    this.writer.cancelQuiz();
    // Hiding the character is what ends a running animation: `animate` then
    // resolves to false. Hanzi Writer has no call that only cancels.
    void this.writer.hideCharacter({ duration: 0 });
  }

  /** Read the colours from the stylesheet again, after the theme changed. */
  refreshColors(): void {
    const colors = currentColors();
    for (const name of Object.keys(colors) as ColorName[]) {
      void this.writer.updateColor(name, colors[name], { duration: 0 });
    }
  }
}
