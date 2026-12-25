// Unit tests for how big a plate is, where its knobs stand on it and where the
// rack stands each one (layout.js). The rack `describe` gives, and the engine's
// own sounds laid out, are tests/worker/rack.test.mjs's.
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import {
  FF_MIN_COVERAGE, GRID, INPUT_LANE_H, RACK_OFF_X, RACK_OFF_Y, TAKE_LANE_H,
  bodyBottom, bodyKnobs, ffCoverage, isEmptySocket, isLaneKnob, knobPos, laneGeom, layout, midOf, moduleBox, plateSetting, snapL, sprawlOf,
} from "../layout.js";

const dial = (label) => ({ label, value: 0.5, kind: { t: "continuous" } });
const pick = (label) => ({ label, value: "a", kind: { t: "enum" } });
const mod = (kind, ...knobs) => ({ kind, key: "node", uid: 1, knobs: knobs.map((k) => (typeof k === "string" ? dial(k) : k)) });
/** A sequencer: three dials, then eight bars. */
const SEQ = {
  ...mod("steps", "rate", "length", "glide", ...Array.from({ length: 8 }, (_, i) => `step ${i + 1}`)),
  is_mod: true, lane: { first: 3, count: 8, active: 8 },
};

/** The rack of a patch, as `describe` lists it: the amp, then each module and
 *  what is under it. `in` are a module's inputs and `mod` what modulates it. */
function rackOf(root) {
  const modules = [{ key: "amp", kind: "amp", uid: 0, column: 0, is_mod: false, knobs: ["a", "d", "s", "r"].map(dial) }];
  const wires = [];
  let uid = 0;
  const add = (n, key, to, column, isMod) => {
    modules.push({ ...mod(n.kind, ...(n.knobs ?? ["cut", "res"])), key, uid: ++uid, column, is_mod: isMod });
    wires.push({ from: key, to, kind: isMod && !to.includes("/m") ? "mod" : "audio" });
    (n.in ?? []).forEach((c, i) => add(c, `${key}/${i}`, key, column + 1, isMod));
    if (n.mod) add(n.mod, `${key}/m`, key, column + 1, true);
  };
  add(root, "node", "amp", 1, false);
  return { modules, wires };
}
const chainOf = (...kinds) => kinds.reduceRight((under, kind) => ({ kind, in: under ? [under] : [] }), null);
const PATCH = rackOf({
  kind: "delay",
  mod: { kind: "lfo", knobs: ["rate"] },
  in: [{
    kind: "mix",
    knobs: ["mix"],
    in: [
      { kind: "filter", knobs: ["a", "b", "c", "d", "e"], in: [{ kind: "vco" }], mod: { kind: "slew", in: [{ kind: "lfo", knobs: ["rate"] }] } },
      { kind: "fold", in: [{ kind: "noise", knobs: [] }] },
    ],
  }],
});
/** Branches on branches: columns that the trunk has already ended in. */
const BUSHY = rackOf({
  kind: "mix",
  in: [
    { kind: "vco", mod: { kind: "slew", in: [{ kind: "lfo" }] } },
    {
      kind: "mix",
      mod: { kind: "lfo" },
      in: [
        { kind: "ringmod", in: [{ kind: "vco", mod: { kind: "lfo" } }, { kind: "noise" }] },
        { kind: "ringmod", in: [{ kind: "vco" }, { kind: "filter", knobs: ["a", "b", "c", "d", "e"], in: [{ kind: "vco" }] }] },
      ],
    },
  ],
});
const mid = (b) => b.y + b.h / 2;
const covers = (a, b, room = 0) => a.x < b.x + b.w + room && b.x < a.x + a.w + room && a.y < b.y + b.h + room && b.y < a.y + a.h + room;
function apart(pos, room = 0) {
  const all = [...pos];
  for (const [i, [k, a]] of all.entries()) for (const [l, b] of all.slice(i + 1)) assert.ok(!covers(a, b, room), `${k} and ${l}`);
}

