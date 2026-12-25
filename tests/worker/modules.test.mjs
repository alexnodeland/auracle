// The page's module table (apps/web/modules.js) against the engine: the same
// modules by the same names, each one placed by the catalog a patch the engine
// opens, with the inputs and the mod slot the table says it has.
import test from "node:test";
import assert from "node:assert/strict";
import { MODULES, SEED_VCO, kindModTarget } from "../../apps/web/modules.js";
import { engineBench, spellings } from "./engine.mjs";

const { engine, open } = await engineBench();
// The rack's word for a mod envelope, where an edit's is `env`.
const RACK = { env: "modenv" };
const placed = (m) => (m.sort === "mod" ? { Vco: { ...SEED_VCO().Vco, modulation: m.frag() } } : m.frag());

test("the table has every module the engine lets a hand place, and none it doesn't", () => {
  const nodes = MODULES.filter((m) => m.sort !== "mod").map((m) => m.kind);
  const mods = MODULES.filter((m) => m.sort === "mod").map((m) => m.kind);
  // An empty socket and an empty slot are placed by taking something out.
  assert.deepEqual(nodes.sort(), spellings(engine, "insert", "kind").filter((k) => k !== "silence").sort());
  assert.deepEqual(mods.sort(), spellings(engine, "set_mod", "kind").filter((k) => k !== "none").sort());
});

test("the engine opens each module as the catalog places it, as the module the table says it is", () => {
  for (const m of MODULES) {
    const { refused, tree, rack } = open(placed(m));
    assert.equal(refused, "", m.kind);
    const key = m.sort === "mod" ? "node/m" : "node";
    const on = rack.modules.find((x) => x.key === key);
    assert.equal(on?.kind, RACK[m.kind] ?? m.kind);
    // What the engine kept of it is all that was placed: a setting the page
    // misspells would be left out in silence, or be the engine's own.
    const kept = m.sort === "mod" ? tree.root.Vco.modulation : tree.root;
    const bare = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === "uid" ? undefined : v)));
    const [ours, theirs] = [placed(m), kept].map(bare);
    const whole = (a, b, at) => {
      if (a === null || typeof a !== "object") return typeof a === "number" ? assert.ok(Math.abs(a - b) < 1e-9, `${at}: ${a}, ${b}`) : assert.equal(b, a, at);
      for (const k of Object.keys(a)) {
        if (a[k] === null && b && !(k in b)) continue; // a recording not made yet isn't written down
        assert.ok(b && k in b, `${at}.${k}: the engine has no such setting`);
        whole(a[k], b[k], `${at}.${k}`);
      }
      return undefined;
    };
    whole(m.sort === "mod" ? ours.Vco.modulation : ours, theirs, m.kind);
  }
});

test("a module has the inputs and the mod slot the table gives it, in the table's order", () => {
  for (const m of MODULES.filter((x) => x.sort !== "mod")) {
    const fields = m.fields ?? (m.ins === 2 ? ["a", "b"] : m.ins === 1 ? ["input"] : []);
    // A different source in each input, so which is which shows.
    const root = m.frag();
    const known = ["noise", "supersaw"];
    fields.forEach((f, i) => { root[m.tag][f] = MODULES.find((x) => x.kind === known[i]).frag(); });
    const { rack } = open(root);
    const at = (key) => rack.modules.find((x) => x.key === key);
    assert.deepEqual([0, 1, 2].map((i) => at(`node/${i}`)?.kind), [0, 1, 2].map((i) => (i < m.ins ? known[i] : undefined)), m.kind);
    assert.equal(at("node").structural_addrs.includes("node/m#mod"), kindModTarget(m.kind) !== null, `${m.kind}'s mod slot`);
  }
});

test("a mod slot the table names is one the engine takes a modulator in, and a module without one takes none", () => {
  for (const m of MODULES.filter((x) => x.sort !== "mod")) {
    const root = m.frag();
    root[m.tag].modulation = { Lfo: { wave: "Sine", rate: 0.5 } };
    const { rack } = open(root);
    const wire = rack.wires.find((w) => w.kind === "mod" && w.from === "node/m" && w.to === "node");
    assert.equal(!!wire, kindModTarget(m.kind) !== null, m.kind);
  }
});
