// The switch between your sound and the offer: a part (ADR-030). It is there
// only while there is an offer, *Yours* at one end and *Offer* at the other,
// and its thumb stops anywhere between for some of both. It owns how much of
// the offer you hear; PERFORM (perform.js) plays that, and dims each face by
// it.
//
// How much is one number, 0 for yours and 1 for the offer, read in one place
// (`level`): what is played, what is drawn and what counts as heard can't say
// different things. B held plays the offer over wherever the thumb is, and
// lets go of it.
//
// Unit-tested (tests/blend.test.mjs). What the sound does with the number,
// with no click, is the worklet's (live-audio.js `b_mix`).
const { clamp } = await import(`./num.js${new URL(import.meta.url).search}`);

/** A drag this near an end is at it: at the very end one sound is silent. */
const SNAP = 0.02;
/** Gone this far a press is a drag, not a tap: a mouse, and a finger, which
 *  wobbles as it taps (as far as taps.js lets one). */
const SLOP_PX = 4, FINGER_SLOP_PX = 10;
/** The thumb's distance from the outside at an end: the border and the padding
 *  parts.css gives it. */
const EDGE_PX = 3;
/** What an arrow moves, and with ⇧. */
const STEP = 0.05, FINE = 0.01;

/** Past the middle it is the offer you hear (ADR-012's rule: a second of that
 *  while a note sounds, and taking or passing the offer is a pick). */
export const hearsOffer = (level) => level >= 0.5;

/** What the thumb says: an end's word, or how much of the offer. */
export const wordAt = (level) => (level <= 0 ? "Yours" : level >= 1 ? "Offer" : `${clamp(Math.round(level * 100), 1, 99)}%`);

/** How bright each face is, by its share of what you hear. The one you don't
 *  hear can still be read. */
export const brightness = (level) => ({ yours: 1 - 0.62 * level, offer: 0.38 + 0.62 * level });

/** Where a key takes it from `at`, or null for a key that isn't its own. */
export function keyTo(key, at, fine) {
  const step = fine ? FINE : STEP;
  if (key === "ArrowRight" || key === "ArrowUp") return at + step;
  if (key === "ArrowLeft" || key === "ArrowDown") return at - step;
  if (key === "Home") return 0;
  if (key === "End") return 1;
  return null;
}

/** Is a press that has gone (`dx`, `dy`) sliding the thumb? False for one that
 *  went up or down (a scroll, and not the switch's), null for one still where
 *  it was. A mouse never scrolls by dragging. */
export function slides(dx, dy, mouse) {
  const far = mouse ? SLOP_PX : FINGER_SLOP_PX;
  if (Math.abs(dx) > far && (mouse || Math.abs(dx) >= Math.abs(dy))) return true;
  return !mouse && Math.abs(dy) > far ? false : null;
}

/** `host`:
 *  - `mix(level)`: play this much of the offer;
 *  - `drawn({yours, offer})`: how bright each face is now;
 *  - `moved()`: it went somewhere by itself or under a hand, so a MIDI knob
 *    on it has to come back to it before it drives it again;
 *  - `touched(sliding)`: a hand is on it;
 *  - `letGo()`: and off it.
 *  Returns the element and what others may ask of it. */