test("a plate is as wide as its row of knobs, up to four, and as high as its rows", () => {
  const box = (n) => moduleBox(mod("filter", ...Array.from({ length: n }, (_, i) => `k${i}`)));
  const widths = [1, 2, 3, 4].map((n) => box(n).w);
  assert.deepEqual([...widths].sort((a, b) => a - b), widths);
  assert.equal(new Set(widths).size, 4);
  assert.equal(new Set([1, 2, 3, 4].map((n) => box(n).h)).size, 1, "one row");
  // No knobs is a plate all the same, and a fifth starts a row.
  assert.deepEqual(box(0), box(1));
  assert.equal(box(5).w, box(4).w);
  assert.equal(box(8).h, box(5).h);
  assert.equal(box(9).h - box(8).h, box(5).h - box(4).h);
  assert.ok(box(5).h > box(4).h);
});

test("the setting that says which kind of module it is is in the head, and takes no room among the knobs", () => {
  const vco = mod("vco", pick("wave"), "detune", pick("octave"));
  assert.equal(plateSetting(vco), vco.knobs[0]);
  assert.deepEqual(bodyKnobs(vco).map((b) => b.i), [1, 2]);
  assert.deepEqual(moduleBox(vco), moduleBox(mod("vco", "detune", pick("octave"))));
  // By its label and by being a choice: a dial called mode is a dial.
  assert.equal(plateSetting(mod("x", dial("mode"))), null);
  assert.equal(plateSetting(mod("x", pick("Mode"))).label, "Mode");
  assert.equal(plateSetting(mod("x", pick("octave"))), null);
  assert.equal(plateSetting({ kind: "amp" }), null, "a module with no knobs listed");
});

test("two named inputs make a one-knob plate wider, and a wider one no wider", () => {
  assert.ok(moduleBox(mod("mix", "mix")).w > moduleBox(mod("fold", "amount")).w);
  assert.equal(moduleBox(mod("mix", "a", "b", "c")).w, moduleBox(mod("fold", "a", "b", "c")).w);
});

test("a plate with a lane is the widest, and as much higher as its lane", () => {
  const widest = moduleBox(SEQ).w;
  assert.ok(widest > moduleBox(mod("filter", "a", "b", "c", "d")).w);
  const plain = moduleBox(mod("filter", "a")).h;
  assert.deepEqual([moduleBox(mod("audio_in", "gain")).w, moduleBox(mod("capture", "size")).w], [widest, widest]);
  assert.equal(moduleBox(mod("audio_in", "gain")).h, plain + INPUT_LANE_H);
  assert.equal(moduleBox(mod("capture", "size")).h, plain + TAKE_LANE_H);
  assert.ok(moduleBox(SEQ).h > plain);
});

test("an empty socket is the smallest plate, whatever stood there", () => {
  const hole = moduleBox(mod("filter", "a", "b", "c", "d", "e"), true);
  assert.deepEqual([hole.w, hole.h], [moduleBox(mod("filter", "a")).w, moduleBox(mod("filter", "a")).h]);
});

test("an empty socket is one by its kind, or by the mark an older save left on it", () => {
  const holes = new Set([7]);
  assert.equal(isEmptySocket({ kind: "silence" }), true);
  assert.equal(isEmptySocket({ kind: "vco", uid: 7 }, holes), true);
  assert.equal(isEmptySocket({ kind: "vco", uid: 8 }, holes), false);
  assert.equal(isEmptySocket({ kind: "vco", uid: 7 }), false, "another patch's rack is handed no marks");
  assert.equal(isEmptySocket({ kind: "vco", uid: 0 }, new Set([0])), false, "a module the engine hasn't named");
  assert.equal(isEmptySocket({ kind: "silence", is_mod: true }), false);
  assert.equal(isEmptySocket({ kind: "amp", uid: 7 }, holes), false);
  assert.equal(isEmptySocket(null), false);
});

