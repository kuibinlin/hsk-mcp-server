// Behaviour settings for the stroke-order view.
//
// Change how the view behaves here. Change how it looks in styles/tokens.css,
// and what it says in strings.ts.

export const config = {
  stage: {
    /**
     * Side of the square drawing area, in drawing units. The area scales to
     * the space it gets, so this sets proportions, not the size on screen.
     */
    size: 300,
    /** Empty margin around the character, in drawing units. */
    padding: 24,
  },

  watch: {
    /** Start playing as soon as the characters arrive. */
    autoplay: true,
    /** 1 is the normal drawing speed; 2 is twice as fast. */
    strokeSpeed: 1,
    /** Wait between two strokes, in milliseconds. */
    delayBetweenStrokes: 250,
    /** Wait after a character is finished before the next one starts, in milliseconds. */
    delayBetweenCharacters: 900,
  },

  practice: {
    /** Show the faint shape of the character to trace over. */
    showOutline: true,
    /** Wrong tries on one stroke before that stroke is shown as a hint. `false` turns hints off. */
    missesBeforeHint: 3 as number | false,
    /** How forgiving the stroke check is. 1 is normal; higher accepts rougher strokes. */
    leniency: 1,
    /** Thickness of the line the learner draws, in drawing units. */
    drawingWidth: 14,
    /** Wait after a character is finished before the next one starts, in milliseconds. */
    delayBetweenCharacters: 1400,
  },

  /** How long a character that cannot be drawn stays up before the view moves on, in milliseconds. */
  skippedCharacterDelay: 1800,
};
