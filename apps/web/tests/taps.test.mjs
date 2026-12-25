// A finger's tap and its click (apps/web/taps.js, #726): which lift of a
// finger beside another presses what is under it, and that it presses once.
// That a browser really sends none there is second_finger.spec.js's.
import assert from "node:assert/strict";
import { test } from "node:test";
import { eatTapClick, pressBesideFingers, presses } from "../taps.js";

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
    ["a button held long", { ms: 2000 }, [key], true],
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
    // Node's own takes no plain `true` for the capture phase here, as a page does.
    removeEventListener: (type, fn, capture) => EventTarget.prototype.removeEventListener.call(win, type, fn, { capture }),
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
    for (const [k, v] of Object.entries(props)) Object.defineProperty(e, k, { value: v });
    if (cancel) e.preventDefault();
    win.dispatchEvent(e);
    return e;
  };
  const touches = () => [...on.values()];
  return {
    win, clicks, timers, thing,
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
    click: (x, y) => send("click", { clientX: x, clientY: y }),
    names: () => clicks.map(([n]) => n),
  };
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
  s.down(2, s.thing("a slot's button")); s.up(2, { takes: true }); // parts.js: it acts on its release and prevents the touchend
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

test("a click the browser sends for that tap after all is stopped, once, there, and only until the next press or 800 ms", () => {
  const s = screen(); pressBesideFingers(s.win);
  s.down(1, s.thing("key"), TAKES); s.down(2, s.thing("octave")); s.up(2);
  assert.equal(s.click(203, 52).defaultPrevented, true);
  assert.equal(s.click(203, 52).defaultPrevented, false, "the second is a press of its own");
  const eats = (then) => { eatTapClick(200, 50, s.win); then(); return s.click(200, 50).defaultPrevented; };
  assert.equal(eats(() => s.click(400, 50)), true, "a click elsewhere is let by, and does not end it");
  assert.equal(eats(() => s.down(3, s.thing("another"))), false, "a new press ends it");
  const [ms, end] = (eatTapClick(200, 50, s.win), s.timers.at(-1));
  assert.equal(ms, 800);
  end();
  assert.equal(s.click(200, 50).defaultPrevented, false, "and so does the time");
});