test("the knobs stand on their plate a row at a time, evenly, and a short last row in the middle", () => {
  const m = mod("filter", "a", "b", "c", "d", "e", "f");
  const box = moduleBox(m);
  const at = m.knobs.map((_, i) => knobPos(m, i, box));
  const pitch = at[1].x - at[0].x;
  for (const i of [1, 2, 3]) assert.ok(Math.abs(at[i].x - at[i - 1].x - pitch) < 1e-9);
  assert.ok(Math.abs((at[0].x + at[3].x) / 2 - box.w / 2) < 1e-9);
  assert.ok(Math.abs((at[4].x + at[5].x) / 2 - box.w / 2) < 1e-9, "the last two");
  assert.ok(Math.abs(at[5].x - at[4].x - pitch) < 1e-9, "as far apart as the others");
  assert.equal(new Set(at.slice(0, 4).map((p) => p.y)).size, 1);
  assert.ok(at[4].y > at[0].y && at[4].y < box.h);
});

test("the head's setting leaves no gap among the knobs", () => {
  const vco = mod("vco", pick("wave"), "a", "b");
  const bare = mod("vco", "a", "b");
  const box = moduleBox(vco);
  assert.deepEqual([1, 2].map((i) => knobPos(vco, i, box)), [0, 1].map((i) => knobPos(bare, i, box)));
});

test("a sequencer's bars share the plate's width under its dials, and aren't among them", () => {
  const box = moduleBox(SEQ);
  const lane = laneGeom(SEQ, box);
  assert.deepEqual(SEQ.knobs.map((_, i) => isLaneKnob(SEQ, i)), [...Array(3).fill(false), ...Array(8).fill(true)]);
  assert.equal(bodyKnobs(SEQ).length, 3);
  assert.equal(lane.top, bodyBottom(SEQ, box));
  assert.ok(lane.top > knobPos(SEQ, 0, box).y && lane.top < box.h);
  assert.ok(Math.abs(2 * lane.inset + lane.count * lane.slot - box.w) < 1e-9, "from margin to margin");
  assert.ok(lane.barW < lane.slot);
  // The ghost of one not placed yet is read off its fragment, with no lane.
  const ghost = mod("steps", "rate", "length", "glide");
  assert.deepEqual([moduleBox(ghost).w, laneGeom(ghost, moduleBox(ghost)).count], [box.w, 8]);
});

test("a snapped plate stands on the rack's dots, at the nearest", () => {
  for (const off of [RACK_OFF_X, RACK_OFF_Y]) {
    for (const v of [0, 5, 11, 100, 1234.5]) {
      const at = snapL(v, off);
      assert.equal((at + off) % GRID, 0);
      assert.ok(Math.abs(at - v) <= GRID / 2);
      assert.equal(snapL(at, off), at);
    }
  }
});

test("a plate is known by its module's own number, or by its place when it has none", () => {
  assert.equal(midOf({ uid: 12, key: "node/0" }), "u12");
  assert.equal(midOf({ uid: 0, key: "amp" }), "kamp");
  assert.equal(midOf(null), "k?");
});

test("in signal order the sound runs left to right along one line, to the amp", () => {
  const { pos } = layout(PATCH, "chain");
  const spine = ["node/0/0/0", "node/0/0", "node/0", "node", "amp"].map((k) => pos.get(k));
  for (const b of spine) assert.ok(Math.abs(mid(b) - mid(spine[0])) < 1e-9);
  for (const [i, b] of spine.slice(1).entries()) assert.ok(b.x > spine[i].x + spine[i].w, "each clear of the one before");
});

test("in signal order a second input is above the line, and what modulates is under every sound", () => {
  const { pos } = layout(PATCH, "chain");
  const line = pos.get("node/0");
  for (const k of ["node/0/1", "node/0/1/0"]) assert.ok(pos.get(k).y + pos.get(k).h < line.y, k);
  const sounds = PATCH.modules.filter((m) => !m.is_mod).map((m) => pos.get(m.key));
  const foot = Math.max(...sounds.map((b) => b.y + b.h));
  for (const m of PATCH.modules.filter((x) => x.is_mod)) assert.ok(pos.get(m.key).y > foot, m.key);
});

