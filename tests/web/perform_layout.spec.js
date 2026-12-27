// PERFORM is laid out as the specimen's well and panel (Plan-008 PR C1), and
// every function it had keeps a place in it.
//
// - At 1000, 1280 and 1440 px the sound is on the left (the cap, the name,
//   the well with its face) and what you turn is on the right (the
//   dials, WANDER the last of them, the row of buttons), with the pads
//   above the keybed and no pad's words past its edge, and each value under
//   the hood, in How it works, whole (at 1000 px a row has the column's width; at
//   1280 and 1440 the rows stand two or three across), on Glass Pad's
//   values, none of them the balance's ten characters.
// - XY and How it works are modes of the well, one at a time, over the face
//   dimmed behind. (perform_menu.spec.js opens and leaves them.)
// - The switch between your sound and the offer (blend.js) is under the two
//   faces, shown only while there is an offer.
// - Freeze is a tap on Wander (or Enter on it), and says so on Wander.
// - Back and Keep show exactly when the sound has left home; Back glides it
//   home and Keep makes it home, and either way they go.
// - Pass passes on the offer without growing another: heard, it is recorded as
//   N's pass is (`perform_record`, took false) after its window, and its
//   UNDO brings B back.
const { test, expect, PERFORM_SEED, more } = require("./fixtures");
const { blendOf, hearOffer } = require("./offer_page");

/** A control that turns up on this patch, focused. */
async function turnUp(page, presses = 8) {
  const k = page.locator(".pf-deck .pf-knob:not(.search):not(.pending):not(.half-hi)").first();
  await k.focus();
  for (let i = 0; i < presses; i++) await page.keyboard.press("ArrowUp");
  return k;
}

async function grow(page, ms) {
  await page.locator("[data-pad=offer]").click();
  await expect(page.locator(".pf-offer")).toHaveClass(/\bready\b/, { timeout: ms });
}

// What PERFORM asked the engine for, through the fixture's tap: the offers a
// press asks for (not a spare grown in the background), and the picks it
// records.
const asked = async (app) => (await app.sent({ type: "perform_offer", bg: false })).length;
const records = async (app) => (await app.sent({ type: "perform_record" })).map((m) => ({ took: !!m.took }));

