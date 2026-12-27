// PERFORM is playable at once on a patch it has measured before.
//
// Measuring a patch is ~one render per knob plus verification, 10-30 s on a
// CI runner. A booth flicks between the same demo patches all day, so every
// measurement is kept (stale-while-revalidate, persisted across reloads):
// a revisit is wired from the player's cache (the app's own `perform-wired`
// mark says how), and with every message to the engine held it is still
// wired. The presets ship measured (budgets.spec.js), so this blocks that
// file: it is the player's own cache being checked here.
//
// How long each took is a budget (ADR-022, `app.budget`), the interaction
// spec's: a revisit within 0.5 s of PERFORM showing it, the same patch after
// a reload within 1.5 s, a spare offer handed over within 0.3 s. What is
// asserted is the mechanism: from the cache, with the engine held, the spare
// handed over in the press's own task with no offer asked of the engine.
//
// The same holds for Offer: one offer is grown in the background once a patch
// is steady, and pressing Offer hands it over instead of starting ~10 s of
// renders. And a kept wiring from another build's DSP still plays at once, but
// is re-measured rather than trusted.
//
// The engine is reached through the fixture's tap: its requests held
// (`app.holdRequests`), counted (`app.sentCount`), and its offers read.
const fs = require("fs");
const path = require("path");
const { test, expect, PERFORM_SEED, stopOf, bankTab } = require("./fixtures");

// Acid Line as the app keys its wiring (`wireKey`: the tree's JSON with its
// uids dropped), from the shipped file.
const shipped = JSON.parse(fs.readFileSync(path.join(__dirname, "../../apps/web/perform-wirings.json"), "utf8"));
const acid = shipped.presets.find((p) => p.name === "Acid Line");
const acidKey = JSON.stringify(JSON.parse(acid.tree), (k, v) => (k === "uid" ? undefined : v));

test("a patch measured once is playable at once, even after a reload", { tag: "@slow" }, async ({ page, app }) => {
  test.setTimeout(130_000); // about 63 s on CI: two patches measured, and a reload
  await page.route("**/perform-wirings.json*", (r) => r.abort());
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await bankTab(page, "presets");
  const open = async (name) => {
    await page.locator(".bank-item", { hasText: name }).first().click();
    await app.engine((timeout) => expect(page.locator("#rack-subject")).toContainText(name, { timeout }), { ms: 90_000 });
    // From the tab's click to wired controls, in the page's own clock (a
    // first visit is a measurement: an engine wait), and how PERFORM wired
    // it, by its own mark.
    const at = await app.now();
    const ms = await app.engine(() =>
      page.evaluate(async ([name, go]) => {
        const live = () =>
          document.querySelector("#live-label")?.textContent === name &&
          /controls reach/.test(document.querySelector(".pf-said")?.textContent || "") &&
          ![0, 1, 2, 3, 4, 5].some((i) => document.querySelector(`.pf-knob[data-i="${i}"]`)?.classList.contains("unwired"));
        const t0 = performance.now();
        document.querySelector(go).click();
        for (;;) {
          if (live()) return Math.round(performance.now() - t0);
          if (performance.now() - t0 > 120_000) return Infinity;
          await new Promise((r) => setTimeout(r, 2));
        }
      }, [name, stopOf("perform")]),
      { ms: 120_000 },
    );
    const how = await wiredHow(app, name, at);
    await app.level("patch");
    return { ms, how };
  };
  await open("Glass Pad");
  await open("Acid Line");
  const revisit = await open("Glass Pad");
  console.log(`revisit wired in ${revisit.ms} ms, ${revisit.how}`);
  expect(revisit.how, "a revisit is wired from the player's cache, not measured again").toBe("cached");
  app.budget("a revisit: PERFORM shown → its controls live", revisit.ms, 500);
  // reload: persisted. Acid Line was measured about 1-1.5 s ago, inside the
  // 1.5 s the cache waits before it writes: the write must not die with the
  // page (a test below holds that on its own).
  await app.reload();
  await bankTab(page, "presets");
  const reloaded = await open("Acid Line");
  console.log(`after a reload, wired in ${reloaded.ms} ms, ${reloaded.how}`);
  expect(reloaded.how, "from the player's cache, not measured again").toBe("cached");
  app.budget("after a reload: PERFORM shown → its controls live", reloaded.ms, 1500);
});

