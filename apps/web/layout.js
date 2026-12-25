// Where the rack's plates stand and how big each is: rules with no page and no
// state (ADR-030). In rack units, which the camera scales. A rule about one
// patch is handed its rack, where the hand has put its plates (`places`) and
// which of its sockets are empty (`holes`): main.js keeps those.
import { MOD_BY_KIND } from "./modules.js";

/** AUDIO IN's lane under its knobs (rack units): audio-in.js `drawLane`. */
export const INPUT_LANE_H = 66;
/** The lane under a CAPTURE's setting (rack units): takes.js `drawLane`. */
export const TAKE_LANE_H = 30;

// Layout constants.
// Sized around the rack type tokens in style.css: the plate has to fit a
// 10px knob label and a 9px unit readout at zoom 1, not just at zoom 2.
//
// Width is content-driven now, the way height already was. Every plate being
// 168 units wide meant a one-knob drive wore the same faceplate as a
// four-knob filter: half of the rack was empty plate, an eight-module chain
// overflowed a 1700px frame for no reason, and the panel read as a flowchart
// rather than as gear — real racks have a wide/narrow HP rhythm you can see
// from across the room. Three steps, because two is not a rhythm and four is
// noise at this plate count.
//
// PATCH's canvas (Plan-008 C2a) draws them at the specimen's scale: a plate
// about as wide as the mock's at the fit a four-module patch opens at, so its
// name, its setting and every knob's value and label print at their tokens'
// sizes there rather than under the silkscreen floor. Widths step with the
// knobs a plate carries (one row of up to four); a plate with a lane (steps,
// AUDIO IN, CAPTURE) takes the widest, which its lane was drawn against.
const PLATE_W = [84, 128, 172, 204, 240];
// Knobs per row, indexed the same as PLATE_W: about 50-64 units a knob, what
// a 10px label and an 11px readout ("-0.9 dB") need side by side.
const PLATE_COLS = [1, 2, 3, 4, 3];
// The plate's head: its name on the left, its setting on the right.
const PLATE_HEAD = 30;
// Row pitch: the knob and its travel ring, its readout, then its label.
const KNOB_ROW = 56;
const PLATE_FOOT = 4;
/** A step sequencer's lane under its knobs: main.js `drawStepLane`. */
const STEP_LANE_H = 62;
// The horizontal space between layers: room for a cable to curve and carry
// its level mark between two plates.
const LAYER_GAP = 56;

// One gutter serves two jobs: the horizontal space between layers, and the
// vertical clearance a branch input departs the spine by. Keeping them the
// same number is what makes the arrangement read as a grid rather than as two
// unrelated spacings that happen to be near each other.
export const GUTTER = 30;
// Two plates stacked inside one layer: clear of the lower one's ⋯ and lock,
// which sit above its top edge.
const STACK_GAP = 36;

// An enum chip is a 62-unit plate, not a 30-unit knob, so it costs two slots.
// Without that a vco's `wave` and `octave` chips sat on a 56-unit pitch and
// overlapped by 6 units on every single patch — the collision the SILK
// abbreviation table was papering over one label at a time.
function plateStep(mod) {
  // A step lane is eight bars wide, and eight bars want the widest plate: at
  // 240 units each bar gets a 26-unit slot, about the pitch of a fingertip.
  if (hasStepLane(mod) || mod.kind === "audio_in" || mod.kind === "capture") return PLATE_W.length - 1;
  // One slot a knob, a setting printed as its value included; the setting
  // that names the module's kind (`plateSetting`) is in the head instead.
  const head = plateSetting(mod);
  const slots = mod.knobs.filter((k) => k !== head).length;
  const step = Math.max(0, Math.min(3, slots - 1));
  // A binary node's two input labels are content too: `a` and `b` printed
  // inside the narrowest plate land on top of the one knob it has. Two named
  // sockets buy a step.
  return MOD_BY_KIND[mod.kind]?.ins === 2 ? Math.max(1, step) : step;
}