// How large a dial is at the least, where its column leaves it 96 px and where not.
for (const [width, height, dial] of [[1000, 760, 72], [1280, 800, 95], [1440, 900, 95]]) {
  test.describe(`a ${width} px window`, () => {
    test.use({ viewport: { width, height } });
    test(`PERFORM is a well and a panel at ${width} px, its pads above the keybed and whole, and the hood's values whole`, async ({ page, app }) => {
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await app.openOnPerform("Glass Pad");
      await app.engine((timeout) => expect(page.locator(".pf-faces > .pf-face img.face")).toHaveCount(1, { timeout }), { ms: 60_000 });
      const box = await page.evaluate(() => {
        const r = (sel) => {
          const b = document.querySelector(sel).getBoundingClientRect();
          return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height };
        };
        // The dials, then the row's pads that show.
        const pads = [...document.querySelectorAll(".pf-deck > .pf-knob, .pf-pads [data-pad]")].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => e.getAttribute("aria-label") || e.textContent.trim());
        const cut = [...document.querySelectorAll(".pf-pads [data-pad], .pf-pads .pf-k-name")]
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.textContent.trim());
        return { well: r(".pf-well"), right: r(".pf-right"), deck: r(".pf-deck"), pads: r(".pf-pads"), keybar: r(".keybar"), order: pads, cut, dial: r(".pf-deck .pf-knob svg"), name: parseFloat(getComputedStyle(document.querySelector(".pf-deck .pf-k-name")).fontSize), main: r(".pf-main"), face: r(".pf-faces > .pf-face") };
      });
      // Two columns: the sound on the left, what you turn on the right.
      expect(box.right.left, "the panel is right of the sound").toBeGreaterThanOrEqual(box.well.right - 1);
      expect(box.well.width).toBeGreaterThan(200);
      expect(box.well.height).toBeGreaterThan(200);
      expect(box.deck.left).toBeGreaterThanOrEqual(box.right.left - 1);
      // The dials and the pad row, in their order, the row above the keybed,
      // and nothing in it cut.
      expect(box.order).toEqual(["Bright", "Snap", "Motion", "Body", "Grit", "Space", "Wander", "Offer"]);
      expect(box.pads.bottom, "the pads are above the keybed").toBeLessThanOrEqual(box.keybar.top + 1);
      expect(box.cut, "words past their edge").toEqual([]);
      // The dials and their names are as large as their half lets them be, and the
      // buttons stand on the drawing's foot, 0.03 of its picture over the picture's.
      expect(box.dial.width, "a dial").toBeGreaterThanOrEqual(dial);
      expect(box.name, "its name").toBeGreaterThan(14);
      expect(Math.abs(box.face.bottom - 0.03 * box.face.height - box.main.bottom), "from the drawing's foot to the main button's").toBeLessThan(4);
      // Under the hood, every value whole, in its own units.
      // (Cut by a pixel is cut: 56 px in 55 read "1.78 k…".)
      await more(page, "How it works");
      const vals = await page.locator(".pf-hood-val").evaluateAll((all) => all.filter((e) => e.clientWidth).map((e) => [e.textContent.trim(), e.scrollWidth - e.clientWidth]));
      expect(vals.length, "values under the hood").toBeGreaterThan(0);
      expect(vals.filter(([, past]) => past > 0), "values under the hood cut").toEqual([]);
    });
  });
}

test("XY is a mode of the well: the field over the dimmed face, moving two controls, and How it works takes its place", async ({ page, app }) => {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform("Glass Pad");
  const well = page.locator(".pf-well");
  await expect(page.locator(".pf-xy")).toBeHidden();
  await more(page, "XY pad");
  await expect(well).toHaveAttribute("data-mode", "xy");
  await expect(page.locator(".pf-xy-field")).toBeVisible();
  await expect(page.locator(".pf-xy select")).toHaveCount(2);
  // The face stays, dimmed behind the field.
  expect(Number(await page.locator(".pf-faces").evaluate((e) => getComputedStyle(e).opacity))).toBeLessThan(0.5);
  // The field moves the knobs it is on.
  const f = await page.locator(".pf-xy-field").boundingBox();
  await page.mouse.click(f.x + f.width * 0.8, f.y + f.height * 0.2);
  await expect(page.locator(".pf-moved")).toHaveClass(/\bon\b/);
  await more(page, "How it works");
  await expect(well).toHaveAttribute("data-mode", "how");
  await expect(page.locator(".pf-why-body")).toBeVisible();
  await expect(page.locator(".pf-xy")).toBeHidden();
  await more(page, "XY pad");
  await expect(well).toHaveAttribute("data-mode", "xy");
  await expect(page.locator(".pf-why-body")).toBeHidden();
});

test("Freeze is a tap on Wander, or Enter on it: two bars stand where its pointer was, and it says so", async ({ page, app }) => {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform("Glass Pad");
  const wander = page.locator(".pf-deck .pf-wander");
  const [bars, pointer] = [wander.locator(".pf-k-pause"), wander.locator(".pf-k-ptr")];
  await expect(wander).toHaveAttribute("data-frozen", "false");
  await expect(bars).toBeHidden();
  await expect(pointer).toBeVisible();
  await expect(page.locator("[data-pad]", { hasText: /^Freeze$/ })).toHaveCount(0);
  await wander.click();
  await expect(wander).toHaveAttribute("data-frozen", "true");
  await expect(wander).toHaveClass(/\bheld\b/);
  // By shape, not by its amber alone, and with no word under it.
  await expect(bars).toBeVisible();
  await expect(pointer).toBeHidden();
  await expect(wander).toHaveText("Wander", { useInnerText: true });
  await expect(wander).toHaveAttribute("aria-valuetext", "still, frozen");
  await expect(wander).toHaveAttribute("title", /\nstill, frozen$/);
  // Enter on the focused dial: unfrozen, and the dial did not turn.
  const v = await wander.getAttribute("aria-valuenow");
  await wander.focus();
  await page.keyboard.press("Enter");
  await expect(wander).toHaveAttribute("data-frozen", "false");
  await expect(bars).toBeHidden();
  await expect(pointer).toBeVisible();
  await expect(wander).toHaveAttribute("aria-valuenow", v);
});

