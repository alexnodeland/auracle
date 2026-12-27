// What the parts do (parts.css draws them). Three rules of RFC-012 live here,
// so no screen has to keep them itself:
// - a press acts on what the button said when the press began (`wireSlot`, by
//   taps.js), and a button that changed by itself takes no new press for a
//   moment (`createSlot`);
// - what is refused stays a button and says why (`refuse`);
// - one sheet at a time, put back where it came from (`openSheet`), and a
//   double tap on a row or a Close in it presses nothing that is there next.
// Nothing here draws or names a screen's own controls.
const { eatSecondTap, eatTapClick, pressedOn } = await import(`./taps.js${new URL(import.meta.url).search}`);

/** How long a button that changed by itself takes no new press. Long enough
 *  for a finger already on its way to land, short enough to miss. */
export const HOLD_MS = 300;

/** The one place a screen's main action sits. `show(what, {byPlayer})` puts
 *  an action in it, and `begin()` says what a press that begins now means: the
 *  action, or null. One begun inside the hold means nothing, and is `"held"`,
 *  for the button to show it was touched. A change the player made has no hold,
 *  unless what came is a Stop, which a second tap must not hit. */
export function createSlot({ now = () => performance.now(), hold = HOLD_MS } = {}) {
  let cur = null, since = -Infinity;
  return {
    get action() { return cur; },
    show(what, { byPlayer = false } = {}) {
      const same = cur && what && cur.id === what.id;
      const first = cur === null;
      cur = what;
      if (!same && !first && (!byPlayer || what?.stops)) since = now();
    },
    begin() { return cur && now() - since < hold ? "held" : cur; }, // voice: name
  };
}

/** Wire a slot to its button. `act(action)` does what a press meant; `held()`
 *  is told, as it begins, of one that came too soon. A pointer's press acts as
 *  it is let go, and a key's as every button's does (taps.js). */
export function wireSlot(button, slot, { act, held = () => {} }) {
  const meant = pressedOn(button, () => {
    const a = slot.begin();
    if (a !== "held") return a; // voice: name
    held();
    return null;
  }, { onRelease: true });
  button.addEventListener("click", (e) => { const a = meant(e); if (a) act(a); });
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

const watching = [];
/** `fn` is told as a sheet comes up (its dialog), and as it is put away (null):
 *  a modal sheet leaves what is outside it out of reach. */
export function onSheet(fn) {
  watching.push(fn);
}
const tell = (dialog) => watching.forEach((fn) => fn(dialog));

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

  // The pointer's click being answered now, on something in the sheet. One
  // outside it is the player's way back to what is there: their next press on
  // it, however soon, is meant.
  let pressed = null;
  dialog.addEventListener("click", (e) => {
    pressed = e.detail && !outside(e) ? e : null;
    setTimeout(() => { pressed = null; }); // a microtask would run before the row hears it
  }, { capture: true, signal: stop.signal });
  const shut = () => {
    if (stop.signal.aborted) return;
    stop.abort();
    if (pressed) eatSecondTap(pressed.clientX, pressed.clientY);
    if (dialog.open) dialog.close();
    tell(null);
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
  tell(dialog);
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

/** *Plain controls*, a setting in ⌘K, kept: whether the page is drawn without
 *  glass, and the choice. index.html reads what is kept as it draws the first
 *  frame, and what stands for a choice not made yet (plain in Firefox, RFC-012). */
export const plainControls = () => !document.documentElement.classList.contains("glass");
export function setPlainControls(on) {
  document.documentElement.classList.toggle("glass", !on && canGlass());
  try {
    localStorage.setItem("auracle-plain", on ? "1" : "0");
  } catch { /* private windows can throw; the choice then lasts the visit */ }
}