/** The setting that says which kind of this module it is (a VCO's wave, a
 *  filter's mode): the specimen prints it in the plate's head, right of the
 *  name, and it is the control there. The sheet and the readout name it the
 *  same way (patch.js `renderSheet`, `renderSpecDock`). */
export function plateSetting(mod) {
  return (mod.knobs || []).find((k) => k.kind.t === "enum" && /^(mode|wave|kind|color|table|type)$/i.test(k.label)) || null;
}
/** The knobs a plate's body draws, in order: all of them but the head's. */
export function bodyKnobs(mod) {
  const head = plateSetting(mod);
  return mod.knobs.map((k, i) => ({ k, i })).filter(({ k, i }) => k !== head && !isLaneKnob(mod, i));
}

/** Is this rack module an empty socket? One predicate, asked by the renderer,
 *  the layout and the bank, so the three cannot disagree about what is and is
 *  not there. A `silence` module is one by its kind, on any rack (a duel mini
 *  included: it is silent there too). `placeholders` is a set of **uids**
 *  (main.js's `placeholderUids`) for the stand-ins older saves recorded; the
 *  amp is not a node and modulators are never holes. */
export function isEmptySocket(mod, placeholders) {
  if (!mod || mod.is_mod || mod.kind === "amp") return false;
  if (mod.kind === "silence") return true;
  return !!mod.uid && !!placeholders && placeholders.has(mod.uid);
}

/** Plate geometry for one module: width, height, and its knob grid.
 *
 *  A hole is the exception, and p5 is the reason: it was inheriting the plate
 *  of whatever it replaced, so unplugging a three-knob filter left a 240×164
 *  dashed box with a control well in it — the most visual weight on the panel
 *  given to the thing that is *not* there. It draws nothing but a title and a
 *  hint, so it takes the narrowest plate in the set and one row's height. The
 *  socket still reads as a socket; it just stops shouting. */
export function moduleBox(mod, isEmpty) {
  if (isEmpty) return { w: PLATE_W[0], h: PLATE_HEAD + KNOB_ROW + PLATE_FOOT, perRow: 1 };
  const step = plateStep(mod);
  const perRow = PLATE_COLS[step];
  const rows = Math.max(1, Math.ceil(bodyKnobs(mod).length / perRow));
  // AUDIO IN's lane (audio-in.js `drawLane`): its input, meter, MONITOR and
  // NEW CLIP, under its three settings; CAPTURE's (takes.js): RECORD and the
  // length of its recording.
  const lane = hasStepLane(mod) ? STEP_LANE_H
    : mod.kind === "audio_in" ? INPUT_LANE_H
    : mod.kind === "capture" ? TAKE_LANE_H : 0;
  return { w: PLATE_W[step], h: PLATE_HEAD + rows * KNOB_ROW + PLATE_FOOT + lane, perRow };
}

/** Does this module draw a step lane? The ghost of a module not yet placed
 *  has no `lane` (it is read off a fragment), so the kind answers for it. */
function hasStepLane(mod) {
  return !!mod.lane || mod.kind === "steps";
}
/** Where a plate's knob rows end and its lane (if any) begins. */
export function bodyBottom(mod, box) {
  return PLATE_HEAD + Math.max(1, Math.ceil(bodyKnobs(mod).length / box.perRow)) * KNOB_ROW + 2;
}
/** Is knob `i` one of the lane's bars? */
export function isLaneKnob(mod, i) {
  return !!mod.lane && i >= mod.lane.first && i < mod.lane.first + mod.lane.count;
}
/** Where the lane sits on its plate, and each bar's slot within it. */
export function laneGeom(mod, box) {
  const count = mod.lane ? mod.lane.count : 8;
  const top = bodyBottom(mod, box);
  const inset = 14;
  const slot = (box.w - 2 * inset) / count;
  return { top, inset, slot, barW: Math.max(8, slot - 7), count };
}

// Knob pitch: the plate's width shared by a full row. A short last row
// centres itself, so a four-knob module on a three-wide plate puts its orphan
// knob in the middle instead of hard against the left edge. `i` is the knob's
// index in `mod.knobs`; its slot is its place among the body's knobs.
export function knobPitch(mod, i, box) {
  return box.w / box.perRow;
}

