// What a knob reads as (apps/web/knobs.js) against the knobs the engine says a
// module has: a site it renames would read as a bare percentage, in silence.
import test from "node:test";
import assert from "node:assert/strict";
import { OUT_OF_RANGE, enumDisplay, knobUnit, stepCount } from "../../apps/web/knobs.js";
import { MODULES, SEED_VCO } from "../../apps/web/modules.js";
import { engineBench } from "./engine.mjs";

const { open } = await engineBench();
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
