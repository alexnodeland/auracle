// Unit tests for guide.js: what the guide pill reads back from storage, the
// first steps' old key migrated into it, which steps a level shows, and the
// closing line said once (the pill on a fake page).
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import { readGuide, stepsShown, createGuide, GUIDE_KEY, OLD_STEPS_KEY } from "../guide.js";

const store = (o) => (k) => (k in o ? o[k] : null);

test("nothing stored is a fresh start, and nothing to migrate", () => {
  assert.deepEqual(readGuide(store({})), { done: [], closed: [], ended: [], owed: [], migrated: false });
});

test("the pill's own key is read as it was written: × per level", () => {
  const got = readGuide(store({ [GUIDE_KEY]: JSON.stringify({ done: ["play", "turn"], closed: ["patch"] }) }));
  assert.deepEqual(got, { done: ["play", "turn"], closed: ["patch"], ended: [], owed: [], migrated: false });
});

test("a × from before the levels had their own steps closed PERFORM's only", () => {
  const got = readGuide(store({ [GUIDE_KEY]: JSON.stringify({ done: [], closed: true }) }));
  assert.deepEqual(got.closed, ["perform"]);
});

test("the first steps' old array is migrated, and the pill opens", () => {
  const got = readGuide(store({ [OLD_STEPS_KEY]: JSON.stringify(["play", "offer"]) }));
  assert.deepEqual(got, { done: ["play", "offer"], closed: [], ended: [], owed: [], migrated: true });
});

test("the new key wins over the old one", () => {
  const got = readGuide(store({ [GUIDE_KEY]: JSON.stringify({ done: ["turn"], closed: false }), [OLD_STEPS_KEY]: JSON.stringify(["play"]) }));
  assert.deepEqual(got.done, ["turn"]);
  assert.equal(got.migrated, false);
});

test("what cannot be read is a fresh start; ids are strings, each once", () => {
  assert.deepEqual(readGuide(store({ [GUIDE_KEY]: "{" })).done, []);
  assert.deepEqual(readGuide(store({ [GUIDE_KEY]: JSON.stringify({ done: ["play", 3, "play", null], closed: "yes" }) })), { done: ["play"], closed: [], ended: [], owed: [], migrated: false });
  assert.deepEqual(readGuide(store({ [GUIDE_KEY]: JSON.stringify({ done: [], closed: ["patch", 4, "patch"] }) })).closed, ["patch"]);
  assert.deepEqual(readGuide(store({ [OLD_STEPS_KEY]: "not json" })), { done: [], closed: [], ended: [], owed: [], migrated: true });
  assert.deepEqual(readGuide(() => { throw new Error("private window"); }), { done: [], closed: [], ended: [], owed: [], migrated: false });
});

test("the levels whose closing line was said are read back, each once", () => {
  const got = readGuide(store({ [GUIDE_KEY]: JSON.stringify({ done: ["play"], closed: [], ended: ["perform", 2, "perform"] }) }));
  assert.deepEqual(got.ended, ["perform"]);
  assert.deepEqual(readGuide(store({ [GUIDE_KEY]: JSON.stringify({ done: [], closed: [], ended: "perform" }) })).ended, []);
});

test("the levels whose closing line waits are read back, and none from a record without them", () => {
  assert.deepEqual(readGuide(store({ [GUIDE_KEY]: JSON.stringify({ done: ["play"], closed: [], ended: [], owed: ["perform", 2, "perform"] }) })).owed, ["perform"]);
  assert.deepEqual(readGuide(store({ [GUIDE_KEY]: JSON.stringify({ done: ["play"], closed: [], ended: [] }) })).owed, []);
});

// PERFORM's five, as perform.js and main.js add them: the turn left out while
// the sound in hand is one no control reaches (#480).
const performSteps = (reachesNone) => [
  { id: "play" },
  { id: "turn", skip: () => reachesNone() },
  { id: "offer" },
  { id: "zoom" },
  { id: "model" },
  { id: "patch-play", levels: ["patch"] },
];
const ids = (shown) => ({ here: shown.here.map((s) => s.id), now: shown.now?.id ?? null });

test("a level shows its own steps, the first not done up next", () => {
  const steps = performSteps(() => false);
  assert.deepEqual(ids(stepsShown(steps, "perform", new Set(["play"]))), { here: ["play", "turn", "offer", "zoom", "model"], now: "turn" });
  assert.deepEqual(ids(stepsShown(steps, "patch", new Set())), { here: ["patch-play"], now: "patch-play" });
});

