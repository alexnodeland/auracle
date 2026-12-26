// blend.js: the switch between your sound and the offer, on a stand-in page
// (fake-page.mjs): what each way to it plays, where the thumb is after, and
// that no way leaves an offer playing over a sound that didn't ask for it.
// How it looks, a real finger's scroll and a second finger are
// tests/web/perform_switch.spec.js's; that what it plays has no click in it is
// worklet-blend.test.mjs's.
import test from "node:test";
import assert from "node:assert/strict";
import { fakePage } from "./fake-page.mjs";
import { brightness, createBlend, hearsOffer, keyTo, slides, wordAt } from "../blend.js";

// 300 px wide at 100, its thumb 94 wide and 3 px in: 200 from end to end.
const LEFT = 100, WIDE = 300, THUMB = 94, TRAVEL = 200;
const at = (part) => LEFT + part * WIDE; // a place across it

/** The switch on a page, with an offer up unless told otherwise. */
function blend(t, { offer = true } = {}) {
  const page = fakePage(t);
  const did = { mix: [], moved: 0, touched: [], letGo: 0, faces: null };
  const it = createBlend({
    mix: (v) => did.mix.push(v),
    drawn: (faces) => { did.faces = faces; },
    moved: () => { did.moved += 1; },
    touched: (sliding) => did.touched.push(sliding),
    letGo: () => { did.letGo += 1; },
  });
  page.body.appendChild(it.el);
  const slider = it.el.children[0], thumb = it.el.children[3];
  it.el.box = { left: LEFT, top: 0, w: WIDE, h: 36 };
  thumb.box = () => ({ left: LEFT + 3 + it.level() * TRAVEL, top: 3, w: THUMB, h: 30 });
  if (offer) it.came();
  did.mix.length = 0;
  did.moved = 0;
  const pointer = (type, x, { y = 18, id = 1, by = "mouse" } = {}) => page.send(type, it.el, { pointerId: id, clientX: x, clientY: y, button: 0, pointerType: by });
  return {
    page, it, did,
    down: (x, o) => pointer("pointerdown", x, o), move: (x, o) => pointer("pointermove", x, o), up: (x, o) => pointer("pointerup", x, o), cancel: (o) => pointer("pointercancel", 0, o),
    tap(x, by) { this.down(x, { by }); this.up(x, { by }); },
    key: (key, more = {}) => page.send("keydown", slider, { key, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, ...more }),
    reader(v) { slider.value = v; page.send("input", slider); }, // a screen reader's own swipe
    says: () => [thumb.textContent, slider.getAttribute("aria-valuetext"), slider.value, it.el.dataset.at],
    shown: () => !it.el.classList.contains("hidden"),
    last: () => did.mix.at(-1),
  };
}

test("the thumb says Yours, Offer, or how much, and never 0% or 100% short of an end", () => {
  assert.deepEqual([0, 0.001, 0.4, 0.999, 1].map(wordAt), ["Yours", "1%", "40%", "99%", "Offer"]);
});

test("the offer counts as heard from the middle on, and at its end, and not at 40%", () => {
  assert.deepEqual([0, 0.4, 0.499, 0.5, 1].map(hearsOffer), [false, false, false, true, true]);
});

test("each face is as bright as its share, and the one not heard can still be read", () => {
  assert.deepEqual(brightness(0), { yours: 1, offer: 0.38 });
  assert.equal(brightness(1).offer, 1);
  assert.ok(Math.abs(brightness(1).yours - 0.38) < 1e-9);
});

test("a press gone sideways slides, one gone up or down does not, and a mouse has nothing to scroll", () => {
  assert.equal(slides(9, 9, false), null, "a finger wobbles as it taps");
  assert.equal(slides(-12, 4, false), true);
  assert.equal(slides(4, 12, false), false);
  assert.equal(slides(12, 14, false), false);
  assert.equal(slides(4, 40, true), null);
  assert.equal(slides(9, 14, true), true);
});

