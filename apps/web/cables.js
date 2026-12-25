// Where the rack's cables run, and what they say: rules with no page and no
// state (ADR-030). A cable's shape is a function of where its two plates are,
// and its words of what its knobs are at; both are arguments. Drawing one is
// main.js's, and how bright it is and how fast it pulses are patch.js's.
import { heardUnit } from "./knobs.js";
import { MOD_BY_KIND } from "./modules.js";
import { modRateOf, rateHz } from "./patch.js";

/** Which stop each audio cable takes, keyed by its *source* — the term is a
 *  tree, so a module has exactly one outgoing cable and its source names it.
 *  Seeded by the source's index so the assignment is stable across a render,
 *  then bumped by two whenever a target has already taken that stop, which is
 *  the acceptance condition: no two converging cables share a green. `stops`:
 *  how many greens there are. */
export function audioInkStops(rack, stops) {
  const order = new Map(rack.modules.map((m, i) => [m.key, i]));
  const taken = new Map();
  const stop = new Map();
  for (const w of rack.wires) {
    if (w.kind === "mod") continue;
    let seen = taken.get(w.to);
    if (!seen) taken.set(w.to, (seen = new Set()));
    let s = (order.get(w.from) ?? 0) % stops;
    // Two, not one: adjacent stops are 7° and 4% apart by construction, which
    // is a ramp you can read as an ordering and not as a distinction.
    for (let i = 0; i < stops && seen.has(s); i++) s = (s + 2) % stops;
    seen.add(s);
    stop.set(w.from, s);
  }
  return stop;
}

// ---------- the mod-slot housing ----------
// An empty modulation slot used to render as an orphan ring floating below
// the plate, and a filled one as the same ring with a cable in it — so
// "this module can be modulated at X" was only legible on the modules that
// already were. The tab is a permanent 96×22 housing notched into the bottom
// edge, identical in silhouette whether or not anything is plugged into it:
// occupancy reads from the stroke (dashed → solid), never from whether the
// element exists.
//
// One function, because `wirePathD` has to land the cable in the jack and the
// renderer has to draw the jack in the tab, and a housing whose cable arrives
// somewhere else is worse than no housing.
const MOD_TAB_W = 88;
export const MOD_TAB_H = 16;
// How far below the plate's bottom edge the tab's centre line sits. Not zero:
// a tab centred exactly on the edge is half over the last knob row, and the
// bottom row's readout — the one piece of text on the plate that had just
// been given the contrast — lands underneath it. Seven units puts the tab's
// top edge 4 below the deepest descender and still leaves a third of the
// housing inside the panel, which is what makes it read as notched in rather
// than as a badge stuck on.
//
// On the canvas (Plan-008 C2a) the plate's last row carries its knobs' names,
// and the tab hangs wholly under the edge (its top one unit below it) so it
// never sits on them.
const MOD_TAB_DY = 9;
export function modTab(w) {
  const tw = Math.min(MOD_TAB_W, w - 8);
  const x = (w - tw) / 2;
  return { x, w: tw, jx: x + 13, jy: MOD_TAB_DY };
}

