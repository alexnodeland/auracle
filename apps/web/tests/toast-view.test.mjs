// toast-view.js: a toast's element, and where the lane stands as the page
// changes under it. On a stand-in page (fake-page.mjs). The queue's order and
// the rule for a free spot are toasts.test.mjs's; that nothing is covered at
// any level, on real screens, is tests/web/toasts_keep_clear.spec.js's.
import test from "node:test";
import assert from "node:assert/strict";
import { fakePage } from "./fake-page.mjs";

// ink.js reads the stylesheet as it loads.
fakePage(null);
const { createToastView } = await import("../toast-view.js");
const { TOAST_MS } = await import("../toasts.js");

const PHONE = { width: 390, height: 844, media: (q) => q.startsWith("(max-width: 700px)") };
const FADE = 240;

/** A stage with the lane in it, on a desk or a phone. The lane's box is where
 *  its own style puts it, 200 × 40 (a phone's is as wide as the screen). */
function setup(t, { level = "patch", booth = false, ...size } = {}) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  const page = fakePage(t, { tokens: { "--d-move": `${FADE}ms` }, ...size });
  page.body.dataset.level = level;
  const { innerWidth: W, innerHeight: H } = page.window;
  const stage = page.el("", { cls: "stage", box: { w: W, h: H } });
  const px = (v) => (v && v !== "auto" ? parseFloat(v) : null);
  const lane = page.el("toasts", {
    box: () => {
      const { left, right, top, bottom } = lane.style;
      const w = size.media ? W : 200;
      return { left: px(left) ?? (px(right) === null ? 0 : W - px(right) - w), top: px(top) ?? (px(bottom) === null ? 0 : H - px(bottom) - 40), w, h: 40 };
    },
  });
  const at = { booth };
  const view = createToastView({ boothQuiet: () => at.booth, SHORT_SCREEN: { matches: false }, vesselIn: (r) => r });
  return {
    ...view, page, stage, lane, at,
    /** What the lane shows: the toast's words, and how many wait. */
    shows: () => lane.children.map((el) => el.querySelector(".toast-msg").textContent + el.querySelector(".toast-stack").textContent),
    spot: () => { const r = lane.getBoundingClientRect(); return [r.left, r.top]; },
    button: (left, top, w = 100, h = 30) => page.el("", { tag: "button", in: stage, box: { left, top, w, h } }),
    wait: (ms) => t.mock.timers.tick(ms),
  };
}

test("a toast says its words, one at a time with the rest counted, and goes after its window and its fade", (t) => {
  const v = setup(t);
  const el = v.note("Kept.", { kind: "good" });
  v.note("Saved.");
  assert.deepEqual(v.shows(), ["Kept.+1"]);
  assert.equal(el.className, "toast good");
  v.wait(TOAST_MS);
  assert.equal(el.classList.contains("out"), true);
  assert.deepEqual(v.shows(), ["Kept.+1"], "fading");
  v.wait(FADE);
  assert.deepEqual(v.shows(), ["Saved."]);
  assert.equal(v.note("That can’t be done.", { urgent: true }).className, "toast urgent", "a refusal is marked, for stage mode to lift");
});

test("undo undoes once and takes its toast off; faded, it can no longer be pressed", (t) => {
  const v = setup(t);
  let undone = 0;
  const say = (more) => v.note("Cut.", { undo: () => undone++, ...more }).querySelector(".toast-undo");
  const undo = say();
  assert.equal(undo.textContent, "undo");
  undo.onclick();
  assert.deepEqual([undone, v.shows()], [1, []]);
  const late = say({ undoLabel: "take it out" });
  assert.equal(late.textContent, "take it out");
  v.wait(7000);
  assert.deepEqual([late.disabled, late.style.pointerEvents, v.shows()], [true, "none", ["Cut."]]);
});

test("an undo that can no longer fire goes, or stays to say why; a toast that stopped being true goes, on screen or waiting", (t) => {
  const v = setup(t);
  const [one, two, three] = ["Turned CUTOFF.", "Turned RES.", "Added a filter."].map((s) => v.note(s, { undo() {} }));
  v.retireToastUndo(one, "not the last edit");
  assert.deepEqual([one.querySelector(".toast-undo").textContent, one.querySelector(".toast-undo").disabled], ["not the last edit", true]);
  v.retireToastUndo(one);
  assert.equal(one.querySelector(".toast-undo"), null);
  v.retireToastUndo(one);
  v.retireToastUndo(null);
  v.retireToast(two); // waiting, it is never said
  v.retireToast(one);
  v.wait(FADE);
  assert.deepEqual(v.shows(), ["Added a filter."]);
  v.dropToast(three);
  assert.deepEqual(v.shows(), []);
});

