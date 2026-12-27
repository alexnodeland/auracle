// Booth mode: the instrument plays itself when nobody is at the keys, and a
// visitor's first touch hands it over.
//
// Walked on the real engine with a short idle (`?booth=3`): attract starts in
// PERFORM, holds a chord and moves two named controls; one key press stops it
// on the spot (banner gone, Wander and Blend home) — and nothing it did was
// counted as a pick. Attract runs quiet: its offers are never answered.
const { test, expect, atLevel, goLevel, more } = require("./fixtures");

test("attract plays in PERFORM, hands over on a key, and teaches nothing", async ({ page, app }) => {
  // A first visit (the warm start and the tours not yet seen), seeded.
  await app.boot({ warmed: false, seen: false, query: "?booth=3" });
  await page.locator("#warm-skip").click();
  const picks = await page.locator("#duel-count").textContent();

  await expect(page.locator("#booth-attract")).not.toHaveClass(/hidden/, { timeout: 30_000 });
  await app.engine((timeout) => expect(page.locator("#ba-cap")).toContainText("under one hand", { timeout }), { ms: 90_000 });
  await atLevel(page, "perform");
  // The band has the place of a first visit's steps, which wait for it.
  const steps = page.locator("#guide").getByRole("button");
  await expect(steps, "the first steps' ×, under the band").toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() =>
      [0, 1, 2, 3, 4, 5].some((i) => Number(document.querySelector(`.pf-knob[data-i="${i}"]`).getAttribute("aria-valuenow")) !== 0),
    ), { message: "the invisible hand moves a named control" })
    .toBe(true);

  await page.keyboard.press("h");
  await expect(page.locator("#booth-attract")).toHaveClass(/hidden/, { timeout: 5000 });
  await expect(steps, "the band gone").toHaveCount(1);
  // Given the time to, nothing it did is counted as a pick.
  await app.quiet();
  // Blend at Yours, with no offer up, and Wander (the last of the dials)
  // home.
  await expect(page.locator("#view-perform .blend input")).toHaveValue("0");
  await expect(page.locator('.pf-knob[data-i="7"]')).toHaveAttribute("aria-valuenow", "0.00");
  expect(await page.locator("#duel-count").textContent()).toBe(picks);
  // Nor was one on its way: no pick was sent to the engine, from EVOLVE's
  // table or from PERFORM's offers (an answered offer reaches TAUGHT only on
  // the engine's reply).
  expect(await app.sentCount("record_duel"), "a pick sent from EVOLVE's table").toBe(0);
  expect(await app.sentCount("perform_record"), "an offer's answer sent as a pick").toBe(0);
});

test("with seven controls on the panel, a key puts Wander home and leaves the seventh where it was", async ({ page, app }) => {
  // It counted six controls, so what it put home as Blend was the seventh:
  // a visitor's first key threw it to its low end.
  await app.boot();
  await goLevel(page, "perform");
  await more(page, "Arrange your controls");
  await page.locator(".pp-row", { has: page.locator(".pp-name", { hasText: /^Bite$/ }) }).locator(".pp-place").click();
  await expect.poll(async () => (await app.savedUi())?.perf?.panel?.length, { timeout: 30_000 }).toBe(7);
  await app.visit("/?booth=3");
  await app.engine((timeout) => expect(page.locator("#ba-cap")).toContainText("under one hand", { timeout }), { ms: 90_000 });
  // Every value it takes: one this sound can't turn springs back.
  const seventh = page.locator('.pf-knob[data-i="6"]');
  await expect(seventh).toHaveAttribute("aria-label", "Bite");
  await seventh.evaluate((e) => {
    window.__was = [e.getAttribute("aria-valuenow")];
    new MutationObserver(() => window.__was.push(e.getAttribute("aria-valuenow"))).observe(e, { attributeFilter: ["aria-valuenow"] });
  });
  await page.keyboard.press("h");
  await expect(page.locator("#booth-attract")).toHaveClass(/hidden/, { timeout: 5000 });
  await app.quiet();
  expect([...new Set(await page.evaluate(() => window.__was))], "what the seventh read").toEqual(["0.00"]);
  await expect(page.locator(".pf-wander")).toHaveAttribute("aria-valuenow", "0.00");
});