export function knobPos(mod, i, box) {
  const body = bodyKnobs(mod);
  const slot = Math.max(0, body.findIndex((b) => b.i === i));
  const row = Math.floor(slot / box.perRow);
  const inRow = Math.min(box.perRow, body.length - row * box.perRow);
  const pitch = box.w / box.perRow;
  const off = (box.w - inRow * pitch) / 2;
  return {
    x: off + pitch * ((slot % box.perRow) + 0.5),
    y: PLATE_HEAD + 17 + row * KNOB_ROW,
  };
}

// The freeform grid, and the fixed inset `buildRack` lays content out at.
// Both are needed by the snap: the dot grid is painted in *rack* coordinates
// (`#dotGrid`, 24px, origin 0) while `layout` works in an un-inset space, so a
// plate snapped to a multiple of 24 in layout space would land 15px off the
// dots it is visibly aiming at. `snapL` does the round trip once, in one
// place, so the hand and the offered-slot placer agree.
export const GRID = 24;
export const RACK_OFF_X = 15;
export const RACK_OFF_Y = 12;
export const snapL = (v, off) => Math.round((v + off) / GRID) * GRID - off;

// ---------- layout ----------
// The seam. Cables, plates and knobs were already pure consumers of a
// `key → box` map; this pulls the map out of the renderer so that a new
// arrangement is a new y-assignment rather than a second copy of buildRack.
//
// Three modes:
//   chain   — the reading mode. The trunk is one straight horizontal run and
//             every departure from it means something: up is a second audio
//             input, down is modulation. Nothing else is allowed to bend it.
//   compact — the same layering packed tight. This is the mode a screenshot
//             or an export wants, where bounding box beats legibility.
//
//   freeform — the hand's mode. Positions come from the player, keyed by node
//             identity, and everything the player has *not* placed is offered
//             a slot next to the neighbour it is wired to. Chain is its seed,
//             so a patch that arrives from evolution with no layout at all
//             opens readable rather than in a heap at the origin.
//
// The layering itself is not recomputed: `RackModule.column` out of
// describe.rs is already a correct longest-path-from-sink, and re-deriving it
// in JS would be a second implementation of the same fact that can disagree
// with the engine.
//
// `places` is the freeform store — `Map<mid,{x,y}>` in layout space. It is
// passed in rather than read from module scope because `layout` is also the
// duel minis' arrangement function, and a mini draws a *different patch* than
// the one whose hand positions are on file.
// `holes` is the empty-socket set (uids), passed rather than read from module
// scope for the same reason `places` is: this is also the duel minis' and the
// export stage's arrangement function, and which sockets are empty is a fact
// about *one* patch. A caller drawing another passes nothing and gets full
// plates, which is the honest answer about a patch nobody has unplugged.
export function layout(rack, mode, places, holes) {
  if (mode === "freeform") return layoutFree(rack, layoutFlow(rack, "chain", holes), places);
  return layoutFlow(rack, mode, holes);
}

