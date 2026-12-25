// What the parts do (parts.css draws them). Three rules of RFC-012 live here,
// so no screen has to keep them itself:
// - a press acts on what the button said when the press began, and a button
//   that changed by itself takes no new press for a moment (`createSlot`);
// - what is refused stays a button and says why (`refuse`);
// - one sheet at a time, put back where it came from (`openSheet`).
// Nothing here draws or names a screen's own controls.
const { eatTapClick } = await import(`./taps.js${new URL(import.meta.url).search}`);

/** How long a button that changed by itself takes no new press. Long enough
 *  for a finger already on its way to land, short enough to miss. */
export const HOLD_MS = 300;

/** The one place a screen's main action sits. `show(what, {byPlayer})` puts
 *  an action in it; `down()` begins a press and `up()` ends it, returning the
 *  action the press meant, or null. A press begun inside the hold means
 *  nothing, and `down()` says so (`"held"`) for the button to show it was
 *  touched. A change the player made has no hold, unless what came is a Stop,
 *  which a second tap must not hit. */
export function createSlot({ now = () => performance.now(), hold = HOLD_MS } = {}) {
  let cur = null, since = -Infinity, meant = null;
  return {
    get action() { return cur; },
    show(what, { byPlayer = false } = {}) {
      const same = cur && what && cur.id === what.id;
      const first = cur === null;
      cur = what;
      if (!same && !first && (!byPlayer || what?.stops)) since = now();
    },
    down() {
      meant = null;
      if (!cur) return "none";
      if (now() - since < hold) return "held"; // voice: name
      meant = cur;
      return "ok";
    },
    up() { const m = meant; meant = null; return m; },
    cancel() { meant = null; },
  };
}

/** Stop the rest of a press that is over, wherever it lands: every `kind` of
 *  event that is `its`, until the next `until`. */
function hush(page, kind, its, until) {
  const over = new AbortController(), on = { capture: true, signal: over.signal };
  page.addEventListener(until, () => over.abort(), on);
  page.addEventListener(kind, (e) => { if (its(e)) { e.preventDefault(); e.stopImmediatePropagation(); } }, on);
}

/** Wire a slot to its button. `act(action)` does what a press meant; `held()`
 *  is told of one that came too soon.
 *
 *  A press acts on its release over the button, not on its click: while one
 *  finger holds a key or a pad, another's tap sends no click at all. The click
 *  a press does send is stopped, since by then it may land on the sheet the
 *  press has opened. A key acts as it goes down, and its repeats do nothing. */
export function wireSlot(button, slot, { act, held = () => {} }) {
  const page = button.ownerDocument;
  let by = null, touched = false; // the pointer whose press this is: one at a time
  const begin = () => { if (slot.down() === "held") held(); };
  const end = () => { const a = slot.up(); if (a) act(a); };

  button.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    const mouse = e.pointerType === "mouse", mine = by === null;
    touched ||= !mouse;
    if (mine) { by = e.pointerId; begin(); }
    const over = new AbortController();
    const done = (u) => {
      if (u.pointerId !== e.pointerId) return;
      over.abort();
      hush(page, "click", (c) => c.detail > 0, "pointerdown"); // 0 is a key's, or a screen reader's
      if (!mine) return;
      by = null;
      if (u.type === "pointerup" && button.contains(page.elementFromPoint(u.clientX, u.clientY))) end();
      else slot.cancel();
    };
    // Its end may come anywhere, or never: then the same mouse's next press is
    // the end. A Mac's Ctrl-click opens a menu, and is no press.
    for (const t of ["pointerup", "pointercancel", "pointerdown", ...(mouse ? ["contextmenu"] : [])]) page.addEventListener(t, done, { capture: true, signal: over.signal });
  });
  // Stopped here, a finger's tap sends nothing more: no click, and no
  // mousedown to put the keyboard in a field that has just come under it.
  button.addEventListener("touchend", (e) => {
    if (touched && e.cancelable) e.preventDefault();
    touched = e.targetTouches.length > 0;
  });
  button.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault(); // or its click comes too
    if (e.repeat || by !== null) return;
    hush(page, "keydown", (k) => k.repeat && k.key === e.key, "keyup");
    begin();
    end();
  });
  // A click no press sent: a screen reader's, or a script's.
  button.addEventListener("click", () => {
    if (by !== null) return;
    begin();
    end();
  });
}

/** A button that can't be used now, and why. It stays a button, so a press
 *  or a screen reader gets the reason; `null` puts it back. */
export function refuse(button, why) {
  if (why) {
    button.setAttribute("aria-disabled", "true");
    button.dataset.why = why;
    button.setAttribute("aria-description", why);
  } else {
    button.removeAttribute("aria-disabled");
    delete button.dataset.why;
    button.removeAttribute("aria-description");
  }
}

/** The next stop for an arrow among `n`, from `i`; Home and End too. Null for
 *  any other key, and where there is nowhere to stop. */
export function arrow(key, i, n, { across = false } = {}) {
  if (!n) return null;
  const [back, on] = across ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
  if (key === back) return (i - 1 + n) % n;
  if (key === on) return (i + 1) % n;
  if (key === "Home") return 0;
  if (key === "End") return n - 1;
  return null;
}

