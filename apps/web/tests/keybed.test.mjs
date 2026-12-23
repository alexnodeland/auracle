// Unit tests for keybed.js: how much of the keybed a touch screen shows, a
// white key at least a finger wide (#518).
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import { KEY_SPANS, PART_SPAN, FINGER_PX, KEY_EDGE_PX, KEYS_LO, KEYS_HI, SHIFT_MIN, shiftMax, lowestKey, whiteKeys, spanFits, shownSpan, spanLabel } from "../keybed.js";

test("a span draws C to C: one octave is 8 white keys, four are 29", () => {
  assert.deepEqual(KEY_SPANS.map(whiteKeys), [8, 15, 22, 29]);
});

test("where an octave does not fit, the keybed draws C to B: its top C dropped, seven white keys, every pitch class", () => {
  assert.equal(PART_SPAN, 11);
  assert.equal(whiteKeys(PART_SPAN), 7);
});

test("a span fits when every white key gets a finger's width beside the lines between them, and not a pixel less", () => {
  assert.equal(FINGER_PX, 44);
  assert.equal(KEY_EDGE_PX, 1);
  // Fifteen keys of 44 and the fourteen lines between them.
  assert.equal(spanFits(24, 15 * 44 + 14), true);
  assert.equal(spanFits(24, 15 * 44 + 13), false);
  // An octave needs 359 px: at 352, eight keys and their seven lines leave
  // the last key 43.1 px.
  assert.equal(spanFits(12, 359), true);
  assert.equal(spanFits(12, 358), false);
  assert.equal(spanFits(12, 352), false);
});

test("the span chosen is shown where it fits", () => {
  assert.equal(shownSpan(12, 1300), 12);
  assert.equal(shownSpan(24, 1300), 24);
  assert.equal(shownSpan(48, 29 * 44 + 28), 48);
});

test("a span that does not fit gives way to the most octaves that do", () => {
  // A tablet held upright, 820 px (a keybed 786 px inside): two octaves of
  // 15 keys fit, three (989 px) don't.
  assert.equal(shownSpan(48, 786), 24);
  assert.equal(shownSpan(36, 786), 24);
  // 1180 px on its side (1146 inside): three octaves, not four (1304 px);
  // and at 1024 px (990 inside), three, 44.0 px a key.
  assert.equal(shownSpan(48, 1146), 36);
  assert.equal(shownSpan(48, 990), 36);
  // 1366 px (1332 inside): four.
  assert.equal(shownSpan(48, 1332), 48);
  // A phone, 390 px: one octave.
  assert.equal(shownSpan(48, 390), 12);
  assert.equal(shownSpan(48, 359), 12);
});

test("where an octave does not fit, C to B, a finger wide a key where its seven fit", () => {
  // A phone 358 px or narrower held upright, edge to edge: C–B, 7 keys,
  // which need 7 * 44 + 6 = 314 px.
  assert.equal(shownSpan(48, 358), 11);
  assert.equal(shownSpan(12, 340), 11);
  assert.equal(shownSpan(24, 320), 11);
  assert.equal(spanFits(11, 314), true);
  assert.equal(spanFits(11, 313), false);
  assert.equal(spanFits(11, 320), true);
});

test("never less than C to B, where its seven keys are narrower than a finger, so no pitch class is left without a key", () => {
  // The keybed beside a phone's controls on its side: 304 px at 667, 205
  // at 568. Each is C–B, drawn as wide as the keybed lets it.
  assert.equal(shownSpan(48, 304), 11);
  assert.equal(shownSpan(48, 205), 11);
  assert.equal(shownSpan(12, 88), 11);
  assert.equal(shownSpan(12, 1), 11);
});

/** Every note a span's keybed shows at one shift or another. */
const reached = (span) => {
  const notes = new Set();
  for (let shift = SHIFT_MIN; shift <= shiftMax(span); shift++) {
    for (let n = 0; n <= span; n++) notes.add(lowestKey(span, shift) + n);
  }
  return notes;
};

test("whatever the keybed shows, Z and X bring every note from C0 to C8 under a finger", () => {
  assert.deepEqual([KEYS_LO, KEYS_HI], [12, 108]);
  for (const span of [PART_SPAN, ...KEY_SPANS]) {
    const notes = reached(span);
    const missing = [];
    for (let n = KEYS_LO; n <= KEYS_HI; n++) if (!notes.has(n)) missing.push(n);
    assert.deepEqual(missing, [], `notes with no key at any shift, ${spanLabel(span)}`);
  }
});

test("an octave or more stays within C0 to C8, and X stops at C7; C to B starts on its C at every shift, up to C8", () => {
  for (const span of KEY_SPANS) {
    assert.equal(shiftMax(span), 3);
    assert.equal(Math.min(...reached(span)), KEYS_LO);
    assert.equal(Math.max(...reached(span)), KEYS_HI);
  }
  assert.equal(shiftMax(PART_SPAN), 4);
  for (let shift = SHIFT_MIN; shift <= 4; shift++) assert.equal(lowestKey(PART_SPAN, shift), 60 + 12 * shift);
});

test("a wide keybed starts an octave under the note A plays, a narrow one on it", () => {
  assert.deepEqual([48, 36, 24, 12, PART_SPAN].map((span) => lowestKey(span, 0)), [48, 48, 60, 60, 60]);
});

test("a keybed with no size (its drawer put away) says nothing", () => {
  assert.equal(shownSpan(24, 0), null);
  assert.equal(shownSpan(24, -1), null);
  assert.equal(shownSpan(24, NaN), null);
});

test("a span SPAN does not offer is read as the widest", () => {
  assert.equal(shownSpan(30, 2000), 48);
  assert.equal(shownSpan(undefined, 786), 24);
});

test("SPAN reads whole octaves as its options do, and C to B by its notes", () => {
  assert.deepEqual(KEY_SPANS.map(spanLabel), ["1 oct", "2 oct", "3 oct", "4 oct"]);
  assert.equal(spanLabel(PART_SPAN), "C–B");
});
