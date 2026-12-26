// The first minute, as a visitor at a booth would spend it.
//
// A booth critique found the first-run elicitation losing most of what it was
// told: a user who listened to the nine presets before choosing (≈25 s) got 3
// of 18 preferences recorded and fifteen "that patch is gone" toasts, because
// the nine inserts went into a full pool one message at a time and the six
// unpicked presets evicted each other before their duels were logged. This
// walks that slow path — hear three, wait, pick three — and requires all 18.
//
// It also checks the two stacking bugs the same pass found on this screen and
// the next: the ▶ on a warm-start card has to be the element under the
// pointer (a card lifted over it turned "hear this" into "pick this"), and
// PERFORM has to name the patch that is playing, not the one before it.
//
// And the toast a session opens with while its pool fills says what is true
// at the level it opens on (#531): on PERFORM, where the app opens, that
// the rest of the sounds are still arriving; on EVOLVE, to start picking
// too. It said *Start picking.* on PERFORM, where there is nothing to pick.
const { test, expect, goLevel, runCommand } = require("./fixtures");

/** A warm-start card heard before choosing, between its ▶ and its stop: a
 *  listener's pace. */
const HEAR_MS = 1500;
/** A key held long enough to be played. */
const KEY_HELD_MS = 300;

/** A first visit, as at a booth: the warm start and the tours not yet seen,
 *  seeded. */
const firstVisit = (app) => app.boot({ warmed: false, seen: false });

test("warm start: a slow chooser keeps all 18 preferences", async ({ page, app }) => {
  // What the veil's sub-line said while the veil was up.
  await page.addInitScript(() => {
    const said = (window.__veilSub = []);
    document.addEventListener("readystatechange", () => {
      if (document.readyState !== "interactive") return;
      const boot = document.getElementById("boot");
      const sub = document.getElementById("boot-sub");
      // index.html's head may have said it before this watch began.
      const look = () => {
        const t = sub.textContent.trim();
        if (t && !boot.classList.contains("done") && t !== said[said.length - 1]) said.push(t);
      };
      look();
      new MutationObserver(look).observe(sub, { childList: true, characterData: true, subtree: true });
    });
  });
  await firstVisit(app);
  // The veil carried the line, and its sub-line the init's own pool.
  await expect(page.locator("#boot .boot-tag")).toHaveText("A synthesizer that grows toward you");
  await expect(page.locator("#boot .boot-desc")).toHaveText("Pick the sound you'd reach for. It learns your ear, and every generation grows a little closer.");
  expect(await page.evaluate(() => window.__veilSub), "the veil's sub-line, while it was up").toEqual(["listening to 40 sounds: you start as soon as the first 8 land"]);
  await app.engine((timeout) => expect(page.locator("#warmstart")).not.toHaveClass(/\bhidden\b/, { timeout }), { ms: 30_000 });

  // The ▶ is on top of its card.
  const onTop = await page.evaluate(() => {
    const b = document.querySelector(".warm-cell .wi-play");
    const r = b.getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b;
  });
  expect(onTop, "the warm-start ▶ is covered by its card").toBe(true);

  // Hear three (each preview inserts a preset into the pool), then take the
  // time a listener takes while the pool keeps filling behind the modal: the
  // picks land in a full pool, where the inserts used to evict each other.
  const plays = page.locator(".warm-cell .wi-play");
  for (let i = 0; i < 3; i++) {
    await plays.nth(i).click();
    // eslint-disable-next-line playwright/no-wait-for-timeout -- a card heard before choosing, a listener's pace
    await page.waitForTimeout(HEAR_MS);
    await plays.nth(i).click(); // stop
  }
  await app.fullPool();

  const cards = page.locator(".warm-cell .warm-item");
  for (const i of [1, 4, 7]) await cards.nth(i).click();
  await page.locator("#warm-go").click();

  await app.engine((timeout) => expect(page.locator("#duel-count")).toHaveText("18", { timeout }), { ms: 60_000 });
  // Every toast said, not only those still up: one that came and went is
  // in the tap's list.
  expect((await app.toasts()).filter((t) => /is gone/.test(t)), "a pick was refused as gone").toEqual([]);

  // PERFORM names what is playing.
  await goLevel(page, "perform");
  await expect
    .poll(async () => [await page.locator(".pf-name").textContent(), await page.locator("#live-label").textContent()], { timeout: 20_000 })
    .toEqual([await page.locator("#live-label").textContent(), await page.locator("#live-label").textContent()]);
});

// Someone who walks up cold gets the whole loop in three moves, each ticked off
// when it happens, and then the levels' two (shell_zoom, guide_pill); an
// engineer gets the numbers behind the controls on request.
test("PERFORM's first steps tick off as they happen; measurements are one command away", async ({ page, app }) => {
  await firstVisit(app);
  await page.locator("#warm-skip").click();
  // The preset can land after the tab opens: until PERFORM names it, "controls
  // reach" may be the previous patch's, and a turn made then is a turn on a
  // patch still being measured. Opened as a player opens it, and waited for
  // until PERFORM names it and its controls reach (`app.openOnPerform`).
  await app.openOnPerform("Glass Pad");
  await expect(page.locator(".pf-step.now")).toContainText("Play a key");
  await page.keyboard.down("a");
  // eslint-disable-next-line playwright/no-wait-for-timeout -- a key held to be played
  await page.waitForTimeout(KEY_HELD_MS);
  await page.keyboard.up("a");
  // Step 2 names a control that turns on this patch ("Turn BRIGHT: drag up or down").
  await expect(page.locator(".pf-step.now")).toContainText(/Turn [A-Z]+: drag up or down/);
  const box = await page.locator(".pf-knob").nth(0).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - i * 8);
  await page.mouse.up();
  await expect(page.locator(".pf-step.now")).toContainText("Press OFFER");
  await page.locator("[data-pad]", { hasText: "Offer" }).click();
  await expect(page.locator(".pf-step.now")).toContainText(/zoom out to TASTE/);
  // engineer mode
  await runCommand(page, "Show measurements");
  const t = await page.locator(".pf-knob[data-i='0']").getAttribute("title");
  expect(t).toContain("purity");
});

