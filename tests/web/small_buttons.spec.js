// The app's text buttons and every Close, on a phone at the sizes its Safari
// leaves the page: small to look at, and a finger's size to press.
//
// What this claims, wherever one stands (PERFORM, PATCH, EVOLVE, LEARNING and
// the panels over them), at each of the four sizes:
//
// - It paints 28 to 36 px tall, and a Close, which has no words, has a name.
// - It answers a finger over 44 px, across and down through its middle.
//   EVOLVE's *what each generation did* stands at the foot of the level: on a
//   phone on its side 37 of its 44 are on the screen, and the rest once the
//   level is scrolled the 8 px to its end.
// - Its middle is 44 px or more from its nearest neighbor's, and no finger's
//   room of one lies over another control.
// - Its Close closes it (the comparison's in bank_lineage.spec.js).
// - Its ring, focused or refused, is clear of the next one's and of the edit
//   bar's edge; and what gave it that room lost nothing: ⚡'s words are on one
//   line, no word in the menu bar is cut, and TAUGHT's number stays.
//
// parts.spec.js holds the parts themselves, on the page that shows them all,
// under a mouse too, where a part answers only where it is painted.
const { test, expect, goLevel } = require("./fixtures");
const { openPreset, rackAtRest, settled } = require("./patch_page");
const { runCommand } = require("./shell");
const { SCREENS, TOUCH } = require("./screens");
const { SMALL } = require("./button_sizes");

/** How many lines `q`'s words are drawn on. */
const linesOf = (page, q) => page.locator(q).evaluate((e) => {
  const words = document.createRange();
  words.selectNodeContents(e);
  return new Set([...words.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.bottom / 4))).size;
});

