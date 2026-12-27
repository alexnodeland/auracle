// The guide pill (Plan-008 PR C1, ADR-009's one onboarding surface): the
// first-visit steps, one at a time, with pips and
// ×. PERFORM's five first steps are its steps: its three (C1) and the
// levels' two (C3).
//
// - It shows the step that is next, ticks it off when it happens (a note
//   played, a control turned, an offer asked for, TASTE reached, the model
//   view up), and after the last says what the loop was, then goes.
// - It shows each level's own steps (Plan-008 C2a): PERFORM's at the top of the
//   sound's drawing, at its left, over no control, and out of sight, still a
//   status, while the XY pad or How it works has the drawing's place, the strip
//   that says what is wrong stands over it (booth mode's band: booth.spec.js),
//   and on a phone on its side while a toast does; PATCH's bottom left, under
//   the well, whatever is open on PERFORM. Beside it, a press is the drawing's.
// - × stops it, and a reload keeps it stopped (`auracle-guide`).
// - The first steps' ticks kept before the pill (`auracle-perform-steps`)
//   carry over: the pill opens at the next step, and the old key is gone.
// - On a sound none of the controls reach, the turn is left out, pip and
//   all, and asked for again on a sound one of them turns (#480). The
//   closing line is said once: a turn done there after it ticks off without
//   a second, and `auracle-guide` keeps that it was said (`ended`).
// - It counts as said from when it is on the screen: with TASTE the last step,
//   reached by way of EVOLVE, it is said back on PERFORM, a reload between or
//   not, and PATCH a moment later shows its own step.
// - On a phone each step names what that screen has, and says so again as the
//   window turns or the keys come up: the keys' button by its sign until the
//   keys are up, and for the model view … and its row held upright, MODEL's dot
//   on its side.
const { test, expect, goLevel, setKeys, modelView, more, leaveWell, runCommand, SEED } = require("./fixtures");

// A first visit whose sound in hand, once measured, none of the six controls
// reach ("0 of 6 controls reach this patch"). They are rare: since the draws
// were shaped (ADR-028), no seed from 1 to 40 opens on one, and 68 and 98 do.
// A seed of its own, which AURACLE_SEED does not move. A change to what the
// grammar draws deals another sound here, and owes another seed.
const NONE_REACH_SEED = 68;

/** A first visit. `stored`: keys in localStorage before the page's first
 *  load. `seed`: the engine's seed and the page's Math.random, when the
 *  test needs a sound of its own; with none it boots as the fixture does
 *  (unseeded in the nightly hunt, `AURACLE_SEED=random`). */
async function boot(app, { stored = null, seed } = {}) {
  const { page } = app;
  if (stored) {
    await page.addInitScript((s) => {
      try {
        if (!sessionStorage.getItem("seeded")) {
          for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
          sessionStorage.setItem("seeded", "1");
        }
      } catch (_) {}
    }, stored);
  }
  await app.boot({ warmed: false, seen: false, ...(seed === undefined ? {} : { seed, random: seed }) });
  await page.locator("#warm-skip").click();
  await goLevel(page, "perform");
}

const pill = (page) => page.locator("#guide");
const pips = (page) => page.locator("#guide .pips i");

