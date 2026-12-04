// The characters being shown and which one is current.
//
// Plain data with no drawing: the modes move through it, and the progress
// strip redraws whenever it changes.

export class Sequence {
  private readonly done = new Set<number>();
  private readonly listeners: (() => void)[] = [];
  private position = 0;

  constructor(readonly characters: readonly string[]) {}

  get length(): number {
    return this.characters.length;
  }

  /** Position of the current character, counted from 0. */
  get index(): number {
    return this.position;
  }

  /** The current character. Empty when there are no characters. */
  get current(): string {
    return this.characters[this.position] ?? "";
  }

  get isLast(): boolean {
    return this.position >= this.length - 1;
  }

  /** Make another character current. Returns false, and changes nothing, if there is none at `index`. */
  goTo(index: number): boolean {
    if (!Number.isInteger(index) || index < 0 || index >= this.length) return false;
    this.position = index;
    this.notify();
    return true;
  }

  /** Move to the next character. Returns false on the last one. */
  next(): boolean {
    return this.goTo(this.position + 1);
  }

  /** Record that the current character was watched or practised to the end. */
  markDone(): void {
    this.done.add(this.position);
    this.notify();
  }

  isDone(index: number): boolean {
    return this.done.has(index);
  }

  /** Go back to the first character with nothing marked done. */
  restart(): void {
    this.done.clear();
    this.position = 0;
    this.notify();
  }

  /** Call `listener` whenever the current character or a done mark changes. */
  onChange(listener: () => void): void {
    this.listeners.push(listener);
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}
