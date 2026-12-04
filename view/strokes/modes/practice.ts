// Practice mode: the learner draws each character and is told, stroke by
// stroke, whether it was right.

import { config } from "../config.js";
import { button, setFace } from "../dom.js";
import { PausableTimer } from "../pausableTimer.js";
import { strings } from "../strings.js";
import type { Mode, ModeContext } from "./mode.js";

export class PracticeMode implements Mode {
  readonly id = "practice";
  readonly label = strings.practice.label;
  readonly needsFullscreenOnMobile = true;

  private readonly hintButton = button({ label: strings.practice.hint, icon: "hint" }, () =>
    this.context.stage.hint(),
  );
  private readonly restartButton = button(
    { label: strings.practice.restart, icon: "restart" },
    () => this.restart(),
  );
  readonly controls = [this.hintButton, this.restartButton];

  private readonly gap = new PausableTimer();
  /** Wrong tries for each character finished so far, by its position. */
  private readonly mistakes = new Map<number, number>();
  /** True once the last character is finished, until practice starts again. */
  private finished = false;
  /**
   * Goes up each time a character is started or practice is stopped. Work
   * that began before then compares its number and gives up.
   */
  private attempt = 0;

  constructor(private readonly context: ModeContext) {
    this.setDrawing(false);
  }

  start(): void {
    void this.practise();
  }

  stop(): void {
    this.attempt++;
    this.gap.cancel();
    this.context.stage.halt();
  }

  /** Set the current character up for drawing. */
  private async practise(): Promise<void> {
    const { sequence, stage, feedback } = this.context;
    const attempt = ++this.attempt;
    const position = sequence.index;
    const character = sequence.current;
    this.gap.cancel();
    this.finished = false;
    this.setDrawing(false);

    feedback.clear();
    const outcome = await stage.show(character, { outline: config.practice.showOutline });
    if (attempt !== this.attempt) return;

    if (outcome !== "ready") {
      if (outcome === "missing") feedback.show(strings.noStrokeData(character));
      else feedback.show(strings.strokeDataUnavailable, "wrong");
      void this.moveOnAfter(config.skippedCharacterDelay, attempt);
      return;
    }

    this.setDrawing(true);
    stage.practise({
      onCorrect: ({ stroke, total }) => {
        feedback.show(strings.practice.correct(stroke, total), "correct");
      },
      onMistake: ({ misses }) => {
        const { missesBeforeHint } = config.practice;
        const hintShown = missesBeforeHint !== false && misses >= missesBeforeHint;
        feedback.show(hintShown ? strings.practice.wrongWithHint : strings.practice.wrong, "wrong");
      },
      onComplete: (mistakes) => {
        this.mistakes.set(position, mistakes);
        this.setDrawing(false);
        sequence.markDone();
        feedback.show(strings.practice.characterDone(character, mistakes), "correct");
        void this.moveOnAfter(config.practice.delayBetweenCharacters, attempt);
      },
    });
    feedback.show(strings.practice.begin(stage.strokeCount));
  }

  /** After a pause, go to the next character, or sum up if this was the last. */
  private async moveOnAfter(milliseconds: number, attempt: number): Promise<void> {
    const { sequence } = this.context;
    if (!sequence.isLast) {
      await this.gap.wait(milliseconds);
      if (attempt !== this.attempt) return;
      sequence.next();
      void this.practise();
      return;
    }

    if (this.mistakes.size > 0) {
      await this.gap.wait(milliseconds);
      if (attempt !== this.attempt) return;
      this.showSummary();
    }
    this.finished = true;
    this.setDrawing(false);
  }

  private showSummary(): void {
    let total = 0;
    for (const count of this.mistakes.values()) total += count;
    this.context.feedback.show(strings.practice.summary(this.mistakes.size, total), "correct");
  }

  /** Start the current character over or, once everything is finished, the whole practice. */
  private restart(): void {
    if (this.finished) {
      this.mistakes.clear();
      this.context.sequence.restart();
    }
    void this.practise();
  }

  /** Set the buttons for whether the learner can draw right now. */
  private setDrawing(drawing: boolean): void {
    this.hintButton.disabled = !drawing;
    setFace(this.restartButton, {
      label: this.finished ? strings.practice.again : strings.practice.restart,
      icon: "restart",
    });
  }
}
