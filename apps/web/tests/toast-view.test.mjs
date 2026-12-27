// toast-view.js: a toast's element, its place on the header's line, what it
// covers there and for how long, and whose the presses are. On a stand-in page
// (fake-page.mjs). The queue's order is toasts.test.mjs's; that nothing else is
// covered at any level, on real screens, is tests/web/toasts_keep_clear.spec.js's.
import test from "node:test";
import assert from "node:assert/strict";
import { fakePage } from "./fake-page.mjs";

// ink.js reads the stylesheet as it loads.
fakePage(null);
const { createToastView, placesOn } = await import("../toast-view.js");
const { TOAST_MS } = await import("../toasts.js");
const { HOLD_MS, openSheet, closeSheet } = await import("../parts.js");

const FADE = 240;
/** The line, as measured on a desk (1440 px) and on a phone held upright (375),
 *  at rest and with a generation running. */
const DESK = { from: 198, name: 391, slot: null, stop: null, next: 1167, end: 1424, height: 56, narrow: false };
const DESK_RUNS = { ...DESK, slot: { left: 400, right: 700 }, stop: { left: 644, right: 700 } };
const PHONE = { from: 92, name: 275, slot: null, stop: null, next: 283, end: 363, height: 52, narrow: true };
const PHONE_RUNS = { ...PHONE, name: 189, slot: { left: 197, right: 275 }, stop: { left: 222, right: 275 } };

/** A page with the header's line and the toasts' place in it. A toast's words
 *  are `at.tall` px high in the place it has. */
function setup(t, { booth = false, line = DESK, tall = () => 36 } = {}) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  const page = fakePage(t, { tokens: { "--d-move": `${FADE}ms` } });
  Object.assign(page, { defaultView: page.window, elementFromPoint: () => null });
  const header = page.el("header"), slot = page.el("job-slot", { cls: "hidden", in: header });
  const lane = page.el("toasts");
  page.el("alarm", { cls: "hidden" });
  const tag = page.el("model-tag");
  page.el("guide");
  page.el("cmdk", { cls: "hidden" });
  const at = { booth, line, tall, measured: 0, read: 0 };
  const width = () => parseFloat(lane.style.width);
  const make = page.createElement;
  page.createElement = (tag) => Object.defineProperty(make(tag), "offsetHeight", { get: () => { at.read++; return at.tall(width()); } });
  const view = createToastView({ boothQuiet: () => at.booth, stretch: () => { at.measured++; return at.line; } });
  return {
    ...view, page, header, slot, lane, at,
    /** What the lane shows: the toast's words, and how many wait. */
    shows: () => lane.children.map((el) => el.querySelector(".toast-msg").textContent + el.querySelector(".toast-stack").textContent),
    /** Where it stands, and what it stands over. */
    stands: () => [parseFloat(lane.style.left), parseFloat(lane.style.left) + width()],
    over: () => {
      for (const el of [lane, tag]) assert.deepEqual({ ...el.dataset }, { ...header.dataset }, "the toast, the line and the tag say the same");
      return { ...header.dataset };
    },
    press: (id) => page.send("pointerdown", header, { pointerId: id }),
    lift: (id) => page.send("pointerup", page.window, { pointerId: id }),
    wait: (ms) => t.mock.timers.tick(ms),
  };
}

