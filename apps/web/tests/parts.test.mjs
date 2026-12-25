// parts.js's rules: when a press counts, and what it means (RFC-012's fifth
// rule), where an arrow goes, and where a sheet stands.
import assert from "node:assert/strict";
import { test } from "node:test";
import { HOLD_MS, arrow, besideButton, canGlass, createSlot, refuse, wireSlot } from "../parts.js";

const OFFER = { id: "offer" }, TAKE = { id: "take" }, STOP = { id: "stop", stops: true };

/** A slot on a clock the test moves. */
function slotAt(t = 0) {
  const clock = { t };
  return { clock, slot: createSlot({ now: () => clock.t }) };
}

test("a button that changed by itself takes no new press until the hold is over", () => {
  const { slot, clock } = slotAt();
  assert.equal(slot.begin(), null, "an empty one means nothing");
  slot.show(OFFER);
  clock.t = 1000;
  slot.show(TAKE);
  clock.t = 1000 + HOLD_MS - 1;
  assert.equal(slot.begin(), "held");
  clock.t = 1000 + HOLD_MS;
  assert.equal(slot.begin(), TAKE);
});

test("the first action, a change the player made, and the same action again have no hold", () => {
  const { slot, clock } = slotAt(50), again = { id: "take", words: "Take Soft Bell 2" };
  slot.show(OFFER);
  assert.equal(slot.begin(), OFFER, "the first");
  slot.show(TAKE, { byPlayer: true });
  assert.equal(slot.begin(), TAKE, "the player's");
  clock.t = 5000;
  slot.show(again);
  assert.equal(slot.begin(), again, "the same action, said again");
});

test("a Stop is held even when the player's press brought it", () => {
  const { slot } = slotAt();
  slot.show(OFFER);
  slot.show(STOP, { byPlayer: true });
  assert.equal(slot.begin(), "held");
});

/** A button on a page, pressed on its touch area, and wired to a slot whose every act puts the next action in
 *  it, so an act too many shows. `send` is a browser's event: the page hears it
 *  on its way down, then the button. It says whether it was prevented. */
function wired() {
  const page = new EventTarget(), button = new EventTarget(), { clock, slot } = slotAt(5000), did = [], heard = [];
  Object.assign(page, {
    defaultView: page, // one target for the page and its window
    elementFromPoint: (x) => (x && !send.shrunk ? button : null),
    PointerEvent: class extends Event { constructor(type, init) { super(type, init); Object.assign(this, { detail: init.detail, clientX: init.clientX, clientY: init.clientY }); } },
    setTimeout: () => {},
    // Node's own takes no plain `true` for the capture phase here, as a page does.
    removeEventListener: (type, fn, how) => EventTarget.prototype.removeEventListener.call(page, type, fn, how === true ? { capture: true } : how),
  });
  // What is sent to the button, a browser's or the page's own, the page hears first.
  button.dispatchEvent = (e) => { page.dispatchEvent(e); if (!e.cancelBubble) EventTarget.prototype.dispatchEvent.call(button, e); };
  Object.assign(button, { ownerDocument: page, contains: (e) => e === button, getBoundingClientRect: () => ({ left: 5, right: 40, top: 5, bottom: 36 }) });
  button.addEventListener("click", (e) => heard.push(e.detail));
  let n = 1;
  const show = (how) => slot.show({ id: `action ${n++}` }, how);
  show();
  wireSlot(button, slot, { act: (a) => { did.push(a.id); show({ byPlayer: true }); }, held: () => did.push("held") });
  const send = (type, { cancelable = true, ...init } = {}, at = button) => {
    const e = new Event(type, { cancelable });
    for (const [k, value] of Object.entries({ button: 0, clientX: 1, clientY: 1, isTrusted: true, targetTouches: [], ...init })) Object.defineProperty(e, k, { value });
    (at ?? page).dispatchEvent(e);
    return e.defaultPrevented;
  };
  return { clock, did, heard, show, send };
}

/** A finger has a new id each time it comes down. */
const FINGER = (s) => ({ pointerId: 100 + (s.finger ??= 0), pointerType: "touch" }), PEN = { pointerId: 8, pointerType: "pen" }, MOUSE = { pointerId: 1, pointerType: "mouse" };
const AWAY = { clientX: 0 };

/** What can happen, as the browsers send it (measured in Chromium, WebKit and
 *  Firefox). `who` and `to` say what it means, which is all the test's own
 *  reckoning reads. The right button is no `pointerdown` with the left one down. */
