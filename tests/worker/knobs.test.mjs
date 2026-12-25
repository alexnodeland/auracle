// What a knob reads as (apps/web/knobs.js) against the knobs the engine says a
// module has: a site it renames would read as a bare percentage, in silence.
import test from "node:test";
import assert from "node:assert/strict";
import { OUT_OF_RANGE, enumDisplay, knobUnit, stepCount } from "../../apps/web/knobs.js";
import { MODULES, MOD_BY_KIND, SEED_VCO } from "../../apps/web/modules.js";
import { HEARD_HZ, engineBench } from "./engine.mjs";

const { open, heard } = await engineBench();
const knobs = new Map();
for (const m of MODULES) {
  const { rack } = open(m.sort === "mod" ? { Vco: { ...SEED_VCO().Vco, modulation: m.frag() } } : m.frag());
  for (const on of rack.modules) for (const k of on.knobs) knobs.set(`${on.kind} ${k.label}`, { ...k, on: on.kind });
}
const reads = (name, x) => knobUnit(knobs.get(name).addr, x, knobs.get(name).on, null);

test("every knob of every module reads as something, all along its travel", () => {
  assert.ok(knobs.size > 100, `${knobs.size} knobs`);
  for (const [name, k] of knobs) {
    if (k.kind.t !== "continuous") {
      assert.doesNotMatch(enumDisplay(k), /\?|undefined|NaN/, name);
      continue;
    }
    for (let i = 0; i <= 20; i++) {
      const said = reads(name, i / 20);
      assert.notEqual(said, OUT_OF_RANGE, name);
      assert.doesNotMatch(said, /undefined|NaN|Infinity/, `${name} at ${i / 20}`);
    }
  }
});

test("the knobs that have a unit have it at the address the engine gives them", () => {
  const units = {
    Hz: ["filter cutoff", "lfo rate", "rand rate", "chorus rate", "phaser rate", "flanger rate", "tremolo rate", "vibrato rate", "steps rate"],
    bpm: ["euclid rate", "hold rate"],
    s: ["amp attack", "amp decay", "amp release", "modenv attack", "modenv decay", "delay time", "granular size", "slew rise", "slew fall"],
    dB: ["amp sustain", "comp threshold", "comp makeup", "duck threshold", "gate threshold", "eq low", "eq high", "mix balance"],
    st: ["shift shift"],
    "¢": ["vco detune"],
  };
  for (const [unit, names] of Object.entries(units)) {
    for (const name of names) assert.match(reads(name, 0.9), new RegExp(`${unit}$`), name);
  }
});

test("a sequencer's steps are its length's to grey out, and it has as many as the longest", () => {
  const steps = [...knobs.keys()].filter((n) => /^steps step \d$/.test(n));
  assert.equal(steps.length, stepCount(1));
});

/** A filter opened and shut by `modulation`: for each tick it plays, whether
 *  that one was loud. */
function ticks(modulation, hz, n) {
  const seconds = n / hz;
  const pcm = heard({ Filter: { kind: "SvfLp", cutoff: 0.2, resonance: 0, mod_depth: 1, modulation, input: SEED_VCO() } }, seconds);
  const w = HEARD_HZ / hz;
  const rms = Array.from({ length: n }, (_, i) => Math.sqrt(pcm.slice(i * w, (i + 1) * w).reduce((a, v) => a + v * v, 0) / w));
  const top = Math.max(...rms);
  return rms.map((v) => v > top / 2);
}
/** Ticks from one that is `loud` to the next, the same all the way along. */
function apart(played, loud) {
  const at = played.flatMap((v, i) => (v === loud ? [i] : []));
  const gaps = new Set(at.slice(1).map((t, i) => t - at[i]));
  assert.equal(gaps.size, 1, `one gap, in ${played.map(Number).join("")}`);
  return [...gaps][0];
}
/** Each knob that reads as a count, and what plays with it at x: how many, or
 *  for the vocoder, whose bands can't be told apart, the sound itself. */
const COUNTS = {
  // Every step a pulse but one: the rest comes round once a pattern.
  "euclid steps": (x) => apart(ticks({ Euclid: { rate: 1, steps: x, pulses: 1 } }, 5, 33), false),
  // One step up and the others down, eight a second (any faster and the note
  // is still dying away in the next step).
  "steps length": (x) => apart(ticks({ Steps: { rate: 0.8, length: x, slew: 0, values: [1, 0, 0, 0, 0, 0, 0, 0] } }, 8, 17), true),
  "vocoder bands": (x) => {
    const { Vocoder } = MOD_BY_KIND.vocoder.frag();
    return heard({ Vocoder: { ...Vocoder, bands: x } }, 0.1).join();
  },
};

test("a knob that reads as a count says how many the engine plays, all along its travel", () => {
  const count = (said) => Number(/^(\d+) (?!bpm$|ms$)[a-z]+$/.exec(said)?.[1] ?? NaN);
  const named = [...knobs].filter(([n, k]) => k.kind.t === "continuous" && count(reads(n, 0.5))).map(([n]) => n);
  assert.deepEqual(named.sort(), Object.keys(COUNTS).sort(), "every knob that reads as a count is held here");
  for (const [name, plays] of Object.entries(COUNTS)) {
    // Each count's first and last place on the knob, in thousandths.
    const spans = [];
    for (let i = 0; i <= 1000; i++) {
      const n = count(reads(name, i / 1000));
      if (spans.at(-1)?.n === n) spans.at(-1).to = i / 1000;
      else spans.push({ n, from: i / 1000, to: i / 1000 });
    }
    let last = null;
    for (const { n, from, to } of spans) {
      const [first, end] = [plays(from), plays(to)];
      assert.ok(first === end, `${name} says ${n} from ${from} to ${to}, and what plays changes between`);
      if (typeof first === "number") assert.equal(first, n, `${name} at ${from}`);
      assert.ok(first !== last, `${name} says ${n} from ${from}, and plays what it did before`);
      last = first;
    }
    assert.ok(spans.length > 6, `${name}: ${spans.length} counts`);
  }
});
