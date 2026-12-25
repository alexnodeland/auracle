// Unit tests for how PATCH draws a cable. In patch.js: an audio cable's light,
// bars and flow from its level, how much of it reaches the amp, and the rate a
// modulation cable pulses at. In cables.js: where a cable runs between two
// plates, which green it takes, and what a modulation cable says.
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import {
  cableLight, cableBars, cableCarries, meterLevels, meterDark, soundingDb, cableReach, rateHz, modRateOf, stepRateHz, syncedStepHz, pulsePeriod,
  CABLE_LOW_DB, CABLE_FULL_DB, PULSE_MAX_HZ,
} from "../patch.js";
import { MOD_TAB_H, audioInkStops, cableRate, cableSpeaksFor, modCableText, modTab, wirePathD } from "../cables.js";

test("a cable's light is linear in dB over its range, and held at the ends", () => {
  assert.equal(cableLight(CABLE_LOW_DB), 0);
  assert.equal(cableLight(CABLE_LOW_DB - 40), 0);
  assert.equal(cableLight(CABLE_FULL_DB), 1);
  assert.equal(cableLight(CABLE_FULL_DB + 6), 1);
  assert.equal(cableLight((CABLE_LOW_DB + CABLE_FULL_DB) / 2), 0.5);
  // The same number of dB is the same step of light anywhere in it.
  assert.ok(Math.abs(cableLight(-10) - cableLight(-16) - (cableLight(12) - cableLight(6))) < 1e-12);
});

test("a level not measured, or not a number, has no light and no bars", () => {
  for (const db of [null, undefined, NaN, -Infinity]) {
    assert.equal(cableLight(db), 0);
    assert.equal(cableBars(db), 0);
  }
});

test("the bars part the levels patches carry, 12 dB apart", () => {
  // The guide says where they part: −6 and +6 dB.
  assert.deepEqual([-15, -6.1, -5.9, 5.9, 6.1, 14].map(cableBars), [1, 1, 2, 2, 3, 3]);
});

test("a cable with any signal lights a bar and flows, and one with none does neither", () => {
  // Quiet ones are under the light's range and still have a sound on them:
  // −34 dB is the quietest cable measured in a patch.
  for (const db of [-18, -25, -34, -90]) {
    assert.equal(cableBars(db), 1, `${db} dB`);
    assert.equal(cableCarries(db), true, `${db} dB`);
  }
  for (const db of [-120, -Infinity, null, undefined, NaN]) {
    assert.equal(cableBars(db), 0, String(db));
    assert.equal(cableCarries(db), false, String(db));
  }
});

test("a sounding cable's level is what the meter reads less what is lost on the way", () => {
  assert.equal(soundingDb(-10), -10);
  assert.ok(Math.abs(soundingDb(-10, 0.5) - -16.02) < 0.01, "half the gain is 6 dB down");
  assert.equal(soundingDb(-10, 0), -Infinity, "switched out");
  assert.equal(soundingDb(-Infinity, 1), -Infinity, "silent, which is measured");
  assert.equal(soundingDb(undefined, 1), null, "not measured, so not silent");
  assert.equal(cableCarries(soundingDb(-10, Math.cos(Math.PI / 2))), false, "a balance turned right over");
});

test("a reading of the meter is each tap's level, silence beside a level included", () => {
  assert.deepEqual([...meterLevels(["a", "b"], [-10, -Infinity])], [["a", -10], ["b", -Infinity]]);
});

test("a reading with its taps unnamed, or another patch's, says nothing", () => {
  assert.equal(meterLevels([], [-10, -12]), null, "the notes ended while it was on its way");
  assert.equal(meterLevels(["a"], [-10, -12]), null);
});

test("nothing on any tap is a note just started once, and a silent patch twice", () => {
  const dark = [-Infinity, -Infinity];
  assert.equal(meterDark(dark), true);
  assert.equal(meterDark([-Infinity, -90]), false);
  assert.equal(meterLevels(["a", "b"], dark, false), null);
  assert.deepEqual([...meterLevels(["a", "b"], dark, true).values()], dark);
});

/** A rack as `describe.rs` gives one, as far as the cables read it. */
const mod = (key, kind, column, knobs = []) => ({ key, kind, column, knobs });
const audio = (from, to) => ({ from, to, kind: "audio" });
const cv = (from, to) => ({ from, to, kind: "mod" });

