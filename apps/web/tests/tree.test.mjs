// Unit tests for the patch's tree (tree.js): its modules by their keys, what
// hangs under one, and how near it is to the engine's ceilings. The same walk
// against the engine's own rack is tests/worker/rack.test.mjs's.
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import {
  budgetState, keyInside, keysOfNodes, modEntry, nodeAtIn, nodeChildrenJSON, nodeTag, refusedCeilings, setNodeAtIn, socketOwnerKey,
  subtreeSize, treeBudget, walkTreeKeys,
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