test("the pill shows one step at a time and ticks each off as it happens", async ({ page, app }) => {
  test.setTimeout(240_000);
  // Seeded with a seed of its own (`SEED`, which AURACLE_SEED does not
  // move): the walk turns a control that reaches the first sound, and step 2
  // names one. An unseeded first visit can open on a sound none of whose
  // controls reach ("0 of 6 controls reach this patch": 2 of 30 unseeded
  // boots, #443), where step 2 has no control to name and no turn ticks it.
  await boot(app, { seed: SEED });
  await expect(page.locator(".pf-said")).toContainText("controls reach", { timeout: 120_000 });
  await expect(pill(page)).toBeVisible();
  await expect(page.locator("#guide .pf-step")).toHaveCount(1);
  await expect(page.locator("#guide .pf-step.now")).toContainText("Play a key");
  await expect(pips(page)).toHaveCount(5);
  await expect(page.locator("#guide .pips i.done")).toHaveCount(0);
  // At the top of the stage, at its left, and out of sight while the drawing is.
  const stands = () => page.evaluate(() => {
    const [g, s] = ["#guide", ".stage"].map((q) => document.querySelector(q).getBoundingClientRect());
    return { seen: g.width > 1, top: g.top - s.top < 20, left: g.left - s.left < 40, foot: s.bottom - g.bottom < 20 };
  });
  expect(await stands(), "on PERFORM").toEqual({ seen: true, top: true, left: true, foot: false });
  for (const mode of ["XY pad", "How it works"]) {
    await more(page, mode);
    expect(await stands(), `under ${mode}`).toMatchObject({ seen: false });
    await expect(pill(page).getByRole("status"), `under ${mode}`).toContainText("Play a key");
    await expect(pill(page).getByRole("button"), `under ${mode}`).toHaveCount(0);
    await leaveWell(page);
    expect(await stands(), `${mode} closed`).toMatchObject({ seen: true });
  }
  // A note: step 2, which names a control that turns here.
  await page.keyboard.press("a");
  await expect(page.locator("#guide .pf-step.now")).toContainText(/^Turn [A-Z][a-z-]+: drag/);
  await expect(page.locator("#guide .pips i.done")).toHaveCount(1);
  // A turn: step 3.
  const k = page.locator(".pf-deck .pf-knob:not(.search):not(.pending)").first();
  await k.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press(/half-hi/.test(await k.getAttribute("class")) ? "ArrowDown" : "ArrowUp");
  await expect(page.locator("#guide .pf-step.now")).toContainText("Press Offer");
  // PATCH shows its own steps (its first, play it, done by the note above), and
  // How it works still open on PERFORM hides none of them; back on PERFORM,
  // PERFORM's.
  await more(page, "How it works");
  await goLevel(page, "patch");
  await expect(page.locator("#guide .pf-step.now")).toContainText(/^(Drag a knob|Tap a module)/);
  await expect(pips(page)).toHaveCount(4);
  await expect(page.locator("#guide .pips i.done")).toHaveCount(1);
  expect(await stands(), "on PATCH").toEqual({ seen: true, top: false, left: true, foot: true });
  await goLevel(page, "perform");
  await leaveWell(page);
  await expect(pill(page)).toBeVisible();
  await expect(page.locator("#guide .pf-step.now")).toContainText("Press Offer");
  // An offer asked for: step 4, the zoom out to TASTE, done by going there.
  await page.locator("[data-pad]", { hasText: /^Offer$/ }).click();
  await expect(page.locator("#guide .pf-step.now")).toContainText(/^Press (⌥|Alt) ?↑ to zoom out to Taste/);
  await expect(page.locator("#guide .pips i.done")).toHaveCount(3);
  // Gone there by the rail, not ⌥↑: ⌥ held past the model view's hold
  // (which a loaded runner can stretch between ⌥'s keydown and ↑'s) shows the
  // model view, as it should, and ticks step 5 before it is asked for.
  await goLevel(page, "taste");
  await goLevel(page, "perform");
  // Step 5, the model view: the last, said once, then the pill goes.
  await expect(page.locator("#guide .pf-step.now")).toContainText(/^Hold (⌥|Alt) to see what the model believes/);
  await modelView(page, true);
  await expect(page.locator("#guide .pf-step.all")).toContainText("That is the loop");
  await modelView(page, false);
  await expect(pill(page)).toBeHidden({ timeout: 15_000 });
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("auracle-guide")));
  // The note ticked PATCH's first step (play it) too.
  expect(kept.done.sort()).toEqual(["model", "offer", "patch-play", "play", "turn", "zoom"]);
});

