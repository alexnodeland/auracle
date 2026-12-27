// PERFORM's pad keys (ADR-018): N offers (the next while B holds one), B held
// peeks, ⇧↵ takes, ↵ keeps with no control focused, ⇧⌫ goes back. N is
// ANOTHER PAIR in EVOLVE.
//
// - N asks for an offer, and with one up it passes on it and asks again.
//   B held goes to the offer, and let go comes back to where the switch
//   between the two was. ⇧↵ takes B.
// - ↵ keeps only when no control has focus: with a dial focused it is the
//   dial's own (its long-press sweep), and nothing is kept. ⇧⌫ goes back. With
//   the sound at home, each says there is nothing to do.
// - The keys yield to a text field and to a modal dialog, and the note keys
//   still play in PERFORM.
//
// The offers asked for are read through the fixture's tap.
const { test, expect, PERFORM_SEED } = require("./fixtures");
const { blendOf, saysOf } = require("./offer_page");

const blur = (page) => page.evaluate(() => document.activeElement?.blur());
// The offers a press or a key asks for (not a spare grown in the background).
const offersAsked = async (app) => (await app.sent({ type: "perform_offer", bg: false })).length;

/** Drag a dial vertically by `dy` px (negative is up) with the mouse. */
async function drag(page, loc, dy) {
  const b = await loc.boundingBox();
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy, { steps: 10 });
  await page.mouse.up();
}

