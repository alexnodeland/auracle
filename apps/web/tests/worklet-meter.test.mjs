// The live meter in the voice worklet (live-audio.js PROCESSOR): its readings
// are bare numbers in the order of the patch's taps, so the taps are named
// before the first of them, and again when a new patch takes the voices'
// place under a held note. The processor is the worklet's own source, run here
// over a stand-in for the engine's LivePoly whose taps are the patch's name.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const src = readFileSync(fileURLToPath(new URL("../live-audio.js", import.meta.url)), "utf8");
const open = "const PROCESSOR = `";
const at = src.indexOf(open) + open.length;
const body = src.slice(at, src.indexOf("`;", at));

const Q = 128;
const LEVELS = Q * 2 * 4;

/** A voice processor playing patch "a", and what it has posted. */
function rig() {
  const memory = { buffer: new ArrayBuffer(1 << 16) };
  // A patch is its taps, one letter each.
  class LivePoly {
    constructor(tree) { this.tree = tree; this.event = 0; }
    process_ptr() {
      // The engine swaps at a quantum's start, and says so once.
      if (this.next) { this.tree = this.next; this.next = null; this.event = 1; }
      return 0;
    }
    poll_event() { const e = this.event; this.event = 0; return e; }
    set_patch(tree) { this.next = tree; return true; }
    set_makeup() {}
    set_meter() {}
    meter_keys() { return JSON.stringify([...this.tree]); }
    meter_len() { return this.tree.length; }
    meter_ptr() { return LEVELS; }
  }
  const sent = [];
  class AudioWorkletProcessor {
    constructor() { this.port = { postMessage: (m) => sent.push(m) }; }
  }
  let Voice = null;
  new Function("AudioWorkletProcessor", "registerProcessor", "sampleRate", "LivePoly", "wasm", body)(
    AudioWorkletProcessor, (name, cls) => { if (name === "auracle-voice") Voice = cls; }, 48_000, LivePoly, { memory },
  );
  const p = new Voice();
  p.ready = true;
  p.handle({ type: "patch", tree: "ab" });
  const run = (n) => { for (let i = 0; i < n; i++) p.process([[], []], [[new Float32Array(Q), new Float32Array(Q)]]); };
  return { p, sent, run };
}

/** Each reading posted, with the names it would be read under. */
function read(sent) {
  let keys = [];
  const out = [];
  for (const m of sent) {
    if (m.type === "meter_keys") keys = m.keys;
    if (m.type === "meter") out.push([keys.join(""), m.db.length]);
  }
  return out;
}

test("the taps are named before the first reading, and unnamed when the meter goes off", () => {
  const { p, sent, run } = rig();
  p.handle({ type: "meter", on: true });
  run(20);
  p.handle({ type: "meter", on: false });
  run(20);
  assert.deepEqual(read(sent), [["ab", 2], ["ab", 2]]);
  assert.deepEqual(sent.filter((m) => m.type === "meter_keys").map((m) => m.keys), [["a", "b"], []]);
});

test("a new patch under a held note is read by its own taps", () => {
  const { p, sent, run } = rig();
  p.handle({ type: "meter", on: true });
  run(10);
  p.handle({ type: "patch", tree: "xyz" });
  run(20);
  const seen = read(sent);
  assert.deepEqual(seen[0], ["ab", 2]);
  assert.ok(seen.length > 2);
  for (const r of seen.slice(1)) assert.deepEqual(r, ["xyz", 3]);
});

test("a new patch with the meter off names nothing", () => {
  const { p, sent, run } = rig();
  p.handle({ type: "patch", tree: "xyz" });
  run(20);
  assert.ok(sent.some((m) => m.type === "patched"));
  assert.equal(sent.some((m) => m.type.startsWith("meter")), false);
});
