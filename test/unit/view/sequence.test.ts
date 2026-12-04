import { describe, expect, it, vi } from "vitest";
import { Sequence } from "../../../view/strokes/sequence.js";

describe("Sequence", () => {
  it("starts at the first character", () => {
    const sequence = new Sequence(["你", "好"]);

    expect(sequence.index).toBe(0);
    expect(sequence.current).toBe("你");
    expect(sequence.length).toBe(2);
    expect(sequence.isLast).toBe(false);
  });

  it("moves forward one character at a time and stops on the last", () => {
    const sequence = new Sequence(["你", "好"]);

    expect(sequence.next()).toBe(true);
    expect(sequence.current).toBe("好");
    expect(sequence.isLast).toBe(true);
    expect(sequence.next()).toBe(false);
    expect(sequence.current).toBe("好");
  });

  it("jumps to any character", () => {
    const sequence = new Sequence(["一", "二", "三"]);

    expect(sequence.goTo(2)).toBe(true);
    expect(sequence.current).toBe("三");
  });

  it.each([-1, 3, 1.5, Number.NaN])("refuses to jump to position %s", (index) => {
    const sequence = new Sequence(["一", "二", "三"]);
    sequence.goTo(1);

    expect(sequence.goTo(index)).toBe(false);
    expect(sequence.index).toBe(1);
  });

  it("treats a single character as the last one", () => {
    expect(new Sequence(["好"]).isLast).toBe(true);
  });

  it("has an empty current character when there are none", () => {
    const sequence = new Sequence([]);

    expect(sequence.current).toBe("");
    expect(sequence.isLast).toBe(true);
    expect(sequence.next()).toBe(false);
  });

  it("remembers which characters are done", () => {
    const sequence = new Sequence(["你", "好"]);
    sequence.markDone();
    sequence.next();

    expect(sequence.isDone(0)).toBe(true);
    expect(sequence.isDone(1)).toBe(false);
  });

  it("restarts at the first character with nothing done", () => {
    const sequence = new Sequence(["你", "好"]);
    sequence.markDone();
    sequence.next();
    sequence.markDone();

    sequence.restart();

    expect(sequence.index).toBe(0);
    expect(sequence.isDone(0)).toBe(false);
    expect(sequence.isDone(1)).toBe(false);
  });

  it("tells listeners about every change, and not about a refused jump", () => {
    const sequence = new Sequence(["你", "好"]);
    const listener = vi.fn();
    sequence.onChange(listener);

    sequence.next();
    sequence.markDone();
    sequence.restart();
    expect(listener).toHaveBeenCalledTimes(3);

    sequence.goTo(9);
    expect(listener).toHaveBeenCalledTimes(3);
  });
});
