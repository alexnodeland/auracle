// The four failure flows the September 2026 audit fixed but never watched,
// and (at the end) the starts that fail: a file the app needs, lost (#629).
//
// Each of the four was implemented against the protocol in apps/web/README.md and gated
// natively where it had a Rust half (`import_session_checked`, `record_*`
// returning `bool`), and each was then shipped without anyone provoking it in
// a browser. These tests do that. Where a failure can be provoked for real it
// is; where it cannot be without a fixture the shipped code does not have, the
// message the worker *would* post is dispatched on the real `Worker` object and
// the test says so in its name. Nothing in apps/web is reached for except
// through the page: the tests get at the engine worker by wrapping `Worker`
// before main.js runs, which is the only way to a handle main.js keeps in a
// module-scoped const.
//
// What is real and what is injected, flow by flow:
//
// - AU-S1 (quarantine): real end to end. IndexedDB is seeded, before any page
//   script runs, with a `{v: 2, session, ui}` record whose session the current
//   `SessionState` cannot deserialise; the engine answers `unparseable`, the
//   worker posts `restore_failed`, main quarantines. The first run of this
//   test found the alert gone by the time boot settled: the `bench` reply for
//   the first patch on the bench called `alarm(null)` on a clean vet and wiped
//   the strip. Fixed in main.js; this test pins it from the quarantine side and
//   AU-S2 from the crash side.
// - AU-S2 (crash): the non-fatal half is real — an `import` with no `json`
//   makes wasm-bindgen throw inside `dispatch`, so the worker's own catch posts
//   `engine_error`. The fatal half is injected: making the shipped binary trap
//   needs a stack-overflow tree that `import_patch` now refuses (AU-S3), so a
//   fatal `engine_error` is dispatched on the worker object exactly as the
//   worker would post it after a `WebAssembly.RuntimeError`.
// - AU-S4 (dropped vote): the duel refusal comes from the real engine — a
//   `record_duel` naming an id the pool does not hold, which is what an evicted
//   side looks like to it — and main rolls back the pick it had counted. The
//   star rollback is injected (`record_stars` has no undo window to race).
// - AU-S9 (profile import): real end to end, through the file input and the
//   download the "replace it" branch takes first.
// - A lost file (#629): real, its requests reset by a route: for good, or for
//   the first load of the page only. Which rule the page follows is a unit
//   test (apps/web/tests/start-guard.test.mjs); these say each file reaches
//   it. The faults that lose no file are real too, in the worker's own run
//   (the fixture's `workerPrefix`) or main.js's: an engine the browser will
//   not run, a script that throws, and a restore or a fill that throws at a
//   place the test chooses, over the shipped engine.
//
// Toasts are asserted through a log of everything that *entered* the lane, not
// through the lane's text: it shows one toast at a time, drops a remark that
// waited more than 9 s, and trims the queue to three, so a plain remark can be
// spent without ever reaching the DOM. Refusals (`urgent`) pre-empt and are
// shown at once; a toast carrying an undo is never trimmed.
//
// The engine worker, the toasts that entered the lane, a request held at the
// worker's door and a reply dispatched as the worker would post it are the
// fixture's tap (`app`), installed before main.js runs; the first-run
// overlays (warm start, tours) are marked seen by its boot, so nothing
// sits over the controls the tests click. AU-S2 says `console.error` on
// purpose (both threads log the deliberate error), so console errors are not
// counted here: an uncaught exception still fails any test.
const { test, expect, goLevel, runCommand, openApp } = require("./fixtures");
const fs = require("fs");
const path = require("path");

const PKG = path.resolve(__dirname, "../../apps/web/pkg/auracle_wasm_bg.wasm");

