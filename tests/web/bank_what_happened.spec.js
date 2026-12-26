// A generation's message counts what it did, and its WHAT HAPPENED? button
// leads to the names of what it replaced (#786).
//
// - After a generation that replaced sounds, its message carries the button
//   (the first generation ever has it besides, and starts the walkthrough).
//   Pressed, it opens the pool's REPLACED fold, with each replaced name in
//   view and the focus on the list; on a phone, the bank's sheet opens
//   first.
// - A stopped generation says so in its count and has the button too.
// - If a later generation has replaced sounds by the time of the press, the
//   fold shows what it then holds, under its own generation's number.
// - The button is a receipt's: ⌘Z does not press it, and the message's
//   window is the usual seven seconds.
//
// The generation is the spec's, as in bank_lineage.spec.js: its `refine`
// never reaches the engine (`app.stall`), and its end is posted to main as
// the worker posts it. What the worker says after a reload (the generation
// that ended while the page was away) is proved where the worker is
// (tests/worker), and the count's words in apps/web/tests/words.test.mjs.
const { test, expect, goLevel } = require("./fixtures");

async function whole(app) {
  await app.engine((timeout) => expect.poll(async () => {
    const f = await app.facts();
    return !!(f.ranked && f.ranked.length >= 40 && f.views);
  }, { timeout }).toBe(true), { ms: 60_000 });
  return app.facts();
}

/** The app up with a whole pool, and a generation held at its start. */
async function held(page, app, { seen = true } = {}) {
  await app.boot({ random: 20260928, reuseRenders: true, seen });
  const s = await whole(app);
  await goLevel(page, "evolve");
  await expect(page.locator("#evolve-wrap")).toBeVisible();
  await app.hold([{ views: true }, { ranked: true }, { ratings: true }, { lineage: true }]);
  await app.stall("refine");
  await page.locator("#evolve-btn").click();
  const { rid } = await app.stalled();
  const ids = s.ranked.map((r) => r.id);
  return { s, rid, kid: ids[3], names: (id) => s.ranked.find((r) => r.id === id).name, ids };
}

/** The generation's end, as the worker posts it: `kid` kept, `gone` replaced. */
function ends(app, { s, rid, kid, born = [kid] }, gone, { gen, stopped = false }) {
  return app.inject({
    type: "refined", re: rid,
    views: { ...s.views, ranked: s.ranked.filter((r) => !gone.includes(r.id)), lineage: s.lineage || [] },
    status: { ...s.status, generation: gen },
    born, reasons: [], retired: gone, stopped, bench: null,
  });
}

const button = (page) => page.locator("#toasts .toast-undo", { hasText: /what happened\?/i });

async function namesInView(page, names, gen) {
  await expect(page.locator("#bank-list .bank-group.replaced .bg-fold")).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#bank-list .bank-group.replaced .bg-label")).toHaveText(`replaced · generation ${gen}`);
  const list = page.locator("#bank-list .replaced-names");
  await expect(list).toBeFocused();
  for (const name of names) await expect(list.getByText(name, { exact: true })).toBeInViewport();
}

for (const [label, viewport, touch] of [["a desk", { width: 1440, height: 900 }, false], ["a phone, 402 × 725", { width: 402, height: 725 }, true]]) {
  test.describe(label, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch });

    test(`WHAT HAPPENED? after a generation that replaced sounds shows each replaced name (${label})`, async ({ page, app }) => {
      const g = await held(page, app);
      const gone = g.ids.slice(-3);
      const gen = (g.s.status.generation || 0) + 1;
      await ends(app, g, gone, { gen });
      await app.toast(`Generation ${gen}: 1 new sound, 3 replaced.`);
      await button(page).click();
      await namesInView(page, gone.map(g.names), gen);
      // The bank is drawn again (the engine's news lands): the focus stays.
      await app.inject({ type: "status", status: g.s.status, ratings: { ranked: [], seeds: [], may_replace: [] } });
      await app.quiet();
      await expect(page.locator("#bank-list .replaced-names")).toBeFocused();
    });

    test(`a stopped generation counts as stopped and its button shows its names (${label})`, async ({ page, app }) => {
      const g = await held(page, app);
      const gone = g.ids.slice(-2);
      const gen = (g.s.status.generation || 0) + 1;
      await ends(app, g, gone, { gen, stopped: true });
      await app.toast(`Generation ${gen}, stopped: 1 new, 2 replaced.`);
      await button(page).click();
      await namesInView(page, gone.map(g.names), gen);
    });
  });
}

test("the first generation's button starts the walkthrough with the fold open behind it", async ({ page, app }) => {
  const g = await held(page, app, { seen: false });
  const gone = g.ids.slice(-2);
  const gen = (g.s.status.generation || 0) + 1;
  await ends(app, g, gone, { gen });
  await app.toast(`Generation ${gen}: 1 new sound, 2 replaced.`);
  await button(page).click();
  await expect(page.locator("#bank-tour")).toBeVisible();
  await expect(page.locator("#tour-title")).toHaveText("what a generation is");
  await expect(page.locator("#bank-list .bank-group.replaced .bg-fold")).toHaveAttribute("aria-expanded", "true");
  for (const id of gone) await expect(page.locator("#bank-list .replaced-names").getByText(g.names(id), { exact: true })).toBeVisible();
});

