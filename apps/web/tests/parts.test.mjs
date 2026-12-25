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

test("a press means what the button said when the press began", () => {
  const { slot } = slotAt();
  slot.show(OFFER);
  assert.equal(slot.down(), "ok");
  slot.show(TAKE);
  assert.equal(slot.up(), OFFER);
  assert.equal(slot.up(), null, "one press, one act");
});

test("a button that changed by itself takes no new press until the hold is over", () => {
  const { slot, clock } = slotAt();
  slot.show(OFFER);
  clock.t = 1000;
  slot.show(TAKE);
  clock.t = 1000 + HOLD_MS - 1;
  assert.equal(slot.down(), "held");
  assert.equal(slot.up(), null);
  clock.t = 1000 + HOLD_MS;
  assert.equal(slot.down(), "ok");
  assert.equal(slot.up(), TAKE);
});

test("the first action, a change the player made, and the same action again have no hold", () => {
  const { slot, clock } = slotAt(50);
  slot.show(OFFER);
  assert.equal(slot.down(), "ok", "the first");
  slot.show(TAKE, { byPlayer: true });
  assert.equal(slot.down(), "ok", "the player's");
  clock.t = 5000;
  slot.show({ id: "take", words: "Take Soft Bell 2" });
  assert.equal(slot.down(), "ok", "the same action, said again");
});

test("a Stop is held even when the player's press brought it", () => {
  const { slot } = slotAt();
  slot.show(OFFER);
  slot.show(STOP, { byPlayer: true });
  assert.equal(slot.down(), "held");
});

test("an empty slot, and a press the browser took away, mean nothing", () => {
  const { slot } = slotAt();
  assert.equal(slot.down(), "none");
  slot.show(OFFER);
  slot.down();
  slot.cancel();
  assert.equal(slot.up(), null);
});

/** A button on a page, wired to a slot whose every act puts the next action in
 *  it, so an act too many shows. `send` is a browser's event: the page hears it
 *  on its way down, then the button. It says whether it was prevented. */
function wired() {
  const page = new EventTarget(), button = new EventTarget(), { clock, slot } = slotAt(5000), did = [];
  Object.assign(page, { elementFromPoint: (x) => (x ? button : null) });
  Object.assign(button, { ownerDocument: page, contains: (e) => e === button });
  let n = 1;
  const show = (how) => slot.show({ id: `action ${n++}` }, how);
  show();
  wireSlot(button, slot, { act: (a) => { did.push(a.id); show({ byPlayer: true }); }, held: () => did.push("held") });
  const send = (type, { cancelable = true, ...init } = {}, at = button) => {
    const e = Object.assign(new Event(type, { cancelable }), { button: 0, clientX: 1, clientY: 1, targetTouches: [] }, init);
    page.dispatchEvent(e);
    if (at === button && !e.cancelBubble) button.dispatchEvent(e);
    return e.defaultPrevented;
  };
  return { clock, did, show, send };
}

const FINGER = { pointerId: 7, pointerType: "touch" }, PEN = { pointerId: 8, pointerType: "pen" }, MOUSE = { pointerId: 1, pointerType: "mouse" };
const AWAY = { clientX: 0 };

/** What can happen, as the browsers send it (measured in Chromium, WebKit and
 *  Firefox). `who` and `to` say what it means, which is all the test's own
 *  reckoning reads. The right button is no `pointerdown` with the left one down. */
