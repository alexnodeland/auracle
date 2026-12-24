// One walk at a time, away from the page and the engine. The context (the taste model as it stands) is sent once for each fit.
import * as m from "./pkg/auracle_wasm.js";
let ctx = "", ctxN = -1;
onmessage = (e) => { const { id, kind, a } = e.data; try {
  if (kind === "init") { m.initSync({ module: new Uint8Array(a.bytes) }); return postMessage({ id, ok: 1 }); }
  if (kind === "render") { const r = m.farm_render(a.tree, a.phrase, false); return postMessage({ id, ok: { ok: r.ok, cached: r.ok ? r.cached : null } }); }
  if (a.ctx) { ctx = a.ctx; ctxN = a.fitN; } if (ctxN !== a.fitN) throw new Error("stale context");
  const t = performance.now(), c = a.toward ? `${ctx.slice(0, -1)},"toward":${JSON.stringify(a.toward)}}` : ctx; const r = m.farm_walk(c, JSON.stringify(a.job)); postMessage({ id, ok: { result: r, ms: performance.now() - t } });
} catch (err) { postMessage({ id, err: String(err && err.stack || err) }); } };
