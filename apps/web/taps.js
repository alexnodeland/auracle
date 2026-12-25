// A finger's tap and its click.
//
// A browser makes a click of a tap only while that finger is the one finger on
// the screen. With a key held, or two buttons pressed at once, neither finger's
// lift sends one, and most of the app is pressed by a click: so a hand holding
// a chord left the other hand no buttons (#726). `pressBesideFingers` sends the
// click that is missing. A tap by itself is the browser's, as ever.
// main.js only starts it; tests/taps.test.mjs holds the rule.

/** A finger that has gone this far is drawing, scrolling or turning. */
const SLOP_PX = 10;
/** What is pressed and nothing else. A click elsewhere is somebody's too (a
 *  card, a row of the bank, the floor beside an open menu), but a press this
 *  long there was a hold (the model view, a module's menu), and two fingers
 *  resting there may be a pinch or a scroll that never began. */
const CONTROL = "button, a[href], label, summary, input, select, textarea, [role=button], [role=switch], [role=tab]";
const HOLD_MS = 480;
/** Where a finger beside another is a pinch, however still it is. */
const PINCHED = "#rack-scroll";

/** Does the lift of finger `f` press what it came down on? Only beside
 *  another finger, where the browser won't. Not once it has moved, or was a
 *  hold, or where something took the press for itself (a key, a pad, a dial:
 *  each prevents its pointerdown, or its touchstart). And not where it may be
 *  half of a scroll or a pinch: another finger that nothing took has moved,
 *  or both rest on what isn't a control. */
export function presses(f) {
  const beside = [...f.beside];
  if (!beside.length || f.moved || f.taken() || f.answered || (f.ms > HOLD_MS && !f.control)) return false;
  return !beside.some((o) => (o.pinched && f.pinched) || (!o.taken() && (o.moved || !(f.control || o.control))));
}

/** Send a tap's click where another finger keeps the browser from it. */
export function pressBesideFingers(win = window) {
  const page = win.document;
  const down = new Map(); // a touch's identifier -> its finger
  const pointer = new WeakMap(); // an element -> the last pointerdown on it
  const on = { capture: true, passive: true };
  // A key redrawn under its finger takes that finger's lift with it, so what
  // is still down is read off each event.
  const drop = (e) => { for (const id of [...down.keys()]) if (![...e.touches].some((t) => t.identifier === id)) down.delete(id); };

  win.addEventListener("pointerdown", (e) => pointer.set(e.target, e), on);
  win.addEventListener("touchstart", (e) => {
    drop(e);
    for (const t of e.changedTouches) {
      const by = [pointer.get(t.target), e];
      const f = {
        target: t.target, x: t.clientX, y: t.clientY, at: e.timeStamp, ms: 0, moved: false, answered: false, beside: new Set(down.values()),
        control: t.target.closest?.(CONTROL) || null,
        pinched: !!t.target.closest?.(PINCHED),
        taken: () => by.some((d) => d?.defaultPrevented) || t.target.matches?.("input[type=range]"),
      };
      for (const o of f.beside) o.beside.add(f);
      down.set(t.identifier, f);
    }
  }, on);
  win.addEventListener("touchmove", (e) => {
    for (const t of e.changedTouches) {
      const f = down.get(t.identifier);
      if (f && Math.hypot(t.clientX - f.x, t.clientY - f.y) > SLOP_PX) f.moved = true;
    }
  }, on);
  win.addEventListener("touchcancel", drop, on);
  // Last to hear the lift: by now whoever answers it itself has (a hold's end,
  // a tap on the rack, a button that acts on its own release).
  win.addEventListener("touchend", (e) => {
    const lifted = [...e.changedTouches].map((t) => [t, down.get(t.identifier)]).filter(([, f]) => f);
    drop(e);
    for (const [t, f] of lifted) {
      f.ms = e.timeStamp - f.at;
      if (e.defaultPrevented || !presses(f) || f.target.closest?.(":disabled")) continue;
      const under = page.elementFromPoint(t.clientX, t.clientY);
      if (f.control ? !f.control.contains(under) : under !== f.target) continue;
      for (const o of f.beside) if (o.control && o.control === f.control) o.answered = true; // two fingers on it: one press
      f.target.dispatchEvent(new win.PointerEvent("click", { bubbles: true, cancelable: true, composed: true, view: win, detail: 1, clientX: t.clientX, clientY: t.clientY, pointerType: "touch" }));
      eatTapClick(t.clientX, t.clientY, win); // should the browser send one after all
    }
  });
}

/** The click a finger's tap makes after its lift, at (x, y), when the tap
 *  has already been answered: taken, once; the next press, or a moment,
 *  lets it go. */
export function eatTapClick(x, y, win = window) {
  const eat = (c) => {
    if (Math.hypot(c.clientX - x, c.clientY - y) > 10) return;
    c.stopPropagation();
    c.preventDefault();
    done();
  };
  const done = () => {
    win.removeEventListener("click", eat, true);
    win.removeEventListener("pointerdown", done, true);
  };
  win.addEventListener("click", eat, true);
  win.addEventListener("pointerdown", done, true);
  win.setTimeout(done, 800);
}
