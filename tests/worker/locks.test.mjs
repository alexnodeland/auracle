// ⚡ under PATCH's locks, as the engine worker answers it (#668). After LOCK
// KNOBS (the page's own rule, patch.js `lockKnobsAddrs`) a child has every
// module and every locked knob the sound had, something added in a slot that
// was empty, and another sound. With LOCK WIRING too there is nothing left to
// change, and with every knob locked by hand ⚡ never answers with the sound it
// was pressed on, as it used to.
import test from "node:test";
import assert from "node:assert/strict";
import { lockKnobsAddrs, lockWiringAddrs } from "../../apps/web/patch.js";
import { workerFor } from "./harness.mjs";

// A test that hangs fails here, well inside the CI job's limit.
const TIMEOUT = 240_000;

test("after LOCK KNOBS ⚡ keeps every module and every locked knob, and answers with another sound", { timeout: TIMEOUT }, async (t) => {
  const w = await workerFor(t, { seed: 7 });
  const { ids } = (await w.send({ type: "warm_start", picked: [0, 1, 2], rest: [3, 4, 5, 6, 7, 8] })).at(-1);
  await w.send({ type: "fit" });
  const modulesOf = async (of) => (await w.send({ type: "describe", id: of })).at(-1).rack.modules;
  const soundOf = async (of) => {
    const r = (await w.send({ type: "render", id: of })).find((x) => x.type === "render");
    assert.ok(r && !r.failed, `no render of ${of}`);
    return Buffer.from(r.buffer.buffer, r.buffer.byteOffset, r.buffer.byteLength);
  };
  const evolve = async (locks) => {
    const m = (await w.send({ type: "refine_from", id, locks }, { timeout: TIMEOUT })).at(-1);
    assert.equal(m.type, "evolved_from");
    return m;
  };

  // One of the three picked, so the pool has room for its children, with the
  // most slots left to fill.
  const free = (modules) => modules.filter((m) => m.structural_addrs.includes(`${m.key}/m#mod`)).length;
  const picked = await Promise.all([0, 1, 2].map(async (card) => ({ id: ids[card], was: await modulesOf(ids[card]) })));
  const { id, was } = picked.sort((a, b) => free(b.was) - free(a.was))[0];
  assert.ok(free(was) > 0, "no picked sound has an empty slot");
  const sound = await soundOf(id);
  const locks = lockKnobsAddrs(was, () => false);

  // A walk can come back with nothing, so a few tries.
  const refused = [];
  let child = 0;
  while (!child && refused.length < 6) {
    const m = await evolve(locks);
    if (m.childId > 0) child = m.childId;
    else refused.push(m.reason);
  }
  assert.ok(child, `six ⚡ bred nothing: ${refused}`);
  assert.ok(!sound.equals(await soundOf(child)), "the child is the sound ⚡ was pressed on");
  const now = await modulesOf(child);
  const at = new Map(now.map((m) => [m.key, m]));
  for (const m of was) {
    assert.equal(at.get(m.key)?.kind, m.kind, `the ${m.kind} at ${m.key} went`);
    const knobs = new Map(at.get(m.key).knobs.map((k) => [k.addr, k.value]));
    for (const k of m.knobs) if (locks.includes(k.addr)) assert.equal(knobs.get(k.addr), k.value, `${k.addr} moved`);
  }
  assert.ok(now.length > was.length, "nothing was added");

  // With LOCK WIRING pressed after it.
  const nothing = await evolve(lockWiringAddrs(was, (a) => locks.includes(a)));
  assert.deepEqual([nothing.childId, nothing.reason], [0, "no_move"]);

  // Every knob by hand, one dot at a time. LOCK KNOBS did the same before
  // #668, so this is also what a session saved then asks for. Whatever is
  // left to move, a child is another sound, and there may be none.
  const dots = await evolve(was.flatMap((m) => m.knobs.map((k) => k.addr)));
  if (dots.childId > 0) assert.ok(!sound.equals(await soundOf(dots.childId)), "the child is the sound ⚡ was pressed on");
  await w.close();
});
