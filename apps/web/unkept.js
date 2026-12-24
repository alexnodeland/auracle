// The edit on PATCH's bench that has not been kept (#693): what of it goes
// into the saved record, and whether what a record holds can go back. Pure:
// main.js holds the bench, the record and the write, and hands them in, so
// tests/unkept.test.mjs holds the rules.

/** The bench's edit as the record keeps it, or null where there is none:
 *  nothing open, nothing changed, or the tree back as its sound has it
 *  (`own`), as undo leaves it. `tree` is the engine's own text, never made
 *  here. Its makeup goes along only where the edit passed its vet, so a
 *  runaway is never handed to the voices ahead of the check. */
export function editOf({ of, dirty, tree, own, makeup, vetOk, why, locks = [], holes = [] }) {
  if (!dirty || of == null || !tree || tree === "null" || tree === own) return null;
  return { of, tree, makeup: vetOk && makeup > 0 ? makeup : null, why: why || null, locks: [...locks], holes: [...holes] };
}

/** What a record holds as `ui.edit`, as an edit, or null: a save from before
 *  it was kept has none, and one of another shape is passed over. Whether the
 *  tree can be read is the engine's to say. */
export function readEdit(saved) {
  if (!saved || !Number.isInteger(saved.of) || typeof saved.tree !== "string" || !saved.tree) return null;
  const list = (v, type) => (Array.isArray(v) ? v.filter((x) => typeof x === type) : []);
  return {
    of: saved.of,
    tree: saved.tree,
    makeup: Number.isFinite(saved.makeup) && saved.makeup > 0 ? saved.makeup : null,
    why: typeof saved.why === "string" && saved.why ? saved.why : null,
    locks: list(saved.locks, "string"),
    holes: list(saved.holes, "number"),
  };
}

/** The same edit, as the record would hold it? None and none are the same. */
export function sameEdit(a, b) {
  if (!a || !b) return !a && !b;
  const same = (x = [], y = []) => x.length === y.length && x.every((v, i) => v === y[i]);
  return a.of === b.of && a.tree === b.tree && a.makeup === b.makeup && a.why === b.why && same(a.locks, b.locks) && same(a.holes, b.holes);
}

/** `record` with its edit replaced and nothing else touched, or null where
 *  there is no record or it holds that edit already. The rest stays as it was
 *  saved, together: page state newer than its session could name a sound that
 *  session has not got. */
export function withEdit(record, edit) {
  if (!record || sameEdit(record.ui && record.ui.edit, edit)) return null;
  return { ...record, ui: { ...record.ui, edit } };
}
