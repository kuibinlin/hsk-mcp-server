// Small helpers for building the page.

/** The element with this id. Throws if index.html does not have it, which is a bug in the page. */
export function byId<Element extends HTMLElement | SVGElement = HTMLElement>(id: string): Element {
  const element = document.getElementById(id);
  if (!element) throw new Error(`index.html has no element with id "${id}"`);
  return element as unknown as Element;
}

/** A push button. */
export function button(
  label: string,
  onPress: () => void,
  className = "button",
): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.className = className;
  element.textContent = label;
  element.addEventListener("click", onPress);
  return element;
}
