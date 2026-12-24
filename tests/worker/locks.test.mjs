// ⚡ under PATCH's locks, as the engine worker answers it (#668): a request
// carries two lists of addresses, one for each promise a lock makes
// (apps/web/locks.js), and the child that comes back keeps both and is
// another sound. With every knob locked on PATCH, ⚡ used to answer with the
// sound it was pressed on.
import test from "node:test";
import assert from "node:assert/strict";
import { workerFor } from "./harness.mjs";

// A test that hangs fails here, well inside the CI job's limit.
const TIMEOUT = 240_000;

test("⚡ with every knob kept answers with another sound, and one with every knob locked never with its own", { timeout: TIMEOUT }, async (t) => {
  const w = await workerFor(t, { seed: 7 });
  await w.send({ type: "warm_start", picked: [0, 1, 2], rest: [3, 4, 5, 6, 7, 8] });
  await w.send({ type: "fit" });
  const { rows } = (await w.send({ type: "presets" })).at(-1);
  const glass = rows.findIndex((p) => p.name === "Glass Pad");
  assert.ok(glass >= 0, "the bank has no Glass Pad");
  const { id } = (await w.send({ type: "load_preset", index: glass, pin: true })).at(-1);

  const knobsOf = async (of) => {
    const { rack } = (await w.send({ type: "describe", id: of })).at(-1);
    return new Map(rack.modules.flatMap((m) => m.knobs).map((k) => [k.addr, k.value]));
  };
  const soundOf = async (of) => {
    const r = (await w.send({ type: "render", id: of })).find((x) => x.type === "render");
    assert.ok(r && !r.failed, `no render of ${of}`);
    return Buffer.from(r.buffer.buffer, r.buffer.byteOffset, r.buffer.byteLength);
  };
  const evolve = async (msg) => (await w.send({ type: "refine_from", id, ...msg }, { timeout: TIMEOUT })).at(-1);
  // The pool may refuse a child it has no room for, so a few tries.
  const breed = async (msg) => {
    const refused = [];
    for (let k = 0; k < 4; k++) {
      const m = await evolve(msg);
      assert.equal(m.type, "evolved_from");
      if (m.childId > 0) return m.childId;
      refused.push(m.reason);
    }
    assert.fail(`four ⚡ bred nothing: ${refused}`);
  };

  const was = await knobsOf(id);
  const sound = await soundOf(id);
  const every = [...was.keys()];

  // LOCK KNOBS, with one knob locked by hand.
  const [stays] = every.filter((a) => a.endsWith("#cut"));
  const child = await breed({ locks: [stays], kept: every.filter((a) => a !== stays) });
  assert.ok(!sound.equals(await soundOf(child)), "the child is the sound ⚡ was pressed on");
  const now = await knobsOf(child);
  assert.equal(now.get(stays), was.get(stays), "the knob locked by hand moved or went");
  for (const [addr, value] of now) {
    // An empty slot's depth is the one thing LOCK KNOBS leaves free, for the
    // modulator that may be plugged into it.
    if (was.has(addr) && !addr.endsWith("#mdepth")) assert.equal(value, was.get(addr), `${addr} moved`);
  }

  // Every knob in the one list there was before there were two. Whatever is
  // left to move, an answer is another sound or none.
  const old = await evolve({ locks: every });
  assert.equal(old.type, "evolved_from");
  if (old.childId > 0) assert.ok(!sound.equals(await soundOf(old.childId)), "the child is the sound ⚡ was pressed on");
  else assert.equal(old.reason, "no_move");
  await w.close();
});
