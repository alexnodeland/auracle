// Unit tests for locks.js: which promise each lock makes, the two lists ⚡
// sends the engine, and what a saved session gives back.
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import { lockByHand, lockKnobs, lockLists, sameLocks, saveLocks, readLocks } from "../locks.js";

/** The rack as it stands: node 7 has gone. */
const ADDR = { "41#cut": "node/0#cut", "41#op": "node/0#op", "3#wave": "node/0/0#wave" };
const addrOf = (id) => ADDR[id] ?? (/^\d/.test(id) ? null : id);
const KNOBS = ["41#cut", "3#wave", "amp#attack"];

test("LOCK KNOBS keeps values, and a hand's lock says stay", () => {
  const locks = new Map();
  lockKnobs(locks, KNOBS);
  assert.deepEqual(lockLists(locks, addrOf), { locks: [], kept: ["node/0#cut", "node/0/0#wave", "amp#attack"] });
  const byHand = new Map();
  for (const id of KNOBS) lockByHand(byHand, id, true);
  assert.deepEqual(lockLists(byHand, addrOf), { locks: ["node/0#cut", "node/0/0#wave", "amp#attack"], kept: [] });
});

test("a hand's lock is the stronger, whichever came first, and no place is on both lists", () => {
  for (const handFirst of [true, false]) {
    const locks = new Map();
    if (handFirst) lockByHand(locks, "41#cut", true);
    lockKnobs(locks, KNOBS);
    if (!handFirst) lockByHand(locks, "41#cut", true);
    assert.deepEqual(lockLists(locks, addrOf), { locks: ["node/0#cut"], kept: ["node/0/0#wave", "amp#attack"] }, `hand first: ${handFirst}`);
  }
});

test("a dot pressed on a knob LOCK KNOBS holds frees it", () => {
  const locks = new Map();
  lockKnobs(locks, KNOBS);
  lockByHand(locks, "amp#attack", false);
  assert.deepEqual(lockLists(locks, addrOf), { locks: [], kept: ["node/0#cut", "node/0/0#wave"] });
});

test("a lock whose module has gone is sent to nobody", () => {
  const locks = readLocks(["7#cut", "7#res", "41#op"], ["7#res"]);
  assert.equal(locks.size, 3);
  assert.deepEqual(lockLists(locks, addrOf), { locks: ["node/0#op"], kept: [] });
});

test("a saved set comes back with its promises, through JSON", () => {
  const locks = new Map();
  lockKnobs(locks, KNOBS);
  lockByHand(locks, "41#op", true);
  const back = readLocks(...JSON.parse(JSON.stringify(saveLocks(locks))));
  assert.deepEqual([...back], [["41#cut", "kept"], ["3#wave", "kept"], ["amp#attack", "kept"], ["41#op", "locked"]]);
  assert.ok(sameLocks(back, locks));
});

test("an older app finds every lock in a save's first list, and an older save's locks still say stay", () => {
  const locks = new Map([["41#cut", "kept"], ["41#op", "locked"]]);
  assert.deepEqual(saveLocks(locks)[0], ["41#cut", "41#op"]);
  assert.deepEqual([...readLocks(["41#cut", "41#op"])], [["41#cut", "locked"], ["41#op", "locked"]]);
  // A damaged save: what is not an id is dropped, and a kept id that is not
  // locked is not a lock.
  assert.deepEqual([...readLocks(["41#cut", 5, null], ["41#cut", "9#x"])], [["41#cut", "kept"]]);
  assert.deepEqual([...readLocks(null, "x")], []);
});

test("two sets are the same only with the same promises", () => {
  const a = new Map([["41#cut", "kept"]]);
  assert.ok(sameLocks(a, new Map([["41#cut", "kept"]])));
  assert.ok(!sameLocks(a, new Map([["41#cut", "locked"]])));
  assert.ok(!sameLocks(a, new Map([["41#op", "kept"]])));
  assert.ok(!sameLocks(a, new Map()));
  assert.ok(!sameLocks(new Map(), a));
});
