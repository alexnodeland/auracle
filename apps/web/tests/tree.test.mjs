// Unit tests for the patch's tree (tree.js): its modules by their keys, what
// hangs under one, what an edit leaves of it, and how near it is to the
// engine's ceilings. The same walk and edits against the engine are
// tests/worker/rack.test.mjs's.
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import { MODULES, MOD_BY_KIND } from "../modules.js";
import {
  budgetState, bypassIn, emptyIn, headFragment, keyInside, keysOfNodes, modEntry, nodeAtIn, nodeChildrenJSON, nodeTag, placeholderNode,
  refusedCeilings, setNodeAtIn, socketOwnerKey, subtreeSize, treeBudget, treeSounds, uidOfJSON, unplugIn, walkTreeKeys, wrapMod,
} from "../tree.js";

const vco = (name) => ({ Vco: { name, modulation: "None" } });
/** A reverb over a ducker over (a mix of two vcos) and a noise. */
const patch = () => ({ root: { Reverb: { input: { Duck: { input: { Mix: { a: vco("a"), b: vco("b") } }, key: { Noise: { name: "hiss" } } } } } } });
const walked = (tree) => { const out = []; walkTreeKeys(tree, (n, key) => out.push([key, nodeTag(n)])); return out; };

test("every module is walked once, by its key, its first input before its second", () => {
  assert.deepEqual(walked(patch()), [
    ["node", "Reverb"], ["node/0", "Duck"], ["node/0/0", "Mix"], ["node/0/0/0", "Vco"], ["node/0/0/1", "Vco"], ["node/0/1", "Noise"],
  ]);
  assert.deepEqual([walked(null), walked({}), walked({ root: null })], [[], [], []], "no patch yet");
  assert.deepEqual(walked({ root: { Vco: { modulation: { Lfo: {} } } } }), [["node", "Vco"]], "a modulator is not on the sound's path");
});

test("the module at a key is the one the walk names there, and there is none past a leaf", () => {
  const tree = patch();
  walkTreeKeys(tree, (n, key) => assert.equal(nodeAtIn(tree, key), n, key));
  assert.equal(nodeAtIn(tree, "node/0/0/1").Vco.name, "b");
  for (const key of ["node/1", "node/0/2", "node/0/0/0/0", "node/0/1/0"]) assert.equal(nodeAtIn(tree, key), null, key);
});

test("a module goes in at a key by its parent's own name for that input", () => {
  const [tree, x] = [patch(), vco("x")];
  assert.equal(setNodeAtIn(tree, "node/0/1", x), true);
  assert.equal(tree.root.Reverb.input.Duck.key, x);
  assert.equal(setNodeAtIn(tree, "node/0/0/1", x), true);
  assert.equal(tree.root.Reverb.input.Duck.input.Mix.b, x);
  assert.equal(setNodeAtIn(tree, "node", x), true);
  assert.equal(tree.root, x);
});

test("one put where no input is changes nothing, and says so", () => {
  for (const key of ["node/1", "node/0/2", "node/0/0/0/0", "node/3/0"]) {
    const tree = patch();
    assert.equal(setNodeAtIn(tree, key, vco("x")), false, key);
    assert.deepEqual(tree, patch(), key);
  }
});

test("a module is found again by itself, wherever a rewrite put it", () => {
  const tree = patch();
  const [mix, hiss] = [nodeAtIn(tree, "node/0/0"), nodeAtIn(tree, "node/0/1")];
  setNodeAtIn(tree, "node", mix);
  assert.deepEqual([...keysOfNodes(tree, [mix, hiss])], ["node"], "the noise is out of the patch");
  assert.deepEqual([...keysOfNodes(patch(), [mix])], [], "one that only looks the same isn't it");
  assert.deepEqual([keysOfNodes(tree, []).size, keysOfNodes(tree, null).size], [0, 0]);
});

