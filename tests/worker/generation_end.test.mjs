// What the worker says of a generation that ended while the page was away
// (#786). A generation that was running when the session was saved comes back
// with its pool over size; the next EVOLVE POOL brings it back to size and
// says so first (`pool_trimmed`), with the engine's own lineage. main.js counts
// that generation's children from it for "While you were away: 3 new sounds,
// 3 replaced.": the events of the status's own generation, of kind "refine",
// whose child is in the pool. This proves the reply carries them, and that
// they are numbered as the status numbers the generation.
//
// worker.js runs here as it is, over the built engine, with no page and no
// crew (harness.mjs); a stop is a generation's end, as running out is.
import test from "node:test";
import assert from "node:assert/strict";
import { workerFor } from "./harness.mjs";

const SEED = 20261031;
const TIMEOUT = 150_000;

test("a generation saved mid-walk comes back over size, and its end says which children are its own", { timeout: TIMEOUT }, async (t) => {
  const first = await workerFor(t, { seed: SEED, poolSize: 8, playableAt: 4 });
  await first.send({ type: "warm_start", picked: [0, 1, 2], rest: [3, 4, 5, 6, 7, 8] });
  await first.send({ type: "fit" });
  const breed = first.post({ type: "refine" });
  const child = await first.until((r) => r.type === "refine_child" && r.child > 0, { after: breed, timeout: TIMEOUT - 30_000 });
  assert.ok(child.retiring.length > 0, "the precondition: the pool is over size");
  const [{ json }] = await first.send({ type: "save" });
  const kept = child.child;
  await first.close();

  const w = await workerFor(t, { seed: SEED, poolSize: 8, playableAt: 4, saved: json });
  const ask = { type: "refine" };
  const from = w.post(ask);
  const trimmed = await w.until((r) => r.type === "pool_trimmed", { after: from, timeout: TIMEOUT - 30_000 });
  w.post({ type: "refine_stop" });
  await w.answers(ask);
  assert.ok(trimmed.retired.length > 0, "the end replaced nothing");
  const events = trimmed.views.lineage.filter((e) => e.generation === trimmed.status.generation && e.kind === "refine");
  assert.ok(events.some((e) => e.child_id === kept), "the child that landed is not in that generation's lineage under its number");
  const pool = new Set(trimmed.views.ranked.map((r) => r.id));
  const joined = events.filter((e) => pool.has(e.child_id)).length;
  assert.ok(joined >= 1, "no child of that generation is in the pool the count reads");
  for (const id of trimmed.retired) assert.ok(!pool.has(id), "a retired sound is still in the pool");
  await w.close();
});
