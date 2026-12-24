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
 *  "answers", "refuses", an HTTP status, or "hangs", or a list of them, one
 *  for each time it is asked. `parsed` false is a body still on its way. */
function page(t, { server = "answers", parsed = true } = {}) {
  const el = (id) => ({ id, dataset: {}, textContent: "", inert: false, hidden: false, classes: [], focused: 0, classList: { add(c) { this.of.push(c); }, of: null }, focus() { this.focused++; } });
  const [boot, app, line, button, status] = ["boot", "app", "boot-lost", "boot-reload", "boot-status"].map(el);
  boot.classList.of = boot.classes;
  boot.querySelectorAll = (of) => (of === "[data-wait]" ? [status] : assert.fail(of));
  button.hidden = true; // as the page has it
  line.dataset.lost = "it did not load";
  const ready = [];
  const p = { reloads: 0, asked: [], timers: [], hears: [], boot, app, line, button, status, parsed };
  const window = {
    addEventListener: (type, fn, capture = false) => { p.hears.push({ type, fn, capture }); },
    removeEventListener: (type, fn, capture = false) => { p.hears = p.hears.filter((h) => !(h.type === type && h.fn === fn && h.capture === capture)); },
  };
  const document = {
    getElementById: (id) => (p.parsed ? [boot, app, line, button].find((e) => e.id === id) ?? null : null),
    addEventListener: (type, fn) => { assert.equal(type, "DOMContentLoaded"); ready.push(fn); },
    body: { children: [app, boot] },
  };
  const fetch = (url, how) => {
    p.asked.push([url, how.method, how.cache]);
    const says = Array.isArray(server) ? server[p.asked.length - 1] : server;
    if (says === "refuses") return Promise.reject(new TypeError("Failed to fetch"));
    if (says === "hangs") return new Promise(() => {});
    return Promise.resolve({ ok: says === "answers" });
  };
  new Function("window", "document", "sessionStorage", "fetch", "location", "setTimeout", "console", guard)(
    window, document, t.storage, fetch,
    { href: "http://here/?seed=1", reload: () => { p.reloads++; } },
    (fn, ms) => p.timers.push({ fn, ms }),
    { error() {} },
  );
  p.start = window.__aurStart;
  /** The timers of `ms` set so far come due. */
  p.pass = (ms) => p.timers.filter((x) => x.ms === ms).forEach((x) => { p.timers.splice(p.timers.indexOf(x), 1); x.fn(); });
  p.parse = () => { p.parsed = true; ready.splice(0).forEach((fn) => fn()); };
  p.said = () => line.textContent !== "";
  p.leave = () => p.hears.filter((h) => h.type === "beforeunload").forEach((h) => h.fn());
  /** A key pressed or let go: whether it reaches a listener added after the guard's. */
  p.key = (type) => {
    let through = true;
    const e = { stopImmediatePropagation: () => { through = false; } };
    for (const h of p.hears) if (h.type === type && h.capture) h.fn(e);
    return through;
  };
  return p;
}
const settle = () => new Promise((r) => setImmediate(r));
// The pause before the server is asked a second time.
const AGAIN_MS = Number(guard.match(/AGAIN_MS = (\d+)/)[1]);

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
  p.leave();
  p.start.lost("canceled");
  p.start.lost("canceled too");
  await settle();
  assert.deepEqual([p.reloads, p.said(), t.kept.size, p.asked.length], [0, false, 0, 0]);
  assert.deepEqual(p.timers.map((x) => x.ms), [5000]);
  // The link was a download: the page stays, without what was canceled.
  p.pass(5000);
  await settle();
  assert.equal(p.reloads, 1);
});

test("a page that began to go and stayed is a page like any other, five seconds on", async () => {
  // The link was a download, with nothing lost: main.js was told for the rest
  // of the visit that the page was on its way out, and raised no renderers.
  const p = page(tab());
  p.leave();
  assert.equal(p.start.ending(), true);
  p.pass(5000);
  assert.equal(p.start.ending(), false);
  // Two links, one before the other is settled.
  p.leave();
  p.leave();
  p.timers.shift().fn();
  assert.equal(p.start.ending(), true, "the second is still going");
  p.pass(5000);
  assert.equal(p.start.ending(), false);
  p.start.lost("gone");
  await settle();
  assert.equal(p.reloads, 1, "what is lost now is heard at once");
});

test("a page left while the server is being asked for it is not pulled back, and keeps its retry", async () => {
  const t = tab();
  const p = page(t);
  p.start.lost("gone");
  p.leave(); // before the answer
  await settle();
  assert.deepEqual([p.reloads, p.said()], [0, false], "the player went where they asked");
  assert.equal(t.kept.size, 0, "a start in this tab later has its retry");
  // Still here after all, the link was a download: the server is asked again,
  // and the page has its reload.
  assert.deepEqual(p.timers.map((x) => x.ms), [1000, 5000]);
  p.pass(5000);
  await settle();
  assert.equal(p.asked.length, 2);
  assert.equal(p.reloads, 1);
});