/** Slide the switch, under the faces, most of the way to B with the mouse. */
async function slideBlend(page) {
  const b = await blendOf(page).boundingBox();
  await page.mouse.move(b.x + 20, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.7, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(saysOf(page)).toHaveText(/^[5-9]\d%$/);
}

test("N offers and, with B full, passes and offers again; B held peeks; ⇧↵ takes, after a slide too", { tag: "@slow" }, async ({ page, app }) => {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform("Glass Pad");
  const OFFER_MS = await app.offerBudget({ waits: 2 });
  const n0 = await offersAsked(app);
  await page.keyboard.press("n");
  await expect.poll(() => offersAsked(app)).toBe(n0 + 1);
  await expect(page.locator(".pf-offer")).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
  await expect(page.locator(".pf-main")).toHaveText("Take it");
  // The switch slid with the mouse, then B held is all of the offer; let go,
  // it is where the slide left it.
  await slideBlend(page);
  const slid = await saysOf(page).textContent();
  await page.keyboard.down("b");
  await expect(saysOf(page)).toHaveText("Offer");
  await page.keyboard.up("b");
  await expect(saysOf(page)).toHaveText(slid);
  // With the switch focused from the keyboard (a range is a control, not a text
  // field), N still brings the next: a pass on B (unheard, so not counted) and
  // another offer.
  await blendOf(page).getByRole("slider").focus();
  await page.keyboard.press("n");
  await expect(page.locator("#toasts")).toContainText("Passed on the offer. Not counted");
  await expect.poll(() => offersAsked(app)).toBe(n0 + 2);
  await expect(page.locator(".pf-offer")).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
  // Slid again with the mouse (which leaves no focus), and focused from
  // the keyboard too: ⇧↵ takes either way, and the sound in hand is the offer.
  await slideBlend(page);
  expect(await page.evaluate(() => document.activeElement === document.body), "a slide leaves no focus").toBe(true);
  await blendOf(page).getByRole("slider").focus();
  await page.keyboard.press("Shift+Enter");
  await app.engine((timeout) => expect(page.locator(".pf-name")).toHaveText("Glass Pad (taken offer)", { timeout }), { ms: 60_000 });
  await expect(page.locator(".pf-offer")).not.toHaveClass(/\bready\b/);
});

test("↵ keeps after a mouse turn, a dial reached with the keyboard keeps its own Enter, ⇧⌫ goes back, and at home each says there is nothing to do", async ({ page, app }) => {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform("Glass Pad");
  // Glass Pad plays at once on its shipped wiring and is measured again in
  // the background ("re-checking"). That measurement landing re-centres the
  // controls at the sound in hand, so they read zero (#442): landed after
  // the turn below, it put the dial at 0 where the test waits for its
  // sweep to return to where it was. It lands first, before any hand.
  await expect.poll(async () => (await app.sent({ type: "perform_wire" })).length, { timeout: 30_000 }).toBeGreaterThan(0);
  await app.answered({ types: ["perform_wire"] });
  await app.engine((timeout) => expect(page.locator(".pf-status")).not.toContainText(/re-checking|listening/, { timeout }), { ms: 30_000 });
  const bar = page.locator(".pf-moved");
  // At home: nothing to keep, nothing to go back to. (The level's stop the
  // spec clicked to get here is a button, whose Enter is its own.)
  await blur(page);
  await page.keyboard.press("Enter");
  await expect(page.locator("#toasts")).toContainText("Nothing to keep: this sound is home.");
  await page.keyboard.press("Shift+Backspace");
  await expect(page.locator("#toasts")).toContainText("Nothing to go back to: this sound is home.");
  // A dial reached with the keyboard and turned there keeps its focus, and
  // ↵ is its own (its sweep through both ends and back): nothing is kept.
  // Waited out, so the sweep's return does not land after the Keep below.
  const k = page.locator(".pf-deck .pf-knob:not(.search):not(.pending):not(.half-hi)").first();
  await k.focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowUp");
  await expect(bar).toHaveClass(/\bon\b/);
  const at = await k.getAttribute("aria-valuenow");
  await page.keyboard.press("Enter");
  await expect(k).not.toHaveAttribute("aria-valuenow", at, { timeout: 5_000 });
  await expect(k).toHaveAttribute("aria-valuenow", at, { timeout: 10_000 });
  await expect(bar).toHaveClass(/\bon\b/);
  await expect(page.locator("#toasts")).not.toContainText("Kept: this is home now.");
  // A dial turned with the mouse leaves no focus: ↵ is Keep.
  await drag(page, k, -60);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await page.keyboard.press("Enter");
  await app.engine((timeout) => expect(page.locator("#toasts")).toContainText("Kept: this is home now.", { timeout }), { ms: 15_000 });
  await expect(bar).not.toHaveClass(/\bon\b/);
  // Moved again with the mouse, ⇧⌫ glides back home.
  await drag(page, k, -60);
  await expect(bar).toHaveClass(/\bon\b/);
  await page.keyboard.press("Shift+Backspace");
  await expect(bar).not.toHaveClass(/\bon\b/, { timeout: 10_000 });
});

test("the pad keys yield to a text field and a modal, the note keys still play, and N in EVOLVE is another pair", async ({ page, app }) => {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform("Glass Pad");
  const n0 = await offersAsked(app);
  // Typed into Find a sound: letters, not an offer asked for (n), nor one asked
  // after (b, which says so with none up).
  const t0 = await app.toastMark();
  const find = page.locator("#bank-find");
  await find.click();
  await page.keyboard.type("nb");
  await expect(find).toHaveValue("nb");
  expect((await app.toasts(t0)).filter((t) => /offer/i.test(t))).toEqual([]);
  await find.fill("");
  // Under ⌘K's list (a modal, opened here by ?): nothing either; the n is
  // the list's field's.
  await blur(page);
  await page.keyboard.press("?");
  await expect(page.locator("#cmdk")).toBeVisible();
  await page.keyboard.press("n");
  await expect(page.locator("#cmdk-input")).toHaveValue("n");
  await page.keyboard.press("Escape");
  await expect(page.locator("#cmdk")).toBeHidden();
  // An offer is asked for in the keydown itself, so none asked by now is none.
  expect(await offersAsked(app), "no offer asked for from a text field or under a modal").toBe(n0);
  // The note keys still play in PERFORM, beside the pad keys.
  await page.keyboard.down("a");
  await expect(page.locator('.pkey[data-note="60"]')).toHaveClass(/\bdown\b/);
  await page.keyboard.up("a");
  // In EVOLVE, N deals another pair.
  await app.level("evolve");
  const name = page.locator("#name-a");
  await app.engine((timeout) => expect(name).not.toHaveText("sound a", { timeout }), { ms: 60_000 });
  const before = await name.textContent();
  // N again until the next pair is dealt: one pressed while none waits is
  // said and changes nothing.
  await app.engine(
    (timeout) =>
      expect(async () => {
        await page.keyboard.press("n");
        await expect(name).not.toHaveText(before, { timeout: 5_000 });
      }).toPass({ timeout }),
    { ms: 60_000 },
  );
});