test("a toast says its words, one at a time with the rest counted, and goes after its window and its fade", (t) => {
  const v = setup(t);
  const el = v.note("Kept.", { kind: "good" });
  v.note("Saved.");
  assert.deepEqual(v.shows(), ["Kept.+1"]);
  assert.equal(el.classList.contains("good"), true);
  v.wait(TOAST_MS);
  assert.equal(el.classList.contains("out"), true);
  assert.deepEqual(v.shows(), ["Kept.+1"], "fading");
  v.wait(FADE);
  assert.deepEqual(v.shows(), ["Saved."]);
  assert.equal(v.note("That can’t be done.", { urgent: true }).classList.contains("urgent"), true, "a refusal is marked, for stage mode to lift");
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

test("a toast ends before the next control on a wide window, and before Stop while something runs", () => {
  const over = (at) => placesOn(at).map((p) => [p.over, p.to, p.least]);
  // As wide as its words, from the capsule's own width up.
  assert.deepEqual(over(DESK), [["name", 206 + 560, 391 - 206]]);
  assert.deepEqual(over({ ...DESK, next: 600 }), [["name", 592, 185]]);
  assert.deepEqual(over(DESK_RUNS), [["name", 392, 186], ["job", 636, 430]]);
  // What runs and can't be stopped (a refit) gives all its room.
  assert.deepEqual(over({ ...DESK_RUNS, stop: null }), [["name", 392, 186], ["job", 766, 560]]);
});

test("on a phone held upright a toast has the name's room, or the line to its end, round Stop where something runs", () => {
  const over = (at) => placesOn(at).map((p) => [p.over, p.to, p.stop?.left ?? null]);
  assert.deepEqual(over(PHONE), [["job", 275, null], ["line", 363, null]]);
  assert.deepEqual(over(PHONE_RUNS), [["job", 218, null], ["line", 363, 222]]);
});

test("on the narrowest of phones a toast has the switch's own row, whatever runs, and the line to its end over a sheet", (t) => {
  const NARROWEST = { ...PHONE_RUNS, from: 48, left: 12, name: 203, slot: { left: 211, right: 263 }, stop: { left: 207, right: 263 }, next: 272, end: 308, height: 48, second: true };
  assert.deepEqual(placesOn(NARROWEST), [{ over: "under", from: 12, to: 308, least: 296, tight: true }]);
  // Its action at its end at 349 px too, where the row is wider than what is
  // tight elsewhere: beside it on one line the words took three in Safari.
  assert.deepEqual(placesOn({ ...NARROWEST, end: 337 }).map((p) => [p.to - p.from, p.tight]), [[325, true]]);
  // Longer than it holds: it grows there, and goes nowhere else.
  const v = setup(t, { line: NARROWEST, tall: () => 80 });
  v.note("Picked Glass Pad over Round Swell.");
  assert.deepEqual([v.stands(), v.lane.dataset.said, v.header.dataset.said], [[12, 308], "under", undefined]);
  v.page.body.classList.add("bank-open");
  v.page.changed();
  assert.deepEqual([v.stands(), v.over().said], [[56, 308], "line"]);
});

test("the first place that holds a toast's words within the line's height has it; the last holds what none does", async (t) => {
  // 100 letters at 2 px a letter to a line, 20 px a line.
  const v = setup(t, { line: PHONE, tall: (w) => 20 * Math.ceil(800 / w) });
  const el = v.note("Saved Glass Pad. No generation will replace it.");
  assert.deepEqual([v.stands(), v.over().said], [[100, 363], "line"]);
  v.dropToast(el);
  await null;
  v.at.tall = () => 40;
  v.note("Opened Glass Pad.");
  assert.deepEqual([v.stands(), v.over().said], [[100, 275], "job"]);
});

/** A phone on its side, a generation running. */
const SIDE = { from: 92, left: 56, name: 180, slot: { left: 188, right: 246 }, stop: { left: 188, right: 246 }, next: 254, end: 855, height: 46, narrow: true, under: true };

test("on a phone on its side a toast stands under the line from the capsule's own edge, as wide as its words, and covers nothing on it", async (t) => {
  const v = setup(t, { line: SIDE, tall: () => 60 });
  const el = v.note("Picked Glass Pad over Soft Wash.", { undo() {} });
  const marks = () => [v.lane, v.page.getElementById("guide"), v.header, v.page.getElementById("model-tag")].map((e) => ({ ...e.dataset }));
  assert.deepEqual([v.stands(), v.lane.style["--least"]], [[56, 56 + 560], "0px"]);
  assert.deepEqual(marks(), [{ said: "under" }, { said: "under" }, {}, {}], "the first steps know it, whose place it is");
  v.wait(HOLD_MS);
  assert.deepEqual(marks(), [{ said: "under", over: "" }, { said: "under", over: "" }, {}, {}], "its presses are its own, and the line's are the line's");
  // The strip a condition stands in is under the line too: a toast is on it then.
  const alarm = v.page.getElementById("alarm");
  alarm.classList.remove("hidden");
  v.page.changed();
  assert.equal(v.over().said, "line");
  alarm.classList.add("hidden");
  v.page.changed();
  assert.deepEqual(marks()[2], {});
  // Over the bank's sheet, which has its own controls there, it is on the line.
  v.page.body.classList.add("bank-open");
  v.page.changed();
  assert.deepEqual([v.over().said, "round" in v.over()], ["line", false]);
  v.page.body.classList.remove("bank-open");
  v.page.changed();
  v.dropToast(el);
  await null;
  assert.deepEqual(marks(), [{}, {}, {}, {}]);
  assert.deepEqual(placesOn({ ...SIDE, end: 400 }).map((p) => [p.from, p.to]), [[56, 400]], "a small one");
});

test("a toast is placed with one look at the line, and one at its own height only where there is another place", (t) => {
  const v = setup(t);
  v.note("Kept.");
  assert.deepEqual([v.at.measured, v.at.read], [1, 0]);
  v.dropToast(v.lane.firstChild);
  v.at.line = PHONE;
  v.note("Saved.");
  assert.deepEqual([v.at.measured, v.at.read], [2, 1]);
});

test("what it covers is back the moment it starts to go, or stays covered for the next one waiting", async (t) => {
  const v = setup(t);
  v.note("Kept.");
  v.note("Saved.");
  v.wait(TOAST_MS);
  assert.equal(v.over().said, "name", "another is about to stand there");
  v.wait(FADE);
  assert.deepEqual(v.shows(), ["Saved."]);
  v.wait(TOAST_MS);
  assert.deepEqual([v.over(), v.shows()], [{}, ["Saved."]], "fading");
  v.wait(FADE);
  await null;
  assert.deepEqual([v.over(), v.shows()], [{}, []]);
});

test("the line keeps its presses for a moment after a toast comes, and for as long as a finger is down on it", async (t) => {
  const v = setup(t);
  const settled = () => "over" in v.over();
  const el = v.note("Kept.");
  assert.equal(settled(), false);
  v.wait(HOLD_MS);
  assert.equal(settled(), true, "then they are the toast's");
  v.dropToast(el);
  await null;

  v.press(7);
  v.note("Saved.");
  v.wait(HOLD_MS * 3);
  assert.equal(settled(), false, "held");
  v.lift(7);
  assert.equal(settled(), false, "its click is still to come");
  v.wait(1);
  assert.equal(settled(), true);
});

test("a toast in another's place leaves the line's controls covered, and its action waits a moment for a press meant for the one before", async (t) => {
  const v = setup(t);
  v.note("Picked A.", { undo() {}, replace: "vote" });
  v.wait(HOLD_MS);
  const el = v.note("Picked B.", { undo() {}, replace: "vote" });
  assert.deepEqual(v.shows(), ["Picked B."]);
  await null;
  assert.deepEqual([v.over(), el.classList.contains("fresh")], [{ said: "name", over: "" }, true]);
  v.wait(HOLD_MS);
  assert.equal(el.classList.contains("fresh"), false);
});

test("what runs coming or going under a toast places it again, and its action waits a moment there", (t) => {
  const v = setup(t);
  const el = v.note("Picked A.", { undo() {} });
  v.wait(HOLD_MS);
  v.page.changed();
  assert.equal(v.at.measured, 1, "nothing of the line's has changed");
  v.at.line = DESK_RUNS;
  v.slot.classList.remove("hidden");
  v.slot.dataset.form = "";
  v.page.changed();
  assert.deepEqual([v.stands(), el.classList.contains("fresh")], [[206, 392], true]);
  v.wait(HOLD_MS);
  assert.equal(el.classList.contains("fresh"), false);
});

test("a toast Stop stands on keeps its words clear of it however wide it is, and as it goes", (t) => {
  // A wider phone, held upright: 400 px from ▶ to the line's end.
  const v = setup(t, { line: { ...PHONE_RUNS, next: 400, end: 492 }, tall: () => 60 });
  const el = v.note("Picked Glass Pad over Soft Wash.", { undo() {} });
  const shape = () => ["tight", "round"].filter((c) => el.classList.contains(c));
  assert.deepEqual([v.stands(), shape()], [[100, 492], ["tight", "round"]]);
  v.dropToast(el);
  assert.deepEqual([v.over(), shape()], [{}, ["tight", "round"]]);
});

test("under the bank's sheet, ⌘K's list or a lesson Stop is out of reach, and a phone's toast has its room too", (t) => {
  const v = setup(t, { line: PHONE_RUNS, tall: () => 60 });
  v.note("Picked Glass Pad over Soft Wash.", { undo() {} });
  assert.equal("round" in v.over(), true);
  v.page.body.classList.add("bank-open");
  v.page.changed();
  assert.deepEqual([v.over().said, "round" in v.over()], ["line", false]);
  v.page.body.classList.remove("bank-open");
  v.page.changed();
  assert.equal("round" in v.over(), true, "and back beside it");
  for (const [el, cls, up] of [[v.page.getElementById("cmdk"), "hidden", false], [v.page.documentElement, "xl-on", true]]) {
    el.classList.toggle(cls, up);
    v.page.changed();
    assert.equal("round" in v.over(), false, cls);
    el.classList.toggle(cls, !up);
    v.page.changed();
  }
});

test("a sheet that opens takes the toasts with it, over it, and gives them back as it is put away", (t) => {
  const v = setup(t);
  let up = 0;
  v.lane.showPopover = () => up++;
  const button = v.page.el("sound-btn", { tag: "button" }), sheet = v.page.el("sound-sheet", { tag: "dialog" });
  v.note("Picked A.", { undo() {} });
  openSheet(sheet, button);
  assert.deepEqual([v.lane.parentElement, up, v.lane.getAttribute("popover"), v.shows()], [sheet, 1, "manual", ["Picked A."]]);
  closeSheet();
  assert.deepEqual([v.lane.parentElement, v.lane.nextElementSibling.id, v.lane.getAttribute("popover"), v.shows()], [v.page.body, "alarm", null, ["Picked A."]]);
});

test("a browser with no top layer for it leaves the toasts where they are", (t) => {
  const v = setup(t);
  const button = v.page.el("sound-btn", { tag: "button" }), sheet = v.page.el("sound-sheet", { tag: "dialog" });
  openSheet(sheet, button);
  assert.equal(v.lane.parentElement, v.page.body);
  closeSheet();
});

test("a finger swipes a toast up and away, off the top of the screen too; a short one, or one on its button, leaves it", (t) => {
  const v = setup(t, { line: PHONE });
  const say = () => v.note("Picked.", { undo() {} });
  const swipe = (el, dy, { target = el, end = "touchend" } = {}) => {
    v.page.send("touchstart", el, { target, touches: [{ clientY: 30 }] });
    v.page.send("touchmove", el, { touches: [{ clientY: 30 + dy }] });
    const followed = el.style.transform;
    v.page.send(end, el, { changedTouches: [] });
    return followed;
  };
  const el = say();
  assert.equal(swipe(el, -10), "translateY(-10px)", "it follows the finger");
  assert.equal(el.style.transform, "", "and settles back");
  assert.equal(swipe(el, 30), "translateY(0px)", "but not down");
  swipe(el, -30, { target: el.querySelector(".toast-undo") });
  assert.deepEqual(v.shows(), ["Picked."]);
  swipe(el, -30);
  assert.deepEqual(v.shows(), []);
  swipe(say(), -30, { end: "touchcancel" });
  assert.deepEqual(v.shows(), []);
});
