// A finger's tap and its click.
//
// A browser makes a click of a tap only while that finger is the one finger on
// the screen. With a key held, or two buttons pressed at once, neither finger's
// lift sends one, and most of the app is pressed by a click: so a hand holding
// a chord left the other hand no buttons (#726). `pressBesideFingers` sends the
// click that is missing. A tap by itself is the browser's, as ever.
// And what a press was for: `pressedOn` says what a button meant when it began,
// and holds a button that may change under its press to one click for each.
// The one place for all three: main.js starts the first and asks the second,
// parts.js's main action is held by the third, and `eatTapClick` stops what a
// press leaves behind it for all of them. `eatSecondTap` stops the other half of
// a double tap, on what the first half put there. tests/taps.test.mjs has the rules.

/** A finger that has gone this far is drawing, scrolling or turning. */
const SLOP_PX = 10;
/** What is pressed and nothing else. A click elsewhere is somebody's too (a
 *  card, a row of the bank, the floor beside an open menu), but a press this
 *  long there was a hold (the model view, a module's menu), and two fingers
 *  resting there may be a pinch or a scroll that never began. */
const CONTROL = "button, a[href], label, summary, input, select, textarea, [role=button], [role=switch], [role=tab]";
const HOLD_MS = 480;
/** On a control, a finger that stayed longer than this was at rest: a hand
 *  that leans on REC while the other plays asks for nothing as it lifts. */
const LONGEST_MS = 1000;
/** Two taps on one control within this are a double tap, as Chromium counts
 *  one finger's. */
const DOUBLE_MS = 350;
/** Where a finger beside another is a pinch, however still it is. */
const PINCHED = "#rack-scroll";

/** Does the lift of finger `f` press what it came down on? Only beside
 *  another finger, where the browser won't. Not once it has moved, or stayed
 *  too long, or where something took the press for itself (a key, a pad, a dial:
 *  each prevents its pointerdown, or its touchstart). And not where it may be
 *  half of a scroll or a pinch: another finger that nothing took has moved,
 *  or both rest on what isn't a control. */
export function presses(f) {
  const beside = [...f.beside];
  if (!beside.length || f.moved || f.taken() || f.answered || f.ms > (f.control ? LONGEST_MS : HOLD_MS)) return false;
  return !beside.some((o) => (o.pinched && f.pinched) || (!o.taken() && (o.moved || !(f.control || o.control))));
}

/** Send a tap's click where another finger keeps the browser from it. */
export function pressBesideFingers(win = window) {
  const page = win.document;
  const down = new Map(); // a touch's identifier -> its finger
  const pointer = new WeakMap(); // an element -> the last pointerdown on it
  const on = { capture: true, passive: true };
  let last = null; // the last press it sent: what on, when, and the how-manieth
  // A key redrawn under its finger takes that finger's lift with it, so what
  // is still down is read off each event.
  const drop = (e) => { for (const id of [...down.keys()]) if (![...e.touches].some((t) => t.identifier === id)) down.delete(id); };

  win.addEventListener("pointerdown", (e) => pointer.set(e.target, e), on);
  win.addEventListener("touchstart", (e) => {
    drop(e);
    for (const t of e.changedTouches) down.delete(t.identifier); // a number used again is a new finger's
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
      const what = f.control || f.target, again = last?.what === what && f.at - last.at < DOUBLE_MS;
      last = { what, at: e.timeStamp, n: again ? last.n + 1 : 1 };
      press(f.target, t, last.n, win);
    }
  });
}

/** One click on `on`, for a press let go at `at`, the `n`th in a row there; and
 *  none of the browser's own after it. */
function press(on, at, n, win) {
  on.dispatchEvent(new win.PointerEvent("click", { bubbles: true, cancelable: true, composed: true, view: win, detail: n, clientX: at.clientX, clientY: at.clientY, pointerType: at.pointerType ?? "touch" }));
  eatTapClick(at.clientX, at.clientY, win);
}

/** What a click on `button` meant: `now()` as its press began, whatever it has
 *  come to since (another finger, or a reply, may change it under a press). A
 *  key held down goes on meaning what its first stroke did, and a double
 *  click's second click what its first did. A click no press sent (the app's
 *  own `click()`, a screen reader's) means what `now()` says.
 *
 *  `onRelease` is for a button that may change under its press, as the main
 *  action does: see `pressOnRelease`. */
export function pressedOn(button, now, { onRelease = false } = {}) {
  let began = null, first, key = null, last = null;
  if (onRelease) pressOnRelease(button, () => { began = null; });
  button.addEventListener("pointerdown", (e) => { if (!e.button) began = { on: now(), by: e.pointerId }; });
  button.addEventListener("pointercancel", (e) => { if (began?.by === e.pointerId) began = null; });
  button.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    if (!e.repeat) first = now();
    key = { on: first };
  });
  button.addEventListener("blur", () => { key = null; }); // let go elsewhere, it sends no click here
  return (click) => {
    if (!click.isTrusted && !click.detail) return now(); // the app's own: a press still going on is not over
    if (!click.detail) { // a key's, or a screen reader's; nor is a pointer's over
      const by = key;
      key = null;
      return by ? by.on : now();
    }
    if (click.detail < 2) last = began ? began.on : now();
    began = null;
    return last;
  };
}

