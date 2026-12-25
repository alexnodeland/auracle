// The module table (../modules.js): every module a patch can be made of, how
// it is looked up and what it is called. tests/worker/modules.test.mjs holds
// it to the engine itself.
import test from "node:test";
import assert from "node:assert/strict";
import { MODULES, MOD_BY_KIND, MOD_BY_TAG, NB_GROUPS, SEED_VCO, SOURCE_KINDS, SOURCE_TAGS, kindModTarget, kindName } from "../modules.js";

const each = (list, say) => list.map(say);

test("a module is found by its kind, and the mod envelope by both the names the engine has for it", () => {
  assert.equal(new Set(each(MODULES, (m) => m.kind)).size, MODULES.length, "two modules share a kind");
  for (const m of MODULES) assert.equal(MOD_BY_KIND[m.kind], m);
  assert.equal(MOD_BY_KIND.modenv, MOD_BY_KIND.env);
  assert.equal(MOD_BY_KIND.amp, undefined, "the amp is the envelope, and is not in the table");
});

test("a module is found by its tag, but for the shapers and the pairs, which share one each", () => {
  for (const m of MODULES) assert.equal(MOD_BY_TAG[m.tag], m.tag === "Op" || m.tag === "Pair" ? undefined : m, m.kind);
  const shared = (tag) => MODULES.filter((m) => m.tag === tag).map((m) => m.kind);
  assert.deepEqual(shared("Op"), ["quantize", "slew", "rectify", "hold"]);
  assert.deepEqual(shared("Pair"), ["min", "max", "and", "or", "xor", "switch"]);
});

test("a kind's name is the table's, and one the table hasn't got is its own", () => {
  assert.equal(kindName("fold"), "wavefolder");
  assert.equal(kindName("env"), "mod env");
  assert.equal(kindName("modenv"), "mod env");
  assert.equal(kindName("silence"), "silence");
  assert.equal(kindName(undefined), undefined);
  assert.equal(new Set(each(MODULES, (m) => m.name)).size, MODULES.length, "two modules share a name");
});

test("what a mod slot turns is named, and a module with no slot has none", () => {
  assert.equal(kindModTarget("filter"), "cutoff");
  assert.equal(kindModTarget("pluck"), "decay");
  for (const kind of ["noise", "mix", "lfo", "modenv", "amp", undefined]) assert.equal(kindModTarget(kind), null, String(kind));
});

test("the sources are the modules that start a sound, by kind and by tag", () => {
  assert.deepEqual(SOURCE_KINDS, ["vco", "supersaw", "wavetable", "pluck", "formant", "noise", "audio_in"]);
  assert.deepEqual(SOURCE_TAGS, SOURCE_KINDS.map((k) => MOD_BY_KIND[k].tag));
  for (const m of MODULES) assert.equal(m.sort === "source" || m.sort === "mod", m.ins === 0, `${m.kind} has ${m.ins} inputs`);
});

test("every module is in a group the catalog has, no group is empty, and only the modulators' are amber", () => {
  const groups = NB_GROUPS.map((g) => g.id);
  assert.equal(new Set(groups).size, groups.length);
  for (const g of NB_GROUPS) {
    const inIt = MODULES.filter((m) => m.group === g.id);
    assert.ok(inIt.length, `${g.id} is empty`);
    for (const m of inIt) assert.equal(m.sort === "mod", g.amber, `${m.kind} in ${g.id}`);
  }
  for (const m of MODULES) assert.ok(groups.includes(m.group), `${m.kind}: ${m.group}`);
});

test("a module placed twice is two, and what is done to one is not done to the other", () => {
  for (const m of MODULES) {
    const [a, b] = [m.frag(), m.frag()];
    const was = JSON.stringify(b);
    const spoil = (o) => { for (const k of Object.keys(o)) { if (o[k] && typeof o[k] === "object") spoil(o[k]); o[k] = null; } };
    spoil(a);
    assert.equal(JSON.stringify(b), was, m.kind);
    assert.equal(JSON.stringify(m.frag()), was, `${m.kind}: the next one is spoiled`);
  }
  assert.notEqual(SEED_VCO(), SEED_VCO());
});

test("a new module is sounding as it lands: each of its inputs has something in it", () => {
  for (const m of MODULES.filter((x) => x.ins)) {
    const v = m.frag()[m.tag];
    const fields = m.fields ?? (m.ins === 2 ? ["a", "b"] : ["input"]);
    assert.equal(fields.length, m.ins, m.kind);
    for (const f of fields) assert.ok(MOD_BY_TAG[Object.keys(v[f])[0]], `${m.kind}'s ${f}`);
    if (m.inNames) assert.equal(m.inNames.length, m.ins, `${m.kind}'s inputs are named`);
  }
});

test("every module says what it does and what the model hears of it, and is found by other words", () => {
  for (const m of MODULES) {
    assert.match(m.blurb, /^[A-Z].*\.$/s, `${m.kind}'s blurb is a sentence`);
    assert.match(m.heard, /\S.*\.$/s, `${m.kind}: what is heard of it`);
    assert.ok(m.tags.length, m.kind);
    for (const t of m.tags) assert.equal(t, t.toLowerCase(), `${m.kind}: search is in lower case`);
    assert.match(m.glyph, /^(<path class="gl(-ghost|-rule|-mark)?" d="[^"<>]+"\/>)+$/, `${m.kind}'s glyph is lines and nothing else`);
  }
});
