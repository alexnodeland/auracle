// Auracle's engine, in a worker: the bank, the taste model, and the bookkeeping around every walk.
import * as m from "./pkg/auracle_wasm.js"; import { measure } from "./draw.js";
const J = JSON.parse; let E, names, AU, fitN = 0; const ids = new Map(); // a sound's tree -> its place in the bank
const zOf = (id) => J(E.pool_features()).rows.find((r) => r.id === id)?.z.slice(0, AU);
const nameOf = (id) => J(E.ranked()).find((r) => r.id === id)?.name || "Sound";
const full = (id, from) => { const tree = E.tree_json_of(id); ids.set(tree, id); return { tree, makeup: E.makeup_of(id), z: zOf(id), name: nameOf(id), draw: measure(E.render_of(id)), from: from || null }; };
const idOf = (s) => { let id = ids.get(s.tree); if (id && J(E.ranked()).some((r) => r.id === id)) return id; id = E.import_patch(s.tree, s.name); if (id) ids.set(s.tree, id); return id; };
const rack = (d) => ({ modules: d.modules.map((x) => ({ key: x.key, title: x.title, column: x.column, mod: x.is_mod, knobs: x.knobs.map((k) => ({ a: k.addr, l: k.label, v: k.value, o: k.kind.options, t: k.kind.t })) })), wires: d.wires });
const perf = (w) => w && { base: Object.fromEntries(w.addrs.map((a, i) => [a, w.values[i]])), w: w.wiring.map((q) => ({ name: q.name, low: q.low, high: q.high, knobs: q.knobs, lo: !q.search && (q.down == null || q.down >= .075) ? -1 : 0, hi: !q.search && (q.up == null || q.up >= .075) ? 1 : 0, ask: q.search })) };
const api = {
  look({ tree, ov }) { const t = E.perform_apply(tree, JSON.stringify(ov)); if (t === "null" || !E.edit_begin([...ids.values()][0])) return null; E.edit_set_tree(t); const x = E.edit_render(); return x.length ? { tree: t, draw: measure(x), makeup: E.edit_makeup() } : null; },
  rackOf(s) { return rack(J(E.describe_of(idOf(s)))); }, wirePlan({ tree, failed }) { return { jobs: J(E.perform_wire_plan(tree, "[]", JSON.stringify(failed))), phrase: E.phrase_json() }; }, took({ tree, cached }) { return E.memo_absorb(tree, cached); }, wireKnown({ tree, failed }) { return perf(J(E.perform_wire_known(tree, "[]", JSON.stringify(failed)))); }, shapes({ trees }) { return trees.map((t) => J(E.perform_first(t, undefined)).shape); }, first({ tree }) { const f = J(E.perform_first(tree, undefined)); return { shape: f.shape, base: Object.fromEntries(f.knobs), perf: perf(f.predicted) }; },
  pool() { const p = J(E.taste_map()); return { explained: p.explained, points: p.points.map((q) => ({ id: q.id, x: q.x, y: q.y })), rows: J(E.ranked()).map((r) => ({ id: r.id, name: r.name, mean: r.mean, std: r.std, tree: E.tree_json_of(r.id) })) }; },
  leans() { const S = J(E.styles()) || []; return { names: S[0].theta.map((t) => t.name).slice(0, AU), styles: S.map((s) => ({ share: s.share, t: s.theta.slice(0, AU).map((t) => [t.mean, t.std]) })) }; },
  sound({ id }) { return full(id); },
  init({ bytes, session, dials }) { m.initSync({ module: new Uint8Array(bytes) }); E = new m.WasmEngine(11n, 40); E.import_session(session); if (dials) E.perform_table_set(dials); const F = J(E.pool_features()); names = F.names; AU = names.indexOf("n_vco"); for (const r of J(E.ranked())) ids.set(E.tree_json_of(r.id), r.id); return { presets: J(E.preset_list()).map((p) => p.name), heard: AU }; },
  preset({ name }) { return full(E.load_preset(J(E.preset_list()).findIndex((p) => p.name === name))); },
  // The walk ⚡ would take from this sound. The job is closed again at once, so several can run side by side from one parent.
  job({ from }) { const id = idOf(from), o = J(E.refine_from_job(id, "[]")); if (!o.job) return { none: o.reason }; E.refine_from_cancel(id); return { job: o.job, fitN, ctx: JSON.stringify(o.context) }; },
  absorb({ from, result }) { const id = idOf(from), o = J(E.refine_from_job(id, "[]")); if (!o.job) return { none: o.reason }; const r = J(result); r.parent_id = id; r.index = o.job.index; r.generation = o.job.generation; const k = E.refine_from_absorb(id, JSON.stringify(r)); if (!k) { E.refine_from_cancel(id); return { none: E.last_refine_reason() || "nothing new" }; } return full(k, from.tree); },
  pair({ not }) { const ex = (not || []).map((s) => ids.get(s.tree)).filter(Boolean), d = J(E.deal_duel_ex(Uint32Array.from(ex))) || J(E.next_duel()); const p = Array.isArray(d) ? d : [d.a, d.b]; return p.map((id) => full(id)); },
  // One comparison: `held` against `other`, both heard. Then the model is fitted again.
  teach({ held, other, took }) { const ok = E.perform_record(held.tree, "[]", other.tree, took, 0xffffffff); if (ok) { E.fit(); fitN++; } return { ok, odds: E.duel_pred(idOf(other), idOf(held)) }; },
};
onmessage = (e) => { const { id, kind, a } = e.data; try { postMessage({ id, ok: api[kind](a || {}) }); } catch (err) { postMessage({ id, err: `${kind}: ${err && err.stack || err}` }); } };
