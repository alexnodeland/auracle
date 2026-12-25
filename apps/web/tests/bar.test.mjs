// bar.js: what the bar paints for each level, what a press on it asks for and
// how the arrows walk it; and the page's own `dock` (index.html): what stands on
// the foot, the keyboard kept through the move. Where a press leads is levels.js's (tests/levels.test.mjs); how it
// looks and what a finger reaches are the browser specs'.
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fakePage } from "./fake-page.mjs";
import { ALL } from "../levels.js";
import { createBar } from "../bar.js";

// Inline, so it has run before the first frame: lifted out of the page here.
const dock = new Function(readFileSync(new URL("../index.html", import.meta.url), "utf8").match(/<script id="dock">([\s\S]*?)<\/script>/)[1]);

const WORDS = { "place-perform": "Perform", "place-evolve": "Evolve", "place-taste": "Taste", "half-of-perform": "Controls", "half-of-patch": "Patch", "half-of-taste": "Map", "half-of-learning": "Learning" };

/** The bar on a page at `level`, its foot holding `holds` (none: not drawn). */
function bar(t, { level = "perform", holds = "" } = {}) {
  const page = fakePage(t), $ = page.getElementById;
  const at = { level, went: [] };
  const line = page.el("header"), foot = page.el("foot");
  const button = (row, data, name) => { const b = page.el(name, { tag: "button", in: row }); Object.assign(b.dataset, data); b.textContent = WORDS[name]; return b; };
  page.el("bank-btn", { tag: "button", in: line });
  const places = page.el("places", { in: line });
  for (const p of ["perform", "evolve", "taste"]) button(places, { place: p }, `place-${p}`);
  const depth = page.el("depth", { in: line });
  for (const [p, d] of [["perform", "patch"], ["taste", "learning"]]) {
    const half = page.el(`half-${p}`, { in: depth });
    half.dataset.place = p;
    for (const l of [p, d]) button(half, { level: l }, `half-of-${l}`);
  }
  page.el("keys-toggle", { tag: "button", in: line });
  page.el("where");
  const lay = (ids) => { foot.computed = { display: ids ? "flex" : "none", getPropertyValue: () => `"${ids}"` }; };
  lay(holds);
  dock();
  const part = createBar({ at: () => at.level, show: (to, how) => { at.went.push([to, how]); at.level = to; part.paint(to); } });
  part.paint(level);
  return {
    ...part, page, $, at, foot,
    press: (id, detail = 1) => page.send("click", $(id).parentElement.id.startsWith("half") ? depth : places, { target: $(id), detail }),
    key: (id, key, more) => page.send("keydown", $(id).parentElement.id.startsWith("half") ? depth : places, { target: $(id), key, ...more }).defaultPrevented,
    turn: (ids) => { lay(ids); page.window.dispatchEvent(new Event("resize")); },
    says: () => ({
      place: places.children.filter((b) => b.getAttribute("aria-current") === "location").map((b) => b.dataset.place),
      halves: depth.children.filter((h) => h.classList.contains("on")).map((h) => h.dataset.place),
      pressed: depth.querySelectorAll("button").filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.level),
    }),
  };
}

test("each level is one place, its switch and the half pressed; EVOLVE has no switch", (t) => {
  const b = bar(t);
  const says = Object.fromEntries(ALL.map((l) => { b.paint(l); return [l, b.says()]; }));
  assert.deepEqual(says, {
    perform: { place: ["perform"], halves: ["perform"], pressed: ["perform"] },
    patch: { place: ["perform"], halves: ["perform"], pressed: ["patch"] },
    evolve: { place: ["evolve"], halves: [], pressed: [] },
    taste: { place: ["taste"], halves: ["taste"], pressed: ["taste"] },
    learning: { place: ["taste"], halves: ["taste"], pressed: ["learning"] },
  });
});