/** Press `button` as it is let go, with one click of ours: the browser sends
 *  none beside another finger, none (for a mouse) once the words that were
 *  pressed are gone, and one to somewhere else once the button has shrunk from
 *  under the hand. So a press counts that ends on the button, or where the
 *  button was as it began; `missed` hears of one that didn't. The last finger
 *  on it is the one that presses, so one whose end never comes holds nothing
 *  up. The click is a press like any other to the page, which takes the
 *  keyboard off the button and shuts what it is outside of. A key's is the
 *  browser's own, once however long it is held. */
function pressOnRelease(button, missed) {
  const page = button.ownerDocument, win = page.defaultView;
  let by = null, touched = false, letGo = () => {};
  button.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    const over = new AbortController(), on = { capture: true, passive: true, signal: over.signal };
    const was = button.getBoundingClientRect();
    // As wide as the button, and as far as the touch area it was pressed on.
    const inside = (v, from, to, down) => v >= Math.min(from, down) && v <= Math.max(to, down);
    let beside = false;
    by = e;
    touched ||= e.pointerType !== "mouse";
    const done = (u) => {
      if (u.pointerId !== e.pointerId) return;
      over.abort();
      const mine = by === e, rested = beside && u.timeStamp - e.timeStamp > LONGEST_MS;
      if (mine) by = null;
      const there = button.contains(page.elementFromPoint(u.clientX, u.clientY)) || (inside(u.clientX, was.left, was.right, e.clientX) && inside(u.clientY, was.top, was.bottom, e.clientY));
      letGo(); // what stops another finger's click would stop this one's too
      if (mine && u.type === "pointerup" && there && !rested) return void press(button, u, 1, win);
      if (mine) missed();
      if (u.type !== "pointerdown") letGo = eatTapClick(u.clientX, u.clientY, win); // that one is the next press
    };
    // The same mouse's next press is an end too, should its own never come (a
    // dialog over it). A Mac's Ctrl-click opens a menu, and is no press.
    for (const t of ["pointerup", "pointercancel", "pointerdown", ...(e.pointerType === "mouse" ? ["contextmenu"] : [])]) page.addEventListener(t, done, on);
    page.addEventListener("touchstart", (t) => { beside ||= t.touches.length > 1; }, on);
  });
  // Stopped here, a finger's tap sends nothing more: no click, and no
  // mousedown to put the keyboard in a field that has just come under it.
  button.addEventListener("touchend", (e) => {
    if (touched && e.cancelable) e.preventDefault();
    touched = e.targetTouches.length > 0;
  });
  // Its repeats would press what its action has put the keyboard on.
  button.addEventListener("keydown", (e) => {
    if (e.repeat || (e.key !== "Enter" && e.key !== " ")) return;
    const up = new AbortController(), on = { capture: true, signal: up.signal };
    page.addEventListener("keydown", (k) => { if (k.repeat && k.key === e.key) { k.preventDefault(); k.stopImmediatePropagation(); } }, on);
    page.addEventListener("keyup", () => up.abort(), on);
  });
}

/** The click a press makes after its release at (x, y), when the press has
 *  already been answered: taken, once, wherever it lands; the next press, a
 *  moment, or what this returns lets it go. A click with no count is a key's,
 *  or the app's own. */
export function eatTapClick(x, y, win = window) {
  const eat = (c) => {
    if (!c.detail || Math.hypot(c.clientX - x, c.clientY - y) > SLOP_PX) return;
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
  return done;
}

/** How soon a second tap is still the first one's, and how near. */
const AGAIN_MS = 500;
const AGAIN_PX = 24;
const TAP = ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "dblclick"];

/** The second tap of a double tap at (x, y), when the first has put something
 *  else there: taken whole, from its press to its double click, so it presses
 *  nothing.
 *  Its touch events go by, for who counts the fingers down (above), and for a
 *  scroll begun there. The next press ends it, wherever it is, and so does one
 *  elsewhere first, or anything typed between them (Find opened, a name put in
 *  and its row pressed is no double tap); a key's click is its own. */
export function eatSecondTap(x, y, win = window) {
  const over = new AbortController();
  let down = false; // it has come down
  const eat = (e) => {
    if (e.type === "click" && !e.detail) return;
    const near = Math.hypot(e.clientX - x, e.clientY - y) <= AGAIN_PX;
    if (e.type === "pointerdown") {
      if (down || !near) return over.abort(); // a third, or one elsewhere: a press of its own
      down = true;
    }
    if (!near) return; // with no press heard, it came down before the first was answered (a slow page)
    e.stopPropagation();
    e.preventDefault();
  };
  for (const t of TAP) win.addEventListener(t, eat, { capture: true, signal: over.signal });
  win.addEventListener("input", () => { if (!down) over.abort(); }, { capture: true, signal: over.signal });
  win.setTimeout(() => { if (!down) over.abort(); }, AGAIN_MS);
  win.setTimeout(() => over.abort(), AGAIN_MS + LONGEST_MS);
}

/** `act` on a double click whose two presses were both on `el`. The browser
 *  sends one to what the second press was on, though the first was on something
 *  over it, gone since. */
export function onDoublePress(el, act) {
  let last = -Infinity, both = false;
  el.addEventListener("pointerdown", (e) => {
    both = e.timeStamp - last < LONGEST_MS;
    last = e.timeStamp;
  });
  el.addEventListener("dblclick", (e) => { if (both) act(e); });
}
