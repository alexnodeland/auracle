// Stage mode (Plan-005 task 5): ⇧F puts the sound under your hands on the
// whole screen, its face and what you hear over it, for a gig or a stream.
//
// What this claims:
// - ⇧F enters it from PERFORM, and ⇧F or Esc leaves it, putting focus back.
// - Space still plays the sound in it (ADR-016). As the mock draws it, the
//   sound's face stands on the stage whether or not anything sounds (the
//   still layer, `.st-canvas`), and what sounds is drawn over it (the
//   trail, `.st-trail`): empty while nothing sounds, lit while the phrase
//   plays.
// - F alone still plays its note: only Shift and F is stage mode, and only in
//   PERFORM; in PATCH ⇧F plays the accented F it always did.
// - Tab stays inside stage mode (what is behind it is inert), and focus comes
//   back to where it was when it leaves.
// - A refusal said while it is on is in sight, over the stage and in its own
//   line.
// - ⇧F to leave and ⇧F straight back, while the browser is still taking the
//   whole screen back, leaves the new stage on once that exit lands, and on
//   the whole screen again (#575: the exit of the stage before closed it).
//   Whether the second ⇧F came while the exit was in flight is the test's
//   annotation `race`: a fast enough browser lands the exit first, and then
//   the test proves only the plain way back.
// - Stage mode left before the browser has filled the screen hands the screen
//   back once it has (#575: the page stayed on the whole screen with no
//   stage). Its annotation `race` says whether the ⇧F that left came first.
// apps/web/tests/perform.test.mjs holds which stage each grant and exit
// belongs to, in the orders Chromium was measured answering in, whatever the
// runner's speed.
//
// It reads the output level through an analyser on everything the app
// connects to the destination, as space_after_a_click.spec.js does.
const { test, expect, PERFORM_SEED, bankTab } = require("./fixtures");

const INIT = `(() => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) {
    const r = connect.call(this, dest, ...rest);
    if (typeof AudioDestinationNode !== "undefined" && dest instanceof AudioDestinationNode) {
      let a = this.context.__pwTap;
      if (!a) {
        a = this.context.createAnalyser();
        a.fftSize = 2048;
        this.context.__pwTap = a;
        window.__pwTap = a;
      }
      connect.call(this, a);
    }
    return r;
  };
  window.__pwPeakDb = () => {
    const a = window.__pwTap;
    if (!a) return -Infinity;
    const b = new Float32Array(a.fftSize);
    a.getFloatTimeDomainData(b);
    let peak = 0;
    for (const x of b) peak = Math.max(peak, Math.abs(x));
    return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
  };
  // How much of one of the stage's layers is lit (any pixel with alpha):
  // the face (still) or the trail (what sounds).
  window.__stageLit = (sel = ".st-trail") => {
    const c = document.querySelector(sel);
    if (!c || !c.width) return 0;
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 16) if (d[i] > 40) n++;
    return n;
  };
  // The loudest the output is from __loudestFrom() until __loudest(),
  // sampled every frame: what a window of "nothing plays" heard.
  window.__loudestFrom = () => {
    const s = (window.__loud = { max: -Infinity, on: true });
    const tick = () => {
      if (!s.on) return;
      s.max = Math.max(s.max, window.__pwPeakDb());
      requestAnimationFrame(tick);
    };
    tick();
  };
  window.__loudest = () => {
    window.__loud.on = false;
    return window.__loud.max;
  };
  // Full screen as the page heard of it: each fullscreenchange, and whether
  // the document was in full screen when each ⇧F came (before the app's own
  // keydown, which is added later).
  window.__fs = { changes: 0, atShiftF: [] };
  document.addEventListener("fullscreenchange", () => window.__fs.changes++);
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.shiftKey && e.key === "F") window.__fs.atShiftF.push(!!document.fullscreenElement);
    },
    true,
  );
})();`;

// Glass Pad opened from PRESETS, the rack holding it (the app opens at
// PERFORM, with the warm start and the tours marked seen).
async function boot(page, app) {
  await page.addInitScript(INIT);
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await bankTab(page, "presets");
  await page.locator(".bank-item", { hasText: "Glass Pad" }).first().click();
  await app.engine((timeout) => expect(page.locator("#rack-subject")).toContainText("Glass Pad", { timeout }), { ms: 90_000 });
}
async function toPerform(page, app) {
  await app.level("perform");
  await app.engine((timeout) => expect(page.locator(".pf-name")).toHaveText("Glass Pad", { timeout }), { ms: 30_000 });
  await app.reached();
}
const peak = (page) => page.evaluate(() => window.__pwPeakDb());
// The output playing, or silent: the phrase may wait for a render.
const sounds = (page, app) => app.engine((timeout) => expect.poll(() => peak(page), { timeout }).toBeGreaterThan(-40), { ms: 30_000 });
const silent = (page, app) => app.engine((timeout) => expect.poll(() => peak(page), { timeout }).toBeLessThan(-60), { ms: 30_000 });

