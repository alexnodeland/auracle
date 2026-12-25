// num.js: small arithmetic, and what each does at its edges.
import test from "node:test";
import assert from "node:assert/strict";
import { clamp, sq } from "../num.js";

test("clamp holds a value between two", () => {
  assert.deepEqual([-1, 0, 0.5, 1, 2].map((v) => clamp(v, 0, 1)), [0, 0, 0.5, 1, 1]);
  assert.equal(clamp(Infinity, 0, 1), 1);
  assert.ok(Number.isNaN(clamp(NaN, 0, 1)), "no number stays none: a caller checks before it asks");
});

test("where the bounds are crossed, a value under the lower gives the lower and any other the upper", () => {
  assert.deepEqual([0, 5, 15, 20].map((v) => clamp(v, 10, 2)), [10, 10, 2, 2]);
});

test("sq is the logistic: a half at none, the same distance from it either way, and never past 0 or 1", () => {
  assert.equal(sq(0), 0.5);
  assert.ok(Math.abs(sq(Math.log(3)) - 0.75) < 1e-12);
  for (const u of [0.1, 1, 4, 30]) assert.ok(Math.abs(sq(u) + sq(-u) - 1) < 1e-12);
  assert.deepEqual([sq(-Infinity), sq(Infinity), sq(-1000), sq(1000)], [0, 1, 0, 1]);
});