test("it is there only while there is an offer, and one comes at Yours", (t) => {
  const s = blend(t, { offer: false });
  assert.equal(s.shown(), false);
  s.it.came();
  assert.equal(s.shown(), true);
  assert.deepEqual(s.says(), ["Yours", "Yours", "0", "yours"]);
  assert.equal(s.last(), 0);
  s.it.gone();
  assert.equal(s.shown(), false);
});

for (const by of ["mouse", "touch"]) {
  test(`a tap on a side goes to that end, all the way, by ${by}`, (t) => {
    const s = blend(t);
    s.tap(at(0.95), by);
    assert.deepEqual(s.says(), ["Offer", "Offer", "1", "offer"]);
    assert.equal(s.last(), 1);
    assert.deepEqual(s.did.faces, brightness(1));
    s.tap(at(0.6), by); // on the thumb, or beside it: its side is what counts
    assert.equal(s.last(), 1);
    s.tap(at(0.1), by);
    assert.deepEqual(s.says(), ["Yours", "Yours", "0", "yours"]);
    assert.equal(s.last(), 0);
  });
}

for (const by of ["mouse", "touch"]) {
  test(`it is heard as it is pressed, and once, by ${by}`, (t) => {
    const s = blend(t);
    s.down(at(0.9), { by });
    assert.deepEqual(s.did.mix, [1]);
    s.up(at(0.9), { by });
    assert.deepEqual(s.did.mix, [1]);
    // On the thumb a press may be the start of a drag, so it waits for the lift.
    s.it.set(0.3);
    s.did.mix.length = 0;
    s.down(at(0.4), { by });
    assert.deepEqual(s.did.mix, []);
    s.up(at(0.4), { by });
    assert.deepEqual(s.did.mix, [0]);
  });
}

test("a finger that wobbles 9 px as it taps still taps", (t) => {
  const s = blend(t);
  s.down(at(0.9), { by: "touch" });
  s.move(at(0.9) - 9, { y: 25, by: "touch" });
  s.up(at(0.9) - 9, { y: 25, by: "touch" });
  assert.deepEqual(s.did.mix, [1]);
});

test("a drag takes the thumb from where it is, stops anywhere, and says how much", (t) => {
  const s = blend(t);
  s.down(at(0.1), { by: "touch" });
  s.move(at(0.1) + 12, { by: "touch" }); // past 10 px it is a slide, from there
  assert.equal(s.it.el.classList.contains("sliding"), true);
  assert.equal(s.it.held, true);
  s.move(at(0.1) + 10 + 0.4 * TRAVEL, { by: "touch" });
  assert.deepEqual(s.says(), ["40%", "40% offer", "0.4", "between"]);
  s.up(at(0.5), { by: "touch" });
  assert.equal(s.it.level(), 0.4);
  assert.equal(s.it.held, false);
  assert.equal(s.it.el.classList.contains("sliding"), false);
  // Taken up again by the thumb, it goes on from there.
  s.down(at(0.5), { by: "touch" });
  s.move(at(0.5) - 12, { by: "touch" });
  s.move(at(0.5) - 10 - 0.1 * TRAVEL, { by: "touch" });
  assert.equal(s.it.level(), 0.3);
});

test("a fast finger's first move takes the thumb with it", (t) => {
  const s = blend(t);
  s.down(at(0.1), { by: "touch" });
  s.move(at(0.1) + 10 + 0.6 * TRAVEL, { by: "touch" });
  assert.equal(s.it.level(), 0.6);
});

test("a drag that begins off the thumb goes on from the end it went to", (t) => {
  const s = blend(t);
  s.down(at(0.9), { by: "touch" });
  s.move(at(0.9) - 12, { by: "touch" });
  s.move(at(0.9) - 10 - 0.3 * TRAVEL, { by: "touch" });
  assert.equal(s.it.level(), 0.7);
});