// How PERFORM last wired the patch `name` (after `after`, the page's clock):
// "cached", "shipped" or "measured", by the app's own timing mark
// (`auracle:perform-wired`).
const wiredHow = async (app, name, after) =>
  (await app.marks("perform-wired", { after })).filter((m) => m.detail?.name === name).pop()?.detail?.how ?? null;

// With every message to the engine held, in the page: `live()` waited for
// from the gesture (the page's own state: the config's 10 s for a UI wait),
// and how long it took.
const LIVE_WAIT_MS = 10_000;

// A preset opened before is remembered by the page (its tree and makeup), so
// after a reload it reaches the voices and PERFORM from the click, without
// waiting for the engine. The engine's one thread is always busy just after a
// boot (the first patch's render, the table's pair), and one render there is
// seconds on a slow machine: the first test's reload was wired 9.3 s after the
// tab click on a CI runner. Here every message to the engine is held back after
// the reload (`app.holdRequests`), so nothing the engine does can be what wires
// the controls.
test("a preset opened before plays at once after a reload, however busy the engine is", { tag: "@slow" }, async ({ page, app }) => {
  await page.route("**/perform-wirings.json*", (r) => r.abort());
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await bankTab(page, "presets");
  await page.locator(".bank-item", { hasText: "Acid Line" }).first().click();
  await app.engine((timeout) => expect(page.locator("#live-label")).toHaveText("Acid Line", { timeout }), { ms: 60_000 });
  await app.level("perform");
  await app.reached();
  await app.level("patch");
  // Both caches written (each 1.5 s after it changes): waited for, so this
  // test is about the engine (the next one is about a reload inside those
  // 1.5 s).
  await expect
    .poll(() =>
      page.evaluate((key) => {
        const voiced = JSON.parse(localStorage.getItem("auracle-voiced-presets") || "null");
        const wired = new Map(JSON.parse(localStorage.getItem("auracle-perform-wirings") || "[]"));
        return !!voiced && voiced.presets.some(([n]) => n === "Acid Line") && wired.has(key);
      }, acidKey),
    )
    .toBe(true);
  await app.reload();
  await bankTab(page, "presets");
  await app.holdRequests();
  const { ms, live } = await page.evaluate(async ([limit, go]) => {
    const row = [...document.querySelectorAll(".bank-item")].find((e) => e.querySelector(".bi-name")?.textContent === "Acid Line");
    const t0 = performance.now();
    row.click();
    document.querySelector(go).click();
    const live = () =>
      document.getElementById("live-label")?.textContent === "Acid Line" &&
      document.querySelector("#live-label")?.textContent === "Acid Line" &&
      /controls reach/.test(document.querySelector(".pf-said")?.textContent || "") &&
      ![0, 1, 2, 3, 4, 5].some((i) => document.querySelector(`.pf-knob[data-i="${i}"]`)?.classList.contains("unwired"));
    while (!live() && performance.now() - t0 < limit) await new Promise((r) => setTimeout(r, 2));
    return { ms: performance.now() - t0, live: live() };
  }, [LIVE_WAIT_MS, stopOf("perform")]);
  console.log(`click → PERFORM wired, with the engine held: ${ms.toFixed(0)} ms`);
  expect(live, "wired without the engine").toBe(true);
  app.budget("after a reload, with the engine held: the click → PERFORM wired", ms, 1500);
  // Let the engine answer: the bench becomes the patch the voices play, and
  // PERFORM stays on it.
  expect(await app.releaseRequests(), "the open was asked of the engine").toBeGreaterThan(0);
  await app.level("patch");
  await app.engine((timeout) => expect(page.locator("#rack-subject")).toHaveText(/^Acid Line/, { timeout }), { ms: 60_000 });
  await app.engine((timeout) => expect(page.locator("#rack-meta")).not.toHaveText(/opening/, { timeout }), { ms: 60_000 });
  await app.level("perform");
  await expect(page.locator("#live-label")).toHaveText("Acid Line");
  await app.engine((timeout) => expect(page.locator(".pf-said")).toHaveText(/controls reach/, { timeout }), { ms: 30_000 });
});