test("× stops the pill, and a reload keeps it stopped", async ({ page, app }) => {
  test.setTimeout(240_000);
  await boot(app);
  await expect(pill(page)).toBeVisible();
  await page.locator("#guide .x").click();
  await expect(pill(page)).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("auracle-guide")).closed)).toEqual(["perform"]);
  await page.reload();
  await expect(page.locator("#boot")).toHaveClass(/\bdone\b/, { timeout: 120_000 });
  await goLevel(page, "perform");
  await expect(page.locator("#live-label")).not.toHaveText("·", { timeout: 60_000 });
  await expect(pill(page)).toBeHidden();
});

test("the first steps' old ticks carry over into the pill, and the old key goes", async ({ page, app }) => {
  test.setTimeout(240_000);
  // Seeded (`SEED`, as the walk above is): the sound in hand reaches, so the
  // step after the one carried over is the turn. On one none of the
  // controls reach, the pill leaves the turn out (below).
  await boot(app, { stored: { "auracle-perform-steps": JSON.stringify(["play"]) }, seed: SEED });
  await expect(pill(page)).toBeVisible();
  await expect(page.locator("#guide .pf-step.now")).toContainText(/^Turn /);
  await expect(page.locator("#guide .pips i.done")).toHaveCount(1);
  const store = await page.evaluate(() => ({ old: localStorage.getItem("auracle-perform-steps"), now: JSON.parse(localStorage.getItem("auracle-guide")) }));
  expect(store.old).toBeNull();
  expect(store.now).toEqual({ done: ["play"], closed: [], ended: [], owed: [] });
});

test("with TASTE the last step, reached from EVOLVE, the closing line waits to be seen, through a reload, back on PERFORM", async ({ page, app }) => {
  test.setTimeout(240_000);
  // (As a record written before a line could wait is: with no `owed`.)
  const step = { done: ["play", "turn", "offer", "model"], closed: [], ended: [] };
  await boot(app, { stored: { "auracle-guide": JSON.stringify(step) } });
  await expect(page.locator("#guide .pf-step.now")).toHaveAttribute("data-step", "zoom");
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("auracle-guide")));
  const line = async () => (({ ended, owed }) => ({ ended, owed }))(await kept());
  await goLevel(page, "evolve");
  await goLevel(page, "taste");
  await expect.poll(async () => (await kept()).done, "TASTE reached").toContain("zoom");
  await expect(pill(page)).toBeHidden();
  expect(await line(), "a line nobody has seen is not marked as said").toEqual({ ended: [], owed: ["perform"] });
  await page.reload();
  await expect(page.locator("#boot")).toHaveClass(/\bdone\b/, { timeout: 120_000 });
  await goLevel(page, "perform");
  await expect(page.locator("#guide .pf-step.all")).toContainText("That is the loop");
  await expect(page.locator("#guide .pips i.done"), "every step's pip").toHaveCount(5);
  await expect.poll(line, { timeout: 20_000 }).toEqual({ ended: ["perform"], owed: [] });
  // Left in its seven seconds, it stays PERFORM's: PATCH shows its own step.
  await goLevel(page, "patch");
  await expect(page.locator("#guide .pf-step.now")).toHaveAttribute("data-step", /^patch-/);
});