test("a later generation that has taken its place is what the button shows, under its own number", async ({ page, app }) => {
  const g = await held(page, app);
  const first = g.ids.slice(-2);
  const gen = (g.s.status.generation || 0) + 1;
  await ends(app, g, first, { gen });
  await app.toast(`Generation ${gen}: 1 new sound, 2 replaced.`);
  const later = g.ids.slice(-4, -2);
  await ends(app, g, [...first, ...later], { gen: gen + 1 });
  await button(page).first().click();
  await expect(page.locator("#bank-list .bank-group.replaced .bg-label")).toHaveText(`replaced · generation ${gen + 1}`);
  await expect(page.locator("#bank-list .bank-group.replaced .bg-fold")).toHaveAttribute("aria-expanded", "true");
});

test("a message with nothing replaced has no button once the walkthrough is seen, and ⌘Z does not press it", async ({ page, app }) => {
  const g = await held(page, app);
  const gen = (g.s.status.generation || 0) + 1;
  await ends(app, g, [], { gen });
  await app.toast(`Generation ${gen}: 1 new sound.`);
  await expect(button(page)).toHaveCount(0);
  // With sounds replaced: the button is there, and ⌘Z leaves it unpressed.
  const g2 = [g.ids[g.ids.length - 1]];
  await ends(app, g, g2, { gen: gen + 1 });
  await app.toast(`Generation ${gen + 1}: 1 new sound, 1 replaced.`);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.locator("#bank-list .bank-group.replaced .bg-fold")).toHaveAttribute("aria-expanded", "false");
  await expect(button(page)).toBeVisible();
});

test("the generation that ended while the page was away counts its children, and its button shows what it replaced", async ({ page, app }) => {
  const g = await held(page, app);
  const gone = g.ids.slice(-3);
  const gen = (g.s.status.generation || 0) + 1;
  const kids = [g.kid, g.ids[4]];
  const event = (child) => ({ generation: gen, kind: "refine", parent_id: g.ids[0], child_id: child, diff: [], parent_utility: 0.4, child_utility: 0.5 });
  await app.inject({
    type: "pool_trimmed", re: g.rid,
    views: { ...g.s.views, ranked: g.s.ranked.filter((r) => !gone.includes(r.id)), lineage: [...(g.s.lineage || []), ...kids.map(event)] },
    status: { ...g.s.status, generation: gen },
    retired: gone,
  });
  await app.toast("While you were away: 2 new sounds, 3 replaced.");
  await button(page).click();
  await namesInView(page, gone.map(g.names), gen);
});

test("a generation that ended while the page was away, with no lineage to count its children from, says only what it replaced, and its button shows the names", async ({ page, app }) => {
  const g = await held(page, app);
  const gone = g.ids.slice(-2);
  const gen = (g.s.status.generation || 0) + 1;
  await app.inject({
    type: "pool_trimmed", re: g.rid,
    views: { ...g.s.views, ranked: g.s.ranked.filter((r) => !gone.includes(r.id)), lineage: g.s.lineage || [] },
    status: { ...g.s.status, generation: gen },
    retired: gone,
  });
  await app.toast("While you were away: 2 sounds replaced.");
  await button(page).click();
  await namesInView(page, gone.map(g.names), gen);
});

test("a generation whose trim retired only its own children keeps the sentence it had, with the names", async ({ page, app }) => {
  const g = await held(page, app);
  const gen = (g.s.status.generation || 0) + 1;
  const kid = g.ids.at(-1);
  const event = { generation: gen, kind: "refine", parent_id: g.ids[0], child_id: kid, diff: [], parent_utility: 0.4, child_utility: 0.5 };
  await app.inject({
    type: "pool_trimmed", re: g.rid,
    views: { ...g.s.views, ranked: g.s.ranked.filter((r) => r.id !== kid), lineage: [...(g.s.lineage || []), event] },
    status: { ...g.s.status, generation: gen },
    retired: [kid],
  });
  const said = await app.toast(/^The generation that was breeding when you left has ended\. It replaced /);
  expect(said).toContain(g.names(kid));
  await expect(button(page)).toHaveCount(0);
});

test.describe("a phone, 375 × 547", () => {
  test.use({ viewport: { width: 375, height: 547 }, hasTouch: true, isMobile: true });

  // The approved wording, with its button, in the widest cases: two digits.
  for (const [label, gen, stopped] of [["ended", 3, false], ["stopped, two digits", 12, true]]) {
    test(`a generation's message with its button is two lines (${label})`, async ({ page, app }) => {
      const g = await held(page, app);
      const gone = g.ids.slice(-10);
      const born = g.ids.slice(0, 10);
      await app.inject({
        type: "refined", re: g.rid,
        views: { ...g.s.views, ranked: g.s.ranked.filter((r) => !gone.includes(r.id)), lineage: g.s.lineage || [] },
        status: { ...g.s.status, generation: gen },
        born, reasons: [], retired: gone, stopped, bench: null,
      });
      await app.toast(`Generation ${gen}${stopped ? ", stopped" : ""}: ${stopped ? "10 new" : "10 new sounds"}, 10 replaced.`);
      const msg = page.locator("#toasts .toast:has(.toast-undo) .toast-msg");
      const lines = await msg.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
      expect(lines, "the message with its button takes more than two lines").toBeLessThanOrEqual(2);
    });
  }
});