test("a drag past an end stops there, and one just short of it is at it", (t) => {
  const s = blend(t);
  s.down(LEFT + 20);
  s.move(LEFT + 24 + 0.985 * TRAVEL);
  s.up(0);
  assert.equal(s.it.level(), 1);
  s.tap(at(0.05));
  s.down(LEFT + 20);
  s.move(LEFT + 30);
  s.move(LEFT + 900);
  assert.equal(s.last(), 1);
  s.move(LEFT - 900);
  assert.equal(s.last(), 0);
});

test("a finger that turns out to be scrolling puts it back where it was", (t) => {
  const s = blend(t);
  s.it.set(0.4);
  s.did.mix.length = 0;
  s.down(at(0.95), { by: "touch" });
  s.move(at(0.95) + 2, { y: 40, by: "touch" }); // the page scrolls, or has nowhere to
  assert.deepEqual(s.did.mix, [1, 0.4]);
  s.move(at(0.95) - 90, { y: 60, by: "touch" });
  s.up(at(0.5), { y: 60, by: "touch" });
  s.down(at(0.95), { by: "touch" });
  s.cancel({ by: "touch" }); // the browser says so first
  assert.deepEqual(s.did.mix, [1, 0.4, 1, 0.4]);
  assert.equal(s.did.letGo, 2);
  assert.equal(s.it.held, false);
});

test("a press the system takes away leaves it where it was", (t) => {
  const s = blend(t);
  s.it.set(0.4);
  s.down(at(0.9));
  s.move(at(0.9) - 20);
  s.cancel();
  assert.equal(s.it.level(), 0.4);
  assert.equal(s.last(), 0.4);
});

test("a press whose pointer is lost is over, and leaves it where it was", (t) => {
  const s = blend(t);
  s.down(at(0.1), { by: "touch" });
  s.move(at(0.1) + 12, { by: "touch" });
  s.move(at(0.6), { by: "touch" });
  s.page.send("lostpointercapture", s.it.el, { pointerId: 1 });
  assert.equal(s.it.held, false);
  assert.equal(s.last(), 0);
  // After an ordinary lift it says nothing more.
  s.tap(at(0.9), "touch");
  const n = s.did.mix.length;
  s.page.send("lostpointercapture", s.it.el, { pointerId: 1 });
  assert.equal(s.did.mix.length, n);
});

test("the last finger down on it has it: the first one's lift does nothing", (t) => {
  const s = blend(t);
  s.down(at(0.1), { id: 1, by: "touch" });
  s.down(at(0.9), { id: 2, by: "touch" });
  s.up(at(0.1), { id: 1, by: "touch" });
  assert.deepEqual(s.did.mix, [1]);
  s.up(at(0.9), { id: 2, by: "touch" });
  assert.deepEqual(s.did.mix, [1]);
});

test("its press is taken, so no click of ours follows it and the keyboard stays with the page", (t) => {
  const s = blend(t);
  assert.equal(s.down(at(0.9)).defaultPrevented, true);
});

test("arrows step it, finer with ⇧, Home and End are its ends, and any other key is the page's", (t) => {
  const s = blend(t);
  s.key("ArrowRight");
  s.key("ArrowUp");
  assert.equal(s.it.level(), 0.1);
  s.key("ArrowRight", { shiftKey: true });
  assert.equal(s.it.level(), 0.11);
  for (let i = 0; i < 3; i++) s.key("ArrowLeft");
  assert.equal(s.it.level(), 0);
  s.key("End");
  assert.equal(s.last(), 1);
  s.key("Home");
  assert.equal(s.last(), 0);
  for (let i = 0; i < 20; i++) s.key("ArrowRight");
  assert.equal(s.it.level(), 1);
  assert.equal(s.key("n").defaultPrevented, false);
  assert.equal(s.key("ArrowUp", { altKey: true }).defaultPrevented, false, "⌥↑ is the zoom's");
  assert.equal(keyTo("Enter", 0.5), null);
});

