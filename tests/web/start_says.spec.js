// A start that loses a file never waits for good with nothing said (#789).
//
// A file can be lost in two ways. A connection that is reset is an error the
// browser reports, and index.html's head hears each (#629). One that is never
// answered is no error in any browser: the loading screen said *warming up the
// engine…* for good. So the head counts the seconds in which nothing arrives,
// and after a minute of them the start has failed. And the page's own reload,
// its one retry, can be lost in both ways: the page is then still there, and
// nothing tells it.
//
// The files are the ones a start asks for, read off one that loses none, so
// no list here goes stale. The guard's seconds are the test's to count out
// (`SECONDS`), and every other clock is the page's own: a start that has all
// its files is as quick as ever. When a start is told, and that a slow one
// never is, are apps/web/tests/start-guard.test.mjs's.
const { test, expect, openApp } = require("./fixtures");
const { LOST_LINE, serverAnswers, forgetCutOff } = require("./start_page");

test.afterEach(forgetCutOff);

/** How each file is lost. */
const FAULTS = {
  "reset": (route) => route.abort("connectionreset"),
  "never answered": () => {},
};
/** The files are dealt over this many tests, and each test watches this many
 *  starts at once: a start that says so takes under a second, but there are
 *  some seventy files. */
const PARTS = 3;
const AT_ONCE = 4;
/** The part a file is in, by its name: each test reads the list for itself, and
 *  two lists can differ by a file that came late. */
const partOf = (file) => 1 + ([...file].reduce((sum, c) => sum + c.charCodeAt(0), 0) % PARTS);

/** A request's file, and whose it is: the engine's worker and the renderers
 *  ask for copies of their own. */
const asks = (req) => {
  const by = /\/(worker|farm)\.js/.exec(req.headers().referer || "")?.[1];
  return `${new URL(req.url()).pathname.slice(1)}${by ? ` (${by}.js)` : ""}`;
};
/** In the page, as `window.__start`:
 *  - `outcome()`, what the start has come to: "says so" (on the loading screen,
 *    or in the strip once it is up), "starts" (the voices ready and PERFORM's
 *    controls there), or null for neither yet;
 *  - `pass()`, some of the guard's seconds gone by: a minute in a moment while
 *    main.js waits for its files, and in a second and more once the engine is
 *    starting, which takes time and brings no file. */
const START = (lost) => {
  const { setInterval: set, clearInterval: clear } = window;
  let clock, second;
  window.setInterval = (tick, ...rest) => {
    const id = set.call(window, tick, ...rest);
    if (document.currentScript?.id === "start-guard") [clock, second] = [id, tick];
    return id;
  };
  window.clearInterval = (id) => {
    if (id === clock) second = null;
    clear.call(window, id);
  };
  const text = (at) => document.querySelector(at)?.textContent ?? "";
  window.__start = {
    outcome() {
      if (text("#boot-lost") === lost || text("#alarm:not(.hidden)").includes("Part of Auracle didn’t load.")) return "says so";
      const voices = (window.__aurLog || []).some((m) => m.type === "ready");
      return document.querySelector("#boot.done") && voices && document.querySelector("[data-pad=offer]") ? "starts" : null;
    },
    pass() {
      for (let s = window.__tap.engine ? 5 : 20; s > 0; s--) second?.();
    },
  };
};
/** Open the app on `page`; with `retry`, as the page a failed start has already
 *  loaded once more. Not waited for: the browser holds the page's `load` for a
 *  file on its way. */
async function open(page, { retry = false } = {}) {
  const app = await openApp(page);
  await serverAnswers(page);
  await page.addInitScript(START, LOST_LINE);
  if (retry) await page.addInitScript(() => sessionStorage.setItem("auracle-start-retried", "1"));
  app.boot({ wait: false }).catch(() => {}); // the page closed under it
  return app;
}
/** The app starts, on this page or the one it loads in its place. */
const starts = (page, app) => app.engine((timeout) => page.waitForFunction(() => window.__start?.outcome() === "starts", null, { timeout }));
/** What a start comes to as the guard's seconds go by. */
const comesTo = (page, app) =>
  app.engine((timeout) => page.waitForFunction(() => window.__start?.outcome() || window.__start?.pass(), null, { polling: 100, timeout }), { ms: 30_000 })
    .then((got) => got.jsonValue(), () => "waits, and says nothing");