// ---------- cable routing ----------
// Hoisted out of `buildRack` because a cable's shape is a function of where
// its two plates are, and during a relayout that is a different answer every
// frame. One generator, two callers: the build asks for the resting shape and
// the motion system asks for the shape at 37% of the way there. A plate that
// tweens while its cable stays where it was does not read as a module moving,
// it reads as a cable coming unplugged.
//
// `orth` takes a polyline and rounds its corners, clamping each radius to
// half the shorter of the two segments so a short run can never make a corner
// overshoot back into the one before it.
function orth(raw) {
  const p = [raw[0]];
  for (const q of raw.slice(1)) {
    const last = p[p.length - 1];
    if (Math.abs(q[0] - last[0]) > 0.5 || Math.abs(q[1] - last[1]) > 0.5) p.push(q);
  }
  if (p.length < 2) return `M ${p[0][0]} ${p[0][1]}`;
  let d = `M ${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
    const la = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const r = Math.min(12, la / 2, lc / 2);
    d += ` L ${(b[0] + ((a[0] - b[0]) / la) * r).toFixed(1)} ${(b[1] + ((a[1] - b[1]) / la) * r).toFixed(1)}`;
    d += ` Q ${b[0].toFixed(1)} ${b[1].toFixed(1)}` +
      ` ${(b[0] + ((c[0] - b[0]) / lc) * r).toFixed(1)} ${(b[1] + ((c[1] - b[1]) / lc) * r).toFixed(1)}`;
  }
  const e = p[p.length - 1];
  return `${d} L ${e[0].toFixed(1)} ${e[1].toFixed(1)}`;
}
// The mod jack is on the plate's *bottom* edge, so the cable has to arrive
// from below or it crosses the panel it is plugging into — which is exactly
// what happens in compact mode, where a modulator often sits above its
// target. Drop to a bus level under both plates first, then rise into it.
// In chain mode the modulator is already below and both jogs collapse away,
// leaving the plain out-and-up the mod band was designed to read as.
function modRoute(x1, y1, x2, y2) {
  const yb = Math.max(y1, y2 + 26);
  const xm = yb > y1 + 0.5 ? x1 + 22 : x1;
  return orth([[x1, y1], [xm, y1], [xm, yb], [x2, yb], [x2, y2]]);
}
// Into the left edge of the next plate in a CV chain: leave horizontally,
// step across at the midpoint, arrive horizontally.
function chainRoute(x1, y1, x2, y2) {
  return orth([[x1, y1], [(x1 + x2) / 2, y1], [(x1 + x2) / 2, y2], [x2, y2]]);
}

/** The `d` for one cable, given where the plates are *now*. `null` when either
 *  end is missing, which is a wire the caller should skip rather than draw.
 *  `rest` decides which way the cable runs: where the plates are now, unless
 *  the caller is the rack's motion drawing a cable fading in
 *  (`startRackMotion`), which passes where they come to rest. */
export function wirePathD(w, pos, modByKey, rest = pos) {
  const from = pos.get(w.from);
  const to = pos.get(w.to);
  if (!from || !to) return null;
  const x1 = from.x + from.w;
  const y1 = from.y + from.h / 2;
  const toMod = modByKey.get(w.to);
  if (w.kind === "mod") {
    if (toMod && toMod.is_mod) {
      // A link inside a CV chain: both plates sit on the same mod row, so
      // the honest route is a straight run into the next plate's left edge.
      return chainRoute(x1, y1, to.x, to.y + to.h / 2);
    }
    // Into an audio module's bottom jack: out along the mod row, then one
    // vertical into the plate's bottom edge. The jack is no longer at the
    // plate's midpoint — it sits at the left end of the mod tab (§4) — and a
    // cable that arrives at the old midpoint would terminate on the tab's
    // silkscreen instead of in its socket.
    return modRoute(x1, y1, to.x + modTab(to.w).jx, to.y + to.h + MOD_TAB_DY);
  }
  // Audio cables land on the target's in jack.
  const x2 = to.x;
  // A binary node's two sockets sit at 0.38/0.68 of the plate — all six of
  // them, not just `mix`. Testing for `kind === "mix"` left a ducker's key
  // cable and a vocoder's carrier cable landing on the plate edge halfway
  // between the two jacks they were supposed to terminate in.
  const y2 = toMod && MOD_BY_KIND[toMod.kind]?.ins === 2
    ? to.y + to.h * (w.from === `${w.to}/0` ? 0.38 : 0.68)
    : to.y + to.h / 2;
  // A consumer *behind* its source. The flow layouts cannot produce this — a
  // node's parent is always one layer to the right — but freeform can, and the
  // span-proportional cubic below degenerates into a straight line drawn
  // backwards through both plates when it happens. Route it the way the mod
  // cables are routed instead: out, down to a bus level clear of both plates,
  // back, and up into the socket. A cubic bowed wide enough to clear a long
  // backwards run balloons with the distance; a right-angle run reads the same
  // at any length, and it says "this one goes backwards" at a glance.
  // The threshold is 8 rather than something comfortable on purpose: the
  // tightest gap either flow layout can produce is the 28px gutter, so this
  // branch is unreachable from chain or compact and cannot change how an
  // existing patch draws.
  //
  // Which of the two runs a cable takes is decided from `rest`, which is
  // where its plates are this frame (`pos`) for every cable but one fading
  // in: the rack's motion (`startRackMotion`) hands that one where its
  // plates come to rest. Within one sound a slide can take a module past the
  // one newly plugged into it: an insert slides the amp out from under the
  // module fading in where it was, and ⌘Z or BACK TO after NEW PATCH slides
  // it back past its source, which fades in where it rests. Decided from the
  // frame, the new cable took this run while the amp was behind its source
  // and jumped to the curve as it came out, about half way through the slide
  // (#228). Decided at rest, it is the curve on every frame. While its ends
  // are crossed that curve's control points sit 18 out from each jack, so it
  // is a short hook out of each and a run straight back between them, over
  // whatever lies between, drawn while the cable is still faint. A cable
  // already on the rack has no fade to hide that run in, so it keeps
  // deciding from the frame: switching a layout by hand to chain or compact
  // (or reset positions) slides a module put behind its source out from
  // behind it along this run, then curves. No slide in chain or compact, or
  // between them, reaches this branch: a cable that stays on the rack has
  // the gap between its jacks go on one ease from a gutter or more to a
  // gutter or more, and one fading in is decided at rest. A plate
  // dragged by hand is redrawn from where the hand has it (`movePlateTo`),
  // so a module put behind its source routes as it is dragged.
  const rf = rest.get(w.from) || from;
  const rt = rest.get(w.to) || to;
  if (rt.x < rf.x + rf.w + 8) {
    const yb = Math.max(from.y + from.h, to.y + to.h) + 26;
    return orth([[x1, y1], [x1 + 26, y1], [x1 + 26, yb], [x2 - 26, yb], [x2 - 26, y2], [x2, y2]]);
  }
  // Sag proportional to span. A flat `max(24, span/2)` put control point 1
  // *past* control point 2 whenever the span was under 48px — which it is
  // between adjacent columns — so short runs kinked into a V instead of
  // hanging. A constant sag was also 40% of a short span and 4% of a long
  // one, so cables never read as the same kind of object.
  //
  // On the canvas (Plan-008 C2a) the cable is the specimen's: it leaves and
  // arrives level, an S between the two jacks, with a little sag only on a
  // long level run so it still reads as a lead and not a rule.
  const span = Math.max(1, x2 - x1);
  const dx = Math.min(Math.max(span * 0.5, 18), 120);
  const sag = Math.abs(y2 - y1) < 2 ? Math.min(span * 0.08, 14) : 0;
  return `M ${x1} ${y1} C ${x1 + dx} ${y1 + sag}, ${x2 - dx} ${y2 + sag}, ${x2} ${y2}`;
}

/** The rate a modulation cable repeats at (patch.js `modRateOf`), with every
 *  knob behind it at `valueOf` it, and `bpm` the tempo SYNC holds sequencers
 *  to (null with it off). */
export function cableRate(w, modByKey, wires, valueOf, bpm) {
  const hzOf = (k) => rateHz(k.addr, valueOf(k), bpm);
  const rate = modRateOf(w, modByKey, wires, hzOf);
  return rate && { ...rate, hz: hzOf(rate.knob) };
}

/** A modulation cable's words: the host's mod depth and the modulator's rate,
 *  each as its knob prints it (`heardUnit`). One with no one rate says its
 *  depth only. The bench's alone: a mini has no words on its cables.
 *  `valueOf` and `bpm` as in `cableRate`. */
export function modCableText(w, modByKey, wires, valueOf, bpm) {
  const host = modByKey.get(w.to);
  const depth = host && host.knobs.find((k) => k.label === "mod depth");
  const rate = cableRate(w, modByKey, wires, valueOf, bpm);
  const says = (k, kind) => heardUnit(k.addr, valueOf(k), kind, null, bpm);
  const parts = [];
  if (depth) parts.push(`depth ${says(depth, host.kind)}`);
  if (rate) parts.push(says(rate.knob, rate.src.kind));
  return parts.join(" · ");
}

/** Whether a modulation cable speaks for the knob at `addr`: a modulator's
 *  rate, or a module's mod depth. */
export const cableSpeaksFor = (addr) => /#(mdepth|rate|erate|hrate|srate)$/.test(addr);