export function createBlend(host) {
  let at = 0; // where the thumb was left
  let peek = false; // B is held
  let up = false; // there is an offer
  let press = null; // the pointer on it: which, from where, and what it has done

  const level = () => (peek ? 1 : at);

  // ---------- drawn ----------
  const part = (cls, words = "") => Object.assign(document.createElement("span"), { className: cls, textContent: words });
  const el = Object.assign(document.createElement("div"), { className: "blend hidden", tabIndex: 0 });
  const thumb = part("thumb");
  for (const e of [part("end", "Yours"), part("end", "Offer"), thumb]) el.appendChild(e);
  for (const [k, v] of Object.entries({ role: "slider", "aria-label": "Yours or Offer", "aria-valuemin": "0", "aria-valuemax": "1", "aria-keyshortcuts": "B" })) el.setAttribute(k, v);

  function draw() {
    const now = level(), word = wordAt(now);
    el.classList.toggle("hidden", !up);
    el.classList.toggle("sliding", !!press?.sliding);
    el.style.setProperty("--at", String(now));
    el.dataset.at = now <= 0 ? "yours" : now >= 1 ? "offer" : "between";
    if (thumb.textContent !== word) thumb.textContent = word;
    el.setAttribute("aria-valuenow", now.toFixed(2));
    el.setAttribute("aria-valuetext", word);
    host.drawn(brightness(now));
  }

  /** The thumb goes to `v`. Kept to a thousandth, so arrows back to an end
   *  reach it. */
  function put(v) {
    at = clamp(Math.round(v * 1000) / 1000, 0, 1);
    if (up) host.mix(level());
    draw();
  }
  /** …by a hand, which is newer than a B still held. */
  function choose(v) {
    peek = false;
    put(v);
    host.moved();
  }

  /** The hand on it is off it, whatever its pointer does next. */
  function drop() {
    if (!press) return;
    press = null;
    host.letGo();
  }

  // ---------- a pointer on it ----------
  // A tap goes to the end on its side; a drag takes the thumb from where it
  // is. A mouse on the switch goes there as it presses. A finger may be
  // starting a scroll, so its tap goes as it lifts: here, not on a click,
  // which a browser doesn't send beside another finger (taps.js; it leaves
  // this press alone, taken by `preventDefault`). That keeps the keyboard's
  // focus off it too, so PERFORM's keys go on working. The last pointer to
  // come down is the one that has it.
  el.addEventListener("pointerdown", (e) => {
    if (e.button || !up) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const box = el.getBoundingClientRect(), on = thumb.getBoundingClientRect(), mouse = e.pointerType === "mouse";
    press = { id: e.pointerId, mouse, x: e.clientX, y: e.clientY, was: at, end: e.clientX < box.left + box.width / 2 ? 0 : 1, sliding: false, travel: Math.max(1, box.width - on.width - 2 * EDGE_PX) };
    host.touched(false);
    if (mouse && (e.clientX < on.left || e.clientX > on.right)) choose(press.end);
    press.from = level();
  });
  el.addEventListener("pointermove", (e) => {
    if (press?.id !== e.pointerId) return;
    if (!press.sliding) {
      const it = slides(e.clientX - press.x, e.clientY - press.y, press.mouse);
      if (it === null) return;
      if (!it) return void drop();
      press.sliding = true;
      press.x = e.clientX;
    }
    host.touched(true);
    const v = press.from + (e.clientX - press.x) / press.travel;
    choose(v <= SNAP ? 0 : v >= 1 - SNAP ? 1 : v);
  });
  const lift = (e) => {
    if (press?.id !== e.pointerId) return;
    const { sliding, end, was } = press;
    drop();
    // Taken away (the page began to scroll, a call came in), it did nothing.
    if (e.type !== "pointerup") { if (at !== was) choose(was); } else if (!sliding) choose(end);
    draw();
  };
  // One whose end never comes (its capture taken) is a press taken away too:
  // held for ever, it would keep every measurement waiting for the hand.
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) el.addEventListener(t, lift);

  el.addEventListener("keydown", (e) => {
    const to = e.altKey || e.ctrlKey || e.metaKey ? null : keyTo(e.key, level(), e.shiftKey);
    if (to === null) return;
    e.preventDefault();
    e.stopPropagation();
    host.touched(true);
    choose(to);
  });

  draw();
  return {
    el,
    /** How much of the offer is heard. */
    level,
    /** Where the thumb was left, whatever B plays over it: what a MIDI knob
     *  picks up, and an encoder's tick moves from. */
    get at() { return at; },
    /** Under a hand now. */
    get held() { return !!press; },
    /** An offer came: at Yours, wherever a MIDI knob was left (one near the
     *  top would pour it over what is playing), or heard at once by a B held
     *  since it was asked for. */
    came() {
      up = true;
      drop();
      put(0);
      host.moved();
    },
    /** It was taken, passed or lost. Nothing is played here: a taken one
     *  sounds on until your sound has become it. */
    gone() {
      up = false;
      drop();
      at = 0;
      draw();
    },
    /** A MIDI knob on it, or the booth's own hand. With no offer there is
     *  nothing to blend, and the next one doesn't start there. */
    set(v) { if (up) put(v); },
    /** B went down, or up. */
    peek(on) {
      peek = on;
      if (up) host.mix(level());
      draw();
    },
    /** One of your sound's controls was turned. Where only the offer is heard
     *  that turn would be silent, so it is yours again. */
    turned() {
      if (!up || press || level() < 1) return;
      choose(at < 1 ? at : 0);
    },
    /** Play it again as it stands: PERFORM came back on screen. */
    again() { if (up) host.mix(level()); },
  };
}
