// A knob on the rack, as numbers and words: its size and the arc of its travel,
// and what a value reads as in its own units, in the engine's own maps. Rules
// with no page and no state (ADR-030): the tempo and the rack are arguments.
// Painting one is main.js's.
import { RATE_HZ, syncedStepHz } from "./patch.js";
import { placeTitle } from "./words.js";

export const KNOB_R = 11;

// Faceplate silkscreen. Two knobs on a 168-unit plate share a 56-unit pitch,
// and at the rack label size anything past seven characters overruns its
// neighbour — `resonance` measures 68 units against a 56 unit pitch, which
// printed as `RESONANCMOD DEPTH` on the filter. Hardware panels abbreviate for
// the same reason; these are the conventional forms.
const SILK = {
  octave: "oct",
  resonance: "res",
  "mod depth": "mod",
  feedback: "fb",
  threshold: "thresh",
  balance: "bal",
};
export const silkLabel = (label) => SILK[label] || label;

// An arc on the knob's outer ring from normalized v0 to v1, sweeping the
// standard −135°…+135° travel.
export function arcPath(r, v0, v1) {
  const at = (v) => (-135 + 270 * v) * (Math.PI / 180);
  const pt = (t) => `${(Math.sin(t) * r).toFixed(2)} ${(-Math.cos(t) * r).toFixed(2)}`;
  const large = 270 * Math.abs(v1 - v0) > 180 ? 1 : 0;
  return `M ${pt(at(v0))} A ${r} ${r} 0 ${large} 1 ${pt(at(v1))}`;
}

// A synth does not show a filter cutoff as "0.25". These are quiver's real
// mappings (see quiver-dsp `modules/`), so the panel reports the physical
// value the DSP is actually using rather than the raw genome coordinate.
// Every one of them is already exponential inside quiver — the normalized
// site is the *knob*, not the parameter.
const HZ = (x, lo, span) => lo * Math.pow(span, x);
// Sub-1 Hz is an LFO's *primary* musical region — a 20-second sweep is a
// deliberate patch, not a rounding error. One decimal place there printed
// "0.0 Hz" for a modulator that was plainly running.
const fmtHz = (hz) =>
  hz >= 1000 ? `${(hz / 1000).toFixed(hz >= 10000 ? 0 : 2)} kHz`
  : hz >= 100 ? `${Math.round(hz)} Hz`
  : hz >= 1 ? `${hz.toFixed(1)} Hz`
  : `${hz.toFixed(2)} Hz`;
// `toFixed` emits an ASCII hyphen; the panel uses a real minus (U+2212)
// everywhere else, and the two are visibly different weights in Plex Mono.
const minus = (t) => t.replace(/-/g, "\u2212");
const fmtSec = (s) => (s < 1 ? `${s < 0.01 ? (s * 1000).toFixed(1) : Math.round(s * 1000)} ms` : `${s.toFixed(2)} s`);
const pct = (x) => `${Math.round(x * 100)}%`;