test("stage mode enters with ⇧F, leaves with ⇧F or Esc, and Space still plays in it", async ({ page, app }) => {
  await boot(page, app);
  await toPerform(page, app);

  const stage = page.locator(".st-stage");
  await page.keyboard.press("Shift+F");
  await expect(stage).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/\bst-on\b/);
  await expect(stage.locator(".st-name")).toHaveText("Glass Pad");
  expect(await page.evaluate(() => document.activeElement === document.querySelector(".st-stage"))).toBe(true);

  // Quiet: the sound's face stands, and nothing is drawn over it.
  await silent(page, app);
  await app.engine((timeout) => expect.poll(() => page.evaluate(() => window.__stageLit(".st-canvas:not(.st-trail)")), { timeout }).toBeGreaterThan(50), { ms: 60_000 });
  await expect.poll(() => page.evaluate(() => window.__stageLit()), { timeout: 10_000 }).toBe(0);
  // Space plays the sound, and the stage draws it over the face.
  await page.keyboard.press(" ");
  await sounds(page, app);
  await expect.poll(() => page.evaluate(() => window.__stageLit()), { timeout: 10_000 }).toBeGreaterThan(50);
  await expect(stage).toBeVisible();
  await page.keyboard.press(" ");
  await silent(page, app);

  // ⇧F leaves, and focus goes back where it was.
  await page.keyboard.press("Shift+F");
  await expect(stage).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveClass(/\bst-on\b/);
  // Esc leaves too.
  await page.keyboard.press("Shift+F");
  await expect(stage).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(stage).toHaveCount(0);

  // F alone is a note, as it always was.
  await page.keyboard.down("f");
  await sounds(page, app);
  await page.keyboard.up("f");
  await expect(stage).toHaveCount(0);
});

test("⇧F to leave and ⇧F straight back keeps stage mode on, on the whole screen", async ({ page, app }) => {
  await boot(page, app);
  await toPerform(page, app);
  const stage = page.locator(".st-stage");
  const full = () => page.evaluate(() => !!document.fullscreenElement);
  const changes = () => page.evaluate(() => window.__fs.changes);
  await page.keyboard.press("Shift+F");
  await expect(stage).toBeVisible();
  // On the whole screen, and the browser has said so.
  await expect.poll(full).toBe(true);
  await expect.poll(changes).toBe(1);

  // ⇧F leaves and ⇧F comes straight back, nothing between them.
  await page.keyboard.press("Shift+F");
  await page.keyboard.press("Shift+F");
  const inFlight = await page.evaluate(() => window.__fs.atShiftF[2]);
  test.info().annotations.push({ type: "race", description: inFlight ? "the second ⇧F came while the exit was in flight" : "the exit landed before the second ⇧F" });
  // The first stage's exit lands and says so, and the new stage is still on
  // (before #575 it closed the new stage, in that same task, so the stage is
  // read after it).
  await expect.poll(changes).toBeGreaterThanOrEqual(2);
  await expect(stage).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/\bst-on\b/);
  await expect(stage.locator(".st-name")).toHaveText("Glass Pad");
  // It asked for the whole screen once the exit had landed, and has it.
  await expect.poll(full).toBe(true);
  await expect(stage).toBeVisible();

  // Esc leaves, and hands the screen back.
  await page.keyboard.press("Escape");
  await expect(stage).toHaveCount(0);
  await expect.poll(full).toBe(false);
});

test("stage mode left before the screen has filled hands the screen back", async ({ page, app }) => {
  await boot(page, app);
  await toPerform(page, app);
  const full = () => page.evaluate(() => !!document.fullscreenElement);
  const changes = () => page.evaluate(() => window.__fs.changes);
  // ⇧F opens it and ⇧F leaves it, nothing between them.
  await page.keyboard.press("Shift+F");
  await page.keyboard.press("Shift+F");
  await expect(page.locator(".st-stage")).toHaveCount(0);
  const filled = await page.evaluate(() => window.__fs.atShiftF[1]);
  test.info().annotations.push({ type: "race", description: filled ? "the screen had filled before ⇧F left" : "⇧F left before the screen had filled" });
  // The screen fills, as the first ⇧F asked, and is handed back: two
  // changes, and the page is not on the whole screen.
  await expect.poll(changes).toBe(2);
  await expect.poll(full).toBe(false);
  await expect(page.locator(".st-stage")).toHaveCount(0);
});

