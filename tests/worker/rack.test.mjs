// The patch's tree and the rack's layout as the page has them (apps/web/tree.js,
// apps/web/layout.js) against the engine: the same modules by the same keys,
// the same counts against the same ceilings, and every sound it deals laid out.
import test from "node:test";
import assert from "node:assert/strict";
import { layout } from "../../apps/web/layout.js";
import { MOD_BY_KIND, MOD_BY_TAG, SEED_VCO } from "../../apps/web/modules.js";
import { nodeTag, refusedCeilings, setNodeAtIn, treeBudget, walkTreeKeys } from "../../apps/web/tree.js";
import { engineBench } from "./engine.mjs";

const { glue, engine, open } = await engineBench();
const MAX = JSON.parse(glue.budget_ceilings());
/** `kind` as the catalog places it, over `under`. */
const over = (kind, ...under) => {
  const root = MOD_BY_KIND[kind].frag();
  under.forEach((n, i) => setNodeAtIn({ root }, `node/${i}`, n));
  return root;
};
const chain = (n) => (n === 1 ? SEED_VCO() : over("fold", chain(n - 1)));
const full = (n) => (n === 1 ? SEED_VCO() : over("mix", full(n - 1), full(n - 1)));
const modulated = (n) => {
  let m = MOD_BY_KIND.lfo.frag();
  for (let i = 1; i < n; i++) { const next = MOD_BY_KIND.slew.frag(); next.Op.input = m; m = next; }
  const root = SEED_VCO();
  root.Vco.modulation = m;
  return root;
};
// What the engine deals, and a patch with every kind of branch.
const dealt = () => {
  while (JSON.parse(engine.status()).pool < 8) engine.fill_step(1);
  return JSON.parse(engine.ranked()).map(({ id }) => {
    engine.edit_begin(id);
    return { tree: JSON.parse(engine.edit_tree_json()), rack: JSON.parse(engine.edit_describe()) };
  });
};
const branched = () => {
  const [a, b] = [modulated(2), over("comp", modulated(1), over("filter", SEED_VCO()))];
  return open(over("mix", over("vocoder", a, over("fold", MOD_BY_KIND.noise.frag())), b));
};
const patches = [branched(), ...dealt()];

test("the tree's walk gives every module the key the engine does, and knows it for the same one", () => {
  assert.equal(patches.length, 9);
  for (const { tree, rack } of patches) {
    const theirs = rack.modules.filter((m) => !m.is_mod && m.key !== "amp").map((m) => [m.key, m.kind]);
    const ours = [];
    walkTreeKeys(tree, (n, key) => ours.push([key, MOD_BY_TAG[nodeTag(n)].kind]));
    assert.deepEqual(ours.sort(), theirs.sort());
  }
});

test("a patch at a ceiling opens, and one past it is refused at the ceiling its counts are past", () => {
  const cases = [
    ["depth", chain(MAX.depth), chain(MAX.depth + 1)],
    ["mod", modulated(MAX.mod), modulated(MAX.mod + 1)],
    // Two bushes under a mix: 1 + 15 + 8, and one more, neither too deep.
    ["size", over("mix", full(4), over("fold", full(3))), over("mix", full(4), over("fold", over("fold", full(3))))],
  ];
  for (const [id, at, past] of cases) {
    assert.equal(treeBudget({ root: at })[id], MAX[id], id);
    assert.equal(open(at).refused, "", id);
    const counts = treeBudget({ root: past });
    assert.equal(counts[id], MAX[id] + 1, id);
    const { refused } = open(past);
    assert.deepEqual(refusedCeilings(refused, MAX), Object.keys(MAX).filter((k) => counts[k] > MAX[k]), refused);
    if (id !== "mod") assert.match(refused, new RegExp(`\\(${counts.size} modules, depth ${counts.depth}\\)`), "the engine's counts are the page's");
  }
});

test("no plate of any of them covers another, in any layout, and the amp is at the right", () => {
  for (const { rack } of patches) {
    for (const mode of ["chain", "compact", "freeform"]) {
      const { pos } = layout(rack, mode);
      const all = [...pos];
      for (const [i, [k, a]] of all.entries()) {
        for (const [l, b] of all.slice(i + 1)) {
          assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${mode}: ${k} and ${l}`);
        }
        if (k !== "amp") assert.ok(a.x + a.w < pos.get("amp").x, `${mode}: ${k} and the amp`);
      }
    }
  }
});