test("a page left while the server does not answer says nothing on its way out", async () => {
  const p = page(tab(), { server: "refuses" }); // the browser drops the question as the page goes
  p.start.lost("gone");
  p.leave();
  await settle();
  p.pass(AGAIN_MS);
  await settle();
  assert.deepEqual([p.reloads, p.said()], [0, false]);
});

test("a start that has failed does not get through: the veil stays, and the page still reloads itself only once", async () => {
  // main.js stopped part way: its worker goes on to say the app is playable,
  // here while the server is being asked, and again once the failure is said.
  const t = tab();
  const loads = [];
  for (let i = 0; i < 2; i++) {
    const p = page(t);
    p.start.lost("main.js stopped");
    assert.equal(p.start.up(), false, "the veil may not lift");
    await settle();
    assert.equal(p.start.up(), false);
    loads.push([p.reloads, p.said()]);
  }
  assert.deepEqual(loads, [[1, false], [0, true]]);
});

test("a file lost as the page is left keeps the veil too: the page may still be here", () => {
  const p = page(tab());
  p.leave();
  p.start.lost("canceled");
  assert.equal(p.start.up(), false);
});

test("a start has failed from the first loss heard, and not because the page is left: the app is not started behind the message", () => {
  // The head's other script asks, before it starts main.js: with the
  // stylesheet lost the engine came up behind the message, and set a save it
  // could not read aside again.
  const p = page(tab());
  p.leave();
  assert.equal(p.start.failed(), false);
  p.start.lost("style.css");
  assert.equal(p.start.failed(), true);
});

test("a page is done with once its start has failed, or once it is being left, and not before", async () => {
  // What the browser cuts off then (the voices' worklet, in Safari) is no
  // failure of its own: main.js asks before it throws one.
  const failing = page(tab());
  assert.equal(failing.start.ending(), false);
  failing.start.lost("gone");
  assert.equal(failing.start.ending(), true);
  const going = page(tab());
  going.leave();
  assert.equal(going.start.ending(), true);
  const well = page(tab());
  well.start.up();
  well.leave();
  assert.equal(well.start.ending(), false);
});

test("once the veil is down the guard listens for nothing", () => {
  const p = page(tab());
  assert.equal(p.start.up(), true);
  assert.deepEqual(p.hears, []);
});

test("the question lost on its way, as the file was, is asked once more, and the page has its reload", async () => {
  const p = page(tab(), { server: ["refuses", "answers"] });
  p.start.lost("gone");
  await settle();
  assert.deepEqual([p.asked.length, p.reloads, p.said()], [1, 0, false]);
  p.pass(AGAIN_MS);
  await settle();
  assert.deepEqual(p.asked, Array(2).fill(["http://here/?seed=1", "HEAD", "no-store"]));
  assert.deepEqual([p.reloads, p.said()], [1, false]);
});

test("both questions are within the one second: a second that is not answered is not waited on past it", async () => {
  const p = page(tab(), { server: ["refuses", "hangs"] });
  p.start.lost("gone");
  await settle();
  p.pass(AGAIN_MS);
  await settle();
  assert.equal(p.said(), false);
  assert.deepEqual(p.timers.map((x) => x.ms), [1000], "one clock, from the first question");
  p.pass(1000);
  await settle();
  assert.deepEqual([p.reloads, p.said()], [0, true]);
});

for (const [server, asked] of [["refuses", 2], [503, 1]]) {
  test(`a server that ${server === 503 ? "answers with an error" : "cannot be reached, asked twice,"} is not reloaded into: the failure is said`, async () => {
    const t = tab();
    const p = page(t, { server });
    p.start.lost("gone");
    await settle();
    p.pass(AGAIN_MS);
    await settle();
    assert.equal(p.asked.length, asked);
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
  p.pass(1000);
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
  const p = page(tab(), { server: 503, parsed: false });
  p.start.lost("main.js");
  await settle();
  assert.equal(p.said(), false, "the body is still on its way");
  p.parse();
  assert.equal(p.line.textContent, "it did not load");
  assert.deepEqual(p.boot.classes, ["lost"]);
  assert.equal(p.button.focused, 1);
  assert.equal(p.app.inert, true);
  assert.equal(p.boot.inert, false);
  // Out of sight with no stylesheet to put it there, which may be what was
  // lost: the rest of the page, and what the veil said while it waited.
  assert.deepEqual([p.app, p.status, p.boot, p.line, p.button].map((e) => e.hidden), [true, true, false, false, false]);
});

test("no key reaches the app once the failure is said, whoever else listens where the guard does; before that every key does", async () => {
  // main.js and shell.js listen on the window too, in the capture phase:
  // stopping the event there stops only the listeners further in. The guard
  // is asked first because it listens first, as the head runs.
  const p = page(tab(), { server: 503 });
  for (const type of ["keydown", "keyup"]) assert.equal(p.key(type), true);
  p.start.lost("worker.js");
  for (const type of ["keydown", "keyup"]) assert.equal(p.key(type), true, "nothing is said yet");
  await settle();
  for (const type of ["keydown", "keyup"]) assert.equal(p.key(type), false, `${type} reaches no key of the app's`);
});