// The two flow arrangements: layered, and derived entirely from the term.
export function layoutFlow(rack, mode, holes) {
  const box = new Map();
  const byKey = new Map();
  for (const m of rack.modules) {
    box.set(m.key, moduleBox(m, isEmptySocket(m, holes)));
    byKey.set(m.key, m);
  }
  const maxCol = Math.max(...rack.modules.map((m) => m.column));
  // Flip the column so signal flows left to right and the amp — the anchor of
  // the whole mental model — sits at the right edge where the ear expects it.
  const layerOf = (k) => maxCol - byKey.get(k).column;
  const layers = [];
  for (let l = 0; l <= maxCol; l++) layers.push([]);
  for (const m of rack.modules) layers[maxCol - m.column].push(m.key);

  // A node's parent is one layer to the right, always: every wire runs from a
  // child to its consumer and `column` is the distance from the sink.
  const parent = new Map();
  for (const w of rack.wires) parent.set(w.from, w.to);
  const kidsOf = (k) =>
    (k === "amp" ? ["node"] : [`${k}/0`, `${k}/1`, `${k}/m`]).filter((c) => byKey.has(c));

  // 2×2 alternating median sweeps. The term is a strict tree (term.rs is
  // `Box<AudioNode>` — one parent per node), so the downward sweep alone
  // already converges on a zero-crossing order and the upward one only
  // centres a parent over its children; both are cheap and they are what
  // compact mode reads its stacking order from.
  const indexIn = (l) => {
    const m = new Map();
    layers[l].forEach((k, i) => m.set(k, i));
    return m;
  };
  const median = (xs) => {
    if (!xs.length) return null;
    const s = xs.slice().sort((a, b) => a - b);
    return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
  };
  // A node with no neighbour in the fixed layer holds its current position
  // rather than being swept to one end — the standard barycentre treatment,
  // and here it means a leaf keeps the engine's depth-first order, which is
  // the order the player built the patch in.
  const orderBy = (keys, weight) =>
    keys
      .map((k, i) => ({ k, i, w: weight(k) }))
      .map((e) => (e.w == null ? { ...e, w: e.i } : e))
      .sort((a, b) => a.w - b.w || a.i - b.i)
      .map((e) => e.k);
  for (let pass = 0; pass < 2; pass++) {
    for (let l = maxCol - 1; l >= 0; l--) {
      const above = indexIn(l + 1);
      layers[l] = orderBy(layers[l], (k) => above.get(parent.get(k)) ?? null);
    }
    for (let l = 1; l <= maxCol; l++) {
      const below = indexIn(l - 1);
      layers[l] = orderBy(layers[l], (k) =>
        median(kidsOf(k).map((c) => below.get(c)).filter((v) => v != null)));
    }
  }

  const cy = new Map(); // centre y, before normalisation
  const pinned = new Set(); // the spine: never moved by the overlap pass

  if (mode === "compact") {
    // Minimum bounding box: pack every layer from a shared top edge. No spine,
    // because straightening the trunk costs vertical space and an export is
    // being read as a picture, not traced with a finger.
    for (const keys of layers) {
      let y = 0;
      for (const k of keys) {
        const b = box.get(k);
        cy.set(k, y + b.h / 2);
        y += b.h + STACK_GAP;
      }
    }
  } else {
    // SPINE RULE. Walk the repeated `/0` chain down from the sink and pin every
    // module on it to one shared baseline. That run is the signal path; a
    // player traces it with a finger, and a staircase makes them stop and
    // re-read at every step.
    const root = byKey.has("amp") ? "amp" : layers[maxCol][0];
    for (let k = root; k && byKey.has(k); k = k === "amp" ? "node" : `${k}/0`) {
      if (byKey.get(k).is_mod) break;
      pinned.add(k);
    }
    // Audio: `/0` continues the local baseline, `/1` is the deliberate
    // departure. The sign is fixed upward rather than the plan's ±, because
    // modulation owns "below" — if a branch could also go down, the two kinds
    // of departure would look identical at a glance, which is the one thing
    // this rule exists to prevent.
    const placeAudio = (key, y) => {
      cy.set(key, y);
      const h = box.get(key).h;
      const kids = key === "amp" ? ["node"] : [`${key}/0`, `${key}/1`];
      kids.forEach((c, i) => {
        if (!byKey.has(c) || byKey.get(c).is_mod) return;
        const ch = box.get(c).h;
        placeAudio(c, i === 0 ? y : y - (h / 2 + GUTTER + ch / 2));
      });
    };
    placeAudio(root, 0);

    // Modulation gets its own band under the whole audio field. Chains are
    // packed into rows by the layers they span — two modulators that never
    // share a column share a row — so the band costs the least height it can
    // while still never colliding, and a chain never has to kink to dodge a
    // neighbour the way a per-layer push-down would make it.
    let audioBottom = -Infinity;
    for (const [k, y] of cy) audioBottom = Math.max(audioBottom, y + box.get(k).h / 2);
    const chains = [];
    for (const m of rack.modules) {
      if (!m.is_mod || !m.key.endsWith("/m")) continue;
      const rel = new Map();
      (function walk(key, y) {
        rel.set(key, y);
        const h = box.get(key).h;
        [`${key}/0`, `${key}/1`].forEach((c, i) => {
          if (!byKey.has(c)) return;
          walk(c, i === 0 ? y : y + (h / 2 + GUTTER + box.get(c).h / 2));
        });
      })(m.key, 0);
      const ch = { rel, top: Infinity, bot: -Infinity, l0: Infinity, l1: -Infinity };
      for (const [k, y] of rel) {
        ch.top = Math.min(ch.top, y - box.get(k).h / 2);
        ch.bot = Math.max(ch.bot, y + box.get(k).h / 2);
        ch.l0 = Math.min(ch.l0, layerOf(k));
        ch.l1 = Math.max(ch.l1, layerOf(k));
      }
      chains.push(ch);
    }
    const rows = [];
    for (const ch of chains) {
      let r = rows.findIndex((row) => row.every((c) => c.l1 < ch.l0 || c.l0 > ch.l1));
      if (r < 0) r = rows.push([]) - 1;
      rows[r].push(ch);
    }
    // Clearance is a gutter plus the `→ cut` label the mod jack prints under
    // the plate it belongs to; without the second term the band lands on top
    // of the very text that says what it modulates.
    let top = audioBottom + GUTTER + 18;
    for (const row of rows) {
      for (const c of row) for (const [k, y] of c.rel) cy.set(k, top + (y - c.top));
      top += Math.max(...row.map((c) => c.bot - c.top)) + STACK_GAP;
    }
  }

  // Priority method: the spine is immovable and everything else yields around
  // it. A layer is resolved outward from its pinned plate in both directions
  // and never through it — resolving a layer top-down would bend the trunk,
  // which is the whole thing we just spent the y-assignment straightening.
  for (const keys of layers) {
    const ord = keys.slice().sort((a, b) => cy.get(a) - cy.get(b));
    const p = ord.findIndex((k) => pinned.has(k));
    const anchor = p >= 0 ? p : 0;
    for (let i = anchor - 1; i >= 0; i--) {
      const lim =
        cy.get(ord[i + 1]) - box.get(ord[i + 1]).h / 2 - STACK_GAP - box.get(ord[i]).h / 2;
      if (cy.get(ord[i]) > lim) cy.set(ord[i], lim);
    }
    for (let i = anchor + 1; i < ord.length; i++) {
      const lim =
        cy.get(ord[i - 1]) + box.get(ord[i - 1]).h / 2 + STACK_GAP + box.get(ord[i]).h / 2;
      if (cy.get(ord[i]) < lim) cy.set(ord[i], lim);
    }
  }

  // Layer bands are as wide as their widest plate, and plates are right-
  // aligned inside them so every `out` jack in a layer departs from the same
  // x. Cables then read as a bundle rather than as a ragged fan.
  const bandW = layers.map((keys) => Math.max(...keys.map((k) => box.get(k).w)));
  const xs = [];
  let x = 0;
  for (let l = 0; l < layers.length; l++) {
    xs[l] = x;
    x += bandW[l] + LAYER_GAP;
  }
  let minY = Infinity;
  let maxY = -Infinity;
  for (const m of rack.modules) {
    const b = box.get(m.key);
    minY = Math.min(minY, cy.get(m.key) - b.h / 2);
    maxY = Math.max(maxY, cy.get(m.key) + b.h / 2);
  }
  const pos = new Map();
  for (const m of rack.modules) {
    const b = box.get(m.key);
    const l = maxCol - m.column;
    pos.set(m.key, {
      x: xs[l] + bandW[l] - b.w,
      y: cy.get(m.key) - b.h / 2 - minY,
      w: b.w,
      h: b.h,
      perRow: b.perRow,
    });
  }
  return { pos, natW: x - LAYER_GAP, natH: maxY - minY };
}

