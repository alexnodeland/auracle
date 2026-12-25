// Every class index.html gives an element has a rule in a stylesheet of the
// app, or is one of the hooks below. A rule that two places share is easy to
// delete with one of them: EVOLVE's GENERATIONS lost its lettering with the
// menu bar's TAUGHT (#770), and nothing but a picture showed it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const page = read("index.html").replace(/<!--[\s\S]*?-->/g, "");
const rules = [read("style.css"), read("parts.css"), ...page.match(/<style>[\s\S]*?<\/style>/g) || []].join("\n").replace(/\/\*[\s\S]*?\*\//g, "");

/** Named for a script or a spec to find, with no look of their own. */
const HOOKS = ["bt-w", "cd-pick", "cd-play", "cmdk-word", "evolve-slot", "fh-copy", "lbl", "md-copy", "pt-cat", "pt-ed-pick", "pt-evmenu", "rec-mark", "taught-w", "ts-head", "voice", "where-d", "where-n"];

test("every class the page uses has a rule, or is listed as a hook with none", () => {
  const used = new Set([...page.matchAll(/\bclass="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/).filter(Boolean)));
  const bare = [...used].filter((c) => !new RegExp(`\\.${c}(?![\\w-])`).test(rules)).sort();
  assert.deepEqual(bare, HOOKS, "a class with no rule: give it one, take it off the element, or list it in HOOKS if a script finds the element by it");
});
