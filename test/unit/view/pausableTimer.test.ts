import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PausableTimer } from "../../../view/strokes/pausableTimer.js";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

/** Start a wait and report whether it has finished. */
function startWait(timer: PausableTimer, milliseconds: number) {
  const state = { finished: false };
  void timer.wait(milliseconds).then(() => {
    state.finished = true;
  });
  return state;
}

describe("PausableTimer", () => {
  it("finishes after the time given, and not before", async () => {
    const wait = startWait(new PausableTimer(), 1000);

    await vi.advanceTimersByTimeAsync(999);
    expect(wait.finished).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(wait.finished).toBe(true);
  });

  it("does not count time spent paused", async () => {
    const timer = new PausableTimer();
    const wait = startWait(timer, 1000);

    await vi.advanceTimersByTimeAsync(400);
    timer.pause();
    await vi.advanceTimersByTimeAsync(5000);
    expect(wait.finished).toBe(false);

    timer.resume();
    await vi.advanceTimersByTimeAsync(599);
    expect(wait.finished).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(wait.finished).toBe(true);
  });

  it("can be paused and resumed more than once", async () => {
    const timer = new PausableTimer();
    const wait = startWait(timer, 300);

    for (let round = 0; round < 2; round++) {
      await vi.advanceTimersByTimeAsync(100);
      timer.pause();
      timer.pause();
      await vi.advanceTimersByTimeAsync(1000);
      timer.resume();
      timer.resume();
    }
    expect(wait.finished).toBe(false);

    await vi.advanceTimersByTimeAsync(100);
    expect(wait.finished).toBe(true);
  });

  it("ends the wait at once when cancelled", async () => {
    const timer = new PausableTimer();
    const wait = startWait(timer, 1000);

    timer.cancel();
    await vi.advanceTimersByTimeAsync(0);

    expect(wait.finished).toBe(true);
  });

  it("ends a paused wait when cancelled, and does not restart it on resume", async () => {
    const timer = new PausableTimer();
    const wait = startWait(timer, 1000);
    timer.pause();

    timer.cancel();
    timer.resume();
    await vi.advanceTimersByTimeAsync(0);

    expect(wait.finished).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("drops the wait in progress when a new one starts", async () => {
    const timer = new PausableTimer();
    const first = startWait(timer, 1000);
    const second = startWait(timer, 500);

    await vi.advanceTimersByTimeAsync(0);
    expect(first.finished).toBe(true);
    expect(second.finished).toBe(false);

    await vi.advanceTimersByTimeAsync(500);
    expect(second.finished).toBe(true);
  });

  it("ignores pause, resume and cancel when nothing is waiting", () => {
    const timer = new PausableTimer();

    timer.pause();
    timer.resume();
    timer.cancel();

    expect(vi.getTimerCount()).toBe(0);
  });
});