test("a mixer branch turned down takes its whole limb with it, at equal power", () => {
  const rack = (bal) => ({
    modules: [mod("amp", "amp", 0), mod("m", "mix", 1, [{ addr: "m#bal", value: bal }]), mod("m/0", "filter", 2), mod("m/0/0", "vco", 3), mod("m/1", "vco", 2)],
    wires: [audio("m", "amp"), audio("m/0", "m"), audio("m/0/0", "m/0"), audio("m/1", "m")],
  });
  const even = cableReach(rack(0.5));
  assert.equal(even.get("m"), 1);
  for (const k of ["m/0", "m/0/0", "m/1"]) assert.ok(Math.abs(even.get(k) - Math.SQRT1_2) < 1e-12, k);
  const over = cableReach(rack(1));
  assert.equal(over.get("m/1"), 1);
  for (const k of ["m/0", "m/0/0"]) assert.ok(over.get(k) < 1e-12, k);
});

test("a sidechain's key is heard whole by the module it drives", () => {
  const reach = cableReach({
    modules: [mod("amp", "amp", 0), mod("d", "duck", 1), mod("d/0", "vco", 2), mod("d/1", "vco", 2)],
    wires: [audio("d", "amp"), audio("d/0", "d"), audio("d/1", "d")],
  });
  assert.deepEqual([...reach.values()], [1, 1, 1]);
});

test("each rate knob gives the rate its module runs at", () => {
  assert.equal(rateHz("node/m#rate", 0), 0.01);
  assert.ok(Math.abs(rateHz("node/m#rate", 1) - 30) < 1e-9);
  // A clock's is a tempo, 20 to 300 BPM, one step a beat.
  for (const site of ["erate", "hrate"]) {
    assert.ok(Math.abs(rateHz(`node/m#${site}`, 0) - 20 / 60) < 1e-12, site);
    assert.ok(Math.abs(rateHz(`node/m#${site}`, 1) - 5) < 1e-9, site);
  }
  assert.equal(rateHz("node/m#srate", 0.4), 2);
  assert.equal(rateHz("node#cut", 0.5), null, "not a rate");
  for (const v of [NaN, -1, 1e30]) assert.equal(rateHz("node/m#rate", v), null, String(v));
});

test("SYNC moves a step sequencer to a division of the tempo, and nothing else", () => {
  // 2 Hz free: at 120 BPM it is already on the beat, at 97 the nearest
  // division is one and a half to a beat.
  assert.equal(rateHz("node/m#srate", 0.4, 120), 2);
  assert.ok(Math.abs(rateHz("node/m#srate", 0.4, 97) - 97 / 40) < 1e-12);
  assert.equal(rateHz("node/m#rate", 0.5, 97), rateHz("node/m#rate", 0.5));
  // Never outside what the knob itself can play.
  for (let x = 0; x <= 1; x += 0.05) {
    const hz = syncedStepHz(x, 300);
    assert.ok(hz >= stepRateHz(0) * 0.999 && hz <= stepRateHz(1) * 1.001, `${x}`);
  }
});

/** Modulators by key, and the cables between them: `max(a, b)` as `[a, b]`, an
 *  LFO as its rate knob, and null for one that doesn't repeat. */
function chain(spec) {
  const mods = new Map();
  const wires = [];
  const add = (key, x) => {
    const knobs = typeof x === "number" ? [{ label: "rate", addr: `${key}#rate`, value: x }] : [];
    mods.set(key, { key, knobs });
    if (Array.isArray(x)) x.forEach((y, i) => { add(`${key}/${i}`, y); wires.push(cv(`${key}/${i}`, key)); });
  };
  add("m", spec);
  return modRateOf(cv("m", "host"), mods, wires, (k) => k.value);
}

test("a cable's rate is its modulator's own, or the one all its sources share", () => {
  assert.equal(chain(0.3).knob.value, 0.3);
  assert.equal(chain([0.3]).knob.value, 0.3, "through a shaper");
  assert.equal(chain([[0.3, 0.3], 0.3]).knob.value, 0.3);
  assert.equal(chain([null, 0.3]).knob.value, 0.3, "an envelope beside an LFO");
  assert.equal(chain(null), null, "an envelope");
  assert.equal(chain([null, null]), null);
});

