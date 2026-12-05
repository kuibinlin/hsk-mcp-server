// The landing page's scripts. Each feature is its own file; this one starts
// them. The page works without any of them: it then shows every app's steps
// in turn, and the hero's characters as plain text.

import { setUpCopyButtons } from "./copy.js";
import { setUpStrokeDemo } from "./strokes.js";
import { setUpTabs } from "./tabs.js";

setUpCopyButtons();
setUpTabs();
setUpStrokeDemo();
