// A finger's tap and its click (apps/web/taps.js, #726): which lift of a
// finger beside another presses what is under it, and that it presses once.
// That a browser really sends none there is second_finger.spec.js's.
import assert from "node:assert/strict";
import { test } from "node:test";
import { eatSecondTap, eatTapClick, onDoublePress, pressBesideFingers, pressedOn, presses } from "../taps.js";

const finger = (over = {}) => ({ beside: new Set(), control: "a button", pinched: false, moved: false, answered: false, ms: 60, taken: () => false, ...over });
const taken = () => true;

test("a finger beside another presses, unless it moved, held, was taken, or may be half of a scroll or a pinch", () => {
  const key = finger({ taken }), rest = (over) => finger({ control: null, ...over });
  const cases = [
    ["alone: the browser's own click", {}, [], false],
    ["a button beside a held key", {}, [key], true],
    ["a button beside a key that slides along the keys", {}, [finger({ taken, moved: true })], true],
    ["a button beside another button", {}, [finger()], true],
    ["a button beside a finger at rest anywhere", {}, [rest()], true],
    ["a button beside a finger that scrolls", {}, [rest({ moved: true })], false],
    ["a button beside a key and a finger that scrolls", {}, [key, rest({ moved: true })], false],
    ["a button the finger moved on", { moved: true }, [key], false],
    ["a button held a little", { ms: 900 }, [key], true],
    ["a button a hand rests on while the other plays", { ms: 1100 }, [key], false],
    ["a key, a pad or a dial, which took it", { taken }, [key], false],
    ["a button whose other finger has pressed it", { answered: true }, [key], false],
    ["a card beside a held key", { control: null }, [key], true],
    ["a card held long: the model view's", { control: null, ms: 600 }, [key], false],
    ["a card beside a finger on a button, MODEL held down", { control: null }, [finger()], true],
    ["a card beside a finger at rest: a pinch that never began", { control: null }, [rest()], false],
    ["a module's ⋯ beside a held key", { control: null, pinched: true }, [key], true],
    ["a module's ⋯ beside a finger on the rack", { control: null, pinched: true }, [finger({ taken, pinched: true })], false],
  ];
  for (const [what, f, beside, want] of cases) assert.equal(presses(finger({ ...f, beside: new Set(beside) })), want, what);
});

/** A page of buttons, and fingers on it: enough of a window for the rule. */
function screen() {
  const win = new EventTarget(), on = new Map(), clicks = [], timers = [];
  let under = null;
  Object.assign(win, {
    document: { elementFromPoint: () => under },
    PointerEvent: class extends Event { constructor(type, init) { super(type, init); Object.assign(this, { detail: init.detail, clientX: init.clientX, clientY: init.clientY, pointerType: init.pointerType }); } },
    setTimeout: (fn, ms) => timers.push([ms, fn]),
    // Node's own takes no plain `true` for the capture phase here, as a page does (a signal's end hands it an object).
    removeEventListener: (type, fn, capture) => EventTarget.prototype.removeEventListener.call(win, type, fn, { capture: capture?.capture ?? capture }),
  });
  const thing = (name, { disabled = false, plain = false } = {}) => {
    const el = {
      name,
      closest: (sel) => (sel === ":disabled" ? (disabled ? el : null) : sel === "#rack-scroll" || plain ? null : el),
      matches: () => false,
      contains: (o) => o === el,
      dispatchEvent: (e) => { clicks.push([name, e]); return true; },
    };
    return el;
  };
  const send = (type, props, cancel) => {
    const e = new Event(type, { cancelable: true });
    if (page.at) Object.defineProperty(e, "timeStamp", { value: page.at });
    for (const [k, v] of Object.entries(props)) Object.defineProperty(e, k, { value: v });
    if (cancel) e.preventDefault();
    win.dispatchEvent(e);
    return e;
  };
  const touches = () => [...on.values()];
  const page = {
    at: 0, // when the next events say they happened, in ms; 0 is now
    win, clicks, timers, thing, send,
    down(id, el, { takes = "" } = {}) {
      const t = { identifier: id, target: el, clientX: id * 100, clientY: 50 };
      on.set(id, t);
      send("pointerdown", { target: el }, takes === "pointerdown");
      send("touchstart", { changedTouches: [t], touches: touches() }, takes === "touchstart");
    },
    move(id, dx) { const t = on.get(id); on.set(id, { ...t, clientX: t.clientX + dx }); send("touchmove", { changedTouches: [on.get(id)], touches: touches() }); },
    up(id, { over = on.get(id).target, takes = false } = {}) { const t = on.get(id); on.delete(id); under = over; send("touchend", { changedTouches: [t], touches: touches() }, takes); },
    /** Its key is redrawn under it: the page never hears this finger lift. */
    lost(id) { on.delete(id); },
    click: (x, y, detail = 1) => send("click", { clientX: x, clientY: y, detail }),
    names: () => clicks.map(([n]) => n),
  };
  return page;
}
const TAKES = { takes: "pointerdown" };