test("sources at different rates have no one rate, however deep they join", () => {
  assert.equal(chain([0.3, 0.6]), null);
  // The nested pair has none, which is not the same as not repeating: taken
  // for that, the third LFO's rate stood for all three.
  assert.equal(chain([[0.3, 0.6], 0.45]), null);
  assert.equal(chain([0.45, [0.3, 0.6]]), null);
});

test("a modulation cable pulses at its modulator's rate, up to the fastest safe one", () => {
  assert.equal(pulsePeriod(0.05), 20, "a sweep of 20 s");
  assert.equal(pulsePeriod(2), 0.5);
  assert.ok(PULSE_MAX_HZ <= 3, "WCAG 2.3.1: no more than three flashes a second");
  assert.equal(pulsePeriod(PULSE_MAX_HZ), 1 / PULSE_MAX_HZ);
  assert.equal(pulsePeriod(PULSE_MAX_HZ + 0.01), null, "faster holds still");
});

test("a modulator that doesn't repeat never pulses its cable", () => {
  for (const hz of [null, undefined, NaN, 0, -1, Infinity]) assert.equal(pulsePeriod(hz), null);
});

// ---------- where a cable runs (cables.js) ----------

/** A cable's run, read back from its path: the points it goes through, its
 *  straight stretches, and whether it is a curve. A corner is rounded, so its
 *  point is the one its curve bends round. */
function run(d) {
  const nums = (s) => s.trim().split(/[\s,]+/).map(Number);
  const steps = [...d.matchAll(/([MLQC])([^MLQC]*)/g)].map((m) => [m[1], nums(m[2])]);
  const curve = steps.find(([c]) => c === "C")?.[1];
  const end = (v) => v.slice(-2);
  const via = steps.filter(([c]) => c === "Q").map(([, v]) => v.slice(0, 2));
  return { from: end(steps[0][1]), to: end(steps.at(-1)[1]), via, curve, nan: /NaN|undefined|Infinity/.test(d) };
}
const plate = (x, y, w = 128, h = 100) => ({ x, y, w, h });
const kinds = (o) => new Map(Object.entries(o).map(([key, kind]) => [key, { key, kind, is_mod: ["lfo", "steps", "slew"].includes(kind) }]));
const right = (p) => [p.x + p.w, p.y + p.h / 2];
const left = (p) => [p.x, p.y + p.h / 2];

test("an audio cable leaves its source's right edge level and arrives level at the next plate's left", () => {
  const at = new Map([["node/0", plate(0, 0)], ["node", plate(200, 60)]]);
  const r = run(wirePathD(audio("node/0", "node"), at, kinds({ node: "filter", "node/0": "vco" })));
  assert.deepEqual(r.from, right(at.get("node/0")));
  assert.deepEqual(r.to, left(at.get("node")));
  const [x1, y1, x2, y2] = r.curve;
  assert.deepEqual([y1, y2], [50, 110], "level at each end");
  assert.ok(x1 > r.from[0] && x2 < r.to[0], "out of one plate and into the other");
});

test("a long level run hangs a little, and a short or a sloping one doesn't", () => {
  const by = kinds({ node: "filter", "node/0": "vco" });
  const sag = (gap, drop) => {
    const { curve, from } = run(wirePathD(audio("node/0", "node"), new Map([["node/0", plate(0, 0)], ["node", plate(128 + gap, drop)]]), by));
    return curve[1] - from[1];
  };
  assert.equal(sag(400, 0), 14, "and never more");
  assert.ok(sag(56, 0) > 0 && sag(56, 0) < 5);
  assert.equal(sag(400, 40), 0);
});

test("a module with two inputs has a cable in each socket, whichever module it is", () => {
  const at = new Map([["node", plate(300, 0, 128, 200)], ["node/0", plate(0, 0)], ["node/1", plate(0, 200)]]);
  for (const kind of ["mix", "ringmod", "comp", "duck", "gate", "vocoder", "track"]) {
    const by = kinds({ node: kind, "node/0": "vco", "node/1": "vco" });
    assert.equal(run(wirePathD(audio("node/0", "node"), at, by)).to[1], 76, `${kind}'s first`);
    assert.equal(run(wirePathD(audio("node/1", "node"), at, by)).to[1], 136, `${kind}'s second`);
  }
});