test("Back and Keep show only when the sound has left home, and settle it", async ({ page, app }) => {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform("Glass Pad");
  const bar = page.locator(".pf-moved");
  await expect(bar).not.toHaveClass(/\bon\b/);
  await expect(bar).toBeHidden();
  // Its slot is kept: nothing in the row moves when it comes.
  const mainAt = await page.locator(".pf-main").boundingBox();
  const k = await turnUp(page);
  await expect(bar).toHaveClass(/\bon\b/);
  await expect(bar).toBeVisible();
  expect(await page.locator(".pf-main").boundingBox()).toEqual(mainAt);
  // Back glides home: the bar goes once the glide has landed.
  await page.locator(".pf-moved .pf-back").click();
  await expect(bar).not.toHaveClass(/\bon\b/, { timeout: 10_000 });
  // Moved again, Keep makes it home.
  await turnUp(page);
  await expect(bar).toHaveClass(/\bon\b/);
  await page.locator(".pf-moved .pf-keep").click();
  await app.engine((timeout) => expect(page.locator("#toasts")).toContainText("Kept: this is home now.", { timeout }), { ms: 15_000 });
  await expect(bar).not.toHaveClass(/\bon\b/);
  await expect(k).toHaveAttribute("aria-valuenow", "0.00");
});

test("the switch shows only while there is an offer, and Pass passes on it without growing another", { tag: "@slow" }, async ({ page, app }) => {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform("Glass Pad");
  const OFFER_MS = await app.offerBudget({ waits: 2 });
  const blend = blendOf(page);
  const pass = page.locator("[data-pad=pass]");
  await expect(blend).toBeHidden();
  await expect(pass).toBeDisabled();
  // An offer: the switch under the two faces, and Pass there.
  await grow(page, OFFER_MS);
  await expect(blend).toBeVisible();
  await expect(page.locator(".pf-well")).toHaveClass(/\boffered\b/);
  await expect(pass).toBeEnabled();
  // Heard (a note sounding, over a second at Offer), then passed.
  await page.keyboard.down("a");
  await hearOffer(page, app);
  await page.keyboard.up("a");
  const before = await asked(app);
  await pass.click();
  await expect(page.locator(".pf-offer")).not.toHaveClass(/\bready\b/);
  await expect(blend).toBeHidden();
  await expect(page.locator("#toasts")).toContainText("Passed on the offer. That counts as a pick.");
  // No offer was asked for: a pass, not another offer (one is asked in the
  // press itself, so none by now is none).
  expect(await asked(app), "Pass grows nothing").toBe(before);
  await expect(page.locator("[data-pad=offer]")).toHaveText("Offer");
  // UNDO brings B back, heard as it was, and nothing is recorded.
  await page.locator("#toasts .toast-undo", { hasText: "undo" }).last().click();
  await expect(page.locator(".pf-offer")).toHaveClass(/\bready\b/);
  await expect(blend).toBeVisible();
  // Passed again, and left: after its window it is recorded as N's pass
  // is, a pick for what you had.
  await pass.click();
  await expect.poll(() => records(app), { timeout: 30_000 }).toEqual([expect.objectContaining({ took: false })]);
});