// The app's own store: database "auracle" v1, object store "kv", key "state".
async function idb(page, op, key, value) {
  return page.evaluate(
    async ({ op, key, value }) => {
      const db = await new Promise((res, rej) => {
        const r = indexedDB.open("auracle", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("kv");
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      try {
        const tx = db.transaction("kv", op === "put" ? "readwrite" : "readonly");
        const st = tx.objectStore("kv");
        const req = op === "get" ? st.get(key) : op === "keys" ? st.getAllKeys() : st.put(value, key);
        return await new Promise((res, rej) => {
          tx.oncomplete = () => res(op === "put" ? true : req.result === undefined ? null : req.result);
          tx.onerror = () => rej(tx.error);
          tx.onabort = () => rej(tx.error);
        });
      } finally {
        db.close();
      }
    },
    { op, key, value },
  );
}

/** The toast lane has shown (or is showing) a toast containing `text`. */
const sawToast = (app, text, timeout = 15_000) => app.toast(text, { timeout });
/** The id of the first bank row on the surface. */
async function firstBankId(page) {
  const id = Number(await page.locator("#bank-list .bank-item[data-id]").first().getAttribute("data-id"));
  expect(id).toBeGreaterThan(0);
  return id;
}
/** Rate the bank's first row from the keyboard, as the list takes it: the
 *  list focused, ↓ to its first row, then the digit. */
async function rateFirstRow(page, stars) {
  await page.locator("#bank-list").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press(String(stars));
}

/** Boot seeded, the overlays seen (the fixture's `app.boot`), after `seed`
 *  (a saved record) is written where the app reads its save. */
async function boot(page, app, { seed } = {}) {
  expect(fs.existsSync(PKG), `no built engine at ${PKG} — run \`make wasm\` first`).toBe(true);
  if (seed) {
    // Same origin, no scripts: a place to write IndexedDB before the app's
    // first read of it, with no race against `idbGet("state")` at boot.
    await page.route("**/__seed", (route) =>
      route.fulfill({ contentType: "text/html", body: "<!doctype html><title>seed</title>" }),
    );
    await page.goto("/__seed");
    await idb(page, "put", "state", seed);
  }
  await app.boot({ wait: false });
  await app.engine((timeout) => page.waitForFunction(
    () => window.__aur && typeof window.__aur.getLive === "function" && window.__aur.getLive() != null,
    null,
    { timeout },
  ), { ms: 60_000 });
  await app.booted();
}

const alarmOf = (page) => page.locator("#alarm[role=alert]");

// Safari writes this line in its console for every request a page cuts off by
// reloading or being left, and Playwright hands it over as a page error. It is
// the browser's word, not an exception: the app has caught each. Anything else
// still fails the test.
test.afterEach(({ browserName, pageErrors }) => {
  if (browserName !== "webkit") return;
  pageErrors.splice(0, pageErrors.length, ...pageErrors.filter((e) => !/ due to access control checks\.$/.test(e)));
});

test("AU-S1: a save this build cannot parse is quarantined, not overwritten, until 'start fresh'", async ({ page, app }) => {
  // `SessionState` requires `profile`, `bank`, `lineage`, `generation`; a
  // string where an object should be is what a record from a newer build, or
  // one corrupt tree, looks like to serde.
  const seed = {
    v: 2,
    session: JSON.stringify({ profile: "written by a build this one is older than", bank: 3 }),
    ui: { stars: [], cut: [], probe: "seeded-by-test" },
  };
  await boot(page, app, { seed });
  // Boot puts a patch on the bench; its `bench` reply used to wipe the strip.
  await expect.poll(() => app.count("bench")).toBeGreaterThan(0);

  // The pinned condition, tagged so a later save cannot wipe it.
  const alarm = alarmOf(page);
  await expect(alarm).not.toHaveClass(/\bhidden\b/);
  await expect(alarm).toContainText("couldn’t read your saved session");
  await expect(alarm).toContainText("state-quarantine-");
  expect(await alarm.getAttribute("data-tag")).toBe("quarantine");

  // The copy exists, holds the record byte for byte, and `state` is untouched.
  const quarantineKeys = (await idb(page, "keys")).filter((k) => String(k).startsWith("state-quarantine-"));
  expect(quarantineKeys).toHaveLength(1);
  expect(await idb(page, "get", quarantineKeys[0])).toEqual(seed);
  expect(await idb(page, "get", "state")).toEqual(seed);

  // Give autosave every reason to fire: a real vote, which schedules one, and
  // the engine's `saved` reply itself, which is the only thing that writes.
  // Then outwait the 2.5 s debounce: nothing may land.
  await rateFirstRow(page, 3);
  await app.inject({ type: "saved", json: JSON.stringify({ probe: "must-not-land" }) });
  await app.quiet(4_000);
  expect(await idb(page, "get", "state")).toEqual(seed);
  expect(await idb(page, "get", "state-prev")).toBeNull();
  await expect(alarm).not.toHaveClass(/\bhidden\b/);

  // "start fresh" re-enables saving; the next save writes a fresh v2 record,
  // keeps the boot record as `state-prev`, and leaves the quarantine where it is.
  await alarm.getByRole("button", { name: "start fresh" }).click();
  await expect(alarm).toHaveClass(/\bhidden\b/);
  await expect
    .poll(async () => {
      const s = await idb(page, "get", "state");
      return s && s.ui && s.ui.probe !== "seeded-by-test" ? s.v : null;
    }, { timeout: 15_000 })
    .toBe(2);
  const fresh = await idb(page, "get", "state");
  expect(typeof fresh.session).toBe("string");
  expect(Array.isArray(JSON.parse(fresh.session).bank)).toBe(true);
  expect(await idb(page, "get", "state-prev")).toEqual(seed);
  expect(await idb(page, "get", quarantineKeys[0])).toEqual(seed);
});

test("AU-S2: a request that throws is released and reported; a fatal error pins the alarm and stops saves (fatal half injected)", async ({ page, app }) => {
  await boot(page, app);

  // Real: `import` without `json` makes wasm-bindgen throw inside `dispatch`.
  // The worker's catch answers `engine_error`, non-fatal; main toasts and the
  // engine stays alive.
  await app.post({ type: "import" });
  await sawToast(app, "The engine couldn’t finish “import”");
  // eslint-disable-next-line playwright/no-useless-await -- app.last is the tap's (a promise), not Locator.last()
  const err = await app.last("engine_error");
  expect(err.request).toBe("import");
  expect(err.fatal).toBe(false);
  await expect(alarmOf(page)).toHaveClass(/\bhidden\b/);
  const calBefore = await app.count("calibration");
  await app.post({ type: "calibration" });
  await expect.poll(() => app.count("calibration")).toBeGreaterThan(calBefore);

  // Injected: what the worker posts after a wasm trap inside `refine`. The
  // evolve button is held by the real request and must be released by this
  // reply, synchronously, before the real `refined` could ever arrive: in
  // the click's own task, through the tap's own inject.
  const evolve = await page.evaluate(() => {
    const btn = document.getElementById("evolve-btn");
    btn.click(); // sends a real `refine`; the button is now held by it
    const held = btn.disabled;
    window.__tap.inject({ type: "engine_error", request: "refine", id: null, message: "RuntimeError: unreachable", fatal: true });
    return { held, releasedNow: !btn.disabled, label: btn.textContent };
  });
  expect(evolve.held).toBe(true);
  expect(evolve.releasedNow).toBe(true);
  expect(evolve.label).toBe("evolve pool");

  const alarm = alarmOf(page);
  await expect(alarm).not.toHaveClass(/\bhidden\b/);
  await expect(alarm).toContainText(/engine crashed/i);
  await expect(alarm).toContainText(/reload/i);
  expect(await alarm.getAttribute("data-tag")).toBe("crash");
  await expect(alarm.getByRole("button", { name: "reload" })).toBeVisible();

  // Saves are blocked: the engine's `saved` reply — the one write path — lands
  // nothing, over a window that outlasts the 2.5 s debounce.
  const stateAtCrash = await idb(page, "get", "state");
  await app.inject({ type: "saved", json: JSON.stringify({ probe: "must-not-land" }) });
  await app.quiet(3_500);
  expect(await idb(page, "get", "state")).toEqual(stateAtCrash);

  // The strip survives the next `bench` reply (a real one: the worker is only
  // crashed in main's eyes). Its handler used to `alarm(null)` on every clean
  // vet, which wiped whatever condition was pinned.
  const benches = await app.count("bench");
  await app.post({ type: "edit_begin", id: await firstBankId(page) });
  await expect.poll(() => app.count("bench")).toBeGreaterThan(benches);
  await expect(alarm).toContainText(/engine crashed/i);
  expect(await alarm.getAttribute("data-tag")).toBe("crash");

  // The other two routes into `engineCrashed` reach the same strip, once.
  await page.evaluate(() => window.__tap.engine.dispatchEvent(new ErrorEvent("error", { message: "boom" })));
  await page.evaluate(() => window.__tap.engine.dispatchEvent(new MessageEvent("messageerror")));
  expect(await alarm.locator(".al-msg").count()).toBe(1);
  await expect(alarm).toContainText(/engine crashed/i);

  // The deliberate error is console.error'd by both threads (not counted:
  // `consoleErrors` is off); an uncaught exception on the page would be a
  // different finding, and fails the test by itself.
});

test("AU-S4: a vote the engine did not take is reported and rolled back (duel real, star reply injected)", async ({ page, app }) => {
  await boot(page, app);
  // A pair the engine dealt: two sounds in the pool.
  const { pair } = await app.reply("duel", { where: { pair: true } });
  await goLevel(page, "evolve");
  const chooseA = page.locator("#choose-a");
  await expect(chooseA).toBeEnabled();

  const pips = page.locator("#teach-pips");
  const duelCount = page.locator("#duel-count");
  const pipsBefore = await pips.innerHTML();
  const observationsBefore = Number(await duelCount.textContent());

  // A real pick: counted toward the next refit at once, sent to the engine
  // after the 7 s undo window. Its vote is held at the worker's door until the
  // refusal below has landed, so the log has not seen it, however slow the
  // machine (the refusal used to have to land inside the window, timed):
  // every `record_duel` main sends (numbered), not the one posted here.
  await app.holdRequests({ type: "record_duel", rid: true });
  const picked = await app.now();
  await chooseA.click();
  expect(await pips.innerHTML()).not.toBe(pipsBefore);

  // The refusal, from the real engine and the real worker: a duel whose side
  // has left the pool. Main must undo what `choose()` did and say so. Posted
  // right behind the pick's own `duel_pred`/`duel`, so it is answered inside
  // the undo window on any machine but the slowest; how long it took is a
  // budget (ADR-022).
  await app.post({ type: "record_duel", a: pair[0], b: 4_000_000_000, choseA: true });
  // `recorded` false, not absent: a status that says nothing of a vote is not this one.
  const dropped = await app.reply("status", { where: (r) => r.recorded === false, after: picked });
  app.budget("a pick → the engine's refusal of another vote", dropped._at - picked, 6_000);
  expect(dropped.pred).toBeNull(); // a forecast for an untaken vote is not scored
  expect(dropped.ratings).toBeNull(); // and the ratings it did not move are not posted
  expect(dropped.vote).toEqual({ kind: "duel", a: pair[0], b: 4_000_000_000 });
  expect(dropped.status.observations).toBe(observationsBefore); // the log never saw it
  expect(await pips.innerHTML()).toBe(pipsBefore);
  await sawToast(app, "was replaced, so the", 2_000); // urgent: shown at once
  await sawToast(app, "the pick wasn’t recorded", 2_000);
  await sawToast(app, "Picked "); // the pick's own toast carries the undo, so it is never trimmed
  // The real vote goes on to the engine, as it would have.
  await app.releaseRequests();

  // Stars: a real optimistic rating on a bank row, then the reply the worker
  // posts when `record_stars` answers false, carrying `prev`. The lit star must
  // go back to what the bank showed before.
  const id = await firstBankId(page);
  const row = page.locator(`#bank-list .bank-item[data-id="${id}"]`);
  // The row's ★ says whether it is rated; 3 rates it from the keyboard.
  const star = () => row.locator(".bi-star");
  expect(await star().getAttribute("aria-pressed")).toBe("false");
  await rateFirstRow(page, 3);
  await expect(star()).toHaveAttribute("aria-pressed", "true");
  // eslint-disable-next-line playwright/no-useless-await -- app.last is the tap's (a promise), not Locator.last()
  const { status } = await app.last("status");
  await app.inject({
    type: "status",
    status,
    recorded: false,
    vote: { kind: "stars", id, rating: 3, prev: 0 },
  });
  await sawToast(app, "the rating wasn’t recorded", 2_000);
  expect(await star().getAttribute("aria-pressed")).toBe("false");
  expect(await row.locator(".star.lit").count()).toBe(0);
});

test("AU-S9: importing a profile over an existing log asks first, and exports the current one before replacing it", async ({ page, app }) => {
  await boot(page, app);
  // A pair the engine dealt: two sounds in the pool.
  const { pair } = await app.reply("duel", { where: { pair: true } });
  const duelCount = page.locator("#duel-count");

  // One real observation, then a profile exported at that point.
  await app.post({ type: "record_duel", a: pair[0], b: pair[1], choseA: true });
  await expect(duelCount).toHaveText("1");
  const [export1] = await Promise.all([
    page.waitForEvent("download"),
    runCommand(page, "Download your taste"),
  ]);
  expect(export1.suggestedFilename()).toBe("auracle-profile.json");
  const profileAtOne = fs.readFileSync(await export1.path(), "utf8");
  expect(JSON.parse(profileAtOne).log.observations).toHaveLength(1);

  // A second observation: the log on the machine is now ahead of the file.
  await app.post({ type: "record_duel", a: pair[0], b: pair[1], choseA: false });
  await expect(duelCount).toHaveText("2");

  const file = { name: "someone-elses-profile.json", mimeType: "application/json", buffer: Buffer.from(profileAtOne) };
  const alarm = alarmOf(page);

  // "keep mine": nothing is sent, nothing is exported, the log stands.
  await page.locator("#import-input").setInputFiles(file);
  await expect(alarm).not.toHaveClass(/\bhidden\b/);
  await expect(alarm).toContainText("Replace your taste with someone-elses-profile.json?");
  await expect(alarm).toContainText("Your 2 picks");
  await alarm.getByRole("button", { name: "keep mine" }).click();
  await expect(alarm).toHaveClass(/\bhidden\b/);
  await app.quiet();
  // eslint-disable-next-line playwright/prefer-to-have-count -- app.count is the tap's count, not a locator's
  expect(await app.count("imported")).toBe(0);
  // eslint-disable-next-line playwright/prefer-to-have-count -- app.count is the tap's count, not a locator's
  expect(await app.count("exported")).toBe(1);
  await expect(duelCount).toHaveText("2");

  // "replace it": the current profile downloads first, under the name that
  // says what it is and holding the two observations; then the file's one
  // observation is the log.
  await page.locator("#import-input").setInputFiles(file);
  await expect(alarm).toContainText("Replace your taste");
  const [safetyCopy] = await Promise.all([
    page.waitForEvent("download"),
    alarm.getByRole("button", { name: "replace it" }).click(),
  ]);
  expect(safetyCopy.suggestedFilename()).toBe("auracle-profile-before-import.json");
  const before = JSON.parse(fs.readFileSync(await safetyCopy.path(), "utf8"));
  expect(before.log.observations).toHaveLength(2);
  await expect(alarm).toHaveClass(/\bhidden\b/);
  // eslint-disable-next-line playwright/no-useless-await -- app.last is the tap's (a promise), not Locator.last()
  await expect.poll(async () => (await app.last("imported"))?.ok).toBe(true);
  await expect(duelCount).toHaveText("1");
});

// ---------- a start that fails (#629) ----------
// A file the app needs is lost as it starts. The page is loaded once more by
// itself, which asks for every file again; if that fails too, the boot veil
// says so and offers RELOAD.
const LOST_LINE = "Auracle didn’t load. Check your connection, then reload.";
// The third is a request kept from the engine. With PERFORM lost the engine
// is well, and whether it came up before the loss was heard would be a race:
// it is kept from starting, so the veil is up. The fourth is whose request is
// lost, where the page and the engine's worker both ask for the file.
const NEEDED = [
  ["the page's own script", /\/main\.js$/],
  ["the stylesheet", /\/style\.css$/],
  ["the parts' stylesheet", /\/parts\.css$/],
  ["a module", /\/taste-geom\.js$/],
  ["the engine's worker", /\/worker\.js$/],
  ["the engine", /\/auracle_wasm_bg\.wasm$/],
  ["the engine worker's words.js", /\/words\.js$/, [], /\/worker\.js/],
  ["PERFORM", /\/perform\.js$/, ["init"]],
];

/** Reset every request for `file` while `when(loads)` holds, `loads` being how
 *  many times the app's page has been asked for; of a script `from`, only
 *  those it makes (a module's import names it as the referrer). */
async function lose(page, file, when = () => true, from = null) {
  const app = { loads: 0, lost: 0 };
  page.on("request", (req) => {
    if (req.isNavigationRequest() && new URL(req.url()).pathname === "/") app.loads++;
  });
  await page.route((url) => file.test(url.pathname), (route) => {
    if (!when(app.loads) || (from && !from.test(route.request().headers().referer || ""))) return route.continue();
    app.lost++;
    return route.abort("connectionreset");
  });
  return app;
}
/** Before it reloads itself the page asks whether its server still answers (a
 *  HEAD of its own address, a second at most). Answered here in the page, at
 *  once: on a busy runner the real answer can be late, and the page then says
 *  so on its first failure, with no second load to count. A late answer, and
 *  none, are start-guard.test.mjs's. */
const serverAnswers = (page) => page.addInitScript(() => {
  const real = window.fetch;
  window.fetch = (what, how) => (how?.method === "HEAD" ? Promise.resolve(new Response(null, { status: 200 })) : real.call(window, what, how));
});
const veil = (page) => page.locator("#boot");
const reloadOf = (page) => veil(page).getByRole("button", { name: "reload" });
/** What is painted where the message and RELOAD are: their own ids, with
 *  nothing over them. The rest of the page is inert, and a hit test passes
 *  over what is inert though it is painted, so it is made to answer first
 *  (the last thing a test does with its page). */
const paintedThere = (page) => page.evaluate(() => {
  for (const el of document.querySelectorAll("[inert]")) el.inert = false;
  return ["boot-lost", "boot-reload"].map((id) => {
    const r = document.getElementById(id).getBoundingClientRect();
    return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.id;
  });
});

for (const [what, file, kept = [], from] of NEEDED) {
  test(`a start with ${what} lost says so once on the loading screen, with RELOAD, and leaves the saved session as it was`, async ({ page, app }) => {
    const saved = { v: 2, session: JSON.stringify({ probe: "a session" }), ui: { stars: [], cut: [], probe: "seeded-by-test" } };
    // Before any page is open: made on one, it would hold on that page alone.
    await app.stall(...kept);
    await page.route("**/__seed", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>seed</title>" }));
    await page.goto("/__seed");
    await idb(page, "put", "state", saved);
    const seen = await lose(page, file, undefined, from);
    await serverAnswers(page);
    await app.boot({ wait: false });

    // In a live region, so it is read out; and RELOAD has the focus.
    await expect(veil(page).getByRole("alert")).toHaveText(LOST_LINE);
    await expect(reloadOf(page)).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.__tap.stalled.map((m) => m.type)), { message: "kept from the engine" }).toEqual(kept);
    // One message: nothing else says what the wait was, or that it crashed.
    await expect(page.locator("#boot-status")).toBeHidden();
    await expect(page.locator("#boot-sub")).toBeHidden();
    await expect(alarmOf(page)).toHaveClass(/\bhidden\b/);

    // It stays there: the page asked for itself twice, and never again, and
    // the veil never lifts. Longer than a save's 2.5 s debounce, and nothing
    // was written.
    await app.quiet(3_500);
    expect(seen.loads).toBe(2);
    expect(seen.lost).toBeGreaterThan(1);
    await expect(veil(page)).not.toHaveClass(/\bdone\b/);
    // Nothing goes on behind it: no renderer is left with no engine to ask it.
    expect(page.workers().filter((w) => w.url().includes("/farm.js"))).toHaveLength(0);
    expect(await idb(page, "keys")).toEqual(["state"]);
    expect(await idb(page, "get", "state")).toEqual(saved);
    // Behind the veil there is nothing to reach. No key opens anything (⌘K's
    // list came up over the message, where main.js was alive to open it), and
    // Tab has RELOAD and the browser's own controls.
    for (const key of ["Meta+k", "Control+k", "?"]) {
      await page.keyboard.press(key);
      await expect(page.locator('[aria-modal="true"]').filter({ visible: true }), `${key} opened something`).toHaveCount(0);
    }
    await expect(reloadOf(page)).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.locator("body > :not(#boot) :focus")).toHaveCount(0);
    await expect(page.locator("#boot-lost")).toBeInViewport();
    expect(await paintedThere(page)).toEqual(["boot-lost", "boot-reload"]);
  });
}

test("with the stylesheet lost the message is all there is to read", async ({ page, app }) => {
  // With no styles the whole page was laid out one part under another, the
  // veil last: every menu, dialog and tour, all of it dead.
  await lose(page, /\/style\.css$/);
  await serverAnswers(page);
  await app.boot({ wait: false });
  await expect(veil(page).getByRole("alert")).toHaveText(LOST_LINE);
  // (The overlay the wires are drawn on is empty.)
  await expect(page.locator("body > :not(#boot, #wire-overlay)").filter({ visible: true })).toHaveCount(0);
  await expect(page.locator("#boot-lost")).toBeInViewport();
  await expect(reloadOf(page)).toBeInViewport();
  await expect(page.locator("#boot-status")).toBeHidden();
  await expect(page.locator("#boot-sub")).toBeHidden();
});

for (const [what, file, , from] of NEEDED.filter(([what]) => !["the page's own script", "PERFORM"].includes(what))) {
  test(`${what} lost once is asked for again by itself, and the app starts`, async ({ page, app }) => {
    // The question itself, which `serverAnswers` keeps from the server.
    expect((await page.request.head("/")).ok()).toBe(true);
    const seen = await lose(page, file, (loads) => loads < 2, from);
    await serverAnswers(page);
    await app.boot({ wait: false });
    await app.booted();
    expect(seen.lost).toBeGreaterThan(0);
    expect(seen.loads).toBe(2);
    await expect(alarmOf(page)).toHaveClass(/\bhidden\b/);
    // The tab owes nothing: the next start that fails has a retry too.
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
  });
}

for (const [what, file] of NEEDED.filter(([what]) => ["a module", "the engine"].includes(what))) test(`${what} whose first request alone is lost is asked for again, and the start says nothing`, async ({ page, app }) => {
  // The first is index.html's, made early. Lost, it is main.js's import that
  // asks for a module again, in place or on a page loaded once more, and the
  // workers for the engine.
  let first = true;
  const seen = await lose(page, file, () => first && !(first = false));
  await serverAnswers(page);
  await app.boot({ wait: false });
  await app.booted();
  expect(seen.lost).toBe(1);
  expect(seen.loads).toBeLessThanOrEqual(2);
  await expect(page.locator("#boot-lost")).toHaveText("");
  await expect(alarmOf(page)).toHaveClass(/\bhidden\b/);
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
});

test("with the server gone, a failed start stays on the loading screen, and RELOAD starts the app from the keyboard once it is back", async ({ page, app }) => {
  let gone = true;
  const seen = await lose(page, /\/taste-geom\.js$/, () => gone);
  // The page's own address, asked for again: gone too.
  await page.route((url) => url.pathname === "/", (route) =>
    gone && route.request().method() === "HEAD" ? route.abort("connectionrefused") : route.continue());
  await app.boot({ wait: false });
  await expect(veil(page).getByRole("alert")).toHaveText(LOST_LINE);
  expect(seen.loads).toBe(1);
  gone = false;
  await expect(reloadOf(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await app.booted();
  expect(seen.loads).toBe(2);
});

test("⌘K's list open as the start fails is not over the message, nor over RELOAD", async ({ page, app }) => {
  // The list is over everything at a level, and the message is under it: a
  // dead list, with RELOAD behind it.
  await app.stall("init"); // the veil is up until PERFORM is lost
  await page.route((url) => url.pathname === "/", (route) => // no server: said at the first failure
    route.request().method() === "HEAD" ? route.abort("connectionrefused") : route.continue());
  let open;
  const listOpen = new Promise((resolve) => { open = resolve; });
  await page.route((url) => url.pathname === "/perform.js", async (route) => {
    await listOpen;
    await route.abort("connectionreset");
  });
  // Not waited for: Firefox holds the page's `load` for a file on its way.
  const loading = app.boot({ wait: false });
  await expect(veil(page)).toBeVisible();
  await app.stalled(); // main.js has run: the list can open
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.locator("#cmdk")).toBeVisible();
  open();
  await loading;
  await expect(veil(page).getByRole("alert")).toHaveText(LOST_LINE);
  await expect(reloadOf(page)).toBeFocused();
  expect(await paintedThere(page)).toEqual(["boot-lost", "boot-reload"]);
});

test("a start without explain.js, MIDI or booth mode is a start: PERFORM has its controls measured, and nothing is said", async ({ page, app }) => {
  // None is needed to play. PERFORM used to wait for explain.js before it was
  // told it is on screen, so with that lost its controls were never measured.
  const seen = await lose(page, /\/(explain|midi|booth)\.js$/);
  await app.boot();
  await app.engine((timeout) => expect.poll(() => app.sentCount("perform_wire"), { timeout, message: "PERFORM has the sound in hand measured" }).toBeGreaterThan(0), { ms: 30_000 });
  await app.quiet();
  expect(seen.lost).toBeGreaterThan(2);
  expect(seen.loads).toBe(1);
  await expect(alarmOf(page)).toHaveClass(/\bhidden\b/);
});

test("the voices lost once the app is up: the strip says so, and nothing is reloaded under your hands", async ({ page, app }) => {
  // live-audio.js is on its way until the veil is down, and then lost.
  let up;
  const veilDown = new Promise((resolve) => { up = resolve; });
  const seen = await lose(page, /\/nothing$/);
  await page.route((url) => url.pathname === "/live-audio.js", async (route) => {
    await veilDown;
    await route.abort("connectionreset");
  });
  // Not waited for: Firefox holds the page's `load` for a file on its way.
  const loading = app.boot({ wait: false });
  await app.booted();
  up();
  await loading;
  const alarm = alarmOf(page);
  await expect(alarm).toContainText("Part of Auracle didn’t load. Check your connection, then reload.");
  await expect(alarm.getByRole("button", { name: "reload" })).toBeVisible();
  await app.quiet();
  expect(seen.loads).toBe(1);
  await expect(veil(page)).toHaveClass(/\bdone\b/);
});

test("a page left while the server is being asked for it goes where the player asked", async ({ page, app }) => {
  // The first failure asks the server for the page before it reloads. Leaving
  // in that moment was undone by the reload.
  await lose(page, /\/taste-geom\.js$/);
  let asked;
  const beingAsked = new Promise((resolve) => { asked = resolve; });
  let left;
  const leaving = new Promise((resolve) => { left = resolve; });
  let back = 0;
  await page.route((url) => url.pathname === "/", async (route) => {
    if (route.request().method() !== "HEAD") {
      back++;
      return route.continue();
    }
    asked();
    await leaving;
    return route.continue().catch(() => {}); // a browser may have dropped it as the page went
  });
  // The page asked for is slow to come, so this one is still here to be wrong.
  await page.route("**/elsewhere", async (route) => {
    left();
    await app.quiet(1_500);
    await route.fulfill({ contentType: "text/html", body: "<!doctype html><title>elsewhere</title>" });
  });
  await app.boot({ wait: false });
  await beingAsked;
  await page.evaluate(() => { location.href = "/elsewhere"; });
  await expect(page).toHaveTitle("elsewhere");
  expect(new URL(page.url()).pathname).toBe("/elsewhere");
  expect(back, "the app's page was loaded once").toBe(1);
});

test("main.js stopping part way says so on the loading screen, and the engine coming up behind it neither lifts it nor opens the warm start over it", async ({ page, app }) => {
  // Its worker is up by then, and says `playable` a second or so later: the
  // veil lifted on an app with nothing working in it. On a first visit, as
  // here, the warm start opened over the message half a second after that.
  await page.route((url) => url.pathname === "/main.js", async (route) => {
    const got = await route.fetch();
    await route.fulfill({ response: got, body: `${await got.text()}\nthrow new Error("stopped part way");\n` });
  });
  const seen = await lose(page, /\/nothing$/);
  await serverAnswers(page);
  await app.boot({ wait: false, warmed: false, seen: false });
  await expect(veil(page).getByRole("alert")).toHaveText(LOST_LINE);
  expect(seen.loads).toBe(2);
  await app.reply("playable");
  await app.quiet();
  await expect(page.locator("#warmstart")).toBeHidden();
  await expect(veil(page)).not.toHaveClass(/\bdone\b/);
  await expect(veil(page).getByRole("alert")).toHaveText(LOST_LINE);
  await expect(reloadOf(page)).toBeFocused();
  expect(seen.loads).toBe(2);
  expect(await paintedThere(page)).toEqual(["boot-lost", "boot-reload"]);
});

// No file is lost here, and the connection has nothing to do with it: the
// strip names what went wrong, and the page does not load again.
for (const [what, fault, said] of [
  [
    "an engine the browser will not run",
    `for (const how of ["compile", "compileStreaming", "instantiate", "instantiateStreaming"]) {
       WebAssembly[how] = async () => { throw new WebAssembly.CompileError("code generation disallowed"); };
     }\n`,
    "The audio engine failed to start: code generation disallowed",
  ],
  ["a worker that stops at a fault of its own", 'throw new Error("a fault in the worker");\n', "The engine crashed: reload to continue"],
]) {
  test(`${what} is named in the strip, with no word of the connection`, async ({ page, app, pageErrors }) => {
    const seen = await lose(page, /\/nothing$/);
    // With no renderers the page compiles nothing to share: the worker does.
    await app.boot({ wait: false, query: "?farm=0", workerPrefix: fault });
    await app.engine((timeout) => expect(alarmOf(page)).toContainText(said, { timeout }));
    await expect(alarmOf(page)).not.toContainText("connection");
    await expect(alarmOf(page).getByRole("button", { name: "reload" })).toBeVisible();
    await expect(veil(page)).toHaveClass(/\bdone\b/);
    await expect(page.locator("#boot-lost")).toHaveText("");
    await app.quiet();
    expect(seen.loads).toBe(1);
    // A worker's own error is the page's too in some browsers: this one, on
    // purpose, and no other.
    expect(pageErrors.filter((e) => !e.includes("a fault in the worker"))).toEqual([]);
    pageErrors.length = 0;
  });
}

/** Code for the engine worker that makes its boot throw, once, at the message
 *  `when` (an expression of `m`) describes, in place of posting it: an
 *  ordinary error, the engine itself unharmed. */
const throwAt = (when, before = "", error = 'new Error("a fault on purpose")') => `{
  const post = self.postMessage.bind(self);
  self.postMessage = (m, ...rest) => {
    if (!(${when})) return post(m, ...rest);
    self.postMessage = post;
    ${before}
    throw ${error};
  };
}\n`;
/** The same as a trap in the engine: a `RuntimeError`, and every call of the
 *  engine after it throws what wasm-bindgen says of one that trapped. */
const trapAt = (when) => throwAt(when,
  'engine = new Proxy({}, { get: () => () => { throw new Error("recursive use of an object detected"); } });',
  'new WebAssembly.RuntimeError("unreachable")');
const msgOf = (page) => alarmOf(page).locator(".al-msg");
/** A wait on the engine (`app.engine`): the strip says `text`. */
const stripSays = (page, text) => (timeout) => expect(msgOf(page)).toHaveText(text, { timeout });
/** The same for a save refused with no storage left, which is known once the
 *  engine has handed over the session. */
const saysFull = (page) => (timeout) => expect(msgOf(page)).toContainText("storage is full", { timeout });
const NOT_SAVED = "Your session is as it was last saved, and nothing since then is being written.";
/** On the farm a trap is the worker's own uncaught error, and so is each render
 *  that lands after it, on an engine that is gone; some browsers hand the page
 *  those too. Those, and no other. */
function trapsOnly(pageErrors) {
  expect(pageErrors.filter((e) => !/unreachable|recursive use/.test(e))).toEqual([]);
  pageErrors.length = 0;
}
const savedState = (page) => idb(page, "get", "state");
const bankOf = (record) => (record ? JSON.parse(record.session).bank.length : 0);
const picksIn = (record) => (record ? JSON.parse(record.session).profile.log.observations.length : 0);
const pinsIn = (record) => (record ? JSON.parse(record.session).bank.filter((e) => e.pinned).length : 0);
/** What the browser tells a page that is being hidden or closed: save now. */
const pageHides = (page) => page.evaluate(() => { window.dispatchEvent(new Event("pagehide")); });

for (const [how, query] of [["", "?farm=0"], [" on the farm", ""]]) test(`a restore that fails part way${how} saves nothing over the session it was bringing back`, async ({ page, context, app }) => {
  await app.boot({ query: "?farm=0" });
  await app.filled();
  await pageHides(page);
  await app.engine((timeout) => expect.poll(async () => !!(await savedState(page)), { timeout }).toBe(true));
  await page.close(); // it writes nothing more

  // The next visit, whose restore throws with three sounds back. The record
  // it starts from is read first, at an address that runs nothing.
  const next = await context.newPage();
  await next.route("**/__seed", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>seed</title>" }));
  await next.goto("/__seed");
  const whole = await savedState(next);
  expect(bankOf(whole)).toBeGreaterThan(3);
  const again = await openApp(next);
  await again.boot({ wait: false, query, workerPrefix: throwAt('m.type === "fill_progress" && m.stage === 0 && m.pool >= 3') });
  await again.engine(stripSays(next, `The audio engine failed to start: a fault on purpose. ${NOT_SAVED}`));
  // The veil is down and the engine answers: asked to save, it would hand
  // over the three.
  await expect(veil(next)).toHaveClass(/\bdone\b/);
  await pageHides(next);
  await again.quiet(3_500); // longer than a save's 2.5 s debounce
  const after = await savedState(next);
  expect(bankOf(after)).toBe(bankOf(whole));
  expect(after).toEqual(whole);
});

// The fill throws part way, at its first word after the app is up: by the
// worker's own flag for that, since the farm can bring a dozen sounds at once.
const FILL_STOPS = throwAt('m.type === "fill_progress" && playableSaid');
const POOL_STOPPED = "The pool stopped filling.";

test("a fill that fails once the app is up says that the pool stopped filling, and what still works: a pick made after it is kept", async ({ page, app }) => {
  const said = [];
  page.on("console", (m) => { if (m.type() === "error") said.push(m.text()); });
  await app.boot({ workerPrefix: FILL_STOPS });
  await app.engine(stripSays(page, `${POOL_STOPPED} You can still play, pick and save.`));
  await expect(alarmOf(page).getByRole("button", { name: "reload" })).toBeVisible();
  // What went wrong is the console's, for a report.
  await expect.poll(() => said.join("\n")).toContain("the pool stopped filling: a fault on purpose");
  // No sound is said to be on its way, and every one that joined is listed.
  await expect(page.locator("#bank-count")).toHaveText("");
  await idb(page, "put", "state", null); // the next save is one made now
  await pageHides(page);
  await app.engine((timeout) => expect.poll(async () => bankOf(await savedState(page)), { timeout }).toBeGreaterThan(7));
  const joined = bankOf(await savedState(page));
  expect(joined).toBeLessThan(40);
  await expect(page.locator("#bank-list .bank-item[data-id]")).toHaveCount(joined);
  expect(picksIn(await savedState(page))).toBe(0);
  await goLevel(page, "evolve");
  const pick = page.locator("#choose-a");
  await app.engine((timeout) => expect(pick).toBeEnabled({ timeout }));
  await pick.click();
  // The pick's undo window, then the save's debounce.
  await app.engine((timeout) => expect.poll(async () => picksIn(await savedState(page)), { timeout }).toBeGreaterThan(0));
});

test("a fill that fails as it ends says the same, over a whole pool", async ({ page, app }) => {
  await app.boot({ workerPrefix: throwAt('m.type === "filled"') });
  await app.engine(stripSays(page, `${POOL_STOPPED} You can still play, pick and save.`));
  await app.poolRows();
  await expect(page.locator("#bank-count")).toHaveText("");
});

// On the farm the first word of it may be the next render's to land.
for (const [how, query, why] of [["", "?farm=0", "unreachable"], [" on the farm", "", "(unreachable|recursive use of an object detected)"]]) test(`a fill that takes the engine with it${how} is a crash, once the app is up: it did start, and nothing more is saved`, async ({ page, app, pageErrors }) => {
  await app.boot({ query, workerPrefix: trapAt('m.type === "fill_progress" && playableSaid') });
  await app.engine(stripSays(page, new RegExp(`^The engine crashed: reload to continue\\. Your session is as it was last saved, and nothing since then is being written \\(.*${why}\\)\\.$`)));
  await idb(page, "put", "state", { v: 2, session: "as it was" });
  await savesNothingOver(page, app, { v: 2, session: "as it was" });
  trapsOnly(pageErrors);
});

test("while a save is failing the strip stays the save's, and says the pool stopped filling once one lands", async ({ page, app }) => {
  await app.boot();
  await app.filled();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    window.__full = true;
    IDBObjectStore.prototype.put = function (...a) {
      if (window.__full) throw new DOMException("full", "QuotaExceededError");
      return put.apply(this, a);
    };
  });
  await pageHides(page);
  await app.engine(saysFull(page));
  await app.inject({ type: "boot_failed", error: "a fault on purpose", lost: false, filling: true });
  await app.quiet(500);
  await expect(msgOf(page), "saving is not said to work").toContainText("storage is full");
  await roomAndTryAgain(page, app);
  await app.engine(stripSays(page, `${POOL_STOPPED} You can still play, pick and save.`));
});

// ---------- while nothing is being saved, the strip says so ----------
/** A record this build cannot read. */
const UNREADABLE = { v: 2, session: JSON.stringify({ profile: "written by a build this one is older than", bank: 3 }), ui: { stars: [], cut: [], probe: "seeded-by-test" } };
/** `record` written where the app reads its save, at an address of the app's
 *  that runs nothing (`null` writes none and only goes there). */
async function seedState(page, record) {
  await page.route("**/__seed", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>seed</title>" }));
  await page.goto("/__seed");
  if (record) await idb(page, "put", "state", record);
}
/** The page told it is being hidden, then longer than a save's 2.5 s
 *  debounce: the record is `record` still. */
async function savesNothingOver(page, app, record) {
  await pageHides(page);
  await app.quiet(3_500);
  expect(await savedState(page)).toEqual(record);
}

test("after a restore that fails part way, what takes the strip's place gives it back, and Reset asks about the saved session, copies it, and keeps its saved sounds", async ({ page, context, app }) => {
  test.setTimeout(150_000);
  // A visit that leaves a session with one pick in it.
  await app.boot();
  await app.filled();
  await goLevel(page, "evolve");
  const pick = page.locator("#choose-a");
  await app.engine((timeout) => expect(pick).toBeEnabled({ timeout }));
  await pick.click();
  await app.engine((timeout) => expect.poll(async () => picksIn(await savedState(page)), { timeout }).toBe(1));
  await page.close(); // it writes nothing more

  // The next one's restore throws with three sounds back. The last sound is
  // marked saved in the record first: one the engine has not got to.
  const next = await context.newPage();
  await seedState(next, null);
  const left = await savedState(next);
  const session = JSON.parse(left.session);
  session.bank.at(-1).pinned = true;
  const whole = { ...left, session: JSON.stringify(session) };
  await idb(next, "put", "state", whole);
  const again = await openApp(next);
  await again.boot({ wait: false, query: "?farm=0", workerPrefix: throwAt('m.type === "fill_progress" && m.stage === 0 && m.pool === 3') });
  const stands = `The audio engine failed to start: a fault on purpose. ${NOT_SAVED}`;
  await again.engine(stripSays(next, stands));

  // A sound opened on the bench whose check finds a runaway: the strip is the
  // mute's, and still says that nothing is saved. The check passes, and the
  // strip is what it was.
  const open = () => again.post({ type: "edit_begin", id: JSON.parse(whole.session).bank[0].id });
  await again.amend({ type: "bench" }, { vetOk: false, vetSilent: false });
  await open();
  await expect(msgOf(next)).toContainText("this setting can run away");
  await expect(msgOf(next)).toContainText(NOT_SAVED);
  await again.unamend();
  await open();
  await expect(msgOf(next)).toHaveText(stands);
  await expect(alarmOf(next).getByRole("button", { name: "reload" })).toBeVisible();

  // Reset's question: the engine runs, and holds three sounds of the session
  // and none of its counts. What is asked about, and what is kept, is the
  // session as it was saved.
  const question = await next.evaluate(async () =>
    (await import("/words.js")).resetQuestion({ picks: 1, stars: 0, cuts: 0, generations: 0, saved: 1 }));
  await runCommand(next, "Reset your taste…");
  await expect(msgOf(next)).toContainText(question);
  await expect(msgOf(next)).not.toContainText("The engine has stopped");
  await alarmOf(next).getByRole("button", { name: "keep it" }).click();
  await expect(msgOf(next)).toHaveText(stands);
  await savesNothingOver(next, again, whole);

  await runCommand(next, "Reset your taste…");
  const [download] = await Promise.all([
    next.waitForEvent("download", { timeout: 30_000 }),
    next.waitForEvent("load", { timeout: 60_000 }),
    alarmOf(next).getByRole("button", { name: "download & reset" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("auracle-profile-before-reset.json");
  expect(JSON.parse(fs.readFileSync(await download.path(), "utf8"))).toEqual(JSON.parse(whole.session).profile);
  const kept = await savedState(next);
  expect([picksIn(kept), bankOf(kept), pinsIn(kept)]).toEqual([0, 1, 1]);
});

test("a save this build cannot read, then a fill that fails once the app is up: the strip says that nothing is saved", async ({ page, app }) => {
  await seedState(page, UNREADABLE);
  await app.boot({ query: "?farm=0", workerPrefix: FILL_STOPS });
  await app.engine(stripSays(page, `${POOL_STOPPED} ${NOT_SAVED}`));
  await savesNothingOver(page, app, UNREADABLE);
});

test("a save this build cannot read, then PERFORM lost once the app is up: the strip says that nothing is saved", async ({ page, app }) => {
  await seedState(page, UNREADABLE);
  let up;
  const veilDown = new Promise((resolve) => { up = resolve; });
  await page.route((url) => url.pathname === "/perform.js", async (route) => {
    await veilDown;
    await route.abort("connectionreset");
  });
  // Not waited for: Firefox holds the page's `load` for a file on its way.
  const loading = app.boot({ wait: false });
  await app.booted();
  await expect(msgOf(page)).toContainText("couldn’t read your saved session");
  up();
  await loading;
  await expect(msgOf(page)).toHaveText(`Part of Auracle didn’t load. Check your connection, then reload. ${NOT_SAVED}`);
  await savesNothingOver(page, app, UNREADABLE);
});

test("PERFORM lost under a page cached from before the start was watched: the strip says that nothing is saved, and Reset does not say the engine has stopped", async ({ page, app }) => {
  const whole = { v: 2, session: JSON.stringify({ probe: "a session" }), ui: { stars: [], cut: [] } };
  // The engine kept from starting, so that its coming up is no race; before
  // any page is open: made on one, it would hold on that page alone.
  await app.stall("init");
  await seedState(page, whole);
  // That page: no guard, nobody told what is lost, and no words of its own.
  await page.route((url) => url.pathname === "/", async (route) => {
    const got = await route.fetch();
    const now = await got.text();
    const then = now
      .replace(/<script id="start-guard">[\s\S]*?<\/script>/, "")
      .replace(/ onerror="[^"]*"/g, "")
      .replace(".catch(window.__aurStart.lost)", "")
      .replace(/if \(window\.__aurStart[^\n]*\n/, "\n")
      .replace(/<p class="boot-lost"[^\n]*/, "")
      .replace(/<button class="[^"]*boot-reload"[^\n]*/, "");
    expect(then).not.toContain("__aurStart.");
    await route.fulfill({ response: got, body: then });
  });
  await lose(page, /\/perform\.js$/);
  await app.boot({ wait: false });
  await expect(msgOf(page)).toContainText("The audio engine failed to start: ");
  await expect(msgOf(page)).toContainText(` ${NOT_SAVED}`);
  await runCommand(page, "Reset your taste…");
  await expect(msgOf(page)).toContainText("Reset your taste?");
  await expect(msgOf(page)).not.toContainText("The engine has stopped");
  await alarmOf(page).getByRole("button", { name: "keep it" }).click();
  await expect(msgOf(page)).toContainText(NOT_SAVED);
  await savesNothingOver(page, app, whole);
});

test("a first visit whose fill fails before the app is up speaks of no session, and what is done from there is saved", async ({ page, app }) => {
  // There is no session for half of one to be written over.
  await app.boot({ wait: false, query: "?farm=0", workerPrefix: throwAt('m.type === "fill_progress" && m.pool === 4') });
  await app.engine(stripSays(page, "The audio engine failed to start: a fault on purpose."));
  await pageHides(page);
  await app.engine((timeout) => expect.poll(async () => bankOf(await savedState(page)), { timeout }).toBe(4));
});

test("a crash as the app loads for the first time speaks of no session", async ({ page, app }) => {
  await app.stall("init"); // the save has been read, and there is none
  await app.boot({ wait: false });
  await app.stalled();
  await app.inject({ type: "engine_error", request: "init", message: "unreachable", fatal: true });
  await expect(msgOf(page)).toHaveText("The engine crashed: reload to continue (unreachable).");
});

// ---------- nothing deletes a saved session, or writes over it, without a copy ----------

/** The browser refusing to write any key that starts with `prefix`, as one
 *  with no storage left does, until the page's `__full` says otherwise. */
const refuseWrites = (page, prefix) => page.addInitScript((prefix) => {
  const put = IDBObjectStore.prototype.put;
  window.__full = prefix;
  IDBObjectStore.prototype.put = function (...a) {
    if (window.__full && String(a[1]).startsWith(window.__full)) throw new DOMException("full", "QuotaExceededError");
    return put.apply(this, a);
  };
}, prefix);
const press = (page, name) => alarmOf(page).getByRole("button", { name }).click();
/** Room for a save again (`refuseWrites`), and *try again* pressed in the
 *  strip. The app saves by itself too, 2.5 s after its last change, and one
 *  that lands with room clears the strip, button and all (#712). So no
 *  session the engine hands over reaches the page from before there is room
 *  until the button is pressed: the strip stands until then, the press takes
 *  it down and asks for a save, and only then does anything land. */
async function roomAndTryAgain(page, app) {
  await app.hold("saved");
  await page.evaluate(() => { window.__full = false; });
  await expect(msgOf(page)).toContainText("storage is full");
  const asked = await app.sentCount("save");
  await press(page, "try again");
  await expect(alarmOf(page)).toHaveClass(/\bhidden\b/);
  expect(await app.sentCount("save")).toBeGreaterThan(asked);
  await app.release();
}
const copiesOf = async (page) => (await idb(page, "keys")).filter((k) => String(k).startsWith("state-quarantine-"));
/** A visit gone, and a new page (`next`, `again` its app) at what it saved
 *  (`whole`), whose last sound is saved: one that a restore which stops early
 *  has not got to. */
async function visitAgain(page, context, app) {
  await app.boot();
  await app.filled();
  await idb(page, "put", "state", null); // the next save is one made now
  await pageHides(page);
  await app.engine((timeout) => expect.poll(async () => bankOf(await savedState(page)), { timeout }).toBe(40));
  await page.close(); // it writes nothing more
  const next = await context.newPage();
  await seedState(next, null);
  const left = await savedState(next);
  const session = JSON.parse(left.session);
  session.bank.at(-1).pinned = true;
  const whole = { ...left, session: JSON.stringify(session) };
  await idb(next, "put", "state", whole);
  return { next, again: await openApp(next), whole };
}
/** Reset's question about a session with nothing counted in it but its one
 *  saved sound. */
const ONE_SAVED = "Your 0 picks, 0 stars, 0 cuts, and 0 generations are forgotten, with every sound you haven’t saved. " +
  "Your 1 saved sound stays. A copy of your taste downloads first.";

test("a save this build cannot read, with no room for its copy: none is claimed and start fresh is not offered, and neither try again nor Reset loses it", async ({ page, app }) => {
  await refuseWrites(page, "state-quarantine-");
  await seedState(page, UNREADABLE);
  await app.boot();
  const refused = async () => {
    await expect(msgOf(page)).toContainText("storage is full");
    await expect(msgOf(page)).toContainText(NOT_SAVED);
    await expect(alarmOf(page).getByRole("button", { name: "start fresh" })).toHaveCount(0);
  };
  await refused();
  // What stands under that says only what is true of it, and has a way on.
  await runCommand(page, "Reset your taste…");
  await press(page, "keep it");
  await expect(msgOf(page)).toHaveText("This build couldn’t read your saved session (unparseable), so nothing is being saved over it.");
  await expect(alarmOf(page).getByRole("button", { name: "start fresh" })).toHaveCount(0);
  await press(page, "try again");
  await refused();
  await press(page, "try again");
  await refused();
  // Reset would delete it: with no copy, it resets nothing and says why.
  await runCommand(page, "Reset your taste…");
  await press(page, "download & reset");
  await refused();
  await savesNothingOver(page, app, UNREADABLE);
  expect(await copiesOf(page)).toEqual([]);

  // Room again, for one copy and not a second: it lands, only now is it said
  // to be there, and it is all that starting fresh needs.
  await page.evaluate(() => { window.__full = "state-prev"; });
  await press(page, "try again");
  await expect(msgOf(page)).toContainText("It is kept untouched in this browser’s storage as “state-quarantine-");
  const [key] = await copiesOf(page);
  await expect(msgOf(page)).toContainText(key);
  await press(page, "start fresh");
  await app.engine((timeout) => expect.poll(async () => bankOf(await savedState(page)), { timeout }).toBeGreaterThan(3));
  expect(await idb(page, "get", key)).toEqual(UNREADABLE);
});

test("a save this build cannot read, with no room for its copy, then a crash: Reset deletes nothing until there is a copy", async ({ page, app }) => {
  await refuseWrites(page, "state-quarantine-");
  await seedState(page, UNREADABLE);
  await app.boot();
  await app.inject({ type: "engine_error", request: "refine", message: "unreachable", fatal: true });
  await runCommand(page, "Reset your taste…");
  await press(page, "reset everything");
  await expect(msgOf(page)).toContainText("storage is full");
  await savesNothingOver(page, app, UNREADABLE);

  await page.evaluate(() => { window.__full = false; });
  await runCommand(page, "Reset your taste…");
  await Promise.all([page.waitForEvent("load"), press(page, "reset everything")]);
  const [key] = await copiesOf(page);
  expect(await idb(page, "get", key)).toEqual(UNREADABLE);
});

test("a save this build cannot read, with no room for its copy: booth mode's New visitor starts again and leaves it", async ({ page, app }) => {
  await refuseWrites(page, "state-quarantine-");
  await seedState(page, UNREADABLE);
  await app.boot({ query: "?booth=600" });
  await expect(msgOf(page)).toContainText("storage is full");
  await Promise.all([page.waitForEvent("load"), page.keyboard.press("Shift+Escape")]);
  expect(await savedState(page)).toEqual(UNREADABLE);
});

/** With no farm the start is said to have failed, until something is asked of
 *  the engine and finds it gone: the app itself may ask first. On the farm the
 *  trap is heard as it happens. */
const findsItGone = async (again, next, id) => {
  await again.engine(stripSays(next, /^The (audio engine failed to start: unreachable|engine crashed: reload to continue)\. Your session is as it was last saved/));
  await again.post({ type: "edit_begin", id });
};
for (const [how, query, finds] of [["", "?farm=0", findsItGone], [" on the farm", "", async () => {}]]) test(`a restore that takes the engine with it${how}: Reset asks about the session as it was saved, copies its taste, and keeps its saved sound`, async ({ page, context, app, pageErrors }) => {
  const { next, again, whole } = await visitAgain(page, context, app);
  await again.boot({ wait: false, query, workerPrefix: trapAt('m.type === "fill_progress" && m.stage === 0 && m.pool >= 3') });
  await finds(again, next, JSON.parse(whole.session).bank[0].id);
  await again.engine(stripSays(next, /^The engine crashed: reload to continue\. Your session is as it was last saved/));
  await runCommand(next, "Reset your taste…");
  await expect(msgOf(next)).toContainText(ONE_SAVED);
  await savesNothingOver(next, again, whole);
  const [download] = await Promise.all([
    next.waitForEvent("download", { timeout: 30_000 }),
    next.waitForEvent("load", { timeout: 60_000 }),
    press(next, "download & reset"),
  ]);
  expect(JSON.parse(fs.readFileSync(await download.path(), "utf8"))).toEqual(JSON.parse(whole.session).profile);
  const kept = await savedState(next);
  expect([picksIn(kept), bankOf(kept), pinsIn(kept)]).toEqual([0, 1, 1]);
  trapsOnly(pageErrors);
});

test("Reset asked for while the session is on its way back is about that session, and keeps its saved sound", async ({ page, app }) => {
  // ⌘K opens over the loading screen, and the engine has nothing yet.
  await app.stall("init");
  await seedState(page, { v: 2, session: JSON.stringify({ profile: { log: { observations: [] } }, bank: [{ id: 1 }, { id: 2, pinned: true }], generation: 0 }), ui: {} });
  await app.boot({ wait: false });
  await app.stalled();
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.locator("#cmdk")).toBeVisible();
  await runCommand(page, "Reset your taste…");
  await expect(msgOf(page)).toContainText(ONE_SAVED);
  const go = alarmOf(page).getByRole("button", { name: "download & reset" });
  await Promise.all([page.waitForEvent("load"), go.press("Enter")]); // the veil is over it for a pointer
  expect(JSON.parse((await savedState(page)).session).bank).toEqual([{ id: 2, pinned: true }]);
});

test("Reset asked for while the session is on its way back, and pressed once it is: a sound saved in between stays too", async ({ page, context, app }) => {
  const { next, again } = await visitAgain(page, context, app);
  await again.holdRequests("init");
  await again.boot({ wait: false });
  await expect.poll(() => again.count("sent:init")).toBe(1);
  await next.keyboard.press("ControlOrMeta+k");
  await expect(next.locator("#cmdk")).toBeVisible();
  await runCommand(next, "Reset your taste…");
  await expect(msgOf(next)).toContainText(ONE_SAVED);
  await again.releaseRequests();
  await again.booted();
  await again.filled();

  await runCommand(next, "Save the sound you’re on");
  await again.engine((timeout) => expect(next.locator('.btab .bt-n[data-n="saved"]')).toHaveText("2", { timeout }));
  await expect(msgOf(next)).toContainText(ONE_SAVED);
  await Promise.all([next.waitForEvent("load"), press(next, "download & reset")]);
  const kept = await savedState(next);
  expect([picksIn(kept), bankOf(kept), pinsIn(kept)]).toEqual([0, 2, 2]);
});

test("a session that came back is saved over what it came back from where only the copy of that is refused, and nothing says it was not", async ({ page, context, app }) => {
  // Not saved, a sound saved since would be lost.
  const { next, again } = await visitAgain(page, context, app);
  await refuseWrites(next, "state-prev");
  await next.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
    window.__strip = [];
    const strip = document.getElementById("alarm");
    new MutationObserver(() => window.__strip.push(strip.textContent)).observe(strip, { childList: true });
  }));
  await again.boot();
  await again.filled();
  await runCommand(next, "Save the sound you’re on");
  await again.engine((timeout) => expect.poll(async () => pinsIn(await savedState(next)), { timeout }).toBe(2));
  await again.quiet(); // the write's own reply to the page
  expect(await next.evaluate(() => window.__strip)).toEqual([]);
  await expect(alarmOf(next)).toHaveClass(/\bhidden\b/);
  // The copy is the first save's alone: later, it could take the room that the
  // next one needs.
  await next.evaluate(() => { window.__full = false; });
  await idb(next, "put", "state", null); // the next save is one made now
  await pageHides(next);
  await again.engine((timeout) => expect.poll(async () => bankOf(await savedState(next)), { timeout }).toBe(40));
  expect(await idb(next, "get", "state-prev")).toBeNull();
});

test("a session that came back, with no room for a save either: the strip says so, and with room it is saved, and what it came back from is kept", async ({ page, context, app }) => {
  const { next, again, whole } = await visitAgain(page, context, app);
  await refuseWrites(next, "state");
  await again.boot();
  await pageHides(next);
  await again.engine(saysFull(next));
  await savesNothingOver(next, again, whole);
  await roomAndTryAgain(next, again);
  await again.engine((timeout) => expect.poll(() => idb(next, "get", "state-prev"), { timeout }).toEqual(whole));
  await expect.poll(async () => (await savedState(next)).session === whole.session).toBe(false);
  await expect(alarmOf(next)).toHaveClass(/\bhidden\b/);
});

// The strip is one slot, and what took it from the save's words was cleared:
// nothing was left to say that saving fails, and no refusal after it was said.
for (const [what, take] of [
  ["Reset's question is kept from", async (page) => {
    await runCommand(page, "Reset your taste…");
    await expect(msgOf(page)).toContainText("Reset your taste?");
    await press(page, "keep it");
  }],
  ["a muted runaway passes its check", async (page, app) => {
    const id = await firstBankId(page);
    await app.amend({ type: "bench" }, { vetOk: false, vetSilent: false });
    await app.post({ type: "edit_begin", id });
    await app.engine((timeout) => expect(msgOf(page)).toContainText("this setting can run away", { timeout }));
    await app.unamend();
    await app.post({ type: "edit_begin", id });
  }],
]) test(`a save refused after ${what} is said, though one before it was`, async ({ page, app }) => {
  await refuseWrites(page, "state");
  await app.boot();
  await app.filled();
  await pageHides(page);
  await app.engine(saysFull(page));
  await take(page, app);
  await app.engine((timeout) => expect(alarmOf(page)).toHaveClass(/\bhidden\b/, { timeout }));
  await pageHides(page);
  await app.engine(saysFull(page));
  await roomAndTryAgain(page, app);
  await app.engine((timeout) => expect.poll(async () => bankOf(await savedState(page)), { timeout }).toBe(40));
  await expect(alarmOf(page)).toHaveClass(/\bhidden\b/);
});

test("a record with no session this build knows of is not written over while the copy of it is refused", async ({ page, app }) => {
  // It is not back, and nobody has said that it could not be read.
  const later = { v: 9, sessions: ["as a later build keeps them"] };
  await refuseWrites(page, "state-prev");
  await seedState(page, later);
  await app.boot();
  await pageHides(page);
  await app.engine(saysFull(page));
  await savesNothingOver(page, app, later);
  await roomAndTryAgain(page, app);
  await app.engine((timeout) => expect.poll(() => idb(page, "get", "state-prev"), { timeout }).toEqual(later));
  await expect.poll(async () => (await savedState(page)).v).toBe(2);
  await expect(alarmOf(page)).toHaveClass(/\bhidden\b/);
});

/** A save left under a name this app had before (`ricercar`), and a list of
 *  what every write to `state` puts there. */
const OLDER = { v: 2, session: null, ui: { bank: "presets", probe: "an older name's" } };
async function leaveOlder(page) {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    window.__puts = [];
    IDBObjectStore.prototype.put = function (...a) {
      if (a[1] === "state") window.__puts.push(a[0]?.ui?.probe);
      return put.apply(this, a);
    };
  });
  await seedState(page, null);
  await page.evaluate((record) => new Promise((res, rej) => {
    const open = indexedDB.open("ricercar", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("kv").put(record, "state");
    open.onsuccess = () => { open.result.close(); res(); };
    open.onerror = () => rej(open.error);
  }), OLDER);
}

test("a save left under an older name is taken up where there is none", async ({ page, app }) => {
  await leaveOlder(page);
  await app.boot();
  await expect(page.locator("#bank-tab-presets")).toHaveAttribute("aria-selected", "true");
  expect(await page.evaluate(() => window.__puts)).toContain("an older name's");
});

test("a save left under an older name does not go over one that is there and could not be read this once", async ({ page, app }) => {
  await leaveOlder(page);
  await idb(page, "put", "state", { v: 2, session: null, ui: { probe: "this name's" } });
  // The app's own read fails: its is the connection that asks for version 1.
  await page.addInitScript(() => {
    const get = IDBObjectStore.prototype.get;
    window.__unread = 0;
    IDBObjectStore.prototype.get = function (key) {
      if (key === "state" && window.__app === this.transaction.db && !window.__unread++) throw new DOMException("closing", "InvalidStateError");
      return get.call(this, key);
    };
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (name, version) {
      const req = open.apply(this, version ? [name, version] : [name]);
      if (name === "auracle" && version) req.addEventListener("success", () => { window.__app ||= req.result; });
      return req;
    };
  });
  await app.boot();
  expect(await page.evaluate(() => window.__unread)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__puts)).not.toContain("an older name's");
  await expect(page.locator("#bank-tab-presets")).toHaveAttribute("aria-selected", "false");
});

// ---------- what a start does not stop at ----------

test("saved settings of the wrong shape are passed over one by one, and the app starts", async ({ page, app }) => {
  // One of them threw before the engine was asked to start, and the veil
  // stayed up for good.
  const wrong = { stars: 5, cut: 5, vol: "loud", perf: 5, born: 5, unheard: 5, below: 5, replaced: 5, held: 5, positions: 5, marks: 5, locks: 5, holes: 5, taste: 5 };
  await seedState(page, { v: 2, session: null, ui: { ...wrong, bank: "presets" } });
  await app.boot({ wait: false });
  await app.booted();
  await expect(alarmOf(page)).toHaveClass(/\bhidden\b/);
  // One that can be read, after all those: the bank you were looking at.
  await expect(page.locator("#bank-tab-presets")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#vol-val")).not.toContainText("NaN");
});

/** What a browser does with site data blocked: reading either store throws,
 *  and a database does not open. Chrome (its cookie setting at *block all*)
 *  says so a moment later; others throw as it is asked for (`atOnce`). */
const blockStorage = (page, atOnce) => page.addInitScript((atOnce) => {
  const blocked = () => { throw new DOMException("Access is denied for this document.", "SecurityError"); };
  for (const store of ["localStorage", "sessionStorage"]) Object.defineProperty(window, store, { get: blocked });
  IDBFactory.prototype.open = () => {
    if (atOnce) blocked();
    const req = { error: new DOMException("Internal error.", "UnknownError") };
    setTimeout(() => req.onerror?.({ target: req }), 0);
    return req;
  };
}, atOnce);

for (const [how, atOnce] of [["", false], [" (a database refused at once)", true]]) {
test(`with the browser's storage blocked${how}, a pool that stops filling is not said to leave saving on`, async ({ page, app }) => {
  await blockStorage(page, atOnce);
  await app.boot({ workerPrefix: FILL_STOPS });
  await app.engine(stripSays(page, POOL_STOPPED));
});

test(`with the browser's storage blocked${how} the app starts, and the warm start opens and is skipped`, async ({ page, app }) => {
  // Nothing could be lost, and the message blamed the connection.
  await blockStorage(page, atOnce);
  await app.boot({ wait: false, warmed: false, seen: false });
  await app.booted();
  await expect(alarmOf(page)).toHaveClass(/\bhidden\b/);
  const skip = page.locator("#warm-skip");
  await app.engine((timeout) => expect(skip).toBeVisible({ timeout }), { ms: 30_000 });
  await skip.click();
  await expect(page.locator("#warmstart")).toBeHidden();
  await app.toast("Press a key to hear it.");
});
}
