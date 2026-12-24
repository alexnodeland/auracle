// Unit tests for what LOCK KNOBS and LOCK WIRING lock (patch.js, #668): every
// module and every knob, but an empty modulation slot and its depth; and every
// module. That the engine then keeps all of it is tests/worker/locks.test.mjs.
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import { lockKnobsAddrs, lockWiringAddrs, nowhereToAdd } from "../patch.js";

const module = (key, structural_addrs, ...knobs) => ({ key, structural_addrs, knobs: knobs.map((k) => ({ addr: `${key}#${k}` })) });
// A filter with nothing in its slot, over a VCO with an LFO in its own, as the
// engine describes them: an empty slot is its module's, a filled one the
// modulator's.
const RACK = [
  module("amp", [], "attack", "release"),
  module("node", ["node#leaf", "node#op", "node/m#mod"], "cut", "mdepth"),
  module("node/0", ["node/0#leaf", "node/0#src"], "wave", "mdepth"),
  module("node/0/m", ["node/0/m#mod"], "rate"),
];
const every = RACK.flatMap((m) => [...m.structural_addrs, ...m.knobs.map((k) => k.addr)]);
/** The addresses left free by pressing `buttons` in turn, from `locked`. */
const left = (buttons, locked = []) => {
  const on = new Set(locked);
  for (const press of buttons) for (const a of press(RACK, (x) => on.has(x))) on.add(a);
  assert.ok([...on].every((a) => every.includes(a)));
  return every.filter((a) => !on.has(a));
};
const KNOBS = lockKnobsAddrs, WIRING = lockWiringAddrs;

test("LOCK KNOBS leaves an empty slot and its depth, and nothing else", () => {
  assert.deepEqual(left([KNOBS]), ["node/m#mod", "node#mdepth"]);
});

test("a slot that is locked already can't be filled, so its depth is locked too", () => {
  assert.deepEqual(left([KNOBS], ["node/m#mod"]), []);
  // With its depth locked by hand and not the slot, the slot is still open.
  assert.deepEqual(left([KNOBS], ["node#mdepth"]), ["node/m#mod"]);
});

test("LOCK WIRING leaves every knob, and with LOCK KNOBS nothing, in either order", () => {
  assert.deepEqual(left([WIRING]), RACK.flatMap((m) => m.knobs.map((k) => k.addr)));
  assert.deepEqual(left([KNOBS, WIRING]), []);
  assert.deepEqual(left([WIRING, KNOBS]), []);
  // One knob short of LOCK KNOBS is locks by hand: the wiring alone is added.
  const but = every.filter((a) => a !== "amp#attack" && !a.startsWith("node/m") && a !== "node#mdepth");
  assert.deepEqual(left([WIRING], but), ["amp#attack", "node#mdepth"]);
});

test("there is nowhere to add once everything is locked on a sound with no empty slot", () => {
  const FULL = [RACK[0], RACK[2], module("node/0/m", ["node/0/m#mod"], "rate")];
  const all = new Set(FULL.flatMap((m) => [...m.structural_addrs, ...m.knobs.map((k) => k.addr)]));
  assert.equal(nowhereToAdd(FULL, (a) => all.has(a)), true);
  // One address free, a knob's or a module's, and there is something to move.
  for (const free of all) assert.equal(nowhereToAdd(FULL, (a) => all.has(a) && a !== free), false, free);
  // An empty slot is a place to add, though it is locked now.
  assert.equal(nowhereToAdd(RACK, () => true), false);
  assert.equal(nowhereToAdd([], () => true), false);
});
