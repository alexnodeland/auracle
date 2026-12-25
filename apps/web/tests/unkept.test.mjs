// The edit not kept yet (apps/web/unkept.js, #693): what is saved of it, and
// whether what was saved can go back on the bench.
import test from "node:test";
import assert from "node:assert/strict";
import { crashedWith, crashesStarts, editOf, readEdit, sameEdit } from "../unkept.js";

const bench = (over = {}) => ({
  of: 7, dirty: true, tree: '{"a":2}', own: '{"a":1}', makeup: 1.5, vetOk: true, why: null,
  locks: new Set(["41#cut"]), holes: new Set([12]), ...over,
});

test("an edit is saved with its sound and that sound's own tree, its tree, its locks and its empty sockets", () => {
  assert.deepEqual(editOf(bench()), { of: 7, own: '{"a":1}', tree: '{"a":2}', makeup: 1.5, why: null, locks: ["41#cut"], holes: [12] });
  assert.equal(editOf(bench({ why: "taken offer" })).why, "taken offer");
});

test("a bench with no edit saves none: unedited, nothing open, no tree, or the tree back as its sound has it", () => {
  for (const over of [{ dirty: false }, { of: null }, { tree: null }, { tree: "null" }, { own: '{"a":2}' }]) {
    assert.equal(editOf(bench(over)), null, JSON.stringify(over));
  }
});

test("an edit that failed its vet is saved without a makeup, so the voices wait for the check", () => {
  assert.equal(editOf(bench({ vetOk: false })).makeup, null);
  assert.equal(editOf(bench({ makeup: null })).makeup, null);
  assert.equal(editOf(bench({ makeup: 0 })).makeup, null);
});

test("what was saved reads back as the same edit, through the store's copy", () => {
  const edit = editOf(bench({ why: "taken offer" }));
  assert.deepEqual(readEdit(structuredClone(edit)), edit);
});

test("a save without an edit, or with one of another shape, has none", () => {
  for (const saved of [undefined, null, 3, "x", {}, { of: 7 }, { of: "7", tree: "{}" }, { of: NaN, tree: "{}" }, { of: 7, tree: "" }, { of: 7, tree: { a: 1 } }]) {
    assert.equal(readEdit(saved), null, JSON.stringify(saved));
  }
});

test("a field of another shape costs that field, not the edit", () => {
  assert.deepEqual(
    readEdit({ of: 7, tree: "{}", makeup: "loud", why: 4, locks: [1, "41#cut"], holes: "no" }),
    { of: 7, own: null, tree: "{}", makeup: null, why: null, locks: ["41#cut"], holes: [] },
  );
  assert.equal(readEdit({ of: 7, tree: "{}", own: { a: 1 } }).own, null);
  assert.equal(readEdit({ of: 7, tree: "{}", makeup: -1 }).makeup, null);
});

test("two edits are the same only where every part is", () => {
  const edit = editOf(bench());
  assert.ok(sameEdit(edit, structuredClone(edit)));
  assert.ok(sameEdit(null, undefined));
  assert.ok(!sameEdit(edit, null));
  assert.ok(!sameEdit(null, edit));
  for (const over of [{ of: 8 }, { own: "{}" }, { own: null }, { tree: "{}" }, { makeup: 2 }, { why: "taken offer" }, { locks: [] }, { locks: ["x"] }, { holes: [13] }]) {
    assert.ok(!sameEdit(edit, { ...edit, ...over }), JSON.stringify(over));
  }
});

test("a crash is counted against the edit this start brought back, and against no other", () => {
  const back = editOf(bench());
  const once = crashedWith(structuredClone(back), back);
  assert.deepEqual(once, { ...back, crashes: 1 });
  // What the player has locked since goes along.
  assert.deepEqual(crashedWith({ ...back, locks: [] }, back), { ...back, locks: [], crashes: 1 });
  // The next start reads the count, and the bench's own edit has none.
  const again = readEdit(structuredClone(once));
  assert.equal(again.crashes, 1);
  assert.deepEqual(crashedWith(back, again), { ...back, crashes: 2 });
  assert.ok(!sameEdit(back, again), "brought back, it is saved without the count");
  assert.equal(crashedWith(null, back), null, "nothing on the bench");
  assert.equal(crashedWith(back, null), null, "nothing brought back");
  assert.equal(crashedWith({ ...back, tree: "{}" }, back), null, "turned since");
  assert.equal(crashedWith({ ...back, of: 8 }, back), null, "an edit of another sound");
});

test("an edit there in two crashes running is not brought back again, and one crash costs nobody an edit", () => {
  const edit = editOf(bench());
  assert.ok(!crashesStarts(edit));
  assert.ok(!crashesStarts(readEdit({ ...edit, crashes: 1 })));
  assert.ok(crashesStarts(readEdit({ ...edit, crashes: 2 })));
  for (const crashes of [undefined, null, "no", -1, NaN]) assert.deepEqual(readEdit({ ...edit, crashes }), edit, String(crashes));
});