test("a screen reader moves the slider under it, and the switch goes along", (t) => {
  const s = blend(t);
  s.reader("0.55");
  assert.deepEqual(s.says(), ["55%", "55% offer", "0.55", "between"]);
  assert.equal(s.last(), 0.55);
  assert.equal(s.did.moved, 1);
  s.it.peek(true);
  assert.equal(s.says()[1], "Offer", "and it says what B plays");
});

test("B held plays all of the offer and shows it, and let go leaves the thumb where it was", (t) => {
  const s = blend(t);
  s.it.set(0.4);
  s.it.peek(true);
  assert.equal(s.last(), 1);
  assert.equal(s.says()[0], "Offer");
  s.it.set(0.3); // a MIDI knob turned meanwhile waits under it
  assert.equal(s.last(), 1);
  assert.equal(s.it.at, 0.3, "and reads where the thumb is, not what B plays");
  s.it.peek(false);
  assert.equal(s.last(), 0.3);
  assert.equal(s.says()[0], "30%");
});

test("B held since before an offer came plays it as it comes", (t) => {
  const s = blend(t, { offer: false });
  s.it.peek(true);
  assert.deepEqual(s.did.mix, []);
  assert.equal(s.it.level(), 0, "with no offer there is only yours, and its face stays bright");
  s.it.came();
  assert.equal(s.last(), 1);
  s.it.peek(false);
  assert.equal(s.last(), 0);
});

test("a hand on the switch while B is held is newer, and has it", (t) => {
  const s = blend(t);
  s.it.peek(true);
  s.tap(at(0.05));
  assert.equal(s.last(), 0);
  s.it.peek(false);
  assert.equal(s.last(), 0);
});

test("a dial turned at Offer goes back to Yours, and short of the end it stays", (t) => {
  const s = blend(t);
  s.it.set(0.98);
  s.it.turned();
  assert.equal(s.it.level(), 0.98);
  s.it.set(1);
  s.did.moved = 0;
  s.it.turned();
  assert.deepEqual(s.says(), ["Yours", "Yours", "0", "yours"]);
  assert.equal(s.last(), 0);
  assert.equal(s.did.moved, 1, "a MIDI knob left up there has to come back down first");
  s.it.set(0.4);
  s.it.peek(true);
  s.it.turned();
  assert.equal(s.last(), 0.4, "under a held B, where the thumb was");
});

test("a dial turned while a finger holds the thumb at Offer moves nothing under it", (t) => {
  const s = blend(t);
  s.tap(at(0.9));
  s.down(at(0.9), { by: "touch" });
  s.it.turned();
  assert.equal(s.it.level(), 1);
});

test("a MIDI knob left high does not pour in the next offer", (t) => {
  const s = blend(t);
  s.it.set(0.9);
  s.it.gone();
  s.it.set(0.95); // turned with no offer up
  assert.equal(s.it.level(), 0);
  s.did.mix.length = 0;
  s.did.moved = 0;
  s.it.came();
  assert.deepEqual(s.did.mix, [0]);
  assert.equal(s.did.moved, 1, "and it lets go of the knob");
});

test("an offer taken plays on at its level until your sound has become it", (t) => {
  const s = blend(t);
  s.it.set(0.7);
  s.did.mix.length = 0;
  s.it.gone();
  assert.deepEqual(s.did.mix, []);
});

test("an offer that goes under a finger takes the drag with it", (t) => {
  const s = blend(t);
  s.down(at(0.1));
  s.move(at(0.4));
  assert.equal(s.it.held, true);
  s.it.gone();
  assert.equal(s.it.held, false);
  assert.equal(s.did.letGo, 1);
  s.it.came();
  s.did.mix.length = 0;
  s.move(at(0.9));
  s.up(at(0.9));
  assert.deepEqual(s.did.mix, []);
});

test("PERFORM back on screen plays it as it was left", (t) => {
  const s = blend(t);
  s.it.set(0.4);
  s.did.mix.length = 0;
  s.it.again();
  assert.deepEqual(s.did.mix, [0.4]);
  s.it.gone();
  s.it.again();
  assert.deepEqual(s.did.mix, [0.4]);
});
