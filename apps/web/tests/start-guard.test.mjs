// A start that fails (#629): index.html's `__aurStart`, run as the page has it.
// Run: node --test apps/web/tests
//
// The guard is inline, because it must work when every other script is lost,
// so it is lifted out of the page here and run over a page made of fakes. What
// it decides is held here: when the page reloads itself, that it never does so
// twice running, and when it says the start failed. That each lost file
// reaches it, in a browser, is tests/web/failure_flows.spec.js.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const guard = html.match(/<script id="start-guard">([\s\S]*?)<\/script>/)[1];

/** A tab: its storage outlives its pages. `keeps` says how the storage behaves
 *  ("yes", "throws" as in a browser that blocks it, "drops" what is written). */
function tab({ keeps = "yes" } = {}) {
  const kept = new Map();
  const refuse = () => { throw new Error("SecurityError"); };
  return {
    kept,
    storage: keeps === "throws"
      ? { getItem: refuse, setItem: refuse, removeItem: refuse }
      : { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => { if (keeps === "yes") kept.set(k, v); }, removeItem: (k) => kept.delete(k) },
  };
}

/** One load of the page in `t`. `server` is what a HEAD of the page comes to:
 *  "answers", "refuses", an HTTP status, or "hangs". `parsed` false is a body
 *  still on its way. */
function page(t, { server = "answers", parsed = true } = {}) {
  const el = (id) => ({ id, dataset: {}, textContent: "", inert: false, classes: [], focused: 0, classList: { add(c) { this.of.push(c); }, of: null }, focus() { this.focused++; } });
  const [boot, app, line, button] = ["boot", "app", "boot-lost", "boot-reload"].map(el);
  boot.classList.of = boot.classes;
  line.dataset.lost = "it did not load";
  const ready = [];
  const p = { reloads: 0, asked: [], timers: [], keys: {}, boot, app, line, button, parsed };
  const window = {
    addEventListener: (type, fn, capture) => { p.keys[type] = { fn, capture }; },
    removeEventListener: (type, fn) => { if (p.keys[type]?.fn === fn) delete p.keys[type]; },
  };
  const document = {
    getElementById: (id) => (p.parsed ? [boot, app, line, button].find((e) => e.id === id) ?? null : null),
    addEventListener: (type, fn) => { assert.equal(type, "DOMContentLoaded"); ready.push(fn); },
    body: { children: [app, boot] },
  };
  const fetch = (url, how) => {
    p.asked.push([url, how.method, how.cache]);
    if (server === "refuses") return Promise.reject(new TypeError("Failed to fetch"));
    if (server === "hangs") return new Promise(() => {});
    return Promise.resolve({ ok: server === "answers" });
  };
  new Function("window", "document", "sessionStorage", "fetch", "location", "setTimeout", "console", guard)(
    window, document, t.storage, fetch,
    { href: "http://here/?seed=1", reload: () => { p.reloads++; } },
    (fn, ms) => p.timers.push({ fn, ms }),
    { error() {} },
  );
  p.start = window.__aurStart;
  p.parse = () => { p.parsed = true; ready.splice(0).forEach((fn) => fn()); };
  p.said = () => line.textContent !== "";
  return p;
}
const settle = () => new Promise((r) => setImmediate(r));

test("the first failure reloads the page, once, and says nothing", async () => {
  const p = page(tab());
  p.start.lost("taste-geom.js");
  p.start.lost("worker.js"); // the same loss heard twice is one failure
  await settle();
  assert.equal(p.reloads, 1);
  assert.equal(p.said(), false);
  assert.deepEqual(p.asked, [["http://here/?seed=1", "HEAD", "no-store"]], "the server is asked first, past the cache");
});

test("a page that keeps failing reloads itself once, then says so, and RELOAD has a retry of its own", async () => {
  const t = tab();
  const loads = [];
  // Each load fails; the page itself loads the next one, or stops and waits
  // for the player.
  for (let i = 0; i < 6; i++) {
    const p = page(t);
    p.start.lost("gone");
    await settle();
    loads.push(p.reloads ? "reloads itself" : "says so");
    if (p.reloads) continue;
    assert.equal(p.said(), true);
    p.button.onclick(); // the player's press
    assert.equal(p.reloads, 1);
  }
  assert.deepEqual(loads, ["reloads itself", "says so", "reloads itself", "says so", "reloads itself", "says so"]);
});