// Both of the page's own memories (a preset's tree and makeup, and PERFORM's
// measurement of it) are written 1.5 s after they change. A reload, a closed
// tab or a booth's visitor reset in those 1.5 s cancelled the write, and the
// first test, whose reload comes 1-1.5 s after its last measurement, failed
// on CI runners with the patch measured again (8.7 and 10 s). They are
// written as the page is left now. Here each reload follows at once: one
// just after a preset is opened, one just after a patch is measured, and
// every message to the engine is held after each, so nothing the engine does
// can be what plays or wires the patch.
test("a preset opened, or a patch measured, just before a reload is remembered after it", { tag: "@slow" }, async ({ page, app }) => {
  test.setTimeout(100_000); // about 28 to 49 s on CI: a measurement, and two reloads
  await page.route("**/perform-wirings.json*", (r) => r.abort());
  // From the click, with the engine held: the voices play `name`, and with
  // `perform`, PERFORM's controls are wired to it.
  const fromMemory = async (name, perform) => {
    await app.holdRequests();
    return page.evaluate(
      async ({ name, perform, limit, go }) => {
        const row = [...document.querySelectorAll(".bank-item")].find((e) => e.querySelector(".bi-name")?.textContent === name);
        const t0 = performance.now();
        row.click();
        if (perform) document.querySelector(go).click();
        const live = () =>
          document.getElementById("live-label")?.textContent === name &&
          (!perform ||
            (document.querySelector("#live-label")?.textContent === name &&
              /controls reach/.test(document.querySelector(".pf-said")?.textContent || "") &&
              ![0, 1, 2, 3, 4, 5].some((i) => document.querySelector(`.pf-knob[data-i="${i}"]`)?.classList.contains("unwired"))));
        while (!live() && performance.now() - t0 < limit) await new Promise((r) => setTimeout(r, 2));
        return { ms: Math.round(performance.now() - t0), live: live() };
      },
      { name, perform, limit: LIVE_WAIT_MS, go: stopOf("perform") },
    );
  };

  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await bankTab(page, "presets");

  // 1. A preset opened, then a reload at once.
  await page.locator(".bank-item", { hasText: "Acid Line" }).first().click();
  // Polled every 10 ms, not by an assertion's backoff (a second apart by
  // then): the reload must land well inside the 1.5 s the old timer took.
  await app.engine((timeout) => page.waitForFunction(() => document.getElementById("live-label")?.textContent === "Acid Line", null, { timeout, polling: 10 }), { ms: 60_000 });
  await app.reload();
  await bankTab(page, "presets");
  // Away from it first, through the engine, whatever the reload left on the
  // bench.
  await page.locator(".bank-item", { hasText: "Glass Pad" }).first().click();
  await app.engine((timeout) => expect(page.locator("#rack-subject")).toHaveText(/^Glass Pad/, { timeout }), { ms: 60_000 });
  const opened = await fromMemory("Acid Line", false);
  console.log(`a preset opened just before a reload, played with the engine held: ${opened.ms} ms`);
  expect(opened.live, "a preset opened just before the reload plays without the engine").toBe(true);
  app.budget("a preset opened just before a reload, with the engine held: the click → playing", opened.ms, 1500);
  await app.releaseRequests();
  await app.engine((timeout) => expect(page.locator("#rack-subject")).toHaveText(/^Acid Line/, { timeout }), { ms: 60_000 });

  // 2. A patch measured, then a reload at once.
  await app.level("perform");
  await expect(page.locator("#live-label")).toHaveText("Acid Line");
  await app.engine(
    (timeout) =>
      page.waitForFunction(
        () =>
          /controls reach/.test(document.querySelector(".pf-said")?.textContent || "") &&
          ![0, 1, 2, 3, 4, 5].some((i) => document.querySelector(`.pf-knob[data-i="${i}"]`)?.classList.contains("unwired")),
        null,
        { timeout, polling: 10 },
      ),
    { ms: 120_000 },
  );
  expect(await wiredHow(app, "Acid Line"), "measured in this test").toBe("measured");
  const ago = await page.evaluate(() => Math.round(performance.now() - performance.getEntriesByName("auracle:perform-wired").pop().startTime));
  console.log(`reloading ${ago} ms after the measurement landed`);
  await app.reload();
  await bankTab(page, "presets");
  await app.level("patch");
  // Away from Acid Line first, so PERFORM has to find it again.
  await page.locator(".bank-item", { hasText: "Glass Pad" }).first().click();
  await app.engine((timeout) => expect(page.locator("#rack-subject")).toHaveText(/^Glass Pad/, { timeout }), { ms: 60_000 });
  const reloadedAt = await app.now();
  const wired = await fromMemory("Acid Line", true);
  console.log(`a patch measured just before a reload, wired with the engine held: ${wired.ms} ms`);
  expect(wired.live, "a measurement taken just before the reload wires the controls").toBe(true);
  expect(await wiredHow(app, "Acid Line", reloadedAt), "from the player's cache, not measured again").toBe("cached");
  app.budget("a patch measured just before a reload, with the engine held: the click → PERFORM wired", wired.ms, 1500);
  await app.releaseRequests();
});

