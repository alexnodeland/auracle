// Auracle opened from an iPhone's Home Screen, where the page has the whole
// screen and no browser bars.
//
// What this claims, on phones held upright (430 × 873, a 430 × 932 iPhone less
// its clock; 402 × 725; 375 × 547), at every level, and in stage mode:
//
// - What stands at the top of the page is pinned there, as wide as the page, as
//   solid as the page's own ground, and tall enough. Some versions of iOS (27.2
//   is one) blur the page under the clock, and 20 px past it, unless it is
//   (WebKit asks what is 4 px down in the middle, and wants it fixed or sticky,
//   nine tenths of the width, over 10 px tall and not see-through). They
//   blurred the header, and the first line of a message on it (#817).
// - The page goes back to its top when something has scrolled it. Turned on its
//   side and back, iOS 27.2 scrolls it by the clock's height, 59 px, and the
//   header stayed under the clock (#817). While someone types it stays where it
//   is, since iOS scrolls a page to the field, and goes back as they leave it.
//
// A page can't be put on a Home Screen here, and Playwright's WebKit draws no
// such blur and turns no phone: that the two rules hold is what this can say.
// What an iPhone does with them was looked at in Apple's simulator, an iPhone
// 14 Pro Max on iOS 27.2. A zoomed page and one under a keyboard, which stay
// where they are too, are `apps/web/tests/hold-page.test.mjs`'s.
const { test, expect, goLevel } = require("./fixtures");
const { TOUCH } = require("./screens");

const LEVELS = ["perform", "patch", "evolve", "taste", "learning"];

/** The pinned box at the top of the page, as WebKit looks for it: from what is
 *  4 px down in the middle, outward. */
const PINNED = () => {
  for (let e = document.elementFromPoint(innerWidth / 2, 4); e; e = e.parentElement) {
    const { position, backgroundColor, backdropFilter } = getComputedStyle(e);
    if (position !== "fixed" && position !== "sticky") continue;
    const r = e.getBoundingClientRect();
    return { top: r.top, wide: r.width / innerWidth, tall: r.height > 10, ground: backgroundColor, filter: backdropFilter || "none" };
  }
  return null;
};

for (const [width, height] of [[430, 873], [402, 725], [375, 547]]) {
  test.describe(`${width} × ${height}`, () => {
    test.use({ ...TOUCH, viewport: { width, height } });

    test(`at ${width} × ${height} what stands at the top of the page is pinned there and solid, at every level and in stage mode`, async ({ page, app }) => {
      await app.boot();
      const ground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(ground).toMatch(/^rgb\(/);
      for (const level of LEVELS) {
        await goLevel(page, level);
        await expect.poll(() => page.evaluate(PINNED), level).toEqual({ top: 0, wide: 1, tall: true, ground, filter: "none" });
      }
      await goLevel(page, "perform");
      await page.locator(".pf-stage-btn").tap();
      await expect(page.locator(".st-stage")).toBeVisible();
      await expect.poll(() => page.evaluate(PINNED), "stage mode").toMatchObject({ top: 0, wide: 1, tall: true, ground: expect.stringMatching(/^rgb\(/), filter: "none" });
    });
  });
}

test.describe("a page something has scrolled", () => {
  test.use({ ...TOUCH, viewport: { width: 430, height: 873 } });

  /** What iOS does to a turned phone: the page scrolled by the clock's height,
   *  with room made for it to go there. Where it went, and where it stands two
   *  frames later, when its `scroll` has been said and answered. */
  const scrolled = async () => {
    const frame = () => new Promise(requestAnimationFrame);
    document.body.style.minHeight = "calc(100% + 59px)";
    window.scrollTo(0, 59);
    const went = scrollY;
    await frame();
    await frame();
    return { went, stands: scrollY };
  };

  test("the page goes back to its top once something has scrolled it, and waits while someone types", async ({ page, app }) => {
    await app.boot();
    expect(await page.evaluate(scrolled)).toEqual({ went: 59, stands: 0 });

    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.locator("#cmdk-input")).toBeFocused();
    expect(await page.evaluate(scrolled), "at a field in use").toEqual({ went: 59, stands: 59 });
    await page.keyboard.press("Escape");
    await expect.poll(() => page.evaluate(() => scrollY), "the field left").toBe(0);
  });
});