// Keyed by `kind#site` first, then by bare site. The module kind is load-
// bearing: `#det` on a vco is a bipolar ±50-cent offset, while `#det` on a
// supersaw is a 0–1 spread amount. Formatting both as a percentage read
// "50%" for a vco sitting at concert pitch — a label that is worse than no
// label, because it looks like information.
const KNOB_UNITS = {
  "vco#det": (x) => {
    const c = (x * 2 - 1) * 50; // map::detune_voct, expressed in cents
    return minus(`${c > 0 ? "+" : ""}${c.toFixed(0)} ¢`);
  },
  "supersaw#det": pct,

  cut: (x) => fmtHz(HZ(x, 20, 1000)),                    // 20 Hz … 20 kHz
  // The SVF modes damp as k = 2 − 2·res, so Q = 1/k is a real Q. The diode
  // ladder does not: it uses k = res·4 as a feedback amount where 4 is
  // self-oscillation, which is not a Q and has none. Printing "Q 0.9" on a
  // module whose own mode plate reads "ladder" was the same one-site-name /
  // two-mappings defect as `det`.
  res: (x) => `Q ${(1 / Math.max(0.3, 2 - 2 * 0.85 * x)).toFixed(1)}`,
  "filter:ladder#res": (x) => `${Math.round(0.85 * x * 100)}% res`,
  rate: (x) => fmtHz(RATE_HZ.rate(x)),
  crate: (x) => fmtHz(HZ(x, 0.1, 50)),                   // quiver Chorus: 0.1–5 Hz
  time: (x) => fmtSec(HZ(x, 0.001, 2000)),               // delay, 1 ms … 2 s
  att: (x) => fmtSec(HZ(x, 0.001, 10000)),
  dec: (x) => fmtSec(HZ(x, 0.001, 10000)),
  attack: (x) => fmtSec(HZ(x, 0.001, 10000)),
  decay: (x) => fmtSec(HZ(x, 0.001, 10000)),
  release: (x) => fmtSec(HZ(x, 0.001, 10000)),
  // The VCA runs an exponential (square-law) response, so the sustain knob's
  // *gain* is cv², i.e. 40·log10(x) dB — not 20.
  sustain: (x) => (x <= 0.001 ? "−∞ dB" : minus(`${(40 * Math.log10(x)).toFixed(1)} dB`)),
  fb: (x) => pct(0.7 * x),
  // Equal-power law (a = √(1−x), b = √x), so the useful number is how much
  // louder one side actually is — "a 3%" at dead centre described neither the
  // position nor the levels.
  bal: (x) => {
    if (Math.abs(x - 0.5) < 0.005) return "center";
    // At the ends the other side is genuinely silent, so the difference is
    // infinite; printing the clamp artifact ("a +60.0 dB") states a number
    // where the honest answer is a word.
    if (x <= 0.002) return "a only";
    if (x >= 0.998) return "b only";
    const d = 10 * Math.log10((1 - x) / x);
    return d > 0 ? `a +${d.toFixed(1)} dB` : `b +${(-d).toFixed(1)} dB`;
  },
  thresh: (x) => pct(0.1 + 0.9 * x),

  // The v2 palette. `#pfb` is the one that matters most: it is a *bipolar*
  // port, so 0.5 is zero feedback — printing "50%" on a knob whose centre
  // means "off" is the same one-site-name/two-mappings defect as `#det`.
  pfb: (x) => {
    const v = (x * 2 - 1) * 70;
    return Math.abs(v) < 0.5 ? "0%" : minus(`${v > 0 ? "+" : ""}${v.toFixed(0)}%`);
  },
  prate: (x) => fmtHz(HZ(x, 0.05, 200)),                 // quiver Phaser: 0.05–10 Hz
  bits: (x) => `${(1 + 15 * x).toFixed(1)} bit`,         // quiver Bitcrusher: 1–16
  dsamp: (x) => (x < 0.01 ? "off" : fmtHz(44100 / (1 + 63 * x))),
  // Karplus-Strong's loop filter opens as this rises: longer and brighter.
  // Labelled "decay" on the plate for that reason — see describe.rs.
  damp: (x) => pct(x),

  // ---- wave 2A ----
  // The vowel port is a continuous slide across five formant patterns, so the
  // honest readout is the vowel you are nearest, not "37%".
  vowel: (x) => {
    const v = ["ah", "eh", "ee", "oh", "oo"];
    return v[Math.min(v.length - 1, Math.round(x * (v.length - 1)))];
  },
  // Bipolar, and *not* a percentage: the compiler maps this to a ±5 V port that
  // quiver reads as `2^(cv/5)`, so the knob scales every formant frequency by
  // 0.5×–2× with no shift at centre. "+50%" would name neither end.
  fshift: (x) => {
    const mult = Math.pow(2, 2 * x - 1);
    return Math.abs(mult - 1) < 0.02 ? "natural" : `${mult.toFixed(2)}×`;
  },
  frate: (x) => fmtHz(HZ(x, 0.05, 100)),                 // quiver Flanger: 0.05–5 Hz
  trate: (x) => fmtHz(HZ(x, 0.1, 200)),                  // quiver Tremolo: 0.1–20 Hz
  vrate: (x) => fmtHz(HZ(x, 0.1, 150)),                  // quiver Vibrato: 0.1–15 Hz
  // Tremolo's shape leans the LFO from a sine toward a triangle; naming the two
  // ends is worth more than a percentage of nothing nameable.
  tshape: (x) => (x < 0.02 ? "sine" : x > 0.98 ? "triangle" : `${Math.round(x * 100)}% tri`),
  // The flanger's feedback is bipolar, like the phaser's: centre is none, and
  // the sign is what puts the comb's teeth between the harmonics or on them.
  ffb: (x) => {
    const v = (x * 2 - 1) * 70;
    return Math.abs(v) < 0.5 ? "0%" : minus(`${v > 0 ? "+" : ""}${v.toFixed(0)}%`);
  },
  // Three bipolar bands, ±12 dB, unity at centre — an eq that reads "50%" at
  // flat is an eq nobody can set by eye.
  low: (x) => eqBand(x),
  mid: (x) => eqBand(x),
  high: (x) => eqBand(x),
  gsize: (x) => fmtSec(0.01 + x * 0.49),                 // quiver Granular: 10–500 ms, in seconds
  gdens: (x) => `${(1 + x * 19).toFixed(0)}/s`,          // grains per second

  // ---- wave 2B ----
  // The compiler halves quiver's ±24-semitone port so the knob and the mod
  // cable — which sum on it — cannot pin against the clamp. See map::semitones.
  semis: (x) => {
    const st = (x * 2 - 1) * 12;
    return Math.abs(st) < 0.05 ? "unison" : minus(`${st > 0 ? "+" : ""}${st.toFixed(1)} st`);
  },
  ratio: (x) => `${(1 + x * 19).toFixed(1)}:1`,          // quiver Compressor: 1:1–20:1
  makeup: (x) => minus(`+${(20 * Math.log10(1 + x * 3)).toFixed(1)} dB`),
  bands: (x) => `${Math.round(4 + x * 12)} bands`,       // quiver Vocoder: 4–16
  // The three detector thresholds share one geometric 0.05–5 V law
  // (map::detector_volts) because this instrument's sources are 27 dB apart —
  // a sine vco holds 3.18 V and a plucked string 0.14 V. So the readout is
  // where the detector opens, in dB below quiver's nominal full scale, which
  // is the number that tells you whether your key will actually reach it.
  "comp#thresh": (x) => threshDb(x),
  gthresh: (x) => threshDb(x),
  dthresh: (x) => threshDb(x),

  // ---- wave 2C: the modulation sort ----
  // quiver's Clock reads bpm as a 0–10 V port, `20·15^(cv/10)`, and the
  // compiler scales the knob onto it (map::ClockRate) — so this is real tempo,
  // not a fraction of a voltage.
  erate: (x) => `${Math.round(60 * RATE_HZ.erate(x))} bpm`,
  hrate: (x) => `${Math.round(60 * RATE_HZ.hrate(x))} bpm`,
  // quiver counts `2 + ⌊cv · 14.99⌋`, and the compiler gives up the two
  // shortest patterns so one CV floor serves every count: 4 to 16
  // (map::euclid_steps).
  esteps: (x) => `${2 + Math.floor((0.14 + 0.86 * x) * 14.99)} steps`,
  epulses: (x) => `${Math.round((0.25 + 0.74 * x) * 100)}% full`,
  // Both quantizer plates carry their selection in the label already
  // (`scale · minor`), so the value slot shows the raw position rather than
  // repeating the word.
  qroot: (x) => `${Math.round(x * 100)}%`,
  qscale: (x) => `${Math.round(x * 100)}%`,
  // SlewLimiter's own map is square-law and the compiler scales into its
  // usable quarter, so this is the real time constant, in seconds (compile.rs
  // slew_time: 1.6 s at the top). It was multiplied by 1000 on the way into
  // fmtSec, which takes seconds, so a 53 ms glide read "52.84 s".
  rise: (x) => fmtSec(0.001 + Math.pow(0.4 * x, 2) * 10),
  fall: (x) => fmtSec(0.001 + Math.pow(0.4 * x, 2) * 10),

  // ---- the step sequencer (crates/auracle-grammar/src/steps.rs) ----
  // Steps per second on `0.5·2^(5x)`: half a step a second to sixteen.
  srate: (x) => fmtHz(RATE_HZ.srate(x)),
  // Seven equal bins onto 2..8 — the same arithmetic as `steps::step_count`,
  // so the plate and the bars it greys out agree mid-drag.
  slen: (x) => `${stepCount(x)} steps`,
  // A fraction of each step spent gliding, so a percentage is the physical
  // quantity, and zero has a name.
  sslew: (x) => (x < 0.005 ? "hard" : pct(x)),
  // A step is bipolar, (2u − 1)·5 V, so its centre is "no push" rather than
  // "50%": signed, with the real minus.
  "steps#s0": stepValue, "steps#s1": stepValue, "steps#s2": stepValue, "steps#s3": stepValue,
  "steps#s4": stepValue, "steps#s5": stepValue, "steps#s6": stepValue, "steps#s7": stepValue,
};