test("an offer grown ahead lands the moment Offer is pressed", { tag: "@slow" }, async ({ page, app }) => {
  test.setTimeout(130_000); // about 36 to 61 s on CI: a spare grown behind the shipped wiring's re-check
  // Counts the offers the engine hands back, to know when the spare is here
  // (a state, not a guess at how long a loaded machine takes to grow one);
  // the page's own, not perform_budget.js's probes (ids from 8_800_000).
  const spares = async () => (await app.replies("perform_offered")).filter((r) => r.req < 8_000_000 && r.offer && r.offer.tree).length;
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform("Glass Pad");
  const OFFER_MS = await app.offerBudget({ waits: 1 });
  // Steady, hands off: the spare grows, behind the shipped wiring's re-check.
  await expect.poll(spares, { timeout: OFFER_MS }).toBeGreaterThanOrEqual(1);
  const { ms, sync, asked } = await page.evaluate(async () => {
    const pad = document.querySelector("[data-pad=offer]");
    const sent = window.__tap.sent;
    const n0 = sent.length;
    const t0 = performance.now();
    pad.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 1 }));
    pad.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, pointerId: 1 }));
    const sync = !!document.querySelector(".pf-offer.ready");
    // An offer the press asked the engine to grow (the player's: not `bg`).
    const asked = () => sent.slice(n0).filter((q) => q.type === "perform_offer" && !q.m.bg).length;
    while (!document.querySelector(".pf-offer.ready") && performance.now() - t0 < 90_000) await new Promise((r) => setTimeout(r, 2));
    return { ms: performance.now() - t0, sync, asked: asked() };
  });
  console.log(`Offer with a spare waiting: ${ms.toFixed(0)} ms, in the press's task: ${sync}`);
  expect(sync, "a spare offer is handed over in the press's own task").toBe(true);
  expect(asked, "a spare offer is handed over, not grown: the press asked the engine for one").toBe(0);
  app.budget("Offer with a spare waiting → B holds it", ms, 300);
});

