// One text button and one Close (Plan-011, step 1b): both are parts.css's, and
// each screen only says where they stand. The six near-copies and the nine
// Closes they replaced can't come back by a rule or a class of their own.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const APP = new URL("../", import.meta.url);
const read = (f) => readFileSync(new URL(f, APP), "utf8");
const FILES = ["index.html", ...readdirSync(APP).filter((f) => f.endsWith(".js"))];

const OLD = /\b(pt-act|pt-cam|pt-ed-btn|pf-disclose|ev-lineage-btn|md-disclose|cmp-x|util-btn(\.| )sq)\b|\.(md-more|nb-collapse)\b/;
// What each of the parts' buttons may be told by its screen: where it stands,
// how its words wrap, when it is there. Never how it is painted.
const PAINT = /(?:^|[;{\s])(background|border|border-radius|box-shadow|height|min-height|font|font-family|font-size|text-transform|opacity)\s*:/;
const CLOSES = /(#(fc-close|nb-collapse|pd-fold|lineage-x|compare-x|scope-close|image-close)|\.(fc-close|pick-chip-x|t-x|xp-x|ms-x|pf-why-x|pp-x|st-leave|gr-back)|\.guide \.x)\b/;
const TEXTS = /(#(pt-add|pt-how|patch-new-btn|patch-clear|patch-back|pt-fit|pt-zoom-in|pt-zoom-out|rack-map-btn|rack-layout|tray-chip|pt-teach|rack-commit|pt-revert|lineage-btn|md-more|md-math-btn)|\.(pf-why-btn|pf-arrange)|\.(pf-actions|pt-foot|pt-headacts) \.btn)$/;

test("no old text button's or Close's class is named anywhere", () => {
  for (const f of ["style.css", ...FILES]) {
    const at = read(f).split("\n").findIndex((l) => OLD.test(l));
    assert.equal(at, -1, `${f}:${at + 1} names a class parts.css replaced`);
  }
});

test("style.css says where the parts' buttons stand, and never how they are painted", () => {
  const css = read("style.css").replace(/\/\*[\s\S]*?\*\//g, "");
  let seen = 0;
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const mine = selector.split(",").map((s) => s.trim()).filter((s) => CLOSES.test(s) || TEXTS.test(s));
    if (!mine.length) continue;
    seen++;
    assert.doesNotMatch(body, PAINT, `${mine.join(", ")} is painted by style.css`);
  }
  assert.ok(seen > 10, `${seen} rules read`);
});

test("a × is drawn by the one Close, and typed on no button but those a later step takes", () => {
  // PERFORM's ARRANGE rows hide a control beside ↑ and ↓ (step 3), and the bank's rows cut a sound (step 1e).
  const LEFT = /pp-hide|bi-kill/;
  for (const f of FILES) {
    read(f).split("\n").forEach((l, i) => {
      if (/<button[^>]*>\s*[×✕✖]|["'`][×✕✖]["'`]/.test(l) && /button|btn\(/.test(l)) assert.match(l, LEFT, `${f}:${i + 1} types a × on a button: make it "btn close"`);
    });
  }
});
