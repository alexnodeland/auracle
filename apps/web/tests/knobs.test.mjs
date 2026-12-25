// What a knob on the rack reads as (../knobs.js), held to the maps the engine
// plays it by (crates/auracle-grammar/src/compile.rs `map`, steps.rs, quiver).
// Numbers worked out from those maps, not from the code.
import test from "node:test";
import assert from "node:assert/strict";
import {
  KNOB_R, OUT_OF_RANGE, addrLabel, arcPath, enumDisplay, enumShown, heardUnit, hoodKnob, knobUnit, silkLabel, stepCount,
} from "../knobs.js";

/** A knob's readings at each value of its travel. */
const reads = (site, at, kind, variant) => at.map((x) => knobUnit(`node#${site}`, x, kind, variant));
const ENDS = [0, 0.5, 1];

test("a frequency reads in Hz, or kHz from a thousand, with the decimals its size needs", () => {
  assert.deepEqual(reads("cut", ENDS, "filter"), ["20.0 Hz", "632 Hz", "20 kHz"]);
  assert.deepEqual(reads("cut", [0.25, 0.75], "filter"), ["112 Hz", "3.56 kHz"]);
  // A slow LFO isn't stopped: under 1 Hz there are two decimals.
  assert.deepEqual(reads("rate", ENDS, "lfo"), ["0.01 Hz", "0.55 Hz", "30.0 Hz"]);
});

test("a time reads in ms, or seconds from one", () => {
  assert.deepEqual(reads("attack", [0, 0.25, 0.5, 0.75, 1], "amp"), ["1.0 ms", "10 ms", "100 ms", "1.00 s", "10.00 s"]);
  assert.deepEqual(reads("time", [0, 1], "delay"), ["1.0 ms", "2.00 s"]);
  // The glide's map is a square law up to 1.6 s.
  assert.deepEqual(reads("rise", ENDS, "slew"), ["1.0 ms", "401 ms", "1.60 s"]);
  assert.deepEqual(reads("gsize", [0, 1], "granular"), ["10 ms", "500 ms"]);
});

test("a level reads in dB, and silence is not a number", () => {
  // The amp's response is a square law: half the knob is a quarter of the gain.
  assert.deepEqual(reads("sustain", ENDS, "amp"), ["−∞ dB", "−12.0 dB", "0.0 dB"]);
  assert.deepEqual(reads("makeup", [0, 1], "comp"), ["+0.0 dB", "+12.0 dB"]);
  for (const [site, kind] of [["thresh", "comp"], ["gthresh", "gate"], ["dthresh", "duck"]]) {
    assert.deepEqual(reads(site, ENDS, kind), ["−40 dB", "−20 dB", "0 dB"], kind);
  }
});

test("a knob with nothing at its middle says so there, and its sign either side", () => {
  assert.deepEqual(reads("low", ENDS, "eq"), ["−12.0 dB", "flat", "+12.0 dB"]);
  assert.deepEqual(reads("semis", ENDS, "shift"), ["−12.0 st", "unison", "+12.0 st"]);
  assert.deepEqual(reads("fshift", ENDS, "formant"), ["0.50×", "natural", "2.00×"]);
  assert.deepEqual(reads("det", ENDS, "vco"), ["−50 ¢", "0 ¢", "+50 ¢"]);
  for (const [site, kind] of [["pfb", "phaser"], ["ffb", "flanger"]]) assert.deepEqual(reads(site, ENDS, kind), ["−70%", "0%", "+70%"], kind);
  assert.deepEqual(reads("s3", ENDS, "steps"), ["−100%", "0%", "+100%"]);
});

test("a balance reads as which side is louder, and by how much", () => {
  assert.deepEqual(reads("bal", [0, 0.25, 0.5, 0.75, 1], "mix"), ["a only", "a +4.8 dB", "center", "b +4.8 dB", "b only"]);
});

test("one site is two knobs where two modules have it, and a filter's resonance follows its mode", () => {
  assert.deepEqual([knobUnit("node#det", 0.5, "vco"), knobUnit("node#det", 0.5, "supersaw")], ["0 ¢", "50%"]);
  assert.deepEqual([knobUnit("node#thresh", 0.5, "comp"), knobUnit("node#thresh", 0.5, "fold")], ["−20 dB", "55%"]);
  // An SVF's damping is a Q; the ladder's is a share of self-oscillation.
  assert.deepEqual([knobUnit("node#res", 1, "filter", "svf-lp"), knobUnit("node#res", 1, "filter", "ladder")], ["Q 3.3", "85% res"]);
});

