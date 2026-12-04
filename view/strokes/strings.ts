// Every piece of text the stroke-order view shows, in one place.

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export const strings = {
  loading: "Loading…",
  noCharacters: "There are no characters to show.",
  unexpectedResult: "The stroke order could not be shown.",

  position: (current: number, total: number) => `${current} / ${total}`,
  omitted: (shown: number, omitted: number) =>
    `Showing the first ${plural(shown, "character")}. ${omitted} more ${omitted === 1 ? "was" : "were"} left out.`,
  characterLabel: (character: string, position: number) => `Character ${position}: ${character}`,
  drawingLabel: (character: string) => `Stroke order of ${character}`,
  modes: "Mode",
  characters: "Characters",
  enterFullscreen: "Full screen",
  exitFullscreen: "Exit full screen",

  noStrokeData: (character: string) => `There is no stroke data for ${character}.`,
  strokeDataUnavailable: "The stroke data could not be loaded. Check the connection and try again.",

  watch: {
    label: "Watch",
    play: "Play",
    pause: "Pause",
    resume: "Resume",
    replay: "Replay",
    caption: (character: string, strokes: number) => `${character} · ${plural(strokes, "stroke")}`,
  },

  practice: {
    label: "Practice",
    hint: "Hint",
    restart: "Start over",
    again: "Practise again",
    begin: (total: number) =>
      total === 1 ? "Draw the stroke." : `Draw the first of ${total} strokes.`,
    correct: (stroke: number, total: number) => `✓ Correct. Stroke ${stroke} of ${total}.`,
    wrong: "✗ Not quite. Try that stroke again.",
    wrongWithHint: "✗ Not quite. Follow the highlighted stroke.",
    characterDone: (character: string, mistakes: number) =>
      mistakes === 0
        ? `✓ ${character} is complete, with no mistakes.`
        : `✓ ${character} is complete, with ${plural(mistakes, "mistake")}.`,
    summary: (characters: number, mistakes: number) =>
      `Practice complete: ${plural(characters, "character")}, ${plural(mistakes, "mistake")}.`,
  },
};