test("on a sound none of the controls reach, the pill leaves the turn out, and on a sound one turns asks for it with no second closing line", async ({ page, app }) => {
  test.setTimeout(240_000);
  await boot(app, { seed: NONE_REACH_SEED });
  const now = page.locator("#guide .pf-step.now");
  const done = page.locator("#guide .pips i.done");
  // Every closing line the pill says from here on, counted as it goes up:
  // one stays up seven seconds, so a wait for the pill to hide can't tell
  // one from two.
  await page.evaluate(() => {
    window.__closings = 0;
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) if (n.matches?.(".pf-step.all") || n.querySelector?.(".pf-step.all")) window.__closings++;
    }).observe(document.getElementById("guide"), { childList: true, subtree: true });
  });
  const closings = () => page.evaluate(() => window.__closings);
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("auracle-guide")));
  // Measured: every control amber, none turns.
  await app.engine((timeout) => expect(page.locator(".pf-said")).toContainText("0 of 6 controls reach", { timeout }));
  await expect(page.locator(".pf-deck .pf-knob.search"), "every control amber").toHaveCount(6);
  // Four steps, the turn not among them.
  await expect(now).toContainText("Play a key");
  await expect(pips(page)).toHaveCount(4);
  await page.keyboard.press("a");
  await expect(now, "after the note, the offer: no turn asked for").toContainText("Press Offer");
  await expect(pips(page)).toHaveCount(4);
  await expect(done).toHaveCount(1);
  // The other three (by the rail to TASTE, as the walk above goes): the
  // four shown are done, and the closing line is said.
  await page.locator("[data-pad]", { hasText: /^Offer$/ }).click();
  await expect(now).toContainText(/^Press (⌥|Alt) ?↑ to zoom out to Taste/);
  await goLevel(page, "taste");
  await goLevel(page, "perform");
  await expect(now).toContainText(/^Hold (⌥|Alt) to see what the model believes/);
  await modelView(page, true);
  await expect(page.locator("#guide .pf-step.all")).toContainText("That is the loop");
  await modelView(page, false);
  await expect(pill(page)).toBeHidden({ timeout: 15_000 });
  expect(await closings(), "the closing line, once").toBe(1);
  // A sound a control turns: the turn is back, its pip with it, and next.
  await app.openOnPerform("Glass Pad");
  await expect(now).toContainText(/^Turn [A-Z][a-z-]+: drag/);
  await expect(pips(page)).toHaveCount(5);
  await expect(done).toHaveCount(4);
  // A turn ticks it off, and the pill goes without saying the closing line
  // again.
  const k = page.locator(".pf-deck .pf-knob:not(.search):not(.pending)").first();
  await k.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press(/half-hi/.test(await k.getAttribute("class")) ? "ArrowDown" : "ArrowUp");
  await expect.poll(async () => (await stored()).done, { message: "the turn ticked off" }).toContain("turn");
  expect(await closings(), "no second closing line").toBe(1);
  await expect(pill(page)).toBeHidden();
  // Kept with what was done, so a reload doesn't say it again either.
  expect((await stored()).ended).toEqual(["perform"]);
});

test("× on PERFORM's pill stops PERFORM's steps only: PATCH's still show", async ({ page, app }) => {
  test.setTimeout(240_000);
  await boot(app);
  await expect(pill(page)).toBeVisible();
  await page.locator("#guide .x").click();
  await expect(pill(page)).toBeHidden();
  await goLevel(page, "patch");
  await expect(pill(page)).toBeVisible();
  await expect(page.locator("#guide .pf-step.now")).toContainText(/^Play it/);
  // × there stops PATCH's too, and PERFORM's stay stopped.
  await page.locator("#guide .x").click();
  await expect(pill(page)).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("auracle-guide")).closed.sort())).toEqual(["patch", "perform"]);
  await goLevel(page, "perform");
  await expect(pill(page)).toBeHidden();
});