test("the click it sends is a finger's: it bubbles, says one press and where", () => {
  const s = screen(); pressBesideFingers(s.win);
  s.down(1, s.thing("key"), TAKES); s.down(2, s.thing("octave")); s.up(2);
  const [[name, e]] = s.clicks;
  assert.deepEqual([name, e.type, e.bubbles, e.cancelable, e.detail, e.pointerType, e.clientX, e.clientY], ["octave", "click", true, true, 1, "touch", 200, 50]);
});

test("a tap by itself is left to the browser, after two fingers too, and after one whose lift was never heard", () => {
  const s = screen(), b = s.thing("octave"); pressBesideFingers(s.win);
  s.down(1, b); s.up(1);
  s.down(1, s.thing("key"), TAKES); s.down(2, b); s.lost(1); s.up(2);
  assert.deepEqual(s.names(), ["octave"]);
  s.down(3, b); s.up(3);
  s.down(1, s.thing("key"), TAKES); s.lost(1);
  s.down(4, b); s.up(4);
  assert.deepEqual(s.names(), ["octave"]);
  s.down(5, s.thing("a row its press takes away")); s.lost(5);
  s.down(5, b); s.up(5);
  assert.deepEqual(s.names(), ["octave"], "nor when the next finger has the same number, as Android's do");
});

test("the first finger's own tap is pressed when another came down before it lifted", () => {
  const s = screen(); pressBesideFingers(s.win);
  s.down(1, s.thing("octave")); s.down(2, s.thing("key"), TAKES); s.up(1); s.up(2);
  assert.deepEqual(s.names(), ["octave"]);
});

test("nothing is pressed by a finger that lifts elsewhere, on what is disabled, or where something answered the press itself", () => {
  const s = screen(), other = s.thing("another"); pressBesideFingers(s.win);
  s.down(1, s.thing("key"), TAKES);
  s.down(2, s.thing("slid off")); s.up(2, { over: other });
  s.down(2, s.thing("moved")); s.move(2, 12); s.up(2);
  s.down(2, s.thing("disabled", { disabled: true })); s.up(2);
  s.down(2, s.thing("pad"), TAKES); s.up(2);
  s.down(2, s.thing("rack knob"), { takes: "touchstart" }); s.up(2);
  s.down(2, s.thing("a slot's button")); s.up(2, { takes: true }); // a press on release: it answers, and prevents the touchend
  s.down(2, s.thing("card gone", { plain: true })); s.up(2, { over: other });
  assert.deepEqual(s.names(), []);
});

test("two fingers on one button press it once, and each of two buttons is pressed", () => {
  const s = screen(), a = s.thing("a"), b = s.thing("b"); pressBesideFingers(s.win);
  s.down(1, a); s.down(2, a); s.up(2); s.up(1);
  assert.deepEqual(s.names(), ["a"]);
  s.down(1, a); s.down(2, b); s.up(1); s.up(2);
  assert.deepEqual(s.names(), ["a", "a", "b"]);
});

test("two taps on one button beside a finger count as a double tap, and on two, or apart, as two taps", () => {
  const s = screen(), a = s.thing("a"), b = s.thing("b"), counts = () => s.clicks.splice(0).map(([n, e]) => `${n} ${e.detail}`);
  pressBesideFingers(s.win);
  const tap = (el, at) => { s.at = at; s.down(2, el); s.up(2); };
  s.down(1, s.thing("key"), TAKES);
  tap(a, 1000); tap(a, 1300); tap(a, 1600); tap(a, 2000);
  assert.deepEqual(counts(), ["a 1", "a 2", "a 3", "a 1"]);
  tap(b, 2100); tap(a, 2200);
  assert.deepEqual(counts(), ["b 1", "a 1"]);
});