/** Where a sheet stands beside the button that opened it, inside the page. */
export function besideButton(b, sheet, page, gap = 8) {
  const right = b.left + b.width / 2 > page.w / 2;
  const x = right ? b.left + b.width - sheet.w : b.left;
  const below = b.top + b.height + gap;
  const y = below + sheet.h <= page.h - gap ? below : Math.max(gap, b.top - gap - sheet.h);
  return { x: Math.max(gap, Math.min(x, page.w - sheet.w - gap)), y };
}

const shown = (e) => !!e?.getClientRects().length;

let last = null; // the sheet that is up, or was last: its dialog, its button, and `shut`

/** Close whichever sheet is up. */
export function closeSheet() {
  last?.shut();
}

/** Open a sheet (a <dialog>) from a button. On a wide page it stands beside
 *  the button; on a phone it comes up from the bottom (parts.css). Only one is
 *  up at a time. The keyboard is on the sheet itself as it opens, or on what
 *  asks for it (`autofocus`), so a tap draws no ring on its first control and
 *  the arrows walk its rows from the first. Esc, its Close, a press outside it
 *  and a pull down on its handle put it away, and the keyboard goes back to
 *  where it was, or to the button.
 *
 *  It is put away at once, by `shut`, whatever closes it: the dialog's own
 *  `close` event comes a task later, when the sheet may be up again or the
 *  keyboard given to something else, so it is heard only for what closes a
 *  dialog without asking here (Esc). */
export function openSheet(dialog, from) {
  if (last?.dialog.contains(from)) from = last.from; // a row, which goes with its sheet
  if (dialog.open && last?.dialog === dialog && last.from === from) return;
  last?.shut();
  const stop = new AbortController();
  const on = (t, k, f) => t?.addEventListener(k, f, { signal: stop.signal });
  const around = []; // the button, and all that holds it, should it go
  for (let e = from; e; e = e.parentElement) around.push(e);
  /** The button, or the first control in the nearest thing left that held it. */
  const home = () => (shown(from) ? from : around.flatMap((e) => [...e.querySelectorAll("button, a[href], input, select, textarea")]).find((e) => shown(e) && !e.disabled));

  const shut = () => {
    if (stop.signal.aborted) return;
    stop.abort();
    if (dialog.open) dialog.close();
    dialog.style.transform = "";
    from?.setAttribute("aria-expanded", "false");
    // The browser has put the keyboard back where it was. Where that is gone, or
    // was nowhere (Safari gives a pressed button none), the button has it.
    const has = document.activeElement;
    if (!has || has === document.body || dialog.contains(has)) home()?.focus({ preventScroll: true });
  };
  last = { dialog, from, shut };
  on(dialog, "close", () => { if (!dialog.open) shut(); });

  dialog.tabIndex = -1;
  dialog.showModal();
  (dialog.querySelector("[autofocus]") ?? dialog).focus({ preventScroll: true });
  from?.setAttribute("aria-expanded", "true");
  let beside = { left: (innerWidth - dialog.offsetWidth) / 2, top: 0, width: 0, height: 0 }; // where its button is, or was
  const place = () => {
    if (shown(from)) beside = from.getBoundingClientRect();
    const at = besideButton(beside, { w: dialog.offsetWidth, h: dialog.offsetHeight }, { w: innerWidth, h: innerHeight });
    dialog.style.left = `${at.x}px`;
    dialog.style.top = `${at.y}px`;
    dialog.style.setProperty("--seen", `${window.visualViewport?.height ?? innerHeight}px`);
  };
  place();
  on(window, "resize", place);
  on(window.visualViewport, "resize", place);

  // The backdrop's presses land on the dialog itself; so do its padding's, and
  // the end of a drag from inside it to outside.
  const outside = (e) => {
    const r = dialog.getBoundingClientRect();
    return e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
  };
  let began = false;
  on(dialog, "pointerdown", (e) => { began = outside(e); });
  on(dialog, "click", (e) => { if (e.target.closest?.("[data-close]") || (began && outside(e))) shut(); });
  on(dialog, "keydown", (e) => {
    // A row with a switch in it is a label, which can't have the keyboard: its
    // switch has it.
    const rows = [...dialog.querySelectorAll(".row")].map((r) => r.control ?? r);
    const i = rows.indexOf(document.activeElement);
    if (i < 0 && document.activeElement !== dialog) return; // a field's arrows are its own
    const to = arrow(e.key, i < 0 && e.key === "ArrowUp" ? 0 : i, rows.length);
    if (to === null) return;
    e.preventDefault();
    rows[to].focus();
  });
  const grab = dialog.querySelector(".grab");
  let y0 = null, pulled = false;
  on(grab, "pointerdown", (e) => { y0 = e.clientY; pulled = false; grab.setPointerCapture(e.pointerId); });
  on(grab, "pointermove", (e) => {
    if (y0 === null) return;
    pulled ||= Math.abs(e.clientY - y0) > 4;
    dialog.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`;
  });
  const letGo = (e) => {
    if (y0 === null) return;
    const far = e.type === "pointerup" && e.clientY - y0 > 60;
    y0 = null;
    dialog.style.transform = "";
    // A mouse's pull ends in a click on the handle, which is a Close too.
    if (pulled) eatTapClick(e.clientX, e.clientY);
    if (far) shut();
  };
  on(grab, "pointerup", letGo);
  on(grab, "pointercancel", letGo);
}

/** Glass is one class on the page, asked for by name; plain is what there is
 *  without it. Whether this browser can draw it at all: */
export function canGlass(css = globalThis.CSS) {
  return !!css?.supports?.("(backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))");
}
