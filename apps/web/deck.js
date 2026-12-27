// Perform's deck: what its dials are made of, the hand on one, and the line
// over them that names what the dial in the hand moves. A part (ADR-030) that
// `createPerform` makes and draws on (perform.js `paintKnob`): it owns the
// dials and the element they stand in, and tells its host what a hand did.
// What a dial turns, what it moves and when it sweeps are PERFORM's.
const { el, pointerFocus, svgEl: svg } = await import(`./dom.js${new URL(import.meta.url).search}`);
const { onDoublePress } = await import(`./taps.js${new URL(import.meta.url).search}`);
const { clamp } = await import(`./num.js${new URL(import.meta.url).search}`);
const { dialWord } = await import(`./words.js${new URL(import.meta.url).search}`);

// Wander landmarks on the dial's 0..1 travel: still, then ideas (variants
// appear on offer), drift and roam. The middle zone was called "offer", the Offer
// pad's word; it is "ideas", as the films say.
export const WANDER_IDEAS = 0.15;
export const WANDER_DRIFT = 0.4;
export const WANDER_ROAM = 0.75;
// How far a search control has to be turned before letting go asks for
// something (a graft or an offer). Short of it, it springs back and asks
// nothing; the dial draws a notch there while it is being turned.
export const ASK_AT = 0.3;
// The model view's lean (`paintLean`) sits just outside a control's ring, at
// this radius in the dial's viewBox (the ring is 44, the viewBox ±50).
export const LEAN_R = 49;

export function wanderZone(w) {
  if (w < WANDER_IDEAS) return "still";
  if (w < WANDER_DRIFT) return "ideas";
  if (w < WANDER_ROAM) return "drift";
  return "roam";
}