for (const [how, lose] of Object.entries(FAULTS)) {
  for (let part = 1; part <= PARTS; part++) {
    test(`every file a start asks for, ${how}: the start says so, or starts without it (${part} of ${PARTS})`, async ({ page, newContext, browserName }) => {
      // eslint-disable-next-line playwright/no-skipped-test -- Firefox's own fault, not the app's: see the reason
      test.skip(browserName === "firefox", "Firefox's audio can lock up as pages close beside others that start (1 run in about 27), and every page with it");
      const files = new Set();
      page.on("request", (req) => { if (!req.isNavigationRequest() && req.url().startsWith("http")) files.add(asks(req)); });
      const app = await open(page);
      await starts(page, app);
      await page.close();
      expect([...files]).toEqual(expect.arrayContaining(["style.css", "main.js", "words.js", "words.js (worker.js)", "perform.js"]));

      const left = [...files].filter((file) => partOf(file) === part);
      const came = {};
      await Promise.all(Array.from({ length: AT_ONCE }, async () => {
        for (let file = left.shift(); file; file = left.shift()) {
          const context = await newContext();
          const start = await context.newPage();
          await start.route((url) => url.pathname === `/${file.split(" ")[0]}`, (route) => (asks(route.request()) === file ? lose(route) : route.continue()));
          came[file] = await comesTo(start, await open(start, { retry: true }));
          await context.close();
        }
      }));
      test.info().annotations.push({ type: "came to", description: JSON.stringify(came) });
      expect(Object.keys(came).filter((file) => came[file].startsWith("waits"))).toEqual([]);
    });
  }

  test(`the page's own reload, ${how}: the page still there says so, and RELOAD starts the app`, async ({ page, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- WebKit alone keeps the page
    test.skip(how === "reset" && browserName !== "webkit", "this browser puts a page of its own up in place of one that is reset");
    let loads = 0;
    let gone = true;
    await page.route((url) => url.pathname === "/", (route) => (++loads > 1 && gone ? lose(route) : route.continue()));
    await page.route((url) => url.pathname === "/taste-geom.js", (route) => (gone ? route.abort("connectionreset") : route.continue()));
    // Told by the page itself: Playwright asks a Chromium page nothing while it
    // has somewhere to go.
    const said = [];
    await page.exposeFunction("__said", (...what) => { said.push(what); });
    await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
      const line = document.getElementById("boot-lost");
      new MutationObserver(() => window.__said(line.textContent, document.activeElement.id)).observe(line, { childList: true });
    }));
    const app = await open(page);
    // Five seconds after the reload was asked for, or after the browser said
    // that the page was going.
    await expect.poll(() => said, { timeout: 20_000 }).toEqual([[LOST_LINE, "boot-reload"]]);
    expect(loads).toBe(2);
    gone = false;
    await page.keyboard.press("Enter");
    await starts(page, app);
    expect(loads).toBe(3);
  });
}

// The page's stylesheet holds the rest of the page back, a module holds
// main.js, and the engine holds its worker.
for (const file of ["style.css", "taste-geom.js", "pkg/auracle_wasm_bg.wasm"]) {
  test(`${file} never answered once: the page loads itself again, and the app starts`, async ({ page }) => {
    let loads = 0;
    page.on("request", (req) => { if (req.isNavigationRequest()) loads++; });
    await page.route((url) => url.pathname === `/${file}`, (route) => (loads > 1 ? route.continue() : undefined));
    const app = await open(page);
    await expect(async () => {
      await page.evaluate(() => window.__start.pass());
      expect(loads).toBe(2);
    }).toPass({ timeout: 20_000, intervals: [100] });
    await starts(page, app);
    expect(loads).toBe(2);
    expect(await page.evaluate(() => sessionStorage.length), "the next start has its retry").toBe(0);
  });
}