test("a press means what it was for as it began, through a key's repeats and a double click", () => {
  const b = new EventTarget();
  let up = "first pair";
  const pair = pressedOn(b, () => up);
  const hear = (type, props = {}) => { const e = new Event(type); for (const [k, v] of Object.entries(props)) Object.defineProperty(e, k, { value: v }); b.dispatchEvent(e); };
  const click = (detail, isTrusted = true) => pair({ detail, isTrusted });
  hear("pointerdown"); up = "second";
  assert.equal(click(1), "first pair", "a press that outlives what it was for");
  assert.equal(click(2), "first pair", "a double click's second is its first's");
  hear("pointerdown");
  assert.equal(click(1), "second", "the next press is a new one");
  hear("keydown", { key: "Enter" }); up = "third";
  assert.equal(click(0), "second");
  hear("keydown", { key: "Enter", repeat: true });
  assert.equal(click(0), "second", "a key held down goes on meaning its first stroke");
  hear("keydown", { key: "Tab" });
  assert.equal(click(0), "third", "no press sent this one: a screen reader's");
  hear("pointerdown"); up = "fourth";
  assert.equal(click(0, false), "fourth", "the app's own click()");
  assert.equal(click(1), "third", "which leaves a press still going on what it was");
  hear("pointerdown"); up = "fifth";
  assert.equal(click(1, false), "fourth", "a second finger's, which this file sends");
  hear("pointerdown"); hear("pointercancel"); up = "sixth";
  assert.equal(click(1), "sixth", "a press the browser took back, and then a screen reader's");
  hear("keydown", { key: " " });
  assert.equal(click(0, false), "sixth", "the app's own while Space is down");
  up = "seventh";
  assert.equal(click(0), "sixth", "and Space, let go, is still for what was up as it went down");
  hear("keydown", { key: " " }); up = "eighth";
  assert.equal(click(0, false), "eighth", "a key down is not the app's own click");
  hear("blur"); up = "ninth";
  assert.equal(click(0), "ninth", "nor anyone's once the keyboard has left with it");
});

test("a click the browser sends for that tap after all is stopped, once, there, and only until the next press or 800 ms", () => {
  const s = screen(); pressBesideFingers(s.win);
  s.down(1, s.thing("key"), TAKES); s.down(2, s.thing("octave")); s.up(2);
  assert.equal(s.click(203, 52).defaultPrevented, true);
  assert.equal(s.click(203, 52).defaultPrevented, false, "the second is a press of its own");
  const eats = (then) => { eatTapClick(200, 50, s.win); then(); return s.click(200, 50).defaultPrevented; };
  assert.equal(eats(() => s.click(400, 50)), true, "a click elsewhere is let by, and does not end it");
  assert.equal(eats(() => assert.equal(s.click(200, 50, 0).defaultPrevented, false, "a key's")), true, "nor does a key's");
  assert.equal(eats(() => s.down(3, s.thing("another"))), false, "a new press ends it");
  const [ms, end] = (eatTapClick(200, 50, s.win), s.timers.at(-1));
  assert.equal(ms, 800);
  end();
  assert.equal(s.click(200, 50).defaultPrevented, false, "and so does the time");
});

test("the second tap of a double tap is taken whole, there and in time, and nothing else is", () => {
  const TAP = ["pointerdown", "pointerup", "click", "dblclick"], s = screen();
  /** What of a press at `x` gets past the window, to what is under it. */
  const past = (x, detail = 1, types = TAP) => types.map((t) => s.send(t, { clientX: x, clientY: 50, detail })).filter((e) => !e.cancelBubble).map((e) => e.type);
  const again = (then) => { eatSecondTap(200, 50, s.win); then?.(); return past(210); };
  assert.deepEqual(again(), []);
  assert.deepEqual(past(210), TAP, "a third is a press of its own");
  assert.deepEqual(again(() => assert.deepEqual(past(0, 0, ["click"]), ["click"], "a key's click")), [], "which does not end it");
  assert.deepEqual(again(() => assert.deepEqual(past(260), TAP, "one elsewhere")), TAP, "which ends it");
  assert.deepEqual(again(() => s.send("input", {})), TAP, "something typed between them ends it too");
  eatSecondTap(200, 50, s.win);
  assert.deepEqual(past(210, 2, ["pointerup", "click"]), [], "the rest of one that came down before the first was answered");
  past(260);
  const late = s.timers.length;
  assert.deepEqual(again(() => { assert.equal(s.timers[late][0], 500); s.timers[late][1](); }), TAP, "one that comes later");
  // Down in time and held: it is still the second tap's as it lifts.
  const held = s.timers.length;
  eatSecondTap(200, 50, s.win);
  assert.deepEqual(past(200, 1, ["pointerdown"]), []);
  s.timers[held][1]();
  assert.deepEqual(past(200, 1, ["pointerup", "click"]), []);
  // Safari sends no click for a tap taken at its press: the next press is still its own.
  eatSecondTap(200, 50, s.win);
  assert.deepEqual(past(200, 1, ["pointerdown", "pointerup"]), []);
  assert.deepEqual(past(200), TAP);
});

test("a double click counts only where both of its presses were", () => {
  const dial = new EventTarget(), did = [];
  const hear = (type, at) => { const e = new Event(type); Object.defineProperty(e, "timeStamp", { value: at }); dial.dispatchEvent(e); };
  onDoublePress(dial, () => did.push("reset"));
  hear("pointerdown", 0); hear("dblclick", 20);
  assert.deepEqual(did, [], "the first was on what stood over it");
  hear("pointerdown", 5000); hear("pointerdown", 5200); hear("dblclick", 5220);
  assert.deepEqual(did, ["reset"]);
});