test("a module moved behind its source has its cable go round under both plates", () => {
  const by = kinds({ node: "filter", "node/0": "vco" });
  const at = new Map([["node/0", plate(400, 0)], ["node", plate(0, 50)]]);
  const r = run(wirePathD(audio("node/0", "node"), at, by));
  assert.equal(r.curve, undefined, "in straight runs");
  assert.deepEqual([r.from, r.to], [right(at.get("node/0")), left(at.get("node"))]);
  const under = 150; // the lower plate's bottom edge
  assert.equal(r.via.filter(([, y]) => y > under).length, 2, "a run clear of both");
  assert.ok(r.via.every(([x]) => x > 528 || x < 0), "and none of its turns is on a plate");
});

test("a cable fading in runs as it will at rest, though its plates cross on the way", () => {
  const by = kinds({ node: "filter", "node/0": "vco" });
  const crossed = new Map([["node/0", plate(300, 0)], ["node", plate(200, 0)]]);
  const rest = new Map([["node/0", plate(0, 0)], ["node", plate(200, 0)]]);
  const w = audio("node/0", "node");
  assert.equal(run(wirePathD(w, crossed, by)).curve, undefined);
  const r = run(wirePathD(w, crossed, by, rest));
  assert.ok(r.curve);
  assert.deepEqual(r.from, right(crossed.get("node/0")), "from where the plate is now");
  // And the other way: one on its way behind keeps clear while it is in front.
  assert.equal(run(wirePathD(w, rest, by, crossed)).curve, undefined);
  // A plate the resting places haven't got is where it is now.
  assert.ok(run(wirePathD(w, rest, by, new Map())).curve);
});

test("a modulation cable comes up from under the plate into the jack its tab draws", () => {
  const by = kinds({ node: "filter", "node/m": "lfo" });
  const below = new Map([["node", plate(300, 0)], ["node/m", plate(0, 200)]]);
  const above = new Map([["node", plate(300, 200)], ["node/m", plate(0, 0)]]);
  for (const at of [below, above]) {
    const host = at.get("node");
    const r = run(wirePathD(cv("node/m", "node"), at, by));
    const tab = modTab(host.w);
    assert.deepEqual(r.to, [host.x + tab.jx, host.y + host.h + tab.jy]);
    const last = r.via.at(-1);
    assert.equal(last[0], r.to[0], "straight up");
    assert.ok(last[1] > r.to[1] + 10, "from below the plate");
    assert.equal(r.nan, false);
    // A modulator under its module is along and up: one corner, no jog.
    if (at === below) assert.deepEqual(r.via, [[r.to[0], 250]]);
  }
});

test("a modulator's modulator plugs straight into its left edge", () => {
  const at = new Map([["node/m", plate(300, 200)], ["node/m/0", plate(0, 240)]]);
  const r = run(wirePathD(cv("node/m/0", "node/m"), at, kinds({ "node/m": "slew", "node/m/0": "lfo" })));
  assert.deepEqual([r.from, r.to], [right(at.get("node/m/0")), left(at.get("node/m"))]);
  assert.deepEqual(r.via.map(([x]) => x), [214, 214], "across at the middle");
  const level = new Map([["node/m", plate(300, 200)], ["node/m/0", plate(0, 200)]]);
  const straight = run(wirePathD(cv("node/m/0", "node/m"), level, kinds({ "node/m": "slew", "node/m/0": "lfo" })));
  assert.deepEqual([straight.from, straight.to, straight.nan], [[128, 250], [300, 250], false], "one row, one line");
});

test("a cable with an end missing isn't drawn, and one between plates on top of each other still is", () => {
  const by = kinds({ node: "filter", "node/0": "vco", "node/m": "lfo" });
  const one = new Map([["node", plate(0, 0)]]);
  assert.equal(wirePathD(audio("node/0", "node"), one, by), null);
  assert.equal(wirePathD(audio("node", "amp"), one, by), null);
  for (const [dx, dy] of [[0, 0], [128, 0], [136, 0], [128, 0.2], [-128, 0]]) {
    const at = new Map([["node", plate(dx, dy)], ["node/0", plate(0, 0)], ["node/m", plate(0, 0)]]);
    for (const w of [audio("node/0", "node"), cv("node/m", "node")]) assert.equal(run(wirePathD(w, at, by)).nan, false, `${w.kind} at ${dx}, ${dy}`);
  }
});