test("a key is inside its module's subtree, not inside one that only starts alike", () => {
  assert.equal(keyInside("node/0", "node/0"), true);
  assert.equal(keyInside("node/0/1", "node/0"), true);
  assert.equal(keyInside("node/0/m/0", "node/0"), true);
  assert.equal(keyInside("node", "node/0"), false);
  assert.equal(keyInside("node/10", "node/1"), false);
});

test("a socket is on the plate it feeds, and the first module's on the amp", () => {
  assert.equal(socketOwnerKey("node/0/1"), "node/0");
  assert.equal(socketOwnerKey("node/0"), "node");
  assert.equal(socketOwnerKey("node"), "amp");
});

test("a chain is as many modules as hang under its first, itself among them", () => {
  assert.equal(subtreeSize(patch().root), 6);
  assert.equal(subtreeSize(nodeAtIn(patch(), "node/0/0")), 3);
  assert.equal(subtreeSize(vco("a")), 1);
  assert.deepEqual(nodeChildrenJSON({ Nonesuch: { input: vco("a") } }), [], "a module this build doesn't know has no inputs it can name");
});

test("a modulator's name is its own, a shaper's by which one it is", () => {
  assert.equal(modEntry({ Lfo: { rate: 0.5 } }).kind, "lfo");
  assert.equal(modEntry({ Op: { kind: "Slew" } }).kind, "slew");
  assert.equal(modEntry({ Pair: { kind: "Nonesuch" } }), null);
  assert.equal(modEntry("None"), null, "nothing in the slot");
});

test("a patch's budget counts what sounds, the longest chain of it, and the deepest modulation", () => {
  assert.deepEqual(treeBudget(patch()), { size: 6, depth: 4, mod: 0 });
  assert.deepEqual(treeBudget(null), { size: 0, depth: 0, mod: 0 });
  const lfo = { Lfo: { rate: 0.5 } };
  const slew = (input) => ({ Op: { kind: "Slew", input } });
  const under = (modulation) => treeBudget({ root: { Vco: { modulation } } });
  assert.deepEqual(under("None"), { size: 1, depth: 1, mod: 0 });
  assert.deepEqual(under(lfo), { size: 1, depth: 1, mod: 1 }, "a modulator is not one of the modules counted");
  assert.equal(under(slew(slew(lfo))).mod, 3);
  assert.equal(under({ Pair: { kind: "And", a: lfo, b: slew(lfo) } }).mod, 3, "by its deeper side");
  // The deepest anywhere in the patch.
  const tree = patch();
  nodeAtIn(tree, "node/0/0/1").Vco.modulation = slew(lfo);
  assert.equal(treeBudget(tree).mod, 2);
});

test("a count is tight one short of its ceiling, and full at it", () => {
  assert.deepEqual([4, 5, 6, 7].map((n) => budgetState(n, 6)), ["", "tight", "full", "full"]);
});

test("a refusal names the ceilings the patch would have passed", () => {
  const max = { size: 24, depth: 6, mod: 3 };
  const said = (size, depth) => refusedCeilings(`the patch would pass its limits (${size} modules, depth ${depth})`, max);
  assert.deepEqual(said(25, 6), ["size"]);
  assert.deepEqual(said(12, 7), ["depth"]);
  assert.deepEqual(said(25, 7), ["size", "depth"]);
  assert.deepEqual(said(24, 6), ["size", "depth"], "an older engine named the ceilings themselves");
  assert.deepEqual(refusedCeilings("modulation chain would exceed depth 3", max), ["mod"]);
  for (const other of ["no such module", "", null, undefined]) assert.deepEqual(refusedCeilings(other, max), []);
});