const STEPS = {
  "a finger goes down": { who: "finger", to: "down", send: (s) => { s.finger = (s.finger ?? 0) + 1; s("pointerdown", FINGER(s)); } },
  "the finger lifts": { who: "finger", to: "up", send: (s) => { s("pointerup", FINGER(s)); if (!s("touchend")) s("click", { detail: 1 }); } },
  "the finger lifts off the button": { who: "finger", to: "off", send: (s) => { s("pointerup", { ...FINGER(s), ...AWAY }); if (!s("touchend")) s("click", { detail: 1 }); } },
  "the page scrolls under the finger": { who: "finger", to: "off", send: (s) => { s("pointercancel", FINGER(s)); s("touchend"); } },
  "the finger's end never comes": { who: "finger", to: "off" },
  "a pen goes down": { who: "pen", to: "down", send: (s) => s("pointerdown", PEN) },
  "the pen lifts": { who: "pen", to: "up", send: (s) => { s("pointerup", PEN); s("click", { detail: 1 }); } },
  "the mouse goes down": { who: "mouse", to: "down", send: (s) => s("pointerdown", MOUSE) },
  "the mouse lets go": { who: "mouse", to: "up", send: (s) => { s("pointerup", MOUSE); s("click", { detail: 1 }); } },
  "the mouse lets go, and sends no click": { who: "mouse", to: "up", send: (s) => s("pointerup", MOUSE) },
  "the mouse lets go elsewhere": { who: "mouse", to: "off", send: (s) => { s("pointerup", { ...MOUSE, ...AWAY }, null); s("click", { detail: 1 }, null); } },
  "the mouse opens a menu and lets go": { who: "mouse", to: "off", send: (s) => { s("contextmenu", MOUSE); s("pointerup", MOUSE); s("click", { detail: 1 }); } },
  "the mouse's end never comes": { who: "mouse", to: "off" },
  "the mouse's right button": { to: "nothing", not: "mouse", send: (s) => { s("pointerdown", { ...MOUSE, button: 2 }); s("contextmenu", MOUSE); s("pointerup", { ...MOUSE, button: 2 }); } },
  "Enter goes down": { to: "press", send: (s) => { if (!s("keydown", { key: "Enter" })) s("click", { detail: 0 }); } },
  "Enter repeats": { to: "nothing", send: (s) => { if (!s("keydown", { key: "Enter", repeat: true })) s("click", { detail: 0 }); } },
  "a screen reader presses": { to: "press", send: (s) => s("click", { detail: 0 }) },
  "the button changes by itself": { to: "change" },
  "the button shrinks from under the hand": { to: "nothing", send: (s) => { s.shrunk = true; } },
  "300 ms go by": { to: "wait" },
};

test("in any order of events a press does what the button said as it began, once, by one click, and only when it ends on the button", () => {
  const names = Object.keys(STEPS), LONG = 5;
  let ran = 0;
  // Every order there can be: a pointer lifts only once it is down.
  const walk = (steps, down) => {
    if (steps.length === LONG) return void check(steps);
    for (const name of names) {
      const { who, to, not } = STEPS[name];
      if ((who && (to === "down") === down.includes(who)) || down.includes(not)) continue;
      walk([...steps, name], !who ? down : to === "down" ? [...down, who] : down.filter((w) => w !== who));
    }
  };
  const check = (steps) => {
    ran++;
    const { clock, did, heard, show, send } = wired();
    // The rule, reckoned apart: the last pointer down on it is the press, with
    // what it means and its end. A key's, or a screen reader's, is one of its own.
    const want = [];
    let now = 1, held = false, press = null, clicks = 0;
    const begin = () => { if (held) want.push("held"); return held ? null : now; };
    const act = (n) => { if (n) { want.push(`action ${n}`); now++; } }; // the player's change: no wait of its own
    for (const name of steps) {
      const { who, to, send: does } = STEPS[name];
      if (to === "down") press = { who, means: begin() };
      if (to === "up" && press?.who === who) { const { means } = press; press = null; clicks++; act(means); }
      if (to === "off" && press?.who === who) press = null;
      if (to === "press") act(begin());
      if (to === "change") { now++; held = true; show(); }
      if (to === "wait") { held = false; clock.t += HOLD_MS; }
      does?.(send);
    }
    if (did.join() !== want.join()) assert.fail(`${steps.join(", then ")}: did [${did.join()}], not [${want.join()}]`);
    if (heard.filter(Boolean).join() !== Array(clicks).fill(1).join()) assert.fail(`${steps.join(", then ")}: the page heard [${heard.join()}], not ${clicks} clicks of a pointer`);
  };
  walk([], []);
  assert.ok(ran > 80_000, `${ran} orders`);
});

