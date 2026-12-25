// The buttons that were raised or boxed: PLAY and PICK, OFFER, PEEK, TAKE and
// PASS, EVOLVE FROM THIS and EVOLVE POOL, KEEP and BACK, a message's UNDO, the
// keys' row, and those of the panels over a level.
//
// What this claims, at the sizes Safari leaves a phone, on a tablet and on a
// desk:
//
// - Each paints 28 to 36 px tall. Under a finger it answers over 44 px, its
//   middle is 44 px or more from its neighbor's, and no finger's room of one
//   lies over another (button_sizes.js, as small_buttons.spec.js holds the
//   text buttons).
// - One at most is filled on a screen, the model's own act, and it is the one
//   named here. The comparison of an edit and its original has none: a filled
//   answer would lean on the pick.
// - The two PICKs are painted alike, and so are the two PLAYs at rest.
// - What plays is not filled, and has a line under its word; what is refused
//   has a dashed edge.
const { test, expect, goLevel, PERFORM_SEED } = require("./fixtures");
const { rackAtRest } = require("./patch_page");
const { SCREENS, TOUCH, MOUSE } = require("./screens");
const { SMALL } = require("./button_sizes");

/** How each of these is painted: its fill, its edge and its words' color. */
const paintOf = (page, ids) => page.evaluate((all) => all.map((id) => {
  const s = getComputedStyle(document.getElementById(id));
  return [s.backgroundColor, s.borderTopStyle, s.borderTopColor, s.color, s.opacity, s.boxShadow].join(" ");
}), ids);

/** The buttons on screen whose words hold a sign iOS draws as a colored picture
 *  (one-button.test.mjs says which it draws in the button's own ink). */
const pictures = (page) => page.evaluate(() => [...document.querySelectorAll(".btn")]
  .filter((e) => e.checkVisibility() && /\p{Extended_Pictographic}/u.test(e.textContent.replace(/[▶★☆✎]/g, "")))
  .map((e) => `${e.id || e.className}: ${e.textContent.trim()}`));

/** The keys' panel, opened or shut by its ⋯: on a phone the keys come first. */
async function keysPanel(page, phone, open) {
  const steps = phone ? ["#keys-toggle", "#keys-btn"] : ["#keys-btn"];
  for (const q of open ? steps : steps.reverse()) await page.locator(q).filter({ visible: true }).first().click();
}

