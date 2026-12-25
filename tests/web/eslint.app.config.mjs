// The lint for the app's own scripts, apps/web/*.js (`make app-lint`, in
// `make web-check`). It looks for one kind of fault, which nothing else finds
// until the line runs: a name that means nothing where it is used, or means
// something of the window's. Nothing about style.
//
// Run from apps/web, whose files it reads: apps/web has no packages of its
// own, so ESLint is tests/web's, and the lists of what a browser and a worker
// have are the ones its Playwright plugin brings.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { defineConfig } from "eslint/config";

const plugin = fileURLToPath(import.meta.resolve("eslint-plugin-playwright"));
const globals = createRequire(plugin)("globals");

// The window's own, by names a script would give a variable of its own. One
// that has left its file, or was never declared, reads the window's and says
// nothing (ADR-030).
const TAKEN = [
  "blur", "close", "closed", "confirm", "event", "external", "find", "focus", "frames", "length", "locationbar", "menubar", "name",
  "open", "opener", "origin", "parent", "personalbar", "print", "scroll", "scrollbars", "status", "statusbar", "stop", "toolbar", "top",
];

// These two are the workers; live-paint.js is a script of the page's and the
// worker it starts.
const WORKERS = ["worker.js", "farm.js"];

export default defineConfig([
  { ignores: ["pkg/", "tests/"] },
  {
    files: ["*.js"],
    linterOptions: { reportUnusedDisableDirectives: "error" },
    languageOptions: { ecmaVersion: "latest", sourceType: "module" },
    rules: {
      "no-undef": "error",
      "no-unreachable": "error",
      "no-const-assign": "error",
      "no-restricted-globals": ["error", ...TAKEN],
    },
  },
  { files: ["*.js"], ignores: WORKERS, languageOptions: { globals: globals.browser } },
  { files: [...WORKERS, "live-paint.js"], languageOptions: { globals: globals.worker } },
]);