test("a move is said in the bar's own words, the place and the half of it", (t) => {
  const b = bar(t);
  assert.deepEqual(ALL.map((l) => { b.paint(l); return b.$("where").textContent; }), ["Taste, Learning", "Taste, Map", "Perform, Controls", "Perform, Patch", "Evolve"]);
});

test("a press on a place goes there, and on your own opens its other half", (t) => {
  const b = bar(t);
  for (const p of ["place-evolve", "place-evolve", "place-taste", "place-taste", "place-taste", "place-perform", "place-perform"]) b.press(p);
  assert.deepEqual(b.at.went.map(([l]) => l), ["evolve", "taste", "learning", "taste", "perform", "patch"], "EVOLVE pressed again does nothing");
  b.press("half-of-perform");
  assert.equal(b.at.level, "perform");
});

test("the level takes the focus from a pointer's press, and never from the keyboard's", (t) => {
  const b = bar(t);
  b.press("place-taste", 1);
  b.press("half-of-learning", 0);
  assert.deepEqual(b.at.went, [["taste", { chosen: true, focus: true }], ["learning", { chosen: true, focus: false }]]);
});

test("the arrows walk the places and the switch, the focus with them, and Home and End go to the ends", (t) => {
  const b = bar(t), went = () => b.at.went.splice(0).map(([l]) => l);
  assert.ok(b.key("place-perform", "ArrowRight"));
  assert.deepEqual([went(), b.page.activeElement.id], [["evolve"], "place-evolve"]);
  b.key("place-evolve", "End");
  assert.deepEqual([went(), b.page.activeElement.id], [["taste"], "place-taste"]);
  assert.ok(b.key("place-taste", "ArrowRight"), "taken at the end too, so no level hears it");
  assert.deepEqual(went(), []);
  b.key("half-of-taste", "ArrowRight");
  assert.deepEqual([went(), b.page.activeElement.id], [["learning"], "half-of-learning"]);
  assert.equal(b.key("place-taste", "ArrowLeft", { altKey: true }), false, "⌥ and an arrow are the level keys'");
  assert.equal(b.key("place-taste", "a"), false);
});

test("the foot holds what the stylesheet says, in its order, and gives it back to its own place on the line", (t) => {
  const b = bar(t, { holds: "bank-btn places keys-toggle" });
  const line = () => b.$("header").children.map((e) => e.id).filter(Boolean), foot = () => b.foot.children.map((e) => e.id);
  assert.deepEqual([foot(), line()], [["bank-btn", "places", "keys-toggle"], ["depth"]]);
  b.turn("places");
  assert.deepEqual([foot(), line()], [["places"], ["bank-btn", "depth", "keys-toggle"]]);
  b.turn("");
  assert.deepEqual([foot(), line()], [[], ["bank-btn", "places", "depth", "keys-toggle"]]);
});

test("a place that has the keyboard keeps it as the window is turned", (t) => {
  const b = bar(t, { holds: "" });
  b.$("place-taste").focus();
  const was = b.$("place-taste").focus;
  let asked = 0;
  b.$("place-taste").focus = function (how) { asked++; assert.deepEqual(how, { preventScroll: true }); was.call(this); };
  // A browser takes the focus off what is moved.
  const replace = b.$("places").replaceWith;
  b.$("places").replaceWith = function (el) { b.page.activeElement = b.page.body; replace.call(this, el); };
  b.turn("places");
  assert.deepEqual([asked, b.page.activeElement.id], [1, "place-taste"]);
});

test("at the end of the zoom the bar nods toward it, and holds still without motion", (t) => {
  const b = bar(t), nods = [];
  b.$("places").animate = (frames, how) => nods.push([frames[1].translate, how.duration]);
  b.nod("in", 120, "ease");
  b.nod("out", 120, "ease");
  b.nod("in", 0, "ease");
  assert.deepEqual(nods, [["0 6px", 120], ["0 -6px", 120]]);
});
