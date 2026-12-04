// The line of text under the drawing, and the matching tint of the frame.
//
// Colours for each tone are in styles/tokens.css.

export type Tone = "neutral" | "correct" | "wrong";

export class Feedback {
  /**
   * @param line The element that shows the text.
   * @param frame The element around the drawing, tinted to match the tone.
   */
  constructor(
    private readonly line: HTMLElement,
    private readonly frame: HTMLElement,
  ) {}

  show(text: string, tone: Tone = "neutral"): void {
    this.line.textContent = text;
    this.line.dataset.tone = tone;
    this.frame.dataset.tone = tone;
  }

  clear(): void {
    this.show("");
  }
}
