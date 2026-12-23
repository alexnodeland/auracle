// Unit tests for how PATCH draws a cable (patch.js): an audio cable's light and
// bars from its level, and how often a modulation cable pulses.
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import { cableLight, cableBars, pulsePeriod, CABLE_LOW_DB, CABLE_FULL_DB, PULSE_MAX_HZ } from "../patch.js";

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

test("the bars part the levels patches carry: a bar per third of the range", () => {
  // The guide says where they part: −11 and +2 dB.
  assert.deepEqual([-15, -11.1, -10.9, 1.9, 2.1, 14].map(cableBars), [1, 1, 2, 2, 3, 3]);
});

test("a cable with any signal lights a bar, and one with none lights none", () => {
  assert.equal(cableBars(-34), 1, "the quietest cable measured in a preset");
  assert.equal(cableBars(-90), 1);
  assert.equal(cableBars(-120), 0, "the probe's floor: nothing there");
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
