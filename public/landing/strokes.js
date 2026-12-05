// Draws the hero's characters stroke by stroke, from the same stroke data the
// server gives the stroke-order view (/stroke-data/, one JSON file per
// character). If the data cannot be loaded, the characters stay as plain text.
//
// Markup: a `[data-stroke-demo]` element holding one `[data-char]` per
// character, each with an empty <g class="strokes"> inside its <svg>, and
// optionally a `[data-replay]` button.
//
// Timing comes from tokens.css (--stroke-start-delay, --stroke-speed,
// --stroke-pause), so the look of the page is tuned in one file.

const SVG = "http://www.w3.org/2000/svg";

/** Where the server keeps stroke data: STROKE_DATA_PATH in src/strokeOrderContract.ts. */
const STROKE_DATA_PATH = "/stroke-data";

/** Give up on the stroke data after this long and show plain text. */
const LOAD_TIMEOUT_MS = 6000;

/**
 * The data is drawn on a 1024 grid with y pointing up. This turns it over and
 * scales it down, which leaves a margin inside the square.
 */
const PLACE_IN_SQUARE = "translate(112 104) scale(0.78) translate(0 900) scale(1 -1)";

/** How wide the brush is, in the data's units. Wider than any stroke. */
const BRUSH_WIDTH = 200;

export async function setUpStrokeDemo() {
  const demo = document.querySelector("[data-stroke-demo]");
  if (!demo) return;

  const squares = [...demo.querySelectorAll("[data-char]")];

  let characters;
  try {
    characters = await Promise.all(squares.map((square) => loadStrokes(square.dataset.char)));
  } catch {
    demo.classList.add("strokes-failed");
    return;
  }

  const brushes = squares.flatMap((square, index) =>
    addStrokes(square.querySelector(".strokes"), characters[index], index),
  );
  demo.classList.add("strokes-ready");

  const play = () => draw(brushes, timing(demo));
  play();
  demo.querySelector("[data-replay]")?.addEventListener("click", play);
}

/** Fetch one character's stroke data. Files are named by code point, in hex. */
async function loadStrokes(character) {
  const name = character.codePointAt(0).toString(16);
  const response = await fetch(`${STROKE_DATA_PATH}/${name}.json`, {
    signal: AbortSignal.timeout(LOAD_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`No stroke data for ${character}: ${response.status}`);
  return response.json();
}

/**
 * Add one character's strokes to its <g>. Each stroke is a faint shape to
 * show where it goes, and a brush line along its centre that is clipped to
 * that shape. Returns the brush lines, in writing order.
 */
function addStrokes(group, { strokes, medians }, characterIndex) {
  group.setAttribute("transform", PLACE_IN_SQUARE);

  return strokes.map((outline, strokeIndex) => {
    const clipId = `stroke-${characterIndex}-${strokeIndex}`;
    const clip = svg("clipPath", { id: clipId });
    clip.append(svg("path", { d: outline }));

    const trace = svg("path", { d: outline, class: "stroke-trace" });

    const points = medians[strokeIndex];
    const line = svg("path", {
      d: `M${points.map((point) => point.join(" ")).join("L")}`,
      class: "stroke-ink",
      "clip-path": `url(#${clipId})`,
    });

    const length = lengthOf(points);
    // One dash as long as the stroke, then a gap long enough to hide it.
    line.style.strokeDasharray = `${length} ${length + 2 * BRUSH_WIDTH}`;

    group.append(clip, trace, line);
    return { line, length };
  });
}

/** Draw the brush lines one after another. Starts again if already drawing. */
function draw(brushes, { startDelay, speed, pause }) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let start = startDelay;
  for (const { line, length } of brushes) {
    for (const animation of line.getAnimations()) animation.cancel();

    const duration = 140 + length * speed;
    line.animate(
      // The dash starts pushed back off the stroke and slides onto it.
      [{ strokeDashoffset: length + BRUSH_WIDTH }, { strokeDashoffset: 0 }],
      { duration, delay: start, easing: "ease-in-out", fill: "backwards" },
    );
    start += duration + pause;
  }
}

/** Read the timing tokens from tokens.css. */
function timing(element) {
  const style = getComputedStyle(element);
  const number = (name) => Number.parseFloat(style.getPropertyValue(name));

  return {
    startDelay: number("--stroke-start-delay"),
    speed: number("--stroke-speed"),
    pause: number("--stroke-pause"),
  };
}

function lengthOf(points) {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  }
  return length;
}

function svg(name, attributes) {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}