// ---------- freeform ----------
// Everything above is a function of the term. This is the one arrangement that
// is not: it is a function of what the player did with their hands, and the
// term only gets a say about the modules the player has not touched yet.
//
// Two rules do all the work.
//
//   1. A stored position is honoured exactly. Not "as a hint", not "as a seed
//      for a relaxation pass" — a hand position that a layout pass is allowed
//      to improve is not a hand position. This is why relayout is a *command*
//      (WS-4 §3): switching to chain is a thing you ask for, never a thing the
//      renderer decides for you because the patch grew.
//
//   2. A module with no stored position is offered a slot beside the neighbour
//      it is wired to — upstream of its consumer for audio, under it for
//      modulation — and then slid down the grid until it is clear of anything
//      already placed. That is what "an evolved child does not appear at 0,0"
//      means in practice: a generation of ⚡ typically keeps most of the tree
//      (uids are inherited, WS-4 §6), so the two or three genuinely new
//      modules arrive next to the modules they feed.
//
// Placement runs right to left — the sink first — so a consumer is on the
// board before the thing that feeds it asks where the consumer went.
function layoutFree(rack, seed, places) {
  const store = places || new Map();
  const pos = new Map();
  const placed = [];
  // The consumer of each module, which is the anchor an unplaced module wants.
  const parent = new Map();
  for (const w of rack.wires) parent.set(w.from, w.to);

  // A hair over the gutter: two plates that merely touch read as one wide
  // plate, and the offered slot should never produce that by itself.
  const CLEAR = 12;
  const hits = (x, y, w, h) =>
    placed.some((b) =>
      x < b.x + b.w + CLEAR && x + w + CLEAR > b.x &&
      y < b.y + b.h + CLEAR && y + h + CLEAR > b.y);
  const put = (m, x, y) => {
    const s = seed.pos.get(m.key);
    // Layout space has an origin, and the camera's content box starts there.
    // Clamping here rather than normalising afterwards is deliberate: a
    // normalising pass would shift *every* plate the moment the leftmost one
    // moved, so a stored position would silently stop meaning what it said.
    const b = { x: Math.max(0, x), y: Math.max(0, y), w: s.w, h: s.h, perRow: s.perRow };
    pos.set(m.key, b);
    placed.push(b);
  };

  for (const m of rack.modules) {
    const p = store.get(midOf(m));
    if (p) put(m, p.x, p.y);
  }

  // Keys whose position is a hand position or descends from one. Only these
  // are worth anchoring to; see below.
  const rooted = new Set(pos.keys());
  const rest = rack.modules
    .filter((m) => !pos.has(m.key))
    .sort((a, b) => seed.pos.get(b.key).x - seed.pos.get(a.key).x);
  for (const m of rest) {
    const s = seed.pos.get(m.key);
    const pk = parent.get(m.key);
    // The consumer is only worth chasing if it is *rooted* in a hand position
    // — placed by the player, or placed relative to something that was.
    // Anchoring to it unconditionally would mean the first plate dropped in an
    // untouched patch re-derived every other position in the rack, and a hand
    // edit that reflows everything it did not touch is the thing §3 forbids.
    // So the default is the seed, unrounded: with nothing placed, freeform is
    // the chain layout to the pixel, and entering the mode changes nothing
    // until you do something. Rootedness is transitive so that a whole new
    // *chain* — a duplicate and the modulator that came with it — arrives
    // beside the module it feeds rather than at its flow-layout coordinates,
    // which describe an arrangement this rack is no longer in.
    const pb = pk && rooted.has(pk) ? pos.get(pk) : null;
    let ax = s.x;
    let ay = s.y;
    if (pb) {
      rooted.add(m.key);
      // Modulation goes under the module it drives — the mod jack is on the
      // bottom edge, so anywhere else means a cable across a faceplate.
      // Audio goes upstream, left, on the consumer's own centreline.
      ax = m.is_mod ? pb.x + (pb.w - s.w) / 2 : pb.x - s.w - GUTTER;
      ay = m.is_mod ? pb.y + pb.h + GUTTER + 18 : pb.y + (pb.h - s.h) / 2;
      ax = Math.max(0, snapL(ax, RACK_OFF_X));
      ay = Math.max(0, snapL(ay, RACK_OFF_Y));
    }
    // Clear of anything already on the board, either way: a plate the player
    // has not placed must never be the one that ends up hidden.
    for (let n = 0; n < 80 && hits(ax, ay, s.w, s.h); n++) ay += GRID;
    put(m, ax, ay);
  }

  let natW = 0;
  let natH = 0;
  for (const b of pos.values()) {
    natW = Math.max(natW, b.x + b.w);
    natH = Math.max(natH, b.y + b.h);
  }
  return { pos, natW, natH };
}