test("a module bypassed leaves its first input in its place, and a source has none to leave", () => {
  const tree = patch();
  assert.equal(bypassIn(tree, "node/0"), null);
  assert.deepEqual(walked(tree), [["node", "Reverb"], ["node/0", "Mix"], ["node/0/0", "Vco"], ["node/0/1", "Vco"]]);
  assert.equal(bypassIn(tree, "node"), null, "the last module too");
  assert.equal(nodeTag(tree.root), "Mix");
  const was = structuredClone(tree);
  assert.match(bypassIn(tree, "node/1"), /source/);
  assert.match(bypassIn(tree, "node/7"), /moved/);
  assert.match(bypassIn({ root: { Reverb: {} } }, "node"), /Nothing is plugged/);
  assert.deepEqual(tree, was, "refused, and nothing changed");
});

test("a module set aside takes what is under it, and leaves its socket empty", () => {
  const tree = patch();
  const hole = placeholderNode();
  assert.equal(emptyIn(tree, "node/0", hole), null);
  assert.equal(nodeAtIn(tree, "node/0"), hole);
  assert.equal(subtreeSize(tree.root), 2);
  assert.match(emptyIn(tree, "node/0/0"), /moved/);
  assert.equal(emptyIn(tree, "node"), null);
  assert.equal(nodeTag(tree.root), "Silence");
  assert.notEqual(placeholderNode(), placeholderNode(), "each empty socket is one of its own");
});

test("a modulator unplugged empties its slot, and an empty one says there is nothing in it", () => {
  const tree = patch();
  nodeAtIn(tree, "node/0/0/1").Vco.modulation = { Lfo: {} };
  assert.equal(unplugIn(tree, "node/0/0/1"), null);
  assert.deepEqual(tree, patch());
  for (const key of ["node/0/0/1", "node/0"]) assert.match(unplugIn(tree, key), /Nothing is plugged/, key);
  assert.match(unplugIn(tree, "node/4"), /moved/);
});

test("a patch makes a sound while any source is left in it", () => {
  const tree = patch();
  assert.equal(treeSounds(tree), true);
  emptyIn(tree, "node/0/0");
  assert.equal(treeSounds(tree), true, "the second input's noise");
  emptyIn(tree, "node/0/1");
  assert.equal(treeSounds(tree), false);
  assert.deepEqual([treeSounds(null), treeSounds({})], [false, false]);
});

test("a module on the shelf keeps its settings and not what fed it, and the patch keeps both", () => {
  const tree = patch();
  const mix = nodeAtIn(tree, "node/0/0");
  mix.Mix.balance = 0.3;
  const head = headFragment(mix);
  assert.equal(head.Mix.balance, 0.3);
  assert.equal(subtreeSize(head), 3, "a stand-in on its first input; its second is its own");
  assert.equal(head.Mix.a.Vco.name, undefined);
  assert.equal(head.Mix.b.Vco.name, "b");
  assert.equal(mix.Mix.a.Vco.name, "a");
  assert.deepEqual(headFragment(vco("a")), vco("a"), "a source is all there is of it");
});

test("a module has the engine's number once it has one, and none before", () => {
  assert.equal(uidOfJSON({ Vco: { uid: 12 } }), 12);
  for (const n of [vco("a"), placeholderNode(), { Vco: { uid: "12" } }, "None", null, undefined]) assert.equal(uidOfJSON(n), 0);
});

test("a shaper put on a modulated input takes the modulator as its own, and a new source of motion takes its place", () => {
  const was = { Lfo: { rate: 0.5 } };
  for (const m of MODULES.filter((x) => x.sort === "mod")) {
    const frag = wrapMod(m, was);
    const held = JSON.stringify(frag).includes(JSON.stringify(was));
    assert.equal(held, m.modSort === "op" || m.modSort === "pair", m.kind);
    assert.deepEqual(wrapMod(m, null), m.frag(), `${m.kind} on an empty one`);
  }
  assert.equal(wrapMod(MOD_BY_KIND.slew, was).Op.input, was);
  const pair = MODULES.find((m) => m.modSort === "pair");
  assert.equal(wrapMod(pair, was).Pair.a, was, "a pair's first side");
});
