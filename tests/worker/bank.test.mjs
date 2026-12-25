// What the worker answers when a patch file is opened: main's
// `loadPatchData` sends `import_patch`, and `patch_imported` says the id the
// patch landed as, or 0 with the bank's sound it already is (`duplicate`),
// which main opens and names (*… is already in the pool. Opening it.*). A 0
// with no `duplicate` is the refusal (*That patch didn't pass the safety
// vet…*).
//
// worker.js runs here as it is, over the built engine, with no page
// (harness.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { workerFor } from "./harness.mjs";
import { placeTitle } from "../../apps/web/words.js";

const SEED = 1;
// A test that hangs fails here, well inside the CI job's limit.
const TIMEOUT = 150_000;

// A patch file an older build could write: a quantizer over nothing on the
// filter, a module that does nothing, which the import folds away (#208).
const file = JSON.stringify({
  amp: { attack: 0, decay: 0.45, sustain: 0.7, release: 0.3 },
  root: {
    Filter: {
      kind: "Ladder", cutoff: 0.56, resonance: 0.35, mod_depth: 0,
      input: { Vco: { wave: "Square", octave: -1, detune: 0.5, mod_depth: 0, modulation: "None" } },
      modulation: { Op: { kind: "quantize", p0: 0.5, p1: 0, input: "None" } },
    },
  },
});

test("a patch file opened twice lands once, and the second time is the sound it landed as, though the import folded it", { timeout: TIMEOUT }, async (t) => {
  const w = await workerFor(t, { seed: SEED });
  const [first] = await w.send({ type: "import_patch", json: file, name: "Shared" });
  assert.equal(first.type, "patch_imported");
  assert.ok(first.id > 0, "the first open landed");
  const [landed] = await w.send({ type: "tree_json", id: first.id });
  assert.equal(JSON.parse(landed.json).root.Filter.modulation, "None", "fixture: the import folded the quantizer");

  const [again] = await w.send({ type: "import_patch", json: file, name: "Shared" });
  assert.equal(again.id, 0, "the second open landed a second copy");
  assert.equal(again.duplicate, first.id, "the second open was called a refusal, not the sound it is");
  await w.close();
});

// Each knob of a rack as the names that ride with a tree have it:
// `[addr, module, label]`, the module's title numbered where the rack has
// two of it, left to right as the rack lays them out (words.js
// `placeTitle`: "lfo 1", "lfo 2"), as PERFORM's captions, tooltips, toasts
// and hood name it (#526; until then the title alone, numbered by the hood
// only).
const namesOf = (rack) => rack.modules.flatMap((m) => m.knobs.map((k) => [k.addr, placeTitle(m, rack.modules), k.label]));

// A tree on its way to the voices ahead of its bench rack carries its knobs'
// names as that rack will have them (#532): an open's `bench_opening` (the
// member's described rack) and an edit's `tree_json` (the rack its `bench`
// reply brings).
test("an open's tree and an edit's carry their knobs' names, as the bench's rack then has them", { timeout: TIMEOUT }, async (t) => {
  const w = await workerFor(t, { seed: SEED });
  const [views] = await w.send({ type: "taste_views" });
  const id = (views.views || views).ranked[0].id;
  const names = namesOf;
  const opened = await w.send({ type: "edit_begin", id });
  const early = opened.find((r) => r.type === "bench_opening");
  const bench = opened.find((r) => r.type === "bench");
  assert.ok(early && bench, "the open spoke early, then landed");
  assert.deepEqual(early.names, names(bench.rack), "the open's names are its rack's");
  // The same tree set again (a Take sends one): its tree for the voices, then its rack.
  const set = await w.send({ type: "edit_set_tree", json: early.json, makeup: early.makeup });
  const live = set.find((r) => r.type === "tree_json");
  const after = set.find((r) => r.type === "bench");
  assert.ok(live && after, "the edit spoke early, then landed");
  assert.deepEqual(live.names, names(after.rack), "the edit's names are its rack's");
  await w.close();
});

// A saved edit goes back on the sound it is an edit of, whatever sound its id
// is now (#713). The page sends that sound's tree with the open, and the answer
// is by what is in the two trees: another tab numbers the same sound's nodes
// its own way, and a build from before a module had a field wrote none.
test("an open asked whether it is the sound a tree was answers by what is in it, not by its text", { timeout: TIMEOUT }, async (t) => {
  const w = await workerFor(t, { seed: SEED });
  const [list] = await w.send({ type: "presets" });
  const load = async (name) => {
    const loaded = await w.send({ type: "load_preset", index: list.rows.find((r) => r.name === name).index });
    return loaded.find((x) => x.type === "preset_loaded").id;
  };
  const [reese, anvil] = [await load("Reese"), await load("Anvil")];
  const open = async (id, own) => (await w.send({ type: "edit_begin", id, own })).find((r) => r.type === "bench");
  const { treeJson } = await open(reese);
  assert.ok(!("own" in (await open(reese))), "not asked, not answered");
  assert.equal((await open(reese, treeJson)).own, true);
  const renumbered = treeJson.replace(/"uid":(\d+)/g, (_, n) => `"uid":${Number(n) + 1000}`);
  assert.notEqual(renumbered, treeJson);
  assert.equal((await open(reese, renumbered)).own, true, "another tab's numbers");
  const before = treeJson.replaceAll('"mod_depth":0.0,"modulation":"None",', "");
  assert.notEqual(before, treeJson, "fixture: Reese has an oscillator with nothing on its pitch");
  assert.equal((await open(reese, before)).own, true, "an older build's text");
  assert.equal((await open(anvil, treeJson)).own, false, "another sound");
  assert.equal((await open(reese, "{}")).own, false, "no sound");
  await w.close();
});