for (const [width, height] of [...SCREENS["a phone held upright"].sizes.slice(0, 2), ...SCREENS["a phone on its side"].sizes]) {
  test.describe(`on a phone, ${width} × ${height}`, () => {
    test.use({ ...TOUCH, viewport: { width, height } });

    test(`at ${width} × ${height} every text button and every Close is small to look at and answers across 44 px, none over another`, async ({ page, app }) => {
      test.setTimeout(120_000);
      const wrong = {}, seen = new Set();
      let end = false; // whether the level is looked at from its foot
      const look = async (where, ...those) => {
        await expect.poll(async () => {
          await page.locator(".view.on").evaluate((v, foot) => { v.scrollTop = foot ? v.scrollHeight : 0; }, end);
          const got = await page.evaluate(SMALL);
          got.seen.forEach((s) => seen.add(s));
          wrong[where] = [...got.wrong, ...those.filter((s) => !got.seen.includes(s)).map((s) => `${s} is not shown`)];
          return wrong[where];
        }, { message: where, timeout: 8_000 }).toEqual([]);
      };
      const press = (q) => page.locator(q).filter({ visible: true }).first().tap();

      await app.boot({ warmed: false });
      await app.warmStart();
      await openPreset(app, "Reese", { finger: true });
      await goLevel(page, "perform");
      await app.reached();
      // Receipts have specs of their own (toasts_keep_clear): out of the way.
      // And so is a Mac's own scrollbar, which WebKit there draws over a list
      // that has just scrolled and gives the presses on its 15 px: a phone's
      // takes none.
      await page.addStyleTag({ content: "#toasts { display: none !important; } * { scrollbar-width: none !important; }" });

      await look("PERFORM", "pf-why-btn", "pf-arrange", "x");
      // The film's note, as main.js opens it once the films are published.
      await page.locator("#film-chip").evaluate((c) => { c.classList.remove("hidden"); c.classList.add("open"); c.querySelector("#fc-text").textContent = "take the tour · 2:31"; });
      await look("the film's note", "fc-close");
      expect(await page.evaluate(() => document.querySelector(".inhand").getBoundingClientRect().left - document.getElementById("fc-close").getBoundingClientRect().right), "its × clear of the sound in hand").toBeGreaterThan(0);
      expect(await page.evaluate(() => {
        const [word, last] = [document.getElementById("fc-text"), document.getElementById("cmdk-btn").getBoundingClientRect()];
        const drawn = word.getBoundingClientRect().width > 1;
        return { cut: drawn && word.scrollWidth > word.clientWidth, taught: document.querySelector(".taught").getClientRects().length > 0, past: last.right > innerWidth };
      }), "the menu bar beside the film's note").toEqual({ cut: false, taught: true, past: false });
      await press("#fc-close");
      await expect(page.locator("#film-chip")).not.toHaveClass(/\bopen\b/);
      await page.locator("#film-chip").evaluate((c) => c.classList.add("hidden"));
      await press(".pf-why-btn");
      await look("how it works", "pf-why-x");
      await press(".pf-why-x");
      await expect(page.locator("#pf-why-body")).toBeHidden();
      await press(".pf-arrange");
      await look("ARRANGE", "pp-x");
      await press(".pp-x");
      await expect(page.locator(".pp-x")).toBeHidden();
      // Two sounds compared: a bred sound's row opens it, and its × closes it
      // (bank_lineage.spec.js). Here it is only shown and measured.
      const compared = page.locator("#compare");
      await compared.evaluate((c) => { c.classList.remove("hidden"); c.style.left = "12px"; c.style.top = "50px"; });
      await look("two sounds compared", "compare-x");
      await compared.evaluate((c) => c.classList.add("hidden"));
      await runCommand(page, "Learn: what a filter does");
      await look("a lesson", "xp-x");
      await press(".xl .xp-x");
      await expect(page.locator(".xl")).toBeHidden();
      await press(".pf-stage-btn");
      await look("stage mode", "st-leave");
      await press(".st-leave");
      await expect(page.locator("html")).not.toHaveClass(/\bst-on\b/);

      await goLevel(page, "patch");
      await rackAtRest(page);
      const camera = ["pt-fit", "pt-zoom-out", "pt-zoom-in", "rack-map-btn", "rack-layout"];
      await look("PATCH", "pt-add", "patch-new-btn", "pt-how", ...camera);
      await page.locator('#rack-svg .rack-controls g[data-kind="vco"] .mod-menu-btn').first().dispatchEvent("click");
      await page.locator("#ctx-menu .cm-item", { hasText: /^what goes here/ }).tap();
      await expect(page.locator("#guess-read .gr-back")).toBeVisible();
      await look("a place asked about", "gr-back");
      await press("#guess-read .gr-back");
      await expect(page.locator("#guess-read .gr-back")).toHaveCount(0);
      // A finger on a module opens its settings.
      const bare = await page.locator("#rack-svg g:not(.mod-group) > .mod-plate").evaluateAll((plates) => {
        for (const plate of plates) {
          const b = plate.getBoundingClientRect();
          for (let x = b.left + 4; x < b.right; x += 3) for (let y = b.top + 4; y < b.bottom; y += 3) if (document.elementFromPoint(x, y) === plate) return [x, y];
        }
        throw new Error("no module's bare panel is in view");
      });
      await page.touchscreen.tap(...bare);
      await expect(page.locator("#module-sheet")).toHaveClass(/\bon\b/);
      await look("a module's settings", "ms-x");
      await press(".ms-x");
      await expect(page.locator("#module-sheet")).not.toHaveClass(/\bon\b/);
      await app.engine((timeout) => expect(page.locator("#pt-teach")).toBeVisible({ timeout }), { ms: 60_000 });
      await press("#pt-teach");
      await look("TEACH", "pt-teach", "pd-fold");
      await press("#pd-fold");
      await expect(page.locator("#play-duel")).toBeHidden();
      await page.locator("#rack-svg .rack-controls g[data-addr]").first().focus();
      await page.keyboard.press("ArrowUp");
      await expect(page.locator("#pt-editbar")).toBeVisible();
      await expect(page.locator("#rack-commit")).toBeEnabled();
      await look("an edit", "rack-commit", "pt-revert", "pt-add", "pt-how");
      expect(await page.evaluate(() => {
        const bar = document.getElementById("pt-editbar").getBoundingClientRect();
        return Math.min(...["rack-commit", "pt-revert"].map((id) => document.getElementById(id).getBoundingClientRect()).flatMap((b) => [b.top - bar.top, bar.bottom - b.bottom, bar.right - b.right])) - 1; // its border
      }), "a ring in the edit bar, from its edge").toBeGreaterThanOrEqual(2);
      await press("#pt-add");
      await expect(page.locator("#nodebank")).toBeVisible();
      await look("the catalog", "nb-collapse");
      await page.locator('#nb-groups .nb-item[data-kind="distortion"]').tap();
      await look("a module in hand", "pick-chip-x");
      await press(".pick-chip-x");
      await expect(page.locator("#pick-chip")).toBeHidden();
      await press("#nb-collapse");
      await expect(page.locator("#nodebank")).toBeHidden();
      await page.locator('#rack-svg .rack-controls g[data-kind="filter"] .mod-menu-btn').first().dispatchEvent("click");
      await page.locator("#ctx-menu .cm-item", { hasText: /^set aside/ }).tap();
      await app.engine((timeout) => expect(page.locator("#tray-n")).toHaveText("1", { timeout }), { ms: 30_000 });
      await rackAtRest(page);
      end = true;
      await look("a part set aside", "tray-chip");
      await press("#tray-chip");
      await look("what is set aside", "t-x");
      await press("#tray .t-x");
      await expect(page.locator("#tray .tray-item")).toHaveCount(0);
      end = false;
      await settled(app); // a new patch waits for no edit: it says to try again
      await press("#patch-new-btn");
      await expect(page.locator("#nodebank")).toBeVisible();
      await press("#nb-collapse");
      await look("a new patch", "pt-add", "patch-clear", "patch-back", "pt-how");
      expect(await linesOf(page, "#rack-evolve"), "the lines of EVOLVE FROM THIS").toBe(1);
      expect(await page.evaluate(() => {
        const boxes = ["pt-evolve-more", "pt-add", "patch-clear", "patch-back", "pt-how"].map((id) => document.getElementById(id).getBoundingClientRect());
        return Math.min(...boxes.slice(1).map((b, i) => b.left - boxes[i].right));
      }), "two rings side by side, each 4 px past its button").toBeGreaterThanOrEqual(8);
      await press("#patch-back");

      await goLevel(page, "evolve");
      await app.engine((timeout) => expect(page.locator("#choose-a")).toBeEnabled({ timeout }), { ms: 60_000 });
      end = true;
      await look("EVOLVE", "lineage-btn");
      await press("#lineage-btn");
      await look("what each generation did", "lineage-x");
      await press("#lineage-x");
      await expect(page.locator("#lineage-pop")).toBeHidden();

      await goLevel(page, "learning");
      await page.locator('#view-learning [role=tab][data-pane="weighs"]').tap();
      await look("LEARNING", "md-math-btn");
      for (const [label, panel, close, ...foot] of [["Scope & analyzer…", "#scope-panel", "scope-close"], ["Download as a picture…", "#image-panel", "image-close", "ix-go"]]) {
        await runCommand(page, label);
        await look(label, close);
        // A short screen shows the panel's head, and scrolls to the rest.
        await page.locator(panel).evaluate((p) => p.scrollTo({ top: p.scrollHeight, behavior: "instant" }));
        await look(`${label} its foot`, ...foot);
        await page.locator(panel).evaluate((p) => p.scrollTo({ top: 0, behavior: "instant" }));
        await press(`#${close}`);
        await expect(page.locator(panel)).toBeHidden();
      }
      expect(seen.size, [...seen].join(" ")).toBeGreaterThan(33);
    });
  });
}
