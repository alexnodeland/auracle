// The guide pill (Plan-008 §1, "First-visit guide"; ADR-009's one onboarding
// surface): one step at a time, with pips for how far along the steps are and ×
// to stop showing them; where it stands is style.css's. A step ticks off when
// it happens, not when it is read. Each level shows its own steps: PERFORM's
// five (play, turn a control, ask for an offer; then the levels' two, zoom
// out to TASTE and hold ⌥ for the model view, Plan-008 C3), and PATCH's
// (play it, turn a knob, lock what you love, ⚡; Plan-008 C2a). A step may
// belong to more than one level. A step the sound in hand gives no way to do
// is left out while it is in hand (its `skip`: PERFORM's turn on a sound none
// of the controls reach, #480), pip and all, and comes back with a sound that
// has one. A level's closing line is said once: when the steps it shows are
// done, whichever level the last was done on, and not again when a step left
// out comes back and is done. It counts as said from when it is on the
// screen: while the pill is off it (another level up, PERFORM's drawing away
// or too small for it, the page reloaded), the line waits for the pill to be
// back. × ends the wait with the steps.
//
// What has been done is the player's, kept in localStorage as
// `auracle-guide` ({done: [ids], closed: [levels], ended: [levels], owed:
// [levels]}), JS-owned. × stops one level's steps: PERFORM's × leaves
// PATCH's to show. `ended` is the levels whose closing line has been said
// and `owed` those whose line waits, kept with the rest so a reload neither
// says one again nor loses it. A `closed: true` from before the levels
// had their own (C1, when PERFORM's were the only steps) reads as PERFORM's.
// A record from before `ended` reads as no line said: whoever heard one then
// had done every step it closed, and hears it again only after steps added
// since (C3's two, as Plan-008 meant). The first steps kept their ticks as
// `auracle-perform-steps` (an array of ids) before the pill: read once into
// the new key and removed (`readGuide`).

export const GUIDE_KEY = "auracle-guide";
export const OLD_STEPS_KEY = "auracle-perform-steps";

/** What has been done, from storage: `get(key)` returns the stored string or
 *  null. The new key first; else the first steps' old array, migrated
 *  (`migrated` true: the caller writes the new key and removes the old).
 *  Anything unreadable is a fresh start. Pure, for the unit tests. */
export function readGuide(get) {
  const fresh = { done: [], closed: [], ended: [], owed: [], migrated: false };
  const levels = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === "string"))] : []);
  let raw = null;
  try {
    raw = get(GUIDE_KEY);
  } catch {
    return fresh;
  }
  if (raw != null) {
    try {
      const v = JSON.parse(raw);
      const done = Array.isArray(v?.done) ? v.done.filter((x) => typeof x === "string") : [];
      const closed = v?.closed === true ? ["perform"] : levels(v?.closed);
      return { done: [...new Set(done)], closed, ended: levels(v?.ended), owed: levels(v?.owed), migrated: false };
    } catch {
      return fresh;
    }
  }
  let old = null;
  try {
    old = get(OLD_STEPS_KEY);
  } catch {
    return fresh;
  }
  if (old == null) return fresh;
  try {
    const v = JSON.parse(old);
    const done = Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
    return { ...fresh, done: [...new Set(done)], migrated: true };
  } catch {
    return { ...fresh, migrated: true };
  }
}

/** The steps `level` shows now, in order, and the one up next: its own
 *  (`levels`, PERFORM's when none) less those whose `skip()` says the sound
 *  in hand gives no way to do them. `now` is the first not in `done` (a Set
 *  of ids), or null when every step shown is. Pure, for the unit tests. */
export function stepsShown(steps, level, done) {
  const here = steps.filter((s) => (s.levels || ["perform"]).includes(level) && !s.skip?.());
  return { here, now: here.find((s) => !done.has(s.id)) || null };
}

/** The pill. `el` is its slot (`#guide`, in the stage). Steps are added in
 *  order with `add({id, text, levels, skip})`, `text()` giving the step's
 *  words now (a step may name what this sound can do), `levels` the levels
 *  it shows on (PERFORM's when none), and `skip()`, when given, true while
 *  the sound in hand gives no way to do it (`stepsShown`). `setLevel(level)`
 *  says which level is up; `done(id)` ticks one off; `refresh()` draws the
 *  pill again when what a step says or skips may have changed; `ends` is
 *  each level's closing line, said once, when the last step it shows is
 *  done: a level whose line was said (`ended`) doesn't say it again when a
 *  step left out comes back and is done. `up()` is whether the page is up
 *  yet (its boot veil gone): a line kept from the last visit waits for it,
 *  and for the `refresh()` that says so. */
