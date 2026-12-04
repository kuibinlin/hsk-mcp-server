// Small helpers for building the page.

import { type IconName, icon } from "./icons.js";

/** The element with this id. Throws if index.html does not have it, which is a bug in the page. */
export function byId<Element extends HTMLElement | SVGElement = HTMLElement>(id: string): Element {
  const element = document.getElementById(id);
  if (!element) throw new Error(`index.html has no element with id "${id}"`);
  return element as unknown as Element;
}

/** What a button shows: its text and, optionally, an icon before it. */
export interface ButtonFace {
  label: string;
  icon?: IconName;
}

/** A push button. */
export function button(
  face: ButtonFace,
  onPress: () => void,
  className = "button",
): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.className = className;
  element.addEventListener("click", onPress);
  setFace(element, face);
  return element;
}

/** Change what a button shows. */
export function setFace(element: HTMLButtonElement, face: ButtonFace): void {
  const label = document.createElement("span");
  label.textContent = face.label;
  element.replaceChildren(...(face.icon ? [icon(face.icon)] : []), label);
}

/**
 * Make a button show an icon alone. The label is still there for screen
 * readers, and as the tip a mouse sees.
 */
export function setIconFace(element: HTMLButtonElement, face: Required<ButtonFace>): void {
  element.replaceChildren(icon(face.icon));
  element.setAttribute("aria-label", face.label);
  element.title = face.label;
}