test("⇧F is stage mode in PERFORM only; in PATCH it is the accented F", async ({ page, app }) => {
  await boot(page, app);
  // PATCH: ⇧F plays F, harder, and no stage opens.
  await app.level("patch");
  await expect(page.locator('.rail-stop[data-level="patch"]')).toHaveAttribute("aria-current", "location");
  await silent(page, app);
  await page.keyboard.down("Shift");
  await page.keyboard.down("F");
  await sounds(page, app);
  await page.keyboard.up("F");
  await page.keyboard.up("Shift");
  await expect(page.locator(".st-stage")).toHaveCount(0);
  // PERFORM: ⇧F opens the stage, and plays nothing: not a frame of sound
  // while it opens and for the quiet window after.
  await toPerform(page, app);
  await silent(page, app);
  await page.evaluate(() => window.__loudestFrom());
  await page.keyboard.press("Shift+F");
  await expect(page.locator(".st-stage")).toBeVisible();
  await app.quiet();
  expect(await page.evaluate(() => window.__loudest()), "⇧F played in PERFORM").toBeLessThan(-60);
  await page.keyboard.press("Escape");
  await expect(page.locator(".st-stage")).toHaveCount(0);
});

test("Tab stays inside stage mode, and focus comes back where it was", async ({ page, app }) => {
  await boot(page, app);
  await toPerform(page, app);
  const bright = page.locator('.pf-knob[data-i="0"]');
  await bright.focus();
  await page.keyboard.press("Shift+F");
  await expect(page.locator(".st-stage")).toBeVisible();
  const inside = () => page.evaluate(() => !!document.activeElement && !!document.activeElement.closest(".st-stage"));
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    expect(await inside(), `Tab ${i + 1} stays on the stage`).toBe(true);
  }
  // What is behind it can't be reached at all.
  expect(await page.evaluate(() => document.querySelector(".app").inert)).toBe(true);
  // Space on the stage plays, rather than pressing anything behind it.
  await page.locator(".st-stage").focus();
  await silent(page, app);
  await page.keyboard.press(" ");
  await sounds(page, app);
  await page.keyboard.press(" ");
  await silent(page, app);
  await page.keyboard.press("Escape");
  await expect(page.locator(".st-stage")).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement === document.querySelector('.pf-knob[data-i="0"]'))).toBe(true);
  expect(await page.evaluate(() => document.querySelector(".app").inert)).toBe(false);
});

for (const [width, height] of [[1440, 900], [375, 547]]) test.describe(`stage mode, ${width} × ${height}`, () => {
  test.use({ viewport: { width, height } });

  test(`at ${width} × ${height} a refusal said in stage mode is in sight, clear of the wordmark, its lamp and the ×`, async ({ page, app }) => {
    await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
    await app.level("perform");
    await app.reached();
    await page.keyboard.press("Shift+F");
    const stage = page.locator(".st-stage");
    await expect(stage).toBeVisible();
    // ⌘Z with nothing to take back, outside PATCH, refuses and says why.
    await page.keyboard.press("ControlOrMeta+z");
    const toast = page.locator(".toast.urgent", { hasText: "Nothing to undo here" });
    await expect(toast).toBeVisible({ timeout: 5_000 });
    // It is on top of the stage where it stands, not under it.
    await expect.poll(() => toast.evaluate((t) => {
      const r = t.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!hit && t.contains(hit);
    }), "the toast is over the stage").toBe(true);
    // …between what stands at the stage's two ends.
    await expect.poll(() => toast.evaluate((t) => {
      const r = t.getBoundingClientRect();
      return [".st-brand .word", ".st-brand .lamp", ".st-leave"].filter((q) => {
        const o = document.querySelector(q).getBoundingClientRect();
        return o.width > 0 && o.left < r.right && o.right > r.left && o.top < r.bottom && o.bottom > r.top;
      });
    }), "what the toast covers").toEqual([]);
    // …and the stage's own line says it too.
    await expect(stage.locator(".st-hint")).toContainText("Nothing to undo here");
  });
});