// How much of the current rack a stored layout has to actually place before it
// counts as this patch's arrangement rather than as a leftover. Two thirds,
// and both ends of that were measured rather than picked: a fossil layout
// reproduced from the panel's failure places 3 of 18 nodes (0.17) and is
// refused; a commit keeps every identity (1.00) and a generation of ⚡ keeps
// 0.8–0.95, and neither is touched. That gap matters more than the exact
// number — freeform's first rule is that a stored position is honoured
// exactly, and this must never be the thing that quietly moves one.
export const FF_MIN_COVERAGE = 0.67;

/** The fraction of the rack's *nodes* a stored layout has a position for.
 *  The amp is excluded for the reason main.js's `ffPlaces` gives: `kamp` is
 *  in every patch in the bank, so counting it would let any layout claim any
 *  patch. */
export function ffCoverage(rack, store) {
  if (!store || !rack) return 1;
  const nodes = rack.modules.filter((m) => m.uid);
  if (!nodes.length) return 1;
  let hit = 0;
  for (const m of nodes) if (store.has(midOf(m))) hit += 1;
  return hit / nodes.length;
}

/** How many times *bigger* the chain arrangement would draw this patch than
 *  one `drawn` as wide and as high does, both fitted to the same `frame`. 1 is
 *  "no better".
 *
 *  Measured as a ratio of fit zooms rather than of areas, and the first attempt
 *  at this got it wrong in a way worth recording: a 19-module patch stacked in
 *  one 96-unit-wide, 6600-unit-tall column has a *smaller* bounding area than
 *  its chain layout and would have scored 0.65 — "tighter than the chain" —
 *  while fitting on screen at 0.049× and being completely unreadable. Fit is
 *  set by the worse of the two axes, so the thing to compare is the fit, which
 *  is exactly what the player is suffering.
 *
 *  Measured on the reproduced stranding: 0.049× drawn against 0.249× from the
 *  chain at 1280×900, and 0.080× against 0.403× at 1700×1000 — 5.0 either way,
 *  which is also the reassuring part. It is a ratio of two fits in the same
 *  frame, so it does not move with the window. A hand layout that spreads a
 *  patch out to breathe sits nearer 1.5–2.5. */