test("in booth mode nothing is said but a refusal, and whoever said it still has a toast to hold", (t) => {
  const v = setup(t, { booth: true });
  const quiet = v.note("Playing Glass Pad.");
  v.dropToast(quiet);
  v.retireToast(quiet);
  assert.deepEqual(v.shows(), []);
  v.note("The audio stopped.", { urgent: true });
  assert.deepEqual(v.shows(), ["The audio stopped."]);
  v.at.booth = false;
  v.note("Kept.");
  assert.deepEqual(v.shows(), ["The audio stopped.+1"], "asked each time, not once");
});

test("the lane stands at the stage's bottom right, or as near it as is clear of every control", (t) => {
  const v = setup(t);
  v.note("Kept.");
  const corner = [1000 - 16 - 200, 700 - 16 - 40];
  assert.deepEqual(v.spot(), corner);
  const b = v.button(850, 640);
  v.positionToastLane();
  const [left, top] = v.spot();
  assert.ok(left + 200 <= 850 - 8 || top + 40 <= 640 - 8, `clear of the button, at ${left}, ${top}`);
  b.classList.add("hidden");
  v.positionToastLane();
  assert.deepEqual(v.spot(), corner);
});

test("the page changing under a toast moves it a frame later, once, and never from under a mouse resting on it", (t) => {
  const v = setup(t);
  v.note("Kept.");
  const corner = v.spot();
  const b = v.button(850, 640);
  v.page.resized();
  v.page.resized();
  assert.deepEqual(v.spot(), corner);
  v.page.frame();
  const clear = v.spot();
  assert.notDeepEqual(clear, corner);
  // The mouse on it: the room it had is back, and it waits.
  v.page.pointerOver = v.lane;
  v.page.send("pointerenter", v.lane, { pointerType: "mouse" });
  b.classList.add("hidden");
  v.page.resized();
  v.page.frame();
  assert.deepEqual(v.spot(), clear);
  // A toast that has just come up is placed wherever the hand is.
  v.page.pointerOver = null;
  v.page.send("pointerleave", v.lane);
  assert.deepEqual(v.spot(), corner, "made as the mouse leaves");
});

test("on EVOLVE a toast moves off what comes under it, and not back into room that opens", (t) => {
  const v = setup(t, { level: "evolve" });
  v.note("Picked.");
  const b = v.button(850, 640);
  const change = () => { v.page.resized(); v.page.frame(); return v.spot(); };
  const clear = change();
  assert.notDeepEqual(clear, [784, 644]);
  b.classList.add("hidden");
  assert.deepEqual(change(), clear);
});

test("the guide pill stands aside for a toast with nowhere else to go, and is back once the lane is empty", (t) => {
  const v = setup(t);
  const pill = v.page.el("guide", { cls: "guide", in: v.stage, box: { left: 0, top: 600, w: 1000, h: 100 } });
  v.button(0, 0, 1000, 590);
  const el = v.note("Kept.");
  assert.equal(pill.classList.contains("under-toast"), true);
  v.dropToast(el);
  assert.equal(pill.classList.contains("under-toast"), false);
});

test("on a phone a finger swipes a toast up and away; a short one, or one on its button, leaves it", (t) => {
  const v = setup(t, PHONE);
  const el = v.note("Picked.", { undo() {} });
  const swipe = (dy, target = el) => {
    v.page.send("touchstart", el, { target, touches: [{ clientY: 700 }] });
    v.page.send("touchmove", el, { touches: [{ clientY: 700 + dy }] });
    const followed = el.style.transform;
    v.page.send("touchend", el, { changedTouches: [{ clientY: 700 + dy }] });
    return followed;
  };
  assert.equal(swipe(-10), "translateY(-10px)", "it follows the finger");
  assert.equal(el.style.transform, "", "and settles back");
  assert.equal(swipe(30), "translateY(0px)", "but not down");
  swipe(-60, el.querySelector(".toast-undo"));
  assert.deepEqual(v.shows(), ["Picked."]);
  swipe(-60);
  assert.deepEqual(v.shows(), []);
});

test("a finger on a phone's toast holds the lane where it is until it lifts", (t) => {
  const v = setup(t, PHONE);
  const el = v.note("Picked.");
  const was = v.spot();
  v.page.send("touchstart", el, { touches: [{ clientY: 820 }] });
  v.button(0, 780, 390, 60);
  v.page.resized();
  v.page.frame();
  assert.deepEqual(v.spot(), was);
  v.page.send("touchend", el, { changedTouches: [{ clientY: 820 }] });
  assert.ok(v.spot()[1] + 40 <= 780 - 8, `clear of the button, at ${v.spot()}`);
});