test("two modulators that never share a column share a row, and two that do don't", () => {
  const lfo = { kind: "lfo", knobs: ["rate"] };
  const far = layout(rackOf({ kind: "delay", mod: lfo, in: [{ kind: "filter", mod: lfo, in: [{ kind: "vco" }] }] }), "chain").pos;
  assert.equal(far.get("node/m").y, far.get("node/0/m").y);
  const both = layout(rackOf({ kind: "mix", in: [{ kind: "vco", mod: lfo }, { kind: "vco", mod: lfo }] }), "chain").pos;
  assert.notEqual(both.get("node/0/m").y, both.get("node/1/m").y);
});

test("packed tight, every column starts at the top, and the rack is no higher than in signal order", () => {
  const tight = layout(PATCH, "compact");
  const columns = new Map(PATCH.modules.map((m) => [m.column, Infinity]));
  for (const m of PATCH.modules) columns.set(m.column, Math.min(columns.get(m.column), tight.pos.get(m.key).y));
  assert.deepEqual([...columns.values()], [...columns.values()].map(() => 0));
  assert.ok(tight.natH < layout(PATCH, "chain").natH);
});

test("packed tight, a mixer's two branches keep their sides: their cables don't cross", () => {
  const { modules, wires } = PATCH;
  const { pos } = layout(PATCH, "compact");
  const y = (k) => pos.get(k).y;
  const column = new Map(modules.map((m) => [m.key, m.column]));
  for (const a of wires) {
    for (const b of wires) {
      if (column.get(a.to) !== column.get(b.to) || y(a.to) >= y(b.to)) continue;
      assert.ok(y(a.from) < y(b.from), `${a.from} and ${b.from}`);
    }
  }
});

test("a column's outputs are one above another, whatever width its plates are", () => {
  for (const mode of ["chain", "compact"]) {
    const { pos } = layout(BUSHY, mode);
    for (const m of BUSHY.modules) {
      const other = BUSHY.modules.find((x) => x.column === m.column);
      assert.equal(pos.get(m.key).x + pos.get(m.key).w, pos.get(other.key).x + pos.get(other.key).w, m.key);
    }
  }
});

test("in every layout each module has a plate of its own size, clear of the others, inside the size it says", () => {
  for (const rack of [PATCH, BUSHY, rackOf({ kind: "vco" })]) {
    for (const mode of ["chain", "compact", "freeform"]) {
      const { pos, natW, natH } = layout(rack, mode);
      assert.equal(pos.size, rack.modules.length);
      apart(pos, 20);
      for (const m of rack.modules) {
        const b = pos.get(m.key);
        const { w, h, perRow } = moduleBox(m);
        assert.deepEqual([b.w, b.h, b.perRow], [w, h, perRow]);
        assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= natW + 1e-9 && b.y + b.h <= natH + 1e-9, `${mode} ${m.key}`);
      }
      assert.ok(Math.min(...[...pos.values()].map((b) => b.x)) === 0 && Math.min(...[...pos.values()].map((b) => b.y)) === 0);
    }
  }
});

test("the marks for empty sockets are the caller's: another patch's rack keeps its plates", () => {
  const uid = PATCH.modules.find((m) => m.key === "node/0/0").uid;
  const [bare, marked] = [layout(PATCH, "chain"), layout(PATCH, "chain", null, new Set([uid]))];
  assert.equal(bare.pos.get("node/0/0").w, moduleBox(PATCH.modules.find((m) => m.uid === uid)).w);
  assert.ok(marked.pos.get("node/0/0").w < bare.pos.get("node/0/0").w);
});

test("by hand, nothing placed is signal order to the unit", () => {
  assert.deepEqual(layout(PATCH, "freeform", new Map()), { ...layout(PATCH, "chain") });
  assert.deepEqual(layout(PATCH, "freeform", null).pos, layout(PATCH, "chain").pos);
});

test("by hand, a plate stands exactly where it was put, over another too, but never past the rack's corner", () => {
  const at = (key) => midOf(PATCH.modules.find((m) => m.key === key));
  const { pos } = layout(PATCH, "freeform", new Map([[at("node"), { x: 301.5, y: 77 }], [at("node/0"), { x: 310, y: 80 }], [at("amp"), { x: -40, y: -9 }]]));
  assert.deepEqual([pos.get("node").x, pos.get("node").y], [301.5, 77]);
  assert.deepEqual([pos.get("node/0").x, pos.get("node/0").y], [310, 80]);
  assert.deepEqual([pos.get("amp").x, pos.get("amp").y], [0, 0]);
});