/** How many steps play for a normalized `slen` — `steps::step_count`. */
export function stepCount(x) {
  return 2 + Math.min(6, Math.floor(Math.min(1, Math.max(0, x)) * 7));
}
/** A step value as a signed share of the ±5 V swing. */
function stepValue(x) {
  const v = Math.round((x * 2 - 1) * 100);
  return v === 0 ? "0%" : minus(`${v > 0 ? "+" : ""}${v}%`);
}

/** A geometric 0.05–5 V detector threshold, as dB below full scale. */
function threshDb(x) {
  return minus(`${(40 * x - 40).toFixed(0)} dB`);
}

/** ±12 dB around unity, with the centre named rather than numbered. */
function eqBand(x) {
  const db = (x * 2 - 1) * 12;
  return Math.abs(db) < 0.25 ? "flat" : minus(`${db > 0 ? "+" : ""}${db.toFixed(1)} dB`);
}

// Anything else — mixes, depths, amounts — is a plain percentage.
/** The name a player would recognise for a parameter address. An address is
 *  `node/0#cutoff` — a position and a port — and neither half is notation
 *  anyone has been shown, so the plate's own silkscreen answers where it can
 *  and the port name is the fallback. */
export function addrLabel(addr, mods) {
  for (const m of mods) {
    for (const k of m.knobs || []) if (k.addr === addr) return `${placeTitle(m, mods)} ${k.label}`;
  }
  const port = String(addr || "").split("#").pop();
  return port ? `the ${port} control` : "that control";
}

