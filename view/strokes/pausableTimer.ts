// A wait that can be paused, resumed and cancelled.
//
// Used for the gaps between characters, so that Pause also holds a gap and
// a jump to another character can drop it.

export class PausableTimer {
  private handle: ReturnType<typeof setTimeout> | null = null;
  private finish: (() => void) | null = null;
  private remaining = 0;
  private startedAt = 0;

  /**
   * Wait for `milliseconds`, not counting time spent paused. Starting a new
   * wait cancels the one in progress.
   *
   * The promise also resolves when the wait is cancelled, so the caller must
   * check afterwards whether it should still go on.
   */
  wait(milliseconds: number): Promise<void> {
    this.cancel();
    return new Promise((resolve) => {
      this.finish = resolve;
      this.remaining = milliseconds;
      this.run();
    });
  }

  pause(): void {
    if (this.handle === null) return;
    clearTimeout(this.handle);
    this.handle = null;
    this.remaining = Math.max(0, this.remaining - (Date.now() - this.startedAt));
  }

  resume(): void {
    if (this.finish !== null && this.handle === null) this.run();
  }

  cancel(): void {
    if (this.handle !== null) clearTimeout(this.handle);
    this.handle = null;
    this.end();
  }

  private run(): void {
    this.startedAt = Date.now();
    this.handle = setTimeout(() => {
      this.handle = null;
      this.end();
    }, this.remaining);
  }

  private end(): void {
    const finish = this.finish;
    this.finish = null;
    finish?.();
  }
}
