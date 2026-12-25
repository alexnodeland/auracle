// main.js only gets smaller (ADR-030 rule 6, Plan-012). Its lines of code
// (no comment and no blank line is one, so none is cut to pass) and the
// variables it declares with `let` at its top level are held at the numbers
// here. The parser is the specs' lint's (`npm ci` in tests/web once).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { size } from "../../../tests/web/source.mjs";

const HELD = { lines: 17182, lets: 299 };
// How far main.js may be under a number before the number comes down too. A
// fix that takes out a few lines leaves it alone; code that moves out lowers
// it, or main.js could grow back to where it was with nothing said.
const UNDER = { lines: 30, lets: 2 };
const WHAT = { lines: "lines of code", lets: "variables declared with `let` at its top level" };

/** What is wrong with main.js at this size, and what to do about it. */
function wrong(now, held = HELD) {
  return Object.keys(held).flatMap((k) => {
    if (now[k] > held[k]) {
      return [`main.js has ${now[k]} ${WHAT[k]}, ${now[k] - held[k]} more than the ${held[k]} it is held at. New code goes in a module of its own `
        + `(docs/decisions/030-a-module-owns-its-state.md). A fix to code that hasn't moved out yet may raise HELD.${k} to ${now[k]} here, and its PR says so.`];
    }
    if (now[k] < held[k] - UNDER[k]) {
      return [`main.js has ${now[k]} ${WHAT[k]}, ${held[k] - now[k]} fewer than the ${held[k]} it is held at. Lower HELD.${k} to ${now[k]} here, so that it can't grow back.`];
    }
    return [];
  });
}

test("main.js is no larger than it was, and the numbers it is held at follow it down", () => {
  const now = size(readFileSync(new URL("../main.js", import.meta.url), "utf8"), "main.js");
  assert.deepEqual(wrong(now), []);
});

test("one line or one variable more fails, and so does a number left well above what is there; each says what to write", () => {
  const held = { lines: 100, lets: 10 };
  assert.deepEqual(wrong({ lines: 100, lets: 10 }, held), []);
  assert.deepEqual(wrong({ lines: 70, lets: 8 }, held), []);
  assert.match(wrong({ lines: 101, lets: 10 }, held).join(), /101 lines of code, 1 more than the 100 .* raise HELD\.lines to 101/);
  assert.match(wrong({ lines: 100, lets: 11 }, held).join(), /11 variables .* raise HELD\.lets to 11/);
  assert.match(wrong({ lines: 69, lets: 10 }, held).join(), /69 lines of code, 31 fewer .* Lower HELD\.lines to 69/);
  assert.match(wrong({ lines: 100, lets: 7 }, held).join(), /Lower HELD\.lets to 7/);
  assert.equal(wrong({ lines: 101, lets: 7 }, held).length, 2);
});
