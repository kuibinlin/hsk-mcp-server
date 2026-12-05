// Tabs. Markup:
//
//   <div data-tabs>
//     <div role="tablist">
//       <button role="tab" aria-controls="panel-a" aria-selected="true">A</button>
//       <button role="tab" aria-controls="panel-b" aria-selected="false" tabindex="-1">B</button>
//     </div>
//     <div id="panel-a" role="tabpanel" data-active>…</div>
//     <div id="panel-b" role="tabpanel">…</div>
//   </div>
//
// The panel shown first is the one marked `data-active` in the HTML, so the
// page is right before this script runs. layout.css hides the others.

export function setUpTabs() {
  for (const group of document.querySelectorAll("[data-tabs]")) {
    const tabs = [...group.querySelectorAll('[role="tab"]')];

    const select = (tab, { focus = false } = {}) => {
      for (const other of tabs) {
        const selected = other === tab;
        other.setAttribute("aria-selected", String(selected));
        other.tabIndex = selected ? 0 : -1;
        document
          .getElementById(other.getAttribute("aria-controls"))
          ?.toggleAttribute("data-active", selected);
      }
      if (focus) tab.focus();
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => select(tab));

      // Arrow keys move between tabs, as they do in desktop apps.
      tab.addEventListener("keydown", (event) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        const target =
          event.key === "Home"
            ? tabs[0]
            : event.key === "End"
              ? tabs.at(-1)
              : step && tabs[(index + step + tabs.length) % tabs.length];
        if (!target) return;

        event.preventDefault();
        select(target, { focus: true });
      });
    });
  }
}
