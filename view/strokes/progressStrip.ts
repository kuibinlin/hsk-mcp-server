// The row of small characters under the drawing: where you are, what is
// done, and a way to jump to any character.

import type { Sequence } from "./sequence.js";
import { strings } from "./strings.js";

export class ProgressStrip {
  private readonly buttons: HTMLButtonElement[];

  /**
   * @param container Emptied and filled with one button per character.
   * @param onSelect Called with the position of a character when it is pressed.
   */
  constructor(
    container: HTMLElement,
    private readonly sequence: Sequence,
    onSelect: (index: number) => void,
  ) {
    this.buttons = sequence.characters.map((character, index) => {
      const element = document.createElement("button");
      element.type = "button";
      element.className = "strip__item";
      element.lang = "zh";
      element.textContent = character;
      element.setAttribute("aria-label", strings.characterLabel(character, index + 1));
      element.addEventListener("click", () => onSelect(index));
      return element;
    });
    container.replaceChildren(...this.buttons);
    // One character needs no way to move between characters.
    container.hidden = sequence.length < 2;

    sequence.onChange(() => this.update());
    this.update();
  }

  private update(): void {
    this.buttons.forEach((element, index) => {
      const isCurrent = index === this.sequence.index;
      element.toggleAttribute("aria-current", isCurrent);
      element.dataset.done = String(this.sequence.isDone(index));
      if (isCurrent) element.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  }
}
