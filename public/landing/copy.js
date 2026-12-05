// Copy buttons. A button marked `data-copy` copies the text of the <code>
// element in the same .copy-field:
//
//   <div class="copy-field">
//     <code>text to copy</code>
//     <button type="button" data-copy>Copy</button>
//   </div>

/** How long a button says "Copied" before its own label comes back. */
const CONFIRMATION_MS = 1800;

export function setUpCopyButtons() {
  const status = document.getElementById("copy-status");

  for (const button of document.querySelectorAll("[data-copy]")) {
    const label = button.textContent;
    const source = button.closest(".copy-field")?.querySelector("code");
    if (!source) continue;

    button.addEventListener("click", async () => {
      const copied = await copy(source.textContent.trim());

      button.textContent = copied ? "Copied" : "Press Ctrl+C";
      if (!copied) selectText(source);
      // Read out by screen readers, which do not notice the label changing.
      if (status) status.textContent = copied ? "Copied to clipboard" : "";

      setTimeout(() => {
        button.textContent = label;
      }, CONFIRMATION_MS);
    });
  }
}

/** Put `text` on the clipboard. False when the browser does not allow it. */
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Select an element's text, so the reader can copy it by hand. */
function selectText(element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  const selection = getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}