test("a plate's modulation tab is in its middle, inside a narrow one, and clear of its edge", () => {
  for (const w of [84, 128, 240]) {
    const tab = modTab(w);
    assert.ok(tab.x >= 4 && Math.abs(tab.x * 2 + tab.w - w) < 1e-9, `${w} wide`);
    assert.ok(tab.jx > tab.x && tab.jx < tab.x + tab.w, "its jack is in it");
    assert.ok(tab.jy - MOD_TAB_H / 2 >= 1);
  }
});

// ---------- which green, and what a modulation cable says (cables.js) ----------

test("cables into one module are different greens, the same ones each time it is drawn", () => {
  const rack = {
    modules: ["amp", "node", "node/0", "node/1", "node/0/0", "node/0/1", "node/m"].map((key) => ({ key })),
    wires: [["node", "amp"], ["node/0", "node"], ["node/1", "node"], ["node/0/0", "node/0"], ["node/0/1", "node/0"]].map(([a, b]) => audio(a, b)).concat(cv("node/m", "node")),
  };
  const stops = audioInkStops(rack, 5);
  assert.deepEqual([...stops], [...audioInkStops(rack, 5)]);
  assert.equal(stops.has("node/m"), false, "a modulation cable is amber");
  for (const s of stops.values()) assert.ok(s >= 0 && s < 5);
  for (const to of ["node", "node/0"]) assert.notEqual(stops.get(`${to}/0`), stops.get(`${to}/1`), to);
  // Whatever order the rack lists them in, two that meet differ.
  for (let gap = 1; gap < 11; gap++) {
    const modules = Array.from({ length: 12 }, (_, i) => ({ key: i === 0 ? "a" : i === gap ? "b" : `x${i}` }));
    const two = audioInkStops({ modules, wires: [audio("a", "m"), audio("b", "m")] }, 5);
    assert.notEqual(two.get("a"), two.get("b"), `${gap} apart`);
    // Neighbouring greens are a shade apart: one moved off another's goes past.
    if (gap % 5 === 0) assert.equal(two.get("b"), 2);
  }
});

const rateKnob = (site, value) => ({ addr: `node/m#${site}`, label: "rate", value });
const host = { key: "node", kind: "filter", knobs: [{ addr: "node#mdepth", label: "mod depth", value: 0.25 }] };
const says = (modulator, { plays = (k) => k.value, bpm = null, on = host } = {}) => {
  const by = new Map([["node", on], ...(modulator ? [["node/m", { key: "node/m", is_mod: true, ...modulator }]] : [])]);
  const wires = [cv("node/m", "node")];
  return { text: modCableText(wires[0], by, wires, plays, bpm), rate: cableRate(wires[0], by, wires, plays, bpm) };
};

test("a modulation cable says how far it moves its module and how often, as their knobs do", () => {
  assert.equal(says({ kind: "lfo", knobs: [rateKnob("rate", 0.5)] }).text, "depth 25% · 0.55 Hz");
  assert.equal(says({ kind: "euclid", knobs: [rateKnob("erate", 0)] }).text, "depth 25% · 20 bpm");
  // An envelope has no rate.
  assert.equal(says({ kind: "modenv", knobs: [] }).text, "depth 25%");
  assert.equal(says({ kind: "modenv", knobs: [] }, { on: { ...host, knobs: [] } }).text, "", "nothing to say");
  assert.equal(says(null).text, "depth 25%", "its modulator is not on this rack");
});

test("a modulation cable says what is played: the knob where PERFORM has it, and SYNC's division", () => {
  const steps = { kind: "steps", knobs: [rateKnob("srate", 0.5)] };
  assert.equal(says(steps).text, "depth 25% · 2.8 Hz");
  const synced = says(steps, { bpm: 120 });
  assert.equal(synced.text, "depth 25% · 3.0 Hz sync");
  assert.ok(Math.abs(synced.rate.hz - 3) < 1e-9, "and pulses at it");
  const played = says({ kind: "lfo", knobs: [rateKnob("rate", 0.5)] }, { plays: () => 1 });
  assert.equal(played.text, "depth 100% · 30.0 Hz");
  assert.ok(Math.abs(played.rate.hz - 30) < 1e-9);
});

test("a cable is painted again when a knob it speaks for turns, and not for another", () => {
  for (const site of ["mdepth", "rate", "erate", "hrate", "srate"]) assert.equal(cableSpeaksFor(`node/m#${site}`), true, site);
  for (const site of ["cut", "crate", "trate", "prate", "det"]) assert.equal(cableSpeaksFor(`node#${site}`), false, site);
});