const STEPS = {
  "a finger goes down": { who: "finger", to: "down", send: (s) => s("pointerdown", FINGER) },
  "the finger lifts": { who: "finger", to: "up", send: (s) => { s("pointerup", FINGER); if (!s("touchend")) s("click", { detail: 1 }); } },
  "the finger lifts off the button": { who: "finger", to: "off", send: (s) => { s("pointerup", { ...FINGER, ...AWAY }); if (!s("touchend")) s("click", { detail: 1 }); } },
  "the page scrolls under the finger": { who: "finger", to: "off", send: (s) => { s("pointercancel", FINGER); s("touchend"); } },
  "a pen goes down": { who: "pen", to: "down", send: (s) => s("pointerdown", PEN) },
  "the pen lifts": { who: "pen", to: "up", send: (s) => { s("pointerup", PEN); s("click", { detail: 1 }); } },
  "the mouse goes down": { who: "mouse", to: "down", send: (s) => s("pointerdown", MOUSE) },
  "the mouse lets go": { who: "mouse", to: "up", send: (s) => { s("pointerup", MOUSE); s("click", { detail: 1 }); } },
  "the mouse lets go, and sends no click": { who: "mouse", to: "up", send: (s) => s("pointerup", MOUSE) },
  "the mouse lets go elsewhere": { who: "mouse", to: "off", send: (s) => { s("pointerup", { ...MOUSE, ...AWAY }, null); s("click", { detail: 1 }, null); } },
  "the mouse opens a menu and lets go": { who: "mouse", to: "off", send: (s) => { s("contextmenu", MOUSE); s("pointerup", MOUSE); s("click", { detail: 1 }); } },
  "the mouse's right button": { to: "nothing", not: "mouse", send: (s) => { s("pointerdown", { ...MOUSE, button: 2 }); s("contextmenu", MOUSE); s("pointerup", { ...MOUSE, button: 2 }); } },
  "Enter goes down": { to: "press", send: (s) => { if (!s("keydown", { key: "Enter" })) s("click", { detail: 0 }); } },
  "Enter repeats": { to: "nothing", send: (s) => { if (!s("keydown", { key: "Enter", repeat: true })) s("click", { detail: 0 }); } },
  "a screen reader presses": { to: "press", send: (s) => s("click", { detail: 0 }) },
  "the button changes by itself": { to: "change" },
  "300 ms go by": { to: "wait" },
};

test("in any order of events a press does what the button said as it began, once, and only when it ends on the button", () => {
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
    const { clock, did, show, send } = wired();
    // The rule, reckoned apart: one press at a time, what it means, its end.
    const want = [];
    let now = 1, held = false, press = null;
    const begin = () => { if (held) want.push("held"); return held ? null : now; };
    const act = (n) => { if (n) { want.push(`action ${n}`); now++; } }; // the player's change: no wait of its own
    for (const name of steps) {
      const { who, to, send: does } = STEPS[name];
      if (to === "down") press ??= { who, means: begin() };
      if (to === "up" && press?.who === who) { const { means } = press; press = null; act(means); }
      if (to === "off" && press?.who === who) press = null;
      if (to === "press" && !press) act(begin());
      if (to === "change") { now++; held = true; show(); }
      if (to === "wait") { held = false; clock.t += HOLD_MS; }
      does?.(send);
    }
    if (did.join() !== want.join()) assert.fail(`${steps.join(", then ")}: did [${did.join()}], not [${want.join()}]`);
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
  send("pointerdown", FINGER, null);
  assert.equal(away(), false, "another press's click");
  send("keydown", { key: "Enter" });
  assert.equal(send("keydown", { key: "Enter", repeat: true }, null), true, "a held key's repeat, on what now has the keyboard");
  assert.equal(send("keydown", { key: "a", repeat: true }, null), false, "another key's");
  send("keyup", { key: "Enter" }, null);
  assert.equal(send("keydown", { key: "Enter", repeat: true }, null), false, "once the key is up");
  assert.deepEqual(did, ["action 1", "action 2"]);
});

test("a tap is stopped at its touchend only when its press was heard, so a screen reader's still sends its click", () => {
  const { send, did } = wired();
  assert.equal(send("touchend"), false);
  send("click", { detail: 1 });
  assert.deepEqual(did, ["action 1"]);
  send("pointerdown", FINGER);
  send("pointerup", FINGER);
  assert.equal(send("touchend"), true);
  assert.equal(send("touchend", { cancelable: false }), false);
  assert.deepEqual(did, ["action 1", "action 2"]);
});

test("the other keys are not presses", () => {
  const { send, did } = wired();
  assert.deepEqual(["a", "Tab", "Escape", "ArrowDown"].map((key) => send("keydown", { key })), [false, false, false, false]);
  assert.equal(send("keydown", { key: " " }), true);
  assert.deepEqual(did, ["action 1"]);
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