test("by hand, what isn't placed stands by what it feeds, on the dots and clear of everything", () => {
  const rack = rackOf({ ...chainOf("delay", "filter", "vco"), mod: { kind: "lfo", knobs: ["rate"] } });
  const { pos } = layout(rack, "freeform", new Map([["u1", { x: 999, y: 500 }]]));
  const put = pos.get("node");
  const [up, under] = [pos.get("node/0"), pos.get("node/m")];
  assert.ok(up.x + up.w < put.x && put.x - (up.x + up.w) < 60, "upstream, on its left");
  assert.ok(Math.abs(mid(up) - mid(put)) <= GRID);
  assert.ok(under.y > put.y + put.h && under.y - (put.y + put.h) < 80, "under it");
  assert.ok(pos.get("node/0/0").x < up.x, "and what feeds that beside it in turn");
  for (const k of ["node/0", "node/0/0", "node/m"]) {
    assert.equal((pos.get(k).x + RACK_OFF_X) % GRID, 0, k);
    assert.equal((pos.get(k).y + RACK_OFF_Y) % GRID, 0, k);
  }
  apart(pos);
  // The amp put in the way, higher or lower: it slides down until there is room between them.
  for (let dy = 0; dy < GRID; dy++) {
    const amp = { x: up.x + up.w - pos.get("amp").w, y: up.y - dy };
    const full = layout(rack, "freeform", new Map([["u1", { x: 999, y: 500 }], ["kamp", amp]])).pos;
    assert.equal(full.get("node/0").x, up.x);
    assert.ok(full.get("node/0").y > up.y);
    apart(full, 10);
  }
});

test("by hand, placing one plate moves nothing that doesn't feed it", () => {
  const seed = layout(PATCH, "chain").pos;
  const key = "node/0/1";
  const { pos } = layout(PATCH, "freeform", new Map([[midOf(PATCH.modules.find((m) => m.key === key)), { x: 40, y: 2000 }]]));
  for (const m of PATCH.modules) if (!m.key.startsWith(key)) assert.deepEqual(pos.get(m.key), seed.get(m.key), m.key);
  assert.ok(pos.get("node/0/1/0").y > 1800, "what feeds it comes along");
});

test("a stored layout covers as much of a patch as it has places for, the amp apart", () => {
  const nodes = PATCH.modules.filter((m) => m.uid);
  const store = (ms) => new Map(ms.map((m) => [midOf(m), { x: 0, y: 0 }]));
  assert.equal(ffCoverage(PATCH, store(nodes)), 1);
  assert.equal(ffCoverage(PATCH, store(nodes.slice(0, 2))), 2 / nodes.length);
  assert.equal(ffCoverage(PATCH, new Map([["kamp", { x: 0, y: 0 }]])), 0, "every patch has an amp");
  assert.equal(ffCoverage(PATCH, null), 1);
  assert.equal(ffCoverage(null, new Map()), 1);
  // A generation keeps four modules in five, and its layout; one in six is another patch's.
  assert.ok(0.8 >= FF_MIN_COVERAGE && 1 / 6 < FF_MIN_COVERAGE);
});

test("an arrangement's sprawl is how much bigger signal order would draw the patch, in any window", () => {
  const { natW, natH } = layout(PATCH, "chain");
  const chain = { w: natW + 2 * RACK_OFF_X, h: natH + 2 * RACK_OFF_Y };
  const frame = { w: 1000, h: 600 };
  assert.ok(Math.abs(sprawlOf(PATCH, chain, frame) - 1) < 1e-9, "signal order's own is 1");
  assert.ok(Math.abs(sprawlOf(PATCH, { w: 4 * chain.w, h: 4 * chain.h }, frame) - 4) < 1e-9);
  // A narrow column takes less room than signal order does and reads far smaller.
  const column = { w: 100, h: 6600 };
  assert.ok(column.w * column.h < 2 * chain.w * chain.h);
  assert.ok(sprawlOf(PATCH, column, frame) > 4);
});