test("the rest of a press is stopped wherever it lands, and the next press's own is not", () => {
  const { send, did } = wired(), away = () => send("click", { detail: 1 }, null);
  send("pointerdown", MOUSE);
  send("pointerup", MOUSE);
  assert.equal(away(), true, "its click, on the sheet it opened");
  assert.equal(send("click", { detail: 0 }, null), false, "a key's click, or a screen reader's, is nobody's rest");
  send("pointerdown", FINGER({}), null);
  assert.equal(away(), false, "another press's click");
  send("pointerdown", MOUSE);
  send("pointerdown", MOUSE, null);
  send("pointerup", MOUSE, null);
  assert.equal(away(), false, "nor the next press's, where this one's end never came");
  send("keydown", { key: "Enter" });
  assert.equal(send("keydown", { key: "Enter", repeat: true }, null), true, "a held key's repeat, on what now has the keyboard");
  assert.equal(send("keydown", { key: "a", repeat: true }, null), false, "another key's");
  send("keyup", { key: "Enter" }, null);
  assert.equal(send("keydown", { key: "Enter", repeat: true }, null), false, "once the key is up");
  assert.deepEqual(did, ["action 1"], "a key acts by its click");
});

test("a finger that rested on it for over a second beside another asks for nothing, and one alone, or a mouse, may take its time", () => {
  const { send, did } = wired(), after = (ms, who, fingers) => {
    send("pointerdown", { ...who, timeStamp: 0 });
    if (fingers) send("touchstart", { touches: Array(fingers).fill({}) });
    send("pointerup", { ...who, timeStamp: ms });
    return did.length;
  };
  assert.deepEqual([after(1000, FINGER({}), 2), after(1001, FINGER({}), 2), after(5000, FINGER({}), 1), after(5000, MOUSE)], [1, 1, 2, 3]);
});

test("a tap is stopped at its touchend only when its press was heard, so a screen reader's still sends its click", () => {
  const { clock, send, show, did } = wired();
  assert.equal(send("touchend"), false);
  send("click", { detail: 1 });
  assert.deepEqual(did, ["action 1"]);
  send("pointerdown", FINGER({}));
  send("pointerup", FINGER({}));
  assert.equal(send("touchend"), true);
  assert.equal(send("touchend", { cancelable: false }), false);
  assert.deepEqual(did, ["action 1", "action 2"]);
  send("pointerdown", FINGER({}));
  send("pointerup", { ...FINGER({}), ...AWAY });
  show();
  clock.t += HOLD_MS;
  send("pointerdown", FINGER({}), null);
  send("click", { detail: 1 });
  assert.deepEqual(did, ["action 1", "action 2", "action 4"], "which means what it says by now, not what a finger that slid off it meant");
});

test("arrows walk a list round, and Home and End go to its ends", () => {
  assert.deepEqual(["ArrowUp", "ArrowDown", "Home", "End", "a"].map((k) => arrow(k, 0, 3)), [2, 1, 0, 2, null]);
  assert.equal(arrow("ArrowDown", 2, 3), 0);
  assert.deepEqual(["ArrowUp", "ArrowDown", "Home", "End"].map((k) => arrow(k, -1, 0)), [null, null, null, null], "an empty one has no stops");
  assert.deepEqual(["ArrowLeft", "ArrowRight", "ArrowDown"].map((k) => arrow(k, 1, 3, { across: true })), [0, 2, null]);
});

test("a sheet stands beside its button and inside the page", () => {
  const page = { w: 1000, h: 700 }, sheet = { w: 380, h: 300 };
  assert.deepEqual(besideButton({ left: 20, top: 10, width: 36, height: 36 }, sheet, page), { x: 20, y: 54 }, "from the left, under it");
  assert.deepEqual(besideButton({ left: 950, top: 10, width: 36, height: 36 }, sheet, page), { x: 606, y: 54 }, "from the right, its edge to the button's");
  assert.deepEqual(besideButton({ left: 480, top: 640, width: 36, height: 36 }, sheet, page), { x: 480, y: 332 }, "above it when there's no room below");
  assert.deepEqual(besideButton({ left: 995, top: 350, width: 36, height: 36 }, { w: 380, h: 690 }, page), { x: 612, y: 8 }, "never off the page");
});

test("what is refused stays a button, says why, and comes back whole", () => {
  const attrs = new Map();
  const b = { dataset: {}, setAttribute: (k, v) => attrs.set(k, v), removeAttribute: (k) => attrs.delete(k) };
  refuse(b, "Nothing to breed toward yet. Make a few picks first, then evolve.");
  assert.equal(attrs.get("aria-disabled"), "true");
  assert.equal(attrs.get("aria-description"), "Nothing to breed toward yet. Make a few picks first, then evolve.");
  assert.equal(b.dataset.why, "Nothing to breed toward yet. Make a few picks first, then evolve.");
  refuse(b, null);
  assert.equal(attrs.size, 0);
  assert.deepEqual(b.dataset, {});
});

test("glass is offered only where the browser can draw it", () => {
  assert.equal(canGlass({ supports: () => true }), true);
  assert.equal(canGlass({ supports: () => false }), false);
  assert.equal(canGlass(undefined), false);
});