test("on a sound no control reaches, the turn is left out: its pip, and the step up next", () => {
  let none = true;
  const steps = performSteps(() => none);
  const shown = stepsShown(steps, "perform", new Set(["play"]));
  assert.deepEqual(ids(shown), { here: ["play", "offer", "zoom", "model"], now: "offer" });
  // Every other step done: the level's steps are done, and its closing line
  // is due, with the turn still not done.
  const rest = new Set(["play", "offer", "zoom", "model"]);
  assert.equal(stepsShown(steps, "perform", rest).now, null);
  // A sound a control turns: the turn is back, and up next.
  none = false;
  assert.deepEqual(ids(stepsShown(steps, "perform", rest)), { here: ["play", "turn", "offer", "zoom", "model"], now: "turn" });
});

test("a step done is shown done whether or not the sound in hand could do it", () => {
  const steps = performSteps(() => false);
  const done = new Set(["play", "turn"]);
  assert.equal(stepsShown(steps, "perform", done).now.id, "offer");
  // Left out on a sound no control reaches, it was still done.
  assert.equal(stepsShown(performSteps(() => true), "perform", done).now.id, "offer");
});

/** A fake page for the pill: `document` makes the few elements guide.js
 *  builds, `localStorage` is `kept` (a Map, which a reload keeps), and the
 *  closing line's timer is node:test's. `load()` is a visit: a new slot for
 *  the pill, over the same storage. Its `shows()` is what the pill shows:
 *  null when it is hidden, else `{ step }` (the step up next) or
 *  `{ closing }` (the level's closing line); `keys(up)` takes the pill off
 *  the screen as the keys coming up on a short phone do, or puts it back, and
 *  `x()` presses its ×. */
function onPage(t) {
  const kept = new Map();
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const make = (tag) => {
    const classes = new Set();
    const e = {
      tag,
      className: "",
      textContent: "",
      dataset: {},
      children: [],
      setAttribute() {},
      append: (...xs) => e.children.push(...xs),
      querySelector: (q) => (q === ".all" ? e.children.flatMap((c) => c.children).find((c) => /\ball\b/.test(c.className)) || null : null),
      getBoundingClientRect: () => ({ width: e.width ?? 300 }),
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    };
    Object.defineProperty(e, "innerHTML", { set: () => (e.children = []) });
    return e;
  };
  const doc = Object.getOwnPropertyDescriptor(globalThis, "document");
  const mo = Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver");
  const watchers = new Map(); // element -> what to call when its size changes
  class ResizeObserver {
    constructor(cb) { this.cb = cb; }
    observe(e) { watchers.set(e, this.cb); }
  }
  Object.defineProperty(globalThis, "ResizeObserver", { value: ResizeObserver, configurable: true, writable: true });
  const ls = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "document", { value: { createElement: make }, configurable: true, writable: true });
  const storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
  t.after(() => {
    for (const [k, d] of [["document", doc], ["localStorage", ls], ["ResizeObserver", mo]]) {
      if (d) Object.defineProperty(globalThis, k, d);
      else delete globalThis[k];
    }
  });
  const has = (cls) => {
    const find = (e) => (e.className.split(" ").includes(cls) ? e : e.children.map(find).find(Boolean) || null);
    return find;
  };
  return {
    kept,
    wait: (ms) => t.mock.timers.tick(ms),
    load() {
      const el = make("div");
      return {
        el,
        shows() {
          if (el.classList.contains("hidden")) return null;
          const s = has("pf-step")(el);
          if (!s) return null;
          return /\ball\b/.test(s.className) ? { closing: s.textContent } : { step: s.dataset.step };
        },
        keys(up) {
          el.width = up ? 1 : 300;
          watchers.get(el)?.();
        },
        x: () => has("x")(el).onclick(),
      };
    },
  };
}

const LOOP = "That is the loop.";

/** PERFORM's five on a visit's pill, as perform.js and main.js add them, the
 *  turn left out while `none.reaches` is true. */
function performGuide(visit, none, more = {}) {
  const g = createGuide({ el: visit.el, ends: { perform: LOOP }, ...more });
  for (const s of performSteps(() => none.reaches)) g.add({ ...s, text: () => s.id });
  return g;
}

test("a step that names a button with only a sign shows the sign in the name's place, and keeps the name for a screen reader", (t) => {
  const visit = onPage(t).load();
  const g = createGuide({ el: visit.el });
  g.setLevel("perform");
  let drawer = true;
  g.add({ id: "play", text: () => (drawer ? "Tap Keys, then play" : "Play a key"), sign: () => (drawer ? ["Keys", { cloneNode: () => "the sign" }] : null) });
  const step = () => visit.el.children[0].children[1];
  assert.deepEqual(step().children.map((c) => (c.className ? [c.className, c.textContent] : c)), ["Tap ", "the sign", ["sr-only", "Keys"], ", then play"]);
  assert.match(step().title, /^Tap Keys, then play/);
  // Turned, the window may have another way to do it.
  drawer = false;
  visit.keys(false);
  assert.deepEqual([step().textContent, step().children], ["Play a key", []]);
});

