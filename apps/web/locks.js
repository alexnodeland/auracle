// What each lock on PATCH's rack promises (#668). A lock says one of two
// things, and the engine is told which (`WalkJob.locked`, `WalkJob.kept`):
// - "locked": this stays, at its value. Its module can't go, nor be swapped
//   for one without it. A hand's lock: a knob's dot, L, a module's ▢, LOCK
//   WIRING;
// - "kept": this keeps its value while it is there. Its module may be swapped
//   or go, and comes back with its knobs as they were. LOCK KNOBS's.
// Both look the same on the rack and count the same: the difference is only
// in what a walk may do around them. LOCK KNOBS used to say "locked" of every
// knob, so no module could change, and ⚡ bred the same sound again.
//
// A set of locks is a Map from what it names (main.js's lock ids: a node's
// identity, so a lock follows its module) to its promise. One entry, one
// promise: the two lists the engine gets never share a place, where the
// stronger would hold the module after all. Pure: main.js holds the maps;
// tests/locks.test.mjs holds the rules.

/** A hand's lock on `id`, or its release. It is the stronger promise, so it
 *  takes the place of one LOCK KNOBS made. */
export function lockByHand(locks, id, on) {
  if (on) locks.set(id, "locked");
  else locks.delete(id);
}

/** LOCK KNOBS: every one of `ids` keeps its value. One a hand has locked
 *  already keeps that, the stronger promise: pressing LOCK KNOBS never lets a
 *  module go that the player had pinned. */
export function lockKnobs(locks, ids) {
  for (const id of ids) if (!locks.has(id)) locks.set(id, "kept");
}

/** The two lists ⚡ sends the engine, as addresses on the rack in front of
 *  the player (`addrOf`, null for a module that has gone). */
export function lockLists(locks, addrOf) {
  const out = { locks: [], kept: [] };
  for (const [id, promise] of locks) {
    const addr = addrOf(id);
    if (addr) out[promise === "kept" ? "kept" : "locks"].push(addr);
  }
  return out;
}

/** Do two sets lock the same places with the same promises? */
export function sameLocks(a, b) {
  return a.size === b.size && [...a].every(([id, promise]) => b.get(id) === promise);
}

/** A set as the session saves it: every id, then those that are kept. The
 *  first list is the whole of what was saved before a lock had two promises,
 *  so an app from then still finds every lock in it. */
export function saveLocks(locks) {
  return [[...locks.keys()], [...locks].filter(([, p]) => p === "kept").map(([id]) => id)];
}

/** `saveLocks`' inverse. A save from before there were two promises has no
 *  second list, and its locks keep the promise they were made with. */
export function readLocks(ids, kept) {
  const keeps = new Set(Array.isArray(kept) ? kept : []);
  const out = new Map();
  for (const id of Array.isArray(ids) ? ids : []) {
    if (typeof id === "string") out.set(id, keeps.has(id) ? "kept" : "locked");
  }
  return out;
}