// The one gate between a genome value and every physical number on the panel.
//
// Every formatter above is a *map*, not a check: they take the normalized site
// as read and print where it lands. Handed `1e30` they answered "SUSTAIN
// 1200.0 dB", "CUTOFF Infinity kHz" and "MOD 1e+32%" — three different
// plausible-looking readings of the same corruption, none of which says
// anything is wrong, and the first of which rode into an exported PNG and out
// into the world. A knob is normalized 0–1 by definition (`PARAM_DOMAIN` in
// the grammar), so anything else is a fault, and a fault has to *read* as one.
//
// The engine now repairs these on load and refuses to seat new ones, so this
// should be unreachable — which is exactly why it is worth keeping: it is the
// only surface that can tell us the day it stops being.
export const OUT_OF_RANGE = "⚠ out of range";
export function knobUnit(addr, value, kind, variant) {
  if (!Number.isFinite(value) || value < -1e-9 || value > 1 + 1e-9) return OUT_OF_RANGE;
  const site = addr.split("#").pop();
  const f =
    (kind && variant && KNOB_UNITS[`${kind}:${variant}#${site}`]) ||
    (kind && KNOB_UNITS[`${kind}#${site}`]) ||
    KNOB_UNITS[site];
  return f ? f(value) : pct(value);
}

/** A knob under PERFORM's hood (`knobInfo`): its module among `mods`, and
 *  `mods`; `says`, its value in its own units; and `key`, the same for two
 *  knobs that say theirs alike (`hoodRooms`). With SYNC on (`bpm`, null when
 *  it is off), a sequencer plays the division its rate snaps to, not the rate
 *  on the knob: it says what is heard, in the words the rack uses
 *  (`heardUnit`), with the room the strip has. */
export function hoodKnob(addr, mods, bpm) {
  const module = mods.find((m) => (m.knobs || []).some((x) => x.addr === addr));
  const knob = module && module.knobs.find((x) => x.addr === addr);
  const fk = module && module.knobs.find((x) => x.addr.endsWith("#fkind"));
  const variant = fk && fk.kind.t === "enum"
    ? (fk.kind.options[Math.round(fk.value)] || "").replace(/^svf /, "svf-")
    : null;
  const synced = !!module && bpm != null && addr.endsWith("#srate");
  return {
    module, mods, knob,
    says: synced ? (v) => `${fmtHz(syncedStepHz(v, bpm))} · sync` : (v) => knobUnit(addr, v, module?.kind, variant),
    key: [module?.kind, variant, addr.split("#").pop(), synced && bpm].join("|"),
  };
}

/** A bench knob's readout: what the voices do with the value, which is the
 *  knob's own unit everywhere but one place. With SYNC on, a step sequencer
 *  plays the division of the tempo its rate snaps to (`syncedStepHz`, the
 *  same rule as `live.rs`), so its RATE read "2.0 Hz" while the pattern ran
 *  at 2.1 — PERFORM's hood strip already said the heard rate, and the rack
 *  under it contradicted the hood. Only the bench's rack: a duel mini or a
 *  lineage diff describes a patch as the model renders it, free-running.
 *  `long` is for the tooltip and the screen reader, which have room for why;
 *  the plate's readout has one knob's width. `bpm`: the tempo SYNC holds
 *  sequencers to (`syncBpm`), null with it off. */
export function heardUnit(addr, value, kind, variant, bpm, long) {
  const text = knobUnit(addr, value, kind, variant);
  if (bpm == null || !addr.endsWith("#srate") || text === OUT_OF_RANGE) return text;
  const heard = fmtHz(syncedStepHz(value, bpm));
  return long ? `${heard} · synced to ${bpm} BPM (free, ${text})` : `${heard} sync`;
}

export function enumDisplay(k) {
  if (k.kind.t === "octave") {
    const v = Math.round(k.value) - 2;
    return (v >= 0 ? "+" : "") + v + " oct";
  }
  return k.kind.options[Math.round(k.value)] ?? "?";
}
/** A setting as its plate prints it: the octave's number alone, as its label
 *  ("oct") already says what it counts; anything else as `enumDisplay`. */
export function enumShown(k) {
  if (k.kind.t === "octave") {
    const v = Math.round(k.value) - 2;
    return (v > 0 ? "+" : "") + v;
  }
  return enumDisplay(k);
}
