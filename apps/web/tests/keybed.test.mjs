// Unit tests for keybed.js: how much of the keybed a touch screen shows, a
// white key at least a finger wide (#518).
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import { KEY_SPANS, FINGER_PX, whiteKeys, spanFits, shownSpan } from "../keybed.js";

test("a span draws C to C: one octave is 8 white keys, four are 29", () => {
  assert.deepEqual(KEY_SPANS.map(whiteKeys), [8, 15, 22, 29]);
});

test("a span fits when every white key gets a finger's width, and not a pixel less", () => {
  assert.equal(FINGER_PX, 44);
  assert.equal(spanFits(24, 15 * 44), true);
  assert.equal(spanFits(24, 15 * 44 - 1), false);
});

test("the span chosen is shown where it fits", () => {
  assert.equal(shownSpan(12, 1300), 12);
  assert.equal(shownSpan(24, 1300), 24);
  assert.equal(shownSpan(48, 29 * 44), 48);
});

test("a span that does not fit gives way to the most octaves that do", () => {
  // A tablet held upright, 820 px: two octaves of 15 keys fit, three don't.
  assert.equal(shownSpan(48, 804), 24);
  assert.equal(shownSpan(36, 804), 24);
  // 1024 px: three octaves (22 keys, 968 px), not four (29, 1276 px).
  assert.equal(shownSpan(48, 1000), 36);
  // A phone, 390 px: one octave.
  assert.equal(shownSpan(48, 388), 12);
});

test("never less than one octave, even where one is narrower than a finger", () => {
  assert.equal(shownSpan(24, 300), 12);
  assert.equal(shownSpan(12, 300), 12);
});

test("a keybed with no size (its drawer put away) says nothing", () => {
  assert.equal(shownSpan(24, 0), null);
  assert.equal(shownSpan(24, -1), null);
  assert.equal(shownSpan(24, NaN), null);
});

test("a span SPAN does not offer is read as the widest", () => {
  assert.equal(shownSpan(30, 2000), 48);
  assert.equal(shownSpan(undefined, 804), 24);
});