// A kept wiring holds φ (`z`), and a new DSP or featurizer measures the same
// patch differently: after an update that moved the render namespace (quiver
// 0.4.0 did), a wiring from the player's cache is still played at once, but
// the line over the dials says *re-checking* until it is measured again and replaced,
// never trusted as current. The entry seeded here is stamped the way builds
// before the namespace joined the tag stamped one: a bare observation count,
// which no stamp today matches.
test("a kept wiring from another build's DSP plays at once and is re-measured", { tag: "@slow" }, async ({ page, app }) => {
  test.setTimeout(180_000); // about 23 to 88 s on CI: a re-measurement of Acid Line
  await page.addInitScript(([key, data]) => {
    localStorage.setItem("auracle-perform-wirings", JSON.stringify([[key, { data, rev: 0 }]]));
  }, [acidKey, acid.data]);
  // The shipped file is blocked: the wiring under test is the player's own.
  await page.route("**/perform-wirings.json*", (r) => r.abort());
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  // Opened from PATCH, then PERFORM clicked: the app opens at PERFORM now
  // (Plan-008), where the wiring would be marked before the click.
  await app.level("patch");
  await bankTab(page, "presets");
  await page.locator(".bank-item", { hasText: "Acid Line" }).first().click();
  await app.engine((timeout) => expect(page.locator("#live-label")).toHaveText("Acid Line", { timeout }), { ms: 60_000 });
  // The rack holds it before PERFORM is shown.
  await app.engine((timeout) => expect(page.locator("#rack-subject")).toContainText("Acid Line", { timeout }), { ms: 60_000 });
  const shown = await app.now();
  const { ms, live } = await page.evaluate(async ([limit, go]) => {
    const live = () =>
      document.querySelector("#live-label")?.textContent === "Acid Line" &&
      /controls reach/.test(document.querySelector(".pf-said")?.textContent || "") &&
      ![0, 1, 2, 3, 4, 5].some((i) => document.querySelector(`.pf-knob[data-i="${i}"]`)?.classList.contains("unwired"));
    const t0 = performance.now();
    document.querySelector(go).click();
    while (!live() && performance.now() - t0 < limit) await new Promise((r) => setTimeout(r, 2));
    return { ms: performance.now() - t0, live: live() };
  }, [LIVE_WAIT_MS, stopOf("perform")]);
  console.log(`a kept wiring from another build, wired in ${ms.toFixed(0)} ms`);
  expect(live, "played from the kept wiring").toBe(true);
  expect(await wiredHow(app, "Acid Line", shown), "wired from the player's cache").toBe("cached");
  app.budget("a kept wiring from another build: PERFORM shown → its controls live", ms, 1500);
  // The re-measurement is engine work (about thirty renders, in the
  // background): two waits on it below, bounded by the budget.
  const RECHECK_MS = await app.offerBudget({ waits: 2 });
  // …and the player is told it is being measured again, under this build,
  // until the new measurement lands.
  const line = page.locator("#view-perform .pf-moves-w");
  await app.engine((timeout) => expect(line, "the line over the dials says the wiring is re-checked").toHaveText("re-checking", { timeout }), { ms: 60_000 });
  await expect(line, "the re-check lands").toHaveText("", { timeout: RECHECK_MS });
  await expect(page.locator(".pf-said")).toHaveText(/controls reach/);
  // Secondary, internal: the measurement was asked of the engine, and the
  // re-measured wiring replaced the old one, stamped with a standardizer's
  // fingerprint (the status's `std_rev` when it was asked for: during the
  // fill, the provisional one) and this build's render namespace (the cache
  // is written 1.5 s after it changes).
  expect((await app.sent({ type: "perform_wire" }, { after: shown })).length, "a measurement was asked for").toBeGreaterThan(0);
  const keptRev = () =>
    page.evaluate((key) => {
      const kept = new Map(JSON.parse(localStorage.getItem("auracle-perform-wirings") || "[]"));
      return String(kept.get(key)?.rev ?? "");
    }, acidKey);
  await expect.poll(keptRev, { timeout: RECHECK_MS, intervals: [1000] }).toMatch(/^[0-9a-f]{16}@.+/);
});
