// Reads a colour from the stylesheet in a form Hanzi Writer accepts.
//
// Hanzi Writer takes colours as text and understands only hex and
// `rgb(r, g, b)` / `rgba(r, g, b, a)`. The view's colours are CSS variables,
// which may hold anything CSS allows (another variable, `light-dark()`,
// `oklch()`), often supplied by the chat host. So the browser resolves the
// variable first, and the result is converted if it still is not rgb.

/** The rgb forms Hanzi Writer parses. */
const RGB = /^rgba?\(\d+\s*,\s*\d+\s*,\s*\d+(\s*,\s*\d*\.?\d+)?\)$/i;

/**
 * The current value of a CSS colour variable, such as `--stroke-color`, as
 * rgb text. Returns `fallback` if the variable holds no usable colour.
 */
export function readColor(variable: string, fallback: string): string {
  const probe = document.createElement("span");
  probe.style.color = `var(${variable})`;
  probe.hidden = true;
  document.body.append(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();

  if (RGB.test(resolved)) return resolved;
  return convertToRgb(resolved) ?? fallback;
}

/** Any CSS colour as rgba text, by painting one pixel and reading it back. */
function convertToRgb(color: string): string | null {
  if (!color || !CSS.supports("color", color)) return null;

  const context = document.createElement("canvas").getContext("2d");
  if (!context) return null;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
  if (red === undefined || green === undefined || blue === undefined || alpha === undefined) {
    return null;
  }
  return `rgba(${red}, ${green}, ${blue}, ${Number((alpha / 255).toFixed(3))})`;
}