test("a count reads as what it counts", () => {
  assert.deepEqual(reads("esteps", ENDS, "euclid"), ["4 steps", "10 steps", "16 steps"]);
  // Counted up to the one it has reached, as the engine counts, not to the nearest.
  assert.deepEqual(reads("esteps", [0.045, 0.958], "euclid"), ["4 steps", "16 steps"]);
  assert.deepEqual(reads("bands", ENDS, "vocoder"), ["4 bands", "10 bands", "16 bands"]);
  assert.deepEqual(reads("bits", [0, 1], "bitcrush"), ["1.0 bit", "16.0 bit"]);
  assert.deepEqual(reads("ratio", [0, 1], "comp"), ["1.0:1", "20.0:1"]);
  assert.deepEqual(reads("gdens", [0, 1], "granular"), ["1/s", "20/s"]);
  assert.deepEqual(reads("erate", [0, 1], "euclid"), ["20 bpm", "300 bpm"]);
  assert.deepEqual(reads("vowel", [0, 0.25, 0.5, 0.75, 1], "formant"), ["ah", "eh", "ee", "oh", "oo"]);
});

test("a sequencer's length is seven equal parts of its knob, two steps to eight", () => {
  const eps = 1e-6;
  for (let n = 2; n <= 8; n++) {
    assert.equal(stepCount((n - 2) / 7 + eps), n);
    assert.equal(stepCount((n - 1) / 7 - eps), n);
    assert.equal(knobUnit("node/m#slen", (n - 1.5) / 7, "steps"), `${n} steps`);
  }
  assert.deepEqual([stepCount(-1), stepCount(2)], [2, 8], "past either end is the end");
});

test("anything else is a share of its travel", () => {
  assert.deepEqual(reads("mdepth", ENDS, "filter"), ["0%", "50%", "100%"]);
  assert.equal(knobUnit("node#not-a-site", 0.123), "12%");
});

test("a value no knob can have is said to be wrong, and is given no unit", () => {
  for (const bad of [1e30, -0.1, 1.1, NaN, Infinity, -Infinity, undefined, null, "0.5"]) {
    assert.equal(knobUnit("node#cut", bad, "filter"), OUT_OF_RANGE, String(bad));
    assert.equal(heardUnit("node/m#srate", bad, "steps", null, 120, true), OUT_OF_RANGE, String(bad));
  }
  // What rounding leaves at an end is that end.
  assert.equal(knobUnit("node#cut", 1 + 1e-12, "filter"), "20 kHz");
  assert.equal(knobUnit("node#cut", -1e-12, "filter"), "20.0 Hz");
});

test("no reading has an ASCII hyphen for a minus", () => {
  const sites = [["det", "vco"], ["sustain", "amp"], ["pfb", "phaser"], ["ffb", "flanger"], ["mid", "eq"], ["semis", "shift"], ["thresh", "comp"], ["s0", "steps"]];
  for (const [site, kind] of sites) {
    for (let i = 0; i <= 50; i++) assert.doesNotMatch(knobUnit(`node#${site}`, i / 50, kind), /-/, `${site} at ${i / 50}`);
    assert.match(knobUnit(`node#${site}`, 0.1, kind), /−/, `${site} is below nothing at 0.1`);
  }
});

test("with SYNC on a sequencer's rate is the division it plays, and every other knob is as it was", () => {
  // The free rate at the knob's middle is 2.83 steps a second; at 120 BPM the
  // nearest division of the beat to it is one and a half, which is 3.
  const at = (bpm, long, addr = "node/m#srate", kind = "steps") => heardUnit(addr, 0.5, kind, null, bpm, long);
  assert.equal(at(null), "2.8 Hz");
  assert.equal(at(null, true), "2.8 Hz");
  assert.equal(at(120), "3.0 Hz sync");
  assert.equal(at(120, true), "3.0 Hz · synced to 120 BPM (free, 2.8 Hz)");
  assert.equal(at(120, true, "node/m#rate", "lfo"), "0.55 Hz");
  assert.equal(at(120, true, "node#cut", "filter"), "632 Hz");
});

const enumKnob = (addr, label, options, value) => ({ addr, label, value, kind: { t: "enum", options } });
const knob = (addr, label, value = 0.5) => ({ addr, label, value, kind: { t: "continuous" } });
const RACK = [
  { key: "node", kind: "filter", title: "filter", column: 1, knobs: [enumKnob("node#fkind", "mode", ["svf lp", "svf bp", "svf hp", "ladder"], 3), knob("node#res", "resonance")] },
  { key: "node/m", kind: "steps", title: "steps", column: 2, knobs: [knob("node/m#srate", "rate")] },
  { key: "node/0", kind: "vco", title: "vco", column: 2, knobs: [knob("node/0#det", "detune")] },
  { key: "node/0/m", kind: "steps", title: "steps", column: 3, knobs: [knob("node/0/m#srate", "rate")] },
];