// Two modules of one title are numbered in the names a tree carries, as
// everywhere a knob is named (#526): Two Minds' two LFOs are "lfo 1" and
// "lfo 2", left to right as the rack lays them out, where both were "lfo".
test("an open's names number two modules of one title, as the rack lays them out", { timeout: TIMEOUT }, async (t) => {
  const w = await workerFor(t, { seed: SEED });
  const [list] = await w.send({ type: "presets" });
  const row = list.rows.find((r) => r.name === "Two Minds");
  assert.ok(row, "Two Minds is a preset");
  const loaded = await w.send({ type: "load_preset", index: row.index });
  const { id } = loaded.find((x) => x.type === "preset_loaded");
  const opened = await w.send({ type: "edit_begin", id });
  const early = opened.find((r) => r.type === "bench_opening");
  const bench = opened.find((r) => r.type === "bench");
  const lfos = bench.rack.modules.filter((m) => m.title === "lfo");
  assert.equal(lfos.length, 2, "fixture: Two Minds has two LFOs");
  const modules = [...new Set(early.names.map(([, module]) => module))];
  assert.ok(modules.includes("lfo 1") && modules.includes("lfo 2"), `the names number the two LFOs: ${modules.join(", ")}`);
  assert.ok(!modules.includes("lfo"), "no knob is named by an LFO unnumbered");
  // Each LFO's knobs carry its own number: the farther from OUT is the first.
  const [first, second] = [...lfos].sort((a, b) => b.column - a.column || bench.rack.modules.indexOf(a) - bench.rack.modules.indexOf(b));
  const moduleOf = new Map(early.names.map(([a, module]) => [a, module]));
  assert.ok(first.knobs.every((k) => moduleOf.get(k.addr) === "lfo 1"), "the first LFO's knobs are lfo 1's");
  assert.ok(second.knobs.every((k) => moduleOf.get(k.addr) === "lfo 2"), "the second LFO's knobs are lfo 2's");
  assert.deepEqual(early.names, namesOf(bench.rack), "the open's names are its rack's");
  await w.close();
});

// Main opens a pool member in the click's own task from the tree and makeup
// it already holds (#306): each member's are sent once, beside the first
// rows that list it (`trees`, worker.js `newTrees`), and a member that joins
// later (a preset loaded) comes with the rows it joins in, alone. With them
// go its knobs' names as its rack has them (`names`, #532), which PERFORM's
// controls say from the click, before the bench's rack of it comes back.
test("each pool member's tree, makeup and knobs' names reach main once, beside the first rows that list it", { timeout: TIMEOUT }, async (t) => {
  const w = await workerFor(t, { seed: SEED });
  const held = new Map();
  const take = (r) => {
    const v = r.views || r;
    for (const [id, x] of Object.entries(v.trees || {})) held.set(Number(id), x);
    return v;
  };
  for (const r of w.replies) if (r.ranked || (r.views && r.views.ranked)) take(r);
  const [first] = await w.send({ type: "taste_views" });
  const views = take(first);
  const ids = views.ranked.map((r) => r.id);
  assert.ok(ids.length > 0, "the pool is listed");
  for (const id of ids) {
    const x = held.get(id);
    assert.ok(x, `member ${id}'s tree reached main`);
    const [tree] = await w.send({ type: "tree_json", id });
    assert.equal(x.json, tree.json, `member ${id}'s tree is the engine's`);
    assert.ok(Number.isFinite(x.makeup) && x.makeup > 0, `member ${id} has a makeup`);
    // Its `first` is for the panel it was predicted for: the six, named null.
    assert.equal(x.controls, null, `member ${id}'s first says which panel it was predicted for`);
    // Its knobs as its rack names them: every knob of the rack the engine
    // describes for it, with its module's title.
    const [described] = await w.send({ type: "describe", id });
    assert.deepEqual(x.names, namesOf(described.rack), `member ${id}'s knobs' names are its rack's`);
  }
  const bytes = JSON.stringify(Object.fromEntries(held)).length;
  console.log(`${ids.length} members' trees: ${(bytes / 1024).toFixed(1)} KB, ${(bytes / ids.length / 1024).toFixed(1)} KB each`);

  // Sent once: the next rows carry none.
  const [again] = await w.send({ type: "taste_views" });
  assert.equal(again.views.trees, undefined, "a member main holds is not sent again");

  // A member that joins comes with the rows it joins in, alone.
  const loaded = await w.send({ type: "load_preset", index: 0 });
  const r = loaded.find((x) => x.type === "preset_loaded");
  assert.ok(r.id > 0, "the preset joined the pool");
  assert.deepEqual(Object.keys(r.views.trees || {}).map(Number), [r.id], "only the new member's tree is sent");
  await w.close();
});
