// Builds the views that run inside the chat (MCP Apps).
//
// `pnpm build:view` turns view/strokes/ into one self-contained HTML file,
// dist/view/strokes/index.html. The Worker bundles that file and serves it as
// a resource (src/resources/strokeOrderView.ts).
//
// `pnpm dev:view` opens the preview page (view/preview/), which shows the
// view inside a stand-in chat host and reloads as you edit.

import { resolve } from "node:path";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const viewDir = import.meta.dirname;

export default defineConfig({
  root: viewDir,
  // A host receives the view as one string of HTML, so scripts and styles
  // are inlined rather than written as separate files.
  plugins: [viteSingleFile()],
  build: {
    outDir: resolve(viewDir, "../dist/view"),
    emptyOutDir: true,
    // The stylesheets use light-dark() for colours, as the chat hosts' own
    // colour variables do. These are the first browsers with it; naming them
    // stops the build from rewriting it into a form that needs extra CSS.
    cssTarget: ["chrome123", "edge123", "firefox120", "safari17.5"],
    rolldownOptions: {
      input: resolve(viewDir, "strokes/index.html"),
    },
  },
  server: {
    open: "/preview/index.html",
  },
});