const sizes = [
  ...[...SCREENS["a phone held upright"].sizes.slice(0, 2), ...SCREENS["a phone on its side"].sizes].map((at) => ["a phone", at, TOUCH]),
  ["a tablet", SCREENS["a tablet"].sizes[0], TOUCH],
  ["a desk", [1440, 900], MOUSE],
];
for (const [device, [width, height], use] of sizes) {
  test.describe(`on ${device}, ${width} × ${height}`, () => {
    test.use({ ...use, viewport: { width, height } });

    test(`on ${device} at ${width} × ${height} no button is over 36 px tall, and one at most on a screen is filled`, async ({ page, app }) => {
      test.setTimeout(150_000);
      const phone = width < 700 || height < 500, wrong = {}, filled = {};
      const look = async (where, one, foot = false) => {
        await expect.poll(async () => {
          await page.locator(".view.on, #warmstart:not(.hidden), #cduel:not(.hidden)").evaluateAll((all, down) => { for (const v of all) v.scrollTop = down ? v.scrollHeight : 0; }, foot);
          const got = await page.evaluate(SMALL);
          wrong[where] = got.wrong;
          filled[where] = got.filled;
          return { wrong: got.wrong, filled: got.filled };
        }, { message: where, timeout: 8_000 }).toEqual({ wrong: [], filled: one ? [one] : [] });
        expect(await pictures(page), `typed pictures: ${where}`).toEqual([]);
      };
      const press = (q) => page.locator(q).filter({ visible: true }).first().click();

      await app.boot({ warmed: false, seed: PERFORM_SEED, random: PERFORM_SEED });
      await app.engine((timeout) => expect(page.locator("#warmstart")).not.toHaveClass(/\bhidden\b/, { timeout }));
      await look("three sounds to pick", "", true);
      for (const i of [1, 4, 7]) await page.locator(".warm-cell .warm-item").nth(i).click();
      await look("three picked", "teach it", true);
      await page.locator("#warm-go").click();
      await app.reply("fitted");
      // Messages have a spec of their own (toasts_keep_clear.spec.js).
      const quiet = await page.addStyleTag({ content: "#toasts { display: none !important; } * { scrollbar-width: none !important; }" });

      await goLevel(page, "perform");
      await app.reached();
      await look("PERFORM", "Offer");
      expect(await page.locator(".pf-pads .btn:disabled").evaluateAll((all) => all.map((e) => `${e.textContent} ${getComputedStyle(e).borderTopStyle}`)), "waiting for an offer").toEqual(["Peek dashed", "Take dashed", "Pass dashed"]);
      const ms = await app.offerBudget({ waits: 1 });
      await page.locator(".pf-pads button", { hasText: /^Offer$/ }).dispatchEvent("pointerdown");
      await expect(page.locator(".pf-offer")).toHaveClass(/\bready\b/, { timeout: ms });
      const knob = page.locator(".pf-deck .pf-knob:not(.search):not(.pending):not(.half-hi)").first();
      await knob.focus();
      for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowUp");
      await expect(page.locator(".pf-moved")).toHaveClass(/\bon\b/);
      await look("PERFORM, an offer up and the sound moved", "Next");
      await keysPanel(page, phone, true);
      await press("#hold-btn");
      await look("how the keys play", await page.evaluate(() => { const b = document.querySelector(".pf-pads .btn.go"), r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }) ? "Next" : "");
      expect(await page.locator("#hold-btn").evaluate((e) => getComputedStyle(e, "::before").borderTopStyle), "the line under what is on").toBe("solid");
      await press("#keys-btn");
      expect(await page.locator("#keys-btn").evaluate((e) => getComputedStyle(e, "::before").borderTopStyle), "the line under KEYS ⋯, shut, while HOLD is on").toBe("solid");
      await press("#keys-btn");
      await press("#hold-btn");
      await keysPanel(page, phone, false);
      expect(await page.locator("#keys-btn").evaluate((e) => getComputedStyle(e, "::before").content), "no line under it with nothing on").toBe("none");

      await goLevel(page, "patch");
      await rackAtRest(page);
      await page.locator("#rack-svg .rack-controls g[data-addr]").first().focus();
      await page.keyboard.press("ArrowUp");
      await expect(page.locator("#rack-commit")).toBeEnabled();
      await look("PATCH, edited", "evolve from this");
      const act = page.getByRole("button", { name: "⚡ evolve from this", exact: true });
      expect(await act.evaluate((e) => { const s = e.querySelector("svg"); return [s.getBoundingClientRect().width, getComputedStyle(s).fill === getComputedStyle(e).color]; }), "its bolt, drawn in the ink of its words").toEqual([14, true]);
      await page.locator("#rack-commit").click();
      await app.engine((timeout) => expect(page.locator("#cduel")).toBeVisible({ timeout }), { ms: 30_000 });
      await look("an edit beside its original", "", true);
      expect(new Set(await paintOf(page, ["cd-pick-a", "cd-pick-b"])).size, "the two answers painted alike").toBe(1);
      const row = await page.locator("#cduel .cd-hint").evaluate((e) => ({ keys: e.checkVisibility(), cut: [...e.parentElement.querySelectorAll("button")].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.id) }));
      expect(row, "its keys are said wherever the row has room for them, and neither button is cut").toEqual({ keys: width > 700, cut: [] });
      await page.keyboard.press("Escape");
      await expect(page.locator("#cduel")).toBeHidden();

      await goLevel(page, "evolve");
      await app.engine((timeout) => expect(page.locator("#choose-a")).toBeEnabled({ timeout }), { ms: 60_000 });
      await app.engine((timeout) => expect(page.locator("#play-a, #play-b").and(page.locator(".rendering"))).toHaveCount(0, { timeout }), { ms: 60_000 });
      await look("EVOLVE", "evolve pool", true);
      expect(new Set(await paintOf(page, ["choose-a", "choose-b"])).size, "the two PICKs painted alike").toBe(1);
      expect(new Set(await paintOf(page, ["play-a", "play-b"])).size, "the two PLAYs painted alike").toBe(1);
      await press("#play-a");
      await expect(page.locator("#play-a")).toHaveClass(/\bplaying\b/);
      expect(await page.locator("#play-a").evaluate((e) => getComputedStyle(e, "::before").borderTopStyle), "the line under what plays").toBe("solid");
      await look("EVOLVE, one of the pair playing", "evolve pool", true);
      await press("#evolve-btn");
      await app.engine((timeout) => expect(page.locator("#evolve-stop")).toBeVisible({ timeout }), { ms: 60_000 });
      await look("EVOLVE, breeding", "", true);
      await press("#evolve-stop");
      // Recording, a phone shows the mark alone: it is drawn, in the button's ink.
      for (const q of ["#keys-toggle", "#rec-btn"].slice(Number(!phone))) await press(q);
      await expect(page.locator("#rec-btn")).toHaveText("stop");
      await expect(page.locator("#rec-btn"), "STOP's spoken name").toHaveAccessibleName("◼ stop");
      expect(await page.locator("#rec-btn svg").evaluate((s) => [s.getBoundingClientRect().width, getComputedStyle(s).fill === getComputedStyle(s.closest(".btn")).color]), "STOP's square").toEqual([14, true]);
      await press("#rec-btn");
      await expect(page.locator("#rec-btn"), "REC's spoken name").toHaveAccessibleName("● rec");
      await quiet.evaluate((e) => e.remove());
      expect(Object.keys(filled), "the screens looked at").toHaveLength(10);
    });
  });
}
