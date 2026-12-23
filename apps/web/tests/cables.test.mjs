// Unit tests for how PATCH draws a cable (patch.js): an audio cable's light,
// bars and flow from its level, how much of it reaches the amp, and the rate a
// modulation cable says and pulses at.
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import {
  cableLight, cableBars, cableCarries, meterLevels, meterDark, soundingDb, cableReach, rateHz, modRateOf, stepRateHz, syncedStepHz, pulsePeriod,
  CABLE_LOW_DB, CABLE_FULL_DB, PULSE_MAX_HZ,
} from "../patch.js";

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