test("a start that got through leaves nothing behind: the next failure is retried again", async () => {
  const t = tab();
  const first = page(t);
  first.start.lost("gone");
  await settle();
  page(t).start.up();
  assert.equal(t.kept.size, 0);
  const later = page(t);
  later.start.lost("gone");
  await settle();
  assert.equal(later.reloads, 1);
});

test("once the veil is down the page never reloads itself, whatever is lost", async () => {
  const p = page(tab());
  p.start.up();
  p.start.lost("perform.js");
  await settle();
  assert.equal(p.reloads, 0);
  assert.equal(p.said(), false);
});

test("a page being left or reloaded fails nothing, unless it is still here five seconds on", async () => {
  // Safari fails every import still on its way as the page is left.
  const t = tab();
  const p = page(t);
  p.keys.beforeunload.fn();
  p.start.lost("canceled");
  p.start.lost("canceled too");
  await settle();
  assert.deepEqual([p.reloads, p.said(), t.kept.size, p.asked.length], [0, false, 0, 0]);
  assert.deepEqual(p.timers.map((x) => x.ms), [5000, 5000]);
  // The link was a download: the page stays, without what was canceled.
  for (const x of p.timers.splice(0)) x.fn();
  await settle();
  assert.equal(p.reloads, 1);
});

test("once the veil is down the guard listens for nothing", () => {
  const p = page(tab());
  p.start.up();
  assert.deepEqual(Object.keys(p.keys), []);
});

for (const server of ["refuses", 503]) {
  test(`a server that ${server === 503 ? "answers with an error" : "cannot be reached"} is not reloaded into: the failure is said at once`, async () => {
    const t = tab();
    const p = page(t, { server });
    p.start.lost("gone");
    await settle();
    assert.equal(p.reloads, 0);
    assert.equal(p.said(), true);
    assert.equal(t.kept.size, 0, "RELOAD keeps its retry");
  });
}

test("a server that never answers is waited on for a second, not for good", async () => {
  const p = page(tab(), { server: "hangs" });
  p.start.lost("gone");
  await settle();
  assert.equal(p.said(), false);
  assert.deepEqual(p.timers.map((t) => t.ms), [1000]);
  p.timers[0].fn();
  await settle();
  assert.equal(p.said(), true);
  assert.equal(p.reloads, 0);
});

test("no clock runs before a failure: a slow start is never called a failed one", () => {
  const p = page(tab());
  assert.deepEqual(p.timers, []);
  assert.deepEqual(p.asked, []);
});

for (const keeps of ["throws", "drops"]) {
  test(`where the tab's storage ${keeps === "throws" ? "is blocked" : "keeps nothing"} the page does not reload itself: it could go round`, async () => {
    const p = page(tab({ keeps }));
    p.start.lost("gone");
    await settle();
    assert.equal(p.reloads, 0);
    assert.equal(p.said(), true);
  });
}

test("what it says: the line in the live region, RELOAD focused, and nothing behind the veil to reach", async () => {
  const p = page(tab(), { server: "refuses", parsed: false });
  p.start.lost("main.js");
  await settle();
  assert.equal(p.said(), false, "the body is still on its way");
  p.parse();
  assert.equal(p.line.textContent, "it did not load");
  assert.deepEqual(p.boot.classes, ["lost"]);
  assert.equal(p.button.focused, 1);
  assert.equal(p.app.inert, true);
  assert.equal(p.boot.inert, false);
  for (const type of ["keydown", "keyup"]) {
    let stopped = 0;
    assert.equal(p.keys[type].capture, true);
    p.keys[type].fn({ stopPropagation: () => stopped++ });
    assert.equal(stopped, 1, `${type} reaches no key of the app's`);
  }
});
