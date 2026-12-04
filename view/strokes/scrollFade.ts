// Shows that a row which scrolls sideways has more to see.
//
// This file only marks the element: `data-more-before` when content is
// hidden off its left edge, `data-more-after` when off its right.
// styles/layout.css fades the marked edges.

/** Keep the marks on `element` up to date as it scrolls, resizes or gets new content. */
export function fadeScrollEdges(element: HTMLElement): void {
  const update = () => {
    const hiddenBefore = element.scrollLeft;
    const hiddenAfter = element.scrollWidth - element.clientWidth - element.scrollLeft;
    // Positions can be fractions of a pixel, so "none hidden" allows for one.
    element.toggleAttribute("data-more-before", hiddenBefore > 1);
    element.toggleAttribute("data-more-after", hiddenAfter > 1);
  };

  element.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(element);
  new MutationObserver(update).observe(element, { childList: true });
  update();
}