test("a first visit that starts on PATCH is asked to play before anything else, and a note ticks it off", async ({ page }) => {
  test.setTimeout(240_000);
  // Straight to PATCH by its address: PERFORM, and its first step, never seen.
  await page.goto("/#patch");
  await expect(page.locator("#boot")).toHaveClass(/\bdone\b/, { timeout: 120_000 });
  await page.locator("#warm-skip").click();
  await expect(page.locator("#view-patch")).toBeVisible();
  await expect(page.locator("#guide .pf-step.now")).toContainText(/^Play it: (press A|tap the keybed)/);
  await expect(pips(page)).toHaveCount(4);
  await page.keyboard.press("a");
  await expect(page.locator("#guide .pf-step.now")).toContainText(/^(Drag a knob|Tap a module)/);
  await expect(page.locator("#guide .pips i.done")).toHaveCount(1);
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true, viewport: { width: 402, height: 725 } });

  test("the pill waits under the strip that asks, and a press beside it is the drawing's", async ({ page, app }) => {
    await boot(app);
    const stop = pill(page).getByRole("button"), strip = page.locator("#alarm");
    // What takes a press in the last of the row the pill is in.
    const beside = () => page.evaluate(() => {
      const g = document.getElementById("guide").getBoundingClientRect();
      return document.elementFromPoint(innerWidth - 20, (g.top + g.bottom) / 2).closest("#guide, #view-perform")?.id;
    });
    await expect(stop).toHaveCount(1);
    await expect.poll(beside, "beside the pill").toBe("view-perform");
    await runCommand(page, "Reset your taste…");
    await expect(strip).toContainText("Reset your taste?");
    await expect(stop, "under the strip").toHaveCount(0);
    await expect(pill(page).getByRole("status"), "under the strip").toContainText("then play the keybed");
    await strip.getByRole("button", { name: "keep it" }).tap();
    await expect(strip).toBeHidden();
    await expect(stop, "the strip gone").toHaveCount(1);
  });

  test("a step names the button this screen has for it, held upright and on its side, the keys down and up", async ({ page, app }) => {
    const step = page.locator("#guide .pf-step.now"), sign = (q) => step.locator(q);
    await boot(app);
    await expect(step).toHaveText("Tap Keys, then play the keybed");
    await expect(sign("svg"), "the button's own sign").toBeVisible();
    await setKeys(page, "up");
    await expect(step).toHaveText("Play it: tap the keybed");
    await setKeys(page, "down");
    await expect(step).toHaveText("Tap Keys, then play the keybed");
    // PATCH's first step has the face at OUT, or the same button.
    await goLevel(page, "patch");
    await expect(step).toHaveText("Play it: tap the face at OUT, or Keys and the keybed");
    await expect(sign("svg"), "the button's own sign").toBeVisible();
    await setKeys(page, "up");
    await expect(step).toHaveText("Play it: tap the keybed, or the face at OUT");
    await setKeys(page, "down");
    await goLevel(page, "perform");
    // The last of the five.
    await page.evaluate(() => localStorage.setItem("auracle-guide", JSON.stringify({ done: ["play", "turn", "offer", "zoom"], closed: [], ended: [], owed: [] })));
    await app.reload();
    await expect(step).toHaveText("Tap More, then The model view");
    await expect(sign("svg")).toBeVisible();
    await page.setViewportSize({ width: 874, height: 330 });
    await expect(step).toHaveText("Hold MODEL to see what the model believes");
    await expect(sign(".led"), "MODEL's dot").toBeVisible();
    // A toast stands there on a phone on its side: the pill makes way, and is back.
    await expect(page.locator("#toasts .toast")).toHaveCount(0, { timeout: 30_000 });
    await expect(pill(page)).toHaveCSS("opacity", "1");
    await app.inject({ type: "engine_error", request: "a test", message: "nothing changed" });
    await expect(page.locator("#toasts .toast:not(.out)")).toBeVisible();
    await expect(pill(page), "under a toast").toHaveCSS("opacity", "0");
    await expect(pill(page), "the toast gone").toHaveCSS("opacity", "1", { timeout: 12_000 });
    await page.setViewportSize({ width: 402, height: 725 });
    await expect(step).toHaveText("Tap More, then The model view");
    await page.locator("#more-btn").tap();
    await page.locator("#more-model").tap();
    await expect(page.locator("#guide .pf-step.all"), "the last step, done").toBeVisible();
  });
});