export function sprawlOf(rack, drawn, { w, h }, holes) {
  const fitOf = (bw, bh) => Math.min(w / Math.max(1, bw), h / Math.max(1, bh));
  const chain = layoutFlow(rack, "chain", holes);
  const zd = fitOf(drawn.w, drawn.h);
  if (!(zd > 0)) return 1;
  return fitOf(chain.natW + 30, chain.natH + 24) / zd;
}

// Two thresholds, because the two consumers are not asking the same question.
//
// The frame hint only *offers* a way out; being wrong costs a sentence the
// player can ignore, so it is set low enough to catch a stranding that is only
// half as bad as the one on record. `applyGrid`'s re-seed **rewrites every
// position in the patch**, and being wrong there costs a hand arrangement, so
// it wants to be sure. 5.0 is the measured stranding; 4 leaves the re-seed a
// quarter of margin under it and stays well clear of the 1.5–2.5 an airy hand
// layout scores.
export const SPRAWL_HINT = 3;
export const SPRAWL_RESEED = 4;

/** A module's identity as the motion system spells it. `uid` is the real
 *  answer (WS-4 §6); the amp has none — it is the envelope, not a node — and
 *  a tree that has not been settled yet has none either, so both fall back to
 *  the position, which is exactly as stable as the old behaviour was. */
export function midOf(m) {
  return m && m.uid ? `u${m.uid}` : `k${m ? m.key : "?"}`;
}