export const ARC_R = 44;
export const angleOf = (v, bipolar) => (bipolar ? v * 135 : -135 + v * 270);
export const polar = (deg) => {
  const r = (deg - 90) * (Math.PI / 180);
  return [ARC_R * Math.cos(r), ARC_R * Math.sin(r)];
};
export function arcPath(a0, a1) {
  if (Math.abs(a1 - a0) < 0.5) return "";
  const [x0, y0] = polar(Math.min(a0, a1));
  const [x1, y1] = polar(Math.max(a0, a1));
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${ARC_R} ${ARC_R} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
// An arc like arcPath's at another radius (Wander's countdown sits inside
// the ring).
export function arcAt(a0, a1, R) {
  if (Math.abs(a1 - a0) < 0.5) return "";
  const p = (deg) => {
    const r = (deg - 90) * (Math.PI / 180);
    return [R * Math.cos(r), R * Math.sin(r)];
  };
  const [x0, y0] = p(Math.min(a0, a1));
  const [x1, y1] = p(Math.max(a0, a1));
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${R} ${R} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
// A short radial tick at `deg`, from radius r0 out to r1.
export function radial(deg, r0, r1) {
  const r = (deg - 90) * (Math.PI / 180);
  const p = (R) => `${(R * Math.cos(r)).toFixed(2)} ${(R * Math.sin(r)).toFixed(2)}`;
  return `M ${p(r0)} L ${p(r1)}`;
}

/** The width of a character of the line over the dials: 12 px of the mono. */
const LINE_CH = 7.2;

/** `host`: what the dials play on (`state`, `turns`, `spanOf`), what draws one
 *  (`paintKnob`), what each thing a hand does comes to, and what the line over
 *  them says of the one in the hand (`moves`: its words in the characters
 *  there are, and whether velocity plays it). Returns the two elements, the
 *  dials, what makes one, what says its word and what says the line. */
export function createDeck(host) {
  const deck = el("div", "pf-deck");
  deck.setAttribute("role", "group");
  deck.setAttribute("aria-label", "Performance controls");

  // The line's room is there with no dial held, so nothing moves as it is
  // said, and it is empty then. A screen reader has the same from the dial's
  // own title.
  const line = el("div", "pf-moves");
  line.setAttribute("aria-hidden", "true");
  const words = el("span", "pf-moves-w mono");
  line.append(words, el("span", "pf-k-vel mono", "vel"));
  let room = 40;
  if (typeof ResizeObserver === "function") new ResizeObserver(([e]) => { room = Math.floor(e.contentRect.width / LINE_CH); }).observe(line);
  // In the hand: held by a pointer, or by a run of arrow keys or a pot not
  // quiet yet, or sweeping by ear. Of two at once it is said of the last
  // taken (`took`) until that one is let go, however the other turns.
  const inHand = (k) => k.spec.kind !== "blend" && !k.dead && (k.held || k.keyTimer || k.sweep);
  let taken = 0;
  function sayLine() {
    let last = null;
    for (const k of knobs) {
      k.took = inHand(k) ? k.took || ++taken : 0;
      if (k.took > (last ? last.took : 0)) last = k;
    }
    const [text, vel] = (last && host.moves(last, room)) || ["", false];
    if (words.textContent !== text) words.textContent = text;
    line.classList.toggle("vel", vel);
  }
  // The word under a dial (words.js `dialWord`).
  function sayWord(k, [text, kind]) {
    if (k.sub.textContent !== text) k.sub.textContent = text;
    k.sub.classList.toggle("on", kind === "turned");
  }

  const knobs = [];
  function makeKnob(i, spec) {
    const wrap = el("div", "pf-knob");
    wrap.dataset.i = String(i);
    const s = svg("svg", { viewBox: "-50 -50 100 100", width: 96, height: 96 });
    // The travel is drawn as its two halves, low (7:30 → 12 o'clock) and high
    // (12 → 4:30), so a half the patch's renders closed can be drawn closed
    // and the half you can turn toward drawn open. It used to be one circle
    // with a dash pattern, which assumed a circle's stroke starts at 12
    // o'clock; it starts at 3, so the ring was drawn on the closed side.
    const pointer = svg("g", {}, "pf-k-turn");
    pointer.append(svg("line", { x1: 0, y1: -12, x2: 0, y2: -30 }, "pf-k-ptr"));
    const where = svg("circle", { r: 3.2, cx: 0, cy: -44 }, "pf-k-where");
    where.append(svg("title"));
    s.append(
      svg("path", { d: arcPath(-135, 0) }, "pf-k-half pf-k-lo"),
      svg("path", { d: arcPath(0, 135) }, "pf-k-half pf-k-hi"),
      // The stop at the centre of a half-closed control.
      svg("line", { x1: 0, y1: -49.5, x2: 0, y2: -38.5 }, "pf-k-stop"),
      svg("path", { d: "" }, "pf-k-arc"),
      // Where letting go of a search control starts to ask (±ASK_AT).
      svg("path", { d: `${radial(-ASK_AT * 135, 39, 49)} ${radial(ASK_AT * 135, 39, 49)}` }, "pf-k-notch"),
      svg("circle", { r: 34 }, "pf-k-body"),
      pointer,
      where,
    );
    // Where a re-centred control was, fading (see `recentre`).
    if (spec.kind === "named") s.insertBefore(svg("path", { d: "" }, "pf-k-ghost"), s.querySelector(".pf-k-body"));
    // Under the model view, which way your taste leans along it
    // (`paintLean`): its interval, the arc from 12 o'clock toward the end it
    // leans to, a dot at the arc's end, and a tick where an interval runs
    // past the travel. Just outside the ring, clear of the green value arc.
    // Its parts are kept on the control, so a repaint looks nothing up.
    let lean = null;
    if (spec.kind === "named") {
      lean = {
        iv: svg("path", { d: "" }, "pf-k-lean-iv"),
        bar: svg("path", { d: "" }, "pf-k-lean-bar"),
        cut: svg("path", { d: "" }, "pf-k-lean-cut"),
        at: svg("circle", { r: 2.4, cx: 0, cy: -LEAN_R }, "pf-k-lean-at"),
      };
      const leanG = svg("g", {}, "pf-k-lean");
      leanG.append(lean.iv, lean.bar, lean.cut, lean.at);
      s.append(leanG);
    }
    if (spec.kind === "wander") {
      // Where the zones begin (ideas, drift, roam): three short ticks just
      // outside the ring, and inside it a thin arc that fills toward
      // Wander's next move.
      const at = (v) => -135 + v * 270;
      const ticks = [WANDER_IDEAS, WANDER_DRIFT, WANDER_ROAM].map((v) => radial(at(v), 45, 49)).join(" ");
      s.insertBefore(svg("path", { d: ticks }, "pf-k-zone"), s.querySelector(".pf-k-body"));
      s.insertBefore(svg("path", { d: "" }, "pf-k-count"), s.querySelector(".pf-k-body"));
    }
    const name = el("div", "pf-k-name", spec.name);
    const sub = el("div", "pf-k-sub", "");
    // The model's words for the lean, over the word's box under the view (the
    // word returns when the view goes): `paintLean`.
    const leanW = el("div", "pf-k-leanw", "");
    leanW.setAttribute("aria-hidden", "true");
    const under = el("div", "pf-k-line");
    under.append(sub, leanW);
    // The word's box is as tall as the longest it can say takes there, which
    // is laid out with it, unseen (style.css): one that comes to need a second
    // line moves nothing.
    if (spec.kind === "named") {
      const { low, high } = spec;
      const toward = low.length > high.length ? low : high;
      [under.dataset.ends, under.dataset.toward] = [dialWord({ low, high })[0], dialWord({ low, high, only: toward })[0]];
    }
    wrap.append(s, name, under);
    if (spec.kind === "named") {
      // Velocity plays this control (Arrange): a tick over the ring's corner.
      const vel = el("span", "pf-k-vel mono", "vel");
      vel.title = "Your velocity plays this control (Arrange › Velocity plays)";
      wrap.append(vel);
    }
    if (spec.kind === "named") wrap.dataset.index = String(spec.index);
    wrap.tabIndex = 0;
    wrap.setAttribute("role", "slider");
    wrap.setAttribute("aria-label", spec.name);
    wrap.setAttribute("aria-valuemin", "-1");
    wrap.setAttribute("aria-valuemax", "1");
    const k = { i, spec, wrap, svg: s, sub, lean, leanAt: null, leanSaid: null, leanW, value: spec.initial || 0 };
    bindDrag(k);
    // Ringed in amber: the model's walk.
    if (spec.kind === "wander") {
      wrap.classList.add("pf-wander");
      wrap.setAttribute("aria-keyshortcuts", "Enter");
    }
    deck.append(wrap);
    knobs.push(k);
    return k;
  }

  // A drag that runs into the stop of a half-closed control: the pointer
  // gives a small bump toward the closed side and back (120 ms; none under
  // reduced motion, see style.css). Once per arrival at the stop.
  function bump(k, dir) {
    const cls = dir < 0 ? "bump-lo" : "bump-hi";
    k.wrap.classList.remove("bump-lo", "bump-hi");
    void k.wrap.getBoundingClientRect();
    k.wrap.classList.add(cls);
    clearTimeout(k.bumpTimer);
    k.bumpTimer = setTimeout(() => k.wrap.classList.remove(cls), 160);
  }

  function bindDrag(k) {
    let startY = 0;
    let startV = 0;
    let pressT = 0;
    let moved = false;
    let hearTimer = null;
    const lo = () => (k.spec.kind === "named" ? -1 : 0);
    const set = (v, fine) => {
      // The hand takes the control from a sweep (`hearIt`): the value is
      // the hand's from here.
      host.endSweep(k, { back: false });
      if (k.tween) cancelAnimationFrame(k.tween), (k.tween = null);
      k.drawn = null;
      const [sLo, sHi] = host.spanOf(k);
      k.value = clamp(v, sLo, sHi);
      // A half-closed control's stop at the centre is felt, not only seen.
      const half = k.spec.kind === "named" && (sLo === 0 || sHi === 0) && sLo !== sHi;
      const pushed = half ? (v < sLo - 1e-9 ? -1 : v > sHi + 1e-9 ? 1 : 0) : 0;
      if (pushed && !k.atStop) bump(k, pushed);
      k.atStop = !!pushed;
      // A light detent at the centre of a bipolar control: home is findable
      // by feel.
      if (k.spec.kind === "named" && !fine && Math.abs(k.value) < 0.03) k.value = 0;
      // A search control being turned says what letting go would do.
      k.asking = k.spec.kind === "named" && !!host.state.wire?.[k.i]?.search;
      k.wrap.classList.toggle("asking", k.asking);
      host.paintKnob(k);
      host.onKnob(k);
    };
    k.wrap.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      // A press on a control sweeping takes it back where the sweep began,
      // and a drag starts from there, not from wherever the sweep had it.
      host.endSweep(k, { push: true });
      k.held = true;
      k.took = 0; // a press takes it anew, its arrow keys quiet yet or not
      if (k.tween) cancelAnimationFrame(k.tween), (k.tween = null);
      k.drawn = null;
      k.atStop = false;
      pointerFocus(k.wrap);
      k.wrap.setPointerCapture(e.pointerId);
      startY = e.clientY;
      startV = k.value;
      pressT = performance.now();
      moved = false;
      // Turning Wander is not a hand on the sound: it must not pause Wander
      // itself ("paused — your hands are on it" as you turned it up). A key
      // gesture still settling hands over to the pointer: it must not let
      // go of Wander under the pointer 450 ms in.
      if (k.spec.kind === "wander") {
        clearTimeout(k.keyTimer);
        k.keyTimer = null; // or it counts as in the hand ever after
        host.wanderGrab();
      } else host.touchControl();
      sayLine();
      if (k.spec.kind === "named") {
        const touchHold = e.pointerType === "touch";
        hearTimer = setTimeout(() => {
          // On touch a long press asks what the control does (explain.js:
          // its figure, which can play the same sweep); with a mouse it is
          // still the sweep by ear.
          if (moved) return;
          if (touchHold && host.askHold?.(k.wrap)) return;
          host.hearIt(k);
        }, 550);
      }
    });
    k.wrap.addEventListener("pointermove", (e) => {
      if (!k.wrap.hasPointerCapture(e.pointerId)) return;
      const dy = startY - e.clientY;
      if (Math.abs(dy) > 3) moved = true;
      // A long press's sweep (`hearIt`) goes on through a tremor of the
      // pointer; a turn takes the control from it (`set`).
      if (k.sweep && !moved) return;
      const span = e.shiftKey ? 900 : 180;
      set(startV + (dy / span) * (1 - lo()), e.shiftKey);
      if (k.spec.kind !== "wander") host.touchControl();
    });
    const end = (e) => {
      clearTimeout(hearTimer);
      k.held = false;
      // Letting go is a touch: a background result waits 1.5 s from here
      // (`handsBusy`), not from the last move, which a hand held still
      // left behind long ago.
      if (k.spec.kind !== "wander") host.touchControl();
      queueMicrotask(host.panelLater);
      const held = k.wrap.hasPointerCapture(e.pointerId);
      if (held) k.wrap.releasePointerCapture(e.pointerId);
      // One of three: a turn is let go (`onRelease`, which springs back a
      // control with nothing to turn); Wander pressed without turning is let
      // go, a tap also holding or releasing it; a nudge too small to count as
      // a turn still lets go of a control that has nothing to turn, which
      // springs back rather than sitting off-centre.
      if (moved) host.onRelease(k);
      else if (k.spec.kind === "wander") {
        if (performance.now() - pressT < 300) host.toggleHold();
        host.wanderLetGo();
      } else if (held && k.spec.kind === "named" && !host.turns(host.state.wire?.[k.i])) host.springBack(k);
      sayLine();
      // A pointer's turn leaves no focus behind (as a click leaves none on a
      // button): ↵ is then KEEP, not this control's own Enter (ADR-018).
      // That holds for a control the keyboard had reached too: the press
      // took its focus as the pointer's (`pointerFocus`), and Tab reaches it
      // again.
      if (document.activeElement === k.wrap) k.wrap.blur();
    };
    k.wrap.addEventListener("pointerup", end);
    k.wrap.addEventListener("pointercancel", end);
    onDoublePress(k.wrap, () => {
      set(k.spec.kind === "named" ? 0 : k.value);
      host.onRelease(k);
    });
    k.wrap.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 0.01 : 0.05;
      // ⇧↵ is Take (ADR-018): it goes on to the page's keys. ↵ sweeps the
      // control by ear (`hearIt`, a hand on the control while it sweeps),
      // which is no turn: nothing is logged as one, or asked for, when the
      // keys go quiet, and a ↵ the control refuses touches nothing.
      if (e.key === "Enter" && !e.shiftKey && k.spec.kind === "named") {
        e.preventDefault();
        e.stopPropagation();
        // Held down, it is the one press: a repeat would start it again.
        if (e.repeat) return;
        host.hearIt(k);
        return;
      }
      // An arrow on a control sweeping steps from where the sweep began.
      if (/^(Arrow(Up|Down|Left|Right)|Home)$/.test(e.key)) host.endSweep(k, { push: true });
      if (e.key === "ArrowUp" || e.key === "ArrowRight") set(k.value + step, true);
      else if (e.key === "ArrowDown" || e.key === "ArrowLeft") set(k.value - step, true);
      else if (e.key === "Home") set(k.spec.kind === "named" ? 0 : 0);
      // Enter on Wander freezes it, as a tap does; it is not a turn.
      else if (e.key === "Enter" && !e.shiftKey && k.spec.kind === "wander") {
        e.preventDefault();
        e.stopPropagation();
        host.toggleHold();
        return;
      } else return;
      e.preventDefault();
      e.stopPropagation();
      if (k.spec.kind === "wander") host.wanderGrab();
      else host.touchControl();
      // A run of arrow presses is one gesture: logged, and a search control
      // asked, once the keys go quiet. The id goes when it fires: `hearIt`
      // reads it as a run still settling, which it lets go itself.
      clearTimeout(k.keyTimer);
      k.keyTimer = setTimeout(() => {
        k.keyTimer = null;
        host.onRelease(k);
        sayLine();
      }, 450);
      sayLine();
    });
  }

  return { deck, line, knobs, makeKnob, sayWord, sayLine };
}
