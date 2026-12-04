// Watch mode: the characters are drawn one after another.

import { config } from "../config.js";
import { type ButtonFace, button, setFace } from "../dom.js";
import { PausableTimer } from "../pausableTimer.js";
import type { ShowOutcome } from "../stage.js";
import { strings } from "../strings.js";
import type { Mode, ModeContext, StartReason } from "./mode.js";

/**
 * - `still`: a character is shown whole, and nothing moves until Play.
 * - `playing`: drawing, or waiting between two characters.
 * - `paused`: held in the middle of either.
 * - `finished`: the last character has been drawn.
 */
type State = "still" | "playing" | "paused" | "finished";

/** People who ask their system for less motion are not shown an animation they did not start. */
const prefersLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export class WatchMode implements Mode {
  readonly id = "watch";
  readonly label = strings.watch.label;
  readonly needsFullscreenOnMobile = false;

  private readonly playButton = button(
    { label: strings.watch.play, icon: "play" },
    () => this.togglePlay(),
    "button button--primary",
  );
  private readonly replayButton = button({ label: strings.watch.replay, icon: "restart" }, () =>
    this.replay(),
  );
  readonly controls = [this.playButton, this.replayButton];

  private readonly gap = new PausableTimer();
  private state: State = "still";
  /**
   * Goes up each time playback is started again or stopped. A playback loop
   * remembers the number it started with and ends when it no longer matches.
   */
  private playback = 0;

  constructor(private readonly context: ModeContext) {
    this.setState("still");
  }

  start(reason: StartReason): void {
    const startedByUser = reason === "user";
    if (startedByUser || (config.watch.autoplay && !prefersLessMotion())) void this.play();
    else void this.showStill();
  }

  stop(): void {
    this.playback++;
    this.gap.cancel();
    this.context.stage.halt();
  }

  /** Draw from the current character to the last one. */
  private async play(): Promise<void> {
    const { sequence, stage, feedback } = this.context;
    const playback = ++this.playback;
    this.gap.cancel();
    this.setState("playing");

    while (true) {
      feedback.clear();
      const outcome = await stage.show(sequence.current, { outline: true });
      if (playback !== this.playback) return;

      if (outcome === "ready") {
        feedback.show(strings.watch.caption(sequence.current, stage.strokeCount));
        const reachedTheEnd = await stage.animate();
        if (playback !== this.playback || !reachedTheEnd) return;
      } else {
        this.explain(outcome);
      }

      sequence.markDone();
      if (sequence.isLast) break;

      await this.gap.wait(
        outcome === "ready" ? config.watch.delayBetweenCharacters : config.skippedCharacterDelay,
      );
      if (playback !== this.playback) return;
      sequence.next();
    }

    this.setState("finished");
  }

  /** Show the current character whole, without moving. */
  private async showStill(): Promise<void> {
    const { sequence, stage, feedback } = this.context;
    const playback = ++this.playback;
    this.gap.cancel();
    this.setState("still");

    feedback.clear();
    const outcome = await stage.show(sequence.current, { outline: true });
    if (playback !== this.playback) return;

    if (outcome === "ready") {
      feedback.show(strings.watch.caption(sequence.current, stage.strokeCount));
      stage.reveal();
    } else {
      this.explain(outcome);
    }
  }

  private togglePlay(): void {
    const { stage } = this.context;
    if (this.state === "playing") {
      stage.pause();
      this.gap.pause();
      this.setState("paused");
    } else if (this.state === "paused") {
      stage.resume();
      this.gap.resume();
      this.setState("playing");
    } else if (this.state === "still") {
      void this.play();
    }
  }

  private replay(): void {
    this.context.sequence.restart();
    void this.play();
  }

  /** Say why the current character is not drawn. */
  private explain(outcome: ShowOutcome): void {
    const { sequence, feedback } = this.context;
    if (outcome === "missing") feedback.show(strings.noStrokeData(sequence.current));
    else if (outcome === "unavailable") feedback.show(strings.strokeDataUnavailable, "wrong");
  }

  private setState(state: State): void {
    this.state = state;
    const faces: Record<State, ButtonFace> = {
      still: { label: strings.watch.play, icon: "play" },
      playing: { label: strings.watch.pause, icon: "pause" },
      paused: { label: strings.watch.resume, icon: "play" },
      finished: { label: strings.watch.pause, icon: "pause" },
    };
    setFace(this.playButton, faces[state]);
    // Nothing is left to pause once the last character is drawn; Replay starts over.
    this.playButton.disabled = state === "finished";
  }
}