// Skipping the warm start says where the rest is found, by its keys: a touch
// screen has none, its pill says how to play it, and the toast covered both
// of EVOLVE's drawings on a phone.
test("skipping the warm start with a mouse says which keys to press", async ({ page, app }) => {
  await firstVisit(app);
  await page.locator("#warm-skip").click();
  await expect(page.locator("#toasts .toast")).toHaveText(/^Press a key to hear it\. (⌘|Ctrl )K lists what you can do, with its keys\.$/);
});

test.describe("a phone, 402 × 725", () => {
  test.use({ viewport: { width: 402, height: 725 }, hasTouch: true, isMobile: true });

  test("skipping the warm start on a touch screen names no key: the pill says how to play it, and no toast shows", async ({ page, app }) => {
    // Every toast the page has shown, however briefly.
    await page.addInitScript(() => {
      window.__toasts = [];
      document.addEventListener("DOMContentLoaded", () => {
        new MutationObserver((all) => all.forEach((m) => m.addedNodes.forEach((n) => window.__toasts.push(n.textContent)))).observe(document.getElementById("toasts"), { childList: true });
      });
    });
    await firstVisit(app);
    await page.locator("#warm-skip").tap();
    await expect(page.locator("#guide .pf-step.now")).toHaveText(/Tap Keys, then play the keybed/);
    await expect(page.locator("#warmstart")).toBeHidden();
    expect(await page.evaluate(() => window.__toasts), "toasts shown").toEqual([]);
  });
});

// While the warm start is open, PERFORM measures its cards in the background
// against this session's model, one at a time, once the pool has filled (so
// the fill is not slowed), without putting any of them into the pool: the
// pick the player lands on is then measured already, not only shipped.
test("the warm start measures its cards in the background while it is open", async ({ page, app }) => {
  // Before and after are counted, not timed: Chrome coarsens its clocks to
  // 100 us, and a post made just after the pool-full mark, in the same
  // handler, could carry a timestamp one tick before the mark's. So the mark
  // records how many requests the tap had seen posted by then.
  await page.addInitScript(() => {
    const mark = performance.mark.bind(performance);
    performance.mark = (name, opts) => {
      if (name === "auracle:pool-full" && window.__fullAt == null) window.__fullAt = window.__tap.sent.length;
      return mark(name, opts);
    };
  });
  await firstVisit(app);
  await app.engine((timeout) => expect(page.locator("#warmstart")).not.toHaveClass(/\bhidden\b/, { timeout }), { ms: 30_000 });
  // Nothing is measured before the pool is full…
  await app.engine((timeout) => page.waitForFunction(() => window.__fullAt != null, null, { timeout }), { ms: 200_000 });
  const early = await page.evaluate(() => window.__tap.sent.slice(0, window.__fullAt).filter((s) => s.type === "perform_wire" && s.m.bg).length);
  expect(early, "a card was measured while the pool was still filling").toBe(0);
  // …then the cards are, in the background, while the card is still open:
  // PERFORM's measurements, renders each, one after the other, bounded as
  // PERFORM's growth is on a CI runner (perform_budget.js FLOOR_MS there).
  // Not `app.offerBudget`: its probe walks wait behind these very
  // measurements.
  await app.engine(
    (timeout) => expect.poll(async () => (await app.sent({ type: "perform_wire", bg: true })).length, { timeout }).toBeGreaterThanOrEqual(2),
    { ms: 240_000 },
  );
  await expect(page.locator("#warmstart")).not.toHaveClass(/\bhidden\b/);
  const loads = await app.sentCount("load_preset");
  expect(loads, "measuring a card inserted it into the pool").toBe(0);
});

test("the toast a session opens with while its pool fills says on PERFORM only that the rest are arriving", async ({ page, app }) => {
  await app.boot();
  await expect(page.locator("body")).toHaveAttribute("data-level", "perform");
  const said = await app.toast(/still arriving/);
  expect(said).toMatch(/^\d+ more sounds? (is|are) still arriving\.$/);
});

test("the toast a session opens with while its pool fills says on EVOLVE to start picking", async ({ page, app }) => {
  // The level a session opens on when it was last left there.
  await page.addInitScript(() => localStorage.setItem("auracle-view", "evolve"));
  await app.boot();
  await expect(page.locator("body")).toHaveAttribute("data-level", "evolve");
  const said = await app.toast(/still arriving/);
  expect(said).toMatch(/^Start picking\. \d+ more sounds? (is|are) still arriving\.$/);
});