export function createGuide({ el, ends = {}, up = () => true }) {
  const steps = [];
  let level = "perform";
  let ending = 0; // the closing line's timer
  const st = readGuide((k) => localStorage.getItem(k));
  const done = new Set(st.done);
  const closed = new Set(st.closed); // the levels whose × was pressed
  const ended = new Set(st.ended); // the levels whose closing line was said
  const owed = new Set(st.owed); // the levels whose closing line has not been on screen yet
  const save = () => {
    try {
      localStorage.setItem(GUIDE_KEY, JSON.stringify({ done: [...done], closed: [...closed], ended: [...ended], owed: [...owed] }));
    } catch {
      /* a per-viewer convenience; in memory is enough for this visit */
    }
  };
  if (st.migrated) {
    save();
    try {
      localStorage.removeItem(OLD_STEPS_KEY);
    } catch {
      /* private window */
    }
  }
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const allDoneOn = (l) => {
    const { here, now } = stepsShown(steps, l, done);
    return here.length > 0 && !now;
  };
  // On the screen: drawn, not clipped to a pixel (style.css, the pill waiting
  // for PERFORM's drawing).
  const inSight = () => el.getBoundingClientRect().width > 1;
  // This level's closing line is to be said now.
  const due = () => owed.has(level) && up() && allDoneOn(level);
  // The closing line: every pip filled and one line saying what the loop was.
  // From when it is in sight it is said, and in a few seconds the pill goes.
  function close() {
    if (el.dataset.level !== level || !el.querySelector(".all")) {
      el.innerHTML = "";
      said = "";
      el.dataset.level = level;
      el.classList.remove("hidden");
      const pill = make("div", "next pf-steps");
      pill.setAttribute("role", "status");
      const pips = make("span", "pips");
      pips.setAttribute("aria-hidden", "true");
      for (const s of stepsShown(steps, level, done).here) pips.append(make("i", "done"));
      pill.append(pips, make("span", "pf-step done all", ends[level]));
      el.append(pill);
    }
    if (!inSight()) return;
    owed.delete(level);
    ended.add(level);
    save();
    ending = setTimeout(() => {
      ending = 0;
      render();
    }, 7000);
  }
  // The pill gone from the screen in the line's few seconds, or back on it
  // with a line due: the keys up or down. Its seconds start again when it is
  // back.
  const watch = () => {
    if (ending && !inSight()) {
      clearTimeout(ending);
      ending = 0;
      ended.delete(level);
      owed.add(level);
      save();
    } else if (!ending && due()) close();
    // Turned, the window may have another way to do it.
    else if (!ending && said && says() !== said) render();
  };
  let said = ""; // what the step drawn says and the sign in it, or "" with none
  const says = () => { const { now } = stepsShown(steps, level, done); return now ? [now.text(), ...(now.sign?.() ?? []).slice(0, 1)].join() : ""; };
  if (typeof ResizeObserver === "function") {
    const size = new ResizeObserver(watch);
    // The stage's too: the keys coming up or the window turning changes it, and
    // with it what a step says.
    for (const e of [el, el.parentElement]) if (e) size.observe(e);
  }
  // The pill: pips, the step, ×. A status, so a screen reader hears each new
  // step once.
  function render() {
    if (ending) return;
    if (due()) return close();
    el.innerHTML = "";
    const { here, now } = stepsShown(steps, level, done);
    said = closed.has(level) ? "" : says();
    el.dataset.level = level;
    if (closed.has(level) || !now) {
      el.classList.add("hidden");
      return;
    }
    el.classList.remove("hidden");
    const pill = make("div", "next pf-steps");
    pill.setAttribute("role", "status");
    const pips = make("span", "pips");
    pips.setAttribute("aria-hidden", "true");
    for (const s of here) pips.append(make("i", done.has(s.id) ? "done" : ""));
    const i = here.indexOf(now);
    const text = make("span", "pf-step now", now.text());
    // A button it names that has a sign and no word (`sign`: the name, and the
    // sign as the button draws it) is drawn as it is; the name is a screen reader's.
    const [name, sign] = now.sign?.() ?? [];
    if (name) {
      const [before, after] = now.text().split(name);
      text.textContent = "";
      text.append(before, sign.cloneNode(true), make("span", "sr-only", name), after);
    }
    text.dataset.step = now.id;
    // The whole step where a narrow pill cuts it, and how far along it is.
    text.title = `${now.text()} (step ${i + 1} of ${here.length})`;
    const x = make("button", "btn close x");
    x.type = "button";
    x.setAttribute("aria-label", "Stop showing these");
    x.title = "Stop showing these";
    // This level's steps stop; another level's still show there.
    const at = level;
    x.onclick = () => {
      closed.add(at);
      owed.delete(at); // a line that waited for a step to come back, too
      save();
      render();
    };
    pill.append(pips, text, x);
    el.append(pill);
  }
  return {
    /** The button that brings the keys up, as a step's `sign`: null while they
     *  are up, and where they always are. */
    keysSign() {
      const b = document.getElementById("keys-toggle");
      return b && getComputedStyle(b).display !== "none" && b.getAttribute("aria-expanded") !== "true" ? ["Keys", b.querySelector("svg")] : null;
    },
    /** Which level is up: the pill shows that level's steps. */
    setLevel(l) {
      if (level === l) return;
      level = l;
      // A closing line still up is the level's it closed.
      clearTimeout(ending);
      ending = 0;
      render();
    },
    /** Ticks off what was done before these steps existed (a walkthrough the
     *  player already dismissed), without a word. */
    markDone(ids) {
      let changed = false;
      for (const id of ids) if (!done.has(id)) { done.add(id); changed = true; }
      if (changed) { save(); render(); }
    },
    add(step) {
      if (!steps.some((s) => s.id === step.id)) steps.push(step);
      render();
    },
    done(id) {
      if (done.has(id) || !steps.some((s) => s.id === id)) return;
      // A level whose last step this is owes its line, whichever level is up
      // (TASTE reached from EVOLVE is PERFORM's), and once (a step left out
      // that came back after it, the turn, ends with no second line).
      const open = Object.keys(ends).filter((l) => !closed.has(l) && !ended.has(l) && !allDoneOn(l));
      done.add(id);
      for (const l of open) if (allDoneOn(l)) owed.add(l);
      save();
      render();
    },
    // A step's words follow the sound (PERFORM's "Turn BRIGHT…").
    refresh() {
      render();
    },
    isDone: (id) => done.has(id),
  };
}
