// The edit on PATCH's bench that has not been kept (#693): what of it is saved
// (`state-edit`, beside the session's record), and whether what is there can
// go back. Pure: main.js holds the bench and the write, and hands them in, so
// tests/unkept.test.mjs holds the rules.

/** The bench's edit as it is saved, or null where there is none:
 *  nothing open, nothing changed, or the tree back as its sound has it
 *  (`own`), as undo leaves it. `tree` is the engine's own text, never made
 *  here. Its makeup goes along only where the edit passed its vet, so a
 *  runaway is never handed to the voices ahead of the check. `own` goes along
 *  to say which sound it is an edit of: two tabs can give one id to two. */
export function editOf({ of, dirty, tree, own, makeup, vetOk, why, locks = [], holes = [] }) {
  if (!dirty || of == null || !tree || tree === "null" || tree === own) return null;
  return { of, own: own || null, tree, makeup: vetOk && makeup > 0 ? makeup : null, why: why || null, locks: [...locks], holes: [...holes] };
}

/** What was saved, as an edit, or null: there may be none, and one of another
 *  shape is passed over. Whether the tree can be read is the engine's to
 *  say. */
export function readEdit(saved) {
  if (!saved || !Number.isInteger(saved.of) || typeof saved.tree !== "string" || !saved.tree) return null;
  const list = (v, type) => (Array.isArray(v) ? v.filter((x) => typeof x === type) : []);
  return {
    of: saved.of,
    own: typeof saved.own === "string" && saved.own ? saved.own : null, // none from before it was saved
    tree: saved.tree,
    makeup: Number.isFinite(saved.makeup) && saved.makeup > 0 ? saved.makeup : null,
    why: typeof saved.why === "string" && saved.why ? saved.why : null,
    locks: list(saved.locks, "string"),
    holes: list(saved.holes, "number"),
    ...(saved.crashes > 0 && { crashes: Math.floor(saved.crashes) }),
  };
}

/** The bench's edit as a crash of the engine leaves it saved: one more
 *  crash against it, where it is still the one this start brought back
 *  (`back`), as it was brought. Null for any other. The count is not on the
 *  edit while it is on the bench (`editOf`), so a visit that does not crash
 *  ends it. */
export function crashedWith(edit, back) {
  if (!edit || !back || edit.of !== back.of || edit.tree !== back.tree) return null;
  return { ...edit, crashes: (back.crashes || 0) + 1 };
}

/** There in two crashes running, an edit is not brought back a third time: it
 *  would stop every start. One crash costs nobody an edit, which may have had
 *  nothing to do with it. */
export const crashesStarts = (edit) => (edit.crashes || 0) >= 2;

/** The same edit, as it would be saved? None and none are the same. */
export function sameEdit(a, b) {
  if (!a || !b) return !a && !b;
  const same = (x = [], y = []) => x.length === y.length && x.every((v, i) => v === y[i]);
  return a.of === b.of && a.own === b.own && a.tree === b.tree && a.makeup === b.makeup && a.why === b.why && same(a.locks, b.locks) && same(a.holes, b.holes) && (a.crashes || 0) === (b.crashes || 0);
}
