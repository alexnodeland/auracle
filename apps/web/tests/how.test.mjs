// how.js: what Under the hood says where it has no rows. What it draws, and that
// it stays live, is tests/web/perform_menu.spec.js's.
import test from "node:test";
import assert from "node:assert/strict";
import { hoodNone } from "../how.js";

test("under the hood with no rows says what is true, or nothing at all", () => {
  const cur = { knobs: new Map() }, listening = "listening to this sound…";
  assert.equal(hoodNone({ rows: 3, cur, wire: [] }), "");
  assert.equal(hoodNone({ rows: 0, cur: null }), null);
  assert.equal(hoodNone({ rows: 0, cur, wire: [{ search: true }, { search: true }] }), "None of the controls turns a knob on this sound.");
  // A control still pending, or no wiring yet, is not "none".
  assert.equal(hoodNone({ rows: 0, cur, wire: [{ pending: true }, { search: true }] }), listening);
  assert.equal(hoodNone({ rows: 0, cur, wire: null, measuring: true }), listening);
  assert.equal(hoodNone({ rows: 0, cur, wire: null, wireError: "couldn’t measure this patch" }), "couldn’t measure this patch");
  assert.equal(hoodNone({ rows: 0, cur, wire: null }), null);
});
