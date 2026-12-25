// How the page asks for its code at boot.
//
// Three things were wrong, and none shows to a player on a fast local server.
// main.js asked for its modules one `await import()` at a time, so each waited
// on the reply to the one before and the engine's worker did not start until
// the last had come: over a real connection, a first visit paid every round
// trip in turn. It then asked for them together, and could only once it had
// arrived itself, one more round trip (#741): index.html asks for them now,
// beside it. And vessel.js and live-face.js imported
// faces.js (and vessel.js) by a bare name, which carries no build stamp: a
// second fetch of the same file, kept by the browser on its own terms, so an
// update could leave an old copy drawing the faces.
//
// A fourth: all that is on its way at once shares the link, and the veil waits
// for the engine's binary, the largest file. It was asked for last, behind
// files the first screen can do without. It is asked for with the modules now,
// and what can wait for it does (main.js `engineIn`).
//
// Each is held where it can be seen: a reply is not sent until what should not
// wait for it has been asked for. Asked for in turn, it never is, and the wait
// runs out. Which files the page must ask for is
// apps/web/tests/start-files.test.mjs's.
const { test, expect } = require("./fixtures");

/** The app's scripts as they are asked for: `asked`, every one with its
 *  stamp, and `byPage`, the names of those the page asked for (a worker runs
 *  a copy of its own: the engine's asks for words.js, and the face painter,
 *  which Firefox starts, is live-paint.js). `seen(names)` says whether the
 *  page asks for all of `names` in the 8 s from now. */
function scriptsAsked(page) {
  const asked = [];
  const byPage = [];
  const waits = new Set();
  page.on("request", (req) => {
    const url = new URL(req.url());
    const m = url.pathname.match(/^\/([\w-]+)\.js$/);
    if (!m) return;
    asked.push(url.pathname + url.search);
    const how = req.headers();
    if (!/\/(worker|farm)\.js/.test(how.referer || "") && how["sec-fetch-dest"] !== "worker") byPage.push(m[1]);
    for (const look of waits) look();
  });
  const seen = (names) => new Promise((resolve) => {
    const look = () => { if (names.every((n) => byPage.includes(n))) resolve(true); };
    waits.add(look);
    look();
    setTimeout(() => resolve(false), 8_000);
  });
  return { asked, byPage, seen };
}
/** The files the page asks for early: index.html's own list. */
const early = (page) => page.evaluate(() => /var files = \(([^)]*)\)/.exec(document.getElementById("start").textContent)[1].match(/[\w-]+/g));

test("the page asks for the engine and the modules main.js waits for while main.js is on its way, each module once and under the build's stamp", async ({ page, app }) => {
  const { asked, byPage, seen } = scriptsAsked(page);
  const engineAsked = page.waitForRequest(/\/auracle_wasm_bg\.wasm\?v=[0-9a-f]{8,64}$/, { timeout: 8_000 }).then(() => true, () => false);
  let beside = null;
  await page.route(/\/main\.js/, async (route) => {
    beside = [await seen(await early(page)), await engineAsked];
    await route.continue();
  });

  await app.boot({ warmed: false, seen: false, wait: false });
  await app.booted();

  const files = await early(page);
  expect(files).toEqual(expect.arrayContaining(["dom", "words", "taps", "levels"]));
  expect(beside, "every module, and the engine, was asked for while main.js was still on its way").toEqual([true, true]);

  // Every script of the app but the first is asked for under the build's
  // stamp (main.js is named plainly in the page; the site's copy carries its
  // own hash, www/stamppage.py)…
  const unstamped = asked.filter((u) => u !== "/main.js" && !/\?v=[0-9a-f]{8,64}$/.test(u));
  expect(unstamped, "scripts asked for without the build's stamp").toEqual([]);
  // …and once by the page: the faces were drawn by a second copy of faces.js
  // and vessel.js, and the helpers and the rules are what other modules want
  // (ADR-030).
  const twice = files.filter((name) => byPage.filter((n) => n === name).length !== 1);
  expect(twice, "modules the page asked for more than once").toEqual([]);
});

test("what the first screen can do without is asked for once the engine is in, and what the first sound's controls need before", async ({ page, app }) => {
  const NEEDED = ["perform.js", "perform-wirings.json"];
  const CAN_WAIT = ["explain.js", "booth.js", "midi.js", "preset-faces.json"];
  const asked = [];
  let early = null; // of all those, what was asked for before the engine was sent
  let ran;
  // main.js has run to its end: it asks for the voices last, and they for the
  // engine's glue.
  const mainRan = new Promise((resolve) => { ran = resolve; });
  page.on("request", (req) => {
    const name = new URL(req.url()).pathname.slice(1);
    if ([...NEEDED, ...CAN_WAIT].includes(name)) asked.push(name);
    if (name === "pkg/auracle_wasm.js") ran(true);
  });
  await page.route(/\/auracle_wasm_bg\.wasm/, async (route) => {
    if (early === null) {
      const whole = await Promise.race([mainRan, new Promise((resolve) => setTimeout(() => resolve(false), 8_000))]);
      early = whole ? [...new Set(asked)].sort() : ["main.js did not run to its end"];
    }
    await route.continue();
  });

  await app.boot({ warmed: false, seen: false, wait: false });
  await app.booted();
  expect(early).toEqual([...NEEDED].sort());
  await expect.poll(() => CAN_WAIT.filter((name) => !asked.includes(name)), { message: "never asked for" }).toEqual([]);
});

test("the voices don't ask for the engine while the page's own copy is on its way", async ({ page, app }) => {
  // WebKit doesn't join the two, and Safari downloaded a megabyte twice with
  // the veil waiting on both. The voices ask once their processor is in, so
  // the page's copy is held back until it is, and a few turns more.
  await page.addInitScript(() => {
    const add = AudioWorklet.prototype.addModule;
    AudioWorklet.prototype.addModule = function (...args) {
      const done = add.apply(this, args);
      done.then(() => { window.__processorIn = true; });
      return done;
    };
  });
  let asks = 0;
  let meanwhile = null;
  page.on("request", (req) => { if (/\/auracle_wasm_bg\.wasm/.test(req.url())) asks++; });
  await page.route(/\/auracle_wasm_bg\.wasm/, async (route) => {
    if (meanwhile === null) {
      meanwhile = "the voices' processor never came";
      const came = await page.waitForFunction(() => window.__processorIn, null, { timeout: 8_000 }).then(() => true, () => false);
      if (came) for (let i = 0; i < 3; i++) await page.evaluate(() => new Promise((resolve) => setTimeout(resolve)));
      if (came) meanwhile = asks;
    }
    await route.continue();
  });

  await app.boot({ warmed: false, seen: false, wait: false });
  await app.booted();
  expect(meanwhile, "asks for the engine before the first was answered").toBe(1);
  await expect.poll(() => asks, { message: "the voices ask for it once it is in" }).toBeGreaterThan(1);
});