test("the keys' button is a step's sign only on a screen that has it, and only until the keys are up", (t) => {
  const visit = onPage(t).load();
  const g = createGuide({ el: visit.el });
  const button = { display: "inline-flex", up: "false", getAttribute: () => button.up, querySelector: () => "its svg" };
  document.getElementById = (id) => (id === "keys-toggle" ? button : null);
  globalThis.getComputedStyle = (el) => ({ display: el.display });
  t.after(() => delete globalThis.getComputedStyle);
  assert.deepEqual(g.keysSign(), ["Keys", "its svg"]);
  button.up = "true";
  assert.equal(g.keysSign(), null);
  Object.assign(button, { up: "false", display: "none" });
  assert.equal(g.keysSign(), null);
  document.getElementById = () => null;
  assert.equal(g.keysSign(), null);
});

test("the closing line is said once: the turn done on a later sound ticks off without it", (t) => {
  const page = onPage(t);
  const pill = page.load();
  const none = { reaches: true };
  const g = performGuide(pill, none);
  for (const id of ["play", "offer", "zoom"]) g.done(id);
  assert.deepEqual(pill.shows(), { step: "model" });
  // The last step shown on a sound no control reaches: the closing line,
  // then the pill goes.
  g.done("model");
  assert.deepEqual(pill.shows(), { closing: LOOP });
  page.wait(7000);
  assert.equal(pill.shows(), null);
  // A sound a control turns: the turn is back, and up next.
  none.reaches = false;
  g.refresh();
  assert.deepEqual(pill.shows(), { step: "turn" });
  // Done, it ticks off and the pill goes, with no second closing line.
  g.done("turn");
  assert.equal(pill.shows(), null, "the closing line is not said again");
  assert.ok(g.isDone("turn"));
});

test("a closing line said before a reload is not said again after it", (t) => {
  const page = onPage(t);
  const none = { reaches: true };
  const first = page.load();
  const g = performGuide(first, none);
  for (const id of ["play", "offer", "zoom", "model"]) g.done(id);
  assert.deepEqual(first.shows(), { closing: LOOP });
  // The next visit, on a sound a control turns.
  none.reaches = false;
  const next = page.load();
  const h = performGuide(next, none);
  assert.deepEqual(next.shows(), { step: "turn" });
  h.done("turn");
  assert.equal(next.shows(), null, "the closing line is not said again");
  assert.deepEqual(JSON.parse(page.kept.get(GUIDE_KEY)).ended, ["perform"]);
});

test("a closing line that came up off the screen is said once the pill is back, and only then counts as said", (t) => {
  const page = onPage(t);
  const pill = page.load();
  const g = performGuide(pill, { reaches: false });
  const said = () => JSON.parse(page.kept.get(GUIDE_KEY)).ended;
  for (const id of ["play", "turn", "offer", "zoom"]) g.done(id);
  // The keys up on a short phone on its side: the pill is clipped to a pixel.
  pill.el.width = 1;
  g.done("model");
  assert.deepEqual(pill.shows(), { closing: LOOP }, "a screen reader hears it as it comes up");
  page.wait(60_000);
  assert.deepEqual(said(), [], "not on screen, it is not marked as said");
  // Another level's steps are not held up by it.
  g.add({ id: "patch-play", levels: ["patch"], text: () => "Play it" });
  g.setLevel("patch");
  assert.deepEqual(pill.shows(), { step: "patch-play" });
  // Back, with the keys down: on screen, said, and gone after its seconds.
  pill.el.width = 300;
  g.setLevel("perform");
  assert.deepEqual(pill.shows(), { closing: LOOP });
  assert.deepEqual(said(), ["perform"]);
  page.wait(7000);
  assert.equal(pill.shows(), null);
});

test("a level whose steps are all done the first time says its closing line", (t) => {
  const page = onPage(t);
  const pill = page.load();
  const g = performGuide(pill, { reaches: false });
  for (const id of ["play", "turn", "offer", "zoom"]) g.done(id);
  g.done("model");
  assert.deepEqual(pill.shows(), { closing: LOOP });
  page.wait(7000);
  assert.equal(pill.shows(), null);
});

/** What of PERFORM's line the stored record keeps. */
const line = (page) => {
  const { ended, owed } = JSON.parse(page.kept.get(GUIDE_KEY));
  return { ended, owed };
};

test("a level's last step done from another level, whichever, owes its closing line, said once the level is back", (t) => {
  for (const from of ["evolve", "taste"]) {
    const page = onPage(t);
    const pill = page.load();
    const g = performGuide(pill, { reaches: false });
    for (const id of ["play", "turn", "offer", "model"]) g.done(id);
    g.setLevel(from);
    g.done("zoom");
    assert.deepEqual(line(page), { ended: [], owed: ["perform"] }, from);
    g.setLevel("taste");
    assert.equal(pill.shows(), null, "PERFORM's line is not another level's");
    g.setLevel("perform");
    assert.deepEqual(pill.shows(), { closing: LOOP }, `the last step done on ${from}`);
    assert.deepEqual(line(page), { ended: ["perform"], owed: [] });
    page.wait(7000);
    assert.equal(pill.shows(), null);
    t.mock.timers.reset();
  }
});