test("a knob under the hood is the rack's own, with its module, its unit and its mode", () => {
  const res = hoodKnob("node#res", RACK, null);
  assert.equal(res.module, RACK[0]);
  assert.equal(res.knob, RACK[0].knobs[1]);
  assert.equal(res.mods, RACK);
  assert.equal(res.says(1), "85% res", "the filter is on its ladder");
  const svf = structuredClone(RACK);
  svf[0].knobs[0].value = 0;
  assert.equal(hoodKnob("node#res", svf, null).says(1), "Q 3.3");
});

test("a knob the rack hasn't got still reads, and has no module", () => {
  const at = hoodKnob("node#cut", [], 120);
  assert.equal(at.module, undefined);
  assert.equal(at.says(0.5), "632 Hz");
  // With no module to say it is a sequencer's, its rate is not held to SYNC.
  assert.equal(hoodKnob("node/m#srate", [], 120).says(0.5), "2.8 Hz");
});

test("two hood knobs share a key when they say their values alike, and only then", () => {
  const key = (addr, mods = RACK, bpm = null) => hoodKnob(addr, mods, bpm).key;
  assert.equal(key("node/m#srate"), key("node/0/m#srate"));
  assert.notEqual(key("node/m#srate"), key("node/m#srate", RACK, 120));
  assert.notEqual(key("node/m#srate", RACK, 90), key("node/m#srate", RACK, 120));
  assert.equal(key("node#res"), key("node#res", RACK, 120), "the tempo is nothing to a resonance");
  const svf = structuredClone(RACK);
  svf[0].knobs[0].value = 0;
  assert.notEqual(key("node#res"), key("node#res", svf));
  assert.equal(hoodKnob("node/m#srate", RACK, 120).says(0.5), "3.0 Hz · sync");
});

test("a knob is named by its plate, numbered where two plates have one title", () => {
  assert.equal(addrLabel("node#res", RACK), "filter resonance");
  // Counted from where the sound starts, toward OUT.
  assert.equal(addrLabel("node/0/m#srate", RACK), "steps 1 rate");
  assert.equal(addrLabel("node/m#srate", RACK), "steps 2 rate");
  assert.equal(addrLabel("node/0/0#cut", RACK), "the cut control");
  for (const none of ["", null, undefined, "node#"]) assert.equal(addrLabel(none, []), "that control");
});

test("a setting reads as the option it is on, and an octave as how far from the note", () => {
  const oct = (value) => ({ value, kind: { t: "octave" } });
  assert.deepEqual([0, 1, 2, 3, 4].map((v) => enumDisplay(oct(v))), ["-2 oct", "-1 oct", "+0 oct", "+1 oct", "+2 oct"]);
  // On its plate, which prints "oct" beside it.
  assert.deepEqual([0, 2, 4].map((v) => enumShown(oct(v))), ["-2", "0", "+2"]);
  for (const say of [enumDisplay, enumShown]) {
    assert.equal(say(RACK[0].knobs[0]), "ladder");
    assert.equal(say(enumKnob("node#fkind", "mode", ["svf lp"], 7)), "?", "an option it hasn't got");
  }
});

test("a label too long for its place on the plate is cut as hardware cuts it", () => {
  assert.equal(silkLabel("resonance"), "res");
  assert.equal(silkLabel("mod depth"), "mod");
  assert.equal(silkLabel("cutoff"), "cutoff");
});

test("a knob's arc starts at seven o'clock, passes noon at half and ends at five", () => {
  const d = (v0, v1, r = KNOB_R) => {
    const m = arcPath(r, v0, v1).match(/^M (\S+) (\S+) A (\S+) (\S+) 0 ([01]) 1 (\S+) (\S+)$/);
    return { from: [+m[1], +m[2]], to: [+m[6], +m[7]], radius: [+m[3], +m[4]], long: m[5] === "1" };
  };
  const near = (a, b) => a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < 0.006, `${a} is not ${b}`));
  const c = 10 * Math.SQRT1_2;
  near(d(0, 1, 10).from, [-c, c]);
  near(d(0, 0.5, 10).to, [0, -10]);
  near(d(0, 1, 10).to, [c, c]);
  assert.deepEqual(d(0, 1, 10).radius, [10, 10]);
  // Half a turn is two thirds of the travel: past it the arc is the long way.
  assert.equal(d(0, 0.66).long, false);
  assert.equal(d(0, 0.67).long, true);
  assert.equal(d(0.5, 1).long, false);
});
