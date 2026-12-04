// The small pictures on the buttons, drawn as SVG so they take the colour of
// the text beside them. To add one, add its shapes here and use its name.

const SVG = "http://www.w3.org/2000/svg";

/** Shapes on a 24 by 24 grid. `line` icons are drawn as outlines, `solid` ones are filled. */
const ICONS = {
  play: {
    style: "solid",
    shapes:
      '<path d="M8 5.6v12.8a1 1 0 0 0 1.52.85l10.4-6.4a1 1 0 0 0 0-1.7L9.52 4.75A1 1 0 0 0 8 5.6z"/>',
  },
  pause: {
    style: "solid",
    shapes:
      '<rect x="6.25" y="5" width="4" height="14" rx="1.2"/><rect x="13.75" y="5" width="4" height="14" rx="1.2"/>',
  },
  restart: {
    style: "line",
    shapes: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5"/><path d="M4.5 4.5v4.25h4.25"/>',
  },
  hint: {
    style: "line",
    shapes:
      '<path d="M12 3.5a6 6 0 0 0-3.7 10.7c.7.55 1.1 1.3 1.2 2.3h5c.1-1 .5-1.75 1.2-2.3A6 6 0 0 0 12 3.5z"/><path d="M9.75 19.75h4.5"/>',
  },
  expand: {
    style: "line",
    shapes: '<path d="M9 4.5H4.5V9M15 4.5h4.5V9M9 19.5H4.5V15M15 19.5h4.5V15"/>',
  },
  collapse: {
    style: "line",
    shapes: '<path d="M4.5 9H9V4.5M19.5 9H15V4.5M4.5 15H9v4.5M19.5 15H15v4.5"/>',
  },
} as const;

export type IconName = keyof typeof ICONS;

/** A new copy of an icon. It is decoration: the button's text or label says what it does. */
export function icon(name: IconName): SVGSVGElement {
  const { style, shapes } = ICONS[name];
  const element = document.createElementNS(SVG, "svg");
  element.setAttribute("class", "icon");
  element.setAttribute("viewBox", "0 0 24 24");
  element.setAttribute("aria-hidden", "true");
  if (style === "solid") {
    element.setAttribute("fill", "currentColor");
  } else {
    element.setAttribute("fill", "none");
    element.setAttribute("stroke", "currentColor");
    element.setAttribute("stroke-width", "1.75");
    element.setAttribute("stroke-linecap", "round");
    element.setAttribute("stroke-linejoin", "round");
  }
  element.innerHTML = shapes;
  return element;
}