test("a closing line that waited when the page was reloaded is said once the page is up, every pip in it", (t) => {
  const page = onPage(t);
  const g = performGuide(page.load(), { reaches: false });
  for (const id of ["play", "turn", "offer", "model"]) g.done(id);
  g.setLevel("evolve");
  g.done("zoom");
  // The next visit: the steps are added behind the boot veil, one at a time.
  let up = false;
  const next = page.load();
  const h = performGuide(next, { reaches: false }, { up: () => up });
  assert.equal(next.shows(), null, "nothing is said behind the veil");
  assert.deepEqual(line(page), { ended: [], owed: ["perform"] });
  up = true;
  h.refresh();
  assert.deepEqual(next.shows(), { closing: LOOP });
  assert.equal(next.el.children[0].children[0].children.length, 5, "its pips");
  assert.deepEqual(line(page), { ended: ["perform"], owed: [] });
  // Said, so the visit after says nothing.
  const last = page.load();
  performGuide(last, { reaches: false });
  assert.equal(last.shows(), null);
});

test("a closing line the keys come up over in its seconds has them again when they go down", (t) => {
  const page = onPage(t);
  const pill = page.load();
  const g = performGuide(pill, { reaches: false });
  for (const id of ["play", "turn", "offer", "model"]) g.done(id);
  g.setLevel("evolve");
  g.done("zoom");
  g.setLevel("perform");
  assert.deepEqual(line(page), { ended: ["perform"], owed: [] });
  pill.keys(true);
  assert.deepEqual(line(page), { ended: [], owed: ["perform"] });
  page.wait(9000);
  pill.keys(false);
  assert.deepEqual(pill.shows(), { closing: LOOP });
  assert.deepEqual(line(page), { ended: ["perform"], owed: [] });
  page.wait(6999);
  assert.deepEqual(pill.shows(), { closing: LOOP });
  page.wait(1);
  assert.equal(pill.shows(), null);
  assert.deepEqual(line(page), { ended: ["perform"], owed: [] });
});

test("a closing line that comes with the keys up is not on the screen: it is said when they go down, and stays its seconds from then", (t) => {
  const page = onPage(t);
  const pill = page.load();
  const g = performGuide(pill, { reaches: false });
  for (const id of ["play", "turn", "offer", "zoom"]) g.done(id);
  pill.keys(true);
  g.done("model");
  assert.deepEqual(pill.shows(), { closing: LOOP }, "a screen reader hears it as it comes up");
  page.wait(60_000);
  assert.deepEqual(line(page), { ended: [], owed: ["perform"] });
  pill.keys(false);
  assert.deepEqual(line(page), { ended: ["perform"], owed: [] });
  page.wait(6999);
  assert.deepEqual(pill.shows(), { closing: LOOP });
  page.wait(1);
  assert.equal(pill.shows(), null);
});

test("× ends the wait for a closing line with the steps", (t) => {
  const page = onPage(t);
  const pill = page.load();
  const none = { reaches: true };
  const g = performGuide(pill, none);
  for (const id of ["play", "offer", "model"]) g.done(id);
  g.setLevel("evolve");
  g.done("zoom");
  // Back on a sound a control turns: the turn is asked for before the line.
  none.reaches = false;
  g.setLevel("perform");
  assert.deepEqual(pill.shows(), { step: "turn" });
  pill.x();
  assert.equal(pill.shows(), null);
  // A sound no control reaches again: every step it shows is done.
  none.reaches = true;
  g.refresh();
  assert.equal(pill.shows(), null, "nothing after ×");
  assert.deepEqual(line(page), { ended: [], owed: [] });
});

test("a closing line still up when its level is left stays there: the next level shows its own step", (t) => {
  const page = onPage(t);
  const pill = page.load();
  const g = performGuide(pill, { reaches: false });
  g.add({ id: "patch-lock", levels: ["patch"], text: () => "Lock what you love" });
  for (const id of ["play", "turn", "offer", "zoom", "model"]) g.done(id);
  assert.deepEqual(pill.shows(), { closing: LOOP });
  page.wait(2000);
  g.setLevel("patch");
  assert.deepEqual(pill.shows(), { step: "patch-play" });
  page.wait(7000);
  assert.deepEqual(pill.shows(), { step: "patch-play" });
  g.setLevel("perform");
  assert.equal(pill.shows(), null, "said once");
});
